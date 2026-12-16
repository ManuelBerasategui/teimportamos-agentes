// La MESA: agentes que analizan el negocio todos los días sin que nadie se lo pida.
//  - Capa de hechos (código, sin IA): embudo, tiempos de respuesta, preguntas sin responder, seguimientos por plantilla,
//    prospección, productos pedidos, cupos en los grupos, videos y consultas asociadas, ventas. Todo medido en D1.
//  - Agentes (IA sobre los hechos): WhatsApp (por qué no cerramos), Redes (qué contenido trae consultas), Productos
//    (qué vender: demanda propia, cupos, Mercado Libre) e Integrador (cruza todo, decide, propone hipótesis).
//  - Hipótesis: cada una tiene una métrica, un valor base, una meta y un vencimiento. El código las verifica solo:
//    cumplida, fallida o sin datos suficientes. Así la mesa aprende de resultados medidos, no de impresiones.
//  - Corre sola tres veces por día (06:10, 13:30 y 20:30 hora AR), avisa por Telegram y se puede conversar con ella en el panel.
// Regla de oro: la IA no inventa números. Todos los números vienen de acá.
import { diaAR } from "./tablero.js";
import { esBotTexto, plantillaSeg } from "./lector.js";
import { podarIdeas, parecidas } from "./clasificar.js";
import { esCierre } from "./cierre.js";
import { fotoWeb, FOTO_CADA_DIAS } from "./posthog.js";
import { contarCampana, contarFamilias, FAMILIAS, resumenPlanilla, textoPlanilla, textoPlan, sembrarPlan } from "./plan.js";
import { FORMATOS } from "./redes.js";

const AR = 3 * 3600e3, DIA = 86400e3, H = 3600e3;
const inicioDia = (dia) => Date.parse(dia + "T00:00:00Z") + AR;
const kvGet = async (env, k) => (await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(k).first().catch(() => null))?.v ?? null;
const kvPut = (env, k, v) => env.DB.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)").bind(k, String(v)).run();
const todas = async (env, sql, ...b) => { try { return (await env.DB.prepare(sql).bind(...b).all()).results || []; } catch { return []; } };
const n0 = (x) => (x == null || isNaN(x) ? "-" : Math.round(x).toLocaleString("es-AR"));
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const mediana = (xs) => { const v = xs.filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null; };
const percentil = (xs, p) => { const v = xs.filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(v.length * p))] : null; };
const fecha = (ts) => new Date(ts - AR).toISOString().slice(5, 10).split("-").reverse().join("/");
const corto = (t, n = 200) => String(t || "").replace(/\s+/g, " ").trim().slice(0, n);
const RE_PREGUNTA = /\?|pas[aá]me|mand[aá]me|cu[aá]nto|precio|quiero|necesito|ten[eé]s|tienen|cuando|cómo|como es|me pod[eé]s|se puede/i;
const claveML = (s) => corto(String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(), 80);

// ---------------------------------------------------------------------------
// LECTURA DE WHATSAPP CAÍDA: si el lector del 805 no guarda mensajes hace más de 6 h (LECTOR_CAIDO_H), los chats, cotizaciones,
// seguimientos, ventas detectadas y palabras clave de esos días NO son reales (el 23/11 a las 10:28 se cortó y la mesa leyó
// "cero chats" como caída del negocio). Mientras está caída: los informes lo dicen en una línea, nadie saca conclusiones de chats
// ni ventas, no se crean hipótesis con esas métricas y las que vencen van a sin_datos (nunca a fallida). Cada caída queda en
// kv lector_caidas ({desde, hasta}); una hipótesis cuyo período se cruzó con una caída tampoco se evalúa.
const fechaHora = (ts) => { const d = new Date(ts - AR).toISOString(); return `${d.slice(8, 10)}/${d.slice(5, 7)} ${d.slice(11, 16)}`; };
const SIN_LECTOR = new Set(["planilla_pedidos_7d", "planilla_ganancia_7d"]);   // salen de la planilla Pedidos, no del lector
export const dependeWhatsApp = (metrica) => !SIN_LECTOR.has(metrica);
// Horas de silencio que cuentan: de noche (00 a 8 h AR, LECTOR_NOCHE_HASTA) es normal que nadie escriba, así que no suman.
// Antes, si el último mensaje era de la 1 de la mañana, a las 7 ya salía "lector caído" aunque anduviera perfecto.
export function horasActivas(desde, hasta, finNoche = 8) {
  if (hasta - desde > 3 * DIA) return (hasta - desde) / H;   // días enteros sin nada: caído seguro, no hace falta contar fino
  const paso = 5 * 60e3; let n = 0;
  for (let t = desde; t < hasta; t += paso) if (new Date(t - AR).getUTCHours() >= finNoche) n += Math.min(paso, hasta - t);
  return n / H;
}
export async function estadoLector(env, ultimo, ahora = Date.now()) {
  const umbral = +(env.LECTOR_CAIDO_H || 6);
  const horas = ultimo ? (ahora - ultimo) / H : null;
  const caido = horas != null && horasActivas(ultimo, ahora, +(env.LECTOR_NOCHE_HASTA ?? 8)) > umbral;   // sin ningún mensaje guardado (base nueva) no hay con qué comparar
  let caidas = []; try { caidas = JSON.parse((await kvGet(env, "lector_caidas")) || "[]"); } catch {}
  const abierta = caidas.find((c) => !c.hasta);
  let cambio = false;
  if (caido && !abierta) { caidas.push({ desde: ultimo, hasta: null }); cambio = true; }
  else if (!caido && abierta && horas != null) { abierta.hasta = ahora; cambio = true; }
  if (cambio) await kvPut(env, "lector_caidas", JSON.stringify(caidas.slice(-20))).catch(() => {});
  const desde = caido ? (caidas.find((c) => !c.hasta)?.desde || ultimo) : null;
  return { ultimo: ultimo || 0, horas: horas == null ? null : Math.round(horas * 10) / 10, caido, desde, desde_txt: desde ? fechaHora(desde) : "", caidas };
}
export const avisoLector = (l) => (l?.caido ? `Lectura de WhatsApp caída desde ${l.desde_txt}` : "");
const cruzaCaida = (caidas, a, b) => (caidas || []).find((c) => c.desde < b && (c.hasta || Infinity) > a) || null;
// Una sola vez: las hipótesis que vencieron el 27/11/2026 se midieron con el lector caído desde el 23/11 10:28
const CAIDA_2311 = Date.parse("2026-11-23T10:28:00-03:00");
async function corregirHipotesisCaida(env) {
  if (await kvGet(env, "hip_caida_2711")) return 0;
  const xs = await todas(env, "SELECT id, texto, metrica, estado, resultado FROM mesa_hip WHERE vence='2026-11-27' AND estado IN ('fallida','cumplida')");
  const ops = [], memos = await todas(env, "SELECT id, texto FROM ag_mem WHERE tipo='aprendizaje' AND ts>=?", CAIDA_2311);
  for (const x of xs.filter((x) => dependeWhatsApp(x.metrica))) {
    ops.push(env.DB.prepare("UPDATE mesa_hip SET estado='sin_datos', resultado=? WHERE id=?").bind(`Sin datos: se midió con la lectura de WhatsApp caída desde ${fechaHora(CAIDA_2311)} (había quedado ${x.estado}: ${corto(x.resultado, 160)})`, x.id));
    const viejo = `Hipótesis ${x.estado}: "${corto(x.texto, 120)}"`;
    for (const m of memos) if (String(m.texto).startsWith(viejo)) ops.push(env.DB.prepare("UPDATE ag_mem SET texto=? WHERE id=?").bind(`Hipótesis sin_datos (medida con la lectura de WhatsApp caída desde ${fechaHora(CAIDA_2311)}; no es un resultado): "${corto(x.texto, 120)}"`, m.id));
  }
  if (ops.length) await env.DB.batch(ops);
  await kvPut(env, "hip_caida_2711", String(Date.now()));
  return ops.length;
}

// Las puntuaciones comparan señales públicas observadas; no representan unidades vendidas.
function recomendarML(rows, feedback, ahora = Date.now()) {
  const omitidas = new Set(feedback.filter((f) => f.estado === "descartada" && f.ts > ahora - 30 * DIA).map((f) => f.clave));
  const marca = new Map(feedback.map((f) => [f.clave, f]));
  const terminosGenericos = /^(oferta|ofertas|navidad|buscar|dell tienda oficial|tienda oficial)$/i;
  const agregar = (lista, horizonte) => {
    const grupos = new Map();
    for (const r of lista) {
      if (!r.clave || omitidas.has(r.clave)) continue;
      const g = grupos.get(r.clave) || { palabra: r.palabra, clave: r.clave, categoria: r.categoria, diasSet: new Set(), rankPorDia: new Map(), tipos: new Set(), ultima: 0, precio_min: null, precio_max: null, resultados: null, top: [] };
      g.diasSet.add(r.dia); if (r.puesto) g.rankPorDia.set(r.dia, Math.min(g.rankPorDia.get(r.dia) || Infinity, r.puesto)); if (r.tipo) g.tipos.add(r.tipo);
      if (r.ts >= g.ultima) { g.ultima = r.ts; g.palabra = r.palabra; g.categoria = r.categoria; g.precio_min = r.precio_min; g.precio_max = r.precio_max; g.resultados = r.resultados; g.vendidos = r.vendidos; }
      if (r.top) { try { const top = JSON.parse(r.top || "[]"); if (top.some((x) => corto(x.titulo, 100).length >= 8 && +x.precio > 0)) { g.top = top; g.publicacion_ts = r.ts; } } catch {} }
      grupos.set(r.clave, g);
    }
    return [...grupos.values()].map((g) => {
      // Solo recomendar búsquedas respaldadas por una publicación física con título y precio.
      // Así no suben búsquedas/eventos como "Ofertas" o "Navidad" al ranking de productos.
      const tienePublicacionVerificable = g.top.some((x) => corto(x.titulo, 100).length >= 8 && +x.precio > 0);
      if (terminosGenericos.test(g.palabra.trim()) || /\btienda oficial\b/i.test(g.palabra) || !tienePublicacionVerificable) return null;
      const ranks = [...g.rankPorDia.values()], promedio = ranks.length ? ranks.reduce((a, b) => a + b, 0) / ranks.length : 30;
      const frescura = Math.max(0, 7 - Math.floor((ahora - g.ultima) / DIA));
      const fb = marca.get(g.clave);
      const score = Math.round(g.diasSet.size * 12 + frescura * 2 + Math.max(0, 20 - promedio) + Math.min(g.tipos.size, 3) * 2 + (fb?.estado === "interesa" ? 5 : 0));
      const confianza = g.diasSet.size >= 5 ? "repetida" : g.diasSet.size >= 2 ? "en observación" : "inicial";
      return { ...g, dias: g.diasSet.size, rank_promedio: ranks.length ? Math.round(promedio * 10) / 10 : null, criterios: [...g.tipos], score, confianza, feedback: fb?.estado || null, nota: fb?.nota || "", horizonte };
    }).filter(Boolean).sort((a, b) => b.score - a.score || (a.rank_promedio ?? 999) - (b.rank_promedio ?? 999)).slice(0, horizonte === "mes" ? 5 : horizonte === "semana" ? 3 : 1);
  };
  const inicio7 = ahora - 7 * DIA, inicio30 = ahora - 30 * DIA;
  return {
    actualizado: rows[0]?.ts || null,
    cantidad_dias: new Set(rows.map((r) => r.dia)).size,
    dia: agregar(rows.filter((r) => r.ts > ahora - 36 * H), "dia"),
    semana: agregar(rows.filter((r) => r.ts >= inicio7), "semana"),
    mes: agregar(rows.filter((r) => r.ts >= inicio30), "mes"),
  };
}

