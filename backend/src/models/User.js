import mongoose from 'mongoose';

const tokenSchema = new mongoose.Schema({
  accessToken: String,
  refreshToken: String,
  tokenType: String,
  expiresIn: Number,
  obtainedAt: { type: Date, default: Date.now },
});

const userSchema = new mongoose.Schema({
  airtableUserId: { type: String, index: true },
  email: String,
  name: String,
  tokens: tokenSchema,
});

export const User = mongoose.model('User', userSchema);
