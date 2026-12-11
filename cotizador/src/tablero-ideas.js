// ============================================================================
// TABLERO DE IDEAS (arriba de todo en la pestaña Ideas virales): cada idea que se está probando, con qué productos
// ya se grabó, cómo le fue a cada video y qué falta. Los datos viven en D1 (prod_ideas y prod_videos), nunca en el repo.
// Las vistas se leen solas de ig_posts y tt_posts: se cruza cada video publicado con el post de la misma hora.
// ============================================================================
export const PRODUCTOS = ["mallas", "remeras", "zapatillas", "otro"];
export const DECISIONES = ["", "funciono", "no", "pausa"];
export const ESQUEMA_IDEAS = "CREATE TABLE IF NOT EXISTS prod_ideas (clave TEXT PRIMARY KEY, titulo TEXT, que TEXT, ref TEXT, link TEXT, desde TEXT, productos TEXT, orden INTEGER, decision TEXT, nota TEXT, creado_ts INTEGER)";
export const LEER_A_LAS = 72 * 3600e3;                 // antes de 72 h las vistas todavía suben: no se juzga
export const PEGO = 1.5, FLOJO = 0.7;                  // contra lo normal de la cuenta (mediana de 60 días)
const CERCA = 15 * 60e3, DIA = 864e5;

export const mediana = (l) => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
export const tsDe = (f) => (f ? Date.parse(f.length === 10 ? f + "T12:00:00-03:00" : f) : NaN);

// Post de la cuenta principal que salió a la misma hora que el video (solo si la fecha tiene hora)
function cruzar(posts, v) {
  if (v.cuenta !== "principal" || v.estado !== "publicado" || String(v.publicado).length < 16) return null;
  const t = tsDe(v.publicado), p = posts.reduce((m, x) => (!m || Math.abs(x.ts - t) < Math.abs(m.ts - t) ? x : m), null);
  return p && Math.abs(p.ts - t) <= CERCA ? p : null;
}
export function medir(videos, ig, tt, ahora = Date.now()) {
  // Menos de 20 vistas son posts con falla de Instagram o borrados: no cuentan para "lo normal"
  const base = (l) => { const v = l.filter((x) => x.ts > ahora - 60 * DIA && x.ts < ahora - LEER_A_LAS && x.vistas >= 20).map((x) => x.vistas); return v.length >= 8 ? mediana(v) : null; };
  const bases = { ig: base(ig), tiktok: base(tt) };
  const datos = (x) => ({ vistas: x.vistas || 0, guardados: x.guardados || 0, comentarios: x.comentarios || 0, link: x.link });
  for (const v of videos) {
    const a = cruzar(ig, v), b = cruzar(tt, v), t = tsDe(v.publicado), r = v.redes || [];
    v.ig = a && r.includes("ig") ? datos(a) : null;
    v.tt = b && r.includes("tiktok") ? datos(b) : null;
    const ri = v.ig && bases.ig ? v.ig.vistas / bases.ig : null, rt = v.tt && bases.tiktok ? v.tt.vistas / bases.tiktok : null;
    v.veces = ri ?? rt;
    v.marca = v.estado !== "publicado" ? v.estado : t > ahora ? "programado" : ahora - t < LEER_A_LAS ? "midiendo" : v.veces == null ? "sindato"
      : Math.max(ri ?? 0, rt ?? 0) >= PEGO ? "pego" : v.veces < FLOJO ? "flojo" : "normal";
  }
  return bases;
}
const PESO = { pego: 8, normal: 7, flojo: 6, sindato: 5, midiendo: 4, programado: 3, hecho: 2, pendiente: 1 };
const LEIDO = ["pego", "normal", "flojo"];

