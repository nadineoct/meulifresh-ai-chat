// MeuliFresh — frontend (vanilla JS)
const $ = (s) => document.querySelector(s);
const rupiah = (n) => "Rp" + n.toLocaleString("id-ID");
const now = () => new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null) node.append(c);
  return node;
}

let catalog = [];
const cart = new Map(JSON.parse(localStorage.getItem("meuli-cart") || "[]"));
const chatHistory = []; // { role: "user" | "model", text }

// ---------- Navigation ----------
const stack = ["home"];
function show(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("hidden", s.id !== id));
  if (stack.at(-1) !== id) stack.push(id);
  if (id === "cart") renderCart();
  if (id === "chat") setTimeout(() => $("#chatInput").focus(), 50);
}
function back() {
  stack.pop();
  const prev = stack.at(-1) || "home";
  stack.pop();
  show(prev);
}
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-open-chat]")) show("chat");
  else if (e.target.closest("[data-open-cart]")) show("cart");
  else if (e.target.closest("[data-back]")) back();
  else if (e.target.closest("[data-go]")) $("#" + e.target.closest("[data-go]").dataset.go).scrollIntoView({ behavior: "smooth" });
});

// ---------- Toast ----------
let toastTimer;
function toast(text) {
  $("#toastText").textContent = text;
  $("#toast").classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.add("hidden"), 2200);
}
$("#toast button").onclick = () => $("#toast").classList.add("hidden");

// ---------- Cart ----------
function setQty(id, qty) {
  if (qty <= 0) cart.delete(id);
  else cart.set(id, Math.min(qty, 99));
  localStorage.setItem("meuli-cart", JSON.stringify([...cart]));
  renderAll();
}
const addToCart = (id, qty = 1) => setQty(id, (cart.get(id) || 0) + qty);
const productById = (id) => catalog.find((p) => p.id === id);

function cartSummary() {
  let count = 0, total = 0;
  for (const [id, qty] of cart) {
    const p = productById(id);
    if (!p) continue;
    count += qty;
    total += p.price * qty;
  }
  return { count, total };
}

function stepper(id) {
  const qty = cart.get(id) || 0;
  return el("div", { class: "stepper" },
    el("button", { text: "−", "aria-label": "Kurangi", onclick: () => setQty(id, qty - 1) }),
    el("span", { text: String(qty) }),
    el("button", { text: "+", "aria-label": "Tambah", onclick: () => setQty(id, qty + 1) }),
  );
}

function renderGrid() {
  const q = $("#search").value.trim().toLowerCase();
  const items = catalog.filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.includes(q));
  $("#productGrid").replaceChildren(
    ...items.map((p) =>
      el("article", { class: "product" },
        el("div", { class: "product-img" }, el("span", { class: "tag", text: "✓ " + p.tag }), p.emoji),
        el("h3", { text: p.name }),
        el("p", { class: "unit", text: p.unit }),
        el("p", { class: "price", text: rupiah(p.price) }),
        cart.has(p.id)
          ? stepper(p.id)
          : el("button", { class: "add-btn", text: "+ Tambah", onclick: () => { addToCart(p.id); toast(p.name + " ditambahkan."); } }),
      )
    ),
    ...(items.length ? [] : [el("p", { class: "muted small", text: "Produk tidak ditemukan. Coba tanya Asisten Meuli ✦" })])
  );
}

function renderCartBadges() {
  const { count, total } = cartSummary();
  $("#cartBar").classList.toggle("hidden", count === 0);
  $("#cartBarCount").textContent = count;
  $("#cartBarLabel").textContent = `${count} produk di keranjang`;
  $("#cartBarTotal").textContent = rupiah(total);
  $("#tabCount").textContent = count;
  $("#tabCount").classList.toggle("hidden", count === 0);
}

function renderCart() {
  const { count, total } = cartSummary();
  $("#cartSub").textContent = `${count} produk`;
  $("#cartTotal").textContent = rupiah(total);
  $("#checkout").disabled = count === 0;
  if (!count) {
    $("#cartList").replaceChildren(el("div", { class: "empty" }, "Keranjang masih kosong.", el("br"), "Coba minta ide ke Asisten Meuli ✦"));
    return;
  }
  $("#cartList").replaceChildren(
    ...[...cart].map(([id]) => {
      const p = productById(id);
      if (!p) return null;
      return el("div", { class: "cart-item" },
        el("div", { class: "reco-thumb", text: p.emoji }),
        el("div", {}, el("b", { text: p.name }), el("small", { text: `${p.unit} · ${rupiah(p.price)}` })),
        stepper(id),
      );
    })
  );
}

function renderAll() {
  renderGrid();
  renderCartBadges();
  if (!$("#cart").classList.contains("hidden")) renderCart();
  document.querySelectorAll(".reco-add").forEach((b) => {
    const added = cart.has(b.dataset.id);
    b.classList.toggle("done", added);
    b.textContent = added ? "✓" : "+";
  });
}

