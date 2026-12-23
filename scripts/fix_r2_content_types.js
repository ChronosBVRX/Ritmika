/**
 * Repara el header Content-Type faltante en objetos MP4 de Cloudflare R2
 * (objetos subidos multipart sin MIME, ~1,638 archivos) y reporta los
 * archivos con contenedor legacy video/3gpp (~1,051 archivos).
 *
 * Uso:
 *   node scripts/fix_r2_content_types.js            # dry-run (solo audita)
 *   node scripts/fix_r2_content_types.js --apply    # actualiza Content-Type a video/mp4 en R2
 *   node scripts/fix_r2_content_types.js --limit 50 # limita la muestra
 *
 * Requiere credenciales en .env: R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT (opcional).
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { S3Client, HeadObjectCommand, CopyObjectCommand } = require('@aws-sdk/client-s3');

const BUCKET = process.env.R2_BUCKET || 'ritmika';
const APPLY = process.argv.includes('--apply');
const limitIdx = process.argv.indexOf('--limit');
const LIMIT = limitIdx >= 0 ? parseInt(process.argv[limitIdx + 1], 10) : 0;

if (!process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) {
  console.error('Faltan R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY en .env');
  process.exit(1);
}

const s3 = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT || 'https://3bb6544fbc15f95620470c922b1a0dfe.r2.cloudflarestorage.com',
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

const r2DbPath = path.join(__dirname, '..', 'server', 'r2_db.json');
const songs = JSON.parse(fs.readFileSync(r2DbPath, 'utf8'));
const targets = LIMIT > 0 ? songs.slice(0, LIMIT) : songs;

function keyFromUrl(urlStr) {
  const pathname = new URL(urlStr).pathname;
  return decodeURIComponent(pathname.slice(1));
}

async function run() {
  const stats = { total: targets.length, ok_mp4: 0, missing_ct: 0, fixed: 0, three_gpp: 0, other: 0, errors: 0 };
  const threeGppList = [];
  const concurrency = 10;
  let index = 0;

  async function worker() {
    while (index < targets.length) {
      const song = targets[index++];
      const key = keyFromUrl(song.url);
      try {
        const head = await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
        const ct = (head.ContentType || '').toLowerCase();
        if (ct === 'video/mp4') {
          stats.ok_mp4++;
        } else if (!ct || ct === 'application/octet-stream' || ct === 'binary/octet-stream') {
          stats.missing_ct++;
          if (APPLY) {
            await s3.send(new CopyObjectCommand({
              Bucket: BUCKET,
              Key: key,
              CopySource: `${BUCKET}/${encodeURIComponent(key).replace(/%2F/g, '/')}`,
              ContentType: 'video/mp4',
              MetadataDirective: 'REPLACE',
              CacheControl: head.CacheControl || 'public, max-age=31536000',
            }));
            stats.fixed++;
          }
        } else if (ct === 'video/3gpp') {
          stats.three_gpp++;
          threeGppList.push({ id: song.id, artist: song.artist, title: song.title, key, size: head.ContentLength });
        } else {
          stats.other++;
          console.log(`[OTHER] ${ct} -> ${key}`);
        }
      } catch (err) {
        stats.errors++;
        console.error(`[ERR] ${song.id} (${key}): ${err.message}`);
      }
      const done = stats.ok_mp4 + stats.missing_ct + stats.three_gpp + stats.other + stats.errors;
      if (done % 500 === 0 || done === targets.length) {
        console.log(`Progreso: ${done}/${targets.length}`, stats);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  console.log(`\nModo: ${APPLY ? 'APPLY' : 'DRY-RUN'}`);
  console.log('Resumen:', stats);
  const reportPath = path.join(__dirname, '..', 'docs', 'r2_3gpp_report.json');
  fs.writeFileSync(reportPath, `${JSON.stringify({ generated_at: new Date().toISOString(), stats, three_gpp: threeGppList }, null, 2)}\n`, 'utf8');
  console.log(`Lista 3gpp guardada en: ${reportPath}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
