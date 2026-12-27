const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const config = require('./config');
const { fetchWithTimeout, withRetry, singleFlight } = require('./net');

// FRAME_PHOTOS_DIR (environment) points the server at a different photo cache folder.
const CACHE_DIR = process.env.FRAME_PHOTOS_DIR || path.join(__dirname, '..', 'public', 'photos-cache');
const MANIFEST_PATH = path.join(CACHE_DIR, 'manifest.json');

// FRAME_PHOTOS_READONLY=1: talk to iCloud and validate the album, but never
// write, download or prune anything in the photos-cache directory.
const READ_ONLY = process.env.FRAME_PHOTOS_READONLY === '1';

// Pruning guard: if the album suddenly appears to have shrunk by more than
// this fraction, assume a bad/partial response from Apple's unofficial
// endpoint and skip deleting cached files this cycle.
const MAX_PRUNE_FRACTION = 0.5;
const ASSET_URL_BATCH = 100;
// A genuine big removal is accepted once it has been seen this many
// refreshes in a row (a bad response is very unlikely to repeat like that).
const SHRINK_CONFIRMATIONS = 3;
let shrinkSeen = 0;

if (!READ_ONLY && !fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });

let state = { count: 0, updatedAt: null, lastSuccessAt: null, lastCheckAt: null, lastChangeAt: null, error: null, warnings: [] };

function readManifest() {
  try {
    const m = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    return Array.isArray(m) ? m : [];
  } catch (e) {
    return [];
  }
}

// Seed from what's already on disk so a restart (or a first refresh that
// fails) still reports the photos the frame is actually showing.
state.count = readManifest().length;

function writeFileAtomic(filePath, data) {
  const tmp = `${filePath}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, filePath);
}

function extractToken(tokenOrUrl) {
  const idx = tokenOrUrl.indexOf('#');
  return idx === -1 ? tokenOrUrl.trim() : tokenOrUrl.slice(idx + 1).trim();
}

async function postJson(host, token, endpoint, body) {
  const res = await fetchWithTimeout(`https://${host}/${token}/sharedstreams/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8', Origin: 'https://www.icloud.com' },
    body: JSON.stringify(body),
  }, 30000);
  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    if (res.ok) throw new Error(`${endpoint} returned malformed JSON`);
  }
  return { res, data };
}

// iCloud shared albums are served from a sharded host. You have to try a base
// host first; if you're on the wrong partition, the response names the right
// one in `X-Apple-MMe-Host` and you retry against that. This is Apple's
// undocumented web endpoint (same one icloud.com/sharedalbum uses), not a
// public API, so it can change without notice.
async function postWithRedirect(token, endpoint, body) {
  return withRetry(async () => {
    let host = 'p23-sharedstreams.icloud.com';
    let { res, data } = await postJson(host, token, endpoint, body);
    if (data && data['X-Apple-MMe-Host']) {
      host = data['X-Apple-MMe-Host'];
      ({ res, data } = await postJson(host, token, endpoint, body));
    }
    if (!res.ok) {
      const err = new Error(`${endpoint} http ${res.status}: ${JSON.stringify(data).slice(0, 200)}`);
      // 404 = the shared-album link was turned off / token is wrong.
      if (res.status === 404) err.message = `${endpoint} http 404 — the shared album's public link may have been disabled or sharedAlbumToken is wrong`;
      if (res.status >= 400 && res.status < 500 && res.status !== 429) err.noRetry = true;
      throw err;
    }
    return { host, data };
  });
}

// Photos: the widest image derivative. (Video items are handled separately —
// their derivatives are named "720p"/"360p"/"PosterFrame".)
function pickBestDerivative(derivatives) {
  const entries = Object.entries(derivatives || {}).filter(([k]) => !/^\d+p$|^PosterFrame$/i.test(k));
  if (entries.length === 0) return null;
  entries.sort((a, b) => Number(b[1].width || 0) - Number(a[1].width || 0));
  return { checksum: entries[0][0], ...entries[0][1] };
}

