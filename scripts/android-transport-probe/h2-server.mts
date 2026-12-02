import { createSecureServer, type ServerHttp2Stream, type IncomingHttpHeaders } from 'node:http2';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { createServer as createTcpServer, connect, type Socket } from 'node:net';

const evidence = process.argv[2];
if (!evidence || !isAbsolute(evidence)) throw Error('Provide an absolute private fixture directory');
const links = new Map<number, { blocked: boolean; downstream: Socket; upstream: Socket }>();
const requests: { path: string; connection: number | undefined; method: string | undefined }[] = [];
let commands = 0;
// Trust this short-lived certificate only in the separate probe package. No
// Windows trust installation, external upstream, account session or TLS bypass.
const origin = createSecureServer({ key: readFileSync(join(evidence, 'key.pem')), cert: readFileSync(join(evidence, 'res/raw/probe_certificate.pem')) });
origin.on('sessionError', () => {});
origin.on('stream', (stream: ServerHttp2Stream, headers: IncomingHttpHeaders) => {
  stream.on('error', () => {});
  const path = headers[':path']?.replace(/^\/rest\/v1/, '');
  if (headers.authorization || headers.cookie || headers.apikey || !path ||
      !['/healthy', '/cut', '/stall', '/command'].includes(path) ||
      headers[':method'] !== (path === '/command' ? 'POST' : 'GET')) {
    stream.respond({ ':status': 403 }); stream.end(); return;
  }
  const port = stream.session?.socket.remotePort;
  requests.push({ path, connection: port, method: headers[':method'] });
  if (requests.length > 500) requests.shift();
  console.log(JSON.stringify({ event: 'request', path, connection: port }));
  stream.respond({ ':status': 200, 'content-type': 'application/json', 'content-length': path === '/cut' || path === '/stall' ? '100' : '11' });
  if (path === '/cut' || path === '/stall') {
    stream.write('{"ok":');
    if (path === '/cut') setTimeout(() => {
      const link = port ? links.get(port) : undefined;
      if (link) { link.blocked = true; console.log(JSON.stringify({ event: 'blackhole', connection: port })); }
    }, 100);
  } else if (path === '/command') {
    commands++;
    stream.resume();
    setTimeout(() => { if (!stream.destroyed) stream.end('{"ok":true}'); }, 800);
  } else stream.end('{"ok":true}');
});
const proxy = createTcpServer(downstream => {
  const upstream = connect(18791, '127.0.0.1');
  const link = { blocked: false, downstream, upstream };
  let port: number | undefined;
  upstream.on('connect', () => { port = upstream.localPort; links.set(port!, link); });
  downstream.on('data', chunk => { if (!link.blocked) upstream.write(chunk); });
  upstream.on('data', chunk => { if (!link.blocked) downstream.write(chunk); });
  for (const socket of [upstream, downstream]) {
    socket.on('error', () => {});
    socket.on('close', () => { if (port) links.delete(port); upstream.destroy(); downstream.destroy(); });
  }
});
const reports = createServer((req, res) => {
  if (req.method !== 'POST' || req.url !== '/results' || req.headers.authorization || req.headers.cookie || req.headers.apikey) { res.writeHead(403).end(); return; }
  let body = '';
  req.setEncoding('utf8');
  req.on('data', chunk => { body += chunk; if (body.length > 32000) req.destroy(); });
  req.on('end', () => {
    try {
      const result: unknown = JSON.parse(body);
      const receipt = { result, requests: [...requests], commands };
      writeFileSync(join(evidence, `native-result-${Date.now()}.json`), JSON.stringify(receipt, null, 2), { flag: 'wx' });
      console.log(JSON.stringify(receipt));
      requests.length = 0; commands = 0;
      res.end('ok');
    } catch { res.writeHead(400).end(); }
  });
});
origin.listen(18791, '127.0.0.1');
proxy.listen(18790, '127.0.0.1', () => console.log('Loopback TLS HTTP/2 fixture ready'));
reports.listen(18789, '127.0.0.1');
process.on('SIGINT', () => {
  for (const link of links.values()) { link.upstream.destroy(); link.downstream.destroy(); }
  origin.close(); proxy.close(); reports.closeAllConnections(); reports.close();
});
