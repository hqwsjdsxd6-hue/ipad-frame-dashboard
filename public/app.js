const ICONS = {
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M4.5 12H2.1M21.9 12h-2.4M5.6 5.6l1.7 1.7M18.4 5.6l-1.7 1.7M5.6 18.4l1.7-1.7M18.4 18.4l-1.7-1.7"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18.5h10.5a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.6A4 4 0 0 0 7 18.5z"/></svg>',
  "partly-cloudy": '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="3.2"/><path d="M10.5 16.5h7a3 3 0 0 0 0-6 4.2 4.2 0 0 0-7.8-1.4"/></svg>',
  rain: '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 15.5h10.5a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.6A4 4 0 0 0 7 15.5z"/><path d="M8 19.5l-1 2M12.5 19.5l-1 2M17 19.5l-1 2"/></svg>',
  snow: '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 15.5h10.5a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.6A4 4 0 0 0 7 15.5z"/><path d="M9 19v2M12.5 19v3M16 19v2"/></svg>',
  storm: '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 13.5h10.5a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.6A4 4 0 0 0 7 13.5z"/><path d="M13 14l-2.5 4.5h3L11 23"/></svg>',
  fog: '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round"><path d="M4 9.5h16M3 13h18M5 16.5h14M6.5 20h11"/></svg>',
};

// Open-Meteo's daily dates come back as plain "YYYY-MM-DD" strings, which
// `new Date(...)` parses as UTC midnight — formatting that directly with
// `toLocaleDateString()` in any timezone behind UTC (US included) rolls the
// displayed weekday back by one (tomorrow showed as "today"'s weekday). Noon
// local time can't cross a midnight boundary in either direction for any
// real-world timezone, so it's a safe fixed anchor for date-only values.
function parseLocalDate(dateOnlyString) {
  return new Date(`${dateOnlyString}T12:00:00`);
}

function iconFor(code) {
  if (code === 0) return ICONS.sun;
  if ([1, 2].includes(code)) return ICONS["partly-cloudy"];
  if (code === 3) return ICONS.cloud;
  if ([45, 48].includes(code)) return ICONS.fog;
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ICONS.rain;
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ICONS.snow;
  if ([95, 96, 99].includes(code)) return ICONS.storm;
  return ICONS.cloud;
}

// Filled, bolder glyphs (closer to SF Symbols) instead of thin stroke
// outlines — flat/thin icons were part of what read as unpolished next to
// the Apple Weather reference.
const DETAIL_ICONS = {
  humidity: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.4c.3 0 .6.14.78.38 1.1 1.47 6.5 8.9 6.5 13.02A7.28 7.28 0 0 1 12 23a7.28 7.28 0 0 1-7.28-7.2c0-4.12 5.4-11.55 6.5-13.02.18-.24.47-.38.78-.38z"/></svg>',
  wind: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 8.5h12.2a2.8 2.8 0 1 0-2.8-2.8"/><path d="M2.5 15.5h14.8a2.8 2.8 0 1 1-2.8 2.8"/><path d="M2.5 12h9.5a2.2 2.2 0 1 1-2.2 2.2"/></svg>',
  uv: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="4.6"/><g stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 1.6v3"/><path d="M12 19.4v3"/><path d="M3.5 12h3"/><path d="M17.5 12h3"/><path d="M5.6 5.6l2.1 2.1"/><path d="M16.3 16.3l2.1 2.1"/><path d="M18.4 5.6l-2.1 2.1"/><path d="M7.7 16.3l-2.1 2.1"/></g></svg>',
  precip: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.4c.3 0 .6.14.78.38 1.1 1.47 6.5 8.9 6.5 13.02A7.28 7.28 0 0 1 12 23a7.28 7.28 0 0 1-7.28-7.2c0-4.12 5.4-11.55 6.5-13.02.18-.24.47-.38.78-.38z"/></svg>',
  visibility: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4.2-7.2 11-7.2S23 12 23 12s-4.2 7.2-11 7.2S1 12 1 12z"/><circle cx="12" cy="12" r="3.1" fill="currentColor" stroke="none"/></svg>',
  pressure: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8.4"/><path d="M12 13l3.4-4.6"/><circle cx="12" cy="13" r="1.3" fill="currentColor" stroke="none"/></svg>',
  sunrise: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="15" r="4.2" fill="currentColor" stroke="none"/><path d="M12 3.5v3.5M4.6 10l1.6 1.6M19.4 10l-1.6 1.6M1.8 19h20.4M5 15.5h14"/></svg>',
  sunset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="11" r="4.2" fill="currentColor" stroke="none"/><path d="M12 19.5V16M4.6 8l1.6-1.6M19.4 8l-1.6-1.6M1.8 19h20.4M5 15.5h14"/></svg>',
};

// Apple-style color coding per metric (humidity/rain blue, UV/sun orange,
// pressure purple, etc.) instead of flat gray glyphs for every tile.
const METRIC_COLORS = {
  humidity: '#64D2FF',
  wind: '#C7C7CC',
  uv: '#FF9F0A',
  precip: '#5AC8FA',
  visibility: '#5AC8FA',
  pressure: '#BF5AF2',
  sunrise: '#FFD60A',
  sunset: '#FF9F0A',
};

// Must match ASSET_VERSION in server.js and the ?v=N on this file's own
// <script> tag — bumped on every deploy. Polled below so an already-open tab
// notices a new deploy and reloads itself, instead of silently showing a
// stale page until someone happens to do a real pull-to-refresh.
const ASSET_VERSION = 122;

// Every request the page makes goes through this, so one hung request (Mac
// asleep, Wi-Fi blip) can't leave a poller waiting forever; each poller
// already keeps showing its last good data when a request fails.
function fetchWithTimeout(url, opts, ms) {
  if (typeof AbortController === 'undefined') return fetch(url, opts);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms || 15000);
  return fetch(url, Object.assign({}, opts, { signal: ctrl.signal }))
    .finally(() => clearTimeout(timer));
}

async function checkForNewVersion() {
  try {
    const res = await fetchWithTimeout('/api/version', { cache: 'no-store' });
    const data = await res.json();
    if (data.version && data.version !== ASSET_VERSION) location.reload();
  } catch (e) { /* ignore; try again next interval */ }
}

const bgA = document.getElementById('bg-a');
const bgB = document.getElementById('bg-b');
const debugEl = document.getElementById('debug-status');
let showingA = true;
let photoList = [];
let photoPos = -1; // index into photoList of the currently-shown photo; -1 = none shown yet

