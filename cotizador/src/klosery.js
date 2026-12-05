// ============================================================================
// KLOSERY — pedidos que llegan con código KL-AAAA-NNNN (clientes que manda Klosery)
// ----------------------------------------------------------------------------
// Solo reporta a Klosery lo que el lector del 805 ya guarda. NUNCA manda WhatsApp.
//   - mensajes: los de los chats que alguna vez tuvieron un código KL- (cliente y nosotros)
//   - estado:   cotizado / cerró, cuando el lector lo detecta (hitos de w_hito)
//   - latido:   cada 5 minutos, con si el lector está recibiendo y si el WhatsApp sigue vinculado
// Los chats sin código KL- NO salen de acá.
// Variables en Cloudflare: KLOSERY_TOKEN (kli_… que se genera en klosery.com/importadora › Integración).
// Opcional: KLOSERY_URL (por defecto https://www.klosery.com). Sin token, este módulo no hace nada.
// Documentación de la API: https://www.klosery.com/importadora (Integración › Documentación)
// ============================================================================

const RE_KL = /\bKL-(?:TEST-[A-Z0-9]{4}|\d{4}-\d{4,6})\b/i;
const AR = 3 * 3600e3;
const base = (env) => String(env.KLOSERY_URL || "https://www.klosery.com").replace(/\/$/, "");

let tablas = false;
async function preparar(env) {
  if (tablas) return;
  await env.DB.batch([
    "CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER)",
    "CREATE TABLE IF NOT EXISTS kl_chat (conv TEXT PRIMARY KEY, codigo TEXT, ts INTEGER)",
    "CREATE TABLE IF NOT EXISTS kl_cola (id INTEGER PRIMARY KEY AUTOINCREMENT, ruta TEXT, cuerpo TEXT, ts INTEGER, intentos INTEGER DEFAULT 0)",
    "CREATE TABLE IF NOT EXISTS kl_estado (codigo TEXT, estado TEXT, ts INTEGER, PRIMARY KEY (codigo, estado))",
  ].map((s) => env.DB.prepare(s)));
  tablas = true;
}
const kvGet = async (env, k) => (await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(k).first())?.v ?? null;
const kvPut = (env, k, v) => env.DB.prepare("INSERT INTO kv (k,v,exp) VALUES (?,?,NULL) ON CONFLICT(k) DO UPDATE SET v=excluded.v, exp=NULL").bind(k, String(v)).run();

// POST a Klosery. Devuelve { ok, status, data }. Errores de red o 5xx/429 quedan en cola para reintentar.
async function enviar(env, ruta, cuerpo, { encolar = true } = {}) {
  let r = null, data = null;
  try {
    r = await fetch(base(env) + ruta, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.KLOSERY_TOKEN }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(15000) });
    data = await r.json().catch(() => null);
  } catch (e) { console.log("klosery", ruta, e?.message || e); }
  const status = r ? r.status : 0;
  if (status >= 200 && status < 300) return { ok: true, status, data };
  if (encolar && (status === 0 || status === 429 || status >= 500)) await env.DB.prepare("INSERT INTO kl_cola (ruta, cuerpo, ts) VALUES (?,?,?)").bind(ruta, JSON.stringify(cuerpo), Date.now()).run();
  if (status === 401 || status === 403) await kvPut(env, "klosery_error", JSON.stringify({ status, error: data?.error || "", cuando: Date.now() }));
  return { ok: false, status, data };
}

// Lo llama guardarLote con los mensajes de chats individuales que acaba de guardar:
// [{ id, conv, yo, nombre, texto, ts }]
export async function reenviarKlosery(env, items = []) {
  if (!env.KLOSERY_TOKEN || !env.DB || !items.length) return { enviados: 0 };
  await preparar(env);
  const orden = [...items].sort((a, b) => a.ts - b.ts);
  const convs = [...new Set(orden.map((m) => m.conv))];
  const mapa = new Map();
  for (const c of convs) { const r = await env.DB.prepare("SELECT codigo FROM kl_chat WHERE conv=?").bind(c).first(); if (r) mapa.set(c, r.codigo); }
  const mensajes = [];
  for (const m of orden) {
    const k = String(m.texto || "").match(RE_KL);
    if (k) { const codigo = k[0].toUpperCase(); mapa.set(m.conv, codigo); await env.DB.prepare("INSERT INTO kl_chat (conv, codigo, ts) VALUES (?,?,?) ON CONFLICT(conv) DO UPDATE SET codigo=excluded.codigo, ts=excluded.ts").bind(m.conv, codigo, m.ts).run(); }
    const codigo = mapa.get(m.conv);
    if (!codigo) continue;   // chat que nunca tuvo un código KL-: no sale
    mensajes.push({ codigo: k ? codigo : undefined, chat: String(m.conv), id: String(m.id), autor: m.yo ? "importadora" : "cliente", nombre: m.nombre || undefined, texto: String(m.texto || "").slice(0, 4000), hora: new Date(m.ts).toISOString() });
  }
  for (let i = 0; i < mensajes.length; i += 500) await enviar(env, "/api/importaciones/mensajes", { mensajes: mensajes.slice(i, i + 500) });
  return { enviados: mensajes.length };
}