// Videos: an iPad-friendly H.264 MP4 rendition (720p, else 360p — never the
// 4K original, which the album doesn't serve anyway) plus the poster frame,
// shown first and used for the matte.
function pickVideoDerivatives(derivatives) {
  const d = derivatives || {};
  const key = ['720p', '360p'].find((k) => d[k]) ||
    Object.keys(d).filter((k) => /^\d+p$/i.test(k)).sort((a, b) => parseInt(b, 10) - parseInt(a, 10))[0];
  const poster = d.PosterFrame;
  if (!key || !poster) return null;
  return { video: { checksum: key, ...d[key] }, poster: { checksum: 'PosterFrame', ...poster } };
}

// Content checks before a download replaces anything in the cache.
function looksLikeMp4(buf) { return buf.length >= 12 && buf.toString('latin1', 4, 8) === 'ftyp'; }
function looksLikeImage(buf) {
  if (buf.length < 4 || looksLikeMp4(buf)) return false;
  return (buf[0] === 0xff && buf[1] === 0xd8) || buf.toString('latin1', 1, 4) === 'PNG';
}
function fileIsMp4(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const b = Buffer.alloc(12);
    fs.readSync(fd, b, 0, 12, 0);
    fs.closeSync(fd);
    return looksLikeMp4(b);
  } catch (e) { return false; }
}

// HEIC/HEIF (iPhone originals): iPadOS 16 Safari can't show them, so convert to
// JPEG with macOS's built-in sips (long edge 2048px, quality 85, EXIF kept).
function looksLikeHeic(buf) {
  if (buf.length < 12 || buf.toString('latin1', 4, 8) !== 'ftyp') return false;
  return ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'].includes(buf.toString('latin1', 8, 12));
}
function heicToJpeg(buf) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frame-heic-'));
  try {
    const src = path.join(dir, 'in.heic');
    const dst = path.join(dir, 'out.jpg');
    fs.writeFileSync(src, buf);
    execFileSync('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '85', '-Z', '2048', src, '--out', dst], { stdio: 'pipe', timeout: 60000 });
    return fs.readFileSync(dst);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function download(url, kind) {
  const r = await withRetry(async () => {
    const res = await fetchWithTimeout(url, {}, kind === 'video' ? 300000 : 60000);
    if (!res.ok) throw Object.assign(new Error(`http ${res.status}`), { noRetry: res.status < 500 });
    return res;
  }, { attempts: 2 });
  const buf = Buffer.from(await r.arrayBuffer());
  if (!buf.length) throw new Error(`empty ${kind}`);
  if (kind === 'image' && looksLikeHeic(buf)) {
    const jpg = heicToJpeg(buf);
    if (!looksLikeImage(jpg)) throw new Error('HEIC conversion did not produce a valid JPEG');
    return jpg;
  }
  if (kind === 'video' ? !looksLikeMp4(buf) : !looksLikeImage(buf)) throw new Error(`download is not a valid ${kind}`);
  return buf;
}

// ---------------------------------------------------------------------------
// Album sources. Two kinds of shared-album link exist:
//   * classic  https://www.icloud.com/sharedalbum/#B0…  (sharedstreams API)
//   * new      https://photos.icloud.com/shared/album/<shortGUID>  (CloudKit;
//     readable anonymously once the album's Public Website setting is on)
// Both are listed into the same normalized items:
//   { key, isVideo, caption, dateCreated,
//     image: { width, height, checksum|url }, video: { width, height, checksum|url } }
// and `resolveUrls(needed)` turns the derivatives still to download into URLs.

function albumIdentity(rawToken) {
  const raw = String(rawToken || '').trim();
  const m = /photos\.icloud\.com\/shared\/album\/([A-Za-z0-9_-]+)/.exec(raw);
  if (m) return { source: 'cloudkit', id: m[1] };
  if (/^[0-9]{4}_[A-Za-z0-9_-]{15,}$/.test(raw)) return { source: 'cloudkit', id: raw };
  return { source: 'sharedstreams', id: extractToken(raw) };
}

async function listSharedStreams(token) {
  const { data: streamData } = await postWithRedirect(token, 'webstream', { streamCtag: null });
  if (!streamData || !Array.isArray(streamData.photos)) throw new Error('webstream response has no photos array (endpoint format may have changed)');
  const items = [];
  for (const photo of streamData.photos) {
    if (!photo.photoGuid) continue;
    const base = { key: photo.photoGuid, caption: photo.caption || null, dateCreated: photo.dateCreated || photo.batchDateCreated || null, guid: photo.photoGuid };
    if (photo.mediaAssetType === 'video') {
      const picked = pickVideoDerivatives(photo.derivatives);
      if (!picked) continue;
      items.push({ ...base, isVideo: true, image: picked.poster, video: picked.video, width: picked.video.width, height: picked.video.height });
    } else {
      const best = pickBestDerivative(photo.derivatives);
      if (!best) continue;
      items.push({ ...base, isVideo: false, image: best, width: best.width, height: best.height });
    }
  }
  async function resolveUrls(needItems) {
    const guids = [...new Set(needItems.map((it) => it.guid))];
    const assetItems = {};
    const assetLocations = {};
    for (let i = 0; i < guids.length; i += ASSET_URL_BATCH) {
      const { data } = await postWithRedirect(token, 'webasseturls', { photoGuids: guids.slice(i, i + ASSET_URL_BATCH) });
      Object.assign(assetItems, (data && data.items) || {});
      Object.assign(assetLocations, (data && data.locations) || {});
    }
    return (der) => {
      const item = assetItems[der.checksum];
      if (!item) return null;
      const loc = assetLocations[item.url_location];
      if (!loc || !loc.hosts || !loc.hosts[0]) return null;
      return `${loc.scheme || 'https'}://${loc.hosts[0]}${item.url_path}`;
    };
  }
  return { count: streamData.photos.length, items, resolveUrls };
}

const CK_BASE = 'https://ckdatabasews.icloud.com/database/1/com.apple.photos.cloud/production';
async function ckPost(url, body) {
  return withRetry(async () => {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', Origin: 'https://www.icloud.com' },
      body: JSON.stringify(body),
    }, 30000);
    let data = null;
    try { data = await res.json(); } catch (e) { /* handled below */ }
    if (!res.ok || !data) {
      const err = new Error(`CloudKit http ${res.status}: ${JSON.stringify(data).slice(0, 200)}`);
      if (res.status >= 400 && res.status < 500 && res.status !== 429) err.noRetry = true;
      throw err;
    }
    return data;
  });
}