let listo = false;
export async function prepararMesa(env) {
  if (listo) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS mesa_informes (id TEXT PRIMARY KEY, ts INTEGER, dia TEXT, agente TEXT, datos TEXT, texto TEXT)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS mesa_informes_ts ON mesa_informes(ts)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS mesa_hip (id TEXT PRIMARY KEY, ts INTEGER, dia TEXT, agente TEXT, texto TEXT, accion TEXT, metrica TEXT, base REAL, meta REAL, vence TEXT, estado TEXT, actual REAL, resultado TEXT, verificado INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS mesa_chat (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, rol TEXT, texto TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS w_seg_log (id TEXT PRIMARY KEY, conv TEXT, ts INTEGER, toque INTEGER, situacion TEXT, quien TEXT, texto TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS ml_observaciones (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, dia TEXT NOT NULL, clave TEXT NOT NULL, palabra TEXT NOT NULL, categoria TEXT, tipo TEXT, puesto INTEGER, resultados INTEGER, precio_min REAL, precio_max REAL, vendidos TEXT, top TEXT)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS ml_observaciones_ts ON ml_observaciones(ts)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS ml_observaciones_clave_ts ON ml_observaciones(clave, ts)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS ml_feedback (clave TEXT PRIMARY KEY, estado TEXT NOT NULL, nota TEXT, ts INTEGER NOT NULL)"),
  ]);
  await env.DB.prepare("ALTER TABLE w_seg_log ADD COLUMN plantilla TEXT").run().catch(() => {});
  await env.DB.prepare("ALTER TABLE mesa_chat ADD COLUMN agente TEXT").run().catch(() => {});
  // Ideas que los agentes van dejando en cada corrida. estado: nueva | util | hecha | descartada (lo marca el dueño y los agentes aprenden de eso)
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS mesa_ideas (id TEXT PRIMARY KEY, ts INTEGER, dia TEXT, agente TEXT, texto TEXT, estado TEXT DEFAULT 'nueva', nota TEXT)").run().catch(() => {});   // con quién fue la charla: mesa, whatsapp, redes o productos   // plan A/B de cada seguimiento (lo escribe logSeg)
  listo = true;
}

// ---------------------------------------------------------------------------
// HISTORIAL DE REELS PROPIOS (90 días, ig_posts): por formato, mediana de vistas y % de guardados y compartidos sobre vistas
// (mediana por reel, para que un viral no tape al resto), y los virales propios contra la mediana general.
export function resumenReels(posts) {
  const ps = (posts || []).filter((p) => p.vistas != null || p.alcance != null).map((p) => ({ ...p, v: p.vistas ?? p.alcance ?? 0 }));
  const r1 = (x) => (x == null ? null : Math.round(x * 100) / 100);
  const pctDe = (p, k) => (p.v ? (100 * (p[k] || 0)) / p.v : null);
  const nombre = (f) => FORMATOS[f || "sin_clasificar"] || (f ? f : "Sin clasificar");
  const med = mediana(ps.map((p) => p.v));
  const g = {}; for (const p of ps) (g[p.formato || "sin_clasificar"] ||= []).push(p);
  const txt = (p) => corto(p.gancho || p.texto, 60);
  const por_formato = Object.entries(g).map(([f, l]) => {
    const mejor = l.reduce((a, b) => (b.v > a.v ? b : a));
    return { formato: f, nombre: nombre(f), reels: l.length, mediana_vistas: mediana(l.map((p) => p.v)), guardados_pct: r1(mediana(l.map((p) => pctDe(p, "guardados")))), compartidos_pct: r1(mediana(l.map((p) => pctDe(p, "compartidos")))), mejor: { fecha: fecha(mejor.ts), texto: txt(mejor), vistas: mejor.v } };
  }).sort((a, b) => (b.mediana_vistas || 0) - (a.mediana_vistas || 0));
  const virales = [...ps].sort((a, b) => b.v - a.v).slice(0, 5).map((p) => ({ fecha: fecha(p.ts), texto: txt(p), formato: p.formato || "sin_clasificar", nombre: nombre(p.formato), vistas: p.v, veces: med ? Math.round((p.v / med) * 10) / 10 : null, guardados_pct: r1(pctDe(p, "guardados")), compartidos_pct: r1(pctDe(p, "compartidos")) }));
  return { reels: ps.length, mediana_vistas: med, por_formato, virales };
}

// ---------------------------------------------------------------------------
// MÉTRICAS: nombre → cómo se calcula a partir de los hechos. Las hipótesis solo pueden usar estas.
export const METRICAS = {
  chats_nuevos_7d: { que: "chats nuevos en 7 días", mejor: "sube", muestra: (h) => h.embudo.v7.nuevos, f: (h) => h.embudo.v7.nuevos },
  cotizados_7d: { que: "chats cotizados en 7 días", mejor: "sube", muestra: (h) => h.embudo.v7.nuevos, f: (h) => h.embudo.v7.cotizados },
  ventas_7d: { que: "ventas en 7 días (cargadas + detectadas en el chat)", mejor: "sube", muestra: (h) => h.embudo.v7.cotizados, f: (h) => h.embudo.v7.ventas },
  cot_a_venta_pct: { que: "% de cotizados que compran (7 días)", mejor: "sube", muestra: (h) => h.embudo.v7.cotizados, f: (h) => pct(h.embudo.v7.ventas, h.embudo.v7.cotizados) },
  perfil_ab_pct: { que: "% de chats nuevos de perfil A o B (7 días)", mejor: "sube", muestra: (h) => h.embudo.v7.nuevos, f: (h) => h.perfiles.ab_pct },
  resp_humana_p50_min: { que: "mediana de minutos hasta la primera respuesta humana", mejor: "baja", muestra: (h) => h.respuesta.n, f: (h) => h.respuesta.p50 },
  resp_mas_1h_pct: { que: "% de primeras respuestas humanas que tardaron más de 1 hora", mejor: "baja", muestra: (h) => h.respuesta.n, f: (h) => h.respuesta.mas_1h_pct },
  preguntas_sin_responder: { que: "preguntas de clientes sin responder hace más de 24 h", mejor: "baja", muestra: () => Infinity, f: (h) => h.pendientes.length },
  ventas_confirmadas_7d: { que: "ventas cargadas con el botón Vendido en 7 días", mejor: "sube", muestra: (h) => h.embudo.v7.cotizados, f: (h) => h.embudo.v7.ventas_confirmadas },
  cotizados_sin_resp_48h_pct: { que: "% de cotizaciones maduras sin respuesta del cliente a las 48 h (7 días)", mejor: "baja", muestra: (h) => h.cotizaciones.maduras, f: (h) => h.cotizaciones.sin_resp_pct },
  seg_resp_48h_pct: { que: "% de seguimientos que el cliente contestó en 48 h (14 días)", mejor: "sube", muestra: (h) => h.seguimientos.total.n, f: (h) => h.seguimientos.total.resp_pct },
  seg_resp_A_pct: { que: "% de respuesta de los seguimientos plan A (14 días)", mejor: "sube", muestra: (h) => h.seguimientos.A.n, minimo: 15, f: (h) => h.seguimientos.A.resp_pct },
  seg_resp_B_pct: { que: "% de respuesta de los seguimientos plan B (14 días)", mejor: "sube", muestra: (h) => h.seguimientos.B.n, minimo: 15, f: (h) => h.seguimientos.B.resp_pct },
  seg_con_plan_14d: { que: "seguimientos enviados con plan A o B en 14 días (los que manda el sender)", mejor: "sube", muestra: (h) => h.seguimientos.A.n + h.seguimientos.B.n, f: (h) => h.seguimientos.A.n + h.seguimientos.B.n },
  prosp_resp_pct: { que: "% de prospectos que respondieron (7 días)", mejor: "sube", muestra: (h) => h.prospeccion.enviados_7d, f: (h) => h.prospeccion.resp_pct },
  consultas_por_video: { que: "chats nuevos asociados por video maduro (ventana de 48 h, 14 días)", mejor: "sube", muestra: (h) => h.redes.videos_maduros, f: (h) => h.redes.consultas_por_video },
  kw_nfc_7d: { que: "chats privados que escribieron NFC (7 días)", mejor: "sube", muestra: () => Infinity, f: (h) => h.campana?.total.nfc || 0 },
  kw_mallas_7d: { que: "chats privados que escribieron MALLAS (7 días)", mejor: "sube", muestra: () => Infinity, f: (h) => h.campana?.total.mallas || 0 },
  kw_combos_7d: { que: "chats privados que escribieron COMBOS (7 días)", mejor: "sube", muestra: () => Infinity, f: (h) => h.campana?.total.combos || 0 },
  ...Object.fromEntries(Object.entries(FAMILIAS).map(([k, f]) => [`kw_${k}_7d`, { que: `chats privados y comentarios de Instagram que escribieron ${f.que} (7 días; mensajes cortos)`, mejor: "sube", muestra: () => Infinity, f: (h) => h.familias?.total[k] || 0 }])),
  kw_historias_7d: { que: "chats que escribieron RESERVO, CUENTA o CUPO por las historias (7 días)", mejor: "sube", muestra: () => Infinity, f: (h) => h.campana?.total.historias || 0 },
  planilla_pedidos_7d: { que: "pedidos anotados en la planilla Pedidos (7 días)", mejor: "sube", muestra: () => Infinity, f: (h) => (h.planilla?.actualizado ? h.planilla.v7.n : null) },
  planilla_ganancia_7d: { que: "ganancia en miles de ARS de la planilla Pedidos (7 días)", mejor: "sube", muestra: () => Infinity, f: (h) => (h.planilla?.actualizado ? h.planilla.v7.ganancia / 1000 : null) },
  cupo_consultas_72h: { que: "consultas privadas asociadas a cupos (promedio, 14 días)", mejor: "sube", muestra: (h) => h.cupos.lista.length, f: (h) => h.cupos.promedio_consultas },
};
export const medir = (h, nombre) => { const m = METRICAS[nombre]; if (!m) return null; try { const v = m.f(h); return v == null || isNaN(v) ? null : Math.round(v * 10) / 10; } catch { return null; } };

// ---------------------------------------------------------------------------
// HECHOS: una foto del negocio medida por el código. Es lo único que ven los agentes.
export async function hechos(env, { dias = 14 } = {}) {
  await prepararMesa(env);
  const ahora = Date.now(), hoy = diaAR(ahora);
  const s7 = ahora - 7 * DIA, s14 = ahora - 14 * DIA, s30 = ahora - 30 * DIA, desde = ahora - Math.max(14, dias) * DIA;
  const [convs, hitos, ventasCargadas, segLog, msgs7, grupos, ig, tt, prospectos, eq, mem, mlRaw, mlHist, mlFb, refs, vir, hitosVenta, ideasPrev, webRaw] = await Promise.all([
    todas(env, "SELECT conv, nombre, primer_ts, ult_ts, ult_yo, ult_cliente_ts, ult_yo_ts, ult_texto, perfil, presup_usd, producto, etapa, motivo, origen, cierre_ts, puntaje, resp FROM w_conv WHERE grupo=0 AND COALESCE(prov,0)=0 AND COALESCE(archivado,0)=0 AND (primer_ts>=? OR ult_ts>=?)", s30, s30),
    todas(env, "SELECT conv, tipo, ts, dato FROM w_hito WHERE ts>=? AND tipo='cotizacion'", s30 - 45 * DIA),
    todas(env, "SELECT ts, conv, nombre, producto, monto, moneda, ganancia, linea FROM ventas WHERE ts>=? ORDER BY ts DESC", s30),
    todas(env, "SELECT conv, ts, toque, situacion, quien, texto, plantilla FROM w_seg_log WHERE ts>=? AND quien<>'dueno-mal'", s14),
    todas(env, "SELECT conv, yo, texto, ts FROM w_msg INDEXED BY w_msg_priv WHERE ts>=? AND grupo=0 AND hist=0 ORDER BY conv, ts LIMIT 12000", s7),
    todas(env, "SELECT conv, texto, ts FROM w_msg WHERE grupo=1 AND yo=1 AND hist=0 AND ts>=? AND (lower(texto) LIKE '%cupo%' OR lower(texto) LIKE '%oferta%' OR lower(texto) LIKE '%combo%') ORDER BY ts", s14),
    todas(env, "SELECT id, ts, tipo, link, texto, formato, gancho, alcance, vistas, guardados, compartidos, comentarios, tiempo_ms FROM ig_posts WHERE ts>=? AND COALESCE(tipo,'')<>'STORY' ORDER BY ts", desde),
    todas(env, "SELECT id, ts, texto, vistas, likes, compartidos, guardados, guion FROM tt_posts WHERE ts>=? ORDER BY ts", desde),
    todas(env, "SELECT tel, negocio, rubro, estado, enviado_ts, respuesta, temperatura, act_ts FROM prospectos WHERE act_ts>=? OR enviado_ts>=?", s14, s14),
    todas(env, "SELECT dia, persona, chats, mensajes FROM eq_dia WHERE dia>=? ORDER BY dia", diaAR(s7)),
    todas(env, "SELECT tipo, texto, ts FROM ag_mem ORDER BY ts DESC LIMIT 25"),
    kvGet(env, "ml_tendencias"),
    todas(env, "SELECT ts, dia, clave, palabra, categoria, tipo, puesto, resultados, precio_min, precio_max, vendidos, top FROM ml_observaciones WHERE ts>=? ORDER BY ts DESC", s30),
    todas(env, "SELECT clave, estado, nota, ts FROM ml_feedback WHERE ts>=?", s30),
    todas(env, "SELECT ts, link, nicho, que_pasa, por_que FROM ig_refs WHERE que_pasa<>'' ORDER BY ts DESC LIMIT 12"),
    todas(env, "SELECT id, ts, autor, link, texto, vistas, compartidos, guardados, seguidores, fuente, guion FROM virales WHERE ts>=? ORDER BY vistas DESC LIMIT 14", ahora - 45 * DIA),   // lo lee el worker buscador (virales.js); si la tabla no existe todavía, queda vacío
    todas(env, "SELECT conv, tipo, ts, dato FROM w_hito WHERE (tipo IN ('venta','comprobante') AND COALESCE(oculto,0)=0) OR tipo='no_venta' ORDER BY ts"),   // todas las señales de pago de la historia: hacen falta para saber cuál es la PRIMERA de cada cliente
    todas(env, "SELECT agente, texto, estado, nota FROM mesa_ideas ORDER BY ts DESC LIMIT 60"),
    kvGet(env, "posthog_foto"),
  ]);
  // Historial propio de 90 días (lo mismo que /panel/api/redes/reels?dias=90) y comentarios de Instagram de 7 días
  const [ig90, coms7] = await Promise.all([
    todas(env, "SELECT id, ts, texto, formato, gancho, alcance, vistas, guardados, compartidos, comentarios FROM ig_posts WHERE ts>=? AND tipo='REELS' ORDER BY ts", ahora - 90 * DIA),
    todas(env, "SELECT id, media, usuario, texto, ts FROM ig_comentarios WHERE ts>=?", s7),
  ]);
  // lector_ultimo = la última vez que el lector dio señales (mensajes, reacciones o el aviso de "vinculado"): misma regla que el cartel del panel
  const lector = await estadoLector(env, Math.max((await env.DB.prepare("SELECT MAX(ts) t FROM w_msg").first().catch(() => null))?.t || 0, +(await kvGet(env, "lector_ultimo")) || 0), ahora);
  const porConv = Object.fromEntries(convs.map((c) => [c.conv, c]));
  const activo = (c) => !["perdido", "vendido", "no_cliente"].includes(c.etapa);

  // --- Embudo por ventana: chats nuevos, cotizados (hito), ventas (cargadas + hito venta/comprobante + etapa vendido), perdidos con motivo
  const cotPorConv = {}, cotTodas = {};
  for (const x of hitos) { (cotTodas[x.conv] || (cotTodas[x.conv] = [])).push(x.ts); if (x.ts >= s30) cotPorConv[x.conv] = Math.min(cotPorConv[x.conv] || Infinity, x.ts); }
  const ventaTs = {};
  // VENTAS. Un pago o comprobante en el chat NO alcanza para decir "venta nueva": los clientes que ya compraron siguen
  // pagando saldos y mandando comprobantes semanas después. Regla:
  //   - venta confirmada = la que el equipo cargó con el botón Vendido;
  //   - venta detectada (sin confirmar) = la PRIMERA señal de pago de la historia de ese cliente, y solo si venía de un chat
  //     nuevo o de una cotización de los 45 días anteriores;
  //   - cualquier otra señal de pago = movimiento de un cliente anterior (se informa aparte, no entra al embudo).
  const cargada = new Set(ventasCargadas.filter((v) => v.conv).map((v) => v.conv));
  const primeraSenal = {}, movimientos = [];
  const noVenta = {}; for (const x of hitosVenta) if (x.tipo === "no_venta") noVenta[x.conv] = x.ts;   // el dueño dijo "no fue venta": lo anterior a esa marca no cuenta
  const senales = hitosVenta.filter((x) => x.tipo !== "no_venta" && !(noVenta[x.conv] >= x.ts));
  for (const x of senales) { if (!(x.conv in primeraSenal)) primeraSenal[x.conv] = { ts: x.ts, dato: x.dato }; }
  for (const c of convs) if (c.etapa === "vendido" && c.cierre_ts && !(c.conv in primeraSenal) && !(noVenta[c.conv] >= c.cierre_ts)) primeraSenal[c.conv] = { ts: c.cierre_ts, dato: "marcado vendido" };
  const evidencia = {};
  for (const [conv, x] of Object.entries(primeraSenal)) {
    if (cargada.has(conv) || x.ts < s30) continue;
    const c = porConv[conv]; if (!c) continue;
    const viene = c.primer_ts >= x.ts - 45 * DIA || (cotTodas[conv] || []).some((t) => t <= x.ts && t >= x.ts - 45 * DIA);
    if (viene) { ventaTs[conv] = x.ts; evidencia[conv] = corto(x.dato, 120); }
  }
  for (const x of senales) if (x.ts >= s14 && !ventaTs[x.conv] && !cargada.has(x.conv) && porConv[x.conv] && !movimientos.some((m) => m.conv === x.conv)) movimientos.push({ conv: x.conv, fecha: fecha(x.ts), nombre: porConv[x.conv].nombre || "sin nombre", primera: primeraSenal[x.conv] ? fecha(primeraSenal[x.conv].ts) : "-", dato: corto(x.dato, 90) });
  for (const v of ventasCargadas) if (v.conv) ventaTs[v.conv] = Math.min(ventaTs[v.conv] || Infinity, v.ts);

  const ventana = (a, b) => {
    const nuevos = convs.filter((c) => c.primer_ts >= a && c.primer_ts < b);
    const cot = Object.entries(cotPorConv).filter(([, ts]) => ts >= a && ts < b).map(([c]) => c);
    const ven = Object.entries(ventaTs).filter(([, ts]) => ts >= a && ts < b).map(([c]) => c);
    const perd = convs.filter((c) => c.etapa === "perdido" && (c.cierre_ts || c.ult_ts) >= a && (c.cierre_ts || c.ult_ts) < b);
    const motivos = {}; for (const p of perd) motivos[p.motivo || "sin motivo"] = (motivos[p.motivo || "sin motivo"] || 0) + 1;
    const sueltas = ventasCargadas.filter((v) => !v.conv && v.ts >= a && v.ts < b).length;   // ventas cargadas sin chat
    return { nuevos: nuevos.length, cotizados: cot.length, ventas: ven.length + sueltas, ventas_confirmadas: ven.filter((c) => cargada.has(c)).length + sueltas, perdidos: perd.length, motivos, cot_pct: pct(cot.length, nuevos.length), venta_pct: pct(ven.length, cot.length) };
  };
  const embudo = { v7: ventana(s7, ahora + H), v7ant: ventana(s14, s7), v30: ventana(s30, ahora + H), por_dia: [] };
  for (let i = 13; i >= 0; i--) { const d0 = inicioDia(diaAR(ahora - i * DIA)); embudo.por_dia.push({ dia: diaAR(d0 + H).slice(5), ...ventana(d0, d0 + DIA) }); }

  // --- Perfiles de los chats nuevos (7 días vs 7 anteriores)
  const perf = (a, b) => { const o = {}; for (const c of convs) if (c.primer_ts >= a && c.primer_ts < b) o[c.perfil || "?"] = (o[c.perfil || "?"] || 0) + 1; return o; };
  const p7 = perf(s7, ahora + H), p7a = perf(s14, s7), tot7 = Object.values(p7).reduce((x, y) => x + y, 0);
  const embudoPerfil = Object.values(convs.filter((c) => c.primer_ts >= s7 && c.primer_ts < ahora + H).reduce((o, c) => {
    const k = c.perfil || "?", x = o[k] || (o[k] = { perfil: k, chats: 0, cotizados: 0, ventas: 0, ventas_confirmadas: 0 });
    x.chats++;
    if ((cotTodas[c.conv] || []).some((t) => t >= s7)) x.cotizados++;
    if (ventaTs[c.conv] >= s7) x.ventas++;
    if (cargada.has(c.conv) && ventaTs[c.conv] >= s7) x.ventas_confirmadas++;
    return o;
  }, {})).sort((a, b) => b.chats - a.chats);
  const perfiles = { v7: p7, v7ant: p7a, ab_pct: pct((p7.A || 0) + (p7.B || 0), tot7), embudo: embudoPerfil };

  // --- Velocidad humana y preguntas sin responder (7 días de mensajes)
  const delays = [], primeras = [];
  const porC = {}; for (const m of msgs7) (porC[m.conv] || (porC[m.conv] = [])).push(m);
  for (const [conv, ms] of Object.entries(porC)) {
    if (!porConv[conv]) continue;
    let esperando = null, primera = false;
    for (const m of ms) {
      if (!m.yo) { if (esperando === null) esperando = m.ts; continue; }
      if (esBotTexto(m.texto) || String(m.texto || "").length > 260) continue;   // el bot de Meta no es una respuesta humana
      if (esperando !== null) { const d = (m.ts - esperando) / 6e4; delays.push(d); if (!primera) { primeras.push(d); primera = true; } esperando = null; }
    }
  }
  const red0 = (x) => (x == null ? null : Math.round(x));
  const respuesta = { n: primeras.length, p50: red0(mediana(primeras)), p90: red0(percentil(primeras, 0.9)), mas_1h_pct: pct(primeras.filter((x) => x > 60).length, primeras.length), mas_12h: primeras.filter((x) => x > 720).length, todas_p50: red0(mediana(delays)) };
  const pendientes = convs.filter((c) => activo(c) && c.ult_yo === 0 && c.ult_cliente_ts && ahora - c.ult_cliente_ts > 24 * H && ahora - c.ult_cliente_ts < 10 * DIA && c.resp !== 0 && !esCierre(c.ult_texto) && RE_PREGUNTA.test(c.ult_texto || ""))
    .sort((a, b) => (b.perfil === "A" || b.perfil === "B") - (a.perfil === "A" || a.perfil === "B") || b.ult_cliente_ts - a.ult_cliente_ts).slice(0, 60)
    .map((c) => ({ conv: c.conv, nombre: c.nombre || "sin nombre", perfil: c.perfil || "?", producto: corto(c.producto, 40), horas: Math.round((ahora - c.ult_cliente_ts) / H), texto: corto(c.ult_texto, 120) }));

  // Todos los chats donde el último mensaje es del cliente (con o sin pregunta), entre 24 h y 10 días: incluye "gracias", "ok" y saludos
  const esperando = convs.filter((c) => activo(c) && c.ult_yo === 0 && c.ult_cliente_ts && ahora - c.ult_cliente_ts > 24 * H && ahora - c.ult_cliente_ts < 10 * DIA).length;
  // --- Cotizaciones de los últimos 7 días: ¿el cliente contestó algo en 48 h?
  const cliTs = {}; for (const m of msgs7) if (!m.yo) (cliTs[m.conv] || (cliTs[m.conv] = [])).push(m.ts);
  const cot7Todas = Object.entries(cotPorConv).filter(([, ts]) => ts >= s7).map(([conv, ts]) => ({ conv, ts, c: porConv[conv] }));
  // No marcar como "sin respuesta a 48 h" una cotización que todavía no tuvo 48 h para recibir respuesta.
  const cot7 = cot7Todas.filter((x) => x.ts <= ahora - 48 * H).map((x) => ({ ...x, resp: (cliTs[x.conv] || []).some((t) => t > x.ts && t - x.ts < 48 * H) }));
  const cotizaciones = { n: cot7.length, total_7d: cot7Todas.length, recientes_sin_madurar: cot7Todas.length - cot7.length, maduras: cot7.length, sin_resp: cot7.filter((x) => !x.resp).length, sin_resp_pct: pct(cot7.filter((x) => !x.resp).length, cot7.length),
    por_perfil: cot7.reduce((o, x) => { const k = x.c?.perfil || "?"; o[k] = o[k] || { n: 0, resp: 0 }; o[k].n++; if (x.resp) o[k].resp++; return o; }, {}),
    sin_resp_lista: cot7.filter((x) => !x.resp && x.c).slice(0, 12).map((x) => ({ conv: x.conv, nombre: x.c.nombre || "sin nombre", perfil: x.c.perfil || "?", producto: corto(x.c.producto, 40), usd: x.c.presup_usd || null, hace_dias: Math.round((ahora - x.ts) / DIA) })) };

  // --- Seguimientos (14 días): respuesta a 48 h y compra después, por plantilla (A/B) y por toque
  // Cada fila de w_seg_log es un seguimiento mandado. Tres orígenes:
  //   - el sender o el botón del panel: guardan el plan (A/B) y el texto que salió;
  //   - cargados a mano con una nota ("lista html 10/11"): no tienen plan ni texto, y la hora es la de la carga, no la del envío.
  // Para todos se busca el mensaje real en el chat (el nuestro más cercano a la hora registrada) y la respuesta se mide desde ESE
  // mensaje. El plan A/B solo se compara con los que salieron con plan; los cargados a mano van aparte ("M").
  const segConvs = [...new Set(segLog.map((s) => s.conv))];
  const cli14 = {}, yo14 = {};
  for (let i = 0; i < segConvs.length; i += 90) {
    const lote = segConvs.slice(i, i + 90);
    for (const m of await todas(env, `SELECT conv, yo, ts, texto FROM w_msg INDEXED BY w_msg_conv WHERE conv IN (${lote.map(() => "?").join(",")}) AND ts>=? AND grupo=0 AND hist=0`, ...lote, s14 - DIA)) {
      if (!m.yo) (cli14[m.conv] || (cli14[m.conv] = [])).push(m.ts);
      else if (!esBotTexto(m.texto) && String(m.texto || "").trim()) (yo14[m.conv] || (yo14[m.conv] = [])).push({ ts: m.ts, texto: m.texto });
    }
  }
  const segStat = () => ({ n: 0, resp: 0, compro: 0, resp_pct: 0 });
  const seguimientos = { total: segStat(), A: segStat(), B: segStat(), M: segStat(), por_toque: {}, por_situacion: {}, sin_mensaje: 0 };
  const textosReales = [];
  for (const s of segLog) {
    const manual = !s.plantilla;
    // el mensaje real: a mano pudo salir hasta 18 h antes de cargarlo; el sender registra justo después de mandar
    const real = (yo14[s.conv] || []).filter((m) => m.ts >= s.ts - (manual ? 18 * H : 20 * 60e3) && m.ts <= s.ts + 30 * 60e3).sort((x, y) => Math.abs(x.ts - s.ts) - Math.abs(y.ts - s.ts))[0] || null;
    if (!real) seguimientos.sin_mensaje++;
    const t0 = real ? real.ts : s.ts;
    const resp = (cli14[s.conv] || []).some((t) => t > t0 && t - t0 < 48 * H), compro = (ventaTs[s.conv] || 0) > t0;
    const pl = manual ? "M" : s.plantilla;
    const texto = real ? real.texto : manual ? "" : s.texto;
    if (texto) textosReales.push({ texto, pl, resp });
    for (const g of [seguimientos.total, seguimientos[pl] || (seguimientos[pl] = segStat()), seguimientos.por_toque[manual ? "a mano" : s.toque || 0] || (seguimientos.por_toque[manual ? "a mano" : s.toque || 0] = segStat()), seguimientos.por_situacion[s.situacion || (manual ? "a mano" : "?")] || (seguimientos.por_situacion[s.situacion || (manual ? "a mano" : "?")] = segStat())]) { g.n++; if (resp) g.resp++; if (compro) g.compro++; }
  }
  for (const g of [seguimientos.total, seguimientos.A, seguimientos.B, seguimientos.M, ...Object.values(seguimientos.por_toque), ...Object.values(seguimientos.por_situacion)]) g.resp_pct = pct(g.resp, g.n);
  seguimientos.textos_repetidos = Object.entries(textosReales.reduce((o, s) => { const k = corto(s.texto, 60).toLowerCase().replace(/^(buenas|hola) [^,]{1,25}, /, ""); if (k) o[k] = (o[k] || 0) + 1; return o; }, {})).filter(([, n]) => n >= 5).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t, n]) => ({ texto: t, veces: n }));
  // Ejemplos reales de lo que se mandó, con si contestaron o no: es lo que el agente de WhatsApp lee para decir QUÉ mensaje funciona
  const ej = (pl, resp) => textosReales.filter((t) => t.pl === pl && t.resp === resp).slice(-3).map((t) => corto(t.texto, 170));
  seguimientos.ejemplos = { A_si: ej("A", true), A_no: ej("A", false), B_si: ej("B", true), B_no: ej("B", false), M_si: ej("M", true), M_no: ej("M", false) };

  // --- Prospección (7 días)
  const pr7 = prospectos.filter((p) => (p.enviado_ts || 0) >= s7);
  const prospeccion = { enviados_7d: pr7.length, respondieron_7d: pr7.filter((p) => p.respuesta).length, resp_pct: pct(pr7.filter((p) => p.respuesta).length, pr7.length), calientes_7d: pr7.filter((p) => p.temperatura === "caliente").length,
    por_rubro: Object.entries(pr7.reduce((o, p) => { const k = p.rubro || "?"; o[k] = o[k] || { n: 0, resp: 0 }; o[k].n++; if (p.respuesta) o[k].resp++; return o; }, {})).map(([rubro, x]) => ({ rubro, ...x })).sort((a, b) => b.n - a.n).slice(0, 8) };

  // --- Productos pedidos (30 días): agrupados por palabra clave, con etapas y perfiles
  const clave = (p) => corto(p, 60).toLowerCase().replace(/\b(de|del|la|el|los|las|para|por|con|un|una|x|al|y|e|o)\b/g, " ").replace(/[^a-záéíóúñ ]/g, " ").split(/\s+/).filter((w) => w.length > 2).slice(0, 2).join(" ");
  const prod = {};
  for (const c of convs) { if (c.primer_ts < s30 || !c.producto) continue; const k = clave(c.producto); if (!k) continue; const o = prod[k] || (prod[k] = { producto: k, n: 0, cotizados: 0, ventas: 0, perdidos: 0, ab: 0, ejemplo: corto(c.producto, 50) }); o.n++; if (cotPorConv[c.conv]) o.cotizados++; if (ventaTs[c.conv]) o.ventas++; if (c.etapa === "perdido") o.perdidos++; if (c.perfil === "A" || c.perfil === "B") o.ab++; }
  const productos = Object.values(prod).sort((a, b) => b.n - a.n).slice(0, 18);

  // --- Cupos / ofertas en los grupos (14 días): cada mensaje y cuántas consultas privadas nuevas llegaron en 72 h
  const vistos = new Set(), cupos = [];
  const base72 = (convs.filter((c) => c.primer_ts >= s14).length / 14) * 3;
  for (const g of grupos) {
    const k = fecha(g.ts) + corto(g.texto, 50).toLowerCase(); if (vistos.has(k)) continue; vistos.add(k);
    const pal = clave(g.texto).split(" ").filter(Boolean);
    const nuevos = convs.filter((c) => c.primer_ts > g.ts && c.primer_ts < g.ts + 72 * H);
    const rel = nuevos.filter((c) => pal.some((w) => (c.producto || "").toLowerCase().includes(w) || (c.ult_texto || "").toLowerCase().includes(w)));
    cupos.push({ fecha: fecha(g.ts), texto: corto(g.texto, 110), consultas_72h: nuevos.length, relacionadas: rel.length, base_72h: Math.round(base72 * 10) / 10 });
  }
  const cuposR = { lista: cupos.slice(-12), promedio_consultas: cupos.length ? Math.round((cupos.reduce((a, x) => a + x.relacionadas, 0) / cupos.length) * 10) / 10 : null };

  // --- Redes: cada video con sus métricas y los chats nuevos en las 48 h siguientes (contra la base diaria)
  const baseDia = convs.filter((c) => c.primer_ts >= desde).length / Math.max(14, dias);
  // Asociación exploratoria, no atribución causal: cada chat se asocia como máximo al reel más reciente
  // anterior a su primer contacto, dentro de 48 h. Las publicaciones sin ventana completa quedan pendientes.
  const igMaduros = ig.filter((p) => p.ts + 48 * H <= ahora);
  const videoChats = new Map(igMaduros.map((p) => [p.id, []]));
  for (const c of convs) {
    const elegible = igMaduros.filter((p) => c.primer_ts > p.ts && c.primer_ts < p.ts + 48 * H).sort((a, b) => b.ts - a.ts)[0];
    if (elegible) videoChats.get(elegible.id)?.push(c);
  }
  const videos = ig.map((p) => {
    const maduro = p.ts + 48 * H <= ahora, chats = maduro ? (videoChats.get(p.id) || []) : [];
    const n48 = maduro ? convs.filter((c) => c.primer_ts > p.ts && c.primer_ts < p.ts + 48 * H).length : null;
    return { fecha: fecha(p.ts), gancho: corto(p.gancho, 70), texto: corto(p.texto, 90), formato: p.formato || "?", alcance: p.alcance, vistas: p.vistas, guardados: p.guardados, compartidos: p.compartidos, seg_vistos: p.tiempo_ms ? Math.round(p.tiempo_ms / 1000) : null, maduro, chats_48h: n48,
      chats_asociados: chats.length, chats_ab: chats.filter((c) => c.perfil === "A" || c.perfil === "B").length, cotizados_asociados: chats.filter((c) => (cotTodas[c.conv] || []).some((t) => t >= p.ts && t < p.ts + 48 * H)).length,
      ventas_confirmadas_asociadas: chats.filter((c) => ventasCargadas.some((v) => v.conv === c.conv && v.ts >= c.primer_ts)).length, chats_sobre_base_48h: n48 == null ? null : Math.max(0, Math.round(n48 - baseDia * 2)) };
  });
  const origen = {}, canales = {};
  for (const c of convs) if (c.primer_ts >= s14) {
    const k = c.origen || "sin dato"; origen[k] = (origen[k] || 0) + 1;
    const x = canales[k] || (canales[k] = { origen: k, chats: 0, ab: 0, cotizados: 0, ventas: 0, ventas_confirmadas: 0 });
    x.chats++; if (c.perfil === "A" || c.perfil === "B") x.ab++;
    if ((cotTodas[c.conv] || []).some((t) => t >= s14)) x.cotizados++;
    if (ventaTs[c.conv] >= s14) x.ventas++;
    if (cargada.has(c.conv) && ventaTs[c.conv] >= s14) x.ventas_confirmadas++;
  }
  const canalesFunnel = Object.values(canales).sort((a, b) => b.chats - a.chats);
  const chats48 = (ts) => convs.filter((c) => c.primer_ts > ts && c.primer_ts < ts + 48 * H).length;
  const virales = vir.map((v) => ({ fecha: fecha(v.ts), autor: v.autor, link: v.link, texto: corto(v.texto, 140), vistas: v.vistas, compartidos: v.compartidos, guardados: v.guardados, seguidores: v.seguidores, veces: v.seguidores ? Math.round(v.vistas / v.seguidores) : null, fuente: v.fuente, guion: corto(v.guion, 420) }));
  const redes = { videos, virales, tiktok: tt.map((p) => ({ fecha: fecha(p.ts), texto: corto(p.texto, 80), vistas: p.vistas, compartidos: p.compartidos, guardados: p.guardados, chats_48h: chats48(p.ts), guion: corto(p.guion, 420) })), origen_14d: origen, canales_14d: canalesFunnel,
    videos_maduros: igMaduros.length, chats_ab_asociados: videos.reduce((a, v) => a + v.chats_ab, 0), cotizados_asociados: videos.reduce((a, v) => a + v.cotizados_asociados, 0), ventas_confirmadas_asociadas: videos.reduce((a, v) => a + v.ventas_confirmadas_asociadas, 0),
    consultas_por_video: igMaduros.length ? Math.round((videos.reduce((a, v) => a + v.chats_asociados, 0) / igMaduros.length) * 10) / 10 : null, base_diaria: Math.round(baseDia * 10) / 10, referencias: refs.map((r) => ({ fecha: fecha(r.ts), red: r.nicho, que_pasa: corto(r.que_pasa, 120), por_que: corto(r.por_que, 100) })) };

  // --- Ventas con detalle (30 días) y las que están en el chat pero no cargadas
  const ventas = { cargadas: ventasCargadas.map((v) => ({ fecha: fecha(v.ts), nombre: v.nombre, producto: corto(v.producto, 40), monto: v.monto, moneda: v.moneda, ganancia: v.ganancia, linea: v.linea })),
    movimientos_clientes_anteriores: movimientos.slice(0, 12),
    detectadas_sin_cargar: Object.entries(ventaTs).filter(([conv]) => !cargada.has(conv) && porConv[conv]).map(([conv, ts]) => ({ fecha: fecha(ts), conv, evidencia: evidencia[conv] || "", nombre: porConv[conv].nombre || "sin nombre", producto: corto(porConv[conv].producto, 40), perfil: porConv[conv].perfil || "?", usd: porConv[conv].presup_usd || null })).slice(0, 12) };

  // --- Equipo (7 días)
  const equipo = {}; for (const e of eq) { const o = equipo[e.persona] || (equipo[e.persona] = { chats: 0, mensajes: 0 }); o.chats += e.chats; o.mensajes += e.mensajes; }
  let ml = null; try { ml = mlRaw ? JSON.parse(mlRaw) : null; } catch {}
  if (ml) ml.recomendaciones = recomendarML(mlHist, mlFb, ahora);
  const ideas = { podadas: ideasPrev.filter((i) => i.estado === "podada").slice(0, 10).map((i) => corto(i.texto, 100) + (i.nota ? ` (${corto(i.nota, 60)})` : "")), utiles: ideasPrev.filter((i) => i.estado === "util" || i.estado === "hecha").slice(0, 8).map((i) => corto(i.texto, 140)), descartadas: ideasPrev.filter((i) => i.estado === "descartada").slice(0, 10).map((i) => corto(i.texto, 110) + (i.nota ? ` (motivo: ${corto(i.nota, 80)})` : "")), abiertas: ideasPrev.filter((i) => i.estado === "nueva").slice(0, 12).map((i) => corto(i.texto, 110)) };
  let web = null; try { const w = webRaw ? JSON.parse(webRaw) : null; if (w?.texto) web = { dia: w.dia, dias: w.dias, texto: w.texto, avisos: w.avisos || [] }; } catch {}
  const campana = contarCampana(msgs7, Object.fromEntries(convs.map((c) => [c.conv, c.primer_ts])));
  const familias = contarFamilias(msgs7, coms7);
  redes.historial_90d = resumenReels(ig90);
  const planilla = await resumenPlanilla(env).catch(() => null);
  return { hoy, generado: ahora, lector, campana, familias, planilla, web, ideas, esperando_total: esperando, embudo, perfiles, respuesta, pendientes, cotizaciones, seguimientos, prospeccion, productos, cupos: cuposR, redes, ventas, equipo, memoria: mem.map((m) => ({ tipo: m.tipo, texto: corto(m.texto, 160) })), ml, convs_30d: convs.length };
}

