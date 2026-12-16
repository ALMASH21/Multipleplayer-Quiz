import assert from "node:assert/strict";
import test from "node:test";
import {
  formatScore,
  initials,
  ordinal,
  pluralize,
  reasonLabel,
  truncate,
} from "../src/lib/format.js";

test("formatScore rounds and groups thousands, never negative", () => {
  assert.equal(formatScore(1234.6), "1,235");
  assert.equal(formatScore(-50), "0");
  assert.equal(formatScore(0), "0");
});

test("initials uses the first letters of the first two words", () => {
  assert.equal(initials("Pixel Pilot"), "PP");
  assert.equal(initials("quizzy"), "Q");
  assert.equal(initials("   "), "?");
  assert.equal(initials("  ada  lovelace "), "AL");
});

test("ordinal handles the teens exception and standard suffixes", () => {
  assert.equal(ordinal(1), "1st");
  assert.equal(ordinal(2), "2nd");
  assert.equal(ordinal(3), "3rd");
  assert.equal(ordinal(4), "4th");
  assert.equal(ordinal(11), "11th");
  assert.equal(ordinal(12), "12th");
  assert.equal(ordinal(13), "13th");
  assert.equal(ordinal(21), "21st");
  assert.equal(ordinal(112), "112th");
});

test("reasonLabel maps known reasons and falls back", () => {
  assert.equal(reasonLabel("completed"), "The quiz wrapped up.");
  assert.equal(reasonLabel("host_disconnected"), "The host disconnected, so the game ended.");
  assert.equal(reasonLabel("host_ended"), "The host ended the quiz early.");
  assert.equal(reasonLabel("anything_else"), "The game has ended.");
});

test("truncate adds an ellipsis only past the limit without splitting characters", () => {
  assert.equal(truncate("short", 10), "short");
  assert.equal(truncate("abcdef", 4), "abc\u2026");
  assert.equal(truncate("quizpop", 7), "quizpop");
  assert.equal(Array.from(truncate("\u{1F600}\u{1F600}\u{1F600}", 2)).length, 2);
});

test("pluralize picks the right form", () => {
  assert.equal(pluralize(1, "player"), "1 player");
  assert.equal(pluralize(0, "player"), "0 players");
  assert.equal(pluralize(2, "player"), "2 players");
});
