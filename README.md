# Handz Downloader API

Starter API berbasis Node.js + Express + yt-dlp. Untuk link publik yang pengguna berhak unduh.

## Endpoint
- `GET /` — informasi API
- `GET /health` — health check
- `GET /api/info?url=VIDEO_URL` — metadata video
- `GET /api/download?url=VIDEO_URL` — stream file ke pengguna

## Jalankan lokal
Butuh Node.js, Python 3, pip, dan FFmpeg.

```bash
npm install
pip install -r requirements.txt
npm start
```

Buka `http://localhost:10000/health`.

## Deploy ke Render
1. Buat repository GitHub baru bernama `handz-downloader-api`.
2. Upload semua file dalam folder ini ke root repository.
3. Di Render pilih **New + → Blueprint** atau **New + → Web Service**, hubungkan repository.
4. Pilih runtime Docker dan paket Free.
5. Deploy. Setelah selesai, tes `/health` pada URL `onrender.com`.

Render Free dapat sleep saat idle. Streaming video memakai bandwidth server dan bisa gagal untuk video besar atau proses yang lama. Jangan gunakan untuk file yang tidak kamu punya hak untuk mengunduh.

## Catatan
- Platform yang diizinkan saat ini: TikTok, Instagram, YouTube, Facebook.
- Hanya konten publik yang dapat diakses tanpa melewati login, paywall, DRM, atau pembatasan akses.
- Dukungan extractor dapat berubah sewaktu-waktu. Perbarui yt-dlp jika platform mengubah sistemnya.
- Tambahkan autentikasi/API key sebelum membuka API untuk publik. Rate limit awal: 20 request per menit per IP.
