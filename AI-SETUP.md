# Echte KI-Analyse für FOOTBALL AI

Die GitHub-Pages-App kann keine API-Schlüssel sicher enthalten. Dieser Worker hält die Provider-Schlüssel serverseitig und fragt Gemini, Groq und OpenRouter parallel ab. Er sendet an die Modelle nur die Spielinformationen, die die App bereits kennt; er beschafft **keine** zusätzlichen Live-Statistiken.

## 1. Cloudflare Worker anlegen

1. Bei https://dash.cloudflare.com/ anmelden.
2. **Workers & Pages → Create → Create Worker** wählen.
3. Worker z. B. `football-ai-analysis` nennen.
4. Den Inhalt von `worker.js` in den Worker-Editor kopieren und deployen.

## 2. Schlüssel als Secrets hinterlegen

Im Worker unter **Settings → Variables and Secrets → Add** je einen Secret-Wert anlegen:

- `GEMINI_API_KEY` (optional)
- `GROQ_API_KEY` (optional)
- `OPENROUTER_API_KEY` (optional)

Mindestens ein Schlüssel ist erforderlich. Die Werte niemals in GitHub-Dateien oder den Browser eintragen. Cloudflare dokumentiert verschlüsselte Worker-Secrets hier: https://developers.cloudflare.com/workers/configuration/secrets/

Optionale Modellvariablen (normale Variablen, keine Schlüssel):
- `GEMINI_MODEL` (Standard: `gemini-2.5-flash`)
- `GROQ_MODEL` (Standard: `llama-3.3-70b-versatile`)
- `OPENROUTER_MODEL` (Standard: `openrouter/free`)

Modelle und kostenlose Kontingente können sich ändern; bei Fehlern kann ein verfügbarer Modellname in den optionalen Variablen gesetzt werden.

## 3. App verbinden

1. Worker deployen und seine URL kopieren, z. B. `https://football-ai-analysis.DEIN-NAME.workers.dev`.
2. FOOTBALL AI öffnen: https://sadeqiabull9090-afk.github.io/football-ai/
3. Die Worker-URL im Feld **Echte KI-Analyse verbinden** eintragen und speichern.
4. Ein Spiel öffnen und **Mehrere echte KI-Modelle befragen** drücken.

Die URL wird nur lokal im Browser gespeichert. Die API-Schlüssel bleiben im Worker.

## Sicherheit und Grenzen

- CORS ist auf die offizielle GitHub-Pages-Origin dieser App beschränkt. Das ist kein vollständiger Zugriffsschutz: Eine öffentliche Worker-URL kann technisch direkt aufgerufen werden. Setze in Cloudflare zusätzlich eine Rate-Limit-Regel auf `/analyze` (z. B. wenige Requests pro Minute pro IP) und beobachte Nutzung und Provider-Kontingente.
- Niemals API-Schlüssel in `index.html`, GitHub Pages oder im Chat veröffentlichen.
- Anbieter antworten unabhängig; das sind drei Anbieteraufrufe, nicht zwingend drei völlig unabhängige Trainingsdaten- oder Modellfamilien.
- Die Qualität ist durch die Daten begrenzt. Ohne Schüsse, xG, Aufstellungen, Ereignisse und verifizierte Live-Feeds darf die KI diese Werte nicht behaupten.
- Die API-Anbieter können Anfragen gemäß ihren Bedingungen protokollieren/verarbeiten. Sende keine privaten Daten.
