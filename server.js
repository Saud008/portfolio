// Small static server, no packages needed:  node server.js
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000, ROOT = __dirname;
const PAGES = { '/': 'index.html', '/portfolio': 'index.html', '/reel': 'reel.html' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
const PUBLIC = /^\/(index\.html|reel\.html|styles\.css|script\.js|assets\/[\w.-]+)$/;

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/portfolio/' || url === '/reel/') { res.writeHead(302, { Location: url.slice(0, -1) }); return res.end(); }
  const file = PAGES[url] || (PUBLIC.test(url) && url.slice(1));
  if (!file) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
  fs.readFile(path.join(ROOT, file), (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => console.log(`Website: http://localhost:${PORT}/portfolio\nReel version: http://localhost:${PORT}/reel`))
  .on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Try: PORT=3001 node server.js` : e.message); process.exit(1); });
