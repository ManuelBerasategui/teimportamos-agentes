// ============================================================================
// VIRALES DE UN PRODUCTO Y CUENTAS DE LA COMPETENCIA (los pide una persona en la pestaña Pedidos del panel)
// ----------------------------------------------------------------------------
// El panel deja el pedido en "ped_busq"; este worker lo lanza en Apify, junta el resultado y guarda los videos en "ped_vid".
// Nunca busca por su cuenta. Entra en el mismo tope mensual que el resto (MAX_USD_MES). Apagar: PEDIDOS=0.
//   producto: búsqueda de TikTok, 20 videos de los últimos 6 meses (~USD 0,10)
//   cuenta:   últimos 20 videos de una cuenta de Instagram o TikTok (~USD 0,05 a 0,08)
// ============================================================================
import { normalizarTT, normalizarIG, IDEAS } from "./ideas.js";

export const PEDIDOS = { videos: 20, usd: 0.1, topeRun: 0.5, minutosMax: 25, guardar: 12, porVuelta: 2, dias: 200 };
// El panel (cotizador/src/pedidos.js) tiene una copia idéntica de este esquema
export const ESQUEMA_PED = [
  "CREATE TABLE IF NOT EXISTS ped_busq (id INTEGER PRIMARY KEY AUTOINCREMENT, tipo TEXT, clave TEXT, termino TEXT, estado TEXT, run TEXT, pedida_ts INTEGER, desde INTEGER, fin_ts INTEGER, leidos INTEGER, costo REAL, error TEXT, quien TEXT)",
  "CREATE INDEX IF NOT EXISTS ped_busq_estado ON ped_busq(estado)",
  "CREATE TABLE IF NOT EXISTS ped_vid (id TEXT, clave TEXT, ts INTEGER, red TEXT, autor TEXT, link TEXT, texto TEXT, vistas INTEGER, likes INTEGER, comentarios INTEGER, compartidos INTEGER, guardados INTEGER, seguidores INTEGER, estado TEXT DEFAULT 'nuevo', motivo TEXT, leido INTEGER, PRIMARY KEY (clave, id))",
];
const n = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
const DIA = 86400e3;
const mesAR = (ts) => new Date(ts - 3 * 3600e3).toISOString().slice(0, 7);

// Primero lo que se despegó de verdad: muchas vistas, o muchas más vistas que seguidores
export const puntaje = (v) => Math.log10(v.vistas + 1) + Math.min(2, Math.log10(1 + (v.seguidores ? v.vistas / v.seguidores : 1)));

export async function guardarPedido(env, b, items, ahora, propio = "") {
  const norm = b.tipo === "cuenta" && b.clave.startsWith("c:instagram:") ? normalizarIG : normalizarTT, unicos = new Map();
  for (const it of items) { const v = norm(it); if (v && v.vistas && (b.tipo === "cuenta" || (ahora - v.ts <= PEDIDOS.dias * DIA && v.autor !== propio.toLowerCase()))) unicos.set(v.id, v); }
  let l = [...unicos.values()];
  l = b.tipo === "cuenta" ? l.sort((a, c) => c.ts - a.ts).slice(0, PEDIDOS.videos) : l.sort((a, c) => puntaje(c) - puntaje(a)).slice(0, PEDIDOS.guardar);
  if (l.length) await env.DB.batch(l.map((v) => env.DB.prepare("INSERT INTO ped_vid (id,clave,ts,red,autor,link,texto,vistas,likes,comentarios,compartidos,guardados,seguidores,leido) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(clave,id) DO UPDATE SET vistas=excluded.vistas, likes=excluded.likes, comentarios=excluded.comentarios, compartidos=excluded.compartidos, guardados=excluded.guardados, seguidores=excluded.seguidores, leido=excluded.leido")
    .bind(v.id, b.clave, v.ts, v.red, v.autor, v.link, v.texto, v.vistas, v.likes, v.comentarios, v.compartidos, v.guardados, v.seguidores || null, ahora)));
  return l.length;
}

