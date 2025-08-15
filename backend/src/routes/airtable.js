import express from 'express';
import axios from 'axios';
import { User } from '../models/User.js';

const router = express.Router();

const allowedTypes = new Set([
  'singleLineText',      // Short text
  'longText',            // Long text
  'singleSelect',        // Single select
  'multipleSelects',     // Multi select
  'multipleAttachments', // Attachment
]);

async function getClient(userId) {
  const user = await User.findById(userId);
  if (!user?.tokens?.accessToken) throw new Error('Not authenticated');
  const client = axios.create({
    baseURL: 'https://api.airtable.com',
    headers: { Authorization: `Bearer ${user.tokens.accessToken}` }
  });
  return { user, client };
}

// GET /api/airtable/bases
router.get('/bases', async (req, res) => {
  try {
    const { userId } = req.session;
    const { client } = await getClient(userId);
    const r = await client.get('/v0/meta/bases');
    res.json({ bases: r.data.bases || [] });
  } catch (e) {
    res.status(401).json({ error: e.response?.data || e.message });
  }
});

// GET /api/airtable/tables?baseId=appXXXX
router.get('/tables', async (req, res) => {
  try {
    const { userId } = req.session;
    const { client } = await getClient(userId);
    const { baseId } = req.query;
    const r = await client.get(`/v0/meta/bases/${baseId}/tables`);
    // Return full tables (we'll filter fields on the fields route)
    res.json({ tables: r.data.tables.map(t => ({ id: t.id, name: t.name })) });
  } catch (e) {
    res.status(401).json({ error: e.response?.data || e.message });
  }
});

// GET /api/airtable/fields?baseId=appXXX&tableId=tblXXX
router.get('/fields', async (req, res) => {
  try {
    const { userId } = req.session;
    const { client } = await getClient(userId);
    const { baseId, tableId } = req.query;
    const r = await client.get(`/v0/meta/bases/${baseId}/tables`);
    const table = r.data.tables.find(t => t.id === tableId);
    if (!table) return res.status(404).json({ error: 'Table not found' });
    const fields = table.fields
      .filter(f => allowedTypes.has(f.type))
      .map(f => ({
        id: f.id,
        name: f.name,
        type: f.type,
        options: f.options || null, // for selects
      }));
    res.json({ table: { id: table.id, name: table.name }, fields });
  } catch (e) {
    res.status(401).json({ error: e.response?.data || e.message });
  }
});

export default router;
