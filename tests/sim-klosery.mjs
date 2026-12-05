// Pedidos de Klosery (KL-AAAA-NNNN): el lector reenvía SOLO los chats con código, manda latido y estados.
// Correr desde cotizador/: node ../tests/sim-klosery.mjs   (con KLOSERY_URL y KLOSERY_TOKEN usa un Klosery real; si no, uno simulado)
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const dir = fs.mkdtempSync("/tmp/klosery-");
for (const f of fs.readdirSync("src")) fs.copyFileSync("src/" + f, dir + "/" + f);
const db = new DatabaseSync(":memory:");
const stmt = (sql, b = []) => ({ bind: (...x) => stmt(sql, x), run: async () => { db.prepare(sql).run(...b); return {}; }, first: async () => db.prepare(sql).get(...b) ?? null, all: async () => ({ results: db.prepare(sql).all(...b) }) });
const real = !!process.env.KLOSERY_TOKEN;
const env = { DB: { prepare: (s) => stmt(s), batch: async (a) => { for (const x of a) await x.run(); } }, LECTOR_TOKEN: "lt", KLOSERY_URL: process.env.KLOSERY_URL || "https://klosery.test", KLOSERY_TOKEN: process.env.KLOSERY_TOKEN || "kli_" + "0".repeat(48) };
const CODE = process.env.KL_CODE || "KL-2026-0153";
// Klosery simulado: guarda lo que llega
const llegó = [];
const fetchReal = globalThis.fetch;
if (!real) globalThis.fetch = async (u, o = {}) => { llegó.push({ u: String(u), b: JSON.parse(o.body || "{}"), auth: o.headers?.Authorization }); return new Response(JSON.stringify({ ok: true, recibidos: 1 }), { status: 200 }); };
else globalThis.fetch = async (u, o = {}) => { const r = await fetchReal(u, o); const t = await r.clone().text(); llegó.push({ u: String(u), b: JSON.parse(o.body || "{}"), status: r.status, resp: t }); return r; };
const L = await import(dir + "/lector.js");
const K = await import(dir + "/klosery.js");
await L.prepararLector(env);
const ahora = Date.now(), cli = "5493415550001", otro = "5493415559999";
const lote = (msgs, extra = {}) => ({ organization_address: "5493418051515", messages: msgs.map(([id, conv, de, texto, ts]) => ({ external_id: id, conversation_address: conv, sender_address: de, sender_name: de === "5493418051515" ? "Te Importamos" : "Juan", content: { type: "text", text: texto }, timestamp: new Date(ts).toISOString() })), ...extra });
const post = async (body) => (await L.rutaLector(env, new Request("https://x/lector/whatsapp-web-webhook", { method: "POST", headers: { Authorization: "Bearer lt" }, body: JSON.stringify(body) }), new URL("https://x/lector/whatsapp-web-webhook"), null)).json();

// 1) Llega un cliente de Klosery, le contestamos, y en paralelo otro chat cualquiera
await post(lote([
  ["a1", cli, cli, `Hola, vengo de Klosery. Pedido ${CODE}: Faja reductora – 500 u. – https://tienda.com`, ahora - 600e3],
  ["b1", otro, otro, "hola, cuánto sale el envío?", ahora - 590e3],
  ["a2", cli, "5493418051515", "¡Hola Juan! Te paso la cotización: USD 3,20 por unidad puesto en Rosario, total USD 1600.", ahora - 500e3],
]));
const msgs = llegó.filter((x) => x.u.endsWith("/api/importaciones/mensajes")).flatMap((x) => x.b.mensajes);
chk("manda los 2 mensajes del chat con código", msgs.length === 2);
chk("el otro chat (sin código) no sale", !msgs.some((m) => m.chat === otro));
chk("cliente e importadora bien marcados", msgs[0].autor === "cliente" && msgs[1].autor === "importadora" && msgs[0].codigo === CODE);
if (!real) chk("lleva el token", llegó[0].auth === "Bearer " + env.KLOSERY_TOKEN);

// 2) El cliente sigue la charla sin repetir el código: igual sale (mismo chat)
await post(lote([["a3", cli, cli, "Dale, me sirve. ¿Cómo pago?", ahora - 400e3]]));
const m3 = llegó.filter((x) => x.u.endsWith("/mensajes")).flatMap((x) => x.b.mensajes).find((m) => m.id === "a3");
chk("los mensajes siguientes del chat también salen", !!m3 && !m3.codigo && m3.chat === cli);

// 3) Latido: el lector recibe → conectado y vinculado
const lat = await K.latidoKlosery(env);
chk("latido conectado y vinculado", lat.conectado === true && lat.sesion === "vinculada" && lat.mensajes_hoy >= 4);
// 4) Se desvincula el WhatsApp → latido al instante con "desvinculada"
const antes = llegó.length;
await L.rutaLector(env, new Request("https://x/lector/whatsapp-web-management/sessions/events", { method: "POST", headers: { Authorization: "Bearer lt" }, body: JSON.stringify({ event: "logged_out" }) }), new URL("https://x/lector/whatsapp-web-management/sessions/events"), { waitUntil: (p) => p });
await new Promise((r) => setTimeout(r, 300));
const latD = llegó.slice(antes).find((x) => x.u.endsWith("/latido"));
chk("al desvincularse avisa al instante", latD && latD.b.sesion === "desvinculada");

// 5) El lector marca la venta (hito de la auditoría) → estado "cerró" con monto
db.prepare("INSERT INTO w_hito (id,conv,tipo,ts,dato) VALUES (?,?,?,?,?)").run("ci:x", cli, "cotizacion", ahora - 500e3, "Faja reductora");
db.prepare("INSERT INTO w_hito (id,conv,tipo,ts,dato) VALUES (?,?,?,?,?)").run("vi:x", cli, "venta", ahora - 300e3, "Faja reductora · USD 1.600");
const t2 = new Date(ahora); t2.setUTCMinutes(2);
await K.cronKlosery(env, +t2);
const est = llegó.filter((x) => x.u.endsWith("/estado")).map((x) => x.b);
chk("reporta cotizado", est.some((e) => e.estado === "cotizado" && e.codigo === CODE));
chk("reporta cerró con monto USD 1600", est.some((e) => e.estado === "cerro" && e.monto === 1600 && e.moneda === "USD"));
await K.cronKlosery(env, +t2);
chk("no repite los estados", llegó.filter((x) => x.u.endsWith("/estado")).length === est.length);

// 6) Sin token no hace nada
const env2 = { ...env, KLOSERY_TOKEN: "" }; const n0 = llegó.length;
await K.reenviarKlosery(env2, [{ id: "z", conv: cli, yo: 0, texto: CODE, ts: ahora }]); await K.cronKlosery(env2);
chk("sin KLOSERY_TOKEN no manda nada", llegó.length === n0);
if (real) for (const x of llegó) if (x.status !== 200) console.log("Klosery respondió", x.status, x.u, x.resp?.slice(0, 200));
console.log(`sim-klosery: ${ok} bien, ${mal} mal`); if (mal) process.exit(1);