function entrada(b) {
  if (b.tipo === "producto") return { actor: IDEAS.actorTT, input: { searchQueries: [b.termino], searchSection: "/video", videoSearchDateFilter: "LAST_6_MONTHS", resultsPerPage: PEDIDOS.videos, shouldDownloadVideos: false, shouldDownloadCovers: false } };
  const [, red, usuario] = b.clave.split(":");   // "c:instagram:usuario"
  return red === "instagram" ? { actor: IDEAS.actorIGReel, input: { username: [usuario], resultsLimit: PEDIDOS.videos, skipPinnedPosts: true } }
    : { actor: IDEAS.actorTT, input: { profiles: [usuario], profileScrapeSections: ["videos"], profileSorting: "latest", excludePinnedPosts: true, resultsPerPage: PEDIDOS.videos, shouldDownloadVideos: false, shouldDownloadCovers: false } };
}

// Una vuelta (cron cada 2 minutos del buscador)
export async function vueltaPedidos(env, { apify, gastoMes, topeMes, ahora = Date.now(), propio = "" }) {
  if (!env.APIFY_TOKEN || env.PEDIDOS === "0") return "";
  await env.DB.batch(ESQUEMA_PED.map((x) => env.DB.prepare(x)));
  const l = (await env.DB.prepare("SELECT * FROM ped_busq WHERE estado IN ('pedida','leyendo') ORDER BY id LIMIT 10").all()).results || [], log = [];
  const cerrar = (b, estado, d = {}) => env.DB.prepare("UPDATE ped_busq SET estado=?, fin_ts=?, leidos=?, costo=?, error=? WHERE id=?").bind(estado, ahora, d.leidos ?? null, d.costo ?? null, d.error ? String(d.error).slice(0, 200) : null, b.id).run();
  for (const b of l.filter((x) => x.estado === "leyendo")) {
    const s = await apify(env, `/actor-runs/${b.run}`), d = s.j?.data;
    if (s.ok && ["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(d?.status)) {
      const costo = n(d.usageTotalUsd), k = "tt_costo:" + mesAR(ahora);
      // Mismo contador de gasto que el TikTok propio y las ideas
      await env.DB.prepare("INSERT INTO kv (k,v,exp) VALUES (?,?,NULL) ON CONFLICT(k) DO UPDATE SET v=CAST(kv.v AS REAL)+CAST(excluded.v AS REAL), exp=NULL").bind(k, String(costo)).run();
      const ds = d.defaultDatasetId ? await apify(env, `/datasets/${d.defaultDatasetId}/items?clean=true&limit=100`) : null;
      const guardados = ds?.ok && Array.isArray(ds.j) ? await guardarPedido(env, b, ds.j, ahora, propio) : 0;
      if (guardados) await cerrar(b, "lista", { leidos: guardados, costo });
      else await cerrar(b, "error", { costo, error: d.status !== "SUCCEEDED" ? "Apify cortó la lectura (" + d.status + ")" : b.tipo === "cuenta" ? "no encontró videos: puede que la cuenta no exista o sea privada" : "no encontró videos con esa búsqueda" });
      log.push(`Pedidos: ${b.clave}, ${guardados} videos, USD ${costo.toFixed(3)}`);
    } else if (ahora - b.desde > PEDIDOS.minutosMax * 60e3) {
      await apify(env, `/actor-runs/${b.run}/abort`, { method: "POST" });
      await cerrar(b, "error", { error: "la lectura tardó demasiado y se cortó" }); log.push("Pedidos: vencida " + b.clave);
    }
  }
  for (const b of l.filter((x) => x.estado === "pedida").slice(0, PEDIDOS.porVuelta)) {
    const gasto = await gastoMes(env), enCurso = PEDIDOS.usd * (l.filter((x) => x.estado === "leyendo").length + 1);
    if (gasto + enCurso > topeMes) { await cerrar(b, "error", { error: `se llegó al tope de Apify del mes (USD ${gasto.toFixed(2)} de ${topeMes}). Vuelve el 1` }); log.push("Pedidos: tope del mes"); continue; }
    const { actor, input } = entrada(b), q = new URLSearchParams({ maxItems: String(PEDIDOS.videos), maxTotalChargeUsd: String(PEDIDOS.topeRun), timeout: "900" });
    const r = await apify(env, `/acts/${actor}/runs?${q}`, { method: "POST", body: JSON.stringify(input) });
    if (!r.ok || !r.j?.data?.id) { await cerrar(b, "error", { error: "Apify no aceptó la lectura: " + (r.err || r.status) }); continue; }
    await env.DB.prepare("UPDATE ped_busq SET estado='leyendo', run=?, desde=? WHERE id=?").bind(r.j.data.id, ahora, b.id).run();
    b.estado = "leyendo"; log.push("Pedidos: lanzada " + b.clave);
  }
  return log.join(" · ");
}
