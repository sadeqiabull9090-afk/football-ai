# FOOTBALL AI

Mobile-first football dashboard for live matches, upcoming fixtures and match analysis.

## Current dashboard

The existing `index.html` provides:

- **Heute** – today's scheduled and in-progress matches.
- **🔴 Live** – matches currently in progress.
- **Demnächst** – upcoming matches from the competitions queried by the app.
- Match detail view with kickoff/status and available team statistics.
- Automatic refresh every two minutes and a manual reload button.
- German-language, responsive layout.

## Current data integration

The current prototype reads scoreboard and match-summary data from ESPN's public site API. Coverage and availability can vary by competition; this is not a guaranteed commercial live-data feed. Missing statistics are shown as unavailable rather than fabricated.

The dashboard now also tries [SportScore](https://sportscore.com/developers/) as a **live-match fallback** when ESPN returns no live matches. SportScore requires a visible "Powered by SportScore" attribution, which is included in the page footer. Its matches widget returns live/recent matches, not a complete future-fixture catalogue; upcoming fixtures therefore continue to come from ESPN.

## Prediction engine foundation

`prediction-engine.js` contains pure, testable Poisson probability primitives:

- Probability of at least N goals.
- Split of next-goal probability between teams, conditional on another goal.
- Distribution of remaining goals and final-total thresholds.
- Strict input validation; missing or zero-rate next-goal inputs return unavailable.

The probability functions are implemented and covered by unit tests, but are **not yet connected to live dashboard probabilities**. The detail view now explicitly marks goal-threshold percentages, next-scorer probabilities and 1X2 estimates as unavailable until calibrated expected-goal rates and player-level data are available. The only live attacking signal shown is labelled as a rough data-weighted tendency, not a probability. Do not feed guessed rates into the Poisson functions.

GitHub Actions runs the unit tests and checks the dashboard's inline JavaScript syntax on every push and pull request. Run the unit tests locally with Node.js 20 or newer:

```bash
npm test
```

## Prediction roadmap

1. Pre-match goal probabilities (0.5+, 1.5+, 2.5+, 3.5+, 4.5+).
2. Live next-goal probabilities, updated after goals, cards, substitutions and statistical changes.
3. Next-scorer probabilities only when lineups, player minutes, player-level stats and event coverage are available.
4. A calibrated statistical model (for example Poisson / xG baseline plus a trained model), with historical backtesting and calibration metrics.
5. Optional independent LLM explanations from multiple providers. LLM outputs must not be averaged as if they were calibrated probabilities.

## Data provider requirements

For production-grade live events, lineups, player statistics and xG, connect a licensed football data provider. Examples include:

- [Sportmonks Football API](https://www.sportmonks.com/football-api/)
- [Sportradar Soccer API](https://developer.sportradar.com/soccer/docs/soccer-ig-live-match-retrieval)

Check competition coverage, event latency, player-level fields, redistribution rights and pricing before choosing a plan. Never commit API tokens to this repository; store them as deployment secrets / environment variables.

## Deploy

This repository has GitHub Pages enabled. The current static dashboard can be served from the repository's configured Pages source. A production prediction backend will require a server-side deployment for API credentials and model inference; do not put provider secrets in browser JavaScript.

## Important

This project provides statistical estimates, not guaranteed outcomes or betting advice. Show sample size, model version, data timestamp and confidence/calibration status alongside every probability. Do not display a player as next scorer when player-level coverage is missing.

## Die 100 Agents

- `scheine/agents.mjs`: 100 Agents in sechs Gruppen. Jeder bewertet Teams anders und lernt nach jedem Spiel dazu.
- `scheine/training.mjs`: holt Ergebnisse seit 2012, trainiert, prüft und lässt über die nächsten Spiele abstimmen. Läuft viermal am Tag über `.github/workflows/agents.yml`, schreibt `agents.json` in den Zweig `scheine-daten`.
- `scheine/agents.html`: zeigt die Stimmen aller 100 Agents.
- `scheine/auto.mjs`: schickt 5 bis 45 Minuten vor dem Anpfiff eine Nachricht über [ntfy](https://ntfy.sh). Dafür das Repository-Secret `NTFY_TOPIC` setzen. Die Variable `NTFY_MIN` ändert die Mindestchance (Standard 0.76).

Gemessen an 4.143 Spielen von Juli 2025 bis Dezember 2026: Quoten vor dem Anpfiff sind genauer als die Agents (Log-Loss 0,948 gegen 0,978 in der zweiten Hälfte, ohne Torschüsse wären es 0,981). Quoten kurz vor dem Anpfiff sind genauer als frühe (0,956 gegen 0,965). Wetten nach der Agents-Meinung gegen die Quote hätten dort rund 13 % des Einsatzes verloren. Deshalb führt die Quote, und die Agents tippen nur ohne Quote allein.

Tipps gibt es nur ab einer geschätzten Quote von 1,20 (`MINQ` in `scheine/engine.js`). An denselben 4.143 Spielen gingen Tipps ab 76 % Chance und Quote 1,20 in 992 von 1.242 Fällen auf (80 %). 1.000 statt 100 Agents brachten im Test keine Verbesserung (1,6499 gegen 1,6500).

## Ergebnis-Tipp und nächstes Tor

- Vor dem Spiel zeigt die App die drei wahrscheinlichsten Endstände. An 4.143 Spielen war der erste in 13,3 % genau richtig, einer der drei in 35,4 %.
- Im Spiel zeigt sie den wahrscheinlichsten Endstand. Zeigt sie dort mindestens 50 %, stimmte er in Minute 75 in 54,3 %, in Minute 80 in 59,4 % und in Minute 85 in 68,5 % der Fälle.
- Außerdem zeigt sie, wer als Nächstes trifft (Heim, Gast oder kein Tor mehr). An 314.991 Spielständen aus 34.999 Spielen: bei 70 bis 80 % angezeigter Chance traf das Team in 74,7 % als Nächstes, ab 80 % in 85,0 %.

Über 50 % vor dem Anpfiff (Spiele aus 2026, die beim Training nicht dabei waren): Sieger-Tipps ab 50 % Chance waren mit den Agents in 9.651 von 15.001 Spielen richtig (64,3 %), mit Quoten in 1.325 von 1.997 (66,3 %, Juli 2025 bis Dezember 2026). Die Ergebnis-Gruppe (im Schnitt sechs Endstände) enthielt in 52,5 % (Agents) und 56,0 % (Quoten) das richtige Ergebnis. 3.000 statt 100 Agents änderten nichts (genaues Ergebnis jeweils 11,7 %; selbst ein perfektes Modell käme im Zufallsversuch auf 12,4 %).

## Zweiter Chef: Entscheidungsbäume

`scheine/baeume.py` (LightGBM) lernt aus allen Spielen seit 2017 mit Merkmalen aus `scheine/merkmale.mjs` und prüft die Meinung der 100 Agents nach. Drei Lernarten werden gemischt, dazu kommt ein eigenes Modell für Über 2,5 Tore. Auf 17.527 neuen Spielen: Wer gewinnt, ab 70 % Chance 1.966 von 2.435 richtig (80,7 %; nur Agents 1.832 von 2.278 = 80,4 %), ab 80 % 843 von 966 (87,3 %; nur Agents 810 von 933 = 86,8 %). Das wirkt bei Spielen ohne Quoten. Zu den Quoten dazugemischt war der Gewinn an 4.143 Spielen nicht sicher (Fehlermaß 0,0007 besser, Streuung 0,0006), deshalb zählen dort weiter nur die Quoten. Beim genauen Ergebnis vor dem Anpfiff brachte ein eigenes Training nur 12,0 statt 11,7 % und ist deshalb nicht eingebaut.

Aufstellungen im Test (13.716 Spiele seit Juli 2025): Wie viele Stammspieler fehlen, machte die Vorhersage ohne Quoten nur minimal besser (Fehlermaß 1,0181 statt 1,0196 an 6.294 Spielen). Zu den Quoten dazugenommen wurde sie schlechter. Deshalb nicht eingebaut.

Die App zeigt und tippt nur noch Fußball.
