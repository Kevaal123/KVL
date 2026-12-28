const menuToggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.site-nav');

const CLOUDFLARE_LIFECYCLE_URL = 'https://customer-qkwe88t0rzsqmnjy.cloudflarestream.com/e6b760ce813b42de4fb8a2f5433dcaef/lifecycle';
const LIVE_STATUS_KEY = 'kvl-live-input-has-started-session-v2';
const CACHE_CLEANUP_VERSION = 'kvl-cache-cleanup-20260813-1';

// One-time cleanup for any old KVL service worker/cache from an earlier deployment.
const cleanupOldKvlCaches = async () => {
  try {
    if (localStorage.getItem(CACHE_CLEANUP_VERSION) === 'done') return;
    const registrations = await navigator.serviceWorker?.getRegistrations?.() || [];
    await Promise.all(registrations.map((registration) => registration.unregister()));
    const cacheNames = typeof caches !== 'undefined' ? await caches.keys() : [];
    const kvlCacheNames = cacheNames.filter((cacheName) => /kvl|workbox|precache/i.test(cacheName));
    await Promise.all(kvlCacheNames.map((cacheName) => caches.delete(cacheName)));
    localStorage.setItem(CACHE_CLEANUP_VERSION, 'done');
  } catch (_) {
    // Storage/service-worker APIs may be unavailable; the site remains usable without cleanup.
  }
};
cleanupOldKvlCaches();

menuToggle?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.textContent = open ? 'Close' : 'Menu';
});

const form = document.querySelector('#contact-form');
const params = new URLSearchParams(window.location.search);
const requestedEvent = params.get('event');
const requestedPackage = params.get('package');
if (form && requestedEvent) {
  const eventField = form.elements.event;
  const option = [...eventField.options].find((item) => item.value.toLowerCase().includes(requestedEvent.toLowerCase()));
  if (option) eventField.value = option.value;
}
if (form && requestedPackage && !form.elements.message.value) {
  form.elements.message.value = `I'm interested in the ${requestedPackage} package.`;
}
form?.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const subject = `Livestream enquiry: ${data.get('event')}${data.get('date') ? `, ${data.get('date')}` : ''}`;
  const body = [
    `Name: ${data.get('name')}`,
    `Email: ${data.get('email')}`,
    `Phone: ${data.get('phone') || 'Not provided'}`,
    `Event: ${data.get('event')}`,
    `Date: ${data.get('date') || 'Not decided'}`,
    `Venue: ${data.get('venue') || 'Not decided'}`,
    '',
    String(data.get('message') || '')
  ].join('\n');
  document.querySelector('#form-note').textContent = 'Opening your email app. If nothing happens, email Kevalsatish@gmail.com directly.';
  window.location.href = `mailto:Kevalsatish@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

const pinGate = document.querySelector('#pin-gate');
const liveContent = document.querySelector('#live-content');
const pinForm = document.querySelector('#pin-form');
const pinError = document.querySelector('#pin-error');
const liveAccessKey = 'kvl-live-session-access';
const liveStatusBadge = document.querySelector('#live-status-badge');
const liveStatusLabel = document.querySelector('#live-status-label');
const recordedPlayer = document.querySelector('#recorded-player');
let liveStatusTimer;

const setLiveStatus = (status) => {
  if (!liveStatusBadge || !liveStatusLabel) return;
  liveStatusBadge.dataset.status = status;
  liveStatusLabel.textContent = status === 'live' ? 'Live now' : status === 'ended' ? 'Stream ended' : 'Starting soon';
};

const checkLiveStatus = async () => {
  try {
    const response = await fetch(CLOUDFLARE_LIFECYCLE_URL, { cache: 'no-store' });
    if (!response.ok) return;
    const lifecycle = await response.json();
    if (lifecycle.live === true) {
      try { sessionStorage.setItem(LIVE_STATUS_KEY, 'started'); } catch (_) {}
      setLiveStatus('live');
    } else {
      let hasStarted = false;
      try { hasStarted = sessionStorage.getItem(LIVE_STATUS_KEY) === 'started'; } catch (_) {}
      setLiveStatus(hasStarted ? 'ended' : 'waiting');
    }
  } catch (_) {
    // Keep the embedded Cloudflare player available if the public status check is unavailable.
  }
};

const startLiveStatusChecks = () => {
  if (!liveStatusBadge) return;
  checkLiveStatus();
  window.clearInterval(liveStatusTimer);
  liveStatusTimer = window.setInterval(checkLiveStatus, 15000);
};

const shareLiveButton = document.querySelector('#share-live-button');
const copyLiveButton = document.querySelector('#copy-live-button');
const shareNote = document.querySelector('#share-note');
const liveShareUrl = `${window.location.origin}/live/`;

const copyLiveLink = async () => {
  try {
    await navigator.clipboard.writeText(liveShareUrl);
    if (shareNote) shareNote.textContent = 'Link copied. They’ll need the PIN too.';
  } catch (_) {
    if (shareNote) shareNote.textContent = `Copy this link: ${liveShareUrl}`;
  }
};

copyLiveButton?.addEventListener('click', copyLiveLink);
shareLiveButton?.addEventListener('click', async () => {
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, text: 'Watch the stream on KVL. You’ll need the PIN.', url: liveShareUrl });
    } catch (error) {
      if (error.name !== 'AbortError') copyLiveLink();
    }
  } else {
    copyLiveLink();
  }
});

if (pinGate && liveContent && pinForm) {
  // The PIN is checked by the Worker in /worker, which returns a temporary signed link to the video.
  const PLAYER_PATTERN = /^https:\/\/customer-[a-z0-9]+\.cloudflarestream\.com\/[\w.-]+\/iframe$/;
  const unlockLivePage = (access) => {
    pinGate.hidden = true;
    liveContent.hidden = false;
    if (recordedPlayer) {
      const start = recordedPlayer.dataset.start;
      recordedPlayer.src = access.player + (start ? `?startTime=${start}` : '');
    } else {
      startLiveStatusChecks();
    }
  };

  // Reloading the page keeps working until the link is close to running out.
  try {
    const saved = JSON.parse(sessionStorage.getItem(liveAccessKey));
    if (PLAYER_PATTERN.test(saved?.player) && saved.expires > Date.now() + 3600000) unlockLivePage(saved);
  } catch (_) {}

  const pinMessages = {
    401: 'That PIN isn’t right. Check the message you were sent and try again.',
    429: 'Too many tries. Wait a minute, then try again.'
  };
  const pinButton = pinForm.querySelector('button');
  pinForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    pinError.textContent = '';
    pinButton.disabled = true;
    try {
      const response = await fetch(pinForm.dataset.api, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinForm.elements.pin.value.trim() })
      });
      const access = response.ok ? await response.json() : null;
      if (access && PLAYER_PATTERN.test(access.player)) {
        try { sessionStorage.setItem(liveAccessKey, JSON.stringify(access)); } catch (_) {}
        unlockLivePage(access);
      } else {
        pinError.textContent = pinMessages[response.status] || 'The video isn’t available right now. Please try again in a few minutes.';
        pinForm.elements.pin.select();
      }
    } catch (_) {
      pinError.textContent = 'We couldn’t check the PIN. Check your connection and try again.';
    } finally {
      pinButton.disabled = false;
    }
  });
}