$("#search").addEventListener("input", renderGrid);
$("#checkout").onclick = () => toast("Ini demo — checkout belum tersedia 🙂");

// ---------- Chat ----------
const messages = $("#messages");
const scrollDown = () => messages.scrollTo({ top: messages.scrollHeight, behavior: "smooth" });

function addUserMsg(text) {
  messages.append(
    el("div", { class: "msg user" },
      el("div", { class: "bubble" },
        el("div", { class: "who", text: "Kamu" }),
        el("div", { text }),
        el("div", { class: "time", text: now() + " ✓" }),
      ),
    ),
  );
  scrollDown();
}

function botShell(...content) {
  const node = el("div", { class: "msg bot" },
    el("span", { class: "ai-badge", text: "✦" }),
    el("div", { class: "bubble" }, el("div", { class: "who", text: "Asisten Meuli" }), ...content),
  );
  messages.append(node);
  scrollDown();
  return node;
}

function recoCard(data) {
  if (!data.items?.length) return null;
  const cta = el("button", { class: "reco-cta", text: `Tambahkan ${data.items.length} produk` });
  cta.onclick = () => {
    data.items.forEach((it) => addToCart(it.id, it.qty));
    cta.textContent = "✓ Sudah ditambahkan";
    cta.disabled = true;
    toast(`${data.items.length} produk ditambahkan ke keranjang.`);
  };
  return el("div", { class: "reco" },
    el("h4", { text: data.bundle_title }),
    data.items.map((it) => {
      const btn = el("button", { class: "reco-add", "data-id": it.id, text: "+", "aria-label": "Tambah " + it.name });
      btn.onclick = () => {
        if (cart.has(it.id)) return toast(it.name + " sudah ada di keranjang.");
        addToCart(it.id, it.qty);
        toast(it.name + " ditambahkan.");
      };
      return el("div", { class: "reco-item" },
        el("div", { class: "reco-thumb", text: it.emoji }),
        el("div", {},
          el("b", { text: it.name + (it.qty > 1 ? ` ×${it.qty}` : "") }),
          el("small", { text: `${it.unit} · ${rupiah(it.price)}` }),
        ),
        btn,
      );
    }),
    el("div", { class: "reco-total" }, el("span", { text: "Total produk" }), el("b", { text: rupiah(data.total) })),
    el("p", { class: "note", text: "Belum termasuk ongkir dan biaya layanan." }),
    cta,
    el("button", { class: "reco-link", text: "Periksa keranjang", "data-open-cart": "" }),
  );
}

async function send(text) {
  text = text.trim();
  if (!text) return;
  $("#chatInput").value = "";
  $("#chatForm .send").disabled = true;
  addUserMsg(text);
  chatHistory.push({ role: "user", text });

  const typing = botShell(el("div", { class: "typing" }, el("i"), el("i"), el("i")));
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ history: chatHistory }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Gagal menghubungi server");
    typing.remove();
    botShell(el("p", { text: data.reply }), recoCard(data), el("div", { class: "time", text: now() }));
    const itemNames = data.items.map((i) => `${i.name} x${i.qty}`).join(", ");
    chatHistory.push({ role: "model", text: data.reply + (itemNames ? `\n[Rekomendasi: ${itemNames}]` : "") });
    renderAll();
  } catch (err) {
    typing.remove();
    chatHistory.pop(); // jangan simpan pesan yang gagal di riwayat
    botShell(el("p", { text: "⚠️ " + err.message }), el("div", { class: "time", text: now() }));
  } finally {
    $("#chatForm .send").disabled = false;
  }
}

$("#chatForm").addEventListener("submit", (e) => { e.preventDefault(); send($("#chatInput").value); });
$("#chips").addEventListener("click", (e) => { if (e.target.tagName === "BUTTON") send(e.target.textContent); });

// ---------- Init ----------
(async () => {
  catalog = await fetch("/api/catalog").then((r) => r.json());
  for (const id of [...cart.keys()]) if (!productById(id)) cart.delete(id);
  renderAll();

  const status = await fetch("/api/status").then((r) => r.json()).catch(() => ({ mode: "demo" }));
  const pill = $("#modePill");
  pill.textContent = status.mode === "gemini" ? "Gemini" : "Demo";
  pill.classList.toggle("demo", status.mode !== "gemini");
  pill.title = status.mode === "gemini" ? status.model : "GEMINI_API_KEY belum diisi";

  botShell(
    el("p", { text: "Hai! Aku Meuli ✦ Ceritain aja mau masak apa, buat berapa orang, atau budget-nya berapa — nanti aku pilihkan bahannya dari katalog." }),
    el("div", { class: "time", text: "Sekarang" }),
  );
})();
