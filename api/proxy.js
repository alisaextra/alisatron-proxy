// Alisatron 3000 — прокси для Google Gemini на Vercel
// Браузер шлёт запрос сюда, функция пересылает его в Google и возвращает ответ.
// Делает Google стабильным из любой страны и снимает CORS.

const GOOGLE = 'https://generativelanguage.googleapis.com';

export default async function handler(req, res) {
  // CORS-заголовки
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, x-goog-api-key, authorization');

  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  // всё после /api/proxy дописываем к адресу Google
  // напр. /api/proxy/v1beta/models/... → googleapis.com/v1beta/models/...
  const path = req.url.replace(/^\/api\/proxy/, '');
  const target = GOOGLE + path;

  // собираем заголовки (ключ Google) и тело
  const headers = {};
  if (req.headers['x-goog-api-key']) headers['x-goog-api-key'] = req.headers['x-goog-api-key'];
  if (req.headers['content-type']) headers['content-type'] = req.headers['content-type'];

  let body;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    body = await readBody(req);
  }

  try {
    const googleResp = await fetch(target, { method: req.method, headers, body });
    const buf = Buffer.from(await googleResp.arrayBuffer());
    const ct = googleResp.headers.get('content-type');
    if (ct) res.setHeader('content-type', ct);
    res.status(googleResp.status).send(buf);
  } catch (e) {
    res.status(502).json({ error: { message: 'Прокси не смог связаться с Google: ' + e.message } });
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export const config = { api: { bodyParser: false } };
