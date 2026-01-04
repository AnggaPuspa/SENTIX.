# SENTIX Local Scraper

Server lokal untuk scraping komentar TikTok. Jalankan di PC sebelum menggunakan fitur "TikTok URL" di website.

## ⚠️ PENTING: Isi ms_token!

1. **Buka TikTok di browser** (harus login)
2. **Buka DevTools** (F12) → Application → Cookies
3. **Cari cookie** bernama `msToken`
4. **Copy value** ke `config.json`

```json
{
    "ms_token": "PASTE_TOKEN_DISINI",
    "max_comments": 500,
    "headless": false,
    "browser": "chromium"
}
```

**Catatan:** `ms_token` expired setiap beberapa jam, perlu di-refresh jika error.

## Installation

```bash
# Install dependencies
pip install flask flask-cors TikTokApi playwright

# Install browser (sekali saja)
playwright install chromium
```

## Usage

```bash
# Jalankan server
python server.py
```

Server akan berjalan di `http://localhost:5000`

## Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Cek status server & config |
| `/scrape` | POST | Scrape comments dari video URL |
| `/scrape-and-analyze` | POST | Scrape + siap untuk analisis |
| `/reload-config` | POST | Reload config.json |

## Config Options

| Key | Default | Description |
|-----|---------|-------------|
| `ms_token` | `""` | **WAJIB** - Token dari cookies TikTok |
| `max_comments` | `500` | Max komentar per scrape |
| `headless` | `false` | Browser visible/hidden |
| `browser` | `"chromium"` | Browser to use |

## Troubleshooting

### "ms_token not set!"
→ Set `ms_token` di `config.json`

### "Empty Response" / Kena Block
→ Token expired, refresh dari browser cookies

### "Session Error"
→ Tunggu beberapa menit, coba lagi
