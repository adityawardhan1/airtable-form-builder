import express from 'express';
import axios from 'axios';
import crypto from 'crypto';
import { User } from '../models/User.js';

const router = express.Router();
const {
  AIRTABLE_CLIENT_ID,
  AIRTABLE_CLIENT_SECRET,
  AIRTABLE_REDIRECT_URI,
  AIRTABLE_SCOPES,
  CORS_ORIGIN
} = process.env;

// helpers
const b64url = (buf) =>
  buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');

const sha256 = (str) => crypto.createHash('sha256').update(str).digest();

// STEP 1: Redirect to Airtable with PKCE
router.get('/login', (req, res) => {
  const state = crypto.randomBytes(16).toString('hex');
  const codeVerifier = b64url(crypto.randomBytes(64));
  const codeChallenge = b64url(sha256(codeVerifier));

  // keep state + verifier in session
  req.session.state = state;
  req.session.codeVerifier = codeVerifier;

  const params = new URLSearchParams({
    client_id: AIRTABLE_CLIENT_ID,
    redirect_uri: AIRTABLE_REDIRECT_URI,
    response_type: 'code',
    scope: AIRTABLE_SCOPES,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'consent',
  });

  return res.redirect(`https://airtable.com/oauth2/v1/authorize?${params.toString()}`);
});

// STEP 2: Callback → exchange code for tokens (include code_verifier)
router.get('/callback', async (req, res) => {
  try {
    const { code, state, error, error_description } = req.query;
    if (error) {
      return res.status(400).json({ error, error_description });
    }
    if (!code || state !== req.session.state || !req.session.codeVerifier) {
      return res.status(400).json({ error: 'Invalid OAuth state or code' });
    }

    const basic = Buffer.from(`${AIRTABLE_CLIENT_ID}:${AIRTABLE_CLIENT_SECRET}`).toString('base64');

    const tokenResp = await axios.post(
      'https://airtable.com/oauth2/v1/token',
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: AIRTABLE_REDIRECT_URI,
        code_verifier: req.session.codeVerifier,  // <-- PKCE
      }).toString(),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${basic}`,
        },
      }
    );

    const tokens = {
      accessToken: tokenResp.data.access_token,
      refreshToken: tokenResp.data.refresh_token,
      tokenType: tokenResp.data.token_type,
      expiresIn: tokenResp.data.expires_in,
      obtainedAt: new Date(),
    };

    // fetch profile
    const me = await axios.get('https://api.airtable.com/v0/meta/whoami', {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });

    let user = await User.findOne({ airtableUserId: me.data.id });
    if (!user) user = new User({ airtableUserId: me.data.id });
    user.email = me.data.email || user.email;
    user.name  = me.data.name  || user.name;
    user.tokens = tokens;
    await user.save();

    // Store access token in session for API calls
    req.session.accessToken = tokens.accessToken;
    req.session.userId = user._id.toString();
    req.session.setAt = Date.now(); // debug

    console.log('Set session userId:', req.session.userId);

    // clear sensitive session values
    req.session.state = undefined;
    req.session.codeVerifier = undefined;

    return res.redirect(`${CORS_ORIGIN}/`);
  } catch (err) {
    console.error('OAuth Error:', err.response?.data || err.message || err);
    return res.status(500).json({ error: err.response?.data || err.message });
  }
});

export default router;
