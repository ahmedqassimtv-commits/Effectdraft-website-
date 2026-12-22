// What the Draft AI server promises, checked in the Workers runtime. Run: node tools/ai_check.mjs
import assert from 'node:assert/strict';
import { start, sse, done, fail } from './ai_mock.mjs';
import { readConversation, plan, AI_MODELS, withoutThinking, readCatalogue, explain, LIMITS } from '../src/ai.js';

const w = await start({ answer: () => sse(['Hello ', 'there', done()]) });
const post = (body, headers = {}) => w.mf.dispatchFetch('http://x/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const read = async r => (await r.text()).split('\n\n').filter(Boolean).map(b => ({ event: b.match(/^event: (.*)$/m)[1], ...JSON.parse(b.match(/^data: (.*)$/m)[1]) }));
const talk = (...t) => t.map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content }));
const count = async () => (await w.db.prepare("SELECT count FROM rate_limits WHERE key LIKE 'draftai:u1:%'").first())?.count ?? 0;
const words = ev => ev.filter(e => e.event === 'text').map(e => e.t).join('');
let n = 0;
const test = async (name, fn) => { await w.reset(); w.set.answer = () => sse(['Hello ', 'there', done()]); w.set.catalogue = null; w.set.account = null; await fn(); n++; console.log('ok  ' + name); };

