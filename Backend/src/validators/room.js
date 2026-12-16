import { z } from 'zod';

export const createRoomSchema = z.object({
  topic: z.string().trim().min(2).max(120),
  questionCount: z.number().int().min(1).max(50),
  timePerQuestion: z.number().int().min(5).max(120),
}).strict();

export const joinPlayerSchema = z.object({
  roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
  nickname: z.string().trim().min(1).max(24),
}).strict();

export const rejoinPlayerSchema = z.object({
  roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
  playerToken: z.string().min(32).max(128),
}).strict();

export const joinHostSchema = z.object({
  roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
  hostToken: z.string().min(32).max(128),
}).strict();

export const roomCodeSchema = z.object({
  roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
}).strict();

export const answerSchema = z.object({
  roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
  answerIndex: z.number().int().min(0).max(3),
}).strict();

export const leavePlayerSchema = z.object({
  roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
}).strict();

export const kickPlayerSchema = z.object({
  roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
  nickname: z.string().trim().min(1).max(24),
}).strict();

const editableQuestionSchema = z.object({
  text: z.string().trim().min(1).max(1000),
  options: z.array(z.string().trim().min(1).max(500)).length(4),
  correctIndex: z.number().int().min(0).max(3),
}).strict();

export const updateQuestionsSchema = z.object({
  roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
  questions: z.array(editableQuestionSchema).min(1).max(50),
}).strict();