// Qué falta y cómo viene cada idea. Regla: un video por producto, se lee a las 72 h, y con 2 o más que pegan, funcionó.
export function armarTablero(ideas, videos) {
  return ideas.map((i) => {
    const prods = String(i.productos || PRODUCTOS.join(",")).split(",").filter(Boolean), suyos = videos.filter((v) => v.idea === i.clave);
    const celdas = prods.map((p) => {
      const l = suyos.filter((v) => v.producto === p).sort((a, b) => PESO[b.marca] - PESO[a.marca] || (b.veces || 0) - (a.veces || 0));
      return { producto: p, marca: l[0]?.marca || "falta", videos: l.map((v) => v.codigo) };
    });
    const con = (...m) => celdas.filter((c) => m.includes(c.marca)).map((c) => c.producto);
    const faltan = con("falta", "pendiente"), enCola = con("hecho", "programado");
    const leidos = suyos.filter((v) => LEIDO.includes(v.marca)), pegaron = leidos.filter((v) => v.marca === "pego").length;
    const estado = i.decision || (faltan.length ? "falta" : enCola.length ? "subir" : suyos.some((v) => v.marca === "midiendo" || v.marca === "programado") ? "midiendo" : con("sindato").length ? "mirar" : pegaron >= 2 ? "gano" : pegaron === 1 ? "dudosa" : "perdio");
    return { ...i, productos: prods, celdas, faltan, enCola, listos: prods.length - faltan.length, total: prods.length, videos: suyos.length, leidos: leidos.length, pegaron, estado };
  }).sort((a, b) => (a.decision ? 1 : 0) - (b.decision ? 1 : 0) || (a.orden || 99) - (b.orden || 99) || a.clave.localeCompare(b.clave));
}

const todas = async (env, sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results || [];
export async function tablero(env, videos) {
  const desde = Date.now() - 61 * DIA, campos = "ts, link, vistas, guardados, comentarios";
  const leer = async (sql) => { try { return await todas(env, sql, desde); } catch { return []; } };   // la tabla puede no existir todavía
  // tiempo_ms > 0 deja solo los videos (los carruseles no tienen)
  const bases = medir(videos, await leer(`SELECT ${campos} FROM ig_posts WHERE ts>? AND tiempo_ms>0`), await leer(`SELECT ${campos} FROM tt_posts WHERE ts>?`));
  return { ideas: armarTablero(await todas(env, "SELECT * FROM prod_ideas"), videos), bases, productos: PRODUCTOS };
}

// Agregar o cambiar una idea del tablero (los campos que no vienen no se tocan)
export async function guardarIdea(env, b) {
  const s = (v, n) => String(v ?? "").trim().slice(0, n), clave = s(b.clave, 30).toUpperCase().replace(/[^A-Z0-9_]+/g, "_");
  if (!clave) throw new Error("falta la clave de la idea");
  const a = (await env.DB.prepare("SELECT * FROM prod_ideas WHERE clave=?").bind(clave).first()) || {}, o = { ...a };
  for (const [k, n] of [["titulo", 160], ["que", 400], ["ref", 40], ["nota", 600]]) if (b[k] !== undefined) o[k] = s(b[k], n);
  if (b.link !== undefined) { o.link = s(b.link, 300); if (o.link && !/^https:\/\//.test(o.link)) throw new Error("el link tiene que empezar con https://"); }
  if (b.desde !== undefined) { o.desde = s(b.desde, 10); if (o.desde && !/^\d{4}-\d{2}-\d{2}$/.test(o.desde)) throw new Error("desde: usá AAAA-MM-DD"); }
  if (b.orden !== undefined) o.orden = +b.orden || 99;
  if (b.decision !== undefined) { o.decision = s(b.decision, 20); if (!DECISIONES.includes(o.decision)) throw new Error(`decision: "${o.decision}" no va`); }
  if (b.productos !== undefined) {
    const l = (Array.isArray(b.productos) ? b.productos : s(b.productos, 200).split(",")).map((x) => String(x).trim()).filter(Boolean);
    if (!l.length || l.some((x) => !PRODUCTOS.includes(x))) throw new Error(`productos: usá ${PRODUCTOS.join(", ")}`);
    o.productos = [...new Set(l)].join(",");
  }
  if (!o.titulo) throw new Error("falta el título de la idea");
  await env.DB.prepare("INSERT OR REPLACE INTO prod_ideas (clave,titulo,que,ref,link,desde,productos,orden,decision,nota,creado_ts) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .bind(clave, o.titulo, o.que || "", o.ref || "", o.link || "", o.desde || new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), o.productos || PRODUCTOS.join(","), o.orden || 99, o.decision || "", o.nota || "", o.creado_ts || Date.now()).run();
  return clave;
}
export async function borrarIdea(env, b) {
  const c = String(b.clave || "").toUpperCase();
  await env.DB.prepare("DELETE FROM prod_ideas WHERE clave=?").bind(c).run();
  await env.DB.prepare("UPDATE prod_videos SET idea='' WHERE idea=?").bind(c).run();
  return c;
}
