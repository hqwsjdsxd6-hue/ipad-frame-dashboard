#!/usr/bin/env node
// Switch the frame to a different shared album without a blank frame.
//
//   node scripts/album-switch.js prepare <album link>
//       Downloads the album into public/photos-cache.next (the live cache is
//       not touched), then verifies it. Safe to re-run: only new items are
//       fetched, removed ones pruned.
//   node scripts/album-switch.js switch <album link>
//       Re-syncs and verifies .next, backs up config.json, points
//       sharedAlbumToken at the new link, moves the live cache aside to
//       public/photos-cache.old-<date> (kept, never deleted here), moves .next
//       into place and restarts the dashboard's launchd job
//       (label from the FRAME_LAUNCHD_LABEL environment variable, default com.example.framedashboard).
//
// Never prints config secrets.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const photos = require('../lib/photos');

const ROOT = path.join(__dirname, '..');
const LIVE = path.join(ROOT, 'public', 'photos-cache');
const NEXT = path.join(ROOT, 'public', 'photos-cache.next');
const CONFIG = path.join(ROOT, 'config.json');

const [mode, link] = process.argv.slice(2);
if (!['prepare', 'switch'].includes(mode) || !link) {
  console.error('usage: album-switch.js prepare|switch <album link>');
  process.exit(2);
}
const log = (...a) => console.log(`[${new Date().toISOString()}]`, ...a);
const dirSize = (d) => fs.readdirSync(d).reduce((n, f) => n + fs.statSync(path.join(d, f)).size, 0);

function verify(dir, expected) {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const problems = [];
  for (const m of manifest) {
    for (const [name, kind] of [[m.file, 'image'], [m.video, 'video']]) {
      if (!name) continue;
      const p = path.join(dir, name);
      if (!fs.existsSync(p)) { problems.push(`${name} missing`); continue; }
      const head = Buffer.alloc(12);
      const fd = fs.openSync(p, 'r'); fs.readSync(fd, head, 0, 12, 0); fs.closeSync(fd);
      const ok = kind === 'video' ? head.toString('latin1', 4, 8) === 'ftyp' : (head[0] === 0xff && head[1] === 0xd8) || head.toString('latin1', 1, 4) === 'PNG';
      if (!ok) problems.push(`${name} is not a valid ${kind}`);
    }
    if (m.type === 'video' && !m.video) problems.push(`${m.file}: video not downloaded yet`);
  }
  const videos = manifest.filter((m) => m.type === 'video').length;
  return { manifest, count: manifest.length, photos: manifest.length - videos, videos, expected, problems };
}

(async () => {
  const ident = photos.albumIdentity(link);
  log(`album source: ${ident.source}`);
  log('syncing into', path.relative(ROOT, NEXT));
  const r = await photos.syncAlbum(NEXT, link, { guardShrink: false, log: (m) => log(m) });
  const v = verify(NEXT, r.albumCount);
  log(`album reports ${r.albumCount} item(s); downloaded ${r.downloaded} new file(s) this run, ${r.downloadFailures} failure(s)`);
  log(`ready: ${v.count} item(s) — ${v.photos} photo(s), ${v.videos} video(s); ${(dirSize(NEXT) / 1e6).toFixed(1)} MB`);
  if (v.problems.length) log(`problems (${v.problems.length}):`, v.problems.slice(0, 10).join('; '));
  if (mode === 'prepare') return;

  if (v.problems.length || v.count < r.albumCount || !v.count) {
    log('NOT switching: the new cache is incomplete or has problems');
    process.exit(1);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(ROOT, 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const cfgBackup = path.join(backupDir, `config.json.pre-album-switch-${stamp}`);
  fs.copyFileSync(CONFIG, cfgBackup);
  fs.chmodSync(cfgBackup, 0o600);
  const cfg = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  cfg.sharedAlbumToken = link;
  const tmp = `${CONFIG}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2) + '\n', { mode: fs.statSync(CONFIG).mode & 0o777 });
  fs.renameSync(tmp, CONFIG);
  log('config.json updated (backup:', path.relative(ROOT, cfgBackup) + ')');

  const day = new Date().toISOString().slice(0, 10);
  let old = path.join(ROOT, 'public', `photos-cache.old-${day}`);
  for (let i = 2; fs.existsSync(old); i++) old = path.join(ROOT, 'public', `photos-cache.old-${day}-${i}`);
  // Two renames back to back, then an immediate restart: the page keeps
  // showing its current (already decoded) photo throughout.
  fs.renameSync(LIVE, old);
  fs.renameSync(NEXT, LIVE);
  log(`switched: old cache moved to ${path.relative(ROOT, old)} (${(dirSize(old) / 1e9).toFixed(2)} GB, kept)`);
  execFileSync('launchctl', ['kickstart', '-k', `gui/${process.getuid()}/${process.env.FRAME_LAUNCHD_LABEL || 'com.example.framedashboard'}`]);
  log('dashboard restarted');
})().catch((e) => { log('failed:', e.message); process.exit(1); });
