const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { spawn } = require('child_process');

const app = express();
const PORT = process.env.PORT || 10000;

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*' }));
app.use(express.json({ limit: '20kb' }));
app.use(rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false }));

const ALLOWED_HOSTS = [
  'tiktok.com', 'instagram.com', 'youtube.com', 'youtu.be',
  'facebook.com', 'fb.watch'
];

function validateUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const allowed = ALLOWED_HOSTS.some(domain => host === domain || host.endsWith('.' + domain));
    return allowed ? parsed.href : null;
  } catch {
    return null;
  }
}

function runYtDlp(args, res, onJson) {
  const child = spawn('python3', ['-m', 'yt_dlp', '--no-warnings', '--no-playlist', ...args]);
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', chunk => { stdout += chunk.toString(); if (stdout.length > 5_000_000) child.kill(); });
  child.stderr.on('data', chunk => { stderr += chunk.toString(); });
  child.on('error', () => {
    if (!res.headersSent) res.status(500).json({ ok: false, error: 'Extractor gagal dijalankan.' });
  });
  child.on('close', code => {
    if (res.headersSent) return;
    if (code !== 0) return res.status(422).json({ ok: false, error: 'Video tidak bisa diproses. Pastikan link publik dan masih tersedia.' });
    try { onJson(JSON.parse(stdout)); }
    catch { res.status(502).json({ ok: false, error: 'Respons extractor tidak valid.' }); }
  });
}

app.get('/', (_req, res) => res.json({
  name: 'Handz Downloader API', version: '1.0.0', status: 'online',
  endpoints: ['/health', '/api/info?url=VIDEO_URL', '/api/download?url=VIDEO_URL']
}));

app.get('/health', (_req, res) => res.json({ ok: true, service: 'Handz Downloader API' }));

app.get('/api/info', (req, res) => {
  const url = validateUrl(req.query.url);
  if (!url) return res.status(400).json({ ok: false, error: 'URL tidak valid atau platform belum didukung.' });
  runYtDlp(['--dump-single-json', '--skip-download', url], res, info => {
    res.json({
      ok: true,
      platform: info.extractor_key || info.extractor || 'unknown',
      id: info.id || null,
      title: info.title || 'Untitled',
      thumbnail: info.thumbnail || null,
      duration: info.duration || null,
      uploader: info.uploader || null,
      webpageUrl: info.webpage_url || url,
      formats: (info.formats || []).filter(f => f.url && f.vcodec !== 'none').slice(0, 20).map(f => ({
        formatId: f.format_id, ext: f.ext, quality: f.format_note || null,
        height: f.height || null, filesize: f.filesize || f.filesize_approx || null
      }))
    });
  });
});

app.get('/api/download', (req, res) => {
  const url = validateUrl(req.query.url);
  if (!url) return res.status(400).json({ ok: false, error: 'URL tidak valid atau platform belum didukung.' });
  const child = spawn('python3', [
    '-m', 'yt_dlp', '--no-warnings', '--no-playlist',
    '-f', 'best[ext=mp4]/best', '-o', '-', url
  ]);
  let stderr = '';
  let started = false;
  child.stdout.on('data', chunk => {
    if (!started) {
      started = true;
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', 'attachment; filename="handz-video"');
      res.setHeader('Cache-Control', 'no-store');
    }
    res.write(chunk);
  });
  child.stderr.on('data', chunk => { stderr += chunk.toString(); });
  child.on('error', () => { if (!res.headersSent) res.status(500).json({ ok: false, error: 'Extractor gagal dijalankan.' }); else res.destroy(); });
  child.on('close', code => {
    if (!started && !res.headersSent) return res.status(422).json({ ok: false, error: 'Download gagal. Video mungkin privat, dibatasi, atau tidak tersedia.' });
    if (code !== 0) return res.destroy();
    res.end();
  });
  res.on('close', () => { if (!res.writableEnded) child.kill(); });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  if (!res.headersSent) res.status(500).json({ ok: false, error: 'Terjadi kesalahan server.' });
});

app.listen(PORT, '0.0.0.0', () => console.log(`Handz API listening on ${PORT}`));
