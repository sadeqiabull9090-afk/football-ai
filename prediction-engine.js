/**
 * Transparent probability primitives for FOOTBALL AI.
 *
 * These functions do not fetch data and do not invent expected-goal inputs.
 * Feed them only calibrated rates produced by a validated statistical model.
 * All rates are expected goals over the remaining match interval.
 */

const clampProbability = (value) => Math.max(0, Math.min(1, value));

/** P(X = k) for X ~ Poisson(lambda). */
export function poissonProbability(lambda, k) {
  if (!Number.isFinite(lambda) || lambda < 0 || !Number.isInteger(k) || k < 0) {
    throw new TypeError("lambda must be >= 0 and k must be a non-negative integer");
  }
  let factorial = 1;
  for (let i = 2; i <= k; i += 1) factorial *= i;
  return Math.exp(-lambda) * (lambda ** k) / factorial;
}

/** P(X >= minimum) for X ~ Poisson(lambda). */
export function probabilityAtLeast(lambda, minimum) {
  if (!Number.isFinite(lambda) || lambda < 0 || !Number.isInteger(minimum) || minimum < 0) {
    throw new TypeError("lambda must be >= 0 and minimum must be a non-negative integer");
  }
  if (minimum === 0) return 1;
  let below = 0;
  for (let k = 0; k < minimum; k += 1) below += poissonProbability(lambda, k);
  return clampProbability(1 - below);
}

/**
 * Next-goal probabilities conditional on at least one further goal.
 * If both rates are zero, probabilities are unavailable (null).
 */
export function nextGoalProbabilities(homeRate, awayRate) {
  for (const rate of [homeRate, awayRate]) {
    if (!Number.isFinite(rate) || rate < 0) {
      throw new TypeError("team rates must be finite non-negative numbers");
    }
  }
  const total = homeRate + awayRate;
  if (total === 0) return null;
  return {
    home: homeRate / total,
    away: awayRate / total,
    noFurtherGoal: null,
    conditionalOnFurtherGoal: true,
  };
}

/**
 * Probability distribution for total additional goals (0..maxGoals).
 * The returned tail groups all larger values into the final bucket.
 */
export function remainingGoalsDistribution(homeRate, awayRate, maxGoals = 8) {
  if (!Number.isInteger(maxGoals) || maxGoals < 1) {
    throw new TypeError("maxGoals must be a positive integer");
  }
  const totalRate = homeRate + awayRate;
  if (![homeRate, awayRate].every((v) => Number.isFinite(v) && v >= 0)) {
    throw new TypeError("team rates must be finite non-negative numbers");
  }
  const probabilities = [];
  let cumulative = 0;
  for (let goals = 0; goals < maxGoals; goals += 1) {
    const p = poissonProbability(totalRate, goals);
    probabilities.push(p);
    cumulative += p;
  }
  probabilities.push(clampProbability(1 - cumulative));
  return probabilities;
}

/**
 * Convert a remaining-goals distribution into probabilities for minimum
 * final totals. Current goals are required and must be real match data.
 */
export function finalGoalsThresholds(currentGoals, homeRate, awayRate, thresholds = [1, 2, 3, 4, 5]) {
  if (!Number.isInteger(currentGoals) || currentGoals < 0) {
    throw new TypeError("currentGoals must be a non-negative integer");
  }
  const remainingRate = homeRate + awayRate;
  return Object.fromEntries(
    thresholds.map((threshold) => {
      if (!Number.isInteger(threshold) || threshold < 0) {
        throw new TypeError("thresholds must be non-negative integers");
      }
      return [String(threshold), probabilityAtLeast(remainingRate, Math.max(0, threshold - currentGoals))];
    }),
  );
}
