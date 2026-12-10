// MeuliFresh — server chatbot belanja dengan Gemini API.
// Tanpa dependency: cukup Node.js 20.12+ lalu `node server.js`.

import http from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
if (existsSync(path.join(__dirname, ".env"))) process.loadEnvFile(path.join(__dirname, ".env"));

const PORT = Number(process.env.PORT) || 3000;
const API_KEY = process.env.GEMINI_API_KEY || "";
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const CATALOG = JSON.parse(await readFile(path.join(__dirname, "data", "catalog.json"), "utf8"));
const BY_ID = new Map(CATALOG.map((p) => [p.id, p]));

const SYSTEM_PROMPT = `Kamu adalah "Asisten Meuli", teman belanja di aplikasi grosir MeuliFresh.
Gaya bicara: bahasa Indonesia santai, ramah, singkat (1-3 kalimat).
Tugas: bantu pengguna memilih bahan belanja berdasarkan kebutuhan (menu, budget, jumlah orang, sarapan, dll).

ATURAN PENTING:
- Kamu HANYA boleh merekomendasikan produk dari katalog di bawah, pakai "id"-nya persis.
- Jangan menyebut harga yang berbeda dari katalog. Total dihitung oleh sistem, jadi tidak perlu kamu hitung.
- Kalau pengguna menyebut budget, pastikan total (harga x qty) tidak melebihi budget.
- Rekomendasikan 1-5 produk yang paling relevan, dengan qty yang masuk akal.
- Kalau permintaan tidak berhubungan dengan belanja/masak, jawab singkat dan arahkan kembali; items boleh kosong.
- "bundle_title" = judul pendek paket (mis. "Tumis praktis untuk dua orang"). Kosongkan jika items kosong.
- Kamu tidak memasukkan produk ke keranjang sendiri; pengguna yang memutuskan.

KATALOG (id | nama | satuan | harga Rupiah):
${CATALOG.map((p) => `${p.id} | ${p.name} | ${p.unit} | ${p.price}`).join("\n")}`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING", description: "Jawaban singkat untuk pengguna." },
    bundle_title: { type: "STRING" },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING", enum: CATALOG.map((p) => p.id) },
          qty: { type: "INTEGER" },
        },
        required: ["id", "qty"],
      },
    },
  },
  required: ["reply", "bundle_title", "items"],
};

async function askGemini(history) {
  const contents = history.slice(-12).map((m) => ({
    role: m.role === "model" ? "model" : "user",
    parts: [{ text: String(m.text || "").slice(0, 2000) }],
  }));

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: {
          temperature: 0.6,
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Gemini error ${res.status}`);
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "{}";
  return JSON.parse(text);
}

// Mode demo tanpa API key: pencocokan kata kunci sederhana, supaya UI tetap bisa dites.
function mockAnswer(history) {
  const q = String(history.at(-1)?.text || "").toLowerCase();
  const pick = (title, reply, items) => ({ reply, bundle_title: title, items });
  if (q.includes("sarapan"))
    return pick("Sarapan simpel, siap mulai hari", "Telur dan susu bisa jadi pilihan sarapan yang praktis.", [
      { id: "telur", qty: 1 }, { id: "susu", qty: 1 },
    ]);
  if (q.includes("tumis"))
    return pick("Tumis praktis untuk dua orang", "Pakcoi dan telur cocok untuk tumisan sederhana. Kamu bisa menyesuaikan jumlahnya sebelum checkout.", [
      { id: "pakcoy", qty: 1 }, { id: "telur", qty: 1 },
    ]);
  if (q.includes("sop") || q.includes("sup"))
    return pick("Sop sayur hangat", "Wortel, brokoli, dan tomat pas buat sop sayur yang segar.", [
      { id: "wortel", qty: 1 }, { id: "brokoli", qty: 1 }, { id: "tomat", qty: 1 },
    ]);
  return pick("", "(Mode demo — GEMINI_API_KEY belum diisi.) Coba tanya \"Menu tumis untuk 2 orang\" atau \"Sarapan di bawah Rp50rb\".", []);
}

function buildCard(raw) {
  const merged = new Map();
  for (const it of Array.isArray(raw?.items) ? raw.items : []) {
    const p = BY_ID.get(it?.id);
    if (!p) continue; // buang produk yang tidak ada di katalog
    const qty = Math.min(Math.max(parseInt(it.qty, 10) || 1, 1), 10);
    merged.set(p.id, (merged.get(p.id) || 0) + qty);
  }
  const items = [...merged].map(([id, qty]) => ({ ...BY_ID.get(id), qty }));
  return {
    reply: String(raw?.reply || "Maaf, aku belum menemukan rekomendasi yang pas."),
    bundle_title: items.length ? String(raw?.bundle_title || "Rekomendasi untukmu") : "",
    items,
    total: items.reduce((s, p) => s + p.price * p.qty, 0),
  };
}

const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml" };

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "Content-Type": type });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > 100_000) throw new Error("Body terlalu besar");
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && url.pathname === "/api/catalog") return send(res, 200, CATALOG);
    if (req.method === "GET" && url.pathname === "/api/status") return send(res, 200, { mode: API_KEY ? "gemini" : "demo", model: MODEL });

    if (req.method === "POST" && url.pathname === "/api/chat") {
      const { history } = await readBody(req);
      if (!Array.isArray(history) || !history.length) return send(res, 400, { error: "history kosong" });
      const raw = API_KEY ? await askGemini(history) : mockAnswer(history);
      return send(res, 200, buildCard(raw));
    }

    if (req.method === "GET") {
      const rel = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname).replace(/^\/+/, "");
      const file = path.join(__dirname, "public", rel);
      if (!file.startsWith(path.join(__dirname, "public"))) return send(res, 403, "Forbidden", "text/plain");
      if (!existsSync(file)) return send(res, 404, "Not found", "text/plain");
      return send(res, 200, await readFile(file), MIME[path.extname(file)] || "application/octet-stream");
    }
    send(res, 405, { error: "Method not allowed" });
  } catch (err) {
    console.error(err);
    send(res, 500, { error: err.message || "Server error" });
  }
});

server.listen(PORT, () => {
  console.log(`MeuliFresh jalan di http://localhost:${PORT}`);
  console.log(API_KEY ? `Mode: Gemini (${MODEL})` : "Mode: DEMO — isi GEMINI_API_KEY di file .env untuk pakai Gemini");
});
