// ============================================================================
// IDEAS VIRALES — cada 5 días busca videos que se despegaron (Instagram y TikTok, vía Apify) y propone cómo adaptarlos.
// ----------------------------------------------------------------------------
// Dos pasadas: 1) barrida por hashtags (rotan en cada corrida); 2) de las mejores, los últimos videos de la cuenta para
// confirmar: viral real = 5 veces la mediana de sus últimos 12. Después Gemini escribe el ángulo para Te Importamos.
// Plan gratis de Apify (USD 5/mes): cada corrida cuesta ~USD 0,45 (6 por mes ≈ 2,7) y entra en el tope MAX_USD_MES.
// Se guarda en "ideas_virales" (panel › Ideas virales) y en "virales" (la lee el agente de Redes de la mesa).
// ============================================================================
import { ESQUEMA_VIRALES } from "./virales.js";
import { usuarioTikTok } from "./tiktok.js";

export const IDEAS = {
  cadaDias: 5, dias: 30, veces: 5,
  tiktokPorRun: 4, igPorRun: 2, porHashtag: 12,
  confirmarTT: 3, confirmarIG: 2, ultimos: 12,
  usdCorrida: 0.5, topeActor: 0.25, minutosMax: 25, mostrarMax: 12,
  actorTT: "clockworks~tiktok-scraper", actorIGTag: "apify~instagram-hashtag-scraper", actorIGReel: "apify~instagram-reel-scraper",
};
export const TAGS_IG = ["importacionesdechina", "importaciongrupal", "importardesdechina", "cargaconsolidada", "compragrupal"];
export const TAGS_TT = ["ropadechina", "ropachina", "ropaimportada", "animacion3d", "videoia", "aianimation", "claudeanimation", "claudeai", "motiongraphics", "2danimation", "animacion2d", "explainervideo"];
const ANIMACION = new Set(["animacion3d", "videoia", "aianimation", "claudeanimation", "claudeai", "motiongraphics", "2danimation", "animacion2d", "explainervideo"]);

const ESQUEMA = "CREATE TABLE IF NOT EXISTS ideas_virales (id TEXT PRIMARY KEY, tanda INTEGER, ts INTEGER, red TEXT, autor TEXT, link TEXT, texto TEXT, tema TEXT, vistas INTEGER, likes INTEGER, comentarios INTEGER, compartidos INTEGER, guardados INTEGER, seguidores INTEGER, mediana INTEGER, veces REAL, confirmado INTEGER, claude INTEGER, puntaje REAL, angulo TEXT)";
const n = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
const DIA = 86400e3;
const mesAR = (ts) => new Date(ts - 3 * 3600e3).toISOString().slice(0, 7);
const kvGet = async (env, k) => (await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(k).first())?.v ?? null;
const kvPut = (env, k, v) => env.DB.prepare("INSERT INTO kv (k,v,exp) VALUES (?,?,NULL) ON CONFLICT(k) DO UPDATE SET v=excluded.v, exp=NULL").bind(k, String(v)).run();
const kvDel = (env, k) => env.DB.prepare("DELETE FROM kv WHERE k=?").bind(k).run();

export const tagsDeLaCorrida = (lista, vuelta, cuantos) => Array.from({ length: Math.min(cuantos, lista.length) }, (_, i) => lista[(vuelta + i * Math.floor(lista.length / cuantos)) % lista.length]);

