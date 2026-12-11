// ============================================================================
// VIDEOS EN PRODUCCIÓN (pestaña Videos del panel): qué reels están pendientes, hechos y publicados.
// Los datos viven en D1 (tabla prod_videos), nunca en el repo. Claude los actualiza desde otras sesiones con
// GET/POST /panel/p/api/videos (mismo login que el resto del panel). Contrato en el README.
// ============================================================================
import { tablero, guardarIdea, borrarIdea, ESQUEMA_IDEAS, PRODUCTOS } from "./tablero-ideas.js";
const ESQUEMA = "CREATE TABLE IF NOT EXISTS prod_videos (codigo TEXT PRIMARY KEY, titulo TEXT, cuenta TEXT, estado TEXT, archivo TEXT, hecho TEXT, publicado TEXT, redes TEXT, notas TEXT, creado_ts INTEGER, editado_ts INTEGER, quien TEXT)";
export const ESTADOS = ["pendiente", "hecho", "publicado"];
export const CUENTAS = ["moda", "principal"];
export const REDES = ["ig", "tiktok"];
const AR = 3 * 3600e3;
let listo = false;

const txt = (v, n = 300) => String(v ?? "").trim().slice(0, n);
const codigoDe = (v) => txt(v, 40).toUpperCase().replace(/\s+/g, "_");
const hoyAR = () => new Date(Date.now() - AR).toISOString().slice(0, 10);
// "2026-12-10" o "2026-12-10T19:30-03:00"; vacío = sin fecha. Cualquier otra cosa se rechaza.
function fecha(v, campo) {
  const s = txt(v, 40);
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?([+-]\d{2}:?\d{2}|Z)?)?$/.test(s) && !isNaN(Date.parse(s.length === 10 ? s + "T12:00:00Z" : s.replace(" ", "T")))) return s.replace(" ", "T");
  throw new Error(`${campo}: fecha inválida "${s}" (usá AAAA-MM-DD o AAAA-MM-DDTHH:MM-03:00)`);
}
function redes(v) {
  const l = (Array.isArray(v) ? v : String(v ?? "").split(/[,\s]+/)).map((x) => String(x).toLowerCase().trim()).filter(Boolean).map((x) => (x === "instagram" ? "ig" : x === "tt" ? "tiktok" : x));
  const mal = l.filter((x) => !REDES.includes(x));
  if (mal.length) throw new Error(`redes: "${mal.join(", ")}" no va (usá ${REDES.join(", ")})`);
  return [...new Set(l)].join(",");
}
const uno = (lista, campo, v) => { const s = txt(v, 20).toLowerCase(); if (!lista.includes(s)) throw new Error(`${campo}: "${s}" no va (usá ${lista.join(", ")})`); return s; };

async function preparar(env) {
  if (listo) return;
  await env.DB.prepare(ESQUEMA).run(); await env.DB.prepare(ESQUEMA_IDEAS).run();
  // Columnas agregadas después: qué idea prueba el video y con qué producto (si ya están, el ALTER falla y no pasa nada)
  for (const c of ["idea", "producto"]) { try { await env.DB.prepare(`ALTER TABLE prod_videos ADD COLUMN ${c} TEXT`).run(); } catch {} }
  listo = true;
}
async function leer(env, codigo) { return env.DB.prepare("SELECT * FROM prod_videos WHERE codigo=?").bind(codigo).first(); }

export async function listar(env) {
  await preparar(env);
  const filas = (await env.DB.prepare("SELECT * FROM prod_videos").all()).results || [];
  const orden = { pendiente: 0, hecho: 1, publicado: 2 };
  filas.sort((a, b) => orden[a.estado] - orden[b.estado] || String(b.publicado || b.hecho || "").localeCompare(String(a.publicado || a.hecho || "")) || a.codigo.localeCompare(b.codigo));
  const videos = filas.map((x) => ({ ...x, redes: x.redes ? x.redes.split(",") : [] }));
  const cuenta = Object.fromEntries(ESTADOS.map((e) => [e, videos.filter((v) => v.estado === e).length]));
  return { videos, cuenta, ...(await tablero(env, videos)), estados: ESTADOS, cuentas: CUENTAS, redes: REDES };
}

