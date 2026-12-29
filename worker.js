const ALLOWED_ORIGIN = "https://sadeqiabull9090-afk.github.io";
const MAX_BODY = 12000;
const cors = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Vary": "Origin"
};
function json(data, status=200) {
  return new Response(JSON.stringify(data), {status, headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
}
function clip(value, max=160) { return String(value ?? "").replace(/[<>]/g,"").slice(0,max); }
async function fetchWithTimeout(url, options, ms=22000) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(), ms);
  try { return await fetch(url,{...options,signal:controller.signal}); }
  finally { clearTimeout(timer); }
}
async function gemini(match, env) {
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  const prompt = buildPrompt(match);
  const r = await fetchWithTimeout("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent?key="+encodeURIComponent(env.GEMINI_API_KEY), {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.35,maxOutputTokens:550}})
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message || "Gemini HTTP "+r.status);
  return {provider:"Google Gemini",model,text:(data.candidates?.[0]?.content?.parts||[]).map(x=>x.text||"").join("\n")};
}
async function compatible(provider, base, key, model, match) {
  const r = await fetchWithTimeout(base, {
    method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+key,
      ...(provider==="OpenRouter"?{"HTTP-Referer":ALLOWED_ORIGIN,"X-Title":"FOOTBALL AI"}:{})},
    body:JSON.stringify({model,messages:[
      {role:"system",content:"Du bist ein vorsichtiger Fußball-Analyst. Erfinde keine Statistiken, Aufstellungen, Verletzungen oder Quoten. Unterscheide Fakten von Vermutungen. Antworte auf Deutsch und kurz."},
      {role:"user",content:buildPrompt(match)}
    ],temperature:0.35,max_tokens:550})
  });
  const data=await r.json();
  if(!r.ok) throw new Error(data.error?.message || provider+" HTTP "+r.status);
  return {provider,model,text:data.choices?.[0]?.message?.content||"Leere Modellantwort"};
}
function buildPrompt(m) {
  return "Analysiere dieses Fußballspiel anhand ausschließlich dieser Daten. Keine Websuche und keine erfundenen Zusatzdaten. Gib: (1) Spielbild, (2) Tendenz nächstes Tor nur falls Live-Spiel, (3) plausibles Ergebnisszenario mit Unsicherheit, (4) wichtigste fehlende Daten, (5) Konfidenz niedrig/mittel/hoch mit Begründung. Keine Wettaufforderung.\n"+
  JSON.stringify({heim:clip(m.home),gast:clip(m.away),liga:clip(m.league),land:clip(m.country),status:clip(m.status),minute:clip(m.minute,30),heimTore:m.homeScore,gastTore:m.awayScore,anstoß:clip(m.kickoff,40)});
}
export default {
  async fetch(request, env) {
    const origin=request.headers.get("Origin")||"";
    if(origin!==ALLOWED_ORIGIN) return new Response("Forbidden",{status:403});
    if(request.method==="OPTIONS") return new Response(null,{status:204,headers:cors});
    const url=new URL(request.url);
    if(request.method!=="POST"||url.pathname!=="/analyze") return json({error:"Not found"},404);
    const raw=await request.text();
    if(raw.length>MAX_BODY) return json({error:"Request too large"},413);
    let body;try{body=JSON.parse(raw)}catch{return json({error:"Invalid JSON"},400)}
    const m=body?.match||{};
    if(!m.home||!m.away) return json({error:"Heim- und Auswärtsteam fehlen"},400);
    const tasks=[];
    if(env.GEMINI_API_KEY) tasks.push(gemini(m,env).then(x=>({...x,ok:true})).catch(e=>({provider:"Google Gemini",model:env.GEMINI_MODEL||"gemini-2.5-flash",ok:false,error:String(e.message||e).slice(0,240)})));
    if(env.GROQ_API_KEY) tasks.push(compatible("Groq","https://api.groq.com/openai/v1/chat/completions",env.GROQ_API_KEY,env.GROQ_MODEL||"llama-3.3-70b-versatile",m).then(x=>({...x,ok:true})).catch(e=>({provider:"Groq",model:env.GROQ_MODEL||"llama-3.3-70b-versatile",ok:false,error:String(e.message||e).slice(0,240)})));
    if(env.OPENROUTER_API_KEY) tasks.push(compatible("OpenRouter","https://openrouter.ai/api/v1/chat/completions",env.OPENROUTER_API_KEY,env.OPENROUTER_MODEL||"openrouter/free",m).then(x=>({...x,ok:true})).catch(e=>({provider:"OpenRouter",model:env.OPENROUTER_MODEL||"openrouter/free",ok:false,error:String(e.message||e).slice(0,240)})));
    if(!tasks.length) return json({error:"Keine API-Schlüssel im Worker hinterlegt. Lege mindestens einen Provider-Secret an."},503);
    const results=await Promise.all(tasks);
    return json({results,successCount:results.filter(x=>x.ok).length});
  }
};