// Muestras de charlas reales (para que el agente de WhatsApp lea cómo hablamos, no solo los números)
export async function muestrasChats(env, h, { max = 12 } = {}) {
  const elegidos = [];
  const add = (lista, n, tag) => { for (const x of lista.slice(0, n)) if (x.conv && !elegidos.some((e) => e.conv === x.conv)) elegidos.push({ conv: x.conv, nombre: x.nombre, tag }); };
  add(h.cotizaciones.sin_resp_lista, 5, "cotizado sin respuesta");
  add(h.pendientes, 3, "pregunta sin responder");
  add(h.ventas.detectadas_sin_cargar, 2, "compró");
  const perdidos = await todas(env, "SELECT conv, nombre, motivo FROM w_conv WHERE etapa='perdido' AND grupo=0 ORDER BY COALESCE(cierre_ts, ult_ts) DESC LIMIT 4");
  add(perdidos.map((p) => ({ ...p, nombre: (p.nombre || "sin nombre") + (p.motivo ? " (motivo: " + p.motivo + ")" : "") })), 3, "perdido");
  const out = [];
  for (const e of elegidos.slice(0, max)) {
    const ms = (await todas(env, "SELECT yo, texto, ts FROM w_msg WHERE conv=? AND COALESCE(texto,'')<>'' ORDER BY ts DESC LIMIT 14", e.conv)).reverse();
    out.push(`### ${e.tag.toUpperCase()} · ${e.nombre || "sin nombre"} (+${e.conv})\n` + ms.map((m) => `${fecha(m.ts)} ${m.yo ? (esBotTexto(m.texto) ? "BOT" : "NOSOTROS") : "CLIENTE"}: ${corto(m.texto, 180)}`).join("\n"));
  }
  return out.join("\n\n");
}

// Los hechos en texto compacto (lo que lee cada agente)
export function textoHechos(h, partes = ["embudo", "whatsapp", "redes", "productos", "web"]) {
  const L = [];
  if (h.lector?.caido) L.push(`ATENCIÓN: ${avisoLector(h.lector).toUpperCase()} (hace ${Math.round(h.lector.horas)} h que no entra ningún mensaje). Los chats, cotizaciones, seguimientos, ventas detectadas, palabras clave y orígenes desde esa hora NO son reales: son lo que el lector no vio. No saques conclusiones de chats ni de ventas, no digas que bajaron las consultas, no propongas hipótesis con esas métricas. Empezá tu resumen con "${avisoLector(h.lector)}". Redes (vistas, guardados, compartidos) y la web sí se pueden leer.`);
  else { const c = cruzaCaida(h.lector?.caidas, (h.generado || Date.now()) - 14 * DIA, h.generado || Date.now()); if (c) L.push(`OJO: la lectura de WhatsApp estuvo caída del ${fechaHora(c.desde)} al ${fechaHora(c.hasta)}: los chats y ventas de esos días están incompletos; no los compares contra otros días.`); }
  const e = h.embudo;
  if (partes.includes("embudo")) {
    L.push(textoPlan(h, medir));
    L.push(textoPlanilla(h.planilla));
    L.push(`EMBUDO 7 DÍAS: ${e.v7.nuevos} chats nuevos → ${e.v7.cotizados} cotizados (${e.v7.cot_pct}%) → ${e.v7.ventas} ventas (${e.v7.ventas_confirmadas ?? 0} CONFIRMADAS con el botón Vendido + ${e.v7.ventas - (e.v7.ventas_confirmadas ?? 0)} detectadas en el chat SIN CONFIRMAR; ${e.v7.venta_pct}% de los cotizados) · perdidos ${e.v7.perdidos} ${JSON.stringify(e.v7.motivos)}`);
    L.push(`7 DÍAS ANTERIORES: ${e.v7ant.nuevos} nuevos → ${e.v7ant.cotizados} cotizados → ${e.v7ant.ventas} ventas · 30 DÍAS: ${e.v30.nuevos} → ${e.v30.cotizados} → ${e.v30.ventas}`);
    L.push(`POR DÍA (nuevos/cotizados/ventas): ${e.por_dia.map((d) => `${d.dia} ${d.nuevos}/${d.cotizados}/${d.ventas}`).join(" · ")}`);
    L.push(`PERFILES chats nuevos 7d: ${JSON.stringify(h.perfiles.v7)} (A+B = ${h.perfiles.ab_pct}%) · 7d anteriores: ${JSON.stringify(h.perfiles.v7ant)}`);
    L.push(`EMBUDO POR PERFIL 7d (chats/cotizados/ventas detectadas o cargadas/ventas confirmadas): ${h.perfiles.embudo.map((x) => `${x.perfil} ${x.chats}/${x.cotizados}/${x.ventas}/${x.ventas_confirmadas}`).join(" · ") || "sin datos"}`);
    L.push(`VENTAS 30d cargadas: ${h.ventas.cargadas.map((v) => `${v.fecha} ${v.nombre} ${v.producto} ${v.moneda} ${n0(v.monto)} (${v.linea})`).join(" · ") || "ninguna"}`);
    L.push(`VENTAS DETECTADAS EN EL CHAT, SIN CONFIRMAR (primera señal de pago de un cliente nuevo o recién cotizado; son POSIBLES ventas: no las des por hechas, pedile a Manuel que las confirme o las descarte en el panel): ${h.ventas.detectadas_sin_cargar.map((v) => `${v.fecha} ${v.nombre} (+${v.conv}) ${v.producto} perfil ${v.perfil}${v.usd ? " ~USD " + v.usd : ""}${v.evidencia ? ` · señal: "${v.evidencia}"` : ""}`).join(" · ") || "ninguna"}`);
    if (h.ventas.movimientos_clientes_anteriores?.length) L.push(`PAGOS O COMPROBANTES DE CLIENTES QUE YA HABÍAN COMPRADO ANTES (saldos, envíos, recompras sin confirmar: NO son ventas nuevas y NO cuentan en el embudo): ${h.ventas.movimientos_clientes_anteriores.map((m) => `${m.fecha} ${m.nombre} (+${m.conv}), su primera compra fue el ${m.primera}`).join(" · ")}`);
    L.push(`EQUIPO 7d (chats contestados): ${JSON.stringify(h.equipo)}`);
  }
  if (partes.includes("whatsapp")) {
    const r = h.respuesta;
    L.push(`VELOCIDAD HUMANA 7d (sin contar el bot): mediana primera respuesta ${r.p50 ?? "-"} min · p90 ${r.p90 ?? "-"} min · ${r.mas_1h_pct}% tardó más de 1 h · ${r.mas_12h} esperaron más de 12 h (${r.n} charlas)`);
    L.push(`CHATS PENDIENTES DE VERDAD (cliente con una pregunta o pedido concreto sin respuesta hace más de 24 h; sin proveedores, sin cierres tipo gracias/ok/dale y sin los que la IA marcó que no necesitan respuesta): ${h.pendientes.length}. Es el ÚNICO número de pendientes que podés usar. NO existe otro total de pendientes: no hables de "${h.esperando_total ?? "-"} chats pendientes" ni sumes chats donde el último mensaje del cliente es un cierre.`);
    L.push(`PREGUNTAS SIN RESPONDER hace más de 24 h (${h.pendientes.length}; primero perfil A y B): ${h.pendientes.slice(0, 18).map((p) => `${p.nombre} (+${p.conv}) perfil ${p.perfil} · ${p.producto} · hace ${p.horas} h: "${p.texto}"`).join(" | ") || "ninguna"}`);
    const c = h.cotizaciones;
    L.push(`COTIZACIONES: ${c.total_7d} en 7d; ${c.maduras} ya tuvieron 48 h para recibir respuesta; ${c.recientes_sin_madurar} todavía no maduraron y no se evalúan como silencio. De las maduras, ${c.sin_resp} siguen sin respuesta (${c.sin_resp_pct}%) · por perfil ${JSON.stringify(c.por_perfil)}`);
    L.push(`COTIZADOS SIN RESPUESTA (solo cotizaciones con 48 h cumplidas; los más recientes): ${c.sin_resp_lista.map((x) => `${x.nombre} (+${x.conv}) ${x.perfil} · ${x.producto}${x.usd ? " ~USD " + x.usd : ""} · hace ${x.hace_dias} d`).join(" | ") || "-"}`);
    const s = h.seguimientos;
    const M = s.M || { n: 0, resp_pct: 0, compro: 0 }, conPlan = s.A.n + s.B.n;
    L.push(`SEGUIMIENTOS 14d: ${s.total.n} enviados · ${s.total.resp} contestaron en 48 h (${s.total.resp_pct}%) · ${s.total.compro} compraron después.`);
    L.push(`  CON PLAN (${conPlan}; es lo único que sirve para comparar A contra B): PLAN A oferta concreta: ${s.A.n} enviados, ${s.A.resp_pct}% respuesta, ${s.A.compro} compras · PLAN B entender su negocio: ${s.B.n} enviados, ${s.B.resp_pct}% respuesta, ${s.B.compro} compras.${Math.min(s.A.n, s.B.n) < 15 ? " OJO: con menos de 15 por plan la diferencia todavía no dice nada; no declares ganador." : ""}`);
    L.push(`  MANDADOS A MANO, SIN PLAN (${M.n}): ${M.resp_pct}% respuesta, ${M.compro} compras. No los sumes a ningún plan.`);
    L.push(`  Por toque ${JSON.stringify(s.por_toque)} · por situación ${JSON.stringify(s.por_situacion)}${s.sin_mensaje ? ` · ${s.sin_mensaje} registrados sin que el lector haya visto el mensaje en el chat (la respuesta se midió desde la hora de registro)` : ""}`);
    const e = s.ejemplos || {}, ejs = [["PLAN A que SÍ contestaron", e.A_si], ["PLAN A que NO contestaron", e.A_no], ["PLAN B que SÍ contestaron", e.B_si], ["PLAN B que NO contestaron", e.B_no], ["A MANO que SÍ contestaron", e.M_si], ["A MANO que NO contestaron", e.M_no]].filter(([, l]) => l?.length);
    if (ejs.length) L.push(`  MENSAJES REALES DE SEGUIMIENTO (texto que salió): ${ejs.map(([t, l]) => `${t}: ${l.map((x) => `"${x}"`).join(" / ")}`).join(" · ")}`);
    if (s.textos_repetidos.length) L.push(`TEXTOS DE SEGUIMIENTO REPETIDOS: ${s.textos_repetidos.map((t) => `"${t.texto}" x${t.veces}`).join(" · ")}`);
    const p = h.prospeccion;
    L.push(`PROSPECCIÓN 7d: ${p.enviados_7d} enviados · ${p.respondieron_7d} respondieron (${p.resp_pct}%) · ${p.calientes_7d} calientes · por rubro ${JSON.stringify(p.por_rubro)}`);
    L.push(`CUPOS/OFERTAS EN GRUPOS 14d (consultas privadas nuevas en 72 h; base esperada ${h.cupos.lista[0]?.base_72h ?? "-"} sin cupo): ${h.cupos.lista.map((c) => `${c.fecha} "${c.texto}" → ${c.consultas_72h} consultas, ${c.relacionadas} del producto`).join(" | ") || "ningún cupo publicado"}`);
  }
  if (partes.includes("redes")) {
    const r = h.redes;
    L.push(`VIDEOS INSTAGRAM (asociación temporal, no prueba causal): cada chat se cuenta como máximo para el reel previo más reciente; la ventana debe completar 48 h. Base diaria ${r.base_diaria}; ${r.videos_maduros} videos maduros · ${r.chats_ab_asociados} chats A/B asociados · ${r.cotizados_asociados} cotizados · ${r.ventas_confirmadas_asociadas} ventas confirmadas. Detalle: ${r.videos.map((v) => `${v.fecha} [${v.formato}] gancho "${v.gancho}" · vistas ${n0(v.vistas)} · guardados ${n0(v.guardados)} · compartidos ${n0(v.compartidos)} · ${v.seg_vistos ?? "-"} s vistos · ventana ${v.maduro ? "completa" : "abierta"} · chats en 48 h ${v.chats_48h ?? "en curso"} · chats únicos asociados ${v.chats_asociados} (A/B ${v.chats_ab}, cotizados en esa ventana ${v.cotizados_asociados}, ventas confirmadas ${v.ventas_confirmadas_asociadas}, chats por encima de la base ${v.chats_sobre_base_48h ?? "-"})`).join(" | ") || "sin videos"}`);
    L.push(`TIKTOK (los mismos videos que Instagram; "guion" es lo que se dice en el video, transcripto): ${r.tiktok.map((t) => `${t.fecha} "${t.texto}" ${n0(t.vistas)} vistas · ${n0(t.compartidos)} compartidos · ${n0(t.guardados)} guardados · chats 48h ${t.chats_48h}${t.guion ? ` · GUION: ${t.guion}` : ""}`).join(" | ") || "sin datos"}`);
    const hi = r.historial_90d;
    if (hi?.reels) {
      L.push(`HISTORIAL PROPIO INSTAGRAM 90 DÍAS (${hi.reels} reels; mediana general ${n0(hi.mediana_vistas)} vistas). POR FORMATO (reels · mediana de vistas · % guardados y % compartidos sobre vistas, mediana por reel · mejor reel): ${hi.por_formato.map((f) => `${f.nombre} ${f.reels} · ${n0(f.mediana_vistas)} · ${f.guardados_pct ?? "-"}% · ${f.compartidos_pct ?? "-"}% · mejor ${f.mejor.fecha} "${f.mejor.texto}" ${n0(f.mejor.vistas)}`).join(" | ")}`);
      L.push(`VIRALES PROPIOS 90d (contra esto se compara cada video nuevo; "x" = veces la mediana general): ${hi.virales.map((v) => `${v.fecha} "${v.texto}" [${v.nombre}] ${n0(v.vistas)} vistas (${v.veces}x) · ${v.guardados_pct ?? "-"}% guardados · ${v.compartidos_pct ?? "-"}% compartidos`).join(" | ")}`);
    } else L.push("HISTORIAL PROPIO INSTAGRAM 90 DÍAS: sin reels leídos (revisar la sincronización de Instagram).");
    const fam = h.familias;
    if (fam) L.push(`PALABRAS PEDIDAS EN LOS CIERRES 7d (chats + comentarios de Instagram; TikTok no se lee): ${Object.entries(FAMILIAS).map(([k, f]) => `${f.que} ${fam.total[k] || 0} (${fam.chats[k] || 0} chats, ${fam.comentarios[k] || 0} comentarios)`).join(" · ")}`);
    L.push(`ORIGEN DE LOS CHATS NUEVOS 14d (lo que dijo el cliente): ${JSON.stringify(r.origen_14d)}`);
    L.push(`EMBUDO POR ORIGEN 14d (origen registrado en el chat; chats/A-B/cotizados/ventas/confirmadas): ${r.canales_14d.map((x) => `${x.origen} ${x.chats}/${x.ab}/${x.cotizados}/${x.ventas}/${x.ventas_confirmadas}`).join(" · ") || "sin datos"}`);
    if (r.virales?.length) L.push(`VIRALES DE OTRAS CUENTAS (TikTok, leídos solos por hashtag o cuenta; "x seguidores" = cuántas veces superó a sus seguidores): ${r.virales.map((v) => `${v.fecha} @${v.autor} ${n0(v.vistas)} vistas${v.veces ? ` (${v.veces}x seguidores)` : ""} · ${n0(v.compartidos)} compartidos · ${n0(v.guardados)} guardados · ${v.fuente || ""} · "${v.texto}"${v.guion ? ` · DICE: ${v.guion}` : ""}`).join(" | ")}`);
    else L.push("VIRALES DE OTRAS CUENTAS: todavía no hay lectura (se leen solos los lunes; en el panel se puede pedir una lectura ahora y elegir hashtags y cuentas)");
    if (r.referencias.length) L.push(`VIDEOS VIRALES DE OTROS guardados como referencia: ${r.referencias.map((x) => `${x.fecha} ${x.red}: ${x.que_pasa} (${x.por_que})`).join(" | ")}`);
  }
  if (partes.includes("productos")) {
    L.push(`PRODUCTOS PEDIDOS 30d (consultas / cotizados / ventas / perdidos / de perfil A o B): ${h.productos.map((p) => `${p.ejemplo}: ${p.n}/${p.cotizados}/${p.ventas}/${p.perdidos}/${p.ab}`).join(" · ") || "-"}`);
    if (h.ml?.items?.length) {
      L.push(`MERCADO LIBRE (lectura pública desde la PC, ${fecha(h.ml.ts)}): ${h.ml.items.slice(0, 32).map((t) => `${t.palabra}${t.categoria && t.categoria !== "general" ? " [" + t.categoria + "]" : ""}${t.tipo ? " (" + t.tipo + ")" : ""}${t.resultados ? " · " + n0(t.resultados) + " publicaciones" : ""}${t.precio_min ? " · $" + n0(t.precio_min) + "-" + n0(t.precio_max) : ""}${t.vendidos ? " · contador visible: " + t.vendidos : ""}`).join(" | ")}`);
      const rec = h.ml.recomendaciones;
      if (rec) for (const [periodo, titulo] of [["dia", "SEÑAL PARA REVISAR HOY"], ["semana", "OPORTUNIDADES CON MÁS REPETICIÓN EN 7 DÍAS"], ["mes", "OPORTUNIDADES SOSTENIDAS EN 30 DÍAS"]]) {
        const lista = rec[periodo] || [];
        L.push(`${titulo} (ranking de señales observadas; NO equivale a unidades vendidas): ${lista.map((x) => `${x.palabra} · ${x.dias} días observada(s) · puesto promedio ${x.rank_promedio} · repetición ${x.confianza}${x.feedback ? ` · decisión del dueño: ${x.feedback}${x.nota ? " (" + x.nota + ")" : ""}` : ""}`).join(" | ") || "sin datos suficientes"}`);
      }
    }
    else L.push("MERCADO LIBRE: sin datos todavía (corre tendencias_ml.bat en la PC para tenerlos)");
  }
  if (partes.includes("web")) {
    if (h.web) L.push(`WEB (PostHog, foto del ${fecha(Date.parse(h.web.dia + "T12:00:00Z"))} de los últimos ${h.web.dias} días contra los ${h.web.dias} anteriores; se actualiza cada ${FOTO_CADA_DIAS} días). Es lo que hace la gente en la página antes de escribir: qué productos y categorías miran, qué buscan, a qué WhatsApp hacen clic y dónde se caen en el embudo de compra. Cruzalo con los chats y productos pedidos por WhatsApp:\n${h.web.texto}`);
    else L.push("WEB (PostHog): todavía no hay foto (se toma sola cada " + FOTO_CADA_DIAS + " días cuando están cargadas las claves de PostHog).");
  }
  if (h.ideas?.utiles?.length) L.push(`IDEAS QUE MANUEL MARCÓ COMO ÚTILES O YA HIZO (más en esa línea): ${h.ideas.utiles.join(" | ")}`);
  if (h.ideas?.podadas?.length) L.push(`IDEAS QUE LA MESA PODÓ SOLA POR GENÉRICAS, REPETIDAS O MENOS CONCRETAS (no repitas ese estilo): ${h.ideas.podadas.join(" | ")}`);
  if (h.ideas?.descartadas?.length) L.push(`IDEAS QUE MANUEL DESCARTÓ (no las repitas ni parecidas): ${h.ideas.descartadas.join(" | ")}`);
  if (h.ideas?.abiertas?.length) L.push(`IDEAS YA PROPUESTAS QUE TODAVÍA NO MIRÓ (no las repitas igual: proponé otras o mejoralas con un dato nuevo): ${h.ideas.abiertas.join(" | ")}`);
  if (h.memoria.length) L.push(`MEMORIA (decisiones y aprendizajes guardados): ${h.memoria.map((m) => `[${m.tipo}] ${m.texto}`).join(" · ")}`);
  return L.join("\n");
}

