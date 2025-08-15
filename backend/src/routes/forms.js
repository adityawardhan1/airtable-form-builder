import express from 'express';
import axios from 'axios';
import { Form } from '../models/Form.js';
import { User } from '../models/User.js';

const router = express.Router();

async function getClient(userId) {
  const user = await User.findById(userId);
  if (!user?.tokens?.accessToken) throw new Error('Not authenticated');
  const client = axios.create({
    baseURL: 'https://api.airtable.com',
    headers: { Authorization: `Bearer ${user.tokens.accessToken}` }
  });
  return { user, client };
}

// 🔐 helper: refresh token (call after 401)
async function refreshToken(user) {
  const basic = Buffer.from(
    `${process.env.AIRTABLE_CLIENT_ID}:${process.env.AIRTABLE_CLIENT_SECRET}`
  ).toString('base64');

  const r = await axios.post(
    'https://airtable.com/oauth2/v1/token',
    new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: user.tokens.refreshToken,
      redirect_uri: process.env.AIRTABLE_REDIRECT_URI,
    }).toString(),
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${basic}` } }
  );

  user.tokens.accessToken = r.data.access_token;
  user.tokens.refreshToken = r.data.refresh_token ?? user.tokens.refreshToken;
  user.tokens.expiresIn   = r.data.expires_in;
  user.tokens.obtainedAt  = new Date();
  await user.save();
}

// ========== CRUD ========== 

// Create form
router.post('/', async (req, res) => {
  try {
    const { userId } = req.session;
    const form = await Form.create({ ...req.body, ownerUserId: userId });
    res.json({ form });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Get one (viewer)
router.get('/:id', async (req, res) => {
  const form = await Form.findById(req.params.id);
  if (!form) return res.status(404).json({ error: 'Not found' });
  res.json({ form });
});

// List my forms  ✅
router.get('/', async (req, res) => {
  const forms = await Form.find({ ownerUserId: req.session.userId })
    .select('_id title baseId tableId createdAt updatedAt');
  res.json({ forms });
});

// Delete my form  ✅
router.delete('/:id', async (req, res) => {
  await Form.deleteOne({ _id: req.params.id, ownerUserId: req.session.userId });
  res.json({ ok: true });
});

// Submit → Airtable  (with 401 refresh) ✅
router.post('/:id/submit', async (req, res) => {
  let payloadFields = {};
  try {
    const { userId } = req.session;
    const { user, client } = await getClient(userId);

    const form = await Form.findById(req.params.id);
    if (!form) return res.status(404).json({ error: 'Form not found' });

    // format values per type
    const toAirtableValue = (q, v) => {
      if (q.type === 'multipleAttachments') {
        const urls = Array.isArray(v) ? v : String(v).split(',').map(s => s.trim()).filter(Boolean);
        return urls.map(url => ({ url }));
      }
      if (q.type === 'multipleSelects') return Array.isArray(v) ? v : [v];
      return v; // singleLineText, longText, singleSelect
    };

    // server-side validation for visible required fields (viewer already filters)
    for (const q of form.questions) {
      const v = req.body[q.airtableFieldId];
      if (q.required && (v === undefined || v === '' || (Array.isArray(v) && v.length === 0))) {
        return res.status(400).json({ error: `Missing required: ${q.label || q.airtableFieldId}` });
      }
      if (v !== undefined) payloadFields[q.airtableFieldId] = toAirtableValue(q, v);
    }

    // try once
    const makeRecord = () => client.post(`/v0/${form.baseId}/${form.tableId}`, { fields: payloadFields });
    try {
      const r = await makeRecord();
      return res.json({ ok: true, record: r.data });
    } catch (err) {
      if (err?.response?.status === 401) {
        await refreshToken(user);
        const { client: c2 } = await getClient(userId);
        const r2 = await c2.post(`/v0/${form.baseId}/${form.tableId}`, { fields: payloadFields });
        return res.json({ ok: true, record: r2.data });
      }
      throw err;
    }
  } catch (e) {
    res.status(400).json({ error: e.response?.data || e.message, sent: payloadFields });
  }
});

export default router;
