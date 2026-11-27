const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 8000;
const DIRECTORY = __dirname;
const DATA_FILE = path.join(DIRECTORY, 'cloud_data.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function sendJson(res, data, code = 200) {
  const buf = Buffer.from(JSON.stringify(data), 'utf-8');
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': buf.length,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Cache-Control': 'no-cache, no-store, must-revalidate'
  });
  res.end(buf);
}

const server = http.createServer((req, res) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  const parsed = url.parse(req.url, true);
  const action = parsed.query.action || '';

  // Handle API
  if (parsed.pathname === '/api/index.php' || parsed.pathname === '/api/') {
    let raw = '';
    req.on('data', chunk => { raw += chunk; });
    req.on('end', () => {
      let body = {};
      try { if (raw) body = JSON.parse(raw); } catch (e) {}

      const nowMs = Date.now();

      if (action === 'stats') {
        return sendJson(res, { ok: true, teachers: 679, subjects: 507, online: 15, ms: nowMs });
      }

      if (action === 'sync') {
        return sendJson(res, {
          ok: true,
          user: { login: 'qwerty123', name: 'sgdsg', region: 'Toshkent shahri', district: 'Yunusobod tumani' },
          pubkey: null,
          items: [],
          ms: nowMs
        });
      }

      if (action === 'login') {
        const login = body.login || 'qwerty123';
        const name = body.name || (login === 'qwerty123' ? 'sgdsg' : login);
        return sendJson(res, {
          ok: true,
          token: `token-${login}-${nowMs}`,
          user: { login, name, region: 'Toshkent shahri', district: 'Yunusobod tumani' },
          items: [],
          ms: nowMs
        });
      }

      if (action === 'register') {
        const login = body.login || 'user';
        const name = body.name || 'O\'qituvchi';
        return sendJson(res, {
          ok: true,
          token: `token-${login}-${nowMs}`,
          user: { login, name, region: body.region || '', district: body.district || '' },
          ms: nowMs
        });
      }

      if (action === 'cloud') {
        const changes = body.changes || {};
        let cloudStore = {};
        if (fs.existsSync(DATA_FILE)) {
          try { cloudStore = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')); } catch (e) {}
        }
        if (typeof changes === 'object' && !Array.isArray(changes)) {
          for (const [k, v] of Object.entries(changes)) {
            if (v && v.del) delete cloudStore[k];
            else if (v && v.v !== undefined) cloudStore[k] = v.v;
            else cloudStore[k] = v;
          }
        }
        try { fs.writeFileSync(DATA_FILE, JSON.stringify(cloudStore, null, 2), 'utf-8'); } catch (e) {}
        return sendJson(res, { ok: true, since: nowMs, items: {}, ms: nowMs });
      }

      if (['profile', 'request', 'logout', 'ad_event'].includes(action)) {
        return sendJson(res, { ok: true, status: 'approved', ms: nowMs });
      }

      return sendJson(res, { ok: true, ms: nowMs });
    });
    return;
  }

  // Static files
  let safePath = path.normalize(decodeURIComponent(parsed.pathname)).replace(/^(\.\.[\/\\])+/, '');
  if (safePath === '/' || safePath === '\\') safePath = '/index.html';
  const filePath = path.join(DIRECTORY, safePath);

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 Not Found');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});

server.listen(PORT, () => {
  console.log('='.repeat(60));
  console.log(`  BSB / ÇSB Baholash Dasturi (myhisobot.uz kloni)`);
  console.log(`  Server ishga tushdi: http://localhost:${PORT}`);
  console.log(`  Lokal manzil:        http://127.0.0.1:${PORT}`);
  console.log('='.repeat(60));
});