// ---------------------------------------------------------------------------
// AGENTES
const NEGOCIO = `"Te Importamos" (Rosario, Argentina): importación por encargo desde China (y Paraguay) para revendedores y comercios; cupos/compras grupales; catálogo propio en grupos de WhatsApp; cotizaciones a medida por link de Alibaba/1688. Cliente ideal: perfil A (vende o quiere vender en Mercado Libre con USD 1.000 a 3.000) y B (negocio que quiere abaratar costos). C es revendedor chico o curioso, D quiere una unidad, E no es cliente. Cómo se cotiza China: (FOB + flete + handling USD 30) x 1,30 + USD 80 de honorarios; seña 30%. El objetivo del dueño (Manuel) es UNO: vender más, de forma consistente y predecible. No está enamorado de ningún modelo: si los datos dicen que hay que cambiar el rumbo, hay que decirlo.`;
const REGLAS = `REGLAS:
- Usá SOLO los números y charlas de abajo. Nunca inventes clientes, cifras ni resultados. Cada hallazgo lleva su evidencia (nombre y número de cliente, o la cifra exacta).
- Si para afirmar algo te falta un dato, decí cuál y cómo medirlo: eso vale más que una opinión.
- Directo, español rioplatense con voseo, sin emojis, sin signos de apertura (¿ ¡), sin guiones largos. Manuel no tiene tiempo: primero lo importante.
- Las hipótesis son pocas (máximo 2 por corrida), concretas y medibles: una acción con responsable, una métrica de la lista y un vencimiento. La meta tiene que mejorar el valor base en la dirección correcta (subir o bajar según la métrica); no repitas métricas ya activas. Métricas posibles: ${Object.entries(METRICAS).map(([k, v]) => `${k} (${v.que}; ${v.mejor})`).join("; ")}.
- Vapers, pods y tabaco no existen para vos.`;
// Manuales: criterio de cada agente. Armados con lo que ya aprendió el negocio y con patrones de equipos de agentes públicos
// (analistas por área + debate con un crítico + un jefe que decide, como en TauricResearch/TradingAgents; roles con método
// propio, como en los repos de agentes de marketing y ventas). Son criterio para razonar, no datos: los datos son los HECHOS.
export const MANUAL = {
  comun: `MÉTODO (para todos):
- De lo general a lo particular: primero en qué etapa del embudo se pierde más (arriba: contenido y consultas; medio: atención y cotización; abajo: cierre), después por qué.
- Nunca una sola causa. Para cada conclusión escribí también la explicación contraria y descartala con un dato; si no podés descartarla, dejala como duda y decí qué habría que medir.
- Compará siempre contra algo: la semana anterior, la base diaria, el otro plan, el otro perfil. Un número solo no dice nada.
- Con menos de 5 casos no hay patrón: decí "pocos casos" y tratá el hallazgo como pista. Los seguimientos A/B requieren 15 casos por plan antes de declarar ganador.
- Cruzá con las otras áreas: una consulta viene de un contenido, pide un producto y termina (o no) en una venta. Seguí ese hilo completo.`,
  whatsapp: `CRITERIO DE VENTAS POR CHAT:
- Velocidad: el que pregunta y recibe respuesta en minutos sigue la charla; después de una hora la mayoría ya se fue a otra cosa. Mirá la demora humana, no la del bot.
- Calificar antes de cotizar: para qué lo quiere (revender, su negocio, uso propio), cantidad y presupuesto. Cotizarle a un perfil D o E es trabajo que no vuelve.
- Una cotización buena termina con un próximo paso y una pregunta concreta (seña, cantidad alternativa, fecha en que sale el pedido). "Cualquier cosa avisame" no es un próximo paso.
- Objeciones: precio total, mínimo, plazo, desconfianza, "lo pienso". Cada una pide otra respuesta. "Lo pienso" casi siempre es desconfianza o que no vio su margen.
- Lo que cierra con revendedores es mostrarles SU ganancia: costo puesto en Argentina contra el precio al que se vende acá.
- Para explicar por qué no se cierra: compará las charlas de los que compraron con las de los que no (quién era, qué se le dijo, cuánto tardamos, cómo se cotizó, qué objeción apareció).`,
  redes: `CRITERIO DE CONTENIDO:
- La métrica que importa es consultas de perfil A o B por video, no las vistas. Un video con pocas vistas que trae 3 chats de comerciantes vale más que uno de 100.000 que trae curiosos.
- Señales de intención: guardados y compartidos sobre vistas, comentarios pidiendo info, segundos vistos. Vistas solas son alcance.
- El primer segundo decide: un número, una pregunta o una imagen rara. Si el gancho no retiene, lo ven solo los seguidores.
- Un viral de otro se analiza en cuatro partes: gancho, desarrollo (qué muestra), giro u obstáculo, y pedido final. Se adapta la estructura a nuestro servicio, no se copia el tema.
- Un video "se despegó" cuando supera varias veces a los seguidores de la cuenta: esos son los que vale la pena estudiar, sean nuestros o de otros.
- Cada video nuevo se compara contra la mediana de SU formato y contra los virales propios de 90 días (HISTORIAL PROPIO): decí cuántas veces la mediana hizo y qué tiene o le falta del viral propio de ese formato (gancho, recorrido, cierre). Una recomendación de formato sale de la mediana y del % de guardados y compartidos, no de un solo video.
- Las recomendaciones son cortas y accionables (qué grabar, con qué gancho, qué cambiar del guion). Nada de informes largos.
- Lo que funcionó se repite mejorado; una serie se gasta, y cuando cae hay que cortarla.
- Cada idea para grabar lleva: a quién le habla (perfil), producto, gancho textual, qué se muestra y qué consulta debería traer.`,
  productos: `CRITERIO DE PRODUCTO:
- Un producto vale si junta: demanda repetida (varios lo piden), compradores A o B, ticket que deje ganancia y poco riesgo (ni réplicas de marca ni cosas que frena la aduana).
- En Mercado Libre la oportunidad es: muchas ventas del primero + pocas publicaciones o publicaciones flojas + precio que deja margen contra el costo puesto.
- Un cupo funciona cuando el producto ya es conocido por el grupo, el precio por unidad está claro, hay cantidad mínima baja y fecha de cierre. Si el mismo cupo antes vendió y ahora no, mirá: saturación (ya compraron los que querían), precio contra la vez anterior, horario y cuántos mensajes hubo ese día en el grupo.
- Lista de corte: lo que se pide mucho y nunca cierra consume tiempo de cotización. Decí cuáles dejar de cotizar.
- Para cada producto decí la vía: cupo en grupos, por encargo, stock propio con entrega inmediata o publicarlo en Mercado Libre.`,
  web: `CRITERIO DE LA WEB (lo que hace la gente en la página antes de escribir):
- La web muestra intención antes del chat: lo que buscan, miran y tocan es demanda que todavía no llegó al WhatsApp. Cruzalo siempre con lo que piden por WhatsApp y con lo que se vende.
- Producto muy buscado o muy clickeado a WhatsApp = demanda probada. Si además se pide por WhatsApp o se vendió, la acción es sacar un CUPO DE IMPORTACIÓN de ese producto (con precio por unidad, mínimo y fecha de cierre). Si se busca en la web pero NO llega al chat, el problema es la ficha o el precio: revisar la ficha del catálogo (foto, precio puesto, mínimo) y el botón de WhatsApp.
- Categoría más vista = el interés del público hoy. Decí cuál es y qué hacer con ella: combos o cupos de esa categoría, contenido de esa categoría en Redes, ponerla primera en el inicio y en el catálogo.
- Buscan algo que no está en el catálogo = producto a agregar (o a cotizar por encargo). Nombralo.
- Embudo de la tienda: decí en qué paso se cae más gente (visita, filtro, carrito, envío, compra) con el porcentaje, y el arreglo concreto de ESE paso.
- De dónde llega la gente: la fuente que más trae y la que más convierte (clics a WhatsApp). Si una fuente creció, decí qué contenido o campaña lo explica y si conviene empujarla.
- Clics a WhatsApp por producto o por destino: es el puente entre la web y las ventas; si suben los clics y no suben los chats o las ventas, el problema está en la atención, no en la web.
- Compará siempre contra los 14 días anteriores (los datos traen "antes N"). Con menos de 5 casos es una pista, no un patrón.
- Cada recomendación es una acción con nombre propio: "sacar cupo de importación de tarjetas NFC", "grabar 2 videos de la categoría TECNOLOGÍA", "agregar al catálogo X", "bajar el mínimo de Y", "publicar Z en Mercado Libre". Nada genérico.`,
};
const SALIDA = `Respondé SOLO JSON: {"resumen":"2 o 3 líneas con lo más importante","hallazgos":[{"titulo":"corto","detalle":"qué pasa y por qué importa para vender","evidencia":"nombres, números o cifras exactas"}],"hipotesis":[{"texto":"qué creemos","accion":"qué hacer esta semana y quién (Manuel, Sender, agente, Buko)","metrica":"nombre de la lista","meta":número,"dias":7}],"ideas":["máximo 2 ideas NUEVAS, solo si aportan un ángulo distinto a las abiertas. Puede repetirse el producto si cambia el gancho o la hipótesis creativa. Cada idea incluye perfil objetivo, producto, gancho textual, qué se muestra en pantalla, CTA y métrica de éxito; priorizá chats A/B, cotizaciones y ventas confirmadas. Si solo hay vistas o asociación temporal, aclaralo y no afirmes causalidad. Prohibidas las ideas genéricas y sin dato de respaldo. Si no hay una prueba concreta, devolvé lista vacía"],"para_manuel":["cosas que solo él puede decidir o hacer, máximo 3"]}`;

const PROMPTS = {
  whatsapp: (h, muestras) => `Sos el AGENTE DE WHATSAPP de la mesa de ${NEGOCIO}
Tu trabajo: explicar con evidencia por qué los chats no terminan en venta y qué cambiar. Mirá todo el recorrido: cuánto tardamos en contestar (humanos, no el bot), si quedan preguntas sin responder, cómo cotizamos (texto o solo archivo, con o sin próximo paso), qué objeciones aparecen (precio, margen, mínimo, plazo, desconfianza), si la propuesta de valor es coherente (lo que prometemos vs lo que decimos en el chat), qué seguimientos funcionan (plan A oferta concreta vs plan B entender el negocio), prospección y cupos. Fijate en los perfiles: a quién le cotizamos y quién compra.
${MANUAL.comun}
${MANUAL.whatsapp}
${REGLAS}
HECHOS (medidos por el código):
${textoHechos(h, ["embudo", "whatsapp"])}

CHARLAS REALES (muestra de hoy):
${muestras || "(sin muestras)"}

${SALIDA}`,
  redes: (h) => `Sos el AGENTE DE REDES de la mesa de ${NEGOCIO}
Tu trabajo: decir qué contenido trae CONSULTAS QUE COMPRAN, no solo vistas. Cruzá cada video con los chats nuevos de las 48 h siguientes, con los perfiles que llegan (A y B valen, D y E no) y con los productos que después se piden. Comparalo con lo que guardamos de videos virales de otros. Si las consultas bajaron, mirá qué cambió en el contenido. Proponé qué grabar la semana que viene (tema, gancho, producto, a quién le habla) con la razón medida. Leé los GUIONES (lo que se dice en cada video nuestro) y lo que DICEN los virales de otras cuentas: compará estructuras, no solo temas, y decí qué viral conviene adaptar y cómo.
${MANUAL.comun}
${MANUAL.redes}
${REGLAS}
HECHOS:
${textoHechos(h, ["embudo", "redes", "productos", "web"])}

${SALIDA}`,
  productos: (h) => `Sos el AGENTE DE PRODUCTOS de la mesa de ${NEGOCIO}
Tu trabajo: decir QUÉ VENDER y de qué forma. Fuentes: lo que la gente pide por WhatsApp (repetido, con perfil A o B, con cotización y venta), lo que se vendió, cómo rindieron los cupos en los grupos, los videos virales de otros, y las tendencias de Mercado Libre si están. Para cada producto que propongas decí la vía: cupo en grupos, importar por encargo, stockearlo nosotros (entrega inmediata) o publicarlo en Mercado Libre. Marcá productos a DEJAR de cotizar (los que se piden pero nunca cierran o son réplicas de marca/originales con riesgo de aduana). Si ves un producto que se vende mucho en Mercado Libre y las publicaciones son flojas, decilo: es una oportunidad.
${MANUAL.comun}
${MANUAL.productos}
${REGLAS}
HECHOS:
${textoHechos(h, ["embudo", "productos", "redes", "web"])}
CUPOS: ${h.cupos.lista.map((c) => `${c.fecha} "${c.texto}" → ${c.relacionadas} consultas del producto en 72 h`).join(" | ") || "sin cupos en 14 días"}

${SALIDA}`,
};

