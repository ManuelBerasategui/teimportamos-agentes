// ============================================================================
// DE LO MÁS PEDIDO AL VIDEO, AL GRUPO Y AL CUPO (pestaña Pedidos del panel)
// El código junta: qué piden por WhatsApp, cuánto hace que no lo mandamos a los grupos ni lo grabamos, y virales de ese
// producto. La persona decide: elige el video y dice por qué pega, escribe el mensaje, lo manda ella y resuelve si va cupo.
// También compara nuestra cuenta con las de la competencia que la persona cargue (nada se lee hasta que lo pide).
// Las lecturas las hace el worker buscador (buscador/src/pedidos.js). Acá no se usa IA ni se le manda nada a clientes.
// ============================================================================
import { agruparPedidos } from "./semana.js";

const DIA = 86400e3;
const todas = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];
const corto = (t, n) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const limpio = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const r1 = (x) => Math.round(x * 10) / 10;
const mediana = (l) => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };

// Copia idéntica de buscador/src/pedidos.js (ESQUEMA_PED); lo demás es solo del panel
export const ESQUEMA_PED = [
  "CREATE TABLE IF NOT EXISTS ped_busq (id INTEGER PRIMARY KEY AUTOINCREMENT, tipo TEXT, clave TEXT, termino TEXT, estado TEXT, run TEXT, pedida_ts INTEGER, desde INTEGER, fin_ts INTEGER, leidos INTEGER, costo REAL, error TEXT, quien TEXT)",
  "CREATE INDEX IF NOT EXISTS ped_busq_estado ON ped_busq(estado)",
  "CREATE TABLE IF NOT EXISTS ped_vid (id TEXT, clave TEXT, ts INTEGER, red TEXT, autor TEXT, link TEXT, texto TEXT, vistas INTEGER, likes INTEGER, comentarios INTEGER, compartidos INTEGER, guardados INTEGER, seguidores INTEGER, estado TEXT DEFAULT 'nuevo', motivo TEXT, leido INTEGER, PRIMARY KEY (clave, id))",
];
const ESQUEMA_PANEL = [
  "CREATE TABLE IF NOT EXISTS ped_plan (producto TEXT PRIMARY KEY, texto TEXT, con_link INTEGER, cupo TEXT, cupo_nota TEXT, estado TEXT, quien TEXT, editado_ts INTEGER)",
  "CREATE TABLE IF NOT EXISTS comp_cta (cuenta TEXT PRIMARY KEY, nota TEXT, quien TEXT, creado_ts INTEGER)",
];
let listo = null;
async function preparar(env) { if (listo === env.DB) return; await env.DB.batch([...ESQUEMA_PED, ...ESQUEMA_PANEL].map((x) => env.DB.prepare(x))); listo = env.DB; }

// Rubros en los que se quiere hacer foco: aparecen siempre, aunque esa semana los haya pedido poca gente
export const FOCO = { zapatilla: "zapatillas importadas", malla: "mallas de baño mujer", remera: "remeras oversize" };
const CUPO = ["", "si", "no"];
const nombra = (texto, producto) => new RegExp("(^|[^a-z])" + producto + "(e?s)?([^a-z]|$)").test(limpio(texto));

