export function calculateScore({ elapsedMs, timeLimitMs, basePoints, speedBonus }) {
  const boundedElapsed = Math.min(Math.max(elapsedMs, 0), timeLimitMs);
  const remainingRatio = timeLimitMs === 0 ? 0 : (timeLimitMs - boundedElapsed) / timeLimitMs;

  return {
    basePoints,
    speedBonus: Math.round(speedBonus * remainingRatio),
    total: basePoints + Math.round(speedBonus * remainingRatio),
  };
}