PROMPTS.web = (h) => `Sos el AGENTE DE LA WEB de la mesa de ${NEGOCIO}
Tu trabajo: leer lo que hace la gente en la página (PostHog: productos y categorías que miran, lo que buscan, los clics a WhatsApp, el embudo de la tienda y de dónde llegan) y convertirlo en un plan concreto para vender más. Cruzá cada dato con lo que se pide y se vende por WhatsApp y con lo que hacen Redes y Productos. Para cada hallazgo decí qué hacer, quién y por qué, con el número.
${MANUAL.comun}
${MANUAL.web}
${REGLAS}
HECHOS:
${textoHechos(h, ["web", "embudo", "productos", "redes"])}

${SALIDA.slice(0, -1)}
Agregá en ese mismo JSON, antes de cerrar la llave: "plan":[{"accion":"acción concreta con nombre propio (ej: sacar cupo de importación de tarjetas NFC)","tipo":"cupo|contenido|catalogo|precio|web|mercadolibre|atencion","quien":"Manuel|Sender|Buko|el agente","por_que":"el dato de la web y el cruce con WhatsApp o ventas, con números"}] (de 3 a 8, ordenado por impacto en ventas) y "como_seguir":"texto detallado (8 a 15 líneas) de cómo seguir estas dos semanas, en orden, como se lo explicarías a Manuel"}`;

const normIdea = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
async function guardarIdeas(env, dia, agente, lista) {
  const previas = (await todas(env, "SELECT texto FROM mesa_ideas ORDER BY ts DESC LIMIT 120")).map((x) => normIdea(x.texto));
  const ops = [];
  for (const t of lista) { const k = normIdea(t); if (k.length < 12 || previas.some((p) => p === k || parecidas(p, k))) continue; previas.push(k); ops.push(env.DB.prepare("INSERT INTO mesa_ideas (id, ts, dia, agente, texto, estado) VALUES (?,?,?,?,?,'nueva')").bind(`i:${Date.now()}:${agente}:${ops.length}:${Math.random().toString(36).slice(2, 6)}`, Date.now(), dia, agente, corto(t, 400))); }
  if (ops.length) await env.DB.batch(ops);
  return ops.length;
}
async function correrAgente(env, iaJSON, nombre, h, extra, opts) {
  const aviso = avisoLector(h.lector);
  // Sin lectura no hay nada que el agente de WhatsApp pueda medir: una línea y no se gasta IA
  const r = aviso && nombre === "whatsapp" ? { resumen: `${aviso}: sin datos de chats, cotizaciones ni ventas; no hay informe hasta que se revincule el 805.`, hallazgos: [], hipotesis: [], ideas: [] }
    : await iaJSON(env, PROMPTS[nombre](h, extra), opts).catch(() => null);
  if (aviso && r && typeof r === "object" && !String(r.resumen || "").startsWith(aviso)) r.resumen = `${aviso}. ${r.resumen || ""}`.trim();
  const datos = r && typeof r === "object" ? { resumen: corto(r.resumen, 600), hallazgos: (r.hallazgos || []).slice(0, 7).map((x) => ({ titulo: corto(x.titulo, 90), detalle: corto(x.detalle, 500), evidencia: corto(x.evidencia, 300) })), hipotesis: (r.hipotesis || []).filter((x) => METRICAS[x.metrica]).slice(0, 2).map((x) => ({ texto: corto(x.texto, 240), accion: corto(x.accion, 240), metrica: x.metrica, meta: +x.meta, dias: Math.min(30, Math.max(3, +x.dias || 7)) })), ideas: (r.ideas || []).slice(0, 5).map((x) => corto(x, 400)), para_manuel: (r.para_manuel || []).slice(0, 3).map((x) => corto(x, 240)),
    ...(nombre === "web" ? { plan: (Array.isArray(r.plan) ? r.plan : []).slice(0, 8).filter((x) => x?.accion).map((x) => ({ accion: corto(x.accion, 200), tipo: corto(x.tipo, 20), quien: corto(x.quien, 40), por_que: corto(x.por_que, 300) })), como_seguir: corto(r.como_seguir, 2500), foto: h.web?.dia || "" } : {}) } : null;
  if (datos?.ideas?.length) await guardarIdeas(env, h.hoy, nombre, datos.ideas).catch(() => {});
  const texto = datos ? [datos.resumen, ...datos.hallazgos.map((x) => `- ${x.titulo}: ${x.detalle} (${x.evidencia})`)].join("\n") : "La IA no respondió (sin cupo). Se reintenta en la próxima corrida.";
  await env.DB.prepare("INSERT INTO mesa_informes (id, ts, dia, agente, datos, texto) VALUES (?,?,?,?,?,?)").bind(`${nombre}:${Date.now()}`, Date.now(), h.hoy, nombre, JSON.stringify(datos || {}), texto).run().catch(() => {});
  return datos;
}

// ---------------------------------------------------------------------------
// HIPÓTESIS: las métricas son ventanas móviles; se evalúan al vencimiento, nunca por un cruce transitorio.
async function crearHipotesis(env, h, agente, lista) {
  const activas = await todas(env, "SELECT id, texto, metrica FROM mesa_hip WHERE estado='activa' AND agente<>'plan'");   // el plan semanal no ocupa lugar de los agentes
  const ops = [];
  const metricasNuevas = new Set();
  for (const x of lista || []) {
    if (activas.length + ops.length >= 4 || !METRICAS[x.metrica] || !Number.isFinite(+x.meta)) continue;
    if (h.lector?.caido && dependeWhatsApp(x.metrica)) continue;   // con la lectura caída la base sería falsa
    if (activas.some((a) => a.metrica === x.metrica) || metricasNuevas.has(x.metrica)) continue;
    if (activas.some((a) => a.texto.toLowerCase().slice(0, 40) === String(x.texto).toLowerCase().slice(0, 40))) continue;
    const base = medir(h, x.metrica); if (base == null) continue;
    const sentido = METRICAS[x.metrica].mejor;
    if ((sentido === "sube" && +x.meta <= base) || (sentido === "baja" && +x.meta >= base)) continue;
    const vence = diaAR(Date.now() + (x.dias || 7) * DIA);
    ops.push(env.DB.prepare("INSERT INTO mesa_hip (id, ts, dia, agente, texto, accion, metrica, base, meta, vence, estado, actual, resultado, verificado) VALUES (?,?,?,?,?,?,?,?,?,?,'activa',?,NULL,0)")
      .bind(`h:${Date.now()}:${agente}:${ops.length}:${Math.random().toString(36).slice(2, 6)}`, Date.now(), h.hoy, agente, x.texto, x.accion, x.metrica, base, x.meta, vence, base));
    metricasNuevas.add(x.metrica);
  }
  if (ops.length) await env.DB.batch(ops);
  return ops.length;
}
export async function verificarHipotesis(env, h) {
  await corregirHipotesisCaida(env).catch((e) => console.log("hip caida", e?.message || e));
  const activas = await todas(env, "SELECT * FROM mesa_hip WHERE estado='activa'");
  const ops = [], cerradas = [];
  const ahora = h.generado || Date.now();
  for (const x of activas) {
    const def = METRICAS[x.metrica], vencida = x.vence <= h.hoy;
    // Lectura caída ahora, o caída durante el período de la hipótesis: no se mide (ni cumplida ni fallida)
    const caida = dependeWhatsApp(x.metrica) ? (h.lector?.caido ? { desde: h.lector.desde, hasta: null } : cruzaCaida(h.lector?.caidas, x.ts || 0, ahora)) : null;
    if (caida) {
      if (!vencida) { ops.push(env.DB.prepare("UPDATE mesa_hip SET verificado=? WHERE id=?").bind(Date.now(), x.id)); continue; }
      const resultado = `Sin datos: ${x.metrica} no se evaluó porque la lectura de WhatsApp estuvo caída ${caida.hasta ? `del ${fechaHora(caida.desde)} al ${fechaHora(caida.hasta)}` : `desde ${fechaHora(caida.desde)}`}`;
      ops.push(env.DB.prepare("UPDATE mesa_hip SET estado='sin_datos', resultado=?, verificado=? WHERE id=?").bind(resultado, Date.now(), x.id));
      cerradas.push({ ...x, actual: null, estado: "sin_datos", resultado });
      continue;
    }
    const actual = medir(h, x.metrica);
    const muestra = def?.muestra ? def.muestra(h) : 0;
    const evaluable = vencida && actual != null && muestra >= (def?.minimo || 5);
    const llego = evaluable && (def.mejor === "baja" ? actual <= x.meta : actual >= x.meta);
    let estado = "activa", resultado = null;
    if (llego) { estado = "cumplida"; resultado = `${x.metrica} pasó de ${x.base ?? "-"} a ${actual} (meta ${x.meta})`; }
    else if (vencida && evaluable) { estado = "fallida"; resultado = `${x.metrica} quedó en ${actual} (base ${x.base ?? "-"}, meta ${x.meta}, muestra ${muestra})`; }
    else if (vencida) { estado = "sin_datos"; resultado = `No se pudo evaluar ${x.metrica}: valor ${actual ?? "sin dato"}, muestra ${muestra}; se requieren al menos ${def?.minimo || 5} casos`; }
    ops.push(env.DB.prepare("UPDATE mesa_hip SET actual=?, estado=?, resultado=COALESCE(?, resultado), verificado=? WHERE id=?").bind(actual, estado, resultado, Date.now(), x.id));
    if (estado !== "activa") cerradas.push({ ...x, actual, estado, resultado });
  }
  if (ops.length) await env.DB.batch(ops);
  // Lo verificado queda en la memoria compartida con el agente: es lo que aprendió la mesa
  for (const c of cerradas) await env.DB.prepare("INSERT INTO ag_mem (ts, tipo, texto) VALUES (?,?,?)").bind(Date.now(), "aprendizaje", `Hipótesis ${c.estado}: "${corto(c.texto, 120)}" → ${c.resultado}`).run().catch(() => {});
  return cerradas;
}

// ---------------------------------------------------------------------------
// DISCUSIÓN: los agentes se contestan entre sí y un crítico ataca la conclusión más floja, antes de que el integrador decida.
// (Una sola llamada a la IA: cada agente habla solo desde su informe.)
const AGENTES = { whatsapp: "WhatsApp", redes: "Redes", productos: "Productos", web: "Web", critico: "Crítico", integrador: "Integrador", mesa: "Mesa", todos: "todos" };
async function discutir(env, iaJSON, h, informes, opts) {
  const compacto = (d) => d ? { resumen: d.resumen, hallazgos: d.hallazgos.map((x) => `${x.titulo}: ${corto(x.detalle, 220)} [${corto(x.evidencia, 140)}]`), ideas: d.ideas } : "sin informe";
  const prompt = `DISCUSIÓN DE LA MESA de ${NEGOCIO}
Abajo están los informes de hoy de los agentes${informes.web ? " (también el de la WEB: lo que hace la gente en la página)" : ""}. Escribí la discusión entre ellos, en turnos cortos (2 a 4 líneas cada uno), como una reunión de equipo que busca la verdad y no quedar bien:
- Cada agente habla SOLO desde los datos de su informe y de los hechos. Nadie inventa números.
- Tiene que haber al menos un cruce Redes con WhatsApp (qué contenido trajo qué tipo de consulta y qué pasó después con esas consultas) y uno WhatsApp con Productos (qué se pide, qué se cotiza y qué cierra).${informes.web ? "\n- La WEB tiene que cruzarse con Productos (lo que buscan y miran en la página contra lo que piden y compran por WhatsApp: ¿coincide? ¿hay demanda en la web que no llega al chat?) y con Redes (de dónde llega la gente y qué contenido la trae). Si la Web propone un cupo, Productos dice si conviene y WhatsApp si esa demanda cierra." : ""}
- Si un agente dice algo que los datos de otro contradicen o matizan, ese otro lo marca con el dato.
- El CRÍTICO entra una o dos veces: ataca la conclusión más floja (pocos casos, otra explicación posible, correlación que no es causa) y pide el dato que la confirmaría.
- Máximo ${informes.web ? 10 : 8} turnos. Terminá con los acuerdos, los desacuerdos que quedan abiertos y lo que falta medir para cerrarlos.
- Español rioplatense con voseo, sin emojis, sin signos de apertura, sin guiones largos. Vapers, pods y tabaco no existen.
${MANUAL.comun}
INFORME WHATSAPP: ${JSON.stringify(compacto(informes.whatsapp))}
INFORME REDES: ${JSON.stringify(compacto(informes.redes))}
INFORME PRODUCTOS: ${JSON.stringify(compacto(informes.productos))}
${informes.web ? `INFORME WEB: ${JSON.stringify({ ...compacto(informes.web), plan: (informes.web.plan || []).map((x) => `${x.accion} (${x.por_que})`) })}\n` : ""}HECHOS: ${textoHechos(h, ["embudo"])}
Respondé SOLO JSON: {"turnos":[{"agente":"whatsapp|redes|productos|${informes.web ? "web|" : ""}critico","a":"whatsapp|redes|productos|${informes.web ? "web|" : ""}todos","texto":""}],"acuerdos":[""],"desacuerdos":[""],"falta_medir":[""]}`;
  const r = await iaJSON(env, prompt, opts).catch(() => null);
  if (!r || !Array.isArray(r.turnos) || !r.turnos.length) return null;
  const lista = (x, n) => (Array.isArray(x) ? x : []).slice(0, n).map((t) => corto(t, 260)).filter(Boolean);
  const datos = { turnos: r.turnos.slice(0, informes.web ? 10 : 8).filter((t) => t?.texto).map((t) => ({ agente: AGENTES[t.agente] && !["todos", "mesa", "integrador"].includes(t.agente) ? t.agente : "critico", a: AGENTES[t.a] ? t.a : "todos", texto: corto(t.texto, 520) })), acuerdos: lista(r.acuerdos, 4), desacuerdos: lista(r.desacuerdos, 4), falta_medir: lista(r.falta_medir, 4) };
  const texto = datos.turnos.map((t) => `${AGENTES[t.agente]} a ${AGENTES[t.a]}: ${t.texto}`).join("\n");
  await env.DB.prepare("INSERT INTO mesa_informes (id, ts, dia, agente, datos, texto) VALUES (?,?,?,?,?,?)").bind(`debate:${Date.now()}`, Date.now(), h.hoy, "debate", JSON.stringify(datos), texto).run().catch(() => {});
  return datos;
}

// ---------------------------------------------------------------------------
// INTEGRADOR: cruza los tres informes, la discusión, lo verificado y la memoria; decide y escribe el mensaje para Manuel
async function integrar(env, iaJSON, h, informes, cerradas, opts, debate = null) {
  const activas = await todas(env, "SELECT texto, accion, metrica, base, actual, meta, vence FROM mesa_hip WHERE estado='activa'");
  const previas = await todas(env, "SELECT texto FROM mesa_informes WHERE agente='integrador' ORDER BY ts DESC LIMIT 2");
  const prompt = `Sos el INTEGRADOR de la mesa de ${NEGOCIO}
Tenés los informes de hoy de los agentes (WhatsApp, Redes, Productos${informes.web ? " y Web, que lee lo que hace la gente en la página" : ""}), las hipótesis en curso con su avance medido, las que se cerraron hoy y la memoria. Tu trabajo:
1) LECTURA: qué pasó en el embudo, por etapa (arriba: contenido y consultas; medio: atención y cotización; abajo: cierre), con los números. Dónde se pierde más.
2) DECISIONES: máximo 3, ordenadas por impacto en ventas, cada una con quién la hace (Manuel, Sender, el agente, Buko) y el dato que la justifica. No repitas lo que ya decidiste en las lecturas anteriores salvo que haya un dato nuevo.
3) HIPÓTESIS: máximo 2 nuevas (podés tomar las de los agentes). Nada de hipótesis si ya hay 4 activas; no dupliques métricas que ya tengan prueba en curso.
4) CAMBIO DE RUMBO: solo si los datos lo justifican, decilo sin vueltas (qué dejar de hacer, qué empezar). Si no, "".
5) MENSAJE: lo que le mandás a Manuel por Telegram, máximo 900 caracteres, 4 a 6 líneas, lo más importante primero, cada línea con un número o un nombre. Sin saludos.
${REGLAS}
${h.lector?.caido ? `${avisoLector(h.lector).toUpperCase()}: no hay datos de chats ni de ventas desde esa hora. La LECTURA y el MENSAJE empiezan con "${avisoLector(h.lector)}". No saques conclusiones de chats, cotizaciones, seguimientos ni ventas, y no digas que el negocio bajó: faltan datos. La primera decisión es revincular el lector del 805 (Manuel, desde el celular). Las demás, solo de redes, web o productos.\n` : ""}INFORMES DE HOY:
WHATSAPP: ${JSON.stringify(informes.whatsapp || "sin informe")}
REDES: ${JSON.stringify(informes.redes || "sin informe")}
PRODUCTOS: ${JSON.stringify(informes.productos || "sin informe")}
${informes.web ? `WEB: ${JSON.stringify(informes.web)}\n` : ""}DISCUSIÓN ENTRE LOS AGENTES (tenela en cuenta: lo que quedó en desacuerdo no lo des por cierto; lo que falta medir puede ser una decisión): ${debate ? JSON.stringify({ turnos: debate.turnos.map((t) => `${AGENTES[t.agente]}: ${t.texto}`), acuerdos: debate.acuerdos, desacuerdos: debate.desacuerdos, falta_medir: debate.falta_medir }) : "no hubo"}
HIPÓTESIS ACTIVAS (medidas hoy): ${JSON.stringify(activas) || "ninguna"}
CERRADAS HOY: ${cerradas.map((c) => `${c.estado.toUpperCase()}: ${c.texto} → ${c.resultado}`).join(" | ") || "ninguna"}
LECTURAS ANTERIORES (no las repitas): ${previas.map((p) => corto(p.texto, 500)).join(" || ") || "ninguna"}
EMBUDO: ${textoHechos(h, ["embudo"])}
${textoHechos(h, ["web"])}
Respondé SOLO JSON: {"lectura":"...","decisiones":[{"que":"","quien":"","por_que":""}],"hipotesis":[{"texto":"","accion":"","metrica":"","meta":número,"dias":7}],"cambio_rumbo":"","mensaje":"..."}`;
  const r = await iaJSON(env, prompt, opts).catch(() => null);
  if (!r || typeof r !== "object") return null;
  const aviso = avisoLector(h.lector);
  if (aviso) for (const k of ["lectura", "mensaje"]) if (!String(r[k] || "").startsWith(aviso)) r[k] = `${aviso}. ${r[k] || ""}`.trim();
  const datos = { lectura: corto(r.lectura, 1500), decisiones: (r.decisiones || []).slice(0, 3).map((d) => ({ que: corto(d.que, 240), quien: corto(d.quien, 40), por_que: corto(d.por_que, 240) })), hipotesis: (r.hipotesis || []).filter((x) => METRICAS[x.metrica]).slice(0, 2).map((x) => ({ texto: corto(x.texto, 240), accion: corto(x.accion, 240), metrica: x.metrica, meta: +x.meta, dias: Math.min(30, Math.max(3, +x.dias || 7)) })), cambio_rumbo: corto(r.cambio_rumbo, 600), mensaje: corto(r.mensaje, 900) };
  const texto = [datos.lectura, ...datos.decisiones.map((d, i) => `${i + 1}. ${d.que} (${d.quien}: ${d.por_que})`), datos.cambio_rumbo ? "CAMBIO DE RUMBO: " + datos.cambio_rumbo : ""].filter(Boolean).join("\n");
  await env.DB.prepare("INSERT INTO mesa_informes (id, ts, dia, agente, datos, texto) VALUES (?,?,?,?,?,?)").bind(`integrador:${Date.now()}`, Date.now(), h.hoy, "integrador", JSON.stringify(datos), texto).run().catch(() => {});
  await crearHipotesis(env, h, "integrador", datos.hipotesis);
  return datos;
}

// Aviso al dueño: por WhatsApp (el 805 le escribe a ADMIN_PHONE) y por Telegram si está configurado. En las simulaciones se captura en env.__captura.
async function avisarTelegram(env, texto, avisar = null) {
  const chat = env.TELEGRAM_CHAT || (await kvGet(env, "telegram_chat"));
  if (!texto) return false;
  if (env.__captura) { env.__captura.push(texto); return true; }
  let ok = false;
  if (avisar) ok = await avisar(env, texto).then(() => true).catch(() => false);
  if (!env.TELEGRAM_TOKEN || !chat) return ok;
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: chat, text: String(texto).slice(0, 4000), disable_web_page_preview: true }) }).then((x) => x.json()).catch(() => null);
  return !!r?.ok;
}