export async function verPedidos(env, dias = 30, ahora = Date.now()) {
  await preparar(env);
  const d = dias <= 7 ? 7 : 30, leer = (sql, ...b) => todas(env, sql, ...b).catch(() => []);
  const [filas, enGrupos, ig, busq, vids, planes, ctas] = await Promise.all([
    leer("SELECT conv, nombre, producto, ult_cliente_ts ts FROM w_conv WHERE grupo=0 AND COALESCE(prov,0)=0 AND COALESCE(producto,'')<>'' AND COALESCE(etapa,'')<>'no_cliente' AND ult_cliente_ts>=?", ahora - d * DIA),
    leer("SELECT texto, ts FROM w_msg WHERE grupo=1 AND yo=1 AND ts>=? ORDER BY ts DESC LIMIT 3000", ahora - 30 * DIA),
    leer("SELECT ts, texto, gancho, vistas, alcance, link FROM ig_posts WHERE tipo='REELS' AND ts>=? ORDER BY ts DESC", ahora - 60 * DIA),
    leer("SELECT * FROM ped_busq ORDER BY id DESC LIMIT 200"),
    leer("SELECT * FROM ped_vid ORDER BY leido DESC LIMIT 800"),
    leer("SELECT * FROM ped_plan"), leer("SELECT * FROM comp_cta ORDER BY creado_ts")]);
  const porConv = new Map(filas.map((f) => [f.conv, f]));
  const grupos = agruparPedidos(filas, 12);
  const usados = new Set(grupos.flatMap((g) => g.convs));
  for (const f of Object.keys(FOCO)) if (!grupos.some((g) => g.producto === f)) {
    const l = filas.filter((x) => !usados.has(x.conv) && nombra(x.producto, f));
    grupos.push({ producto: f, personas: l.length, ejemplos: l.map((x) => corto(x.producto, 50)).slice(0, 3), convs: l.map((x) => x.conv) });
  }
  // Lo que ya tiene trabajo hecho no desaparece aunque dejen de pedirlo
  for (const p of planes) if (p.estado !== "listo" && !grupos.some((g) => g.producto === p.producto)) grupos.push({ producto: p.producto, personas: 0, ejemplos: [], convs: [] });
  const rivales = new Set(ctas.map((c) => c.cuenta.split(":").slice(1).join(":")));
  const video = (v) => ({ id: v.id, clave: v.clave, ts: v.ts, red: v.red, autor: v.autor, link: v.link, texto: corto(v.texto, 220), vistas: v.vistas, compartidos: v.compartidos, seguidores: v.seguidores, estado: v.estado, motivo: v.motivo || "", porSeguidor: v.seguidores && v.vistas ? r1(v.vistas / v.seguidores) : null, rival: rivales.has(v.autor) });
  const ultima = (clave) => { const b = busq.find((x) => x.clave === clave); return b ? { estado: b.estado, ts: b.fin_ts || b.pedida_ts, error: b.error, termino: b.termino, leidos: b.leidos } : null; };
  const productos = grupos.map((g) => {
    const enG = enGrupos.filter((m) => nombra(m.texto, g.producto)), nuestros = ig.filter((p) => nombra(`${p.texto} ${p.gancho}`, g.producto));
    const p = planes.find((x) => x.producto === g.producto), suyos = vids.filter((v) => v.clave === "p:" + g.producto);
    return {
      producto: g.producto, personas: g.personas, ejemplos: g.ejemplos, foco: g.producto in FOCO, termino: ultima("p:" + g.producto)?.termino || FOCO[g.producto] || g.producto,
      quienes: g.convs.map((c) => porConv.get(c)).filter(Boolean).sort((a, b) => b.ts - a.ts).slice(0, 30).map((x) => ({ conv: x.conv, nombre: x.nombre || "", producto: corto(x.producto, 60), ts: x.ts })),
      grupos30: enG.length, grupoUlt: enG[0]?.ts || null, videos60: nuestros.length, mejor: Math.max(0, ...nuestros.map((x) => x.alcance || 0)) || null,
      busqueda: ultima("p:" + g.producto), videos: suyos.filter((v) => v.estado !== "descartado").sort((a, b) => (b.estado === "elegido") - (a.estado === "elegido") || (b.vistas || 0) - (a.vistas || 0)).map(video),
      plan: p ? { texto: p.texto || "", conLink: !!p.con_link, cupo: p.cupo || "", cupoNota: p.cupo_nota || "", estado: p.estado, quien: p.quien, ts: p.editado_ts } : null,
    };
  });
  // Nuestra cuenta con la misma vara: los últimos 20 reels
  const medir = (l) => { const u = l.filter((x) => x.vistas > 0).slice(0, 20); const dias_ = u.length > 1 ? (u[0].ts - u[u.length - 1].ts) / DIA : 0; return { n: u.length, mediana: u.length ? Math.round(mediana(u.map((x) => x.vistas))) : null, porSemana: u.length > 2 && dias_ >= 1 ? r1(((u.length - 1) / dias_) * 7) : null }; };
  const cuentas = ctas.map((c) => {
    const l = vids.filter((v) => v.clave === "c:" + c.cuenta).sort((a, b) => b.ts - a.ts), m = medir(l);
    return { cuenta: c.cuenta, red: c.cuenta.split(":")[0], usuario: c.cuenta.split(":").slice(1).join(":"), nota: c.nota || "", busqueda: ultima("c:" + c.cuenta), ...m,
      mejores: m.n >= 5 ? l.filter((v) => v.vistas >= m.mediana * 1.5 && v.estado !== "descartado").sort((a, b) => b.vistas - a.vistas).slice(0, 5).map((v) => ({ ...video(v), veces: r1(v.vistas / m.mediana) })) : [] };
  });
  return { dias: d, productos, cuentas, nuestra: medir(ig), buscando: busq.some((b) => b.estado === "pedida" || b.estado === "leyendo") };
}

