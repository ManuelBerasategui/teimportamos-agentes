// ============================================================================
// ANUNCIO GANADOR CADA 2 DÍAS (pestaña Anuncios del panel)
// Día por medio, a las 10, pregunta por Telegram: "¿Buscaste? ¿Encontraste?". Si a las 20 nadie respondió, insiste una vez.
// La persona busca (el panel le abre la biblioteca de anuncios de Meta ya filtrada), carga el ganador y dice por qué lo es;
// recién ahí sale por Telegram a los que tienen su cuenta conectada. El código no busca ni elige: ordena, avisa y lleva la cuenta.
// Sin IA, sin Apify y sin mensajes a clientes. Apagar los avisos: ANUNCIOS=0.
// ============================================================================
import { agruparPedidos } from "./semana.js";

const AR = 3 * 3600e3, DIA = 86400e3;
const todas = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];
const kvGet = async (env, k) => (await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(k).first().catch(() => null))?.v ?? null;
const corto = (t, n) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const diaAR = (ts) => new Date(ts - AR).toISOString().slice(0, 10);
const nDia = (dia) => Math.round(Date.parse(dia + "T00:00:00Z") / DIA);
const masDias = (dia, n) => new Date(Date.parse(dia + "T00:00:00Z") + n * DIA).toISOString().slice(0, 10);

// Día por medio, siempre los mismos días corran o no los avisos
export const tocaHoy = (dia) => nDia(dia) % 2 === 0;
export const turnoActual = (ahora = Date.now()) => { const d = diaAR(ahora); return tocaHoy(d) ? d : masDias(d, -1); };

export const PAISES = { AR: "Argentina", MX: "México", CO: "Colombia", CL: "Chile", UY: "Uruguay", ES: "España", BR: "Brasil", US: "Estados Unidos" };
const ROPA = ["zapatillas", "mallas", "remeras", "ropa deportiva", "conjuntos", "jeans"];
export const ESTADOS = { nuevo: "Sin usar", probando: "Probando", funciono: "Funcionó", no_funciono: "No funcionó" };
const RESPUESTAS = { no_busque: "No busqué", no_encontre: "Busqué y no encontré" };

const ESQUEMA = [
  "CREATE TABLE IF NOT EXISTS anu_turno (dia TEXT PRIMARY KEY, estado TEXT, nota TEXT, quien TEXT, aviso_ts INTEGER, insistio_ts INTEGER, resp_ts INTEGER)",
  "CREATE TABLE IF NOT EXISTS anu_gan (id INTEGER PRIMARY KEY AUTOINCREMENT, dia TEXT, link TEXT UNIQUE, producto TEXT, anunciante TEXT, pais TEXT, activo_desde TEXT, versiones INTEGER, gancho TEXT, porque TEXT, idea TEXT, estado TEXT DEFAULT 'nuevo', resultado TEXT, quien TEXT, ts INTEGER, editado_ts INTEGER)",
  // Anuncios que pasó alguien y todavía nadie miró: no son ganadores, no cuentan en el turno ni en el informe del domingo y no avisan por Telegram
  "CREATE TABLE IF NOT EXISTS anu_ref (id INTEGER PRIMARY KEY AUTOINCREMENT, link TEXT UNIQUE, anunciante TEXT, activo_desde TEXT, tipo TEXT, ofrece TEXT, puesto INTEGER, total INTEGER, quien TEXT, ts INTEGER)",
];
let listo = null;
async function preparar(env) {
  if (listo === env.DB) return;
  await env.DB.batch(ESQUEMA.map((x) => env.DB.prepare(x)));
  // puesto: lugar en la biblioteca de Meta ordenada por impresiones, contando desde arriba; puesto_en: qué se había buscado
  if (!(await env.DB.prepare("SELECT puesto_en FROM anu_gan LIMIT 1").all().then(() => true, () => false))) for (const c of ["puesto INTEGER", "puesto_en TEXT"]) await env.DB.prepare("ALTER TABLE anu_gan ADD COLUMN " + c).run().catch(() => {});
  listo = env.DB;
}

// Un anuncio que no vende se apaga: si hace mucho que corre o tiene varias versiones, alguien le está poniendo plata porque rinde
export function senales(a, ahora = Date.now()) {
  const dias = a.activo_desde ? nDia(diaAR(ahora)) - nDia(a.activo_desde) : null, s = [];
  if (dias >= 30) s.push(`${dias} días activo`); if (a.versiones >= 3) s.push(`${a.versiones} versiones`);
  if (a.puesto >= 1 && a.puesto <= 10) s.push(`puesto ${a.puesto} por impresiones${a.puesto_en ? ` en "${a.puesto_en}"` : ""}`);
  return { dias, fuertes: s };
}

