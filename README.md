# MeuliFresh 

Aplikasi belanja sayur/grosir dengan chatbot **Asisten Meuli** yang merekomendasikan produk dari katalog memakai **Gemini API** sebagai salah satu layanan unggulan.
Rekomendasi tampil sebagai kartu produk: tombol `+` per item, total harga, "Tambahkan N produk", dan "Periksa keranjang".

## Fitur

- **Beranda**: pencarian produk, daftar produk dengan tombol +/−, bar keranjang.
- **Chat Asisten Meuli**: tanya menu, jumlah orang, atau budget, lalu AI memilihkan bahan dari katalog.
- **Keranjang**: ubah jumlah produk; isi keranjang tersimpan di browser (`localStorage`).
- **Cek budget**: kalau total rekomendasi melebihi budget yang disebut, server otomatis meminta AI memperbaikinya.
- **Retry otomatis**: kalau model Gemini sedang sibuk, server mencoba ulang lalu pindah ke model cadangan.
- **Mode demo**: tanpa API key aplikasi tetap jalan (jawaban berbasis kata kunci) untuk mencoba tampilan.

## Persyaratan

- [Node.js](https://nodejs.org) **versi 20.12 atau lebih baru** (cek dengan `node -v`)
- API key Gemini (gratis) dari https://aistudio.google.com/apikey

Tidak perlu `npm install`, karena project ini tanpa dependency.

## Cara menjalankan

1. **Clone / download repo ini**, lalu masuk ke foldernya:
   ```bash
   git clone <url-repo-ini>
   cd <nama-folder>
   ```

2. **Buat file `.env`** dengan menyalin dari contoh (jangan rename, cukup copy):
   ```bash
   # Windows (PowerShell / CMD)
   copy .env.example .env

   # macOS / Linux
   cp .env.example .env
   ```

3. **Isi API key** di file `.env`:
   ```env
   GEMINI_API_KEY=isi_api_key_kamu_di_sini
   GEMINI_MODEL=gemini-3.5-flash-lite
   PORT=3000
   ```

4. **Jalankan server**:
   ```bash
   npm start
   ```
   Kalau berhasil, terminal menampilkan:
   ```
   MeuliFresh jalan di http://localhost:3000
   Mode: Gemini (gemini-3.5-flash-lite)
   ```

5. **Buka** http://localhost:3000 di browser, lalu klik kartu **"Bingung mau masak apa?"** untuk membuka chat.

Untuk development (server restart otomatis saat file diubah): `npm run dev`.

## Contoh pertanyaan

- Menu tumis untuk 2 orang
- Sarapan di bawah Rp50rb
- Bahan sop sayur hangat
- Mau masak capcay, budget 40 ribu

## Struktur project

```
├── server.js            # server HTTP + endpoint API + integrasi Gemini
├── data/catalog.json    # katalog produk (nama, satuan, harga, emoji)
├── public/
│   ├── index.html       # tampilan: beranda, chat, keranjang
│   ├── style.css
│   └── app.js           # logika frontend (chat, keranjang)
├── .env.example         # contoh konfigurasi
└── package.json
```

## Cara kerja singkat

1. Frontend mengirim riwayat chat ke `POST /api/chat`.
2. Server mengirimnya ke Gemini dengan *structured output* (JSON schema), sehingga AI **hanya bisa memilih `id` produk yang ada di katalog**.
3. Harga dan total **dihitung oleh server** dari `catalog.json`, bukan oleh AI, sehingga tidak ada harga karangan.
4. Untuk menambah/mengubah produk, edit `data/catalog.json`; prompt AI otomatis ikut menyesuaikan.

| Endpoint            | Keterangan                                  |
|---------------------|---------------------------------------------|
| `GET /api/catalog`  | Daftar produk                               |
| `GET /api/status`   | Mode (`gemini` / `demo`) dan model aktif    |
| `POST /api/chat`    | Body: `{ "history": [{ "role": "user", "text": "..." }] }` |

## Troubleshooting

| Masalah | Solusi |
|---|---|
| Label chat menampilkan **Demo** | `GEMINI_API_KEY` di `.env` belum diisi atau file `.env` tidak ada. Restart server setelah mengubah `.env`. |
| `API key not valid` | Periksa kembali API key (tanpa spasi atau tanda kutip). |
| `model ... is no longer available` | Ganti `GEMINI_MODEL` di `.env` ke model yang tersedia, misalnya `gemini-3.5-flash-lite` atau `gemini-flash-latest`. |
| `Asisten sedang sibuk` / respons lama | Server Gemini sedang ramai; server sudah mencoba ulang otomatis. Tunggu sebentar lalu kirim lagi. |
| `process.loadEnvFile is not a function` | Versi Node.js terlalu lama; update ke 20.12+. |
| Port 3000 sudah dipakai | Ubah `PORT` di `.env`, misalnya `PORT=3001`. |

> ⚠️ Jangan pernah commit file `.env` (sudah masuk `.gitignore`), karena berisi API key kamu.
