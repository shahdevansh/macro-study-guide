// Vercel Serverless: Analytics Event Collector
// POST /api/collect — appends events to Google Sheets
// GET /api/collect — reads events from Google Sheets

async function getAccessToken() {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    })
  });
  const data = await res.json();
  return data.access_token;
}

async function appendToSheet(accessToken, rows) {
  const sheetId = process.env.ANALYTICS_SHEET_ID;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/Sheet1!A:J:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
  
  const values = rows.map(evt => [
    evt.timestamp || new Date().toISOString(),
    evt.event || '',
    evt.page || '',
    evt.userId || '',
    evt.session || '',
    evt.question || '',
    evt.correct !== undefined ? String(evt.correct) : '',
    evt.dwellSeconds || '',
    evt.depth || evt.maxScrollDepth || '',
    JSON.stringify(evt).substring(0, 500)
  ]);
  
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ values })
  });
  
  return res.json();
}

async function readFromSheet(accessToken, since) {
  const sheetId = process.env.ANALYTICS_SHEET_ID;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/Sheet1!A:J`;
  
  const res = await fetch(url, {
    headers: { 'Authorization': `Bearer ${accessToken}` }
  });
  const data = await res.json();
  
  if (!data.values || data.values.length < 2) {
    return { events: [], total: 0 };
  }
  
  const headers = data.values[0];
  const rows = data.values.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => obj[h] = row[i] || '');
    return obj;
  });
  
  const sinceMs = parseInt(since) || 0;
  const filtered = sinceMs > 0
    ? rows.filter(r => new Date(r.timestamp).getTime() > sinceMs)
    : rows;
  
  return { events: filtered, total: rows.length };
}

export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') return res.status(200).end();
  
  try {
    const accessToken = await getAccessToken();
    
    if (req.method === 'POST') {
      const batch = Array.isArray(req.body) ? req.body : [req.body];
      const result = await appendToSheet(accessToken, batch);
      return res.status(200).json({ ok: true, appended: batch.length });
    }
    
    if (req.method === 'GET') {
      const since = req.query.since || '0';
      const data = await readFromSheet(accessToken, since);
      return res.status(200).json(data);
    }
    
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Analytics error:', err);
    return res.status(500).json({ error: err.message });
  }
}
