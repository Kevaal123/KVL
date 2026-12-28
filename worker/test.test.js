import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './src/index.js';

const setup = (over = {}) => ({
  EVENT_PIN: '48201957',
  VIDEO_ID: 'secret-video-id',
  PIN_LIMIT: { limit: async () => ({ success: true }) },
  STREAM: { video: (id) => ({ generateToken: async ({ expiresAt }) => { setup.last = { id, expiresAt }; return 'aaa.bbb-c_c.ddd'; } }) },
  ...over
});
const ask = (body, env = setup(), { origin = 'https://kvl.app', method = 'POST' } = {}) => worker.fetch(
  new Request('https://kvl-watch.example/', { method, headers: { Origin: origin }, body: method === 'POST' ? body : undefined }), env);
const pin = (value) => JSON.stringify({ pin: value });

test('right PIN returns a signed link that lasts 12 hours and hides the video ID', async () => {
  const response = await ask(pin(' 48201957 '));
  const text = await response.text();
  assert.equal(response.status, 200);
  assert.match(JSON.parse(text).player, /^https:\/\/customer-[a-z0-9]+\.cloudflarestream\.com\/aaa\.bbb-c_c\.ddd\/iframe$/);
  assert.ok(!text.includes('secret-video-id'));
  assert.equal(setup.last.id, 'secret-video-id');
  assert.ok(Math.abs(setup.last.expiresAt - Date.now() - 12 * 3600e3) < 5000);
});
test('wrong or malformed PINs get nothing', async () => {
  assert.equal((await ask(pin('00000000'))).status, 401);
  assert.equal((await ask(pin(''))).status, 401);
  for (const body of ['nope', 'null', '{}', pin(48201957), pin('1'.repeat(65))]) assert.equal((await ask(body)).status, 400, body);
});
test('even the right PIN is refused once the limit is reached', async () => {
  assert.equal((await ask(pin('48201957'), setup({ PIN_LIMIT: { limit: async () => ({ success: false }) } }))).status, 429);
});
test('stays shut when secrets are missing or the PIN is short', async () => {
  assert.equal((await ask(pin(''), setup({ EVENT_PIN: undefined }))).status, 503);
  assert.equal((await ask(pin('1234'), setup({ EVENT_PIN: '1234' }))).status, 503);
  assert.equal((await ask(pin('48201957'), setup({ VIDEO_ID: '' }))).status, 503);
});
test('other sites, other methods and Stream failures', async () => {
  assert.equal((await ask(pin('48201957'), setup(), { origin: 'https://example.com' })).status, 403);
  assert.equal((await ask('', setup(), { method: 'GET' })).status, 405);
  assert.equal((await ask('', setup(), { method: 'OPTIONS' })).status, 204);
  assert.equal((await ask(pin('48201957'), setup({ STREAM: { video: () => ({ generateToken: async () => { throw new Error('x'); } }) } }))).status, 502);
});
