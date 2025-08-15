MERN Airtable Form Builder

Create dynamic forms from your Airtable schema, apply conditional logic, and save responses straight into Airtable.

Demo screenshots/gif
docs/demo.gif or paste links here

Tech Stack

Frontend: React (Vite), React Router, Axios

Backend: Node.js, Express, MongoDB (Mongoose), cookie-session

OAuth: Airtable OAuth 2.0 (Authorization Code + PKCE / Basic for token exchange)

Features

🔐 Login with Airtable (OAuth)

📚 Pick Base → Table → Fields (Supported: Short text, Long text, Single select, Multi select, Attachment)

✏️ Label overrides, required flags

⚙️ Conditional logic (showIf: eq / neq / includes)

👀 Viewer applies visibility while the user types

✅ Submit creates a record in Airtable

➕ (Bonus) My Forms dashboard (list / copy share link / delete)

👁️ (Bonus) Preview mode (/form/:id?preview=1)

Prerequisites

Node.js 18+ (or 20+)

MongoDB (Atlas or local)

Airtable account (to register an OAuth app)

Environment Files

Create these two files and fill in values.

backend/.env.example

PORT=4000
CORS_ORIGIN=http://localhost:5173
SESSION_SECRET=replace_me
MONGO_URI=your_mongodb_uri

AIRTABLE_CLIENT_ID=your_client_id
AIRTABLE_CLIENT_SECRET=your_client_secret
AIRTABLE_REDIRECT_URI=http://localhost:4000/api/auth/callback
AIRTABLE_SCOPES=data.records:read data.records:write schema.bases:read


frontend/.env.example

VITE_API_URL=http://localhost:4000/api


Copy each *.example to .env and replace values.

Local Setup
1) Backend
cd backend
cp .env.example .env
npm i
npm run dev


Runs at http://localhost:4000.

2) Frontend
cd frontend
cp .env.example .env
npm i
npm run dev


Open http://localhost:5173.

Airtable OAuth Setup

Go to Airtable → Builder Hub → OAuth integrations → Register.

Redirect URI:
http://localhost:4000/api/auth/callback

Scopes (minimum):

data.records:read

data.records:write

schema.bases:read

Copy Client ID / Client secret into backend/.env.

If you change the redirect URI, update it both in Airtable and in your .env.

How Conditional Logic Works

Each question may include an optional showIf rule:

{
  "dependsOnFieldId": "fldPrev",  // Airtable field ID of a previous question
  "operator": "eq | neq | includes",
  "value": "Engineer"
}


The viewer evaluates this for the current answers:

eq — show if previous answer equals value (single select/text)

neq — show if previous answer does not equal value

includes — show if the previous answer array contains value (multi select)

Hidden questions are ignored by validation and not submitted.

End-to-End Flow

Connect Airtable and grant access.

Form Builder: Choose Base → Table → Fields (supported types), set labels/required, add optional showIf.

Save → You get a Form ID and go to /form/:id.

Form Viewer: Fill; visibility updates live based on previous answers.

Submit → server creates a record in your Airtable table.

Field Value Formats (what the server sends to Airtable)

Single/Long text → string

Single select → the option name string

Multi select → array of option names: ["A","B"]

Attachment (MVP) → array of { url } objects:
[{ "url": "https://…" }, { "url": "https://…" }]
(Paste public URLs, comma-separated in the UI)

API Routes (summary)

Airtable meta

GET /api/airtable/bases — current user’s bases

GET /api/airtable/tables?baseId=appXXXX

GET /api/airtable/fields?baseId=appXXXX&tableId=tblXXXX
(returns only supported field types + options)

Forms

POST /api/forms — create form (owner, baseId, tableId, questions…)

GET /api/forms/:id — get form schema for viewer

POST /api/forms/:id/submit — submit answers → create Airtable record

Dashboard (bonus)

GET /api/forms — list current user’s forms

DELETE /api/forms/:id — delete a form owned by current user

Deployment
Backend (Render / Railway / Fly)

Set env vars from backend/.env.example.

CORS_ORIGIN → your production frontend URL.

Cookies in production:

secure: true

sameSite: 'none'

httpOnly: true

Add production redirect URI in Airtable:

https://YOUR-BACKEND/api/auth/callback


Keep AIRTABLE_CLIENT_ID/SECRET in server env.

Frontend (Vercel / Netlify)

Set VITE_API_URL → https://YOUR-BACKEND/api

Build: npm run build

Token Refresh (safety)

If Airtable returns 401 (expired token), the server refreshes once and retries automatically (using your refresh_token). Keep:

AIRTABLE_CLIENT_ID

AIRTABLE_CLIENT_SECRET

AIRTABLE_REDIRECT_URI

correct in backend/.env.

Troubleshooting

invalid_client
Client ID/Secret mismatch or wrong redirect URI. Make sure Airtable and .env match exactly.

“Must include both code_challenge and code_challenge_method”
Start auth from the backend’s /api/auth/login (PKCE flow), not a direct URL you typed manually.

CORS or cookies not set
Use the same http/https scheme across apps; set CORS_ORIGIN properly; don’t block third-party cookies.

No bases returned
In the Airtable consent screen, click Add a base/Add all resources before Grant access.

Attachments not appearing
Use public URLs. Private/local files require an uploader—out of scope for the MVP.

Project Structure (high level)
backend/
  src/
    models/
      User.js
      Form.js
    routes/
      auth.js
      airtable.js
      forms.js
    server.js
  .env.example

frontend/
  src/
    pages/
      Builder.jsx
      FormViewer.jsx
      FormsDashboard.jsx   # bonus
    api/client.js
    main.jsx
    App.jsx
  .env.example