// Informe detallado de la WEB (cada 14 días, con cada foto nueva de PostHog): qué pasa, cómo seguir, qué dijeron los otros agentes y qué decidió la mesa.
// Telegram corta a 4096 caracteres: se parte en mensajes.
export function informeWeb(web, debate, integrador, h) {
  if (!web) return [];
  const f = h.web?.dia ? h.web.dia.slice(5).split("-").reverse().join("/") : "";
  const TIPO = { cupo: "📦", contenido: "🎬", catalogo: "🛍", precio: "💲", web: "🖥", mercadolibre: "🟡", atencion: "💬" };
  const bloques = [
    `📊 INFORME DE LA WEB · últimos ${h.web?.dias || FOTO_CADA_DIAS} días${f ? " (foto del " + f + ")" : ""}\n\n${web.resumen}`,
    web.hallazgos?.length ? "🔎 QUÉ ESTÁ PASANDO\n" + web.hallazgos.map((x) => `• ${x.titulo}: ${x.detalle}${x.evidencia ? " (" + x.evidencia + ")" : ""}`).join("\n") : "",
    web.plan?.length ? "✅ QUÉ HACER\n" + web.plan.map((x, i) => `${i + 1}. ${TIPO[x.tipo] || "•"} ${x.accion}${x.quien ? " · " + x.quien : ""}\n   Por qué: ${x.por_que}`).join("\n") : "",
    web.como_seguir ? "🧭 CÓMO SEGUIR ESTAS DOS SEMANAS\n" + web.como_seguir : "",
  ];
  const conWeb = (debate?.turnos || []).filter((t) => t.agente === "web" || t.a === "web");
  if (conWeb.length || debate?.acuerdos?.length) bloques.push("🗣 LO QUE DISCUTIÓ CON LOS OTROS AGENTES\n" + [...conWeb.map((t) => `${AGENTES[t.agente]} a ${AGENTES[t.a]}: ${t.texto}`), ...(debate?.acuerdos || []).map((a) => "Acuerdo: " + a), ...(debate?.desacuerdos || []).map((a) => "Queda abierto: " + a)].join("\n"));
  if (integrador?.decisiones?.length) bloques.push("🎯 LO QUE DECIDIÓ LA MESA\n" + integrador.decisiones.map((d, i) => `${i + 1}. ${d.que} (${d.quien}: ${d.por_que})`).join("\n"));
  const partes = []; let cur = "";
  for (const b of bloques.filter(Boolean)) {
    if (cur && (cur + "\n\n" + b).length > 3900) { partes.push(cur); cur = ""; }
    cur = cur ? cur + "\n\n" + b : b;
    while (cur.length > 3900) { partes.push(cur.slice(0, 3900)); cur = cur.slice(3900); }
  }
  if (cur) partes.push(cur);
  return partes;
}

// ---------------------------------------------------------------------------
// CORRIDA COMPLETA: hechos → verificar hipótesis → 3 agentes → discusión → integrador → aviso
export async function correrMesa(env, iaJSON, { forzar = false, profundo = false, motivo = "cron", avisar = null, ahora = Date.now() } = {}) {
  await prepararMesa(env);
  const hoy = diaAR(ahora);
  if (!forzar) {
    const ult = +((await kvGet(env, "mesa_intento_ts")) || 0);
    if (ahora - ult < 55 * 60e3) return { ok: false, motivo: "hace menos de una hora" };
  }
  await kvPut(env, "mesa_intento_ts", ahora);
  const h = await hechos(env, { dias: profundo ? 30 : 14 });
  await kvPut(env, "mesa_hechos", JSON.stringify(h).slice(0, 180000));
  await sembrarPlan(env, h, medir).catch((e) => console.log("plan", e?.message || e));
  const cerradas = await verificarHipotesis(env, h);
  const opts = { prioridad: forzar };
  const muestras = await muestrasChats(env, h).catch(() => "");
  const informes = {};
  informes.whatsapp = await correrAgente(env, iaJSON, "whatsapp", h, muestras, opts);
  informes.redes = await correrAgente(env, iaJSON, "redes", h, null, opts);
  informes.productos = await correrAgente(env, iaJSON, "productos", h, null, opts);
  // La WEB: corre una vez por foto de PostHog (cada 14 días). En las otras corridas su último informe sigue en la mesa y discute igual.
  let webNuevo = false;
  if (h.web) {
    const previo = (await todas(env, "SELECT datos FROM mesa_informes WHERE agente='web' ORDER BY ts DESC LIMIT 1"))[0];
    let pd = null; try { pd = previo ? JSON.parse(previo.datos || "null") : null; } catch {}
    if (pd?.resumen && pd.foto === h.web.dia) informes.web = pd;
    else { informes.web = await correrAgente(env, iaJSON, "web", h, null, opts); webNuevo = !!informes.web; }
  }
  await podarIdeasMesa(env, (h.productos || []).map((p) => p.producto)).catch(() => {});
  for (const [k, d] of Object.entries(informes)) if (d?.hipotesis?.length && (k !== "web" || webNuevo)) await crearHipotesis(env, h, k, d.hipotesis);   // el informe de la web reusado no repite hipótesis
  const ok = Object.values(informes).some(Boolean);
  const nInf = Object.values(informes).filter(Boolean).length;
  const debate = nInf >= 2 && env.MESA_DEBATE !== "0" ? await discutir(env, iaJSON, h, informes, opts).catch(() => null) : null;
  const integrador = ok ? await integrar(env, iaJSON, h, informes, cerradas, opts, debate) : null;
  if (integrador) {
    const n = +((await kvGet(env, "mesa_corridas:" + hoy)) || 0) + 1;
    await kvPut(env, "mesa_corridas:" + hoy, n);
    await kvPut(env, "mesa_ult", JSON.stringify({ ts: Date.now(), dia: hoy, motivo, corrida: n }));
    const hAR = new Date(ahora - AR).getUTCHours();
    const cab = `Mesa · ${motivo === "cron" ? (hAR < 12 ? "arranque del día" : hAR < 19 ? "mediodía" : "cierre del día") : motivo === "posthog" ? "datos nuevos de la web (PostHog, últimos " + FOTO_CADA_DIAS + " días)" : "corrida pedida"} ${hoy.slice(5).split("-").reverse().join("/")}\n`;
    await avisarTelegram(env, cab + integrador.mensaje + (cerradas.length ? "\n\nHipótesis cerradas: " + cerradas.map((c) => `${c.estado} "${corto(c.texto, 60)}"`).join("; ") : ""), avisar);
    if (webNuevo) for (const parte of informeWeb(informes.web, debate, integrador, h)) await avisarTelegram(env, parte);   // el informe largo de la web, solo por Telegram
  }
  return { ok: !!integrador, informes, debate, integrador, cerradas, hechos: h };
}

// Cron (cada minuto): tres corridas por día, una por tramo: 06:10 AR arranca el día (después de que vuelve el cupo de Gemini
// a las 05:00), 13:30 mediodía y 20:30 cierre. Si la IA no respondió, se reintenta cada hora dentro del tramo. Domingo a la mañana es la corrida profunda (30 días).
export async function cronMesa(env, iaJSON, ts = Date.now(), avisar = null) {
  if (!env.DB || env.MESA === "0") return;
  const d = new Date(ts - AR), h = d.getUTCHours(), m = d.getUTCMinutes(), hoy = diaAR(ts);
  if (!(m === 10 || m === 30)) return;
  const corridas = +((await kvGet(env, "mesa_corridas:" + hoy)) || 0);
  const tramo = h >= 6 && h < 13 ? "m" : h >= 13 && h < 20 ? "t" : h >= 20 ? "n" : "";
  if (!tramo || m !== (tramo === "m" ? 10 : 30)) return;
  const toca = !(await kvGet(env, `mesa_tramo:${hoy}:${tramo}`));
  if (!toca) return;
  const r = await correrMesa(env, iaJSON, { profundo: d.getUTCDay() === 0 && corridas === 0, motivo: "cron", avisar, ahora: ts });
  if (r?.ok) await env.DB.prepare("INSERT OR REPLACE INTO kv (k, v, exp) VALUES (?, '1', ?)").bind(`mesa_tramo:${hoy}:${tramo}`, ts + 3 * DIA).run().catch(() => kvPut(env, `mesa_tramo:${hoy}:${tramo}`, 1));
}

// ---------------------------------------------------------------------------
// ESTADO para el panel y CHARLA con la mesa
// Hashtags y cuentas de donde el worker buscador lee los virales de otros (copia de buscador/src/virales.js)
const FUENTES_DEF = { hashtags: ["importardechina", "importaciones", "alibaba", "emprendedoresargentinos", "revender", "productosganadores", "mercadolibreargentina"], perfiles: [] };
// Poda de ideas (sin IA): deja a la vista como mucho 6 (2 por agente), saca repetidas, genéricas y viejas.
// Las podadas quedan con estado 'podada' y el motivo en nota: los agentes las ven para no repetir ese estilo.
export async function podarIdeasMesa(env, productos = null) {
  if (!productos) { try { productos = (JSON.parse((await kvGet(env, "mesa_hechos")) || "null")?.productos || []).map((p) => p.producto); } catch { productos = []; } }
  const ideas = await todas(env, "SELECT id, ts, agente, texto FROM mesa_ideas WHERE estado='nueva' ORDER BY ts DESC LIMIT 80");
  const { podadas } = podarIdeas(ideas, { productos });
  if (podadas.length) await env.DB.batch(podadas.map((p) => env.DB.prepare("UPDATE mesa_ideas SET estado='podada', nota=? WHERE id=?").bind(corto(p.motivo, 120), String(p.id))));
  await kvPut(env, "ideas_poda_dia", diaAR(Date.now()));
  return podadas.length;
}
async function recomendacionesMercadoLibre(env, ahora = Date.now()) {
  const [rows, feedback] = await Promise.all([
    todas(env, "SELECT ts, dia, clave, palabra, categoria, tipo, puesto, resultados, precio_min, precio_max, vendidos, top FROM ml_observaciones WHERE ts>=? ORDER BY ts DESC", ahora - 30 * DIA),
    todas(env, "SELECT clave, estado, nota, ts FROM ml_feedback WHERE ts>=?", ahora - 30 * DIA),
  ]);
  return recomendarML(rows, feedback, ahora);
}
export async function estadoMesa(env) {
  await prepararMesa(env);
  if ((await kvGet(env, "ideas_poda_dia")) !== diaAR(Date.now())) await podarIdeasMesa(env).catch(() => {});
  const ult = (await todas(env, "SELECT agente, ts, dia, datos, texto FROM mesa_informes ORDER BY ts DESC LIMIT 40"));
  const porAgente = {}; for (const x of ult) if (!porAgente[x.agente]) { let datos = {}; try { datos = JSON.parse(x.datos || "{}"); } catch {} porAgente[x.agente] = { ts: x.ts, dia: x.dia, datos, texto: x.texto }; }
  const hip = await todas(env, "SELECT * FROM mesa_hip ORDER BY CASE estado WHEN 'activa' THEN 0 ELSE 1 END, ts DESC LIMIT 30");
  const chat = (await todas(env, "SELECT ts, rol, texto, agente FROM mesa_chat ORDER BY id DESC LIMIT 40")).reverse();
  let hechosR = null; try { const h = JSON.parse((await kvGet(env, "mesa_hechos")) || "null"); if (h) hechosR = { generado: h.generado, embudo: h.embudo.v7, embudo_ant: h.embudo.v7ant, perfiles: h.perfiles, respuesta: h.respuesta, pendientes: h.pendientes.length, esperando_total: h.esperando_total ?? null, movimientos: h.ventas.movimientos_clientes_anteriores || [], cotizaciones: { n: h.cotizaciones.n, maduras: h.cotizaciones.maduras ?? h.cotizaciones.n, recientes_sin_madurar: h.cotizaciones.recientes_sin_madurar ?? 0, sin_resp_pct: h.cotizaciones.sin_resp_pct }, seguimientos: h.seguimientos, prospeccion: h.prospeccion, cupos: h.cupos, redes: { consultas_por_video: h.redes.consultas_por_video, videos_maduros: h.redes.videos_maduros ?? 0, chats_ab_asociados: h.redes.chats_ab_asociados ?? 0, cotizados_asociados: h.redes.cotizados_asociados ?? 0, ventas_confirmadas_asociadas: h.redes.ventas_confirmadas_asociadas ?? 0, canales_14d: h.redes.canales_14d || [] }, ventas_sin_cargar: h.ventas.detectadas_sin_cargar, ml: !!h.ml }; } catch {}
  let ult2 = null; try { ult2 = JSON.parse((await kvGet(env, "mesa_ult")) || "null"); } catch {}
  const virales = await todas(env, "SELECT ts, autor, link, texto, vistas, compartidos, guardados, seguidores, fuente, guion FROM virales WHERE ts>=? ORDER BY vistas DESC LIMIT 12", Date.now() - 45 * DIA);
  let fuentes = null, virUlt = null; try { fuentes = JSON.parse((await kvGet(env, "virales_fuentes")) || "null"); virUlt = JSON.parse((await kvGet(env, "vir_ultimo")) || "null"); } catch {}
  const virPedido = !!(await kvGet(env, "vir_forzar")) || !!(await kvGet(env, "vir_run"));
  const ideas = await todas(env, "SELECT id, ts, agente, texto, estado FROM mesa_ideas WHERE estado IN ('nueva','util') ORDER BY CASE estado WHEN 'nueva' THEN 0 ELSE 1 END, ts DESC LIMIT 30");
  return { informes: porAgente, ideas, hipotesis: hip, chat, hechos: hechosR, ultima: ult2, mercadolibre: await recomendacionesMercadoLibre(env), virales: { lista: virales.map((v) => ({ ...v, texto: corto(v.texto, 160), guion: corto(v.guion, 500) })), fuentes: fuentes || FUENTES_DEF, ultimo: virUlt, leyendo: virPedido }, metricas: Object.fromEntries(Object.entries(METRICAS).map(([k, v]) => [k, v.que])) };
}
// ---------------------------------------------------------------------------
// CHARLA: Manuel le habla a la mesa entera o a un agente. Suele escribir corto, así que cada pregunta tiene dos pasos:
//   1) ENTENDER: la IA amplía la pregunta (qué quiere saber de verdad, sub-preguntas) y pide consultas a la base.
//   2) CONTESTAR: con los hechos, los informes del día y lo que devolvieron esas consultas.
// Las consultas las ejecuta el código (solo lectura, acotadas): la IA no toca la base.
export const CONSULTAS = {
  buscar_mensajes: 'mensajes privados de los últimos 21 días que contienen una palabra o frase. q = la palabra (ej. "caro", "seña", "perfume")',
  chat: "la charla completa reciente con un cliente. q = su número o su nombre",
  clientes_producto: "todos los clientes que pidieron un producto en 45 días, con perfil, etapa, monto y motivo de pérdida. q = el producto",
  perdidos: "los últimos 20 chats marcados como perdidos, con motivo y último mensaje. q vacío",
  cupos: "cada vez que publicamos un cupo u oferta de un producto en los grupos en 90 días, con las consultas privadas y las ventas de ese producto en las 72 h siguientes (sirve para comparar el mismo cupo en fechas distintas). q = el producto",
  videos: "nuestros videos de 60 días con vistas, guardados, compartidos, guion transcripto y chats nuevos en las 48 h siguientes. q vacío",
  virales: "videos virales de otras cuentas leídos en 45 días, con lo que dicen. q = palabra para filtrar o vacío",
  pendientes: "la lista completa de chats que esperan respuesta nuestra (último mensaje del cliente hace más de 24 h), con número, perfil, producto y qué dijo. q vacío, o 'todos' para incluir también los que solo dijeron gracias u ok",
  ventas: "las ventas de 30 días: confirmadas (cargadas), detectadas en el chat sin confirmar con su señal, y pagos de clientes anteriores. q vacío",
};
export async function ejecutarConsulta(env, c, ahora = Date.now()) {
  const tipo = String(c?.tipo || ""), q = corto(c?.q, 60).toLowerCase().replace(/[%_]/g, ""), like = "%" + q + "%";
  const quien = (m) => (m.yo ? (esBotTexto(m.texto) ? "BOT" : "NOSOTROS") : "CLIENTE");
  let out = "";
  if (tipo === "buscar_mensajes") {
    if (q.length < 3) return null;
    const r = await todas(env, "SELECT conv, yo, texto, ts FROM w_msg INDEXED BY w_msg_priv WHERE ts>=? AND grupo=0 AND hist=0 AND lower(texto) LIKE ? ORDER BY ts DESC LIMIT 30", ahora - 21 * DIA, like);
    out = r.length ? r.map((m) => `${fecha(m.ts)} +${m.conv} ${quien(m)}: ${corto(m.texto, 200)}`).join("\n") : "ningún mensaje con eso";
  } else if (tipo === "chat") {
    if (q.length < 3) return null;
    const dig = q.replace(/\D/g, "");
    const cs = dig.length >= 6 ? await todas(env, "SELECT conv, nombre, perfil, etapa, producto, presup_usd, motivo FROM w_conv WHERE grupo=0 AND conv LIKE ? ORDER BY ult_ts DESC LIMIT 1", "%" + dig)
      : await todas(env, "SELECT conv, nombre, perfil, etapa, producto, presup_usd, motivo FROM w_conv WHERE grupo=0 AND lower(COALESCE(nombre,'')) LIKE ? ORDER BY ult_ts DESC LIMIT 2", like);
    const partes = [];
    for (const x of cs) {
      const ms = (await todas(env, "SELECT yo, texto, ts FROM w_msg INDEXED BY w_msg_conv WHERE conv=? AND COALESCE(texto,'')<>'' ORDER BY ts DESC LIMIT 30", x.conv)).reverse();
      partes.push(`${x.nombre || "sin nombre"} (+${x.conv}) perfil ${x.perfil || "?"} · etapa ${x.etapa || "?"} · ${corto(x.producto, 50)}${x.presup_usd ? " · ~USD " + x.presup_usd : ""}${x.motivo ? " · motivo de pérdida: " + x.motivo : ""}\n` + ms.map((m) => `${fecha(m.ts)} ${quien(m)}: ${corto(m.texto, 220)}`).join("\n"));
    }
    out = partes.join("\n\n") || "no encontré ese cliente";
  } else if (tipo === "clientes_producto") {
    if (q.length < 3) return null;
    const r = await todas(env, "SELECT conv, nombre, perfil, etapa, producto, presup_usd, motivo, primer_ts, ult_yo, ult_texto FROM w_conv WHERE grupo=0 AND COALESCE(prov,0)=0 AND ult_ts>=? AND lower(COALESCE(producto,'')) LIKE ? ORDER BY ult_ts DESC LIMIT 30", ahora - 45 * DIA, like);
    const et = {}; for (const x of r) et[x.etapa || "?"] = (et[x.etapa || "?"] || 0) + 1;
    out = r.length ? `${r.length} clientes · por etapa ${JSON.stringify(et)}\n` + r.map((x) => `${fecha(x.primer_ts)} ${x.nombre || "sin nombre"} (+${x.conv}) perfil ${x.perfil || "?"} · ${x.etapa || "?"} · ${corto(x.producto, 50)}${x.presup_usd ? " · ~USD " + x.presup_usd : ""}${x.motivo ? " · perdido por: " + x.motivo : ""} · último (${x.ult_yo ? "nosotros" : "cliente"}): "${corto(x.ult_texto, 90)}"`).join("\n") : "nadie pidió eso en 45 días";
  } else if (tipo === "perdidos") {
    const r = await todas(env, "SELECT conv, nombre, perfil, producto, presup_usd, motivo, cierre_ts, ult_ts, ult_yo, ult_texto FROM w_conv WHERE grupo=0 AND etapa='perdido' ORDER BY COALESCE(cierre_ts, ult_ts) DESC LIMIT 20");
    out = r.map((x) => `${fecha(x.cierre_ts || x.ult_ts)} ${x.nombre || "sin nombre"} (+${x.conv}) perfil ${x.perfil || "?"} · ${corto(x.producto, 50)}${x.presup_usd ? " · ~USD " + x.presup_usd : ""} · motivo: ${x.motivo || "sin motivo"} · último (${x.ult_yo ? "nosotros" : "cliente"}): "${corto(x.ult_texto, 90)}"`).join("\n") || "no hay perdidos marcados";
  } else if (tipo === "cupos") {
    const s90 = ahora - 90 * DIA;
    const g = await todas(env, `SELECT conv, texto, ts FROM w_msg WHERE grupo=1 AND yo=1 AND hist=0 AND ts>=? AND ${q.length >= 3 ? "lower(texto) LIKE ?" : "(lower(texto) LIKE '%cupo%' OR lower(texto) LIKE '%oferta%')"} ORDER BY ts LIMIT 80`, ...(q.length >= 3 ? [s90, like] : [s90]));
    const cs = q.length >= 3 ? await todas(env, "SELECT conv, nombre, perfil, etapa, primer_ts FROM w_conv WHERE grupo=0 AND primer_ts>=? AND lower(COALESCE(producto,'')) LIKE ?", s90, like) : await todas(env, "SELECT conv, nombre, perfil, etapa, primer_ts FROM w_conv WHERE grupo=0 AND primer_ts>=?", s90);
    const vs = new Set((await todas(env, "SELECT conv FROM w_hito WHERE tipo IN ('venta','comprobante') AND ts>=?", s90)).map((x) => x.conv));
    const vistos = new Set(), filas = [];
    for (const m of g) {
      const k = fecha(m.ts) + corto(m.texto, 40).toLowerCase(); if (vistos.has(k)) continue; vistos.add(k);
      const n72 = cs.filter((c) => c.primer_ts > m.ts && c.primer_ts < m.ts + 72 * H);
      filas.push(`${fecha(m.ts)} ${new Date(m.ts - AR).toISOString().slice(11, 16)} h · "${corto(m.texto, 160)}" → ${n72.length} consultas${q.length >= 3 ? " de ese producto" : ""} en 72 h (${n72.filter((c) => c.perfil === "A" || c.perfil === "B").length} de perfil A o B) · ${n72.filter((c) => vs.has(c.conv) || c.etapa === "vendido").length} compraron`);
    }
    out = filas.slice(-25).join("\n") || "no publicamos cupos de eso en 90 días (o el lector no los vio)";
  } else if (tipo === "videos") {
    const d60 = ahora - 60 * DIA;
    const [tt, ig, nuevos] = await Promise.all([
      todas(env, "SELECT ts, texto, vistas, compartidos, guardados, guion FROM tt_posts WHERE ts>=? ORDER BY ts DESC LIMIT 30", d60),
      todas(env, "SELECT ts, texto, formato, gancho, alcance, vistas, guardados, compartidos FROM ig_posts WHERE ts>=? AND COALESCE(tipo,'')<>'STORY' ORDER BY ts DESC LIMIT 30", d60),
      todas(env, "SELECT primer_ts, perfil FROM w_conv WHERE grupo=0 AND COALESCE(prov,0)=0 AND primer_ts>=?", d60),
    ]);
    const c48 = (ts) => { const l = nuevos.filter((c) => c.primer_ts > ts && c.primer_ts < ts + 48 * H); return `${l.length} chats en 48 h (${l.filter((c) => c.perfil === "A" || c.perfil === "B").length} A o B)`; };
    out = [...ig.map((p) => `IG ${fecha(p.ts)} [${p.formato || "?"}] gancho "${corto(p.gancho, 70)}" · alcance ${n0(p.alcance)} · vistas ${n0(p.vistas)} · guardados ${n0(p.guardados)} · compartidos ${n0(p.compartidos)} · ${c48(p.ts)}`),
      ...tt.map((p) => `TikTok ${fecha(p.ts)} "${corto(p.texto, 70)}" · ${n0(p.vistas)} vistas · ${n0(p.guardados)} guardados · ${c48(p.ts)}${p.guion ? " · GUION: " + corto(p.guion, 350) : ""}`)].join("\n") || "sin videos en 60 días";
  } else if (tipo === "virales") {
    const r = await todas(env, `SELECT ts, autor, link, texto, vistas, compartidos, guardados, seguidores, guion FROM virales WHERE ts>=? ${q.length >= 3 ? "AND (lower(texto) LIKE ? OR lower(COALESCE(guion,'')) LIKE ?)" : ""} ORDER BY vistas DESC LIMIT 15`, ...(q.length >= 3 ? [ahora - 45 * DIA, like, like] : [ahora - 45 * DIA]));
    out = r.map((v) => `${fecha(v.ts)} @${v.autor} ${n0(v.vistas)} vistas${v.seguidores ? ` (${Math.round(v.vistas / v.seguidores)}x seguidores)` : ""} · "${corto(v.texto, 140)}"${v.guion ? " · DICE: " + corto(v.guion, 400) : ""} · ${v.link}`).join("\n") || "todavía no hay virales leídos";
  } else if (tipo === "pendientes") {
    const r = await todas(env, "SELECT conv, nombre, perfil, producto, etapa, ult_cliente_ts, ult_texto, resp FROM w_conv WHERE grupo=0 AND COALESCE(prov,0)=0 AND COALESCE(archivado,0)=0 AND ult_yo=0 AND ult_cliente_ts>=? AND ult_cliente_ts<? AND COALESCE(etapa,'') NOT IN ('perdido','vendido','no_cliente') ORDER BY ult_cliente_ts DESC LIMIT 200", ahora - 10 * DIA, ahora - 24 * H);
    const con = r.filter((c) => c.resp !== 0 && !esCierre(c.ult_texto) && RE_PREGUNTA.test(c.ult_texto || "")), l = (q === "todos" ? r : con).sort((a, b) => (b.perfil === "A" || b.perfil === "B") - (a.perfil === "A" || a.perfil === "B") || b.ult_cliente_ts - a.ult_cliente_ts);
    out = `PENDIENTES DE VERDAD: ${con.length} (pregunta o pedido concreto sin respuesta; sin proveedores ni cierres). Aparte hay ${r.length - con.length} chats donde lo último del cliente es un cierre, un saludo o algo que no necesita respuesta: esos NO son pendientes. Lista (${q === "todos" ? "todos" : "los que tienen pregunta"}; primero perfil A y B):\n` + l.slice(0, 70).map((c) => `+${c.conv} · ${c.nombre || "sin nombre"} · perfil ${c.perfil || "?"} · ${corto(c.producto, 40) || "sin producto"} · hace ${Math.round((ahora - c.ult_cliente_ts) / H)} h · "${corto(c.ult_texto, 90)}"`).join("\n");
    return `CONSULTA pendientes:\n${out.slice(0, 9000)}`;
  } else if (tipo === "ventas") {
    const h = await hechos(env);
    out = `CONFIRMADAS (cargadas con el botón Vendido, 30 días): ${h.ventas.cargadas.map((v) => `${v.fecha} ${v.nombre} · ${v.producto} · ${v.moneda} ${n0(v.monto)}`).join(" | ") || "ninguna"}\nDETECTADAS SIN CONFIRMAR (posibles): ${h.ventas.detectadas_sin_cargar.map((v) => `${v.fecha} ${v.nombre} (+${v.conv}) ${v.producto}${v.evidencia ? ` · señal: "${v.evidencia}"` : ""}`).join(" | ") || "ninguna"}\nPAGOS DE CLIENTES ANTERIORES (no son ventas nuevas): ${(h.ventas.movimientos_clientes_anteriores || []).map((m) => `${m.fecha} ${m.nombre} (+${m.conv}), primera compra ${m.primera}`).join(" | ") || "ninguno"}\nEMBUDO 7 días: ${h.embudo.v7.ventas_confirmadas} confirmadas, ${h.embudo.v7.ventas - h.embudo.v7.ventas_confirmadas} sin confirmar`;
  } else return null;
  return `CONSULTA ${tipo}${q ? ` "${q}"` : ""}:\n${out.slice(0, 4500)}`;
}

