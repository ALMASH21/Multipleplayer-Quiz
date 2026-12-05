import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateScore } from '../src/services/scoring.js';

test('awards full speed bonus for an immediate correct answer', () => {
  assert.deepEqual(calculateScore({
    elapsedMs: 0,
    timeLimitMs: 10000,
    basePoints: 1000,
    speedBonus: 500,
  }), { basePoints: 1000, speedBonus: 500, total: 1500 });
});

test('awards base points only at the deadline and clamps elapsed time', () => {
  assert.deepEqual(calculateScore({
    elapsedMs: 12000,
    timeLimitMs: 10000,
    basePoints: 1000,
    speedBonus: 500,
  }), { basePoints: 1000, speedBonus: 0, total: 1000 });
});
