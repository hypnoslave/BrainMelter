/* Encrypts private/export.js into export.locked.js with a password that you type here.
     node lock-export.mjs             set or change the export password
     node lock-export.mjs --restore   rebuild private/export.js from export.locked.js */
import { webcrypto as crypto } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = name => fileURLToPath(new URL(name, import.meta.url));
const SOURCE = at('private/export.js'), LOCKED = at('export.locked.js');
const ROUNDS = 600000, MIN = 12;
const b64 = v => Buffer.from(v).toString('base64');
const stop = text => { console.error(text); process.exit(1); };

/* Reads one line. In a terminal nothing typed is shown. */
let piped;
function ask(question) {
  process.stdout.write(question);
  const { stdin } = process;
  if (!stdin.isTTY) {
    piped ??= readFileSync(0, 'utf8').split(/\r?\n/);
    process.stdout.write('\n');
    return Promise.resolve(piped.shift() ?? '');
  }
  return new Promise(done => {
    let text = '';
    stdin.setRawMode(true); stdin.setEncoding('utf8'); stdin.resume();
    const finish = () => { stdin.off('data', read); stdin.setRawMode(false); stdin.pause(); process.stdout.write('\n'); };
    const read = chunk => {
      for (const c of chunk) {
        if (c === '\r' || c === '\n') { finish(); return done(text); }
        if (c === '\u0003') { finish(); process.exit(130); }
        if (c === '\u007f' || c === '\b') text = [...text].slice(0, -1).join('');
        else if (c >= ' ') text += c;
      }
    };
    stdin.on('data', read);
  });
}
async function keyFor(password, salt, rounds, use) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, raw, { name: 'AES-GCM', length: 256 }, false, [use]);
}

if (process.argv.includes('--restore')) {
  if (existsSync(SOURCE)) stop('private/export.js already exists. Move it away first.');
  const locked = JSON.parse(readFileSync(LOCKED, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, ''));
  const [salt, iv, data] = [locked.salt, locked.iv, locked.data].map(t => Buffer.from(t, 'base64'));
  const key = await keyFor(await ask('Export password: '), salt, locked.rounds, 'decrypt');
  const code = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data).catch(() => stop('That password is not right.'));
  mkdirSync(at('private'), { recursive: true });
  writeFileSync(SOURCE, Buffer.from(code));
  console.log('Restored private/export.js');
} else {
  if (!existsSync(SOURCE)) stop('private/export.js is missing. Run: node lock-export.mjs --restore');
  const password = await ask(`New export password (at least ${MIN} characters): `);
  if ([...password].length < MIN) stop(`Too short. The locked file is public, so use at least ${MIN} characters.`);
  if (password !== await ask('Type it again: ')) stop('The two passwords differ. Nothing changed.');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(password, salt, ROUNDS, 'encrypt');
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, readFileSync(SOURCE));
  writeFileSync(LOCKED, `window.LOCKED_EXPORT = ${JSON.stringify({ salt: b64(salt), iv: b64(iv), rounds: ROUNDS, data: b64(data) })};\n`);
  console.log('Locked. export.locked.js is ready to publish.');
}