function updateDebug(extra) {
  const mode = window.navigator.standalone ? 'standalone' : 'browser-tab';
  // Visible version number in the corner, so "did the new build actually
  // load" is something that can be checked at a glance on the device itself
  // instead of guessed at from photos after the fact.
  const base = `v${ASSET_VERSION} · ${photoList.length} photos (${mode}, ${window.innerWidth}x${window.innerHeight})`;
  debugEl.textContent = extra ? `${base} · ${extra}` : base;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Slideshow order: a fresh Fisher-Yates shuffle for every pass through the
// album, so the order is never the same twice. The first few photos of a new
// pass are never any of the last few of the previous one (no back-to-back
// repeats at the boundary). The current pass (order + position) is kept in
// localStorage, so a reload mid-pass carries on instead of starting over.
const ORDER_KEY = 'frame.photoOrder.v1';
const recentShown = []; // files shown most recently, newest last

function boundaryGap(n) { return Math.min(5, Math.floor(n / 2)); }

// A new pass: shuffled, with none of `avoid` in its first `gap` slots.
function newPass(list, avoid) {
  const a = shuffle(list);
  const gap = boundaryGap(a.length);
  if (!gap || !avoid || !avoid.length) return a;
  const bad = {};
  avoid.forEach((f) => { bad[f] = true; });
  for (let i = 0; i < gap; i++) {
    if (!bad[a[i].file]) continue;
    // Swap with a random clean item further on (keeps it a uniform-ish shuffle).
    const clean = [];
    for (let j = gap; j < a.length; j++) if (!bad[a[j].file]) clean.push(j);
    if (!clean.length) break;
    const j = clean[Math.floor(Math.random() * clean.length)];
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function saveOrder() {
  try { localStorage.setItem(ORDER_KEY, JSON.stringify({ files: photoList.map((p) => p.file), pos: photoPos, recent: recentShown.slice(-5) })); } catch (e) { /* private mode etc. */ }
}
function restoreOrder(manifest) {
  try {
    const saved = JSON.parse(localStorage.getItem(ORDER_KEY) || 'null');
    if (!saved || !Array.isArray(saved.files)) return false;
    const byFile = {};
    manifest.forEach((m) => { byFile[m.file] = m; });
    const kept = saved.files.filter((f) => byFile[f]).map((f) => byFile[f]);
    if (kept.length < manifest.length / 2) return false; // too different: start fresh
    const sp = Number(saved.pos);
    const pos = Math.min(Math.max(Number.isFinite(sp) ? sp : -1, -1), kept.length - 1);
    photoList = kept;
    photoPos = pos;
    (saved.recent || []).forEach((f) => recentShown.push(f));
    insertNewItems(manifest.filter((m) => saved.files.indexOf(m.file) === -1));
    return true;
  } catch (e) { return false; }
}

// New album items go to random spots among the next few photos of the
// current pass, so they show up soon without waiting a full cycle.
const NEW_ITEM_WINDOW = 8;
function insertNewItems(items) {
  const fresh = shuffle(items);
  fresh.forEach((item) => {
    const start = photoPos + 1;
    const span = Math.min(NEW_ITEM_WINDOW, photoList.length - start);
    const at = start + Math.floor(Math.random() * (Math.max(span, 0) + 1));
    photoList.splice(at, 0, item);
  });
}

async function loadPhotoManifest() {
  try {
    const res = await fetchWithTimeout('/photos-cache/manifest.json', { cache: 'no-store' });
    if (!res.ok) { updateDebug(`manifest http ${res.status}`); return; }
    const manifest = await res.json();
    if (Array.isArray(manifest) && manifest.length) {
      if (!photoList.length) {
        if (!restoreOrder(manifest)) {
          photoList = newPass(manifest, []);
          photoPos = -1;
        }
      } else {
        mergePhotoManifest(manifest);
      }
      saveOrder();
      updateDebug();
    } else {
      updateDebug('empty manifest');
    }
  } catch (e) {
    updateDebug(`fetch err: ${e.message}`);
  }
}

// Live album updates: keep the running pass, drop removed items, refresh
// changed ones (e.g. a video that finished downloading), and slot brand-new
// items in soon.
function mergePhotoManifest(manifest) {
  const byFile = {};
  manifest.forEach((m) => { byFile[m.file] = m; });
  const current = photoPos >= 0 && photoList[photoPos] ? photoList[photoPos].file : null;
  const seen = {};
  const kept = [];
  let removedBefore = 0;
  photoList.forEach((p, i) => {
    if (byFile[p.file] && !seen[p.file]) { kept.push(byFile[p.file]); seen[p.file] = true; } else if (i <= photoPos) removedBefore += 1;
  });
  let pos = current ? kept.findIndex((p) => p.file === current) : -1;
  if (pos === -1) pos = Math.min(photoPos - removedBefore, kept.length - 1);
  photoList = kept;
  photoPos = Math.max(pos, -1);
  const fresh = manifest.filter((m) => !seen[m.file]);
  insertNewItems(fresh);
  if (fresh.length) updateDebug(`+${fresh.length} new photo(s)`);
}

// Cheap poll: /api/photos carries the manifest's modification stamp; the
// manifest itself is only re-read when that stamp moves.
let photoManifestStamp = null;
async function checkPhotoUpdates(pageLoad) {
  try {
    const res = await fetchWithTimeout(`/api/photos${pageLoad ? '?check=1' : ''}`, { cache: 'no-store' });
    if (!res.ok) return;
    const st = await res.json();
    const stamp = st.manifestStamp || 0;
    if (photoManifestStamp !== null && stamp !== photoManifestStamp) await loadPhotoManifest();
    photoManifestStamp = stamp;
  } catch (e) { /* next poll */ }
}
const PHOTO_POLL_SECONDS = Number((/[?&]photoPoll=(\d+)/.exec(location.search) || [])[1]) || 60;

function preloadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// The clock (top-left) and widget cards (top-right) should sit inside the
// black matte bars that `object-fit: contain` leaves beside a PORTRAIT photo
// on this landscape screen, instead of overlapping the photo itself. A
// landscape photo should never trigger this, even one narrower than the
// viewport's own aspect ratio (e.g. a 4:3 landscape shot on this ~4:3-ish
// iPad) — orientation is checked directly (naturalH > naturalW) rather than
// inferring it from an aspect-ratio comparison to the viewport, so a
// landscape photo always just gets overlapped normally. Compute how wide
// the side mattes are for the photo just shown and expose them as CSS vars
// so the layout can react; no meaningful matte resolves back to the normal
// fixed-position behavior.
function updateMatteLayout(naturalW, naturalH) {
  if (!naturalW || !naturalH) return;
  const root = document.documentElement.style;
  let matte = 0;
  if (naturalH > naturalW) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const imgAR = naturalW / naturalH;
    const vpAR = vw / vh;
    if (imgAR < vpAR) {
      const renderedW = vh * imgAR;
      matte = Math.max(0, Math.round((vw - renderedW) / 2));
    }
  }
  root.setProperty('--matte-l', matte > 0 ? `${matte}px` : '9999px');
  root.setProperty('--matte-r', matte > 0 ? `${matte}px` : '9999px');
  document.body.classList.toggle('compact-clock', matte > 0 && matte < 420);
}

// Very bright photos behind the cards get a small dark wash on the cards
// (--card-dim) so white text stays readable; normal/dark photos get none.
// Measured once per photo from a tiny copy of the area the cards sit over
// (right side in landscape, lower middle in portrait).
const cardDimCache = new Map();
function updateCardDim(img, file) {
  const landscape = window.innerWidth >= window.innerHeight;
  const key = `${file}|${landscape ? 'L' : 'P'}`;
  let dim = cardDimCache.get(key);
  if (dim == null) {
    dim = 0;
    try {
      const c = document.createElement('canvas');
      c.width = 24; c.height = 24;
      const ctx = c.getContext('2d');
      const iw = img.naturalWidth, ih = img.naturalHeight;
      const r = landscape ? [iw * 0.62, 0, iw * 0.38, ih] : [iw * 0.2, ih * 0.45, iw * 0.6, ih * 0.55];
      ctx.drawImage(img, r[0], r[1], r[2], r[3], 0, 0, 24, 24);
      const d = ctx.getImageData(0, 0, 24, 24).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      const lum = sum / (d.length / 4) / 255;
      // 0 below ~0.55 luminance, rising to 0.22 for a near-white area.
      dim = Math.max(0, Math.min(0.22, (lum - 0.55) * 0.55));
    } catch (e) { dim = 0; }
    cardDimCache.set(key, dim);
    if (cardDimCache.size > 200) cardDimCache.delete(cardDimCache.keys().next().value);
  }
  document.documentElement.style.setProperty('--card-dim', dim.toFixed(3));
}

// The opaque photo matte (bars beside/above a photo) lives in matte.js,
// ?matte=S|A|B|C picks a variant.
function photoLayerSize(layer) {
  return { w: layer.clientWidth || window.innerWidth, h: layer.clientHeight || window.innerHeight };
}
function matteFor(layer, img, file) {
  const size = photoLayerSize(layer);
  return window.FrameMatte ? window.FrameMatte.compute(img, file, size.w, size.h) : null;
}
// Landscape photos on a landscape screen zoom to fill (object-fit: cover, centered, no
// stretching) instead of leaving matte bars. Portraits, videos, and very wide panoramas
// (would lose more than half the picture) keep the contain + matte look.
function shouldFill(w, h, isVideo) {
  if (isVideo || !w || !h || w <= h) return false;
  const vw = window.innerWidth, vh = window.innerHeight;
  if (vw < vh) return false;
  const ar = w / h, vpAR = vw / vh;
  return 1 - Math.min(ar / vpAR, vpAR / ar) <= 0.5;
}
function layoutPhotoLayer(layer, img, file, isVideo) {
  const fill = shouldFill(img.naturalWidth, img.naturalHeight, isVideo);
  layer.classList.toggle('fill', fill);
  applyMatte(layer, fill ? null : matteFor(layer, img, file));
}
function applyMatte(layer, css) {
  if (window.FrameMatte) window.FrameMatte.apply(layer, css);
}

// Rotation / resize moves the bars, so rebuild the matte for both layers
// (cached per photo and screen size).
let matteResizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(matteResizeTimer);
  matteResizeTimer = setTimeout(() => {
    [bgA, bgB].forEach((layer) => {
      const m = /\/photos-cache\/([^?#]+)/.exec(layer.src || '');
      if (m && layer.naturalWidth) layoutPhotoLayer(layer, layer, decodeURIComponent(m[1]), layer.dataset.video === '1');
    });
  }, 300);
});

async function showPhotoAt(start, direction) {
  if (!photoList.length) { updateDebug('no photos loaded'); return; }

  let p = start;
  let photo = null;
  let url = null;
  let loadedImg = null;
  for (let attempts = 0; attempts < photoList.length; attempts++) {
    p = ((p % photoList.length) + photoList.length) % photoList.length;
    photo = photoList[p];
    const candidate = `/photos-cache/${photo.file}`;
    loadedImg = await preloadImage(candidate);
    if (loadedImg) { url = candidate; break; }
    p += direction;
  }
  if (!url) { updateDebug('all images failed to load'); return; }
  photoPos = p;
  recentShown.push(photo.file);
  if (recentShown.length > 10) recentShown.shift();
  saveOrder();

  const incoming = showingA ? bgB : bgA;
  const outgoing = showingA ? bgA : bgB;
  incoming.dataset.video = photo.video ? '1' : '';
  layoutPhotoLayer(incoming, loadedImg, photo.file, !!photo.video);
  updateCardDim(loadedImg, photo.file);
  incoming.src = url;
  incoming.classList.remove('visible');
  void incoming.offsetWidth; // force a synchronous reflow so the opacity transition below is guaranteed to restart
  incoming.classList.add('visible');
  outgoing.classList.remove('visible');
  showingA = !showingA;
  updateMatteLayout(loadedImg.naturalWidth, loadedImg.naturalHeight);
  updateDebug(`showing ${photo.file.slice(0, 8)}${photo.video ? ' (video)' : ''}`);
  if (photo.video) startVideo(photo); else stopVideo();
}

// ---------------------------------------------------------------------------
// Videos. A video item's poster frame is shown like a photo (above); the
// MP4 then plays muted on top of it (iPad Safari only autoplays muted,
// inline video). The slideshow waits for it to end, with a cap and a stall
// watchdog so a broken or very long video can't hold the frame forever.
// Sound starts off for every video; the round toggle turns it on for the
// rest of that video only (a fresh video is always muted again, so a clip
// with loud audio never starts blaring on its own).
// ---------------------------------------------------------------------------
const VIDEO_MAX_SECONDS = 180;
const VIDEO_STALL_SECONDS = 20;
const bgVideo = document.getElementById('bg-video');
const soundBtn = document.getElementById('video-sound');
let videoSession = 0;
let videoTimers = [];

function clearVideoTimers() { videoTimers.forEach((t) => { clearTimeout(t); clearInterval(t); }); videoTimers = []; }

function setSoundUi() {
  const on = !bgVideo.muted;
  soundBtn.classList.toggle('unmuted', on);
  soundBtn.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
}

function stopVideo() {
  videoSession += 1;
  clearVideoTimers();
  document.body.classList.remove('video-playing');
  bgVideo.classList.remove('visible');
  try { bgVideo.pause(); } catch (e) { /* ignore */ }
  if (bgVideo.getAttribute('src')) {
    bgVideo.removeAttribute('src');
    try { bgVideo.load(); } catch (e) { /* ignore */ }
  }
  bgVideo.muted = true;
  setSoundUi();
}

function startVideo(photo) {
  stopVideo();
  const session = videoSession;
  const live = () => session === videoSession;
  if (photoTimer) { clearInterval(photoTimer); photoTimer = null; } // the video decides when to move on
  const finish = (why) => {
    if (!live()) return;
    updateDebug(`video ${photo.file.slice(0, 8)} done (${why})`);
    stopVideo();
    restartPhotoTimer();
    showNextPhoto();
  };
  const giveUp = (why) => {
    // Couldn't play: leave the poster up for a normal photo slot.
    if (!live()) return;
    updateDebug(`video ${photo.file.slice(0, 8)} not playable (${why}); showing poster`);
    stopVideo();
    restartPhotoTimer();
  };
  bgVideo.muted = true;
  bgVideo.defaultMuted = true;
  setSoundUi();
  bgVideo.onended = () => finish('ended');
  bgVideo.onerror = () => giveUp('error');
  bgVideo.onplaying = () => {
    if (!live()) return;
    bgVideo.classList.add('visible');
    document.body.classList.add('video-playing');
  };
  bgVideo.src = `/photos-cache/${photo.video}`;
  const p = bgVideo.play();
  if (p && p.catch) p.catch((e) => giveUp(e && e.name ? e.name : 'play() refused'));

  videoTimers.push(setTimeout(() => finish('max length'), VIDEO_MAX_SECONDS * 1000));
  let lastTime = -1;
  let lastMoveAt = Date.now();
  videoTimers.push(setInterval(() => {
    if (!live()) return;
    if (bgVideo.currentTime !== lastTime) { lastTime = bgVideo.currentTime; lastMoveAt = Date.now(); return; }
    if (Date.now() - lastMoveAt > VIDEO_STALL_SECONDS * 1000) {
      if (lastTime <= 0) giveUp('never started'); else finish('stalled');
    }
  }, 2000));
}

soundBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  bgVideo.muted = !bgVideo.muted; // a user tap, so Safari allows sound
  if (!bgVideo.muted && bgVideo.paused) { const p = bgVideo.play(); if (p && p.catch) p.catch(() => {}); }
  setSoundUi();
});

function showNextPhoto() {
  // End of the pass: reshuffle before wrapping around.
  if (photoList.length > 1 && photoPos + 1 >= photoList.length) {
    photoList = newPass(photoList, recentShown.slice(-boundaryGap(photoList.length)));
    photoPos = -1;
    photoPasses += 1;
  }
  return showPhotoAt(photoPos + 1, 1);
}
let photoPasses = 0;
function showPrevPhoto() { return showPhotoAt(photoPos - 1, -1); }

let lastTimeText = '';
let lastDateText = '';

let lastTickDayKey = null;
function tickClock() {
  const now = new Date();
  // Past days are greyed out; redraw the calendar when the local date rolls over at midnight.
  const nowDayKey = dateKey(now);
  if (lastTickDayKey && lastTickDayKey !== nowDayKey && typeof renderCalendarGrid === 'function') { try { renderCalendarGrid(); } catch (_) {} }
  lastTickDayKey = nowDayKey;

  let h = now.getHours() % 12;
  if (h === 0) h = 12;
  const m = String(now.getMinutes()).padStart(2, '0');
  const timeText = `${h}:${m}`;
  if (timeText !== lastTimeText) {
    lastTimeText = timeText;
    document.getElementById('time').textContent = timeText;
  }

  const weekday = now.toLocaleDateString([], { weekday: 'short' });
  const monthDay = now.toLocaleDateString([], { month: 'short', day: 'numeric' });
  const dateText = `${weekday} ${monthDay}`;
  if (dateText !== lastDateText) {
    lastDateText = dateText;
    document.getElementById('date').textContent = dateText;
  }

  const hour = now.getHours();
  document.body.classList.toggle('night', hour >= 22 || hour < 6);

  // Reload once a day at ~4am to clear any long-running memory/state buildup.
  if (hour === 4 && now.getMinutes() === 0 && now.getSeconds() < 2) location.reload();
}

let lastWeather = null;

async function refreshWeather() {
  try {
    const res = await fetchWithTimeout('/api/weather', { cache: 'no-store' });
    const data = await res.json();
    if (!data.current) return;
    lastWeather = data;

    document.getElementById('weather-icon').innerHTML = iconFor(data.current.weather_code);
    document.getElementById('weather-temp').textContent = `${Math.round(data.current.temperature_2m)}°`;
    document.getElementById('weather-desc').textContent = data.label || '';
    if (data.current.apparent_temperature != null) {
      document.getElementById('weather-feelslike').textContent = `Feels like ${Math.round(data.current.apparent_temperature)}°`;
    }

    if (data.daily) {
      const hi = Math.round(data.daily.temperature_2m_max[0]);
      const lo = Math.round(data.daily.temperature_2m_min[0]);
      document.getElementById('weather-range').textContent = `H: ${hi}°  L: ${lo}°`;

      const forecastRow = document.getElementById('forecast-row');
      forecastRow.innerHTML = '';
      for (let i = 1; i < Math.min(6, data.daily.time.length); i++) {
        const day = parseLocalDate(data.daily.time[i]);
        const el = document.createElement('div');
        el.className = 'forecast-day';
        el.innerHTML = `
          <span>${day.toLocaleDateString([], { weekday: 'short' })}</span>
          ${iconFor(data.daily.weather_code[i])}
          <span class="hi">${Math.round(data.daily.temperature_2m_max[i])}°</span>
        `;
        forecastRow.appendChild(el);
      }

      renderForecastList(data.daily);
      renderWeatherDetails(data);
      renderHourlyRow(data.hourly);
    }
  } catch (e) { /* keep showing last known weather */ }
}