// CloudKit record names contain "/" and "+": make them file-name safe.
const ckFileKey = (name) => `ck-${String(name).replace(/\+/g, '-').replace(/\//g, '_').replace(/[^A-Za-z0-9_=-]/g, '')}`;
const ckField = (rec, k) => (rec && rec.fields && rec.fields[k] ? rec.fields[k].value : undefined);
function ckAsset(rec, k) {
  const v = ckField(rec, k);
  return v && v.downloadURL ? v : null;
}

async function listCloudKit(shortGUID) {
  const key = encodeURIComponent(shortGUID);
  const resolved = await ckPost(`${CK_BASE}/public/records/resolve?remapEnums=true&getCurrentSyncToken=true&sharing_url_key=${key}`, { shortGUIDs: [{ value: shortGUID }] });
  const r = resolved && resolved.results && resolved.results[0];
  if (!r || r.serverErrorCode) throw Object.assign(new Error(`album link not readable (${(r && (r.serverErrorCode || r.reason)) || 'no result'})`), { noRetry: true });
  const pub = r.anonymousPublicAccess;
  if (!pub || !pub.token || r.requireAppleLogin) {
    throw new Error('this album needs Apple sign-in — turn on "Public Website" in the album\'s sharing settings');
  }
  const partition = String(pub.databasePartition || 'https://ckdatabasews.icloud.com').replace(/:443$/, '');
  const queryUrl = `${partition}/database/1/com.apple.photos.cloud/production/shared/records/query?remapEnums=true&getCurrentSyncToken=true&sharing_url_key=${key}&publicAccessAuthToken=${encodeURIComponent(pub.token)}`;
  const masters = new Map();
  const assets = [];
  for (let rank = 0, guard = 0; guard < 200; guard++) {
    const data = await ckPost(queryUrl, {
      query: {
        recordType: 'CPLAssetAndMasterByAddedDate',
        filterBy: [
          { fieldName: 'direction', comparator: 'EQUALS', fieldValue: { value: 'ASCENDING', type: 'STRING' } },
          { fieldName: 'startRank', comparator: 'EQUALS', fieldValue: { value: rank, type: 'INT64' } },
        ],
      },
      zoneID: r.zoneID,
      resultsLimit: 200,
    });
    const recs = Array.isArray(data.records) ? data.records : [];
    let got = 0;
    for (const rec of recs) {
      if (rec.recordType === 'CPLMaster') { masters.set(rec.recordName, rec); got += 1; }
      else if (rec.recordType === 'CPLAsset') assets.push(rec);
    }
    if (!got) break;
    rank += got;
  }
  const items = [];
  for (const a of assets) {
    if (ckField(a, 'isHidden') === 1 || ckField(a, 'trashReason')) continue;
    const ref = ckField(a, 'masterRef');
    const m = ref && masters.get(ref.recordName);
    if (!m) continue;
    const type = String(ckField(m, 'itemType') || '');
    const isVideo = /movie|video|mpeg|quicktime/i.test(type);
    const w = Number(ckField(m, 'resOriginalWidth')) || 0;
    const h = Number(ckField(m, 'resOriginalHeight')) || 0;
    const rotated = Number(ckField(a, 'orientation') || ckField(m, 'originalOrientation') || 1) >= 5;
    const date = ckField(a, 'assetDate') || ckField(m, 'originalCreationDate') || ckField(a, 'addedDate');
    const addedMs = Number(ckField(a, 'addedDate')) || null;
    const base = { key: ckFileKey(m.recordName), added: addedMs, caption: null, dateCreated: date ? new Date(Number(date)).toISOString() : null };
    // Photos: the original if it's already a JPEG/PNG (old iPad Safari can't
    // show HEIC), else Apple's full-size JPEG rendition.
    const jpegish = /jpeg|png/i.test(type);
    // A photo edited in Photos (rotate, crop, filter…) keeps the edited JPEG
    // on the CPLAsset record (resJPEGFullRes); the master only has the
    // unedited original. The album shows the edit, so use it — already
    // upright, with its own dimensions.
    const edited = isVideo ? null : ckAsset(a, 'resJPEGFullRes');
    const editedW = edited ? Number(ckField(a, 'resJPEGFullWidth')) || 0 : 0;
    const editedH = edited ? Number(ckField(a, 'resJPEGFullHeight')) || 0 : 0;
    const img = (edited && editedW && editedH && edited) || (jpegish && ckAsset(m, 'resOriginalRes')) || ckAsset(m, 'resJPEGFullRes') || ckAsset(m, 'resJPEGLargeRes') || ckAsset(m, 'resJPEGMedRes') || ckAsset(m, 'resJPEGThumbRes');
    if (!img) continue;
    const useEdited = img === edited;
    const dims = useEdited ? { width: editedW, height: editedH } : rotated ? { width: h, height: w } : { width: w, height: h };
    const image = { url: img.downloadURL, ...dims };
    if (isVideo) {
      const vid = ckAsset(m, 'resVidMedRes') || ckAsset(m, 'resVidSmallRes') || ckAsset(m, 'resVidFullRes');
      if (!vid) continue;
      const vw = Number(ckField(m, 'resVidMedWidth') || ckField(m, 'resVidSmallWidth')) || dims.width;
      const vh = Number(ckField(m, 'resVidMedHeight') || ckField(m, 'resVidSmallHeight')) || dims.height;
      items.push({ ...base, isVideo: true, image, video: { url: vid.downloadURL, width: vw, height: vh }, width: vw, height: vh });
    } else {
      items.push({ ...base, isVideo: false, image, ...dims });
    }
  }
  // CloudKit download URLs carry a "${f}" file-name placeholder.
  const fill = (u) => String(u).replace('${f}', 'item');
  return { count: assets.length, items, resolveUrls: async () => (der) => (der.url ? fill(der.url) : null) };
}