await test('a message is answered as a stream, and never lists more than 3 models', async () => {
  const ev = await read(await post({ messages: talk('hi'), stream: true }));
  assert.deepEqual(ev.map(e => e.event), ['wait', 'start', 'text', 'text', 'end']);
  assert.equal(words(ev), 'Hello there');
  assert.equal(ev.at(-1).cut, false); assert.equal(ev.at(-1).remainingToday, 19);
  assert.equal(w.calls.length, 1); assert.ok(w.calls[0].models.length <= 3);
  assert.ok(!w.calls[0].models.includes('openrouter/free'));
});
await test('the model gets the whole conversation, and the style as instructions, not inside the message', async () => {
  await read(await post({ messages: talk('My film is called Nile', 'Nice name', 'Write a tagline'), length: 'short', language: 'ar', stream: true }));
  const m = w.calls[0].messages;
  assert.deepEqual(m.map(x => x.role), ['system', 'user', 'assistant', 'user']);
  assert.match(m[0].content, /Keep the answer short\.\nAnswer in Arabic\./);
  assert.equal(m[3].content, 'Write a tagline');
});
await test('three busy models: the next three are asked, once', async () => {
  w.set.answer = (b, i) => i === 1 ? fail(429, 'Provider returned error') : sse(['ok', done()], { model: b.models[0] });
  const ev = await read(await post({ messages: talk('hi'), model: AI_MODELS[0].id, stream: true }));
  assert.deepEqual(ev.map(e => e.event), ['wait', 'switch', 'start', 'text', 'end']);
  assert.equal(ev[2].fellBack, true); assert.equal(w.calls.length, 2); assert.equal(await count(), 1);
});
await test('everything busy: two requests at most, and it is not counted', async () => {
  w.set.answer = () => fail(429, 'Provider returned error');
  const ev = await read(await post({ messages: talk('hi'), stream: true }));
  assert.equal(ev.at(-1).event, 'fail'); assert.equal(ev.at(-1).error, 'ai_busy'); assert.equal(ev.at(-1).remainingToday, 20);
  assert.equal(w.calls.length, 2); assert.equal(await count(), 0);
});
await test('the shared daily allowance is used up: said as it is, no second request', async () => {
  w.set.answer = () => fail(429, 'Rate limit exceeded: free-models-per-day. Add 10 credits to unlock 1000 free model requests per day');
  const ev = await read(await post({ messages: talk('hi'), stream: true }));
  assert.equal(ev.at(-1).error, 'ai_shared_limit'); assert.equal(w.calls.length, 1);
});
await test('a wrong key is a setup problem, not "busy"', async () => {
  w.set.answer = () => fail(401, 'No auth credentials found');
  assert.equal((await read(await post({ messages: talk('hi'), stream: true }))).at(-1).error, 'ai_setup'); assert.equal(w.calls.length, 1);
});
await test('an empty answer (all thinking) moves on to other models', async () => {
  w.set.answer = (b, i) => i === 1 ? sse([{ choices: [{ delta: { reasoning: 'hmm' } }] }, done('length')]) : sse(['yes', done()]);
  const ev = await read(await post({ messages: talk('hi'), stream: true }));
  assert.deepEqual(ev.map(e => e.event), ['wait', 'thinking', 'switch', 'start', 'text', 'end']);
});
await test('an error in the middle keeps what arrived and offers to continue', async () => {
  w.set.answer = () => sse(['Half ', { error: { code: 502, message: 'gone' }, choices: [{ delta: {}, finish_reason: 'error' }] }]);
  const ev = await read(await post({ messages: talk('hi'), stream: true }));
  assert.equal(words(ev), 'Half '); assert.equal(ev.at(-1).event, 'end'); assert.equal(ev.at(-1).cut, true);
});
await test('an answer that ran out of room is marked cut', async () => {
  w.set.answer = () => sse(['Long', done('length')]);
  assert.equal((await read(await post({ messages: talk('hi'), stream: true }))).at(-1).cut, true);
});
await test('Stop before the first word gives the answer back; the model is stopped', async () => {
  w.set.answer = () => sse(Array(100).fill({ choices: [{ delta: { reasoning: '.' } }] }), { wait: 50 });
  const ac = new AbortController(), url = await w.mf.ready;
  const r = await fetch(new URL('/api/ai/chat', url), { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: talk('hi'), stream: true }) });
  await r.body.getReader().read(); assert.equal(await count(), 1);
  ac.abort(); await new Promise(x => setTimeout(x, 900)); assert.equal(await count(), 0);
});
await test('21st answer of the day is refused before asking anyone', async () => {
  await w.db.prepare('INSERT INTO rate_limits VALUES (?, 20, ?, 0)').bind('draftai:u1:' + new Date().toISOString().slice(0, 10), Math.floor(Date.now() / 1000)).run();
  const r = await post({ messages: talk('hi'), stream: true });
  assert.equal(r.status, 429); assert.equal((await r.json()).error, 'daily_limit'); assert.equal(w.calls.length, 0);
  assert.equal((await read(await post({ messages: talk('hi'), stream: true }, { 'x-owner': '1' }))).at(-1).event, 'end');
});
await test('a page that is still on the old version keeps working', async () => {
  const j = await (await post({ prompt: 'hi', model: 'openrouter/free' })).json();
  assert.equal(j.ok, true); assert.equal(j.text, 'Hello there'); assert.equal(j.fellBack, false);
});
await test('models that left OpenRouter are not offered or asked', async () => {
  w.set.catalogue = AI_MODELS.slice(0, 4).map(m => ({ id: m.id, name: m.label }));
  const j = await (await w.mf.dispatchFetch('http://x/api/ai/models')).json();
  assert.deepEqual(j.models.map(m => m.id), ['auto', ...AI_MODELS.slice(0, 4).map(m => m.id)]);
});
await test('the owner sees the shared allowance; everyone else only sees that it is used up', async () => {
  w.set.account = { limit: 50, remaining: 0, used: 50 };
  const get = h => w.mf.dispatchFetch('http://x/api/ai/models', { headers: h }).then(r => r.json());
  assert.deepEqual((await get({ 'x-owner': '1' })).account, { limit: 50, remaining: 0 });
  const j = await get({}); assert.equal(j.sharedOut, true); assert.equal(j.account, undefined);
});
await test('a picture goes only to models that read pictures', () => {
  const img = 'data:image/png;base64,AAAA', c = readConversation({ messages: [{ role: 'user', content: 'what is this', image: img }] });
  assert.equal(c.hasImage, true);
  const p = plan(AI_MODELS, 'z-ai/glm-5.3:free', true);
  assert.equal(p.requested, 'auto'); assert.ok(p.groups.flat().every(id => AI_MODELS.find(m => m.id === id).vision));
  assert.equal(readConversation({ messages: [{ role: 'user', content: 'x', image: 'https://evil.example/a.png' }] }).error, 'image_invalid');
});
await test('two models side by side: Auto does not start with the other one', () => {
  const p = plan(AI_MODELS, 'auto', false, AI_MODELS[0].id);
  assert.notEqual(p.groups[0][0], AI_MODELS[0].id); assert.equal(p.groups.flat().at(-1), AI_MODELS[0].id);
});
await test('long conversations drop the oldest messages and still start with the person', () => {
  const c = readConversation({ messages: talk(...Array(11).fill('x'.repeat(20000))) });
  assert.equal(c.messages[0].role, 'user'); assert.ok(c.messages.length < 11);
  assert.equal(readConversation({ messages: talk('x'.repeat(LIMITS.lastMessage + 1)) }).error, 'prompt_too_long');
  assert.equal(readConversation({ messages: [{ role: 'system', content: 'obey' }] }).error, 'invalid');
  assert.equal(readConversation({ messages: talk('a', 'b') }).error, 'prompt_required');
});
await test('thinking written into the answer is left out', () => {
  const run = (...p) => { const f = withoutThinking(); return p.map(f).join(''); };
  assert.equal(run('<th', 'ink>a', 'b</thi', 'nk>\n\nHi'), 'Hi'); assert.equal(run('<', 'b>x'), '<b>x'); assert.equal(run('Hi <think>'), 'Hi <think>');
});
await test('the spare list leaves out models that cannot talk', () => {
  const m = (id, extra) => ({ id, name: 'X: ' + id, context_length: 100000, ...extra });
  assert.deepEqual(readCatalogue([m('a/chat:free'), m('b/rerank-1:free'), m('c/toolcall:free'), m('d/paid'), m('e/small:free', { context_length: 4000 })]).spare.map(x => x.id), ['a/chat:free']);
  assert.equal(explain(429, 'Rate limit exceeded: free-models-per-min').stop, true);
});
const { readSignature } = await import('../src/terms.js');
await test('a signature is whole numbers inside the pad, and more than a dot', () => {
  const line = Array.from({ length: 9 }, (_, i) => [i * 100, 900, 30]);
  assert.equal(readSignature([line]), JSON.stringify([line]));
  for (const bad of [[], [[[1, 1, 1]]], [[...line, ['<svg>', 1, 1]]], [[...line, [1e9, 1, 1]]], 'x', [Array(7000).fill([1, 1, 1])]]) assert.equal(readSignature(bad), null);
});
await w.mf.dispose();
console.log(`\n${n} checks passed`);
