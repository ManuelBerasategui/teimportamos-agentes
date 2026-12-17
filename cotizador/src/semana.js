// ============================================================================
// INFORME DEL DOMINGO (pestaña Semana del panel)
// El código mide la semana cerrada (domingo a sábado) y la compara con la anterior. El análisis, las metas, los cupos y los
// productos para los grupos los escribe la IA (informe-auto.js), que además lo manda por Telegram los domingos desde las 7.
// Una persona puede corregirlo en el panel. Lo aprobado pasa a la memoria de los agentes (ag_mem). No manda nada a clientes.
// Apagar el armado automático: SEMANA=0.
// ============================================================================
import { turnos, minutosEnHorario, semanaDe, MEDIDA } from "./medidores.js";
import { resumenPlanilla } from "./plan.js";
import { webSemana } from "./posthog.js";

const AR = 3 * 3600e3, DIA = 86400e3, HORA = 3600e3;
const todas = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];
const kvGet = async (env, k) => (await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(k).first().catch(() => null))?.v ?? null;
const corto = (t, n) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const r1 = (x) => Math.round(x * 10) / 10;
const prom = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const mediana = (l) => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
const diaMes = (ts) => { const d = new Date(ts - AR).toISOString(); return d.slice(8, 10) + "/" + d.slice(5, 7); };

export const inicioSemana = (semana) => Date.parse(semana + "T00:00:00Z") + AR;
export const sumarDias = (semana, n) => new Date(Date.parse(semana + "T12:00:00Z") + n * DIA).toISOString().slice(0, 10);
// La última semana cerrada: la que terminó el sábado pasado
export const semanaCerrada = (ahora = Date.now()) => sumarDias(semanaDe(ahora), -7);

// mejor: "sube" o "baja". total: se acumula, así que tiene meta por día y por mes
export const INDICADORES = {
  resp_min: { grupo: "WhatsApp", que: "Tiempo de respuesta (mediana, de 9 a 23 h)", unidad: "min", mejor: "baja" },
  sin_resp: { grupo: "WhatsApp", que: "Consultas que quedaron sin contestar", mejor: "baja", total: true },
  seguimientos: { grupo: "WhatsApp", que: "Seguimientos hechos", mejor: "sube", total: true },
  chats_nuevos: { grupo: "Ventas", que: "Chats nuevos", mejor: "sube", total: true },
  cotizados: { grupo: "Ventas", que: "Chats cotizados", mejor: "sube", total: true },
  ventas: { grupo: "Ventas", que: "Ventas cargadas con el botón Vendido", mejor: "sube", total: true },
  pedidos: { grupo: "Ventas", que: "Pedidos en la planilla", mejor: "sube", total: true },
  historias: { grupo: "Contenido", que: "Historias publicadas", mejor: "sube", total: true },
  reels: { grupo: "Contenido", que: "Reels en Instagram", mejor: "sube", total: true },
  tiktoks: { grupo: "Contenido", que: "Videos en TikTok", mejor: "sube", total: true },
  anuncios: { grupo: "Contenido", que: "Anuncios ganadores encontrados", mejor: "sube", total: true },
  alcance_ig: { grupo: "Rendimiento", que: "Alcance promedio por reel", mejor: "sube" },
  visto_ig: { grupo: "Rendimiento", que: "Segundos vistos por reel (promedio)", unidad: "s", mejor: "sube" },
  vistas_tt: { grupo: "Rendimiento", que: "Vistas promedio por video de TikTok", mejor: "sube" },
  retencion_tt: { grupo: "Rendimiento", que: "Videos de TikTok vistos hasta el final", unidad: "%", mejor: "sube" },
  visitantes_web: { grupo: "Web", que: "Personas que entraron a la web", mejor: "sube", total: true },
  clics_wa: { grupo: "Web", que: "Clics a WhatsApp desde la web", mejor: "sube", total: true },
  carrito_web: { grupo: "Web", que: "Personas que agregaron al carrito", mejor: "sube", total: true },
  compras_web: { grupo: "Web", que: "Personas que compraron en la web", mejor: "sube", total: true },
};
const DE_WHATSAPP = ["resp_min", "sin_resp", "seguimientos", "chats_nuevos", "cotizados"];