export function normalizarTT(it) {
  const st = it.stats || {}, a = it.authorMeta || {};
  const id = String(it.id || ""), autor = String(a.name || a.uniqueId || "").toLowerCase();
  const ts = it.createTimeISO ? Date.parse(it.createTimeISO) : n(it.createTime) * 1000;
  if (!id || !ts || !autor) return null;
  return { id: "tt:" + id, ts, red: "tiktok", autor, link: it.webVideoUrl || `https://www.tiktok.com/@${autor}/video/${id}`, texto: String(it.text || "").slice(0, 600), tema: String(it.searchHashtag?.name || it.input || "").replace(/^#/, "").toLowerCase(),
    vistas: n(it.playCount ?? st.playCount), likes: n(it.diggCount ?? st.diggCount), comentarios: n(it.commentCount ?? st.commentCount), compartidos: n(it.shareCount ?? st.shareCount), guardados: n(it.collectCount ?? st.collectCount), seguidores: n(a.fans) };
}
export function normalizarIG(it) {
  const code = it.shortCode || "", autor = String(it.ownerUsername || "").toLowerCase(), ts = Date.parse(it.timestamp) || 0;
  if (!code || !ts || !autor) return null;
  return { id: "ig:" + code, ts, red: "instagram", autor, link: `https://www.instagram.com/reel/${code}/`, texto: String(it.caption || "").slice(0, 600), tema: String(it.searchTerm || (String(it.inputUrl || "").match(/tags\/([^/?]+)/) || [])[1] || "").toLowerCase(),
    vistas: n(it.videoPlayCount ?? it.igPlayCount ?? it.videoViewCount), likes: n(it.likesCount), comentarios: n(it.commentsCount), compartidos: n(it.sharesCount), guardados: 0, seguidores: 0 };
}

const minimo = (f) => (ANIMACION.has(f.tema) ? 80000 : 50000);
// Orden: muy por encima de los seguidores y con guardados y compartidos
const puntaje = (f) => Math.log10(f.vistas + 1) + Math.min(2, Math.log10(1 + (f.seguidores ? f.vistas / f.seguidores : 1))) + Math.min(2, ((f.compartidos + f.guardados) / (f.vistas || 1)) * 50);

export function candidatos(items, { propio = "", ahora = Date.now(), vistos = new Set() } = {}) {
  const unicos = new Map();
  for (const f of items) if (f && !vistos.has(f.id) && f.autor !== String(propio).toLowerCase() && ahora - f.ts <= IDEAS.dias * DIA && f.vistas >= 5000) unicos.set(f.id, { ...f, puntaje: puntaje(f), pasa: f.vistas >= minimo(f) });
  return [...unicos.values()].sort((a, b) => b.pasa - a.pasa || b.puntaje - a.puntaje);
}
export function mediana(l) { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length ? Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; }

async function lanzar(env, apify, actor, input, maxItems) {
  const q = new URLSearchParams({ maxItems: String(maxItems), maxTotalChargeUsd: String(IDEAS.topeActor), timeout: "900" });
  const r = await apify(env, `/acts/${actor}/runs?${q}`, { method: "POST", body: JSON.stringify(input) });
  return r.ok && r.j?.data?.id ? { id: r.j.data.id, actor } : { error: String(r.err || r.status).slice(0, 200), actor };
}
const entradaTT = (extra, porPagina) => ({ ...extra, resultsPerPage: porPagina, shouldDownloadVideos: false, shouldDownloadCovers: false, shouldDownloadSubtitles: false, shouldDownloadSlideshowImages: false, shouldDownloadAvatars: false });

// Sigue las corridas lanzadas; devuelve null mientras alguna no terminó
async function recoger(env, apify, runs, ahora) {
  const estados = [];
  for (const r of runs.filter((x) => x.id)) {
    const s = await apify(env, `/actor-runs/${r.id}`);
    const d = s.j?.data;
    if (!s.ok || !["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(d?.status)) return null;
    estados.push({ r, d });
  }
  const out = { items: {}, costo: 0, fallas: runs.filter((x) => x.error).map((x) => `${x.actor}: ${x.error}`) };
  for (const { r, d } of estados) {
    out.costo += n(d.usageTotalUsd);
    if (d.status !== "SUCCEEDED") out.fallas.push(`${r.actor}: ${d.status}`);
    const ds = d.defaultDatasetId ? await apify(env, `/datasets/${d.defaultDatasetId}/items?clean=true&limit=200`) : null;
    out.items[r.actor] = ds?.ok && Array.isArray(ds.j) ? ds.j : [];
  }
  // Mismo contador de gasto que el TikTok propio: entra en el tope mensual
  await kvPut(env, "tt_costo:" + mesAR(ahora), n(await kvGet(env, "tt_costo:" + mesAR(ahora))) + out.costo);
  return out;
}

export async function escribirAngulos(env, iaJSON) {
  const f = (await env.DB.prepare("SELECT id, red, autor, texto, tema, vistas FROM ideas_virales WHERE angulo IS NULL ORDER BY tanda DESC LIMIT 12").all()).results || [];
  if (!f.length || !iaJSON) return 0;
  const r = await iaJSON(env, `Sos el estratega de contenido de TE.IMPORTAMOS.ARG: importamos por encargo desde China y EE.UU. para gente que revende, con compras grupales (cupos). Los videos se miden por comentarios "CUPO" y entradas al grupo de WhatsApp.
Lo que nos funciona: historia en primera persona o búsqueda frustrada. Lo que no: comparar Mercado Libre contra China, producto solo, tono de bronca.
Para cada video viral de otra cuenta proponé en 2 o 3 oraciones cómo adaptarlo a nosotros: el gancho textual del primer segundo, qué se muestra y el cierre. Solo tenés el texto del posteo: no inventes lo que pasa en el video ni precios ni plazos.
${f.map((v, i) => `${i + 1}. [${v.red} #${v.tema}] @${v.autor}, ${v.vistas} vistas: "${String(v.texto).replace(/\s+/g, " ").slice(0, 280)}"`).join("\n")}
Respondé SOLO JSON en español rioplatense: {"r":[{"n":1,"angulo":"..."}]}`).catch(() => null);
  const ops = [];
  for (const y of r?.r || []) { const v = f[+y.n - 1]; if (v && y.angulo) ops.push(env.DB.prepare("UPDATE ideas_virales SET angulo=? WHERE id=?").bind(String(y.angulo).slice(0, 700), v.id)); }
  if (ops.length) await env.DB.batch(ops);
  return ops.length;
}

async function guardar(env, run, perfiles, ahora) {
  const historial = new Map();   // red:autor → vistas de sus últimos videos
  const filas = [...(perfiles.items[IDEAS.actorTT] || []).map(normalizarTT), ...(perfiles.items[IDEAS.actorIGReel] || []).map(normalizarIG)].filter(Boolean);
  for (const p of filas) { const k = p.red + ":" + p.autor; if (!historial.has(k)) historial.set(k, []); historial.get(k).push(p); }
  const finales = run.candidatos.map((c) => {
    const otros = (historial.get(c.red + ":" + c.autor) || []).filter((p) => p.id !== c.id).sort((a, b) => b.ts - a.ts).slice(0, IDEAS.ultimos);
    const med = otros.length >= 5 ? mediana(otros.map((p) => p.vistas)) : 0;
    const veces = med ? Math.round((c.vistas / med) * 10) / 10 : null;
    return { ...c, mediana: med || null, veces, confirmado: veces >= IDEAS.veces && c.pasa ? 1 : 0 };
  }).filter((c) => c.veces === null || c.veces >= 1.5);   // si es normal para esa cuenta, no es idea
  const lista = finales.sort((a, b) => b.confirmado - a.confirmado || b.pasa - a.pasa || b.puntaje - a.puntaje).slice(0, IDEAS.mostrarMax);
  await env.DB.batch([ESQUEMA, ...ESQUEMA_VIRALES].map((s) => env.DB.prepare(s)));
  const ops = [];
  for (const c of lista) {
    ops.push(env.DB.prepare("INSERT OR IGNORE INTO ideas_virales (id,tanda,ts,red,autor,link,texto,tema,vistas,likes,comentarios,compartidos,guardados,seguidores,mediana,veces,confirmado,claude,puntaje) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(c.id, ahora, c.ts, c.red, c.autor, c.link, c.texto, c.tema, c.vistas, c.likes, c.comentarios, c.compartidos, c.guardados, c.seguidores || null, c.mediana, c.veces, c.confirmado, /claude/i.test(c.texto) ? 1 : 0, c.puntaje));
    ops.push(env.DB.prepare("INSERT OR REPLACE INTO virales (id,ts,red,autor,link,texto,vistas,likes,comentarios,compartidos,guardados,seguidores,fuente,leido) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(c.id.slice(3), c.ts, c.red, c.autor, c.link, c.texto, c.vistas, c.likes, c.comentarios, c.compartidos, c.guardados, c.seguidores || null, "#" + c.tema, ahora));
  }
  ops.push(env.DB.prepare("DELETE FROM ideas_virales WHERE tanda < ?").bind(ahora - 90 * DIA));
  await env.DB.batch(ops);
  return { guardados: lista.length, confirmados: lista.filter((c) => c.confirmado).length };
}

// Una vuelta (cron cada 2 minutos del buscador)
export async function vueltaIdeas(env, { apify, gastoMes, topeMes, iaJSON, ahora = Date.now() }) {
  if (!env.APIFY_TOKEN || env.IDEAS_VIRALES === "0") return "";
  await env.DB.prepare(ESQUEMA).run();
  const run = JSON.parse((await kvGet(env, "ideas_run")) || "null");
  const fin = async (datos) => { await kvDel(env, "ideas_run"); await kvPut(env, "ideas_ultimo", JSON.stringify({ ts: ahora, ...datos })); };
  if (run) {
    const res = await recoger(env, apify, run.runs, ahora);
    if (!res) {
      if (ahora - run.desde <= IDEAS.minutosMax * 60e3) return "";
      for (const r of run.runs.filter((x) => x.id)) await apify(env, `/actor-runs/${r.id}/abort`, { method: "POST" });
      await fin({ error: "la lectura tardó demasiado y se cortó" }); return "Ideas: corrida vencida";
    }
    const costo = (run.costo || 0) + res.costo, fallas = [...(run.fallas || []), ...res.fallas];
    if (run.fase === 1) {
      const items = [...(res.items[IDEAS.actorTT] || []).map(normalizarTT), ...(res.items[IDEAS.actorIGTag] || []).map(normalizarIG)];
      const vistos = new Set(((await env.DB.prepare("SELECT id FROM ideas_virales").all()).results || []).map((x) => x.id));
      const todos = candidatos(items, { propio: usuarioTikTok(env), ahora, vistos });
      const cands = [...todos.filter((c) => c.red === "tiktok").slice(0, 14), ...todos.filter((c) => c.red === "instagram").slice(0, 8)];
      const autores = (red, max) => [...new Set(cands.filter((c) => c.red === red).map((c) => c.autor))].slice(0, max);
      const tt = autores("tiktok", IDEAS.confirmarTT), ig = autores("instagram", IDEAS.confirmarIG);
      if (!tt.length && !ig.length) { await fin({ leidos: items.length, guardados: 0, confirmados: 0, costo, fallas }); return "Ideas: nada que pase el filtro"; }
      const runs = [];
      if (tt.length) runs.push(await lanzar(env, apify, IDEAS.actorTT, entradaTT({ profiles: tt, profileScrapeSections: ["videos"], profileSorting: "latest" }, IDEAS.ultimos), tt.length * IDEAS.ultimos));
      if (ig.length) runs.push(await lanzar(env, apify, IDEAS.actorIGReel, { username: ig, resultsLimit: IDEAS.ultimos }, ig.length * IDEAS.ultimos));
      await kvPut(env, "ideas_run", JSON.stringify({ fase: 2, runs, desde: ahora, costo, fallas, leidos: items.length, candidatos: cands }));
      return "Ideas: confirmando contra la mediana de cada cuenta";
    }
    const g = await guardar(env, run, res, ahora);
    await fin({ leidos: run.leidos, ...g, costo, fallas });
    await escribirAngulos(env, iaJSON);
    return `Ideas: ${g.guardados} guardadas (${g.confirmados} virales confirmados), USD ${costo.toFixed(3)}`;
  }
  const forzar = !!(await kvGet(env, "ideas_forzar"));
  const ult = JSON.parse((await kvGet(env, "ideas_ultimo")) || "null");
  // Ángulos que quedaron sin escribir (la IA sin cupo): se reintenta una vez por hora
  if (new Date(ahora).getUTCMinutes() < 2) await escribirAngulos(env, iaJSON);
  if (!forzar && ult && ahora - ult.ts < IDEAS.cadaDias * DIA) return "";
  if (forzar) await kvDel(env, "ideas_forzar");
  const gasto = await gastoMes(env);
  if (gasto + IDEAS.usdCorrida > topeMes) {
    // Se vuelve a probar al día siguiente sin perder el turno
    await kvPut(env, "ideas_ultimo", JSON.stringify({ ts: ahora - (IDEAS.cadaDias - 1) * DIA, error: `tope de Apify del mes alcanzado (USD ${gasto.toFixed(2)} de ${topeMes})` }));
    return "Ideas: tope de Apify del mes";
  }
  const vuelta = n(await kvGet(env, "ideas_rot"));
  const tt = tagsDeLaCorrida(TAGS_TT, vuelta, IDEAS.tiktokPorRun), ig = tagsDeLaCorrida(TAGS_IG, vuelta, IDEAS.igPorRun);
  const runs = [
    await lanzar(env, apify, IDEAS.actorTT, entradaTT({ hashtags: tt }, IDEAS.porHashtag), tt.length * IDEAS.porHashtag),
    await lanzar(env, apify, IDEAS.actorIGTag, { hashtags: ig, resultsType: "reels", resultsLimit: IDEAS.porHashtag }, ig.length * IDEAS.porHashtag),
  ];
  if (!runs.some((r) => r.id)) { await kvPut(env, "ideas_ultimo", JSON.stringify({ ts: ahora - (IDEAS.cadaDias - 1) * DIA, error: "Apify no aceptó la lectura: " + runs[0].error })); return "Ideas: Apify rechazó la lectura"; }
  await kvPut(env, "ideas_rot", vuelta + 1);
  await kvPut(env, "ideas_run", JSON.stringify({ fase: 1, runs, desde: ahora }));
  return "Ideas: barrida lanzada (#" + [...tt, ...ig].join(" #") + ")";
}
