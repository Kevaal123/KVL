// Checks an event PIN and, only if it is right, returns a temporary signed link to the video.
// The PIN and video ID are Worker secrets. Nothing here is private, so it is safe in a public repo.

const ORIGIN = 'https://kvl.app';
const PLAYER_HOST = 'https://customer-qkwe88t0rzsqmnjy.cloudflarestream.com';
const LINK_HOURS = 12;
const MIN_PIN_LENGTH = 8;

const reply = (status, body) => new Response(body ? JSON.stringify(body) : null, {
  status,
  headers: {
    'Access-Control-Allow-Origin': ORIGIN,
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json',
    Vary: 'Origin'
  }
});

// Compare hashes in constant time, so response times say nothing about the PIN.
const samePin = async (entered, actual) => {
  const hash = async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  const [a, b] = await Promise.all([hash(entered), hash(actual)]);
  return a.reduce((difference, byte, i) => difference | (byte ^ b[i]), 0) === 0;
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return reply(204);
    if (request.method !== 'POST') return reply(405, { error: 'method' });
    if (request.headers.get('Origin') !== ORIGIN) return reply(403, { error: 'origin' });

    // Fail closed if the Worker isn't fully set up, or the PIN is short enough to guess.
    if (!env.VIDEO_ID || (env.EVENT_PIN || '').trim().length < MIN_PIN_LENGTH) {
      console.error('Set the VIDEO_ID secret and an EVENT_PIN of at least 8 characters.');
      return reply(503, { error: 'setup' });
    }

    const visitor = request.headers.get('CF-Connecting-IP') || 'unknown';
    const { success } = await env.PIN_LIMIT.limit({ key: visitor });
    if (!success) return reply(429, { error: 'slow-down' });

    let pin;
    try { ({ pin } = await request.json()); } catch { return reply(400, { error: 'request' }); }
    if (typeof pin !== 'string' || pin.length > 64) return reply(400, { error: 'request' });
    if (!await samePin(pin.trim(), env.EVENT_PIN.trim())) return reply(401, { error: 'pin' });

    try {
      const expires = new Date(Date.now() + LINK_HOURS * 3600 * 1000);
      const token = await env.STREAM.video(env.VIDEO_ID.trim()).generateToken({ expiresAt: expires });
      return reply(200, { player: `${PLAYER_HOST}/${token}/iframe`, expires: expires.getTime() });
    } catch (error) {
      console.error('Could not sign the video link:', error.message);
      return reply(502, { error: 'video' });
    }
  }
};
