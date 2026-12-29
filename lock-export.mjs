/* Encrypts private/export.js for publishing. The password opens export.locked.js, which holds a long secret key.
   That key opens export.code.js, which holds the export code. So the code can change without the password.
     node lock-export.mjs             set or change the export password (also makes a new key)
     node lock-export.mjs --code      publish a changed private/export.js, no password needed
     node lock-export.mjs --restore   rebuild the private folder from the two locked files */
import { webcrypto as crypto } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = name => fileURLToPath(new URL(name, import.meta.url));
const SOURCE = at('private/export.js'), KEY = at('private/export.key'), LOCKED = at('export.locked.js'), CODE = at('export.code.js');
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
/* The key for the code is the SHA-256 of the secret, whatever the secret is. */
const codeKey = async (secret, use) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', secret), 'AES-GCM', false, [use]);
const readLocked = file => JSON.parse(readFileSync(file, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, ''));
async function lockCode(secret) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await codeKey(secret, 'encrypt'), readFileSync(SOURCE));
  writeFileSync(CODE, `window.EXPORT_CODE = ${JSON.stringify({ iv: b64(iv), data: b64(data) })};\n`);
}

if (process.argv.includes('--code')) {
  if (!existsSync(SOURCE) || !existsSync(KEY)) stop('private/export.js or private/export.key is missing. Run: node lock-export.mjs --restore');
  await lockCode(readFileSync(KEY));
  console.log('Locked. export.code.js is ready to publish. The password stays the same.');
} else if (process.argv.includes('--restore')) {
  if (existsSync(SOURCE)) stop('private/export.js already exists. Move it away first.');
  const locked = readLocked(LOCKED), inner = readLocked(CODE);
  const [salt, iv, data] = [locked.salt, locked.iv, locked.data].map(t => Buffer.from(t, 'base64'));
  const key = await keyFor(await ask('Export password: '), salt, locked.rounds, 'decrypt');
  const secret = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data).catch(() => stop('That password is not right.'));
  const code = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(inner.iv, 'base64') }, await codeKey(secret, 'decrypt'), Buffer.from(inner.data, 'base64'));
  mkdirSync(at('private'), { recursive: true });
  writeFileSync(KEY, Buffer.from(secret));
  writeFileSync(SOURCE, Buffer.from(code));
  console.log('Restored private/export.js and private/export.key');
} else {
  if (!existsSync(SOURCE)) stop('private/export.js is missing. Run: node lock-export.mjs --restore');
  const password = await ask(`New export password (at least ${MIN} characters): `);
  if ([...password].length < MIN) stop(`Too short. The locked file is public, so use at least ${MIN} characters.`);
  if (password !== await ask('Type it again: ')) stop('The two passwords differ. Nothing changed.');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(password, salt, ROUNDS, 'encrypt');
  const secret = Buffer.from(b64(crypto.getRandomValues(new Uint8Array(48)))); // a new one, so an old password opens nothing new
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, secret);
  await lockCode(secret);
  writeFileSync(KEY, secret);
  writeFileSync(LOCKED, `window.LOCKED_EXPORT = ${JSON.stringify({ salt: b64(salt), iv: b64(iv), rounds: ROUNDS, data: b64(data) })};\n`);
  console.log('Locked. export.locked.js and export.code.js are ready to publish together.');
}
