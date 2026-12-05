import assert from "node:assert/strict";
import test from "node:test";
import {
  clampInt,
  normalizeRoomCode,
  validateNickname,
  validateQuestion,
  validateQuestionCount,
  validateRoomCode,
  validateTimePerQuestion,
  validateTopic,
} from "../src/lib/validation.js";

test("normalizeRoomCode uppercases and strips non-alphanumerics", () => {
  assert.equal(normalizeRoomCode("ab c-12!3"), "ABC123");
  assert.equal(normalizeRoomCode("abcdef789"), "ABCDEF");
});

test("validateRoomCode accepts exactly six letters or digits", () => {
  assert.equal(validateRoomCode("abc123"), null);
  assert.equal(validateRoomCode(""), "Enter the 6-character room code.");
  assert.equal(validateRoomCode("abc12"), "Room codes are exactly 6 characters.");
  assert.equal(validateRoomCode("abcde!"), "Room codes are exactly 6 characters.");
});

test("validateNickname enforces a non-empty 24 character name", () => {
  assert.equal(validateNickname("  PixelPilot  "), null);
  assert.equal(validateNickname("   "), "Pick a nickname so players know who you are.");
  assert.equal(validateNickname("x".repeat(25)), "Keep your nickname to 24 characters or fewer.");
  assert.equal(validateNickname("x".repeat(24)), null);
});

test("validateTopic enforces a 2 to 120 character topic", () => {
  assert.equal(validateTopic("space"), null);
  assert.equal(validateTopic(" a "), "Give the AI a topic with at least 2 characters.");
  assert.equal(validateTopic("x".repeat(121)), "Keep the topic to 120 characters or fewer.");
});

test("question count and time validators reject out-of-range or fractional values", () => {
  assert.equal(validateQuestionCount(10), null);
  assert.equal(validateQuestionCount(0), "Choose between 1 and 50 questions.");
  assert.equal(validateQuestionCount(51), "Choose between 1 and 50 questions.");
  assert.equal(validateQuestionCount(2.5), "Choose between 1 and 50 questions.");

  assert.equal(validateTimePerQuestion(20), null);
  assert.equal(validateTimePerQuestion(4), "Choose between 5 and 120 seconds per question.");
  assert.equal(validateTimePerQuestion(121), "Choose between 5 and 120 seconds per question.");
  assert.equal(validateTimePerQuestion(10.5), "Choose between 5 and 120 seconds per question.");
});

test("validateQuestion requires text, four non-empty options, and a correct index", () => {
  const valid = {
    text: "Which planet is the Red Planet?",
    options: ["Venus", "Mars", "Jupiter", "Mercury"],
    correctIndex: 1,
  };

  assert.equal(validateQuestion(valid), null);
  assert.equal(validateQuestion({ ...valid, text: "   " }), "Every question needs text.");
  assert.equal(validateQuestion({ ...valid, options: ["a", "b", "c"] }), "Every question needs exactly four options.");
  assert.equal(validateQuestion({ ...valid, options: ["a", "b", "c", " "] }), "All four options need text.");
  assert.equal(validateQuestion({ ...valid, correctIndex: 4 }), "Mark one correct option.");
  assert.equal(validateQuestion({ ...valid, correctIndex: 1.5 }), "Mark one correct option.");
});

test("clampInt rounds and clamps to the given bounds", () => {
  assert.equal(clampInt(7.6, 1, 10), 8);
  assert.equal(clampInt(-3, 5, 10), 5);
  assert.equal(clampInt(30, 5, 10), 10);
  assert.equal(clampInt(Number.NaN, 5, 10), 5);
});