// ---------- Medir una semana. null = no hay dato (nunca se confunde con cero) ----------
export async function medirSemana(env, semana, ahora = Date.now()) {
  const desde = inicioSemana(semana), hasta = desde + 7 * DIA, avisos = [];
  const leer = (sql, ...b) => todas(env, sql, ...b).catch(() => null);
  const uno = async (sql, ...b) => (await leer(sql, ...b))?.[0]?.n ?? null;
  const tope = Math.min(ahora, hasta + MEDIDA.maxHoras * HORA);   // lo del sábado a la noche se contesta el domingo o el lunes
  // INDEXED BY: sin eso, por el ORDER BY conv, D1 recorre la tabla entera
  const privados = (indice) => leer("SELECT m.id, m.conv, m.yo, m.texto, m.ts FROM w_msg m " + indice + " LEFT JOIN w_conv c ON c.conv=m.conv WHERE m.ts>=? AND m.ts<? AND m.grupo=0 AND m.hist=0 AND COALESCE(c.prov,0)=0 ORDER BY m.conv, m.ts LIMIT 40000", desde, tope);
  const [msgs, seg, chats, cot, ventas, hist, histDesde, ig, tt, ttUlt, caidasTxt, pl] = await Promise.all([
    privados("INDEXED BY w_msg_priv").then((r) => r ?? privados("")),
    leer("SELECT COUNT(*) dias, SUM(valor) n FROM obj_dia WHERE clave='seg:total' AND dia>=? AND dia<?", semana, sumarDias(semana, 7)),
    uno("SELECT COUNT(*) n FROM w_conv WHERE grupo=0 AND COALESCE(prov,0)=0 AND primer_ts>=? AND primer_ts<?", desde, hasta),
    uno("SELECT COUNT(DISTINCT conv) n FROM w_hito WHERE tipo='cotizacion' AND ts>=? AND ts<?", desde, hasta),
    uno("SELECT COUNT(*) n FROM ventas WHERE ts>=? AND ts<?", desde, hasta),
    uno("SELECT COUNT(*) n FROM ig_stories_pub WHERE ts>=? AND ts<?", desde, hasta),
    uno("SELECT MIN(ts) n FROM ig_stories_pub"),
    leer("SELECT ts, link, texto, gancho, formato, alcance, guardados, compartidos, tiempo_ms FROM ig_posts WHERE tipo='REELS' AND ts>=? AND ts<?", hasta - 60 * DIA, hasta),
    leer("SELECT * FROM tt_posts WHERE ts>=? AND ts<?", hasta - 60 * DIA, hasta),
    kvGet(env, "tt_ultimo"), kvGet(env, "lector_caidas"),
    resumenPlanilla(env, 60).catch(() => null),
  ]);
  const v = {};

  // WhatsApp: solo las consultas que entraron en la semana
  let ver = new Map();
  ver = new Map(((await leer("SELECT id, mide FROM w_crit WHERE ts>=? AND ts<?", desde, hasta)) || []).map((x) => [x.id, !!x.mide]));
  const t = msgs?.length ? turnos(msgs, ver, ahora).turnos.filter((x) => x.ts >= desde && x.ts < hasta) : null;
  const contestados = (t || []).filter((x) => x.resp_ts != null && x.min != null).map((x) => minutosEnHorario(x.ts, x.resp_ts));
  v.resp_min = contestados.length ? Math.round(mediana(contestados)) : null;
  v.sin_resp = t ? t.filter((x) => x.resp_ts == null || x.vencido).length : null;
  v.seguimientos = seg?.[0]?.dias ? seg[0].n || 0 : null;
  v.chats_nuevos = t ? chats : null;
  v.cotizados = t ? cot : null;
  v.ventas = ventas;
  v.pedidos = pl?.actualizado ? pl.pedidos.filter((p) => p.ts >= desde && p.ts < hasta).length : null;

  // Contenido
  // Sin dato si todavía no existía el seguimiento de anuncios esa semana
  const anu = (await leer("SELECT (SELECT COUNT(*) FROM anu_gan WHERE ts>=? AND ts<?) n, (SELECT MIN(dia) FROM anu_turno) desde", desde, hasta))?.[0];
  v.anuncios = anu?.desde && anu.desde <= sumarDias(semana, 6) ? anu.n : null;
  const enSem = (l) => (l || []).filter((p) => p.ts >= desde);
  v.historias = histDesde && histDesde < desde + DIA ? hist : null;
  const reels = enSem(ig), con = (l, k) => l.filter((p) => p[k] != null && p[k] > 0).map((p) => p[k]);
  v.reels = ig?.length ? reels.length : null;
  const red = (x, f = Math.round) => (x == null ? null : f(x));
  v.alcance_ig = red(prom(con(reels, "alcance")));
  v.visto_ig = red(prom(con(reels, "tiempo_ms").map((x) => x / 1000)), r1);
  // TikTok: si la última lectura es vieja o vino vacía no se inventa un cero
  let ult = null; try { ult = JSON.parse(ttUlt || "null"); } catch {}
  const ttOk = !!(ult?.videos && ult.ts > hasta - 3 * DIA && tt), tts = enSem(tt);
  v.tiktoks = ttOk ? tts.length : null;
  v.vistas_tt = ttOk ? red(prom(con(tts, "vistas"))) : null;
  const fin = ttOk ? con(tts, "completado") : [];
  v.retencion_tt = fin.length ? r1(prom(fin) * 100) : null;
  if (!ttOk) avisos.push(`TikTok sin datos: ${ult?.ts ? "la última lectura fue el " + diaMes(ult.ts) + (ult.videos ? "" : " y no trajo videos") : "todavía no se leyó nunca"}.`);
  else if (ult.ts < hasta) avisos.push(`TikTok se leyó el ${diaMes(ult.ts)}, antes de que terminara la semana: pueden faltar videos.`);
  if (ttOk && tts.length && !fin.length) avisos.push("La retención de TikTok sale solo de TikTok Studio (sender/tiktok_studio.py): no hay lectura de esta semana.");

  // Lector caído: los números de WhatsApp quedan incompletos y no se comparan
  let caidas = []; try { caidas = JSON.parse(caidasTxt || "[]"); } catch {}
  const caida = caidas.find((c) => c.desde < hasta && (c.hasta || ahora) > desde);
  if (caida) avisos.push(`La lectura de WhatsApp estuvo caída desde el ${diaMes(caida.desde)}${caida.hasta ? " hasta el " + diaMes(caida.hasta) : ""}: los números de WhatsApp están incompletos.`);
  else if (!t) avisos.push("No hay mensajes de WhatsApp guardados de esa semana.");

  // Videos de la semana contra lo normal de cada red (mediana de 60 días)
  const contra = (l, base, nombre) => {
    const med = mediana(con(l || [], base)); if (!med) return [];
    return enSem(l).filter((p) => p[base] > 0).map((p) => ({ red: nombre, ts: p.ts, link: /^https:\/\//.test(p.link || "") ? p.link : "", texto: corto(p.gancho || p.texto, 90), valor: p[base], veces: r1(p[base] / med), seg: p.tiempo_ms ? r1(p.tiempo_ms / 1000) : null, fresco: p.ts > hasta - 2 * DIA }));
  };
  const videos = [...contra(ig, "alcance", "Instagram"), ...(ttOk ? contra(tt, "vistas", "TikTok") : [])].sort((a, b) => b.veces - a.veces);
  // La web (PostHog): visitantes, clics a WhatsApp y qué busca y mira la gente
  let web = null;
  try { web = await webSemana(env, desde, hasta); } catch (e) { avisos.push("No pude leer la web en PostHog: " + String(e?.message || e).slice(0, 120)); }
  if (web) Object.assign(v, { visitantes_web: web.visitantes, clics_wa: web.clics_wa, carrito_web: web.carrito, compras_web: web.compras });
  else for (const k of ["visitantes_web", "clics_wa", "carrito_web", "compras_web"]) v[k] = null;
  const pedidos = await masPedidos(env, desde, hasta);
  return { semana, valores: v, avisos, caida: !!caida, videos: { mejores: videos.slice(0, 4), peores: videos.slice(4).reverse().filter((x) => !x.fresco).slice(0, 4), total: videos.length }, pedidos,
    web: web && { categorias: web.categorias, busquedas: web.busquedas.slice(0, 15) }, demanda: cruzarDemanda(pedidos, web) };
}

// ---------- Lo que pide la gente: WhatsApp y web juntos, por producto ----------
// Cada fila es una palabra ("malla"): personas que la pidieron por WhatsApp, que la buscaron en la web, que vieron su página
// y que tocaron WhatsApp desde ella. No decide nada: muestra dónde hay interés para que una persona elija cupos y grupos.
export function cruzarDemanda(pedidos = [], web = null) {
  const filas = new Map();
  const fila = (k) => { if (!filas.has(k)) filas.set(k, { producto: k, whatsapp: 0, busquedas: 0, vistas: 0, clics: 0, ejemplos: [] }); return filas.get(k); };
  for (const p of pedidos) { const f = fila(p.producto); f.whatsapp += p.personas; f.ejemplos.push(...(p.ejemplos || [])); }
  const sumar = (lista, campo) => { for (const x of lista || []) {
    if (RE_NUNCA.test(x.que)) continue;
    const w = palabras(x.que); if (!w.length) continue;
    const f = fila(w.find((p) => filas.has(p)) || w[0]); f[campo] += x.personas; f.ejemplos.push(x.que);
  } };
  if (web) { sumar(web.busquedas, "busquedas"); sumar(web.productos, "vistas"); sumar(web.clicsProducto, "clics"); }
  return [...filas.values()].map((f) => ({ ...f, total: f.whatsapp + f.busquedas + f.vistas + f.clics, ejemplos: [...new Set(f.ejemplos.map((e) => corto(e, 50)))].slice(0, 3) }))
    .filter((f) => f.total >= 2).sort((a, b) => b.total - a.total || b.whatsapp - a.whatsapp).slice(0, 15);
}

// ---------- Lo que más se pidió por WhatsApp (para elegir cupos) ----------
const VACIAS = new Set("para con por sin los las del una uno unos unas varios varias otros otras producto productos importacion importar importado china paraguay alibaba link consulta consultas precio precios cotizacion mayor mayorista unidad unidades pack combo combos tipo modelo modelos marca marcas cosas articulos general generales sobre desde como mas negro negra blanco blanca".split(" "));
const RE_NUNCA = /\bvap\w*|elf ?bar|\bignite\b|\bpods?\b|r[eé]plica|tabaco|cigarr|\bthc\b|cannabis/i;
export function singular(w) { return /[lrndjz]es$/.test(w) && w.length > 5 ? w.slice(0, -2) : /s$/.test(w) && w.length > 4 ? w.slice(0, -1) : w; }
const palabras = (t) => [...new Set(String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z]+/).filter((w) => (w.length >= 4 || w === "nfc") && !VACIAS.has(w)).map(singular))];
// filas: { conv, producto }. Agrupa "mallas x 50" con "malla dama": cada chat cuenta una sola vez.
export function agruparPedidos(filas, max = 10) {
  const quedan = new Map(filas.filter((f) => f.producto && !RE_NUNCA.test(f.producto)).map((f) => [f.conv, { ...f, w: palabras(f.producto) }]));
  const out = [];
  while (out.length < max) {
    const n = new Map();
    for (const f of quedan.values()) f.w.forEach((w, i) => { const x = n.get(w) || { n: 0, pos: 0 }; x.n++; x.pos += i; n.set(w, x); });
    const [palabra, x] = [...n].sort((a, b) => b[1].n - a[1].n || a[1].pos - b[1].pos)[0] || [];
    if (!x || x.n < 2) break;   // uno solo no es demanda repetida
    const suyos = [...quedan.values()].filter((f) => f.w.includes(palabra));
    suyos.forEach((f) => quedan.delete(f.conv));
    out.push({ producto: palabra, personas: suyos.length, convs: suyos.map((f) => f.conv), ejemplos: [...new Set(suyos.map((f) => corto(f.producto, 50)))].slice(0, 3) });
  }
  return out;
}
async function masPedidos(env, desde, hasta) {
  const filas = await todas(env, "SELECT conv, producto FROM w_conv WHERE grupo=0 AND COALESCE(prov,0)=0 AND COALESCE(producto,'')<>'' AND COALESCE(etapa,'')<>'no_cliente' AND ult_cliente_ts>=? AND ult_cliente_ts<?", desde, hasta + 2 * DIA).catch(() => []);
  return agruparPedidos(filas).map(({ convs, ...x }) => x);   // al informe no van los teléfonos
}

// ---------- Metas propuestas: un paso alcanzable desde lo que de verdad pasó, no un deseo ----------
const PASO = { sube: 1.15, baja: 0.85 };
export function proponerMetas(valores, metasPrevias = {}) {
  const out = {};
  for (const [k, d] of Object.entries(INDICADORES)) {
    const v = valores[k], meta = metasPrevias[k];
    if (v == null) { if (meta != null) out[k] = { valor: meta, por: "sin dato esta semana: se mantiene la meta" }; continue; }
    const llego = meta != null && (d.mejor === "sube" ? v >= meta : v <= meta);
    if (meta != null && !llego) { out[k] = { valor: meta, por: "no se llegó: se mantiene la meta" }; continue; }
    const x = d.mejor === "sube" ? Math.max(v + (v < 10 ? 1 : 0), Math.ceil(r1(v * PASO.sube))) : Math.floor(v * PASO.baja);
    out[k] = { valor: x, por: (llego ? "se llegó a la meta: " : "según lo de esta semana: ") + (d.mejor === "sube" ? "un paso más" : "bajar un 15%") };
  }
  return out;
}
export const cumplida = (k, valor, meta) => (valor == null || meta == null ? null : INDICADORES[k].mejor === "sube" ? valor >= meta : valor <= meta);

// ---------- Guardado ----------
const ESQUEMA = "CREATE TABLE IF NOT EXISTS sem_inf (semana TEXT PRIMARY KEY, estado TEXT, datos TEXT, antes TEXT, metas TEXT, analisis TEXT, quien TEXT, creado_ts INTEGER, editado_ts INTEGER, aprobado_ts INTEGER)";
const preparar = (env) => env.DB.prepare(ESQUEMA).run();
const J = (t, def) => { try { return JSON.parse(t) ?? def; } catch { return def; } };
async function fila(env, semana) {
  const x = await env.DB.prepare("SELECT * FROM sem_inf WHERE semana=?").bind(semana).first();
  return x ? { ...x, datos: J(x.datos, null), antes: J(x.antes, null), metas: J(x.metas, {}), analisis: J(x.analisis, {}) } : null;
}

// Arma (o vuelve a medir) el borrador. Nunca pisa lo que escribió la persona, y un informe aprobado no se toca.
export async function armarInforme(env, { semana, ahora = Date.now() } = {}) {
  await preparar(env);
  const s = semana || semanaCerrada(ahora);
  const ya = await fila(env, s);
  if (ya?.estado === "aprobado") return ya;
  const previo = await fila(env, sumarDias(s, -7));
  const datos = await medirSemana(env, s, ahora);
  // Si la semana anterior tiene informe se usa esa foto (videos con la misma antigüedad); si no, se mide ahora
  const antes = previo?.datos ? { ...previo.datos, foto: true } : await medirSemana(env, sumarDias(s, -7), ahora);
  await env.DB.prepare("INSERT INTO sem_inf (semana, estado, datos, antes, metas, analisis, quien, creado_ts, editado_ts) VALUES (?, 'borrador', ?, ?, '{}', '{}', '', ?, ?) ON CONFLICT(semana) DO UPDATE SET datos=excluded.datos, antes=excluded.antes, editado_ts=excluded.editado_ts WHERE sem_inf.estado<>'aprobado'")
    .bind(s, JSON.stringify(datos), JSON.stringify({ valores: antes.valores, foto: !!antes.foto, caida: antes.caida }), ahora, ahora).run();
  return fila(env, s);
}

export async function verInforme(env, semana, ahora = Date.now()) {
  await preparar(env);
  const semanas = (await todas(env, "SELECT semana, estado FROM sem_inf ORDER BY semana DESC LIMIT 60"));
  const cerrada = semanaCerrada(ahora), s = /^\d{4}-\d{2}-\d{2}$/.test(semana || "") ? semana : cerrada;
  const x = await fila(env, s);
  const base = { cerrada, semana: s, semanas, indicadores: INDICADORES };
  if (!x) return { ...base, informe: null };
  const previo = await fila(env, sumarDias(s, -7));
  const prev = previo?.estado === "aprobado" ? previo : null;   // solo valen las metas que alguien aprobó
  const metasDeEsta = prev?.metas || {};
  const filas = Object.keys(INDICADORES).map((k) => {
    const v = x.datos.valores[k] ?? null, a = x.antes?.valores?.[k] ?? null, meta = metasDeEsta[k] ?? null;
    const incompleto = DE_WHATSAPP.includes(k) && (x.datos.caida || x.antes?.caida);
    return { k, valor: v, antes: a, cambio: v != null && a && !incompleto ? Math.round(((v - a) / a) * 100) : null, meta, cumplida: x.datos.caida && DE_WHATSAPP.includes(k) ? null : cumplida(k, v, meta) };
  });
  return { ...base, informe: { semana: s, estado: x.estado, quien: x.quien, aprobado_ts: x.aprobado_ts, medido_ts: x.editado_ts, filas, avisos: x.datos.avisos, fotoAntes: !!x.antes?.foto, videos: x.datos.videos, pedidos: x.datos.pedidos, demanda: x.datos.demanda || cruzarDemanda(x.datos.pedidos || []), web: x.datos.web || null,
    propuestas: proponerMetas(x.datos.valores, metasDeEsta), metas: x.metas, analisis: x.analisis, acordado: prev?.analisis?.acciones || [] } };
}

function limpiarAnalisis(b) {
  const a = b || {};
  return {
    funciono: corto(a.funciono, 1500), fallo: corto(a.fallo, 1500),
    acciones: (Array.isArray(a.acciones) ? a.acciones : []).slice(0, 5).map((x) => ({ que: corto(x?.que, 240), quien: corto(x?.quien, 40) })).filter((x) => x.que),
    cupos: [...new Set((Array.isArray(a.cupos) ? a.cupos : []).map((x) => corto(x, 60)).filter(Boolean))].slice(0, 10),
    grupos: [...new Set((Array.isArray(a.grupos) ? a.grupos : []).map((x) => corto(x, 60)).filter(Boolean))].slice(0, 10),
  };
}
function limpiarMetas(m) {
  const o = {};
  for (const k of Object.keys(INDICADORES)) { const t = String(m?.[k] ?? "").trim().replace(",", "."); if (t === "") continue; const n = Number(t); if (!Number.isFinite(n) || n < 0 || n > 1e7) throw new Error(`Meta inválida en "${INDICADORES[k].que}"`); o[k] = r1(n); }
  return o;
}
// Lo mínimo para aprobar: sin la lectura de una persona el informe no vale
export function faltaParaAprobar(metas, a) {
  const f = [];
  if ((a.funciono || "").length < 15) f.push("qué funcionó y por qué");
  if ((a.fallo || "").length < 15) f.push("qué no funcionó y por qué");
  if (!a.acciones?.length) f.push("al menos una acción para la semana");
  if (!Object.keys(metas).length) f.push("al menos una meta");
  return f;
}

const marcaMem = (s) => `Informe semanal ${s}:`;
export async function guardarMemoria(env, s, a, auto = false) {
  await env.DB.prepare("DELETE FROM ag_mem WHERE texto LIKE ?").bind(marcaMem(s) + "%").run();
  // Cupos y grupos van primero: es lo que usan los demás y el texto se corta
  const partes = [...(auto ? ["Análisis automático de la IA, no es una orden del dueño"] : []), ...(a.cupos?.length ? [`Cupos elegidos: ${a.cupos.join(", ")}`] : []), ...(a.grupos?.length ? [`Productos para mandar por los grupos esta semana: ${a.grupos.join(", ")}`] : []),
    `Se decidió: ${a.acciones.map((x) => x.que + (x.quien ? ` (${x.quien})` : "")).join("; ")}`, `Funcionó: ${a.funciono}`, `No funcionó: ${a.fallo}`];
  await env.DB.prepare("INSERT INTO ag_mem (ts, tipo, texto) VALUES (?,?,?)").bind(Date.now(), auto ? "aprendizaje" : "decision", corto(`${marcaMem(s)} ${partes.join(". ")}`, 900)).run();
}

export async function apiSemana(env, req, url, body, quien, iaJSON = null) {
  if (req.method !== "POST") return verInforme(env, url.searchParams.get("s"));
  const b = body || {}, semana = /^\d{4}-\d{2}-\d{2}$/.test(b.semana || "") ? b.semana : semanaCerrada();
  try {
    if (semanaDe(inicioSemana(semana)) !== semana) throw new Error("La semana tiene que empezar un domingo");
    if (semana > semanaCerrada()) throw new Error("Esa semana todavía no terminó");
    if (b.accion === "armar") { await armarInforme(env, { semana }); return { ok: true, ...(await verInforme(env, semana)) }; }
    if (b.accion === "conectar") return { ok: true, url: await (await import("./informe-auto.js")).linkConectar(env, quien) };
    if (b.accion === "publicar") { const p = await (await import("./informe-auto.js")).publicar(env, iaJSON, { semana, reserva: true, reenviar: true, todos: true }); return { ok: true, aviso: p.enviado ? "" : p.motivo, chats: p.chats || 0, ...(await verInforme(env, semana)) }; }
    await preparar(env);
    const x = await fila(env, semana);
    if (!x) throw new Error("Primero hay que armar el informe");
    if (b.accion === "reabrir") {
      await env.DB.prepare("UPDATE sem_inf SET estado='borrador' WHERE semana=?").bind(semana).run();
      return { ok: true, ...(await verInforme(env, semana)) };
    }
    if (!["guardar", "aprobar"].includes(b.accion)) throw new Error("acción desconocida");
    if (x.estado === "aprobado") throw new Error("Ya está aprobado: tocá Corregir para cambiarlo");
    const metas = limpiarMetas(b.metas), a = limpiarAnalisis(b.analisis), aprobar = b.accion === "aprobar";
    const falta = aprobar ? faltaParaAprobar(metas, a) : [];
    // Lo escrito se guarda siempre, aunque falte algo para aprobar
    await env.DB.prepare("UPDATE sem_inf SET metas=?, analisis=?, quien=? WHERE semana=?").bind(JSON.stringify(metas), JSON.stringify(a), corto(quien, 60), semana).run();
    if (falta.length) return { ok: false, error: "Se guardó, pero para aprobar falta: " + falta.join(", ") };
    if (aprobar) {
      await env.DB.prepare("UPDATE sem_inf SET estado='aprobado', aprobado_ts=? WHERE semana=?").bind(Date.now(), semana).run();
      await guardarMemoria(env, semana, a).catch((e) => console.log("semana memoria", e?.message || e));
    }
    return { ok: true, ...(await verInforme(env, semana)) };
  } catch (e) { return { ok: false, error: String(e?.message || e) }; }
}

// ---------- Cron: todos los días desde las 7 h avanza la prueba de mensajes; el domingo arma, analiza y manda el informe ----------
// Si el domingo no se pudo (D1 frenada, Telegram caído), sigue intentando hasta el lunes a la noche. Se manda una sola vez.
export async function cronSemana(env, ts = Date.now(), iaJSON = null, base = "") {
  const d = new Date(ts - AR), h = d.getUTCHours(), dia = d.toISOString().slice(0, 10);
  if (env.SEMANA === "0" || h < 7 || d.getUTCMinutes() % 10) return "";
  const poner = (k, v) => env.DB.prepare("INSERT INTO kv (k,v,exp) VALUES (?,?,NULL) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, String(v)).run();
  if ((await kvGet(env, "pruebas_dia")) !== dia) {
    await poner("pruebas_dia", dia);
    await import("./mensajes.js").then((M) => M.avanzarPruebas(env, ts)).catch((e) => console.log("pruebas de mensajes", e?.message || e));
  }
  if (d.getUTCDay() > 1) return "";
  const s = semanaCerrada(ts);
  if (((await kvGet(env, "sem_enviado")) || "") >= s || ts - (+(await kvGet(env, "sem_corriendo")) || 0) < 15 * 60e3) return "";
  await poner("sem_corriendo", ts);   // la IA puede tardar más que los 10 minutos entre vueltas
  try {
    // De 7 a 8 espera a la IA; después sale igual, con un análisis hecho solo con los números
    const p = await (await import("./informe-auto.js")).publicar(env, iaJSON, { semana: s, ahora: ts, base, reserva: h >= 8 || d.getUTCDay() === 1 });
    return p.enviado ? "enviado" : p.motivo;
  } finally { await poner("sem_corriendo", 0); }
}