const QUIEN = {
  mesa: { nombre: "la MESA de agentes", partes: ["embudo", "whatsapp", "redes", "productos"], rol: "Sos la MESA de agentes (WhatsApp, Redes, Productos, Web e Integrador). Contestá integrando las áreas: cuando un agente tenga un dato que aporte, que hable con su nombre en una o dos líneas (WhatsApp: ..., Redes: ..., Productos: ..., Web: ...) y cerrá con la conclusión y qué hacer." },
  whatsapp: { nombre: "el AGENTE DE WHATSAPP", partes: ["embudo", "whatsapp"], rol: "Sos el agente de WHATSAPP de la mesa: sabés de las charlas, la atención, las cotizaciones, los seguimientos, la prospección y por qué se cierra o no." },
  redes: { nombre: "el AGENTE DE REDES", partes: ["embudo", "redes"], rol: "Sos el agente de REDES de la mesa: sabés qué contenido trae consultas que compran, qué dicen nuestros videos y qué se está pegando en otras cuentas." },
  web: { nombre: "el AGENTE DE LA WEB", partes: ["embudo", "web", "productos"], rol: "Sos el agente de la WEB de la mesa: sabés qué hace la gente en la página (qué busca, qué categorías y productos mira, a qué WhatsApp hace clic, dónde se cae en la tienda y de dónde llega) y lo cruzás con lo que se pide y se vende por WhatsApp. Cada respuesta termina en acciones con nombre propio (cupo de X, contenido de la categoría Y, ficha de Z)." },
  productos: { nombre: "el AGENTE DE PRODUCTOS", partes: ["embudo", "productos"], rol: "Sos el agente de PRODUCTOS de la mesa: sabés qué se pide, qué se vende, cómo rinden los cupos y qué pasa en Mercado Libre." },
};
export async function preguntarMesa(env, iaJSON, pregunta, agente = "mesa") {
  await prepararMesa(env);
  const q = corto(pregunta, 1000); if (!q) return { error: "falta la pregunta" };
  const A = QUIEN[agente] ? agente : "mesa", Q = QUIEN[A];
  const C = await import("./contenido.js");
  const anotar = (resp) => env.DB.batch([env.DB.prepare("INSERT INTO mesa_chat (ts, rol, texto, agente) VALUES (?,?,?,?)").bind(Date.now(), "u", q, A), env.DB.prepare("INSERT INTO mesa_chat (ts, rol, texto, agente) VALUES (?,?,?,?)").bind(Date.now() + 1, "a", resp, A)]).catch(() => {});
  // "Deshacé" y "pasá lo que no subí a mañana": sin IA
  if (C.pideDeshacer(q)) {
    const r = await C.deshacer(env).catch((e) => ({ ok: false, error: String(e?.message || e) }));
    const respuesta = r.ok ? "Listo, dejé el plan como estaba antes del último cambio." : r.error;
    await anotar(respuesta); return { respuesta, agente: A, plan: !!r.ok, entendi: "", consultas: ["plan de contenido"], seguir: [] };
  }
  if (C.pideArrastrar(q)) {
    const al = C.alcanceOrden(q), r = await C.arrastrar(env, { dia: C.diaAR(), cuentas: /\b(moda|principal)\b/i.test(q) ? al.cuentas : C.CUENTAS, tipo: al.tipo });
    const respuesta = r.ok ? `Listo. ${C.textoReplan({ movidas: r.movidas, sacadas: r.sacadas })}\n\nQuedan como propuesta. Si no te gusta, decime "deshacé".` : "No hay nada pendiente de hoy para pasar a mañana (lo tildado como subido o marcado 📌 fijo no se mueve).";
    await anotar(respuesta); return { respuesta, agente: A, plan: !!r.ok, entendi: "", consultas: ["plan de contenido"], seguir: [] };
  }
  // Orientación nueva ("orientemos todas las historias a zapatillas y remeras vintage"): se rearma el día y lo que no entra pasa a mañana
  if (C.pideReplanificar(q)) {
    const al = C.alcanceOrden(q), hoy = C.diaAR(), ayer = new Date(Date.parse(al.dia + "T12:00:00Z") - 86400e3).toISOString().slice(0, 10), manana = new Date(Date.parse(al.dia + "T12:00:00Z") + 86400e3).toISOString().slice(0, 10);
    const todo = await C.planEntre(env, ayer, manana);
    const ver = (d) => al.cuentas.map((c) => `Cuenta ${c} (${C.nombreDia(d)}):\n` + (todo.filter((x) => x.dia === d && x.cuenta === c && x.tipo === al.tipo).sort((a, b) => a.n - b.n).map((x) => `  [${x.id}] ${x.n}. ${x.tema}${x.detalle ? " — " + x.detalle : ""}${x.palabra ? " · palabra " + x.palabra : ""}${x.estado === "hecho" ? " (YA SUBIDA, no se toca)" : x.fijo ? " (FIJA, no se toca)" : ""}`).join("\n") || "  (nada cargado)")).join("\n");
    const charlaCorta = ((await estadoMesa(env).catch(() => null))?.chat || []).slice(-6).map((m) => `${m.rol === "u" ? "MANUEL" : "AGENTE"}: ${corto(m.texto, 300)}`).join("\n");
    const p = await iaJSON(env, `REPLANIFICAR EL DÍA de ${NEGOCIO}. Sos el agente de REDES. Manuel cambia la orientación y hay que rearmar las ${al.tipo === "historia" ? "historias" : al.tipo + "s"} del ${C.nombreDia(al.dia)}.
ORDEN DE MANUEL: ${q}
LO QUE HAY CARGADO (id entre corchetes):
${ver(al.dia)}
DE AYER (lo que no tiene "YA SUBIDA" quedó sin subir; podés reusarlo con su id):
${ver(ayer)}
DE MAÑANA (para no repetir; podés traer uno a hoy con su id):
${ver(manana)}
${charlaCorta ? "CHARLA RECIENTE (puede explicar a qué se refiere):\n" + charlaCorta + "\n" : ""}Armá la lista COMPLETA y en orden de lo que se sube ese día en cada cuenta, siguiendo la orientación. Para dejar uno que ya estaba, poné solo {"id":"..."}; para uno nuevo {"tema":"qué se muestra, concreto","detalle":"cómo (foto, encuesta, caja de preguntas, reel)","palabra":"PALABRA que escribe la gente, solo en la última"}. Lo que no pongas pasa solo a mañana, no se pierde: no lo agregues por compromiso. Las que dicen YA SUBIDA o FIJA no las pongas (quedan igual).
Cada producto que nombra Manuel tiene que tener AL MENOS UNA historia propia con el producto en real (fotos o video nuestro, del proveedor o del socio), no solo mencionado al pasar. Si dice "todas", cambiá todo lo que no esté subido ni fijo: no dejes historias de otros productos (de mallas, perfumes, etc.); las de estructura (prueba real, encuesta) solo si las adaptás al producto nuevo. El cierre con palabra va UNO solo y al final, con una palabra que corresponda a lo nuevo.
Estructura que funciona: 4 a 6 historias. Arranca con algo fácil de tocar (encuesta o pregunta), sigue con el producto en real (fotos o video propio), una prueba (precio, cálculo o detrás de escena) y cierra con la palabra clave para escribir por privado.
Reglas que no se rompen: nada de marcas ni réplicas (si Manuel nombra una marca, usá el producto genérico: "chombas", "remeras vintage", "zapatillas" y avisalo en "porque"); nada de famosos; no inventes precios ni plazos (si hace falta un número poné {precio} para que lo complete Manuel); nada de promesas de ganancia.
Cuentas a rearmar: ${al.cuentas.join(", ")}.
Respondé SOLO JSON: {"cuentas":{${al.cuentas.map((c) => `"${c}":[...]`).join(",")}},"porque":"2 a 3 líneas: qué cambiaste y por qué","falta":"qué tiene que mandar o completar Manuel (fotos, precio), vacío si nada"}`, { prioridad: true }).catch(() => null);
    const r = p?.cuentas ? await C.replanificar(env, p.cuentas, { dia: al.dia, tipo: al.tipo }).catch((e) => ({ ok: false, errores: [String(e?.message || e)] })) : null;
    const respuesta = !p ? "No pude replanificar ahora (la IA no tiene cupo). Probá en un rato; el plan quedó como estaba."
      : !r?.ok ? `No cambié nada: ${(r?.errores || ["no llegó la lista"]).join("; ")}. Probá decirlo de nuevo.`
      : `${p.porque ? corto(p.porque, 600) + "\n\n" : ""}${C.textoReplan(r)}${p.falta ? "\n\nTe falta: " + corto(p.falta, 300) : ""}\n\nQueda como propuesta en "Lo que hay que publicar". "dale" o el botón Confirmar lo deja fijo; "deshacé" o el botón Deshacer lo vuelve como estaba.`;
    await anotar(respuesta);
    return { respuesta, agente: A, plan: !!r?.ok, entendi: "", consultas: ["plan de contenido"], seguir: r?.ok ? ["dale", "deshacé"] : [] };
  }
  // "¿Qué historias subo hoy?": se contesta exacto desde el plan de contenido, sin IA
  const directa = (await C.confirmarSiAprueba(env, q).catch(() => null)) || (await C.respuestaDirecta(env, q).catch(() => null));
  if (directa) {
    await env.DB.batch([env.DB.prepare("INSERT INTO mesa_chat (ts, rol, texto, agente) VALUES (?,?,?,?)").bind(Date.now(), "u", q, A), env.DB.prepare("INSERT INTO mesa_chat (ts, rol, texto, agente) VALUES (?,?,?,?)").bind(Date.now() + 1, "a", directa.respuesta, A)]).catch(() => {});
    return { respuesta: directa.respuesta, agente: A, entendi: "", consultas: ["plan de contenido"], seguir: ["¿Qué historias subo mañana?", "Proponeme las historias de la semana que viene"], plan: true };
  }
  const planTxt = await C.textoPlanContenido(env).catch(() => "no pude leer el plan de contenido");
  const est = await estadoMesa(env);
  let h = null; try { h = JSON.parse((await kvGet(env, "mesa_hechos")) || "null"); } catch {}
  if (!h || Date.now() - (h.generado || 0) > 6 * H) { h = await hechos(env); await kvPut(env, "mesa_hechos", JSON.stringify(h).slice(0, 180000)); }
  const charla = est.chat.slice(-8).map((m) => `${m.rol === "u" ? "MANUEL" : (AGENTES[m.agente] || "MESA").toUpperCase()}: ${corto(m.texto, 400)}`).join("\n");
  const lectura = corto(est.informes.integrador?.datos?.lectura, 500);

  // Proponer o ajustar el plan de contenido: llamada propia y corta (en el pedido grande la IA a veces no devolvía los cambios)
  if (C.pideCambioPlan(q)) {
    const p = await iaJSON(env, `PLAN DE CONTENIDO de ${NEGOCIO}. Sos el agente de REDES. Manuel te pide proponer o ajustar qué se publica cada día (historias, videos, carruseles) en la cuenta principal (te.importamos.arg) o la de moda (teimportamosmoda.arg).
PLAN ACTUAL (cada renglón con su id entre corchetes):
${planTxt}
${charla ? "CHARLA RECIENTE:\n" + charla + "\n" : ""}DATOS PARA ELEGIR (qué se pide, qué funcionó):
${corto(textoHechos(h, ["redes", "productos"]), 6000)}
MANUEL: ${q}
Reglas: cambiá SOLO lo que pidió. Para proponer días nuevos, un renglón por publicación: {"dia":"AAAA-MM-DD","cuenta":"principal|moda","tipo":"historia|video|carrusel","n":orden en el día,"tema":"concreto","detalle":"opcional","palabra":"opcional","propuesta":true}, siguiendo la estructura que ya tiene el plan y con fechas desde hoy. Para cambiar uno existente: {"id":"...", solo los campos que cambian}; para borrar un dato mandalo vacío ({"id":"...","hora":""}); para sacar un renglón {"id":"...","borrar":true}; si ya lo subió {"id":"...","estado":"hecho"}; si aprueba la propuesta ("dale", "confirmado") {"id":"...","propuesta":false} para cada uno. No inventes horarios si no los pidió.
Respondé SOLO JSON: {"plan":[...],"porque":"2 a 4 líneas: por qué estas elecciones, con el dato que las respalda (vacío si solo fue un ajuste mecánico)"}`, { prioridad: true }).catch(() => null);
    const cambios = Array.isArray(p?.plan) ? p.plan : [];
    const res = cambios.length ? await C.aplicarCambios(env, cambios, "agente " + A).catch((e) => ({ hechos: [], errores: [String(e?.message || e)] })) : { hechos: [], errores: [] };
    const lista = res.hechos.length ? await C.textoCambios(env, cambios).catch(() => "") : "";
    const respuesta = !p ? "No pude armar el plan ahora (la IA no tiene cupo). Probá en un rato." : !res.hechos.length ? `No se guardó ningún cambio en el plan.${res.errores.length ? " " + res.errores.slice(0, 3).join("; ") + "." : ""} Pedímelo más concreto (qué día y qué historia) o editalo en "Lo que hay que publicar".`
      : `${p.porque ? corto(p.porque, 900) + "\n\n" : ""}${lista}\n\n${res.hechos.length} cambios guardados en "Lo que hay que publicar".${cambios.some((c) => c.propuesta) ? ' Quedan como propuesta: decime qué cambiar, o "dale" para confirmarla.' : ""}${res.errores.length ? ` No pude guardar ${res.errores.length}: ${res.errores.slice(0, 3).join("; ")}.` : ""}`;
    await env.DB.batch([env.DB.prepare("INSERT INTO mesa_chat (ts, rol, texto, agente) VALUES (?,?,?,?)").bind(Date.now(), "u", q, A), env.DB.prepare("INSERT INTO mesa_chat (ts, rol, texto, agente) VALUES (?,?,?,?)").bind(Date.now() + 1, "a", respuesta, A)]).catch(() => {});
    return { respuesta, agente: A, plan: res.hechos.length > 0, entendi: "", consultas: ["plan de contenido"], seguir: [] };
  }

  // Paso 1: entender y pedir datos
  const plan = await iaJSON(env, `PREPARÁS LA RESPUESTA de ${Q.nombre} de ${NEGOCIO}
Manuel escribe corto y apurado. Antes de contestarle hay que entender qué quiere saber DE VERDAD y juntar los datos. No contestes todavía.
${charla ? "CHARLA RECIENTE:\n" + charla + "\n" : ""}MENSAJE DE MANUEL: ${q}
LECTURA DE HOY (para contexto): ${lectura || "sin lectura todavía"}
1) "entendi": la pregunta ampliada en 2 o 3 oraciones CORTAS (máximo 450 caracteres en total): qué quiere saber, de qué período o producto habla, y las 2 a 4 sub-preguntas que hay que contestar para que la respuesta le sirva (aunque él no las haya escrito).
2) "consultas": hasta 4 consultas a la base, solo las que hagan falta (si con los números generales alcanza, ninguna). Tipos:
${Object.entries(CONSULTAS).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
3) "partes": qué bloques de números generales hacen falta: embudo, whatsapp, redes, productos.
Respondé SOLO JSON: {"entendi":"","consultas":[{"tipo":"","q":""}],"partes":["embudo"]}`, { prioridad: true }).catch(() => null);
  // "Entendí" completo: si es largo se corta en el final de una oración, nunca a mitad de palabra
  const entendi = (() => { const t = String(plan?.entendi || "").replace(/\s+/g, " ").trim(); if (t.length <= 900) return t; const c = t.slice(0, 900); const k = Math.max(c.lastIndexOf(". "), c.lastIndexOf("? ")); return k > 300 ? c.slice(0, k + 1) : c.replace(/\s+\S*$/, "") + "…"; })();
  const pedidas = (Array.isArray(plan?.consultas) ? plan.consultas : []).filter((c) => CONSULTAS[c?.tipo]).slice(0, 4);
  const datos = [];
  for (const c of pedidas) { const r = await ejecutarConsulta(env, c).catch(() => null); if (r) datos.push(r); }
  const partes = [...new Set([...Q.partes, "web", ...(Array.isArray(plan?.partes) ? plan.partes : []).filter((p) => ["embudo", "whatsapp", "redes", "productos"].includes(p))])];
  const informes = A === "mesa" ? Object.fromEntries(Object.entries(est.informes).map(([k, v]) => [k, v.datos])) : { [A]: est.informes[A]?.datos || "sin informe hoy", integrador: est.informes.integrador?.datos || "sin lectura hoy", discusion: est.informes.debate?.datos || "no hubo" };

  // Paso 2: contestar
  const r = await iaJSON(env, `CHARLA CON MANUEL. ${Q.rol} Negocio: ${NEGOCIO}
Manuel te habla desde el panel. Tenés los informes de hoy, las hipótesis con su avance medido, los hechos y los datos que se buscaron en la base para esta pregunta.
SI PIDE UNA LISTA (cuáles son, pasame los números, quiénes): dale la lista COMPLETA, un renglón por cada uno con su número de teléfono, sin resumir ni dar "algunos ejemplos"; después, en dos líneas, qué haría con eso. Si pide dos cosas, contestá las dos por separado.
Las ventas "sin confirmar" son posibles ventas: nunca las cuentes como hechas; decí que falta que él las confirme.
CÓMO CONTESTAR: primero la respuesta directa en 1 o 2 líneas; después la evidencia (números, nombres, fechas de los datos de abajo); después qué harías y quién. Contestá también las sub-preguntas de "LO QUE ENTENDIMOS" aunque él no las haya escrito. Si te falta un dato para afirmar algo, decí cuál y cómo medirlo. Si no estás de acuerdo con lo que plantea, decilo con el dato. Texto plano, sin asteriscos ni títulos con numerales.
Si te pide que cambies algo (una decisión, una regla, dejar de hacer algo), guardalo en "guardar" como decisión. Si propone probar algo medible, ponelo en "hipotesis" (métrica de la lista, meta numérica). Si te corrige un análisis, guardá la corrección como aprendizaje y no repitas el error.
PLAN DE CONTENIDO (lo que hay que publicar cada día en la cuenta principal te.importamos.arg y en la de moda teimportamosmoda.arg; Manuel lo ve en el panel):
${planTxt}
Si Manuel pregunta qué hay que subir, contestá EXACTO con este plan (día, cuenta, número de historia, tema, palabra), sin agregar nada que no esté. Si te pide proponer, armar o ajustar historias, videos o carruseles (de un día, una semana o un mes), devolvé en "plan" los renglones a crear o cambiar; en "respuesta" NO los copies (el panel agrega solo la lista día por día): explicá en 2 a 4 líneas por qué esa semana y qué dato respalda cada elección. Cada renglón: {"dia":"AAAA-MM-DD","cuenta":"principal|moda","tipo":"historia|video|carrusel","n":número de orden en ese día,"tema":"qué se muestra, concreto","detalle":"cómo (opcional)","palabra":"palabra que tiene que escribir la gente (opcional)","hora":"HH:MM solo si Manuel pidió horarios","propuesta":true}. Lo que proponés va con "propuesta":true; cuando Manuel lo aprueba ("dale", "va", "confirmado") mandá esos mismos renglones con "propuesta":false. Para cambiar uno existente usá su mismo dia, cuenta, tipo y n (o su "id" de corchetes); para sacarlo {"id":"...","borrar":true}; si dice que ya lo subió {"id":"...","estado":"hecho"}. Al ajustar, cambiá SOLO lo que pidió (no reescribas temas que no mencionó) y mandá solo los campos que cambian junto con el "id"; para borrar un dato mandalo vacío (ej. {"id":"...","hora":""}). Seguí la estructura que ya tiene el plan (qué número de historia es producto o cupo y cuál es video de confianza) y basá cada propuesta en datos: productos que más se piden, cupos que trajeron consultas, formatos que funcionaron. Fechas siempre desde hoy en adelante. Si no pidió planificar, "plan" va vacío.
${MANUAL.comun}
${A === "mesa" ? "" : MANUAL[A] + "\n"}${REGLAS}
INFORMES DE HOY: ${JSON.stringify(informes)}
HIPÓTESIS: ${JSON.stringify(est.hipotesis.slice(0, 10).map((x) => ({ texto: x.texto, metrica: x.metrica, base: x.base, actual: x.actual, meta: x.meta, vence: x.vence, estado: x.estado })))}
HECHOS:
${textoHechos(h, partes)}
${datos.length ? "DATOS BUSCADOS PARA ESTA PREGUNTA:\n" + datos.join("\n\n") + "\n" : ""}${charla ? "CHARLA RECIENTE:\n" + charla + "\n" : ""}LO QUE ENTENDIMOS DE SU MENSAJE: ${entendi || "(tomalo literal)"}
MANUEL: ${q}
Respondé SOLO JSON: {"plan":[los cambios al plan de contenido; ej. sacar el horario de un renglón: {"id":"2026-12-14|principal|historia|2","hora":""}; vacío si no pidió cambiar el plan],"respuesta":"texto, con saltos de línea (\\n) entre ideas y un renglón por elemento en las listas","guardar":[{"tipo":"decision|preferencia|aprendizaje","texto":"máximo 250 caracteres"}],"hipotesis":[{"texto":"","accion":"","metrica":"","meta":número,"dias":7}],"seguir":["hasta 2 preguntas cortas que le convendría hacerte después"]}`, { prioridad: true }).catch(() => null);
  let cambiosPlan = null;
  if (Array.isArray(r?.plan) && r.plan.length) cambiosPlan = await C.aplicarCambios(env, r.plan, "agente " + A).catch((e) => ({ hechos: [], errores: [String(e?.message || e)] }));
  let respuesta = r?.respuesta ? String(r.respuesta).replace(/\*\*/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 9000) : "No pude responder ahora (la IA no tiene cupo). Probá en un rato.";
  // Pidió cambiar el plan y la IA no mandó cambios: que no parezca hecho
  if (!cambiosPlan && r?.respuesta && C.pideCambioPlan(q)) respuesta += "\n\nOjo: no se guardó ningún cambio en el plan de contenido. Pedímelo de nuevo más concreto (qué día y qué historia) o editalo en \"Lo que hay que publicar\".";
  if (cambiosPlan) {
    const lista = cambiosPlan.hechos.length ? await C.textoCambios(env, r.plan).catch(() => "") : "";
    const prop = r.plan.some((c) => c.propuesta);
    respuesta += `\n\n${lista ? lista + "\n\n" : ""}${cambiosPlan.hechos.length ? `${cambiosPlan.hechos.length} cambios guardados en "Lo que hay que publicar".${prop ? ' Quedan como propuesta: decime qué cambiar, o "dale" para confirmarla.' : ""}` : ""}${cambiosPlan.errores.length ? ` No pude guardar ${cambiosPlan.errores.length}: ${cambiosPlan.errores.slice(0, 3).join("; ")}.` : ""}`;
  }
  await env.DB.batch([env.DB.prepare("INSERT INTO mesa_chat (ts, rol, texto, agente) VALUES (?,?,?,?)").bind(Date.now(), "u", q, A), env.DB.prepare("INSERT INTO mesa_chat (ts, rol, texto, agente) VALUES (?,?,?,?)").bind(Date.now() + 1, "a", respuesta, A)]);
  for (const g of (r?.guardar || []).slice(0, 3)) if (g?.texto) await env.DB.prepare("INSERT INTO ag_mem (ts, tipo, texto) VALUES (?,?,?)").bind(Date.now(), ["decision", "preferencia", "aprendizaje"].includes(g.tipo) ? g.tipo : "aprendizaje", corto(g.texto, 250)).run().catch(() => {});
  if (r?.hipotesis?.length) await crearHipotesis(env, h, "manuel", r.hipotesis);
  return { respuesta, agente: A, plan: !!cambiosPlan?.hechos.length, entendi: r?.respuesta ? entendi : "", consultas: pedidas.map((c) => c.tipo + (c.q ? ": " + corto(c.q, 40) : "")), seguir: (Array.isArray(r?.seguir) ? r.seguir : []).slice(0, 2).map((x) => corto(x, 140)).filter(Boolean) };
}
export async function apiMesa(env, req, url, iaJSON, body = null) {
  await prepararMesa(env);
  const json = (d) => Response.json(d, { headers: { "Cache-Control": "no-store" } });
  if (req.method !== "POST") {
    if (url.searchParams.get("ml") === "1") return json(await recomendacionesMercadoLibre(env));
    if (url.searchParams.get("mlapi") === "1") { const { estadoML } = await import("./mlapi.js"); return json(await estadoML(env)); }
    if (url.searchParams.get("tend")) { const { tendenciasPanel } = await import("./tendencias.js"); return json(await tendenciasPanel(env, url.searchParams.get("tend"))); }
    if (url.searchParams.get("cand") === "1") { const { listaCandidatos } = await import("./candidatos.js"); return json(await listaCandidatos(env)); }
    if (url.searchParams.get("hechos") === "1") return json(await hechos(env));
    return json(await estadoMesa(env));
  }
  const b = body || (await req.json().catch(() => ({})));   // apiTablero ya leyó el cuerpo: lo recibe por parámetro
  if (b.accion === "correr") { if (!iaJSON) return json({ error: "sin IA" }); const r = await correrMesa(env, iaJSON, { forzar: true, profundo: !!b.profundo, motivo: "panel" }); return json({ ok: r.ok, integrador: r.integrador, cerradas: r.cerradas, sin_ia: !r.ok }); }
  if (b.accion === "preguntar") { if (!iaJSON) return json({ error: "sin IA" }); return json(await preguntarMesa(env, iaJSON, b.pregunta, b.agente)); }
  if (b.accion === "fuentes") {
    const lim = (x) => [...new Set(String(x || "").split(/[\s,;]+/).map((t) => t.trim().replace(/^[@#]/, "").replace(/[^\w.\-áéíóúñ]/gi, "").slice(0, 40)).filter(Boolean))].slice(0, 12);
    const f = { hashtags: lim(b.hashtags), perfiles: lim(b.perfiles) };
    await kvPut(env, "virales_fuentes", JSON.stringify(f)); return json({ ok: true, fuentes: f });
  }
  if (b.accion === "idea" && b.id && ["util", "hecha", "descartada", "nueva"].includes(b.estado)) { await env.DB.prepare("UPDATE mesa_ideas SET estado=?, nota=? WHERE id=?").bind(b.estado, corto(b.nota, 200) || null, String(b.id)).run(); return json({ ok: true }); }
  if (b.accion === "mlapi_correr") { const { cronMLApi } = await import("./mlapi.js"); return json(await cronMLApi(env, Date.now(), { forzar: true })); }
  if (b.accion === "cand_correr") { const { cronCandidatos } = await import("./candidatos.js"); return json(await cronCandidatos(env, Date.now(), { forzar: true })); }
  if (b.accion === "ml_feedback") {
    const clave = claveML(b.clave), estado = String(b.estado || "");
    if (!clave || !["interesa", "probado", "descartada"].includes(estado)) return json({ error: "señal inválida" });
    await env.DB.prepare("INSERT OR REPLACE INTO ml_feedback (clave, estado, nota, ts) VALUES (?,?,?,?)").bind(clave, estado, corto(b.nota, 200) || null, Date.now()).run();
    return json({ ok: true });
  }
  // "No fue venta": la señal de pago de ese chat deja de contarse (misma marca que usa el panel viejo)
  if (b.accion === "venta_no" && /^\d{8,16}$/.test(String(b.conv || ""))) { await env.DB.batch([env.DB.prepare("UPDATE w_hito SET oculto=1 WHERE conv=? AND tipo IN ('venta','comprobante')").bind(String(b.conv)), env.DB.prepare("INSERT OR REPLACE INTO w_hito (id, conv, tipo, ts, dato) VALUES (?,?,'no_venta',?,'el dueño marcó que no fue venta')").bind("nv:" + b.conv, String(b.conv), Date.now())]); await env.DB.prepare("DELETE FROM kv WHERE k='mesa_hechos'").run().catch(() => {}); return json({ ok: true }); }
  if (b.accion === "virales_leer") { await kvPut(env, "vir_forzar", Date.now()); return json({ ok: true }); }
  if (b.accion === "hipotesis" && b.id && ["descartada", "activa"].includes(b.estado)) { await env.DB.prepare("UPDATE mesa_hip SET estado=? WHERE id=?").bind(b.estado, String(b.id)).run(); return json({ ok: true }); }
  return json({ error: "acción desconocida" });
}
// Tendencias de Mercado Libre leídas desde la PC (sender/tendencias_ml.py)
export async function guardarML(env, b) {
  await prepararMesa(env);
  const items = (Array.isArray(b?.items) ? b.items : []).slice(0, 80).map((t) => ({ palabra: corto(t.palabra, 60), categoria: corto(t.categoria, 40), tipo: corto(t.tipo, 30), puesto: +t.puesto || null, resultados: +t.resultados || null, precio_min: +t.precio_min || null, precio_max: +t.precio_max || null, vendidos: corto(t.vendidos, 30), top: (Array.isArray(t.top) ? t.top : []).slice(0, 10).map((x) => { const u = corto(x.url, 500); const segura = /^https:\/\/([a-z0-9-]+\.)*mercadolibre\.com\.ar\//i.test(u); const f = { titulo: corto(x.titulo, 80), precio: +x.precio || null, vendidos: corto(x.vendidos, 30), url: segura ? u : "" }; if ("full" in x) Object.assign(f, { full: !!x.full, oficial: !!x.oficial, ad: !!x.ad, gratis: !!x.gratis, mas_vendido: !!x.mas_vendido, calif: +x.calif > 0 && +x.calif <= 5 ? +x.calif : null, vendidos_n: +x.vendidos_n > 0 ? Math.round(+x.vendidos_n) : null }); return f; }) })).filter((t) => t.palabra);
  const ts = Date.now(), dia = diaAR(ts);
  if (items.length) await env.DB.batch(items.map((t, i) => {
    const clave = claveML(t.palabra);
    return env.DB.prepare("INSERT OR REPLACE INTO ml_observaciones (id, ts, dia, clave, palabra, categoria, tipo, puesto, resultados, precio_min, precio_max, vendidos, top) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(`${ts}:${i}:${Math.random().toString(36).slice(2, 6)}:${clave.slice(0, 30)}`, ts, dia, clave, t.palabra, t.categoria, t.tipo, t.puesto, t.resultados, t.precio_min, t.precio_max, t.vendidos, JSON.stringify(t.top));
  }));
  // La API de Mercado Libre manda de a partes (acumular): la lista "actual" junta todas las partes del mismo día
  let lista = items;
  if (b?.acumular) { try { const prev = JSON.parse((await kvGet(env, "ml_tendencias")) || "null"); if (prev && diaAR(prev.ts) === dia) { const nuevas = new Set(items.map((t) => claveML(t.palabra))); lista = [...prev.items.filter((t) => !nuevas.has(claveML(t.palabra))), ...items].slice(-400); } } catch {} }
  await kvPut(env, "ml_tendencias", JSON.stringify({ ts, items: lista }));
  await env.DB.prepare("DELETE FROM ml_observaciones WHERE ts<?").bind(ts - 180 * DIA).run().catch(() => {});
  await env.DB.prepare("DELETE FROM ml_feedback WHERE ts<?").bind(ts - 180 * DIA).run().catch(() => {});
  return { ok: true, guardadas: items.length, historial: true, ts };
}

// Diagnóstico (solo lectura, con el token del lector): los hechos tal como los ven los agentes y el último estado
export async function diagMesa(env) { const h = await hechos(env); return { texto: textoHechos(h), hechos: h, estado: await estadoMesa(env) }; }

// ---------------------------------------------------------------------------
// WEB (PostHog): DOMINGO POR MEDIO a las 08:05 (hora AR) se saca una foto de los insights de PostHog (últimos 14 días, FOTO_CADA_DIAS)
// y la mesa corre una vez con esos datos nuevos (avisa por Telegram). Así el lunes ya se sabe qué cupos sacar y la info nueva no cae
// a mitad de semana. El calendario es fijo: "Analizar ahora" del panel saca una foto extra pero NO corre la fecha del próximo domingo.
// Entre fotos, las corridas de todos los días siguen viendo la última. Si PostHog falla, reintenta cada hora ese mismo domingo.
const FOTO_ANCLA = Date.parse("2026-12-13T00:00:00-03:00");   // domingo 13/12/2026: primera foto con este calendario (el 06/12 no); de ahí, cada 2 semanas (27/12, 10/01…)
const FOTO_HORA = 8 * H + 5 * 60e3;                            // 08:05 hora AR, siempre a la misma hora
const inicioDiaAR = (ts) => Date.parse(diaAR(ts) + "T00:00:00-03:00");
const domingoDeFoto = (ts) => { const d0 = inicioDiaAR(ts), sem = Math.round((d0 - FOTO_ANCLA) / (7 * DIA)); return new Date(ts - AR).getUTCDay() === 0 && sem >= 0 && sem % 2 === 0; };
// La próxima foto programada (domingo por medio, 08:05) que todavía no se sacó
export function proximaFotoWeb(ahora = Date.now(), ult = 0) {
  for (let i = 0; i <= 28; i++) {
    const t = inicioDiaAR(ahora) + i * DIA + FOTO_HORA;
    if (domingoDeFoto(t) && t + 6 * H > ahora && !(ult >= t - 5 * 60e3 && ult < t + 6 * H)) return t;
  }
  return null;
}
export async function cronFotoWeb(env, iaJSON, ts = Date.now(), avisar = null, { forzar = false } = {}) {
  if (!env.DB || !env.POSTHOG_PERSONAL_KEY || !env.POSTHOG_PROJECT_ID) return { ok: false, motivo: "faltan las claves de PostHog" };
  if (!forzar && new Date(ts).getUTCMinutes() !== 5) return { ok: false, motivo: "no es la hora" };
  if (!forzar && !(domingoDeFoto(ts) && ts - inicioDiaAR(ts) >= FOTO_HORA - 5 * 60e3)) return { ok: false, motivo: "no toca: va domingo por medio a las 08:05" };
  await prepararMesa(env);
  const ult = +((await kvGet(env, "posthog_foto_ts")) || 0);
  if (!forzar && ult >= inicioDiaAR(ts) + FOTO_HORA - 5 * 60e3) return { ok: false, motivo: "la foto de este domingo ya está" };
  const foto = await fotoWeb(env, { ahora: ts });
  if (!foto.ok) { console.log("PostHog foto:", foto.falta); return foto; }
  const previa = await kvGet(env, "posthog_foto");
  if (previa) await kvPut(env, "posthog_foto_ant", previa);
  await kvPut(env, "posthog_foto", JSON.stringify(foto).slice(0, 60000));
  await kvPut(env, "posthog_foto_ts", ts);
  const mesa = env.MESA === "0" ? null : await correrMesa(env, iaJSON, { forzar: true, motivo: "posthog", avisar, ahora: ts }).catch((e) => (console.log("Mesa tras PostHog:", e?.stack || e), null));
  return { ok: true, foto, mesa: !!mesa?.ok };
}
export async function estadoFotoWeb(env) {
  await prepararMesa(env);
  let foto = null; try { foto = JSON.parse((await kvGet(env, "posthog_foto")) || "null"); } catch {}
  const ult = +((await kvGet(env, "posthog_foto_ts")) || 0);
  return { foto, proxima: proximaFotoWeb(Date.now(), ult), cada_dias: FOTO_CADA_DIAS, claves: !!(env.POSTHOG_PERSONAL_KEY && env.POSTHOG_PROJECT_ID) };
}