// ---------- Telegram ----------
async function mandar(env, chats, texto) {
  if (!env.TELEGRAM_TOKEN) return 0;
  const r = await Promise.all([...new Set(chats.filter(Boolean).map(String))].map((chat_id) => fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id, text: texto.slice(0, 4000) }) }).then((x) => x.ok).catch(() => false)));
  return r.filter(Boolean).length;
}
const chatGeneral = async (env) => env.TELEGRAM_CHAT || (await kvGet(env, "telegram_chat"));
const chatDe = (env, quien) => (quien ? kvGet(env, "telegram_chat:" + quien) : null);
const conectados = async (env) => [await chatGeneral(env), ...(await todas(env, "SELECT v FROM kv WHERE k>='telegram_chat:' AND k<'telegram_chat;'").catch(() => [])).map((x) => x.v)];

// Cada aviso tiene su responsable: el anuncio (anu_responsable) y el informe del domingo (sem_responsable).
// Si no hay nadie, va al chat general. Hasta el 11/12/2026 compartían anu_responsable, y el botón lo tocaba quien hace el
// informe: la primera vez se pasa a sem_responsable, una sola vez (para no mover al que después toque el de Anuncios)
const ponerKv = (env, k, v) => env.DB.prepare("INSERT INTO kv (k,v,exp) VALUES (?,?,NULL) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, v).run();
async function separarResponsables(env) {
  if (await kvGet(env, "resp_separados")) return;
  const r = await kvGet(env, "anu_responsable");
  if (r && !(await kvGet(env, "sem_responsable"))) { await ponerKv(env, "sem_responsable", r); await env.DB.prepare("DELETE FROM kv WHERE k='anu_responsable'").run(); }
  await ponerKv(env, "resp_separados", "1");
}
export async function avisarSemana(env, texto) {
  await separarResponsables(env);
  const r = await kvGet(env, "sem_responsable"), chat = (await chatDe(env, r)) || (await chatGeneral(env));
  return (await mandar(env, [chat], texto)) > 0;
}

export async function cronAnuncios(env, ts = Date.now(), base = "") {
  const d = new Date(ts - AR), h = d.getUTCHours(), dia = diaAR(ts);
  if (env.ANUNCIOS === "0" || d.getUTCMinutes() % 10 || h < 10 || h > 21 || !tocaHoy(dia)) return "";
  await preparar(env); await separarResponsables(env);
  const t = await env.DB.prepare("SELECT * FROM anu_turno WHERE dia=?").bind(dia).first();
  if (t?.resp_ts || t?.insistio_ts || (t?.aviso_ts && h < 20)) return "";
  const responsable = await kvGet(env, "anu_responsable"), chat = (await chatDe(env, responsable)) || (await chatGeneral(env)), link = `${base}/panel#anu`;
  // Se anota antes de mandar: si Telegram falla no se repite cada 10 minutos
  if (t?.aviso_ts) {
    await env.DB.prepare("UPDATE anu_turno SET insistio_ts=? WHERE dia=?").bind(ts, dia).run();
    await mandar(env, [chat], `Anuncio ganador: todavía no respondiste. ¿Buscaste o no buscaste?\n${link}`); return "insistió";
  }
  // Si a la mañana no se pudo, a la noche va un solo aviso
  await env.DB.prepare("INSERT INTO anu_turno (dia, aviso_ts, insistio_ts) VALUES (?,?,?) ON CONFLICT(dia) DO UPDATE SET aviso_ts=excluded.aviso_ts, insistio_ts=excluded.insistio_ts").bind(dia, ts, h >= 20 ? ts : null).run();
  await mandar(env, [chat], `Hoy toca anuncio ganador, de ropa si se puede.\n¿Buscaste? ¿Encontraste?\n\nBuscalo y cargalo acá: ${link}`);
  return "preguntó";
}

// ---------- Panel ----------
export async function verAnuncios(env, quien, ahora = Date.now()) {
  await preparar(env); await separarResponsables(env);
  const hoy = diaAR(ahora), turno = turnoActual(ahora);
  const [turnos, ganadores, filas, responsable, mio, general, responsableSemana, mirar] = await Promise.all([
    todas(env, "SELECT * FROM anu_turno WHERE dia>=? ORDER BY dia DESC", masDias(hoy, -30)), todas(env, "SELECT * FROM anu_gan ORDER BY id DESC LIMIT 200"),
    todas(env, "SELECT conv, producto FROM w_conv WHERE grupo=0 AND COALESCE(prov,0)=0 AND COALESCE(producto,'')<>'' AND ult_cliente_ts>=?", ahora - 30 * DIA).catch(() => []),
    kvGet(env, "anu_responsable"), chatDe(env, quien), chatGeneral(env), kvGet(env, "sem_responsable"),
    todas(env, "SELECT * FROM anu_ref ORDER BY id LIMIT 200")]);
  // Cuenta desde el primer turno que existió, no desde antes de que hubiera pestaña
  const primero = [...turnos.map((t) => t.dia), ...ganadores.map((g) => g.dia)].sort()[0] || turno, cuenta = { encontre: 0, no_encontre: 0, no_busque: 0, sin_respuesta: 0 }, historia = [];
  for (let d = turno; d >= primero && d >= masDias(hoy, -30); d = masDias(d, -2)) {
    const t = turnos.find((x) => x.dia === d), g = ganadores.filter((x) => x.dia === d).length, e = g ? "encontre" : t?.estado || "sin_respuesta";
    if (d !== turno || e !== "sin_respuesta") cuenta[e]++;   // el turno abierto todavía no cuenta como sin respuesta
    historia.push({ dia: d, estado: e, nota: t?.nota || "", n: g });
  }
  const pedidos = agruparPedidos(filas, 5).map((x) => x.producto);
  return {
    hoy, turno, proximo: masDias(turno, 2), actual: historia[0], cuenta, historia, paises: PAISES, estados: ESTADOS, buscar: [...new Set([...ROPA, ...pedidos.filter((p) => !ROPA.some((r) => r.startsWith(p)))])],
    ganadores: ganadores.map((g) => ({ ...g, senales: senales(g, ahora) })),
    mirar: mirar.map((x) => ({ ...x, dias: senales(x, ahora).dias })),
    avisos: { mio: !!mio, general: !!general, hay: !!env.TELEGRAM_TOKEN }, responsable: responsable || "", responsableSemana: responsableSemana || "", yo: quien || "",
  };
}

// Solo links de donde se ven anuncios; el de Meta se guarda limpio para detectar repetidos
export function leerAnuncio(link) {
  let u; try { u = new URL(String(link || "").trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const h = u.hostname.replace(/^(www|m|es-la|web)\./, "");
  if (h === "facebook.com" && u.pathname.startsWith("/ads/library")) { const id = /^\d+$/.test(u.searchParams.get("id") || "") ? u.searchParams.get("id") : null; return id ? `https://www.facebook.com/ads/library/?id=${id}` : null; }
  return /^(facebook\.com|fb\.watch|instagram\.com|tiktok\.com|(ads|library|vm|vt)\.tiktok\.com|youtube\.com|youtu\.be)$/.test(h) && u.pathname.length > 1 ? (u.origin + u.pathname + (/youtube|library|ads\./.test(h) ? u.search : "")).slice(0, 500) : null;
}

// Varios juntos, como se copian de una planilla (marca, link, fecha, tipo, qué ofrece) o de un chat. Un anuncio por renglón
const fechaIso = (t) => { const m = String(t || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/), d = m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : ""; return d && !isNaN(Date.parse(d)) ? d : ""; };
export function leerVarios(texto) {
  const l = new Map();
  for (const r of String(texto || "").split(/\r?\n/).slice(0, 300)) {
    const m = r.match(/https:\/\/\S+/); if (!m) continue;
    // También la página de una marca: abre todos sus anuncios, primero los más vistos
    const pag = /facebook\.com\/ads\/library/.test(m[0]) && !/[?&]id=\d/.test(m[0]) && (m[0].match(/view_all_page_id=(\d+)/) || [])[1];
    const link = pag ? `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=AR&search_type=page&view_all_page_id=${pag}&sort_data[mode]=total_impressions&sort_data[direction]=desc` : leerAnuncio(m[0]);
    if (!link || l.has(link)) continue;
    const antes = r.slice(0, m.index), c = r.slice(m.index + m[0].length).split("\t").map((x) => x.trim()), desde = fechaIso(c[1]), p = r.match(/puesto (\d+) de (\d+)/i);
    l.set(link, { link, anunciante: antes.includes("\t") ? corto(antes, 80) : "", activo_desde: desde, tipo: pag ? "Todos los anuncios de la marca" : desde ? corto(c[2], 60) : "", ofrece: desde ? corto(c[3], 300) : "", puesto: p ? +p[1] : null, total: p ? +p[2] : null });
  }
  return [...l.values()].slice(0, 60);
}

function limpiar(b, ahora) {
  const g = { producto: corto(b.producto, 80), anunciante: corto(b.anunciante, 80), pais: PAISES[b.pais] ? b.pais : "AR", activo_desde: corto(b.activo_desde, 10), versiones: b.versiones === "" || b.versiones == null ? null : Math.floor(+b.versiones), gancho: corto(b.gancho, 200), porque: corto(b.porque, 500), idea: corto(b.idea, 500), puesto: b.puesto === "" || b.puesto == null ? null : Math.floor(+b.puesto), puesto_en: corto(b.puesto_en, 60) };
  if (g.producto.length < 3) throw new Error("Falta el producto");
  if (g.gancho.length < 5) throw new Error("Falta el gancho: lo que se ve o se lee en el primer segundo");
  if (g.porque.length < 15) throw new Error("Escribí por qué es ganador");
  if (g.activo_desde && (!/^\d{4}-\d{2}-\d{2}$/.test(g.activo_desde) || isNaN(Date.parse(g.activo_desde)) || g.activo_desde > diaAR(ahora))) throw new Error("La fecha desde la que está activo no es válida");
  if (g.versiones != null && !(g.versiones >= 1 && g.versiones <= 9999)) throw new Error("La cantidad de versiones no es válida");
  if (g.puesto != null && !(g.puesto >= 1 && g.puesto <= 9999)) throw new Error("El puesto no es válido: contá desde arriba, el primero es 1");
  if (g.puesto == null) g.puesto_en = "";
  return g;
}
const textoTg = (g, quien, ahora) => { const s = senales(g, ahora).fuertes; return [`Anuncio ganador: ${g.producto}`, g.link, "", `Gancho: ${g.gancho}`, `Por qué: ${g.porque}`, ...(s.length ? [`Señales: ${s.join(", ")}`] : []), ...(g.idea ? [`Para nosotros: ${g.idea}`] : []), "", `${g.anunciante ? g.anunciante + " · " : ""}${PAISES[g.pais]} · lo encontró ${quien || "el equipo"}`].join("\n"); };
const marcaMem = (id) => `Anuncio ganador #${id}:`;

export async function apiAnuncios(env, req, body, quien0, ahora = Date.now()) {
  const quien = corto(quien0, 60);
  if (req.method !== "POST") return verAnuncios(env, quien, ahora);
  const b = body || {}, turno = turnoActual(ahora);
  const responder = (estado, nota = "") => env.DB.prepare("INSERT INTO anu_turno (dia, estado, nota, quien, resp_ts) VALUES (?,?,?,?,?) ON CONFLICT(dia) DO UPDATE SET estado=excluded.estado, nota=excluded.nota, quien=excluded.quien, resp_ts=excluded.resp_ts").bind(turno, estado, nota, quien, ahora).run();
  try {
    await preparar(env);
    const extra = {};
    if (b.accion === "responder") {
      if (!Object.hasOwn(RESPUESTAS, b.estado)) throw new Error("Elegí una respuesta");
      const nota = corto(b.nota, 300); if (b.estado === "no_encontre" && nota.length < 5) throw new Error("Contá qué buscaste, así la próxima se busca otra cosa");
      if (await env.DB.prepare("SELECT id FROM anu_gan WHERE dia=?").bind(turno).first()) throw new Error("Ya cargaste un ganador en este turno");
      await responder(b.estado, nota);
    } else if (b.accion === "cargar") {
      const link = leerAnuncio(b.link); if (!link) throw new Error("Pegá el link del anuncio. En la biblioteca de Meta: los tres puntitos del anuncio y Copiar enlace");
      const g = { ...limpiar(b, ahora), link }, ya = await env.DB.prepare("SELECT dia, quien FROM anu_gan WHERE link=?").bind(link).first();
      if (ya) throw new Error(`Ese anuncio ya está en el historial (${ya.dia.split("-").reverse().join("/")})`);
      await env.DB.prepare("INSERT INTO anu_gan (dia,link,producto,anunciante,pais,activo_desde,versiones,gancho,porque,idea,quien,ts,editado_ts,puesto,puesto_en) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(turno, g.link, g.producto, g.anunciante, g.pais, g.activo_desde, g.versiones, g.gancho, g.porque, g.idea, quien, ahora, ahora, g.puesto, g.puesto_en).run();
      await env.DB.prepare("DELETE FROM anu_ref WHERE link=?").bind(link).run();   // ya dejó de estar para mirar
      await responder("encontre");
      extra.enviados = await mandar(env, await conectados(env), textoTg(g, quien, ahora));
    } else if (b.accion === "mirar") {
      const l = leerVarios(b.texto); if (!l.length) throw new Error("No encontré ningún link de anuncio. Pegá un anuncio por renglón");
      const ya = new Set((await todas(env, "SELECT link FROM anu_gan UNION SELECT link FROM anu_ref")).map((x) => x.link)), nuevos = l.filter((x) => !ya.has(x.link));
      if (nuevos.length) await env.DB.batch(nuevos.map((x) => env.DB.prepare("INSERT OR IGNORE INTO anu_ref (link,anunciante,activo_desde,tipo,ofrece,puesto,total,quien,ts) VALUES (?,?,?,?,?,?,?,?,?)").bind(x.link, x.anunciante, x.activo_desde, x.tipo, x.ofrece, x.puesto, x.total, quien, ahora)));
      extra.agregados = nuevos.length; extra.repetidos = l.length - nuevos.length;
    } else if (b.accion === "mirar_quitar") {
      await env.DB.prepare("DELETE FROM anu_ref WHERE id=?").bind(+b.id).run();
    } else if (b.accion === "resultado") {
      const g = await env.DB.prepare("SELECT * FROM anu_gan WHERE id=?").bind(+b.id).first(); if (!g) throw new Error("Ese anuncio ya no está");
      if (!Object.hasOwn(ESTADOS, b.estado)) throw new Error("Elegí cómo le fue");
      const res = corto(b.resultado, 500), cerrado = b.estado === "funciono" || b.estado === "no_funciono";
      if (cerrado && res.length < 15) throw new Error("Contá qué pasó cuando lo usamos, con un dato");
      await env.DB.batch([env.DB.prepare("UPDATE anu_gan SET estado=?, resultado=?, editado_ts=? WHERE id=?").bind(b.estado, res, ahora, g.id), env.DB.prepare("DELETE FROM ag_mem WHERE substr(texto,1,?)=?").bind(marcaMem(g.id).length, marcaMem(g.id))]);
      if (cerrado) await env.DB.prepare("INSERT INTO ag_mem (ts, tipo, texto) VALUES (?,?,?)").bind(ahora, "aprendizaje", corto(`${marcaMem(g.id)} ${g.producto}, gancho "${g.gancho}". ${ESTADOS[b.estado]} cuando lo adaptamos: ${res}`, 900)).run();
    } else if (b.accion === "grabar") {
      const g = await env.DB.prepare("SELECT * FROM anu_gan WHERE id=?").bind(+b.id).first(); if (!g) throw new Error("Ese anuncio ya no está");
      const { pasarAVideos } = await import("./produccion.js");
      extra.codigo = await pasarAVideos(env, "ANU", { titulo: b.titulo, cuenta: b.cuenta, notas: `Referencia: ${g.link}\nGancho: ${g.gancho}\nPor qué funciona: ${g.porque}${g.idea ? "\nPara nosotros: " + g.idea : ""}` }, quien);
      if (g.estado === "nuevo") await env.DB.prepare("UPDATE anu_gan SET estado='probando', editado_ts=? WHERE id=?").bind(ahora, g.id).run();
    } else if (b.accion === "borrar") {
      const g = await env.DB.prepare("SELECT dia FROM anu_gan WHERE id=?").bind(+b.id).first();
      await env.DB.batch([env.DB.prepare("DELETE FROM anu_gan WHERE id=?").bind(+b.id), env.DB.prepare("DELETE FROM ag_mem WHERE substr(texto,1,?)=?").bind(marcaMem(+b.id).length, marcaMem(+b.id))]);
      if (g && !(await env.DB.prepare("SELECT id FROM anu_gan WHERE dia=?").bind(g.dia).first())) await env.DB.prepare("UPDATE anu_turno SET estado=NULL, resp_ts=NULL WHERE dia=? AND estado='encontre'").bind(g.dia).run();
    } else if (b.accion === "responsable") {
      await ponerKv(env, b.de === "semana" ? "sem_responsable" : "anu_responsable", quien);
    } else throw new Error("acción desconocida");
    return { ok: true, ...extra, ...(await verAnuncios(env, quien, ahora)) };
  } catch (e) { return { ok: false, error: String(e?.message || e) }; }
}
