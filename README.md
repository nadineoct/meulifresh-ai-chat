# MeuliFresh — Asisten Belanja AI (Gemini)

Aplikasi belanja sayur/grosir dengan chatbot **Asisten Meuli** yang merekomendasikan produk dari katalog memakai **Gemini API**.
Rekomendasi muncul sebagai kartu produk (tombol `+` per item, total, "Tambahkan N produk", "Periksa keranjang").

## Cara menjalankan

Butuh **Node.js 20.12+**. Tidak perlu `npm install` (tanpa dependency).

```bash
cp .env.example .env        # Windows: copy .env.example .env
# isi GEMINI_API_KEY di .env (ambil di https://aistudio.google.com/apikey)
npm start
```

Buka http://localhost:3000.

Tanpa API key, aplikasi jalan di **mode demo** (jawaban berbasis kata kunci) supaya UI tetap bisa dites.
Label di pojok kanan atas chat menunjukkan mode: `Gemini` atau `Demo`.

## Cara kerja

- `server.js`: server HTTP + endpoint `POST /api/chat`. Mengirim riwayat chat ke Gemini dengan *structured output* (JSON schema) sehingga model hanya bisa memilih `id` produk dari katalog.
  Harga dan total dihitung di server, bukan oleh AI, jadi tidak ada harga karangan.
- `data/catalog.json`: katalog produk. Tambah/ubah produk di sini, maka prompt otomatis ikut berubah.
- `public/`: frontend (HTML/CSS/JS biasa): beranda, chat, keranjang (disimpan di `localStorage`).

## Contoh prompt

- Menu tumis untuk 2 orang
- Sarapan di bawah Rp50rb
- Bahan sop sayur hangat
- Mau masak capcay, budget 40 ribu
