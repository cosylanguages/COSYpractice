'use strict';
// Shared setup for the browser tests: serve the repo, replace the network with committed fixtures.
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..', '..');
const FIX = path.join(__dirname, 'fixtures');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

/** A tiny static server for the repo (no dependencies). Resolves to { url, close }. */
function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel.endsWith('/')) rel += 'index.html';
      const f = path.join(ROOT, rel);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    }).listen(0, '127.0.0.1', () => resolve({ url: 'http://127.0.0.1:' + srv.address().port, close: () => new Promise(r => srv.close(r)) }));
  });
}

const CORS = { 'access-control-allow-origin': '*' };

/** Answer COSYdictionary and COSYmanuals from fixtures; refuse every other outside request. */
async function stubNetwork(page, localOrigin) {
  await page.route(u => !u.href.startsWith(localOrigin), async r => {
    const url = r.request().url();
    let m = url.match(/COSYdictionary\/(vocabulary\/[a-z]{2}\/.+?)(\?.*)?$/);
    if (m) {
      const f = path.join(FIX, 'cosydictionary', m[1]);
      if (f.startsWith(FIX) && fs.existsSync(f)) return r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: fs.readFileSync(f) });
      return r.fulfill({ status: 404, headers: CORS, body: '' });
    }
    m = url.match(/COSYmanuals\/[0-9a-f]{40}\/data\/grammar\/confusions_(\w+)\.json$/);
    if (m) {
      const f = path.join(FIX, 'confusions_' + m[1] + '.json');
      if (fs.existsSync(f)) return r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: fs.readFileSync(f) });
      return r.fulfill({ status: 404, headers: CORS, body: '' });
    }
    return r.abort();
  });
}

const strip = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

function reporter() {
  const r = { pass: 0, fail: 0, ok(cond, msg) { if (cond) { r.pass++; console.log('ok   ' + msg); } else { r.fail++; console.log('FAIL ' + msg); } } };
  return r;
}

module.exports = { serve, stubNetwork, strip, reporter, ROOT };
