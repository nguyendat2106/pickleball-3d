// Gộp src/ thành một file duy nhất: pickleball.mjs
import fs from 'node:fs';
const r = (f) => fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8');
const head = `globalThis.__HOST_HTML__ = ${JSON.stringify(r('host.html'))};\nglobalThis.__PHONE_HTML__ = ${JSON.stringify(r('phone.html'))};\n`;
fs.writeFileSync(new URL('./pickleball.mjs', import.meta.url), head + r('server.mjs'));
console.log('ok pickleball.mjs');
