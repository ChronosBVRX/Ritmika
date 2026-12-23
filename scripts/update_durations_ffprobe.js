/**
 * Actualiza duraciones reales en server/r2_db.json y server/songs.db usando ffprobe
 * para las canciones que todavía tienen duration = 180 (placeholder).
 *
 * Uso:
 *   node scripts/update_durations_ffprobe.js            # dry-run (imprime muestra)
 *   node scripts/update_durations_ffprobe.js --apply    # actualiza r2_db.json y songs.db
 *   node scripts/update_durations_ffprobe.js --limit 50 # limita canciones
 *
 * Requiere `ffprobe` (FFmpeg) instalado en el PATH y acceso a internet.
 */
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const Database = require('better-sqlite3');

const APPLY = process.argv.includes('--apply');
const limitIdx = process.argv.indexOf('--limit');
const LIMIT = limitIdx >= 0 ? parseInt(process.argv[limitIdx + 1], 10) : 0;

const root = path.join(__dirname, '..');
const jsonPath = path.join(root, 'server', 'r2_db.json');
const dbPath = path.join(root, 'server', 'songs.db');

function probeDuration(url) {
  return new Promise((resolve) => {
    execFile(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', url],
      { timeout: 15000 },
      (err, stdout) => {
        if (err) return resolve(null);
        const sec = Math.round(parseFloat(String(stdout).trim()));
        if (!Number.isFinite(sec) || sec < 30 || sec > 1200) return resolve(null);
        resolve(sec);
      }
    );
  });
}

async function run() {
  const songs = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  let candidates = songs.filter((s) => !s.duration || s.duration === 180);
  if (LIMIT > 0) candidates = candidates.slice(0, LIMIT);

  console.log(`Candidatas con duration=180: ${candidates.length} (modo: ${APPLY ? 'APPLY' : 'DRY-RUN'})`);
  const updates = [];
  let failed = 0;
  let index = 0;
  const concurrency = 8;

  async function worker() {
    while (index < candidates.length) {
      const song = candidates[index++];
      const dur = await probeDuration(song.url);
      if (dur && dur !== song.duration) {
        updates.push({ id: song.id, old: song.duration, next: dur });
      } else if (!dur) {
        failed++;
      }
      const done = updates.length + failed;
      if (done % 100 === 0 || done === candidates.length) {
        console.log(`Progreso: ${done}/${candidates.length} | actualizables=${updates.length} | fallidas=${failed}`);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  console.log(`Resultado: ${updates.length} duraciones detectadas, ${failed} fallidas.`);
  if (!APPLY || updates.length === 0) return;

  const byId = new Map(updates.map((u) => [u.id, u.next]));
  for (const song of songs) {
    if (byId.has(song.id)) song.duration = byId.get(song.id);
  }
  const tmp = `${jsonPath}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(songs, null, 2)}\n`, 'utf8');
  fs.renameSync(tmp, jsonPath);

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  const stmt = db.prepare('UPDATE songs SET duration = ? WHERE id = ?');
  db.transaction((items) => {
    for (const u of items) stmt.run(u.next, u.id);
  })(updates);
  db.exec('ANALYZE');
  db.pragma('optimize');
  db.pragma('wal_checkpoint(TRUNCATE)');
  db.close();
  console.log(`Actualizadas ${updates.length} duraciones en r2_db.json y songs.db.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
