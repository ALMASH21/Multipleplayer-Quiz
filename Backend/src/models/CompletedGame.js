import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    options: {
      type: [{ type: String, required: true }],
      validate: (options) => options.length === 4,
      required: true,
    },
    correctIndex: { type: Number, min: 0, max: 3, required: true },
  },
  { _id: false },
);

const playerSchema = new mongoose.Schema(
  {
    nickname: { type: String, required: true },
    score: { type: Number, required: true },
    correctAnswers: { type: Number, required: true },
    joinedAt: { type: Date, required: true },
  },
  { _id: false },
);

const completedGameSchema = new mongoose.Schema(
  {
    roomCode: { type: String, required: true, unique: true },
    topic: { type: String, required: true },
    reason: { type: String, enum: ['completed', 'host_ended', 'host_disconnected'], default: 'completed' },
    questions: { type: [questionSchema], required: true },
    players: { type: [playerSchema], required: true },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

export const CompletedGame = mongoose.model('CompletedGame', completedGameSchema);
