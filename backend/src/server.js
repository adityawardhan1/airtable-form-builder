import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import cookieSession from 'cookie-session';
import axios from 'axios';
import 'dotenv/config';
import authRoutes from './routes/auth.js';
import airtableRoutes from './routes/airtable.js';
import formRoutes from './routes/forms.js';

// Remove sensitive logging in production
if (process.env.NODE_ENV !== 'production') {
  console.log('CLIENT_ID:', process.env.AIRTABLE_CLIENT_ID);
  console.log('CLIENT_SECRET:', process.env.AIRTABLE_CLIENT_SECRET);
}

const app = express();

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(cookieSession({
  name: 'sid',
  keys: [process.env.SESSION_SECRET],
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  secure: process.env.NODE_ENV === 'production',
  httpOnly: true,
  maxAge: 24 * 60 * 60 * 1000 // 24 hours
}));

mongoose.connect(process.env.MONGO_URI).then(() => console.log('Mongo connected'));

app.use('/api/auth', authRoutes);
app.use('/api/airtable', airtableRoutes);
app.use('/api/forms', formRoutes);

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.get('/api/debug-session', (req, res) => {
  res.json({ session: req.session || null });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ userId: req.session?.userId || null });
});

// This endpoint is now handled by the airtable routes
// app.get('/api/airtable/bases', async (req, res) => { ... });

app.listen(process.env.PORT || 4000, () => {
  console.log(`Server running on port ${process.env.PORT || 4000}`);
});