function currentHourIndex(hourly) {
  if (!hourly || !hourly.time) return 0;
  const now = Date.now();
  let idx = hourly.time.findIndex((t) => new Date(t).getTime() > now);
  if (idx === -1) idx = hourly.time.length - 1;
  return Math.max(0, idx - 1);
}

function pressureTrendText(d) {
  const h = d.hourly.pressure_msl;
  if (!h) return '';
  const idx = currentHourIndex(d.hourly);
  if (idx < 3) return 'Steady pressure.';
  const diff = h[idx] - h[idx - 3];
  if (diff > 0.6) return 'Rising pressure.';
  if (diff < -0.6) return 'Falling pressure.';
  return 'Steady pressure.';
}

// Each metric knows how to read its current/hourly series out of the cached
// weather payload (lastWeather), and how to describe itself in a short,
// Apple Weather-style sentence — this drives both the grid-card tiles and
// the swipeable detail page, so the two never fall out of sync.
const METRICS = [
  {
    key: 'humidity', label: 'Humidity', icon: 'humidity', unit: '%',
    current: (d) => d.current.relative_humidity_2m,
    hourly: (d) => d.hourly.relative_humidity_2m,
    fmt: (v) => `${Math.round(v)}%`,
    desc: (v) => v == null ? '' : v < 30 ? 'Air is dry.' : v < 60 ? 'Comfortable humidity.' : 'Muggy conditions.',
  },
  {
    key: 'wind', label: 'Wind', icon: 'wind', unit: ' mph',
    current: (d) => d.current.wind_speed_10m,
    hourly: (d) => d.hourly.wind_speed_10m,
    fmt: (v) => `${Math.round(v)} mph`,
    desc: (v) => v == null ? '' : v < 8 ? 'Calm winds.' : v < 20 ? 'Breezy conditions.' : 'Windy conditions.',
  },
  {
    key: 'uv', label: 'UV Index', icon: 'uv', unit: '',
    current: (d) => d.hourly.uv_index ? d.hourly.uv_index[currentHourIndex(d.hourly)] : d.daily.uv_index_max[0],
    hourly: (d) => d.hourly.uv_index,
    fmt: (v) => `${Math.round(v)}`,
    desc: (v) => v == null ? '' : v < 3 ? 'Low for the rest of the day.' : v < 6 ? 'Moderate — some protection needed.' : v < 8 ? 'High — wear sunscreen.' : 'Very high — minimize sun exposure.',
  },
  {
    key: 'precip', label: 'Chance of Rain', icon: 'precip', unit: '%',
    current: (d) => d.daily.precipitation_probability_max[0],
    hourly: (d) => d.hourly.precipitation_probability,
    fmt: (v) => `${Math.round(v)}%`,
    desc: (v) => v == null ? '' : v < 20 ? 'No rain expected today.' : v < 60 ? 'Rain possible later today.' : 'Rain likely today.',
  },
  {
    key: 'visibility', label: 'Visibility', icon: 'visibility', unit: ' mi',
    current: (d) => d.hourly.visibility[currentHourIndex(d.hourly)] / 1609.34,
    hourly: (d) => d.hourly.visibility.map((v) => v / 1609.34),
    fmt: (v) => `${v.toFixed(0)} mi`,
    desc: (v) => v == null ? '' : v > 8 ? 'Perfectly clear visibility.' : v > 4 ? 'Good visibility.' : 'Reduced visibility.',
  },
  {
    key: 'pressure', label: 'Pressure', icon: 'pressure', unit: ' in',
    current: (d) => d.current.pressure_msl * 0.02953,
    hourly: (d) => d.hourly.pressure_msl.map((v) => v * 0.02953),
    fmt: (v) => `${v.toFixed(2)} in`,
    desc: (v, d) => pressureTrendText(d),
  },
];

function renderWeatherDetails(d) {
  const fmtTime = (iso) => iso ? new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '--:--';

  for (const m of METRICS) {
    const el = document.getElementById(`wdi-${m.key}`);
    if (el && !el.innerHTML) {
      el.innerHTML = DETAIL_ICONS[m.icon];
      el.style.color = METRIC_COLORS[m.icon];
    }
    const v = m.current(d);
    if (v != null) {
      document.getElementById(`wd-${m.key}`).textContent = m.fmt(v);
      const descEl = document.getElementById(`wdd-${m.key}`);
      if (descEl) descEl.textContent = m.desc(v, d);
    }
  }
  const sunriseIcon = document.getElementById('wdi-sunrise');
  if (sunriseIcon && !sunriseIcon.innerHTML) {
    sunriseIcon.innerHTML = DETAIL_ICONS.sunrise;
    sunriseIcon.style.color = METRIC_COLORS.sunrise;
  }
  const sunsetIcon = document.getElementById('wdi-sunset');
  if (sunsetIcon && !sunsetIcon.innerHTML) {
    sunsetIcon.innerHTML = DETAIL_ICONS.sunset;
    sunsetIcon.style.color = METRIC_COLORS.sunset;
  }
  if (d.daily.sunrise && d.daily.sunrise[0]) {
    document.getElementById('wd-sunrise').textContent = fmtTime(d.daily.sunrise[0]);
  }
  if (d.daily.sunset && d.daily.sunset[0]) {
    document.getElementById('wd-sunset').textContent = fmtTime(d.daily.sunset[0]);
  }
}

// --- Swipeable per-metric detail page -------------------------------------

