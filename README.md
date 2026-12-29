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

A no-key alternative worth evaluating is [SportScore](https://sportscore.com/developers/): it documents CORS-enabled JSON endpoints for live/recent matches, match details, standings and top scorers. Its free use requires a visible "Powered by SportScore" attribution and its matches widget is not a complete future-fixture catalogue. Keep ESPN as the current fixture source until coverage and field mapping have been tested end-to-end.

## Prediction engine foundation

`prediction-engine.js` contains pure, testable Poisson probability primitives:

- Probability of at least N goals.
- Split of next-goal probability between teams, conditional on another goal.
- Distribution of remaining goals and final-total thresholds.
- Strict input validation; missing or zero-rate next-goal inputs return unavailable.

These functions are **not yet connected to live dashboard predictions**. They require calibrated expected-goal rates from a validated model. Do not feed guessed rates into them or present the outputs as model predictions until historical backtesting and calibration are complete.

Run the unit tests with Node.js 20 or newer:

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