// ---------- Lo que hace la persona ----------
export function leerCuenta(red, texto) {
  let t = String(texto || "").trim(), r = red === "tiktok" ? "tiktok" : "instagram";
  const u = /(?:https?:\/\/)?(?:www\.)?(instagram|tiktok)\.com\/@?([\w.]+)/i.exec(t); if (u) { r = u[1].toLowerCase(); t = u[2]; }
  t = t.replace(/^@/, "").toLowerCase();
  return /^[a-z0-9._]{2,30}$/.test(t) && !["reel", "p", "explore", "video"].includes(t) ? `${r}:${t}` : null;
}
export function leerVideo(link) {
  const t = String(link || "").trim();
  let m = /^https:\/\/(?:www\.|m\.)?tiktok\.com\/@([\w.]+)\/(?:video|photo)\/(\d+)/i.exec(t); if (m) return { id: "tt:" + m[2], red: "tiktok", autor: m[1].toLowerCase(), link: `https://www.tiktok.com/@${m[1]}/video/${m[2]}` };
  m = /^https:\/\/v[mt]\.tiktok\.com\/([\w-]+)/i.exec(t); if (m) return { id: "tt:" + m[1], red: "tiktok", autor: "", link: `https://vm.tiktok.com/${m[1]}/` };
  m = /^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(?:reels?|p)\/([\w-]+)/i.exec(t); if (m) return { id: "ig:" + m[1], red: "instagram", autor: "", link: `https://www.instagram.com/reel/${m[1]}/` };
  return null;
}
async function encolar(env, tipo, clave, termino, quien) {
  const u = await env.DB.prepare("SELECT estado, fin_ts FROM ped_busq WHERE clave=? ORDER BY id DESC LIMIT 1").bind(clave).first();
  if (u && ["pedida", "leyendo"].includes(u.estado)) throw new Error("Esa búsqueda ya está en curso: tarda unos minutos");
  await env.DB.prepare("INSERT INTO ped_busq (tipo,clave,termino,estado,pedida_ts,quien) VALUES (?,?,?,'pedida',?,?)").bind(tipo, clave, termino, Date.now(), quien).run();
}
const marcaMem = (p) => `Producto pedido "${p}":`;