function sparklinePoints(values, w, h, pad) {
  const idxs = [];
  for (let i = 0; i < values.length; i++) if (values[i] != null) idxs.push(i);
  if (!idxs.length) return '';
  const vals = idxs.map((i) => values[i]);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const span = Math.max(0.0001, hi - lo);
  const n = values.length;
  const stepX = (w - pad * 2) / Math.max(1, n - 1);
  return values.map((v, i) => {
    const x = pad + i * stepX;
    const y = v == null ? h / 2 : pad + (h - pad * 2) * (1 - (v - lo) / span);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

// Labels sit at the same 4 fractions-of-the-way-across the chart that the
// axis row underneath already uses (start/quarter/half/three-quarter), so a
// value label lines up with its time label rather than needing a separate
// legend or any hover/tap interaction — this is a touch kiosk display, not
// something anyone can point a mouse at to read a tooltip.
const CHART_LABEL_FRACS = [0, 0.25, 0.5, 0.75];

// Value labels: the day's actual high and low points first, then the
// quarter marks that line up with the time axis. Each sits a fixed gap
// above the line (below it when there's no room above), and a label is
// dropped rather than drawn where it would touch the line or another label.
// Crisp white text with a soft blurred shadow — no outline stroke.
function renderHourlyChart(values, fmt) {
  const w = 600, h = 200, padX = 12, padTop = 40, padBottom = 34;
  const idxs = [];
  for (let i = 0; i < values.length; i++) if (values[i] != null) idxs.push(i);
  if (!idxs.length) return '';
  const format = fmt || ((v) => `${Math.round(v)}`);
  const vals = idxs.map((i) => values[i]);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const span = Math.max(0.0001, hi - lo);
  const n = values.length;
  const stepX = (w - padX * 2) / Math.max(1, n - 1);
  const xFor = (i) => padX + i * stepX;
  const yFor = (v) => padTop + (h - padTop - padBottom) * (1 - (v - lo) / span);
  const lineY = (i) => (values[i] == null ? null : yFor(values[i]));
  const ptsArr = idxs.map((i) => `${xFor(i).toFixed(1)},${yFor(values[i]).toFixed(1)}`);
  const pts = ptsArr.join(' ');
  const base = h - 4;
  const areaPts = `${xFor(idxs[0]).toFixed(1)},${base} ${pts} ${xFor(idxs[idxs.length - 1]).toFixed(1)},${base}`;

  // Line height range across an x-interval (for collision checks).
  const lineRange = (x0, x1) => {
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = xFor(i);
      if (x < x0 - stepX || x > x1 + stepX) continue;
      const y = lineY(i);
      if (y == null) continue;
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    return { minY, maxY };
  };
  const FONT = 20, CH = 11.5, GAP = 10;
  const candidates = [];
  const iMax = idxs.reduce((a, i) => (values[i] > values[a] ? i : a), idxs[0]);
  const iMin = idxs.reduce((a, i) => (values[i] < values[a] ? i : a), idxs[0]);
  candidates.push(iMax);
  if (Math.round(values[iMin]) !== Math.round(values[iMax])) candidates.push(iMin);
  CHART_LABEL_FRACS.forEach((f) => { const i = Math.min(n - 1, Math.round(f * n)); if (values[i] != null) candidates.push(i); });
  const placed = [];
  const overlaps = (r) => placed.some((q) => r.x0 < q.x1 + 6 && r.x1 > q.x0 - 6 && r.y0 < q.y1 + 2 && r.y1 > q.y0 - 2);
  const out = [];
  const keyPoints = candidates.slice(0, Math.min(2, candidates.length)).length === 2 && candidates[1] === iMin ? 2 : 1;
  candidates.forEach((i, k) => {
    if (placed.some((q) => q.i === i)) return;
    const isKey = k < keyPoints; // the high / low: may sit below the line
    // A quarter-mark label never sits next to the high/low label (it read as
    // a second value for that point); it's simply left out.
    const nearKey = !isKey && placed.some((q) => Math.abs(xFor(i) - xFor(q.i)) < (q.x1 - q.x0) / 2 + 60);
    if (nearKey) return;
    if (!isKey && out.some((l, j) => j < keyPoints && l.text === format(values[i]))) return; // same value as the high/low label
    const text = format(values[i]);
    const tw = text.length * CH;
    const x = xFor(i);
    let x0 = x - tw / 2;
    x0 = Math.max(2, Math.min(w - 2 - tw, x0));
    const x1 = x0 + tw;
    const { minY, maxY } = lineRange(x0, x1);
    const tries = [
      { base: minY - GAP, top: minY - GAP - FONT * 0.8 }, // above the line
      { base: maxY + GAP + FONT * 0.8, top: maxY + GAP }, // below the line
    ];
    for (const t of (isKey ? tries : tries.slice(0, 1))) {
      if (t.top < 2 || t.base > h - 2) continue;
      const r = { i, x0, x1, y0: t.top, y1: t.base };
      if (overlaps(r)) continue;
      placed.push(r);
      out.push({ text, x: (x0 + x1) / 2, y: t.base });
      return;
    }
  });
  const labels = out.map((l) =>
    `<text x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" text-anchor="middle" fill="#000" fill-opacity="0.45" filter="url(#lblShadow)" font-size="${FONT}" font-weight="600">${l.text}</text>` +
    `<text x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" text-anchor="middle" fill="#fff" font-size="${FONT}" font-weight="600">${l.text}</text>`).join('');
  const dots = [iMax, iMin].filter((i, k, arr) => arr.indexOf(i) === k && placed.some((q) => q.i === i))
    .map((i) => `<circle cx="${xFor(i).toFixed(1)}" cy="${yFor(values[i]).toFixed(1)}" r="4.5" fill="#fff"/>`).join('');

  return `<svg viewBox="0 0 ${w} ${h}" data-labels="${out.map((l) => l.text).join('|')}">
    <defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5AC8FA" stop-opacity="0.45"/><stop offset="1" stop-color="#5AC8FA" stop-opacity="0.04"/></linearGradient>
    <filter id="lblShadow" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>
    <polygon points="${areaPts}" fill="url(#chartFill)"/>
    <polyline points="${pts}" fill="none" stroke="#7FD8FF" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${dots}
    ${labels}
  </svg>`;
}

function renderDailySparkline(values) {
  const pts = sparklinePoints(values, 100, 24, 3);
  if (!pts) return '';
  return `<svg viewBox="0 0 100 24" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="#5AC8FA" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function groupByDay(times, values) {
  const days = [];
  const byDate = new Map();
  times.forEach((t, i) => {
    const date = t.slice(0, 10);
    if (!byDate.has(date)) { byDate.set(date, []); days.push(date); }
    byDate.get(date).push(values[i]);
  });
  return days.map((date) => ({ date, values: byDate.get(date) }));
}

let metricIndex = 0;

function renderMetricDetail() {
  if (!lastWeather) return;
  const m = METRICS[metricIndex];
  const d = lastWeather;
  const v = m.current(d);
  const hourlySeries = m.hourly(d);
  const startIdx = currentHourIndex(d.hourly);
  const next24 = hourlySeries.slice(startIdx, startIdx + 24);

  document.getElementById('md-icon').innerHTML = DETAIL_ICONS[m.icon];
  document.getElementById('md-label').textContent = m.label;
  document.getElementById('md-value').textContent = v != null ? m.fmt(v) : '--';
  document.getElementById('md-desc').textContent = v != null ? m.desc(v, d) : '';
  document.getElementById('md-chart').innerHTML = renderHourlyChart(next24, m.fmt);

  const axis = document.getElementById('md-hourly-axis');
  axis.innerHTML = '';
  for (let i = 0; i < next24.length; i += 6) {
    const hour = new Date(d.hourly.time[startIdx + i]);
    const span = document.createElement('span');
    span.textContent = i === 0 ? 'Now' : hour.toLocaleTimeString([], { hour: 'numeric' });
    axis.appendChild(span);
  }

  const byDay = groupByDay(d.hourly.time, hourlySeries);
  const list = document.getElementById('md-daily-list');
  list.innerHTML = '';
  for (let i = 0; i < Math.min(10, byDay.length); i++) {
    const { date, values } = byDay[i];
    const nums = values.filter((x) => x != null);
    if (!nums.length) continue;
    const lo = Math.min(...nums);
    const hi = Math.max(...nums);
    const dayLabel = i === 0 ? 'Today' : new Date(`${date}T12:00`).toLocaleDateString([], { weekday: 'short' });
    const row = document.createElement('div');
    row.className = 'md-daily-row';
    // One line, unit once: "3–14 mph", "40–56%", "2–7".
    const rangeText = lo === hi ? m.fmt(lo) : `${Math.round(lo)}–${m.fmt(hi).replace(/^\s+/, '')}`;
    row.innerHTML = `
      <span class="md-daily-day">${dayLabel}</span>
      <span class="md-daily-spark">${renderDailySparkline(values)}</span>
      <span class="md-daily-range">${rangeText}</span>
    `;
    list.appendChild(row);
  }

  const dots = document.getElementById('md-dots');
  dots.innerHTML = '';
  METRICS.forEach((_, i) => {
    const dot = document.createElement('span');
    dot.className = 'md-dot' + (i === metricIndex ? ' active' : '');
    dots.appendChild(dot);
  });
}

function openMetricDetail(key) {
  const idx = METRICS.findIndex((m) => m.key === key);
  if (idx === -1 || !lastWeather) return;
  metricIndex = idx;
  renderMetricDetail();
  document.getElementById('metric-detail').classList.add('visible');
  syncDetailOpen();
}

function closeMetricDetail() {
  document.getElementById('metric-detail').classList.remove('visible');
  syncDetailOpen();
}

// While a weather detail page is open, the fullscreen weather layer behind
// it hides its own content and keeps only its blurred-photo backdrop, so the
// detail page sits on clean glass with a single blur (no stacked blurs).
function syncDetailOpen() {
  const open = !!document.querySelector('.metric-detail.visible');
  document.body.classList.toggle('detail-open', open);
}

document.querySelectorAll('.weather-detail-tile[data-metric]').forEach((tile) => {
  tile.addEventListener('click', (e) => {
    e.stopPropagation();
    openMetricDetail(tile.dataset.metric);
  });
});
document.getElementById('md-back').addEventListener('click', (e) => {
  e.stopPropagation();
  closeMetricDetail();
});

// Detail pages scroll vertically; only a clearly horizontal swipe pages to
// the next/previous tile. The gesture's direction is locked after ~10px of
// movement, so a vertical scroll with some sideways drift never pages.
function lockedSwipe(panel, onPage) {
  let sx = 0, sy = 0, lock = null, active = false;
  panel.addEventListener('touchstart', (e) => {
    active = e.touches.length === 1;
    if (!active) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; lock = null;
  }, { passive: true });
  // move/end on the document: a re-render mid-gesture can't swallow them.
  document.addEventListener('touchmove', (e) => {
    if (!active || lock || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
    lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!active) return;
    active = false;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    const wasLock = lock;
    lock = null;
    if (wasLock !== 'x' || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    onPage(dx < 0 ? 1 : -1);
  });
}

(function setupMetricSwipe() {
  lockedSwipe(document.getElementById('metric-detail'), (dir) => {
    metricIndex = (metricIndex + dir + METRICS.length) % METRICS.length;
    renderMetricDetail();
  });
})();

// --- Per-day "Conditions" page (tap a row in the 10-day list) ------------

let dayIndex = 0;
let dayCount = 0;
let dayTempMode = 'actual';

const AXIS_12H = '<span>12AM</span><span>6AM</span><span>12PM</span><span>6PM</span>';

function dayAvg(values) {
  const nums = values.filter((v) => v != null);
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

function renderDayDetail() {
  if (!lastWeather) return;
  const d = lastWeather;
  const dayDate = parseLocalDate(d.daily.time[dayIndex]);
  document.getElementById('dd-icon').innerHTML = iconFor(d.daily.weather_code[dayIndex]);
  document.getElementById('dd-label').textContent = dayIndex === 0 ? 'Today' : dayDate.toLocaleDateString([], { weekday: 'long' });

  const tempByDay = groupByDay(d.hourly.time, d.hourly.temperature_2m);
  const feelsByDay = groupByDay(d.hourly.time, d.hourly.apparent_temperature || d.hourly.temperature_2m);
  const precipByDay = groupByDay(d.hourly.time, d.hourly.precipitation_probability);
  const windByDay = groupByDay(d.hourly.time, d.hourly.wind_speed_10m);
  const humidityByDay = groupByDay(d.hourly.time, d.hourly.relative_humidity_2m);

  const temps = (tempByDay[dayIndex] || { values: [] }).values;
  const feels = (feelsByDay[dayIndex] || { values: [] }).values;
  const precips = (precipByDay[dayIndex] || { values: [] }).values;
  const winds = (windByDay[dayIndex] || { values: [] }).values;
  const humidities = (humidityByDay[dayIndex] || { values: [] }).values;

  const activeTemps = dayTempMode === 'actual' ? temps : feels;
  document.getElementById('dd-temp-chart').innerHTML = renderHourlyChart(activeTemps, (v) => `${Math.round(v)}°`);
  document.getElementById('dd-temp-caption').textContent = dayTempMode === 'actual'
    ? 'The actual temperature.'
    : 'Feels like, accounting for wind and humidity.';
  const tempNums = activeTemps.filter((v) => v != null);
  document.getElementById('dd-temp-sub').textContent = tempNums.length
    ? `High: ${Math.round(Math.max(...tempNums))}°  Low: ${Math.round(Math.min(...tempNums))}°`
    : '';
  document.querySelectorAll('#dd-temp-toggle .dd-toggle-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === dayTempMode);
  });

  const precipToday = precips.length ? Math.max(...precips.filter((v) => v != null)) : null;
  document.getElementById('dd-precip-sub').textContent = precipToday != null ? `Chance: ${Math.round(precipToday)}%` : '';
  document.getElementById('dd-precip-chart').innerHTML = renderHourlyChart(precips, (v) => `${Math.round(v)}%`);

  const windAvg = dayAvg(winds);
  document.getElementById('dd-wind-sub').textContent = windAvg != null ? `Average: ${Math.round(windAvg)} mph` : '';
  document.getElementById('dd-wind-chart').innerHTML = renderHourlyChart(winds, (v) => `${Math.round(v)} mph`);

  const humidityAvg = dayAvg(humidities);
  document.getElementById('dd-humidity-sub').textContent = humidityAvg != null ? `Average: ${Math.round(humidityAvg)}%` : '';
  document.getElementById('dd-humidity-chart').innerHTML = renderHourlyChart(humidities, (v) => `${Math.round(v)}%`);

  document.getElementById('dd-temp-axis').innerHTML = AXIS_12H;
  document.getElementById('dd-precip-axis').innerHTML = AXIS_12H;
  document.getElementById('dd-wind-axis').innerHTML = AXIS_12H;
  document.getElementById('dd-humidity-axis').innerHTML = AXIS_12H;

  const dots = document.getElementById('dd-dots');
  dots.innerHTML = '';
  for (let i = 0; i < dayCount; i++) {
    const dot = document.createElement('span');
    dot.className = 'md-dot' + (i === dayIndex ? ' active' : '');
    dots.appendChild(dot);
  }
}

function openDayDetail(idx) {
  if (!lastWeather) return;
  dayCount = Math.min(10, lastWeather.daily.time.length);
  dayIndex = idx;
  dayTempMode = 'actual';
  renderDayDetail();
  document.getElementById('day-detail').classList.add('visible');
  syncDetailOpen();
}

function closeDayDetail() {
  document.getElementById('day-detail').classList.remove('visible');
  syncDetailOpen();
}

document.getElementById('dd-close').addEventListener('click', (e) => {
  e.stopPropagation();
  closeDayDetail();
});

document.querySelectorAll('#dd-temp-toggle .dd-toggle-btn').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    dayTempMode = btn.dataset.mode;
    renderDayDetail();
  });
});

(function setupDaySwipe() {
  lockedSwipe(document.getElementById('day-detail'), (dir) => {
    dayIndex = (dayIndex + dir + dayCount) % dayCount;
    renderDayDetail();
  });
})();

function renderHourlyRow(hourly) {
  const row = document.getElementById('hourly-row');
  if (!hourly || !hourly.time) return;
  const start = currentHourIndex(hourly);
  const count = Math.min(24, hourly.time.length - start);

  row.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const idx = start + i;
    const hour = new Date(hourly.time[idx]);
    const el = document.createElement('div');
    el.className = 'hourly-item';
    el.innerHTML = `
      <span class="hi-time">${i === 0 ? 'Now' : hour.toLocaleTimeString([], { hour: 'numeric' })}</span>
      ${iconFor(hourly.weather_code[idx])}
      <span class="hi-temp">${Math.round(hourly.temperature_2m[idx])}°</span>
    `;
    row.appendChild(el);
  }
}

function renderForecastList(daily) {
  const list = document.getElementById('forecast-list');
  const count = Math.min(10, daily.time.length);
  const los = daily.temperature_2m_min.slice(0, count);
  const his = daily.temperature_2m_max.slice(0, count);
  const globalLo = Math.min(...los);
  const globalHi = Math.max(...his);
  const span = Math.max(1, globalHi - globalLo);

  list.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const day = parseLocalDate(daily.time[i]);
    const lo = Math.round(los[i]);
    const hi = Math.round(his[i]);
    const left = ((lo - globalLo) / span) * 100;
    const width = Math.max(8, ((hi - lo) / span) * 100);

    const row = document.createElement('div');
    row.className = 'forecast-list-row';
    row.addEventListener('click', (e) => { e.stopPropagation(); openDayDetail(i); });
    row.innerHTML = `
      <span class="forecast-list-day">${i === 0 ? 'Today' : day.toLocaleDateString([], { weekday: 'short' })}</span>
      ${iconFor(daily.weather_code[i])}
      <span class="forecast-list-lo">${lo}°</span>
      <span class="forecast-list-bar"><span class="forecast-list-bar-fill" style="left:${left}%;width:${width}%"></span></span>
      <span class="forecast-list-hi">${hi}°</span>
    `;
    list.appendChild(row);
  }
}

// Plain character-count truncation, done here in JS instead of relying on
// `-webkit-line-clamp` + `display: -webkit-box` for 2-line truncation —
// every report of corrupted title text this session (ghosted/overlapping
// characters, the bottom half of each line sliced off, text split through
// the middle) traced back to that mechanism in one form or another, despite
// several different fixes aimed at different specific causes. Plain text
// truncated to a safe character count, rendered in an ordinary block with
// no special box model, has no WebKit line-box math left for any of those
// bugs to reappear in.
function truncateTitle(title, maxChars) {
  if (title.length <= maxChars) return title;
  return `${title.slice(0, maxChars - 1).trimEnd()}…`;
}

function formatWhen(ev) {
  const start = new Date(ev.start);
  const now = new Date();
  const dayDiff = Math.round((new Date(start.toDateString()) - new Date(now.toDateString())) / 86400000);
  // A multi-day event already under way reads "Today", not its first day.
  const dayLabel = dayDiff <= 0 ? 'Today' : dayDiff === 1 ? 'Tomorrow' : start.toLocaleDateString([], { weekday: 'short' });
  if (ev.allDay) {
    // All-day ends are exclusive (end = midnight after the last day), so the
    // last day is 1 ms before it. Multi-day: "Tomorrow – Jan 1".
    const last = ev.end && new Date(ev.end) > start ? new Date(new Date(ev.end).getTime() - 1) : null; // end == start: one day
    if (last && last.toDateString() !== start.toDateString() && last >= now) {
      return `${dayLabel} – ${last.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
    }
    return dayLabel;
  }
  return `${dayLabel} ${start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

let lastEvents = [];

const TRASH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7"/><path d="M6 7l1 13.5A1.5 1.5 0 0 0 8.5 22h7a1.5 1.5 0 0 0 1.5-1.5L18 7"/><path d="M10 11v6M14 11v6"/></svg>';

let lastAgendaUpcoming = [];

// Same thing Apple's own Calendar app does: a reminder with a due date shows
// up alongside real events. Only reminders with a due date qualify (the vast
// majority of reminders have none) and completed ones drop out immediately,
// same as checking them off in the Reminders widget already does.
function dueReminders() {
  return lastReminders
    .filter((r) => r.due && !r.completed)
    .map((r) => ({
      title: r.title,
      start: r.due,
      end: r.due,
      allDay: r.allDay,
      color: r.color,
      isReminder: true,
      recordName: r.recordName,
    }));
}

function renderAgenda() {
  const list = document.getElementById('agenda-list');
  const now = new Date();
  const sevenDaysOut = new Date(now.getTime() + 7 * 86400000);
  const upcoming = [...lastEvents, ...dueReminders()]
    .filter((ev) => new Date(ev.end || ev.start) >= now && new Date(ev.start) < sevenDaysOut)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  lastAgendaUpcoming = upcoming;

  if (!upcoming.length) {
    list.innerHTML = '<div class="agenda-empty">Nothing on the calendar</div>';
    return;
  }

  list.innerHTML = '';
  upcoming.forEach((ev, i) => {
    const row = document.createElement('div');
    row.className = 'agenda-row';
    row.dataset.index = i;
    const dot = ev.isReminder
      ? `<span class="agenda-dot agenda-dot-reminder" style="color:${ev.color || '#5AC8FA'}"></span>`
      : `<span class="agenda-dot" style="background:${ev.color || '#5AC8FA'}"></span>`;
    // Reminders merged in here are deleted from the Reminders widget itself,
    // not from this read-mostly agenda view — no trash icon for them.
    const trash = (ev.isReminder || ev.holiday) ? '' : `<button class="agenda-trash" aria-label="Delete" data-action="delete">${TRASH_SVG}</button>`;
    row.innerHTML = `
      <div class="agenda-row-top">
        ${dot}
        <span class="agenda-when">${formatWhen(ev)}</span>
        ${trash}
      </div>
      <span class="agenda-title-text">${escapeHtml(truncateTitle(ev.title, 56))}</span>
    `;
    list.appendChild(row);
  });
}

// Delegated from the (non-scrolling-ancestor-free) list itself, attached
// once, rather than a fresh listener per row on every render: a click
// handler bound directly to each row inside this scrollable list appears to
// be exactly what was blocking touch-scroll here on-device — the same
// delegated-from-a-static-container pattern already works fine for the
// Reminders list's rows.
document.getElementById('agenda-list').addEventListener('click', (e) => {
  const row = e.target.closest('.agenda-row');
  if (!row) return;
  e.stopPropagation();
  const ev = lastAgendaUpcoming[Number(row.dataset.index)];
  if (!ev) return;
  if (ev.isReminder) { toggleReminderComplete(ev.recordName); return; }
  if (e.target.closest('[data-action="delete"]')) confirmDeleteEvent(ev);
  else showEventDetail(ev);
});

// Prefix with the start time (unless it's an all-day event) and append the
// location when one is set — the chip's own CSS already truncates with an
// ellipsis, so this naturally degrades to just the title when there isn't
// room, satisfying "if there is room" with no extra layout work.
function formatChipLabel(ev) {
  let label = ev.title;
  if (!ev.allDay) {
    const time = new Date(ev.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    label = `${time} ${label}`;
  }
  if (ev.location) label = `${label} · ${ev.location}`;
  return label;
}

function dateKey(d) { return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }

let calGridMonth = new Date();

// Months for the grid load on demand from /api/calendar/month (the
// background sync only covers the next few weeks, for Up Next). Each loaded
// month is kept here; the server caches too and prefetches the next month.
const CAL_MONTHS_BACK = 12;
const CAL_MONTHS_AHEAD = 12;
const CAL_MONTH_CLIENT_TTL_MS = 2 * 60 * 1000;
const gridMonths = new Map(); // 'YYYY-MM' -> { events, error, stale, loadedAt }
const gridMonthLoading = new Set();

function ymOf(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
function monthOffsetFromNow(d) {
  const now = new Date();
  return (d.getFullYear() - now.getFullYear()) * 12 + (d.getMonth() - now.getMonth());
}

function setMonthStatus(text, isError) {
  const el = document.getElementById('cal-month-status');
  if (!el) return;
  el.textContent = text || '';
  el.classList.toggle('error', !!isError);
}

async function ensureGridMonth(d, force) {
  const ym = ymOf(d);
  const have = gridMonths.get(ym);
  if (!force && have && Date.now() - have.loadedAt < CAL_MONTH_CLIENT_TTL_MS) return;
  if (gridMonthLoading.has(ym)) return;
  gridMonthLoading.add(ym);
  if (!have && visibleMonthKeys().indexOf(ym) !== -1) setMonthStatus('Loading…');
  const next = ymOf(new Date(d.getFullYear(), d.getMonth() + 1, 1));
  const prefetch = monthOffsetFromNow(new Date(d.getFullYear(), d.getMonth() + 1, 1)) <= CAL_MONTHS_AHEAD ? `&prefetch=${next}` : '';
  try {
    const res = await fetchWithTimeout(`/api/calendar/month?ym=${ym}${prefetch}${force ? '&refresh=1' : ''}`, { cache: 'no-store' }, 45000);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `http ${res.status}`);
    gridMonths.set(ym, { events: data.events || [], error: data.error, stale: data.stale, lastSuccessAt: data.lastSuccessAt, loadedAt: Date.now() });
  } catch (e) {
    if (have) have.loadedAt = Date.now(); // keep showing it; try again after the TTL
    else if (visibleMonthKeys().indexOf(ym) !== -1) setMonthStatus(`Couldn't load ${ym}: ${e.message}`, true);
    gridMonthLoading.delete(ym);
    return;
  }
  gridMonthLoading.delete(ym);
  if (document.body.dataset.expanded === 'calendar' && visibleMonthKeys().indexOf(ym) !== -1) renderCalendarGrid();
}

// After a write or a calendar change every cached month may be affected
// (a recurring series spans months), so drop them and reload the visible one.
function invalidateGridMonths() {
  gridMonths.clear();
  if (document.body.dataset.expanded === 'calendar') visibleMonthDates().forEach((d) => ensureGridMonth(d, true));
}

function renderMonthView() {
  const grid = document.getElementById('calendar-grid');
  const label = document.getElementById('cal-month-label');
  const year = calGridMonth.getFullYear();
  const month = calGridMonth.getMonth();

  const monthEvents = eventsForMonths();
  const firstOfMonth = new Date(year, month, 1);
  const startDow = firstOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  grid.innerHTML = '';
  const addEmpty = () => {
    const cell = document.createElement('div');
    cell.className = 'cal-day empty';
    grid.appendChild(cell);
  };

  for (let i = 0; i < startDow; i++) addEmpty();

  for (let d = 1; d <= daysInMonth; d++) {
    const cellDate = new Date(year, month, d);
    const isToday = cellDate.toDateString() === today.toDateString();
    const cell = document.createElement('div');
    const isPast = cellDate < new Date(today.getFullYear(), today.getMonth(), today.getDate());
    cell.className = 'cal-day' + (isToday ? ' today' : '') + (isPast ? ' past' : '');
    cell.addEventListener('click', (e) => {
      e.stopPropagation();
      if (calSwipeJustHappened()) return;
      calDay = cellDate;
      setCalView('day');
    });

    // Every day an event covers (multi-day events show on each day, not just the first).
    const dayEvents = eventsOnDay(cellDate, monthEvents);
    const maxShow = 3;

    const numEl = document.createElement('div');
    numEl.className = 'cal-day-num';
    numEl.textContent = d;
    cell.appendChild(numEl);

    for (const ev of dayEvents.slice(0, maxShow)) {
      const chip = document.createElement('div');
      chip.className = 'cal-event';
      chip.style.background = `${ev.color || '#5AC8FA'}55`;
      chip.textContent = formatChipLabel(ev);
      chip.addEventListener('click', (e) => {
        e.stopPropagation();
        if (calSwipeJustHappened()) return;
        showEventDetail(ev);
      });
      cell.appendChild(chip);
    }
    if (dayEvents.length > maxShow) {
      const more = document.createElement('div');
      more.className = 'cal-event-more';
      more.textContent = `+${dayEvents.length - maxShow} more`;
      cell.appendChild(more);
    }
    grid.appendChild(cell);
  }

  const totalCells = startDow + daysInMonth;
  const remainder = totalCells % 7;
  if (remainder !== 0) {
    for (let i = 0; i < 7 - remainder; i++) addEmpty();
  }
}

// ---------------------------------------------------------------------------
// Fullscreen calendar: Day / Week / Month views. Month is the default; the
// last chosen view is remembered for the session. calGridMonth is the month
// shown in Month view; calDay is the day Week and Day views are anchored on
// (kept in step with each other). Every view reads events from the
// on-demand months above — a week that spans two months loads both.
// ---------------------------------------------------------------------------
let calView = 'month';
try { calView = sessionStorage.getItem('calView') || 'month'; } catch (e) { /* private mode */ }
if (['day', 'week', 'month'].indexOf(calView) === -1) calView = 'month';
let calDay = new Date();

function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function startOfWeek(d) { const s = startOfDay(d); return addDays(s, -s.getDay()); } // Sunday, like the month grid

function visibleRange() {
  if (calView === 'day') { const s = startOfDay(calDay); return { start: s, end: addDays(s, 1) }; }
  if (calView === 'week') { const s = startOfWeek(calDay); return { start: s, end: addDays(s, 7) }; }
  const s = new Date(calGridMonth.getFullYear(), calGridMonth.getMonth(), 1);
  return { start: s, end: new Date(s.getFullYear(), s.getMonth() + 1, 1) };
}
function visibleMonthDates() {
  const r = visibleRange();
  const out = [];
  let m = new Date(r.start.getFullYear(), r.start.getMonth(), 1);
  const last = new Date(r.end.getTime() - 1);
  while (m <= last) { out.push(m); m = new Date(m.getFullYear(), m.getMonth() + 1, 1); }
  return out;
}
function visibleMonthKeys() { return visibleMonthDates().map(ymOf); }

// Events for the visible months: loaded months where we have them, else
// whatever the background sync has (filtered to that month) meanwhile.
function eventsForMonths() {
  const out = [];
  visibleMonthDates().forEach((m) => {
    const loaded = gridMonths.get(ymOf(m));
    if (loaded) out.push(...loaded.events);
    else {
      const ms = new Date(m.getFullYear(), m.getMonth(), 1), me = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      out.push(...lastEvents.filter((ev) => { const st = new Date(ev.start), en = ev.end ? new Date(ev.end) : st; return en <= st ? (st >= ms && st < me) : (st < me && en > ms); }));
    }
  });
  return out;
}
function eventsOnDay(day, pool) {
  const s = startOfDay(day);
  const e = addDays(s, 1);
  return (pool || eventsForMonths())
    .filter((ev) => {
      const st = new Date(ev.start);
      const en = ev.end ? new Date(ev.end) : st;
      if (en <= st) return st >= s && st < e; // no/zero duration: its start day
      return st < e && en > s;                 // overlaps this day (multi-day too)
    })
    .filter((ev, i, arr) => arr.findIndex((o) => o.uid === ev.uid && o.start === ev.start) === i)
    .sort((a, b) => (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || new Date(a.start) - new Date(b.start));
}

function canMove(dir) {
  const r = visibleRange();
  const probe = dir < 0 ? new Date(r.start.getTime() - 1) : r.end;
  const off = monthOffsetFromNow(probe);
  return dir < 0 ? off >= -CAL_MONTHS_BACK : off <= CAL_MONTHS_AHEAD;
}

function moveCalendar(dir) {
  if (!canMove(dir)) return false;
  if (calView === 'month') {
    calGridMonth = new Date(calGridMonth.getFullYear(), calGridMonth.getMonth() + dir, 1);
    const today = new Date();
    calDay = ymOf(calGridMonth) === ymOf(today) ? startOfDay(today) : new Date(calGridMonth);
  } else {
    calDay = addDays(calDay, calView === 'week' ? 7 * dir : dir);
    calGridMonth = new Date(calDay.getFullYear(), calDay.getMonth(), 1);
  }
  renderCalendarGrid();
  slideCalendar(dir);
  return true;
}

function slideCalendar(dir) {
  const body = document.getElementById('cal-body');
  if (!body) return;
  body.style.transition = 'none';
  body.style.transform = `translateX(${dir * 70}px)`;
  body.style.opacity = '0.25';
  void body.offsetWidth; // flush so the transition starts from the offset
  body.style.transition = 'transform 0.28s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.28s ease';
  body.style.transform = 'translateX(0)';
  body.style.opacity = '1';
}

function setCalView(view) {
  if (['day', 'week', 'month'].indexOf(view) === -1) return;
  calView = view;
  try { sessionStorage.setItem('calView', view); } catch (e) { /* ignore */ }
  if (view === 'month') calGridMonth = new Date(calDay.getFullYear(), calDay.getMonth(), 1);
  renderCalendarGrid();
}

function calLabel() {
  if (calView === 'month') return calGridMonth.toLocaleDateString([], { month: 'long', year: 'numeric' });
  if (calView === 'day') {
    const narrow = window.innerWidth < 1200; // portrait: keep the header on one line
    return calDay.toLocaleDateString([], narrow ? { weekday: 'short', month: 'short', day: 'numeric' } : { weekday: 'long', month: 'long', day: 'numeric' });
  }
  const s = startOfWeek(calDay);
  const e = addDays(s, 6);
  const sameMonth = s.getMonth() === e.getMonth();
  const left = s.toLocaleDateString([], { month: 'short', day: 'numeric' });
  const right = sameMonth ? String(e.getDate()) : e.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${left} – ${right}, ${e.getFullYear()}`;
}

function eventChip(ev, withTime) {
  const chip = document.createElement('div');
  chip.className = 'cal-event';
  chip.style.background = `${ev.color || '#5AC8FA'}55`;
  chip.textContent = withTime ? formatChipLabel(ev) : ev.title;
  chip.addEventListener('click', (e) => {
    e.stopPropagation();
    if (calSwipeJustHappened()) return;
    showEventDetail(ev);
  });
  return chip;
}

function renderWeekView() {
  const wrap = document.getElementById('cal-week');
  wrap.innerHTML = '';
  const s = startOfWeek(calDay);
  const todayKey = dateKey(new Date());
  for (let i = 0; i < 7; i++) {
    const day = addDays(s, i);
    const col = document.createElement('div');
    col.className = 'cal-week-col' + (dateKey(day) === todayKey ? ' today' : '') + (startOfDay(day) < startOfDay(new Date()) ? ' past' : '');
    const head = document.createElement('div');
    head.className = 'cal-week-head';
    head.innerHTML = `<span class="cal-week-dow">${day.toLocaleDateString([], { weekday: 'short' })}</span><span class="cal-week-num">${day.getDate()}</span>`;
    head.addEventListener('click', (e) => { e.stopPropagation(); if (calSwipeJustHappened()) return; calDay = day; setCalView('day'); });
    col.appendChild(head);
    const list = document.createElement('div');
    list.className = 'cal-week-list';
    const evs = eventsOnDay(day);
    evs.forEach((ev) => {
      const chip = eventChip(ev, !ev.allDay);
      if (ev.allDay) chip.classList.add('all-day');
      list.appendChild(chip);
    });
    if (!evs.length) {
      const none = document.createElement('div');
      none.className = 'cal-week-empty';
      none.textContent = '—';
      list.appendChild(none);
    }
    col.appendChild(list);
    wrap.appendChild(col);
  }
}

function renderDayView() {
  const wrap = document.getElementById('cal-dayview');
  wrap.innerHTML = '';
  const evs = eventsOnDay(calDay);
  if (!evs.length) {
    wrap.innerHTML = '<div class="cal-dayview-empty">Nothing scheduled</div>';
    return;
  }
  evs.forEach((ev) => {
    const row = document.createElement('div');
    row.className = 'cal-dayview-row';
    const time = ev.allDay ? 'All day' : `${new Date(ev.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${ev.end ? ` – ${new Date(ev.end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ''}`;
    row.innerHTML = `<span class="cal-dayview-bar" style="background:${ev.color || '#5AC8FA'}"></span>
      <div class="cal-dayview-text"><div class="cal-dayview-title">${escapeHtml(ev.title)}</div>
      <div class="cal-dayview-time">${escapeHtml(time)}${ev.location ? ` · ${escapeHtml(ev.location)}` : ''}</div></div>`;
    row.addEventListener('click', (e) => { e.stopPropagation(); if (calSwipeJustHappened()) return; showEventDetail(ev); });
    wrap.appendChild(row);
  });
}

// Entry point used everywhere (kept under its old name).
function renderCalendarGrid() {
  const view = document.getElementById('calendar-grid-view');
  if (view) view.dataset.view = calView;
  document.querySelectorAll('#cal-view-toggle .cal-seg').forEach((b) => b.classList.toggle('active', b.dataset.view === calView));
  document.getElementById('cal-month-label').textContent = calLabel();
  document.getElementById('cal-prev').disabled = !canMove(-1);
  document.getElementById('cal-next').disabled = !canMove(1);

  const months = visibleMonthDates();
  const loaded = months.map((m) => gridMonths.get(ymOf(m)));
  const stale = loaded.filter((l) => l && l.stale);
  if (stale.length) {
    const t = stale[0].lastSuccessAt ? new Date(stale[0].lastSuccessAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'never';
    setMonthStatus(`iCloud unavailable — showing saved copy from ${t}`, true);
  } else if (loaded.every(Boolean)) {
    setMonthStatus('');
  } else {
    setMonthStatus('Loading…');
  }
  months.forEach((m) => ensureGridMonth(m, false));

  if (calView === 'week') renderWeekView();
  else if (calView === 'day') renderDayView();
  else renderMonthView();
}

// Swipe left/right on the calendar to move a month/week/day. Only clearly
// horizontal drags count, so vertical scrolling and taps still work; the
// click that follows a swipe is swallowed so it can't open an event.
let calLastSwipeAt = 0;
function calSwipeJustHappened() { return Date.now() - calLastSwipeAt < 400; }
(function setupCalendarSwipe() {
  const area = document.getElementById('calendar-grid-view');
  if (!area) return;
  let sx = 0, sy = 0, tracking = false;
  area.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { tracking = false; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true;
  }, { passive: true });
  // touchend is heard on the document: if the month re-renders mid-swipe
  // (its data arriving), the touched cell is detached and its events no
  // longer bubble up to the calendar.
  document.addEventListener('touchend', (e) => {
    if (!tracking) return;
    tracking = false;
    const t = e.changedTouches && e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      calLastSwipeAt = Date.now();
      moveCalendar(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
  document.addEventListener('touchcancel', () => { tracking = false; }, { passive: true });
})();

document.querySelectorAll('#cal-view-toggle .cal-seg').forEach((b) => {
  b.addEventListener('click', (e) => { e.stopPropagation(); setCalView(b.dataset.view); });
});

let lastCalendarUpdatedAt = null;
async function refreshCalendar() {
  try {
    const res = await fetchWithTimeout('/api/calendar', { cache: 'no-store' });
    const data = await res.json();
    const changed = data.updatedAt !== lastCalendarUpdatedAt && lastCalendarUpdatedAt !== null &&
      JSON.stringify(data.events || []) !== JSON.stringify(lastEvents);
    lastCalendarUpdatedAt = data.updatedAt || '';
    lastEvents = data.events || [];
    renderAgenda();
    if (changed) invalidateGridMonths(); // the calendar changed: months refetch
    if (document.body.dataset.expanded === 'calendar') renderCalendarGrid();
  } catch (e) { /* keep showing last known agenda */ }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let lastReminders = [];
// Configured lists from the server ({name, color}, Groceries first): the
// fullscreen view shows a section + add field for each, even when empty.
let remindersLists = [];
let remindersFullViewLists = []; // lists shown only in the full-page view
// Tracked outside the render functions so a background refresh mid-edit
// doesn't blow away whatever the user is actively typing or confirming —
// these two states survive a re-render and put the UI back exactly where
// it was (inline edit box focused, or the delete-confirm row showing).
let remindersEditingRecord = null;
let remindersConfirmingRecord = null;

let remindersUnavailable = false;
// Set when the latest sync failed but an earlier one succeeded: the list is
// still shown (it's the last good copy), with a small "not synced" note.
let remindersStale = false;
// e.g. a configured list that was renamed in Reminders.app (from the server).
let remindersWarnings = [];
let remindersStaleSince = null;

async function refreshReminders() {
  try {
    const res = await fetchWithTimeout('/api/reminders', { cache: 'no-store' });
    const data = await res.json();
    lastReminders = data.reminders || [];
    if (Array.isArray(data.lists)) remindersLists = data.lists;
    remindersFullViewLists = Array.isArray(data.fullViewLists) ? data.fullViewLists : [];
    // Never show a failed sync as a false "Nothing to do": with no good
    // data at all it says Reminders is unavailable; with an older good copy
    // it shows that copy and notes when it was last synced. (Reminders are
    // read on the Mac by bin/reminders_helper via EventKit — there's no
    // login involved any more; failures are logged in logs/err.log.)
    const hasGoodCopy = !!data.lastSuccessAt || lastReminders.length > 0;
    remindersUnavailable = !!data.error && !hasGoodCopy;
    remindersWarnings = Array.isArray(data.warnings) ? data.warnings : [];
    remindersStale = !!data.error && hasGoodCopy;
    remindersStaleSince = remindersStale ? (data.lastSuccessAt || null) : null;
    renderRemindersPreview();
    if (document.body.dataset.expanded === 'reminders') renderRemindersFull();
    // Due-dated reminders are merged into the agenda, so a reminders refresh
    // has to repaint it too, not just a calendar refresh.
    renderAgenda();
  } catch (e) { /* keep showing last known reminders */ }
}

// Due-dated reminders (card/loan payments, in practice) are usually added
// weeks ahead, which would otherwise permanently crowd out the rest of the
// to-do list — only show one once it's within a week of its due date.
// Reminders.app's native scripting interface has no way to read the
// `#Payments` hashtag this was originally keyed on (confirmed: not exposed
// at all outside CloudKit's own web client), so "has a due date" stands in
// for it instead — true of every payment reminder on this account today.
// This is a Reminders-widget-only filter: the calendar's "Up Next" agenda
// merges in every due-dated reminder regardless (see `dueReminders()`).
function isFarOffPayment(r) {
  if (!r.due) return false;
  return (new Date(r.due) - new Date()) / 86400000 > 7;
}

function visibleReminders() {
  // Only the card's lists (config icloudReminders.cardLists, e.g. Groceries);
  // Up Next still gets dated reminders from every list via dueReminders().
  const cardNames = remindersLists.map((l) => l.name);
  return lastReminders.filter((r) => !isFarOffPayment(r) && (!cardNames.length || cardNames.indexOf(r.listName) !== -1));
}

// Full-page view: the card's lists plus any fullViewLists-only ones.
function visibleRemindersFull() {
  const names = remindersLists.concat(remindersFullViewLists).map((l) => l.name);
  return lastReminders.filter((r) => !isFarOffPayment(r) && (!names.length || names.indexOf(r.listName) !== -1));
}

function renderRemindersPreview() {
  const list = document.getElementById('reminders-preview-list');
  if (remindersUnavailable) {
    list.innerHTML = '<div class="reminders-empty">Reminders unavailable</div>';
    return;
  }
  const visible = visibleReminders();
  if (!visible.length) {
    list.innerHTML = remindersStale
      ? `<div class="reminders-empty">${escapeHtml(remindersStaleNote())}</div>`
      : '<div class="reminders-empty">Nothing to do</div>';
    return;
  }
  list.innerHTML = '';
  for (const r of visible.slice(0, 5)) {
    const row = document.createElement('div');
    row.className = 'reminder-row';
    row.innerHTML = `
      <span class="reminder-check" style="border-color:${r.color}"></span>
      ${reminderTitleHtml(r, 56)}
    `;
    list.appendChild(row);
  }
}

function remindersStaleNote() {
  if (!remindersStaleSince) return 'Not synced — showing last known list';
  const t = new Date(remindersStaleSince).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `Not synced since ${t} — showing last known list`;
}

// Reminders can genuinely have an empty title in iCloud (e.g. a blank row
// left in Groceries); show a dim "(no title)" rather than an empty row.
function reminderTitleHtml(r, maxChars, attrs) {
  const title = (r.title || '').trim();
  if (!title) return `<span class="reminder-row-title untitled"${attrs || ''}>(no title)</span>`;
  const text = maxChars ? truncateTitle(title, maxChars) : title;
  return `<span class="reminder-row-title"${attrs || ''}>${escapeHtml(text)}</span>`;
}

function groupRemindersByList(items) {
  const order = [];
  const map = new Map();
  for (const r of items) {
    if (!map.has(r.listName)) { map.set(r.listName, { color: r.color, items: [] }); order.push(r.listName); }
    map.get(r.listName).items.push(r);
  }
  return order.map((name) => ({ name, ...map.get(name) }));
}

function renderReminderRow(r) {
  if (remindersConfirmingRecord === r.recordName) {
    const row = document.createElement('div');
    row.className = 'reminder-confirm-row';
    row.dataset.record = r.recordName;
    row.innerHTML = `
      <span class="reminder-confirm-text">Delete "${escapeHtml(r.title)}"?</span>
      <button class="reminder-confirm-btn" data-action="cancel-delete">Cancel</button>
      <button class="reminder-confirm-btn reminder-confirm-btn-danger" data-action="confirm-delete">Delete</button>
    `;
    return row;
  }

  const row = document.createElement('div');
  row.className = 'reminder-row';
  row.dataset.record = r.recordName;
  const titleHtml = remindersEditingRecord === r.recordName
    ? `<input class="reminder-row-input" data-action="edit-input" value="${escapeHtml(r.title)}">`
    : reminderTitleHtml(r, 0, ' data-action="start-edit"');
  row.innerHTML = `
    <button class="reminder-check" style="border-color:${r.color}" data-action="toggle-complete"></button>
    ${titleHtml}
    <button class="reminder-trash" data-action="start-delete">${TRASH_SVG}</button>
  `;
  return row;
}

function renderRemindersFull() {
  const container = document.getElementById('reminders-full-view');
  container.innerHTML = '';
  if (remindersUnavailable) {
    container.innerHTML = '<div class="reminders-empty">Reminders unavailable — the Mac couldn\'t read Reminders. Details are in logs/err.log on the Mac.</div>';
    return;
  }
  for (const w of remindersWarnings) {
    const warn = document.createElement('div');
    warn.className = 'reminders-empty';
    warn.textContent = w;
    container.appendChild(warn);
  }
  if (remindersStale) {
    const note = document.createElement('div');
    note.className = 'reminders-empty';
    note.textContent = remindersStaleNote();
    container.appendChild(note);
  }
  // Every configured list gets a section (in config order, Groceries
  // first) even with nothing in it, so items can still be added from here;
  // any other list that shows up in the data follows after.
  const found = groupRemindersByList(visibleRemindersFull());
  const groups = remindersLists.concat(remindersFullViewLists).map((l) => {
    const g = found.find((f) => f.name === l.name);
    return { name: l.name, color: (g && g.color) || l.color, items: g ? g.items : [] };
  });
  for (const g of found) if (!groups.some((x) => x.name === g.name)) groups.push(g);
  for (const group of groups) {
    const block = document.createElement('div');
    block.className = 'reminder-list-block';

    const header = document.createElement('div');
    header.className = 'reminder-list-header';
    header.innerHTML = `<span class="reminder-list-dot" style="background:${group.color}"></span><span>${escapeHtml(group.name)}</span>`;
    block.appendChild(header);

    const rows = document.createElement('div');
    rows.className = 'reminder-rows';
    for (const r of group.items) rows.appendChild(renderReminderRow(r));
    if (!group.items.length) {
      const empty = document.createElement('div');
      empty.className = 'reminders-empty reminder-list-empty';
      empty.textContent = 'No items';
      rows.appendChild(empty);
    }
    block.appendChild(rows);

    const addRow = document.createElement('div');
    addRow.className = 'reminder-add-row';
    addRow.innerHTML = `<input class="reminder-add-input" placeholder="Add to ${escapeHtml(group.name)}" data-list="${escapeHtml(group.name)}">`;
    block.appendChild(addRow);

    container.appendChild(block);
  }
  if (remindersEditingRecord) {
    const input = container.querySelector('.reminder-row-input');
    if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  }
}

async function toggleReminderComplete(recordName) {
  const row = document.querySelector(`.reminder-row[data-record="${recordName}"]`);
  if (row) row.classList.add('completing');
  try {
    const data = await postJson('/api/reminders/update', { recordName, completed: true });
    lastReminders = data.reminders || lastReminders;
    setTimeout(() => {
      if (document.body.dataset.expanded === 'reminders') renderRemindersFull();
      renderRemindersPreview();
      renderAgenda();
    }, 260);
  } catch (e) {
    if (row) row.classList.remove('completing');
  }
}

async function saveReminderEdit(recordName, title) {
  remindersEditingRecord = null;
  const trimmed = title.trim();
  if (!trimmed) { renderRemindersFull(); return; }
  try {
    const data = await postJson('/api/reminders/update', { recordName, title: trimmed });
    lastReminders = data.reminders || lastReminders;
  } catch (e) { /* keep prior title on failure */ }
  renderRemindersFull();
  renderRemindersPreview();
}

async function deleteReminderNow(recordName) {
  remindersConfirmingRecord = null;
  try {
    const data = await postJson('/api/reminders/delete', { recordName });
    lastReminders = data.reminders || lastReminders;
  } catch (e) { /* ignore, re-render will show it still present */ }
  renderRemindersFull();
  renderRemindersPreview();
}

async function addReminder(listName, title) {
  const trimmed = title.trim();
  if (!trimmed) return;
  try {
    const data = await postJson('/api/reminders', { title: trimmed, listName });
    lastReminders = data.reminders || lastReminders;
  } catch (e) { /* ignore */ }
  renderRemindersFull();
  renderRemindersPreview();
}

document.getElementById('reminders-full-view').addEventListener('click', (e) => {
  e.stopPropagation();
  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;
  const action = actionEl.dataset.action;
  const rowEl = actionEl.closest('[data-record]');
  const recordName = rowEl && rowEl.dataset.record;

  if (action === 'toggle-complete') toggleReminderComplete(recordName);
  else if (action === 'start-edit') { remindersEditingRecord = recordName; renderRemindersFull(); }
  else if (action === 'start-delete') { remindersConfirmingRecord = recordName; renderRemindersFull(); }
  else if (action === 'cancel-delete') { remindersConfirmingRecord = null; renderRemindersFull(); }
  else if (action === 'confirm-delete') deleteReminderNow(recordName);
});

document.getElementById('reminders-full-view').addEventListener('keydown', (e) => {
  if (e.target.dataset.action === 'edit-input' && e.key === 'Enter') {
    const rowEl = e.target.closest('[data-record]');
    saveReminderEdit(rowEl.dataset.record, e.target.value);
  } else if (e.target.classList.contains('reminder-add-input') && e.key === 'Enter') {
    addReminder(e.target.dataset.list, e.target.value);
    e.target.value = '';
  }
});
document.getElementById('reminders-full-view').addEventListener('focusout', (e) => {
  if (e.target.dataset.action === 'edit-input' && remindersEditingRecord) {
    const rowEl = e.target.closest('[data-record]');
    saveReminderEdit(rowEl.dataset.record, e.target.value);
  }
});

// Panel sections live inside .side-panel, which establishes its own stacking
// context — a nested z-index can never escape it to out-rank a sibling like
// #expand-backdrop. Re-parenting the expanding element to <body> for the
// duration of the expand sidesteps that entirely, rather than fighting it
// with z-index numbers.
const expandHomes = new Map();

function setExpanded(name) {
  document.body.dataset.expanded = name;
  document.querySelectorAll('[data-expand]').forEach((el) => {
    const shouldExpand = el.dataset.expand === name;
    el.classList.toggle('expanded', shouldExpand);
    if (shouldExpand && el.parentElement !== document.body) {
      expandHomes.set(el, { parent: el.parentElement, next: el.nextElementSibling });
      document.body.appendChild(el);
    }
  });
  if (name === 'calendar') {
    calDay = startOfDay(new Date());
    calGridMonth = new Date(calDay.getFullYear(), calDay.getMonth(), 1);
    renderCalendarGrid();
  }
  if (name === 'reminders') renderRemindersFull();
}

function collapse() {
  delete document.body.dataset.expanded;
  document.querySelectorAll('.expanded').forEach((el) => {
    el.classList.remove('expanded');
    const home = expandHomes.get(el);
    if (home) {
      home.parent.insertBefore(el, home.next);
      expandHomes.delete(el);
    }
  });
  renderAgenda();
  remindersEditingRecord = null;
  remindersConfirmingRecord = null;
  renderRemindersPreview();
}

let swipeHandled = false;

document.querySelectorAll('[data-expand]').forEach((el) => {
  el.addEventListener('click', () => {
    if (swipeHandled) { swipeHandled = false; return; }
    setExpanded(el.dataset.expand);
  });
});

// Manual touch-drag scrolling, bypassing native `overflow-y: auto` +
// `-webkit-overflow-scrolling: touch` entirely: nothing got it working after
// five different attempts (removing nested scroll containers, delegated vs.
// per-row click handlers, a forced GPU layer, `touch-action: pan-y`,
// dropping a clipping ancestor) — all plausible fixes for the usual
// suspects, none of which changed anything on-device. The one thing all of
// them share is a `position: fixed` ancestor (`.widget-stack`), and native
// touch-scroll-view promotion failing for a scrollable element nested inside
// a fixed-position ancestor is a long-standing, well-documented WebKit weak
// spot — exactly the kind of thing old enough to still bite on iPadOS 15.8.
// Driving `scrollTop` directly from touch deltas sidesteps native scroll-view
// promotion altogether, so it doesn't matter whether WebKit would have
// promoted this element to its own scrolling layer or not.
function enableManualScroll(el) {
  let startY = 0;
  let startScrollTop = 0;
  let dragging = false;

  el.addEventListener('touchstart', (e) => {
    startY = e.touches[0].clientY;
    startScrollTop = el.scrollTop;
    dragging = true;
  }, { passive: true });

  el.addEventListener('touchmove', (e) => {
    if (!dragging) return;
    const dy = e.touches[0].clientY - startY;
    const max = el.scrollHeight - el.clientHeight;
    el.scrollTop = Math.max(0, Math.min(max, startScrollTop - dy));
  }, { passive: true });

  el.addEventListener('touchend', () => { dragging = false; });
}

// Fade the bottom of a compact list only while more is hidden below it.
function updateListFade(el) {
  if (!el) return;
  const more = el.scrollHeight - el.clientHeight - el.scrollTop > 4;
  el.classList.toggle('has-more', more);
}
for (const id of ['agenda-list', 'reminders-preview-list']) {
  const el = document.getElementById(id);
  el.addEventListener('scroll', () => updateListFade(el), { passive: true });
  // Re-check whenever the list's contents are re-rendered.
  new MutationObserver(() => updateListFade(el)).observe(el, { childList: true });
  window.addEventListener('resize', () => updateListFade(el));
}

enableManualScroll(document.getElementById('agenda-list'));
enableManualScroll(document.getElementById('reminders-preview-list'));
enableManualScroll(document.getElementById('reminders-full-view'));

// Swipe left/right over the photo to step forward/back through the slideshow.
// A real finger-drag doesn't fire a click in Safari, but we still guard with
// swipeHandled in case it ever does.
(function setupPhotoSwipe() {
  const zone = document.getElementById('photo-tap-zone');
  let startX = 0;
  let startY = 0;

  zone.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    startX = t.clientX;
    startY = t.clientY;
  }, { passive: true });

  zone.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swipeHandled = true;
      restartPhotoTimer();
      if (dx < 0) showNextPhoto(); else showPrevPhoto();
    }
  });
})();

// Pull down from the very top of the screen to force a full reload — handy
// any time the page is showing stale content and a manual refresh is the
// quickest fix.
//
// Listens on a small dedicated strip (#pull-zone), NOT `document`: this kiosk
// runs as an installed Home Screen app (standalone display mode), and iOS
// WebKit in standalone mode is documented to let a root-level touch listener
// override element-level touch handling in a way regular Safari tabs don't —
// which would silently block touch-scrolling anywhere else on the page, even
// though this listener itself only ever acted on touches starting in the top
// 80px. A listener that only exists on a thin strip at the very top of the
// screen can't interfere with gestures starting anywhere else, including the
// Up Next/Reminders lists further down the same fixed-position column.
(function setupPullToRefresh() {
  // v108: besides the top strip, a downward pull that starts on the photo or
  // on the Weather card also refreshes. Since the cards moved up to 30px from
  // the top, the strip above them sits mostly inside iPadOS's own top-edge
  // gesture area (Notification Center), so pulls there were often taken by
  // the system. Up Next and Groceries are left alone: they scroll.
  const indicator = document.getElementById('refresh-indicator');
  const zones = ['pull-zone', 'photo-tap-zone', 'weather-section'].map((id) => document.getElementById(id)).filter(Boolean);
  const THRESHOLD = 70;
  const MAX_PULL = 140;
  let startY = 0;
  let startX = 0;
  let tracking = false;
  let armed = false;

  zones.forEach((zone) => {
    zone.addEventListener('touchstart', (e) => {
      if (document.body.dataset.expanded || e.touches.length !== 1) { tracking = false; return; }
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      tracking = true;
      armed = false;
      indicator.classList.remove('snapping', 'spinning');
    }, { passive: true });

    zone.addEventListener('touchmove', (e) => {
      if (!tracking || document.body.dataset.expanded) return;
      const dy = e.touches[0].clientY - startY;
      const dx = e.touches[0].clientX - startX;
      // Mostly-vertical downward drags only (left/right swipes change photo).
      if (dy <= 0 || Math.abs(dx) > dy * 0.6) {
        armed = false;
        indicator.style.opacity = '0';
        return;
      }
      const pull = Math.min(dy, MAX_PULL);
      indicator.style.opacity = String(Math.min(1, pull / THRESHOLD));
      indicator.style.transform = `translateY(${pull - 40}px) rotate(${pull * 2}deg)`;
      armed = pull >= THRESHOLD;
    }, { passive: true });

    const end = () => {
      if (!tracking) return;
      tracking = false;
      if (armed) {
        indicator.classList.add('snapping');
        indicator.style.opacity = '1';
        indicator.style.transform = 'translateY(40px) rotate(0deg)';
        indicator.classList.add('spinning');
        setTimeout(() => location.reload(), 350);
      } else {
        indicator.classList.add('snapping');
        indicator.style.opacity = '0';
        indicator.style.transform = 'translateY(-40px)';
      }
    };
    zone.addEventListener('touchend', end);
    zone.addEventListener('touchcancel', () => { armed = false; end(); });
  });
})();
document.querySelectorAll('.back-btn').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    collapse();
  });
});
document.getElementById('expand-backdrop').addEventListener('click', collapse);

