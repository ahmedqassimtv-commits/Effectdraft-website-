// PDFDraft: passwords. Opens files locked by any PDF program (RC4 40 and 128 bit, AES 128, AES 256) and locks files with
// AES 256, the strongest kind PDF has (ISO 32000-2, revision 6). The password and the file stay in the browser.
(() => {
'use strict';
const S = globalThis.crypto.subtle, te = new TextEncoder();
const cat = (...l) => { const o = new Uint8Array(l.reduce((a, b) => a + b.length, 0)); let p = 0; for (const b of l) { o.set(b, p); p += b.length; } return o; };
const eq = (a, b, n = Math.max(a.length, b.length)) => { for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; };
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const PAD = new Uint8Array([0x28, 0xBF, 0x4E, 0x5E, 0x4E, 0x75, 0x8A, 0x41, 0x64, 0x00, 0x4E, 0x56, 0xFF, 0xFA, 0x01, 0x08, 0x2E, 0x2E, 0x00, 0xB6, 0xD0, 0x68, 0x3E, 0x80, 0x2F, 0x0C, 0xA9, 0xFE, 0x64, 0x53, 0x69, 0x7A]);

// MD5 and RC4 are only here to read old files; nothing is ever locked with them
const K5 = Int32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0), R5 = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
function md5(m) {
  const n = m.length, b = new Uint8Array(((n + 8 >> 6) + 1) * 64), d = new DataView(b.buffer); b.set(m); b[n] = 128; d.setUint32(b.length - 8, n * 8, true); d.setUint32(b.length - 4, Math.floor(n / 536870912), true);
  let A = 0x67452301, B = 0xefcdab89 | 0, C = 0x98badcfe | 0, D = 0x10325476;
  for (let o = 0; o < b.length; o += 64) { let a = A, x = B, c = C, y = D;
    for (let i = 0; i < 64; i++) { const q = i >> 4; let f, g;
      if (q === 0) { f = x & c | ~x & y; g = i; } else if (q === 1) { f = y & x | ~y & c; g = (5 * i + 1) & 15; } else if (q === 2) { f = x ^ c ^ y; g = (3 * i + 5) & 15; } else { f = c ^ (x | ~y); g = 7 * i & 15; }
      f = f + a + K5[i] + d.getInt32(o + g * 4, true) | 0; a = y; y = c; c = x; const r = R5[q * 4 + (i & 3)]; x = x + (f << r | f >>> 32 - r) | 0; }
    A = A + a | 0; B = B + x | 0; C = C + c | 0; D = D + y | 0; }
  const o = new Uint8Array(16), v = new DataView(o.buffer); [A, B, C, D].forEach((q, i) => v.setInt32(i * 4, q, true)); return o;
}
function rc4(key, data) { const s = Uint8Array.from({ length: 256 }, (_, i) => i), o = new Uint8Array(data.length); let j = 0;
  for (let i = 0; i < 256; i++) { j = j + s[i] + key[i % key.length] & 255; [s[i], s[j]] = [s[j], s[i]]; }
  for (let k = 0, i = 0, q = 0; k < data.length; k++) { i = i + 1 & 255; q = q + s[i] & 255; const t = s[i]; s[i] = s[q]; s[q] = t; o[k] = data[k] ^ s[s[i] + s[q] & 255]; } return o; }

const keys = new Map(); // imported AES keys, by their bytes
const aesKey = k => { const id = k.join(); let p = keys.get(id); if (!p) { if (keys.size > 4000) keys.clear(); keys.set(id, p = S.importKey('raw', k, 'AES-CBC', false, ['encrypt', 'decrypt'])); } return p; };
const cbc = async (k, iv, d) => new Uint8Array(await S.encrypt({ name: 'AES-CBC', iv }, await aesKey(k), d));
const cbcRaw = async (k, iv, d) => (await cbc(k, iv, d)).subarray(0, d.length); // whole blocks, without the padding block the browser adds
const uncbcRaw = async (k, iv, d) => { // the browser insists on padding: give it a last block that decrypts to one
  const last = d.length >= 16 ? d.slice(-16) : iv, tail = await cbc(k, last, new Uint8Array(0)); return new Uint8Array(await S.decrypt({ name: 'AES-CBC', iv }, await aesKey(k), cat(d, tail))); };
const uncbc = async (k, d) => { if (d.length < 32) return new Uint8Array(0); const n = d.length - d.length % 16, o = await uncbcRaw(k, d.slice(0, 16), d.slice(16, n)), p = o[o.length - 1]; return p >= 1 && p <= 16 ? o.subarray(0, o.length - p) : o; };
const sha = async (n, d) => new Uint8Array(await S.digest('SHA-' + n, d));

const pw6 = s => te.encode(String(s || '').normalize('NFKC')).slice(0, 127);
const pw4 = s => { const b = Uint8Array.from(String(s || ''), c => c.charCodeAt(0) & 255).slice(0, 32); return cat(b, PAD).slice(0, 32); };
async function hash6(pw, salt, u, rev) { // ISO 32000-2, algorithm 2.B; revision 5 stops after the first line
  let k = await sha(256, cat(pw, salt, u)); if (rev < 6) return k;
  for (let i = 1; ; i++) { const one = cat(pw, k, u), all = new Uint8Array(one.length * 64); for (let j = 0; j < 64; j++) all.set(one, j * one.length);
    const e = await cbcRaw(k.slice(0, 16), k.slice(16, 32), all); let m = 0; for (let j = 0; j < 16; j++) m += e[j]; k = await sha([256, 384, 512][m % 3], e);
    if (i >= 64 && e[e.length - 1] <= i - 32) return k.slice(0, 32); } }

/** enc: { V, R, bits, P, O, U, OE, UE, id, meta, stm, str } with stm/str one of 'RC4', 'AES', 'AES256', ''. Returns { owner, key } or null. */
async function unlock(enc, password) {
  if (enc.V >= 5) { const pw = pw6(password), O = enc.O.slice(0, 48), U = enc.U.slice(0, 48), z = new Uint8Array(16);
    if (eq(await hash6(pw, O.slice(32, 40), U, enc.R), O, 32)) return { owner: true, key: await uncbcRaw(await hash6(pw, O.slice(40, 48), U, enc.R), z, enc.OE.slice(0, 32)) };
    if (eq(await hash6(pw, U.slice(32, 40), new Uint8Array(0), enc.R), U, 32)) return { owner: false, key: await uncbcRaw(await hash6(pw, U.slice(40, 48), new Uint8Array(0), enc.R), z, enc.UE.slice(0, 32)) };
    return null; }
  const n = enc.R === 2 ? 5 : Math.max(5, Math.min(16, enc.bits >> 3)), P = new Uint8Array(new Int32Array([enc.P]).buffer), step = (k, i) => k.map(b => b ^ i);
  const asUser = padded => { let k = md5(cat(padded, enc.O.slice(0, 32), P, enc.id, enc.R >= 4 && !enc.meta ? new Uint8Array(4).fill(255) : new Uint8Array(0))).slice(0, n);
    if (enc.R >= 3) for (let i = 0; i < 50; i++) k = md5(k).slice(0, n);
    if (enc.R === 2) return eq(rc4(k, PAD), enc.U, 32) ? k : null;
    let u = rc4(k, md5(cat(PAD, enc.id))); for (let i = 1; i < 20; i++) u = rc4(step(k, i), u); return eq(u, enc.U, 16) ? k : null; };
  let o = md5(pw4(password)); if (enc.R >= 3) for (let i = 0; i < 50; i++) o = md5(o); o = o.slice(0, n);
  let up = enc.O.slice(0, 32); if (enc.R === 2) up = rc4(o, up); else for (let i = 19; i >= 0; i--) up = rc4(step(o, i), up);
  let k = asUser(up); if (k) return { owner: true, key: k };
  k = asUser(pw4(password)); return k ? { owner: false, key: k } : null;
}
/** The bytes of one string or stream of object num gen. */
async function open(key, how, num, gen, data) {
  if (!how) return data; if (how === 'AES256') return uncbc(key, data);
  const k = md5(cat(key, new Uint8Array([num & 255, num >> 8 & 255, num >> 16 & 255, gen & 255, gen >> 8 & 255]), how === 'AES' ? te.encode('sAlT') : new Uint8Array(0))).slice(0, Math.min(16, key.length + 5));
  return how === 'AES' ? uncbc(k, data) : rc4(k, data);
}

const hex = b => '<' + [...b].map(x => x.toString(16).padStart(2, '0')).join('') + '>';
// what the owner lets a reader do, as PDF writes it: bit 3 print, 4 change, 5 copy, 6 comment, 9 fill forms, 10 read aloud, 11 arrange, 12 print sharp
const permsOf = a => { let p = 0xFFFFF000 | 0xC0 | 512; if (a.print) p |= 4 | 2048; if (a.edit) p |= 8 | 1024; if (a.copy) p |= 16; if (a.comment) p |= 32 | 256; return p | 0; };
/** A new lock: { dict, seal(bytes) }. user opens the file, owner may also change it. */
async function lock({ user = '', owner = '', allow = {} }) {
  const u = pw6(user), o = pw6(owner || user), key = rnd(32), z = new Uint8Array(16), us = rnd(16), os = rnd(16), P = permsOf({ comment: allow.edit, ...allow });
  const U = cat(await hash6(u, us.slice(0, 8), new Uint8Array(0), 6), us), UE = await cbcRaw(await hash6(u, us.slice(8), new Uint8Array(0), 6), z, key);
  const O = cat(await hash6(o, os.slice(0, 8), U, 6), os), OE = await cbcRaw(await hash6(o, os.slice(8), U, 6), z, key);
  const perms = await cbcRaw(key, z, cat(new Uint8Array(new Int32Array([P]).buffer), new Uint8Array(4).fill(255), te.encode('Tadb'), rnd(4)));
  return { dict: `<< /Filter /Standard /V 5 /R 6 /Length 256 /P ${P} /U ${hex(U)} /UE ${hex(UE)} /O ${hex(O)} /OE ${hex(OE)} /Perms ${hex(perms)} /CF << /StdCF << /AuthEvent /DocOpen /CFM /AESV3 /Length 32 >> >> /StmF /StdCF /StrF /StdCF /EncryptMetadata true >>`,
    id: hex(rnd(16)), seal: async b => { const iv = rnd(16); return cat(iv, await cbc(key, iv, b)); } };
}
const api = { unlock, open, lock, md5, rc4, hex };
globalThis.EDPDFCrypt = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
