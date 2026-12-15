const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');

const dirIdx = process.argv.indexOf('--dir');
const dirArg = dirIdx >= 0 && process.argv[dirIdx + 1] ? process.argv[dirIdx + 1] : process.env.SERVE_DIR || '.';
const root = path.resolve(__dirname, dirArg);
const port = Number(process.env.PORT) || (dirArg !== '.' ? 8789 : 8788);
const url = `http://127.0.0.1:${port}`;
const shouldOpen = process.argv.includes('--open') || process.argv.includes('-o');
const pathIdx = process.argv.indexOf('--path');
const openPath = pathIdx >= 0 && process.argv[pathIdx + 1] ? process.argv[pathIdx + 1] : '/';
const openUrl = url + (openPath.startsWith('/') ? openPath : '/' + openPath);

function openBrowser(targetUrl) {
  try {
    let child;
    if (process.platform === 'win32') {
      // cmd treats a bare & as a command separator, so escape it for start.
      child = spawn('cmd', ['/c', 'start', '', targetUrl.replace(/&/g, '^&')], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      });
    } else if (process.platform === 'darwin') {
      child = spawn('open', [targetUrl], { detached: true, stdio: 'ignore' });
    } else {
      child = spawn('xdg-open', [targetUrl], { detached: true, stdio: 'ignore' });
    }
    child.unref();
  } catch (err) {
    console.warn(`Could not auto-open browser: ${err.message}. Open ${targetUrl} manually.`);
  }
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const compressible = new Set(['.html', '.js', '.css', '.json', '.svg']);
const gzipCache = new Map();

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const safe = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(root, safe);

  fs.stat(filePath, (statErr, stat) => {
    if (statErr || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': 'no-cache' });
      res.end();
      return;
    }
    const headers = {
      'Content-Type': types[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache',
      ETag: etag,
    };
    const acceptsGzip = /\bgzip\b/i.test(req.headers['accept-encoding'] || '');
    if (acceptsGzip && compressible.has(ext) && stat.size > 1024) {
      const cached = gzipCache.get(filePath);
      if (cached && cached.etag === etag) {
        headers['Content-Encoding'] = 'gzip';
        headers.Vary = 'Accept-Encoding';
        res.writeHead(200, headers);
        res.end(cached.buf);
        return;
      }
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not found');
          return;
        }
        zlib.gzip(data, { level: 6 }, (zErr, zBuf) => {
          if (zErr) {
            res.writeHead(200, headers);
            res.end(data);
            return;
          }
          gzipCache.set(filePath, { etag, buf: zBuf });
          headers['Content-Encoding'] = 'gzip';
          headers.Vary = 'Accept-Encoding';
          res.writeHead(200, headers);
          res.end(zBuf);
        });
      });
      return;
    }
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      res.writeHead(200, headers);
      res.end(data);
    });
  });
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.log(`Disc Golf server is already running at ${url}`);
    if (shouldOpen) openBrowser(openUrl);
    process.exit(0);
  }
  console.error('Server error:', err);
  process.exit(1);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Disc Golf  ${url}`);
  if (shouldOpen) openBrowser(openUrl);
});