// Campos que se pueden mandar al agregar o editar (los que no vienen no se tocan al editar)
function campos(b, base = {}) {
  const o = { ...base };
  if (b.titulo !== undefined) o.titulo = txt(b.titulo, 200);
  if (b.cuenta !== undefined) o.cuenta = uno(CUENTAS, "cuenta", b.cuenta);
  if (b.estado !== undefined) o.estado = uno(ESTADOS, "estado", b.estado);
  if (b.archivo !== undefined) o.archivo = txt(b.archivo, 400);
  if (b.hecho !== undefined) o.hecho = fecha(b.hecho, "hecho");
  if (b.publicado !== undefined) o.publicado = fecha(b.publicado, "publicado");
  if (b.redes !== undefined) o.redes = redes(b.redes);
  if (b.notas !== undefined) o.notas = txt(b.notas, 2000);
  if (b.idea !== undefined) o.idea = txt(b.idea, 30).toUpperCase();
  if (b.producto !== undefined) o.producto = txt(b.producto) ? uno(PRODUCTOS, "producto", b.producto) : "";
  // Coherencia: un video hecho o publicado tiene fecha de terminado; uno publicado, fecha de publicación
  if ((o.estado === "hecho" || o.estado === "publicado") && !o.hecho) o.hecho = hoyAR();
  if (o.estado === "publicado" && !o.publicado) o.publicado = hoyAR();
  return o;
}
async function guardar(env, c, o, quien, nuevo) {
  const ahora = Date.now();
  await env.DB.prepare("INSERT INTO prod_videos (codigo,titulo,cuenta,estado,archivo,hecho,publicado,redes,notas,idea,producto,creado_ts,editado_ts,quien) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(codigo) DO UPDATE SET titulo=excluded.titulo,cuenta=excluded.cuenta,estado=excluded.estado,archivo=excluded.archivo,hecho=excluded.hecho,publicado=excluded.publicado,redes=excluded.redes,notas=excluded.notas,idea=excluded.idea,producto=excluded.producto,editado_ts=excluded.editado_ts,quien=excluded.quien")
    .bind(c, o.titulo || "", o.cuenta || "moda", o.estado || "pendiente", o.archivo || "", o.hecho || "", o.publicado || "", o.redes || "", o.notas || "", o.idea || "", o.producto || "", nuevo ? ahora : o.creado_ts || ahora, ahora, txt(quien, 60)).run();
}

// Deja un video pendiente con código propio (PED1, ANU1…). Lo usan las pestañas Pedidos y Anuncios
export async function pasarAVideos(env, prefijo, { titulo, cuenta, notas }, quien) {
  if (txt(titulo, 160).length < 5) throw new Error("Ponele un título a nuestra versión");
  const n = Math.max(0, ...(await listar(env)).videos.map((x) => (x.codigo.startsWith(prefijo) ? +x.codigo.slice(prefijo.length) || 0 : 0))) + 1;
  const r = await apiVideos(env, { method: "POST" }, { accion: "agregar", codigo: prefijo + n, titulo: txt(titulo, 160), cuenta, notas }, quien);
  if (!r.ok) throw new Error(r.error);
  return r.agregados[0];
}

export async function apiVideos(env, req, body, quien) {
  await preparar(env);
  if (req.method !== "POST") return listar(env);
  const b = body || {}, accion = txt(b.accion, 20);
  try {
    if (accion === "agregar") {
      const lote = Array.isArray(b.videos) ? b.videos.slice(0, 50) : [b], hechos = [];
      for (const v of lote) {
        const c = codigoDe(v.codigo);
        if (!c) throw new Error("falta el código (ej. K2)");
        if (await leer(env, c)) throw new Error(`el video ${c} ya existe: usá accion "editar" o "estado"`);
        await guardar(env, c, campos({ cuenta: "moda", estado: "pendiente", ...v }), quien, true);
        hechos.push(c);
      }
      return { ok: true, agregados: hechos, ...(await listar(env)) };
    }
    if (accion === "idea") { const clave = await guardarIdea(env, b); return { ok: true, clave, ...(await listar(env)) }; }
    if (accion === "idea_borrar") { const clave = await borrarIdea(env, b); return { ok: true, clave, ...(await listar(env)) }; }
    const c = codigoDe(b.codigo), actual = c && (await leer(env, c));
    if (!actual) throw new Error(c ? `no existe el video ${c}` : "falta el código");
    if (accion === "estado") {
      const o = campos({ estado: b.estado, ...(b.fecha !== undefined ? { [b.estado === "publicado" ? "publicado" : "hecho"]: b.fecha } : {}), ...(b.redes !== undefined ? { redes: b.redes } : {}), ...(b.notas !== undefined ? { notas: b.notas } : {}) }, actual);
      if (o.estado === "pendiente" && b.limpiar) { o.hecho = ""; o.publicado = ""; o.redes = ""; }
      await guardar(env, c, o, quien, false);
    } else if (accion === "editar") await guardar(env, c, campos(b, actual), quien, false);
    else if (accion === "borrar") await env.DB.prepare("DELETE FROM prod_videos WHERE codigo=?").bind(c).run();
    else throw new Error(`accion desconocida "${accion}" (usá agregar, estado, editar, borrar, idea o idea_borrar)`);
    return { ok: true, codigo: c, ...(await listar(env)) };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}