// The event-detail card has three mutually-exclusive states — view, edit,
// confirm-delete — toggled via a `data-mode` attribute (see the matching CSS)
// rather than three separate overlays, so switching states never flashes a
// different backdrop. `eventDetailActive` is the event being viewed/edited/
// deleted; null means the card is in create-new-event mode.
let eventDetailActive = null;
let eventDetailAllDay = false;

function setEventDetailMode(mode) {
  document.getElementById('event-detail').dataset.mode = mode;
}

async function postJson(url, body) {
  // Writes shell out to iCloud / the Reminders helper, so allow longer.
  const res = await fetchWithTimeout(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 45000);
  let data = {};
  try { data = await res.json(); } catch (e) { /* non-JSON error page */ }
  if (!res.ok) throw new Error(data.error || `http ${res.status}`);
  return data;
}

function pad2(n) { return String(n).padStart(2, '0'); }

function toLocalInputValue(date, dateOnly) {
  const datePart = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  return dateOnly ? datePart : `${datePart}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function fromLocalInputValue(value, dateOnly) {
  if (!value) return null;
  return dateOnly ? new Date(`${value}T00:00:00`).toISOString() : new Date(value).toISOString();
}

function applyAllDayInputTypes() {
  const type = eventDetailAllDay ? 'date' : 'datetime-local';
  document.getElementById('ed-input-start').type = type;
  document.getElementById('ed-input-end').type = type;
}

function populateEventEditFields(ev) {
  eventDetailAllDay = ev ? !!ev.allDay : false;
  document.getElementById('ed-input-title').value = ev ? ev.title : '';
  document.getElementById('ed-input-location').value = (ev && ev.location) || '';
  document.querySelectorAll('#ed-allday-toggle .ed-toggle-btn').forEach((btn) => {
    btn.classList.toggle('active', (btn.dataset.allday === '1') === eventDetailAllDay);
  });
  applyAllDayInputTypes();
  const start = ev ? new Date(ev.start) : new Date(Date.now() + 30 * 60000);
  const end = ev && ev.end ? new Date(ev.end) : new Date(start.getTime() + 60 * 60000);
  document.getElementById('ed-input-start').value = toLocalInputValue(start, eventDetailAllDay);
  document.getElementById('ed-input-end').value = toLocalInputValue(end, eventDetailAllDay);
  document.getElementById('ed-edit-recurring-note').classList.toggle('visible', !!(ev && ev.recurring));
}

function enterEventEditMode() {
  populateEventEditFields(eventDetailActive);
  setEventDetailMode('edit');
}

function openEventCreate() {
  eventDetailActive = null;
  populateEventEditFields(null);
  setEventDetailMode('edit');
  document.getElementById('event-detail').classList.add('visible');
}

async function saveEvent() {
  const title = document.getElementById('ed-input-title').value.trim();
  if (!title) return;
  const location = document.getElementById('ed-input-location').value.trim();
  const start = fromLocalInputValue(document.getElementById('ed-input-start').value, eventDetailAllDay);
  const end = fromLocalInputValue(document.getElementById('ed-input-end').value, eventDetailAllDay);
  const body = { title, location, start, end, allDay: eventDetailAllDay };

  const saveBtn = document.getElementById('ed-save-btn');
  saveBtn.disabled = true;
  try {
    const data = eventDetailActive && eventDetailActive.uid
      ? await postJson('/api/calendar/events/update', {
          url: eventDetailActive.url, etag: eventDetailActive.etag, icsRaw: eventDetailActive.icsRaw, ...body,
        })
      : await postJson('/api/calendar/events', body);
    lastEvents = data.events || lastEvents;
    renderAgenda();
    invalidateGridMonths();
    if (document.body.dataset.expanded === 'calendar') renderCalendarGrid();
    hideEventDetail();
  } catch (e) {
    updateDebug(`save event failed: ${e.message}`);
  } finally {
    saveBtn.disabled = false;
  }
}

function confirmDeleteEvent(ev) {
  eventDetailActive = ev;
  document.getElementById('ed-confirm-text').textContent = `Delete "${ev.title}"?`;
  document.getElementById('ed-confirm-recurring-note').classList.toggle('visible', !!ev.recurring);
  setEventDetailMode('confirm');
  document.getElementById('event-detail').classList.add('visible');
}

async function deleteEventNow() {
  if (!eventDetailActive) return;
  const yesBtn = document.getElementById('ed-confirm-yes');
  yesBtn.disabled = true;
  try {
    const data = await postJson('/api/calendar/events/delete', { url: eventDetailActive.url, etag: eventDetailActive.etag });
    lastEvents = data.events || lastEvents;
    renderAgenda();
    invalidateGridMonths();
    if (document.body.dataset.expanded === 'calendar') renderCalendarGrid();
    hideEventDetail();
  } catch (e) {
    updateDebug(`delete event failed: ${e.message}`);
  } finally {
    yesBtn.disabled = false;
  }
}

function showEventDetail(ev) {
  eventDetailActive = ev;
  const start = new Date(ev.start);
  const end = ev.end ? new Date(ev.end) : null;
  let when;
  if (ev.allDay) {
    when = start.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  } else {
    const dateStr = start.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    const startTime = start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const endTime = end ? end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
    when = endTime ? `${dateStr} · ${startTime} – ${endTime}` : `${dateStr} · ${startTime}`;
  }

  // US holidays are generated by the server: no Edit/Delete for them.
  document.getElementById('event-detail').classList.toggle('readonly', !!ev.holiday);
  document.getElementById('ed-dot').style.background = ev.color || '#5AC8FA';
  document.getElementById('ed-title').textContent = ev.title;
  document.getElementById('ed-time').textContent = when;
  document.getElementById('ed-location').textContent = ev.location || '';
  document.getElementById('ed-location').style.display = ev.location ? 'block' : 'none';
  document.getElementById('ed-calendar').textContent = ev.calendar || '';
  document.getElementById('ed-recurring-note').classList.toggle('visible', !!ev.recurring);
  setEventDetailMode('view');
  document.getElementById('event-detail').classList.add('visible');
}

function hideEventDetail() {
  document.getElementById('event-detail').classList.remove('visible', 'readonly');
  setEventDetailMode('view');
  eventDetailActive = null;
}

document.getElementById('ed-close').addEventListener('click', hideEventDetail);
document.getElementById('event-detail').addEventListener('click', (e) => {
  if (e.target.id === 'event-detail') hideEventDetail();
});
document.getElementById('ed-edit-btn').addEventListener('click', (e) => { e.stopPropagation(); enterEventEditMode(); });
document.getElementById('ed-delete-btn').addEventListener('click', (e) => { e.stopPropagation(); confirmDeleteEvent(eventDetailActive); });
document.getElementById('ed-cancel-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  if (eventDetailActive) showEventDetail(eventDetailActive); else hideEventDetail();
});
document.getElementById('ed-save-btn').addEventListener('click', (e) => { e.stopPropagation(); saveEvent(); });
document.getElementById('ed-confirm-no').addEventListener('click', (e) => {
  e.stopPropagation();
  if (eventDetailActive && eventDetailActive.uid) showEventDetail(eventDetailActive); else hideEventDetail();
});
document.getElementById('ed-confirm-yes').addEventListener('click', (e) => { e.stopPropagation(); deleteEventNow(); });
document.querySelectorAll('#ed-allday-toggle .ed-toggle-btn').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    eventDetailAllDay = btn.dataset.allday === '1';
    document.querySelectorAll('#ed-allday-toggle .ed-toggle-btn').forEach((b) => b.classList.toggle('active', b === btn));
    applyAllDayInputTypes();
  });
});
document.getElementById('cal-add').addEventListener('click', (e) => { e.stopPropagation(); openEventCreate(); });
document.getElementById('cal-prev').addEventListener('click', (e) => { e.stopPropagation(); moveCalendar(-1); });
document.getElementById('cal-next').addEventListener('click', (e) => { e.stopPropagation(); moveCalendar(1); });

let photoSeconds = 25;
fetch('/api/settings').then((r) => r.json()).then((s) => { photoSeconds = s.photoDisplaySeconds || 25; }).catch(() => {});

let photoTimer = null;
function restartPhotoTimer() {
  if (photoTimer) clearInterval(photoTimer);
  photoTimer = setInterval(showNextPhoto, photoSeconds * 1000);
}

// If Safari restores this page from its back-forward cache (e.g. after using
// the back/forward navigation arrows, or resuming a suspended tab/app), it
// shows a frozen snapshot of the DOM from whenever the page first loaded —
// our still-running timers keep ticking, which makes it LOOK alive, but any
// CSS/JS deployed since then will never actually show up until a real
// network fetch happens. Force that fetch ourselves the moment we detect it.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});

(async function init() {
  await loadPhotoManifest();
  showNextPhoto();
  restartPhotoTimer();
  checkPhotoUpdates(true);
  setInterval(() => checkPhotoUpdates(false), PHOTO_POLL_SECONDS * 1000);

  tickClock();
  setInterval(tickClock, 1000);

  refreshWeather();
  setInterval(refreshWeather, 5 * 60 * 1000);

  refreshCalendar();
  setInterval(refreshCalendar, 15 * 1000);

  refreshReminders();
  setInterval(refreshReminders, 60 * 1000);

  setInterval(checkForNewVersion, 60 * 1000);
})();