export async function apiPedidos(env, req, url, body, quien0) {
  const dias = +url.searchParams.get("d") || 30;
  if (req.method !== "POST") return verPedidos(env, dias);
  const b = body || {}, quien = corto(quien0, 60), a = b.accion;
  try {
    await preparar(env);
    const producto = limpio(corto(b.producto, 40)).replace(/[^a-z0-9]/g, ""), clave = "p:" + producto;
    const necesita = () => { if (producto.length < 3) throw new Error("Falta el producto"); };
    const tocar = async (c = {}) => {   // solo cambia lo que viene
      const x = (await env.DB.prepare("SELECT * FROM ped_plan WHERE producto=?").bind(producto).first()) || {}, y = { ...x, ...c };
      await env.DB.prepare("INSERT OR REPLACE INTO ped_plan (producto,texto,con_link,cupo,cupo_nota,estado,quien,editado_ts) VALUES (?,?,?,?,?,?,?,?)").bind(producto, y.texto || "", y.con_link ? 1 : 0, y.cupo || "", y.cupo_nota || "", y.estado || "abierto", quien, Date.now()).run();
      return y;
    };
    if (a === "buscar") {
      necesita(); const t = corto(b.termino, 60); if (t.length < 3) throw new Error("Escribí qué buscar en TikTok");
      await encolar(env, "producto", clave, t, quien);
    } else if (a === "pegar") {
      necesita(); const v = leerVideo(b.link); if (!v) throw new Error("Pegá el link de un video de TikTok o de Instagram");
      await env.DB.prepare("INSERT INTO ped_vid (id,clave,ts,red,autor,link,texto,leido) VALUES (?,?,?,?,?,?,'',?) ON CONFLICT(clave,id) DO UPDATE SET estado='nuevo'").bind(v.id, clave, Date.now(), v.red, v.autor, v.link, Date.now()).run();
    } else if (a === "elegir") {
      necesita(); const motivo = corto(b.motivo, 400);
      if (motivo.length < 15) throw new Error("Escribí por qué este video pega con el producto");
      if (!(await env.DB.prepare("SELECT id FROM ped_vid WHERE clave=? AND id=?").bind(clave, String(b.id)).first())) throw new Error("Ese video ya no está");
      await env.DB.batch([env.DB.prepare("UPDATE ped_vid SET estado='nuevo' WHERE clave=? AND estado='elegido'").bind(clave), env.DB.prepare("UPDATE ped_vid SET estado='elegido', motivo=? WHERE clave=? AND id=?").bind(motivo, clave, String(b.id))]);
      await tocar();
    } else if (a === "descartar") {
      await env.DB.prepare("UPDATE ped_vid SET estado='descartado' WHERE clave=? AND id=?").bind(String(b.clave), String(b.id)).run();
    } else if (a === "guardar" || a === "cerrar") {
      necesita(); if (!CUPO.includes(b.cupo || "")) throw new Error("Cupo inválido");
      const y = await tocar({ texto: String(b.texto || "").trim().slice(0, 3000), con_link: b.conLink ? 1 : 0, cupo: b.cupo || "", cupo_nota: corto(b.cupoNota, 400) });
      if (a === "cerrar") {
        const v = await env.DB.prepare("SELECT * FROM ped_vid WHERE clave=? AND estado='elegido'").bind(clave).first(), falta = [];
        if (!v) falta.push("elegir un video"); if (y.texto.length < 20) falta.push("el mensaje para los grupos"); if (!y.cupo) falta.push("decidir si va cupo"); if (y.cupo && y.cupo_nota.length < 10) falta.push("por qué va o no va cupo");
        if (falta.length) return { ok: false, error: "Se guardó, pero para cerrarlo falta: " + falta.join(", ") };
        await tocar({ estado: "listo" });
        await env.DB.prepare("DELETE FROM ag_mem WHERE substr(texto,1,?)=?").bind(marcaMem(producto).length, marcaMem(producto)).run().catch(() => {});
        await env.DB.prepare("INSERT INTO ag_mem (ts, tipo, texto) VALUES (?,?,?)").bind(Date.now(), "decision", corto(`${marcaMem(producto)} ${y.cupo === "si" ? "se saca cupo" : "no se saca cupo"} (${y.cupo_nota}). Video elegido: ${v.link}, porque ${v.motivo}`, 900)).run().catch((e) => console.log("pedidos memoria", e?.message || e));
      }
    } else if (a === "reabrir") { necesita(); await tocar({ estado: "abierto" });
    } else if (a === "grabar") {
      // Pasa el video a la pestaña Videos como pendiente, con la referencia en las notas
      const v = await env.DB.prepare("SELECT * FROM ped_vid WHERE clave=? AND id=?").bind(String(b.clave), String(b.id)).first(); if (!v) throw new Error("Ese video ya no está");
      const titulo = corto(b.titulo, 160), motivo = corto(b.motivo, 400) || v.motivo || ""; if (titulo.length < 5) throw new Error("Ponele un título a nuestra versión");
      const { apiVideos, listar } = await import("./produccion.js"), ya = (await listar(env)).videos.map((x) => +/^PED(\d+)$/.exec(x.codigo)?.[1] || 0);
      const r = await apiVideos(env, { method: "POST" }, { accion: "agregar", codigo: "PED" + (Math.max(0, ...ya) + 1), titulo, cuenta: b.cuenta, notas: `Referencia: ${v.link}${motivo ? "\nQué tomar: " + motivo : ""}` }, quien);
      if (!r.ok) throw new Error(r.error);
      return { ok: true, codigo: r.agregados[0], ...(await verPedidos(env, dias)) };
    } else if (a === "cuenta-agregar") {
      const c = leerCuenta(b.red, b.usuario); if (!c) throw new Error("Escribí el usuario de la cuenta, sin espacios");
      if ((await todas(env, "SELECT cuenta FROM comp_cta")).length >= 10) throw new Error("Hasta 10 cuentas: sacá una antes de sumar otra");
      await env.DB.prepare("INSERT OR IGNORE INTO comp_cta (cuenta, nota, quien, creado_ts) VALUES (?,'',?,?)").bind(c, quien, Date.now()).run();
    } else if (a === "cuenta-sacar") { await env.DB.batch([env.DB.prepare("DELETE FROM comp_cta WHERE cuenta=?").bind(String(b.cuenta)), env.DB.prepare("DELETE FROM ped_vid WHERE clave=?").bind("c:" + b.cuenta)]);
    } else if (a === "cuenta-nota") { await env.DB.prepare("UPDATE comp_cta SET nota=?, quien=? WHERE cuenta=?").bind(corto(b.nota, 800), quien, String(b.cuenta)).run();
    } else if (a === "cuenta-leer") {
      if (!(await env.DB.prepare("SELECT cuenta FROM comp_cta WHERE cuenta=?").bind(String(b.cuenta)).first())) throw new Error("Esa cuenta no está en la lista");
      await encolar(env, "cuenta", "c:" + b.cuenta, "", quien);
    } else throw new Error("acción desconocida");
    return { ok: true, ...(await verPedidos(env, dias)) };
  } catch (e) { return { ok: false, error: String(e?.message || e) }; }
}
