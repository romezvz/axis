// Local stand-in for Cloudflare Workers static assets: serves a production build with the rules
// of public/_headers (CSP included) and public/_redirects, and the app's not-found mode.
// Usage: node serve.cjs <dist/browser> <port> [spa|404]
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const root = path.resolve(process.argv[2]);
const port = +process.argv[3] || 4310;
const mode = process.argv[4] || 'spa';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
};

// _headers: a path pattern line, then indented "Name: value" lines. `*` matches anything.
const rules = [];
const headersFile = path.join(root, '_headers');
if (fs.existsSync(headersFile)) {
  let current = null;
  for (const line of fs.readFileSync(headersFile, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      const re = new RegExp('^' + line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
      rules.push((current = { re, headers: [] }));
    } else if (current) {
      const i = line.indexOf(':');
      current.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    }
  }
}

// _redirects: "from to [status]", exact paths only. 200 serves the target under the same address.
const redirectsFile = path.join(root, '_redirects');
const redirects = fs.existsSync(redirectsFile)
  ? fs
      .readFileSync(redirectsFile, 'utf8')
      .split(/\r?\n/)
      .filter((line) => line.trim() && !line.startsWith('#'))
      .map((line) => line.trim().split(/\s+/))
  : [];

http
  .createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const [, to, code = '302'] = redirects.find(([from]) => from === urlPath) || [];
    if (to && code !== '200') return res.writeHead(+code, { Location: to }).end();
    let file = path.join(root, to || urlPath);
    let status = 200;
    const exists = file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile();
    if (!exists) {
      const index = path.join(file, 'index.html');
      if (fs.existsSync(index)) file = index;
      else if (mode === '404' && urlPath !== '/' && !to) [file, status] = [path.join(root, '404.html'), 404];
      else file = path.join(root, 'index.html');
    }
    const headers = { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' };
    for (const rule of rules) if (rule.re.test(urlPath)) for (const [k, v] of rule.headers) headers[k] = v;
    // Text responses are compressed, as Cloudflare does (brotli when the client accepts it).
    const compressible = /text|javascript|json|xml|svg|manifest/.test(headers['Content-Type']);
    const brotli = compressible && /\bbr\b/.test(req.headers['accept-encoding'] || '');
    const gzip = compressible && !brotli && /gzip/.test(req.headers['accept-encoding'] || '');
    if (brotli) headers['Content-Encoding'] = 'br';
    if (gzip) headers['Content-Encoding'] = 'gzip';
    if (compressible) headers['Vary'] = 'Accept-Encoding';
    res.writeHead(status, headers);
    const stream = fs.createReadStream(file);
    if (brotli) stream.pipe(zlib.createBrotliCompress()).pipe(res);
    else if (gzip) stream.pipe(zlib.createGzip()).pipe(res);
    else stream.pipe(res);
  })
  .listen(port, () => console.log(`serving ${root} on ${port} (${mode}, ${rules.length} header rules)`));