const ALBUM_ID_FILE = 'album.json';
function readAlbumId(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, ALBUM_ID_FILE), 'utf8')); } catch (e) { return null; }
}
function sameAlbum(dir, ident) {
  const prev = readAlbumId(dir);
  // A cache made before album.json existed was always the classic album.
  if (!prev) return ident.source === 'sharedstreams';
  return prev.source === ident.source && prev.id === ident.id;
}

// Syncs `dir` with the album: downloads what's missing, writes the manifest
// and album.json, prunes files no longer in the album. Returns a summary.
// `guardShrink` applies the shrink protection (only meaningful for the live
// cache of the SAME album — a deliberate switch to another album goes
// through a separate, fresh directory and is never treated as a shrink).
async function syncAlbum(dir, rawToken, { guardShrink = true, readOnly = false, log = () => {} } = {}) {
  const ident = albumIdentity(rawToken);
  const warnings = [];
  const album = ident.source === 'cloudkit' ? await listCloudKit(ident.id) : await listSharedStreams(ident.id);
  const items = album.items;
  const previous = (() => {
    try { const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')); return Array.isArray(m) ? m : []; } catch (e) { return []; }
  })();

  // The album suddenly looking much smaller is far more likely a bad or
  // partial response from Apple's unofficial endpoint than the family
  // deleting half the album at once: keep the cache and manifest exactly as
  // they are until the same shrink has been seen several refreshes running.
  // Only for the same album: switching albums is intentional.
  const shrank = guardShrink && sameAlbum(dir, ident) && previous.length > 0 && items.length < previous.length * (1 - MAX_PRUNE_FRACTION);
  if (shrank && !readOnly) {
    shrinkSeen += 1;
    if (shrinkSeen < SHRINK_CONFIRMATIONS) {
      throw new Error(`album shrank from ${previous.length} to ${items.length} photos — treating as a bad response (${shrinkSeen}/${SHRINK_CONFIRMATIONS}); cache and manifest left untouched`);
    }
    warnings.push(`album shrank from ${previous.length} to ${items.length} photos for ${shrinkSeen} refreshes in a row — accepting it`);
  }
  if (guardShrink) shrinkSeen = shrank ? shrinkSeen : 0;

  if (readOnly) {
    return { readOnly: true, source: ident.source, previous: previous.length, albumCount: items.length, albumVideos: items.filter((i) => i.isVideo).length, warnings };
  }
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  // Before videos were supported, each classic-album video's 720p MP4 was
  // saved under a .jpg name: such files are renamed to .mp4, not re-fetched.
  let migrated = 0;
  const entries = items.map((it) => {
    const poster = `${it.key}.jpg`;
    const video = it.isVideo ? `${it.key}.mp4` : null;
    const posterPath = path.join(dir, poster);
    if (video && fs.existsSync(posterPath) && fileIsMp4(posterPath)) {
      const videoPath = path.join(dir, video);
      if (!fs.existsSync(videoPath)) fs.renameSync(posterPath, videoPath); else fs.unlinkSync(posterPath);
      migrated += 1;
    }
    return { it, poster, video, havePoster: fs.existsSync(posterPath), haveVideo: video ? fs.existsSync(path.join(dir, video)) : true };
  });
  if (migrated) console.log(`[photos] renamed ${migrated} cached video file(s) from .jpg to .mp4`);

  const need = entries.filter((e) => !e.havePoster || !e.haveVideo).map((e) => e.it);
  const urlFor = need.length ? await album.resolveUrls(need) : () => null;

  const manifest = [];
  const keepFiles = new Set(['manifest.json', ALBUM_ID_FILE]);
  let downloadFailures = 0;
  let downloaded = 0;
  for (const e of entries) {
    const { it, poster, video } = e;
    keepFiles.add(poster);
    if (video) keepFiles.add(video);
    const jobs = [['image', poster, it.image, e.havePoster]];
    if (video) jobs.push(['video', video, it.video, e.haveVideo]);
    for (const [kind, name, der, have] of jobs) {
      if (have) continue;
      const url = urlFor(der);
      if (!url) { downloadFailures += 1; continue; }
      try {
        writeFileAtomic(path.join(dir, name), await download(url, kind));
        downloaded += 1;
        if (kind === 'image') e.havePoster = true; else e.haveVideo = true;
        if (downloaded % 25 === 0) log(`downloaded ${downloaded} file(s)`);
      } catch (err) {
        downloadFailures += 1;
        console.error(`[photos] failed to download ${kind} ${it.key}: ${err.message}`);
      }
    }
    if (!e.havePoster) continue; // nothing to show yet; retried next refresh
    const entry = { file: poster, width: it.width, height: it.height, caption: it.caption, dateCreated: it.dateCreated };
    if (video) Object.assign(entry, { video: e.haveVideo ? video : null, type: 'video' });
    manifest.push(entry);
  }
  if (downloadFailures) warnings.push(`${downloadFailures} new photo/video file(s) failed to download; will retry next refresh`);

  // Never replace a good manifest with an empty one.
  if (!manifest.length && previous.length) {
    throw new Error('album returned no usable photos — kept the previous manifest and cache');
  }

  // Prune cached files for photos removed from the album.
  for (const existing of fs.readdirSync(dir)) {
    if (!keepFiles.has(existing)) fs.unlinkSync(path.join(dir, existing));
  }

  manifest.sort((a, b) => new Date(b.dateCreated || 0) - new Date(a.dateCreated || 0));
  writeFileAtomic(path.join(dir, ALBUM_ID_FILE), JSON.stringify({ source: ident.source, id: ident.id }));
  // Rewrite the manifest only when it really changed: its modification time
  // is what the page watches to pick up new photos without reloading.
  const text = JSON.stringify(manifest, null, 2);
  let changed = true;
  try { changed = fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8') !== text; } catch (e) { /* missing */ }
  if (changed) writeFileAtomic(path.join(dir, 'manifest.json'), text);
  const added = manifest.filter((m) => !previous.some((p) => p.file === m.file)).length;
  const removed = previous.filter((p) => !manifest.some((m) => m.file === p.file)).length;
  const itemMeta = items.map((i) => ({ key: i.key, isVideo: !!i.isVideo, added: i.added || null }));
  return { source: ident.source, itemMeta, albumCount: album.count, albumVideos: items.filter((i) => i.isVideo).length, manifest, changed, added, removed, downloaded, downloadFailures, warnings };
}

async function doRefresh() {
  const cfg = config.get();
  const rawToken = cfg.sharedAlbumToken;
  if (!rawToken) {
    state = { ...state, updatedAt: new Date().toISOString(), error: 'no sharedAlbumToken configured' };
    return;
  }
  const checkAt = new Date().toISOString();
  state = { ...state, lastCheckAt: checkAt };
  try {
    const r = await syncAlbum(CACHE_DIR, rawToken, { readOnly: READ_ONLY, log: (m) => console.log(`[photos] ${m}`) });
    const now = new Date().toISOString();
    if (r.readOnly) {
      state = { ...state, count: r.previous, albumCount: r.albumCount, albumVideos: r.albumVideos, source: r.source, updatedAt: now, lastSuccessAt: now, error: null, warnings: r.warnings, readOnly: true };
      return;
    }
    const videos = r.manifest.filter((m) => m.type === 'video');
    const lastChangeAt = r.changed ? now : state.lastChangeAt || manifestChangedAt();
    if (r.changed && (r.added || r.removed)) console.log(`[photos] album changed: +${r.added} / -${r.removed} (now ${r.manifest.length} items)`);
    state = {
      ...state,
      count: r.manifest.length, photos: r.manifest.length - videos.length, videos: videos.length, videosPlayable: videos.filter((m) => m.video).length,
      albumCount: r.albumCount, albumVideos: r.albumVideos, source: r.source,
      updatedAt: now, lastSuccessAt: now, lastChangeAt, error: null, warnings: r.warnings,
    };
    for (const w of r.warnings) console.error(`[photos] warning: ${w}`);
  } catch (err) {
    state = { ...state, error: `photos refresh failed: ${err.message}`, updatedAt: new Date().toISOString() };
    console.error(`[photos] refresh failed: ${err.message} (frame keeps showing the ${state.count} cached photos)`);
  }
}

const refresh = singleFlight(doRefresh);

function manifestChangedAt() {
  try { return fs.statSync(MANIFEST_PATH).mtime.toISOString(); } catch (e) { return null; }
}

// The page polls this (cheap: one stat) and re-reads the manifest only when
// the stamp moves, so new album items join the slideshow without a reload.
function getCached() {
  let stamp = 0;
  try { stamp = Math.round(fs.statSync(MANIFEST_PATH).mtimeMs); } catch (e) { /* none yet */ }
  return { ...state, manifestStamp: stamp };
}

// A page load asks for a quick check; throttled so reloads can't hammer iCloud.
const PAGE_CHECK_MIN_MS = 2 * 60 * 1000;
function checkSoon() {
  const last = state.lastCheckAt ? Date.parse(state.lastCheckAt) : 0;
  if (Date.now() - last < PAGE_CHECK_MIN_MS) return false;
  refresh().catch(() => {});
  return true;
}

module.exports = { refresh, getCached, checkSoon, syncAlbum, albumIdentity, CACHE_DIR };
