import test from "node:test";
import assert from "node:assert/strict";
import {
  poissonProbability,
  probabilityAtLeast,
  nextGoalProbabilities,
  remainingGoalsDistribution,
  finalGoalsThresholds,
} from "./prediction-engine.js";

test("Poisson probabilities sum to approximately one", () => {
  const values = Array.from({ length: 30 }, (_, k) => poissonProbability(2.4, k));
  const sum = values.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-8);
});

test("at least zero goals is certain", () => {
  assert.equal(probabilityAtLeast(1.7, 0), 1);
});

test("next-goal split is proportional to remaining scoring rates", () => {
  const result = nextGoalProbabilities(0.8, 0.2);
  assert.equal(result.home, 0.8);
  assert.equal(result.away, 0.2);
  assert.equal(nextGoalProbabilities(0, 0), null);
});

test("remaining-goals distribution includes a tail bucket", () => {
  const distribution = remainingGoalsDistribution(0.7, 0.5, 8);
  assert.equal(distribution.length, 9);
  assert.ok(Math.abs(distribution.reduce((a, b) => a + b, 0) - 1) < 1e-10);
});

test("final goal thresholds account for the current score", () => {
  const result = finalGoalsThresholds(2, 0.5, 0.5, [2, 3, 4]);
  assert.equal(result["2"], 1);
  assert.ok(result["3"] > result["4"]);
});

test("invalid inputs are rejected rather than silently coerced", () => {
  assert.throws(() => poissonProbability(-1, 2), TypeError);
  assert.throws(() => probabilityAtLeast(1, -1), TypeError);
  assert.throws(() => nextGoalProbabilities(1, Number.NaN), TypeError);
});
