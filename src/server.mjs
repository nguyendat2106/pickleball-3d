// Pickleball 3D — máy tính làm màn hình, điện thoại làm vợt.
// Chạy:  node pickleball.mjs     (không cần cài thêm gói nào, chỉ cần Node 18+)
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HTTP_PORT = Number(process.env.PORT || 3000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);

// __HOST_HTML__ / __PHONE_HTML__ are filled in by build.mjs
const HOST_HTML = globalThis.__HOST_HTML__ ?? fs.readFileSync(new URL('./host.html', import.meta.url), 'utf8');
const PHONE_HTML = globalThis.__PHONE_HTML__ ?? fs.readFileSync(new URL('./phone.html', import.meta.url), 'utf8');

// ---------- địa chỉ mạng LAN ----------
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const i of list || []) {
      if (i.family === 'IPv4' && !i.internal) out.push({ name, address: i.address });
    }
  }
  const score = (a) => (/^192\.168\./.test(a) ? 0 : /^10\./.test(a) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(a) ? 2 : 3);
  return out.sort((a, b) => score(a.address) - score(b.address));
}
const addrs = lanAddresses();
const LAN_IP = process.env.HOST_IP || addrs[0]?.address || '127.0.0.1';

// ---------- chứng chỉ HTTPS tự tạo (iPhone chỉ cho đọc cảm biến trên HTTPS) ----------
function ensureCert(ip) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dir = path.join(process.env.PICKLEBALL_CERT_DIR || here, '.pickleball-cert');
  const key = path.join(dir, `key-${ip}.pem`);
  const cert = path.join(dir, `cert-${ip}.pem`);
  if (!fs.existsSync(key) || !fs.existsSync(cert)) {
    fs.mkdirSync(dir, { recursive: true });
    const cnf = path.join(dir, `openssl-${ip}.cnf`);
    fs.writeFileSync(
      cnf,
      `[req]
distinguished_name=dn
x509_extensions=v3
prompt=no
[dn]
CN=pickleball.local
[v3]
subjectAltName=@alt
basicConstraints=CA:FALSE
[alt]
IP.1=${ip}
IP.2=127.0.0.1
DNS.1=localhost
`
    );
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365',
      '-keyout', key, '-out', cert, '-config', cnf, '-extensions', 'v3'], { stdio: 'ignore' });
  }
  return { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
}

// ---------- trạng thái chia sẻ ----------
const hostStreams = new Set(); // SSE tới trang game trên máy tính
let phoneCmds = []; // lệnh từ máy tính gửi xuống điện thoại (đi kèm phản hồi POST)

function pushToHosts(obj) {
  const line = `data: ${JSON.stringify(obj)}\n\n`;
  for (const res of hostStreams) res.write(line);
}

function readBody(req, limit = 1 << 20) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const chunks = [];
    req.on('data', (c) => {
      n += c.length;
      if (n > limit) { reject(new Error('too big')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  const send = (code, type, body) => {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(body);
  };

  if (req.method === 'GET' && url.pathname === '/') {
    return send(200, 'text/html; charset=utf-8',
      HOST_HTML.replaceAll('__PHONE_URL__', `https://${LAN_IP}:${HTTPS_PORT}/phone`));
  }
  if (req.method === 'GET' && url.pathname === '/phone') return send(200, 'text/html; charset=utf-8', PHONE_HTML);

  if (req.method === 'GET' && url.pathname === '/api/host-events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store',
      Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
    });
    res.socket?.setNoDelay(true);
    res.write('retry: 500\n\n');
    hostStreams.add(res);
    const ka = setInterval(() => res.write(': ka\n\n'), 15000);
    req.on('close', () => { clearInterval(ka); hostStreams.delete(res); });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/phone') {
    readBody(req).then((raw) => {
      let msgs = [];
      try { msgs = JSON.parse(raw); } catch { /* ignore */ }
      if (Array.isArray(msgs)) for (const m of msgs) pushToHosts(m);
      const cmds = phoneCmds; phoneCmds = [];
      send(200, 'application/json', JSON.stringify({ cmds }));
    }).catch(() => send(400, 'text/plain', 'bad'));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/host-cmd') {
    readBody(req).then((raw) => {
      try { phoneCmds.push(JSON.parse(raw)); } catch { /* ignore */ }
      send(200, 'application/json', '{}');
    }).catch(() => send(400, 'text/plain', 'bad'));
    return;
  }

  send(404, 'text/plain', 'not found');
}

function tune(server) {
  server.keepAliveTimeout = 60000;
  server.on('connection', (s) => s.setNoDelay(true));
  server.on('secureConnection', (s) => s.setNoDelay(true));
}

const httpServer = http.createServer(handler);
tune(httpServer);
httpServer.listen(HTTP_PORT, () => {
  let ok = true;
  try {
    const httpsServer = https.createServer(ensureCert(LAN_IP), handler);
    tune(httpsServer);
    httpsServer.listen(HTTPS_PORT);
  } catch (e) {
    ok = false;
    console.error('\n⚠️  Không tạo được chứng chỉ HTTPS (cần lệnh "openssl"):', e.message);
  }
  console.log('\n🏓  Pickleball 3D đang chạy!\n');
  console.log(`   1) Trên MÁY TÍNH, mở:   http://localhost:${HTTP_PORT}`);
  if (ok) {
    console.log(`   2) Trên ĐIỆN THOẠI (cùng Wi-Fi): quét mã QR hiện trên màn hình,`);
    console.log(`      hoặc mở Safari và gõ:  https://${LAN_IP}:${HTTPS_PORT}/phone`);
  }
  if (addrs.length > 1) {
    console.log('\n   (Máy có nhiều mạng. Nếu điện thoại không vào được, thử địa chỉ khác bằng HOST_IP=...:)');
    for (const a of addrs) console.log(`    - ${a.address}  (${a.name})`);
  }
  console.log('\n   Nhấn Ctrl+C để dừng.\n');
});
