import { createServer } from 'node:http';

// Synthetic, credential-free fault origin. No upstream requests or file writes.
const server = createServer((request, response) => {
  if (request.headers.authorization || request.headers.cookie || request.headers.apikey) {
    response.writeHead(403).end(); return;
  }
  if (request.method === 'POST' && request.url === '/results') {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', chunk => { body += chunk; if (body.length > 32000) request.destroy(); });
    request.on('end', () => {
      console.log(JSON.stringify(JSON.parse(body)));
      response.writeHead(200).end('ok');
    });
    return;
  }
  if (request.method !== 'GET' || !['/healthy', '/truncate', '/stall'].includes(request.url ?? '')) {
    response.writeHead(404).end(); return;
  }
  const healthy = request.url === '/healthy';
  response.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': healthy ? 11 : 100 });
  response.flushHeaders();
  if (healthy) response.end('{"ok":true}');
  else {
    response.write(request.url === '/stall' ? '{"ok":' : '{"ok":true}');
    const timer = setTimeout(() => response.destroy(), request.url === '/stall' ? 10000 : 150);
    response.on('close', () => clearTimeout(timer));
  }
});
server.listen(18789, '127.0.0.1', () => console.log('Synthetic transport origin on loopback:18789'));
process.on('SIGINT', () => { server.closeAllConnections(); server.close(); });