// Estado del lector para el latido
async function estadoLector(env, ahora = Date.now()) {
  let ev = {}; try { ev = JSON.parse((await kvGet(env, "lector_estado")) || "{}") || {}; } catch {}
  const ultimo = +(await kvGet(env, "lector_ultimo")) || 0;
  const r = await env.DB.prepare("SELECT MAX(ts) t FROM w_msg").first().catch(() => null);
  const h = (new Date(ahora).getUTCHours() + 21) % 24;
  // Mismo criterio que lectorAtrasado: de día siempre entra algo cada pocas horas; de noche puede no entrar nada
  const recibe = !!(r?.t && ahora - r.t <= (h >= 11 ? 3 : 12) * 3600e3) || (ultimo && ahora - ultimo <= 15 * 60e3);
  const inicio = Date.parse(new Date(ahora - AR).toISOString().slice(0, 10) + "T00:00:00Z") + AR;
  const hoy = (await env.DB.prepare("SELECT COUNT(*) n FROM w_msg WHERE ts>=?").bind(inicio).first().catch(() => null))?.n || 0;
  return { conectado: !!recibe, sesion: ev.evento === "logged_out" ? "desvinculada" : "vinculada", ultimo_mensaje: r?.t ? new Date(r.t).toISOString() : null, mensajes_hoy: hoy, version: "teimportamos-805" };
}
export async function latidoKlosery(env) {
  if (!env.KLOSERY_TOKEN || !env.DB) return null;
  await preparar(env);
  const est = await estadoLector(env);
  const r = await enviar(env, "/api/importaciones/latido", est, { encolar: false });
  if (r.ok) await kvPut(env, "klosery_latido", Date.now());
  return { ...est, ok: r.ok, status: r.status };
}

// Cotizado / cerró: lo que el lector ya marcó en w_hito para los chats con código KL-
function montoDe(dato) {
  const t = String(dato || "").split(" · ").slice(1).join(" · ");
  const n = t.match(/\d[\d.,]*/); if (!n) return null;
  let s = n[0]; if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); else s = s.replace(/[.,](?=\d{3}\b)/g, "").replace(",", ".");
  let monto = parseFloat(s); if (!Number.isFinite(monto)) return null;
  if (/\d\s*(mil|k)\b/i.test(t)) monto *= 1000;
  const moneda = /usd|u\$s|us\$|d[oó]lar/i.test(t) ? "USD" : /\$|pesos|ars/i.test(t) ? "ARS" : "USD";
  return { monto, moneda };
}
async function estadosKlosery(env) {
  const l = (await env.DB.prepare(`SELECT k.codigo, h.tipo, h.ts, h.dato FROM kl_chat k JOIN w_hito h ON h.conv=k.conv
    WHERE h.tipo IN ('cotizacion','venta') AND h.ts>=k.ts AND COALESCE(h.oculto,0)=0 AND k.codigo NOT LIKE 'KL-TEST-%'
    AND NOT EXISTS (SELECT 1 FROM kl_estado e WHERE e.codigo=k.codigo AND e.estado=(CASE h.tipo WHEN 'venta' THEN 'cerro' ELSE 'cotizado' END))
    ORDER BY h.ts LIMIT 20`).all().catch(() => ({ results: [] }))).results || [];
  for (const x of l) {
    const estado = x.tipo === "venta" ? "cerro" : "cotizado";
    const cuerpo = { codigo: x.codigo, estado };
    if (estado === "cerro") { const m = montoDe(x.dato); cuerpo.monto = m ? m.monto : 0; cuerpo.moneda = m ? m.moneda : "USD"; cuerpo.fecha = new Date(x.ts - AR).toISOString().slice(0, 10); }
    const r = await enviar(env, "/api/importaciones/estado", cuerpo);
    // 404: el código no es de esta importadora; igual se marca para no insistir
    if (r.ok || r.status === 404 || r.status === 0 || r.status >= 500) await env.DB.prepare("INSERT OR IGNORE INTO kl_estado (codigo, estado, ts) VALUES (?,?,?)").bind(x.codigo, estado, Date.now()).run();
  }
}

async function vaciarCola(env) {
  const l = (await env.DB.prepare("SELECT id, ruta, cuerpo, intentos FROM kl_cola ORDER BY id LIMIT 20").all()).results || [];
  for (const x of l) {
    const r = await enviar(env, x.ruta, JSON.parse(x.cuerpo), { encolar: false });
    if (r.ok || (r.status >= 400 && r.status < 500 && r.status !== 429) || x.intentos >= 50) await env.DB.prepare("DELETE FROM kl_cola WHERE id=?").bind(x.id).run();
    else { await env.DB.prepare("UPDATE kl_cola SET intentos=intentos+1 WHERE id=?").bind(x.id).run(); break; }   // Klosery no responde: se reintenta en la próxima vuelta
  }
}

// Lo llama cronLector cada minuto
export async function cronKlosery(env, ahora = Date.now()) {
  if (!env.KLOSERY_TOKEN || !env.DB) return;
  await preparar(env);
  const m = new Date(ahora).getUTCMinutes();
  const ult = +(await kvGet(env, "klosery_latido")) || 0;
  if (m % 5 === 0 || ahora - ult > 5 * 60e3) await latidoKlosery(env);
  await vaciarCola(env);
  if (m % 5 === 2) await estadosKlosery(env);
}
