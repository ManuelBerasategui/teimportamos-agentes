// ============================================================================
// MEDIDORES DEL PANEL — tiempo de respuesta (WhatsApp y DMs de Instagram), mensajes a los grupos,
// historias y videos por día, y rendimiento del contenido. Solo lee: no manda nada.
// ============================================================================
import { esCierre } from "./cierre.js";

const AR = 3 * 3600e3, DIA = 86400e3, HORA = 3600e3;
const diaAR = (ts) => new Date(ts - AR).toISOString().slice(0, 10);
const todas = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];
const kvGet = async (env, k) => (await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(k).first().catch(() => null))?.v ?? null;
const corto = (t, n = 90) => String(t || "").replace(/\s+/g, " ").trim().slice(0, n);

export const MEDIDA = { maxHoras: 72, horario: [9, 23] };
const RE_BOT = /^¡?bienvenid[oa]!*[\s\S]{0,80}?(te voy a derivar con alguien|gracias por escribir)|^te voy a derivar con alguien del equipo|ya le avis[eé] a (nuestro|el) equipo[\s\S]{0,120}se pondr[aá]n? en contacto/i;

// ---------- ¿Este mensaje del cliente espera respuesta? ----------
const RE_POSTERGA = /(vemos|veo|miro|pienso|consulto|charlo|reviso|analizo).{0,30}\b(te|les) (digo|aviso|confirmo|escribo|hablo)|\b(te|les) (digo|aviso|confirmo|escribo) (despu[eé]s|luego|ma[ñn]ana|m[aá]s tarde|cualquier cosa)|(ya )?(te|les) aviso|d[eé]jame (pensar|ver)|lo (pienso|analizo|consulto)|por ahora no|no,? gracias|^\s*(yo )?paso\b(?! (a |por |el |la |mi |los |las ))|\bpaso (por ahora|momentane|esta vez)|momentaneamente no|por el momento (no|paso)|cualquier cosa (te|les) (aviso|escribo|digo)/i;
const RE_PEDIDO = /m[aá]nda(me|nos|la|lo|las|los)\b|\bmanda\b|p[aá]sa(me|nos|la|lo|las|los)\b|\bquiero\b|\bqueremos\b|\bquer[ií]a\b|necesito|me interesa|cu[aá]nto|\bprecios?\b|cotiz|\bten[eé]s\b|\btienen\b|\bpod[eé]s\b|\bpueden\b|\binfo\b|informaci[oó]n|c[oó]mo (es|hago|funciona|se)|cu[aá]ndo|d[oó]nde|https?:\/\/|^\((image|audio|video|document|ptt|archivo)\)/i;
const RE_SI = /^\s*(s[ií]+|si ?si+|dale|ok(ey|a)?|bueno|de una|obvio|claro|por favor|porfa|va)\b/i;
// true = se mide · false = no se mide · null = dudoso (lo decide la IA; mientras tanto se mide)
export function pideRespuesta(texto, nuestroAnterior = "") {
  const t = String(texto || "").trim().replace(/moment[aá]neamente/gi, "momentaneamente");
  if (!t || /^\(sticker\)/i.test(t)) return false;
  if (/[?¿]/.test(t)) return true;
  if (RE_POSTERGA.test(t)) return false;
  if (RE_PEDIDO.test(t)) return true;
  if (/\?\s*\S{0,3}$/.test(String(nuestroAnterior).trim()) && RE_SI.test(t)) return true;   // contesta que sí a una pregunta nuestra
  if (esCierre(t)) return false;
  return null;
}

// Minutos entre dos momentos contando solo el horario de atención (9 a 23 h AR)
export function minutosEnHorario(desde, hasta) {
  let total = 0;
  for (let d = Date.parse(diaAR(desde) + "T00:00:00Z") + AR; d < hasta; d += DIA)
    total += Math.max(0, Math.min(hasta, d + MEDIDA.horario[1] * HORA) - Math.max(desde, d + MEDIDA.horario[0] * HORA));
  return total / 60000;
}

// msgs ordenados por conv y ts: { id, conv, yo, texto, ts, nombre }. Un turno = desde el primer mensaje que pide respuesta hasta nuestra primera contestación.
export function turnos(msgs, veredictos = new Map(), ahora = Date.now()) {
  const out = [], dudosos = [];
  let conv = null, pend = null, nuestro = "";
  const cerrar = () => { if (pend) out.push({ ...pend, resp_ts: null, min: null, vencido: ahora - pend.ts > MEDIDA.maxHoras * HORA }); pend = null; };
  for (const m of msgs) {
    if (m.conv !== conv) { cerrar(); conv = m.conv; nuestro = ""; }
    if (m.yo) {
      if (RE_BOT.test(String(m.texto || "").trim())) continue;
      if (pend) {
        const min = (m.ts - pend.ts) / 60000, vencido = min > MEDIDA.maxHoras * 60;
        out.push({ ...pend, resp_ts: m.ts, min: vencido ? null : min, minHorario: vencido ? null : minutosEnHorario(pend.ts, m.ts), vencido });
        pend = null;
      }
      nuestro = m.texto;
      continue;
    }
    let v = pideRespuesta(m.texto, nuestro);
    if (v === null) { if (veredictos.has(m.id)) v = veredictos.get(m.id); else { dudosos.push({ id: m.id, texto: corto(m.texto, 200), antes: corto(nuestro, 150), ts: m.ts }); v = true; } }
    if (v && !pend) pend = { conv: m.conv, nombre: m.nombre || "", texto: corto(m.texto), ts: m.ts };
  }
  cerrar();
  return { turnos: out, dudosos };
}

export function resumen(lista, ahora = Date.now()) {
  const r = lista.filter((t) => t.min != null).sort((a, b) => a.min - b.min);
  const prom = (k) => (r.length ? Math.round(r.reduce((s, t) => s + t[k], 0) / r.length) : null);
  const uno = (t) => (t ? { conv: t.conv, nombre: t.nombre, texto: t.texto, min: Math.round(t.min), ts: t.ts } : null);
  const pend = lista.filter((t) => t.resp_ts == null && !t.vencido).sort((a, b) => a.ts - b.ts);
  return {
    respondidas: r.length, promedio: prom("min"), promedioHorario: prom("minHorario"), mediana: r.length ? Math.round(r[Math.floor((r.length - 1) / 2)].min) : null,
    rapida: uno(r[0]), lenta: uno(r[r.length - 1]), esperando: pend.length,
    pendientes: pend.slice(0, 8).map((t) => ({ conv: t.conv, nombre: t.nombre, texto: t.texto, min: Math.round((ahora - t.ts) / 60000) })),
    sinRespuesta: lista.filter((t) => t.vencido).length,
  };
}

async function veredictos(env, desde) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS w_crit (id TEXT PRIMARY KEY, ts INTEGER, mide INTEGER)").run();
  return new Map((await todas(env, "SELECT id, mide FROM w_crit WHERE ts>=?", desde)).map((x) => [x.id, !!x.mide]));
}
async function mensajesWA(env, desde) {
  // INDEXED BY: sin eso, por el ORDER BY conv, D1 recorría la tabla entera (80.000 filas cada 15 minutos: más que el cupo del día)
  const q = (indice) => todas(env, "SELECT m.id, m.conv, m.yo, m.texto, m.ts, c.nombre FROM w_msg m " + indice + " LEFT JOIN w_conv c ON c.conv=m.conv WHERE m.ts>=? AND m.grupo=0 AND m.hist=0 AND COALESCE(c.prov,0)=0 ORDER BY m.conv, m.ts LIMIT 30000", desde);
  return q("INDEXED BY w_msg_priv").catch(() => q("")).catch(() => []);
}
async function mensajesIG(env, desde) {
  return todas(env, "SELECT id, conv, yo, texto, ts, usuario AS nombre FROM ig_msg WHERE ts>=? ORDER BY conv, ts LIMIT 10000", desde).catch(() => []);
}

export async function respuestas(env, dias, ahora = Date.now()) {
  const desde = ahora - dias * DIA, ver = await veredictos(env, desde);
  const [wa, ig] = await Promise.all([mensajesWA(env, desde), mensajesIG(env, desde)]);
  const primerIG = (await env.DB.prepare("SELECT MIN(ts) t FROM ig_msg").first().catch(() => null))?.t || null;
  return {
    whatsapp: { ...resumen(turnos(wa, ver, ahora).turnos, ahora), mensajes: wa.length },
    instagram: { ...resumen(turnos(ig, ver, ahora).turnos, ahora), mensajes: ig.length, desde: primerIG, sync: +(await kvGet(env, "ig_dms_sync")) || null, error: (await kvGet(env, "ig_dms_error")) || "" },
  };
}

// La IA decide los mensajes dudosos (ni pregunta clara ni cierre claro). La llama el cron cada 15 minutos.
export async function clasificarDudosos(env, iaJSON, ahora = Date.now()) {
  const desde = ahora - 3 * DIA, ver = await veredictos(env, desde);
  const [wa, ig] = await Promise.all([mensajesWA(env, desde), mensajesIG(env, desde)]);
  const d = [...turnos(wa, ver, ahora).dudosos, ...turnos(ig, ver, ahora).dudosos].sort((a, b) => b.ts - a.ts).slice(0, 30);
  if (!d.length) return 0;
  const r = await iaJSON(env, `Somos Te Importamos (importaciones por encargo, Argentina). Medimos cuánto tardamos en contestar a clientes.
Para cada mensaje de un CLIENTE decidí si ESPERA una respuesta nuestra. true: pregunta, consulta, pedido, datos que mandó para que sigamos, un "sí, mandame", un saludo que abre la charla. false: agradecimiento, acuse ("dale", "ok", "perfecto"), despedida, "lo vemos y te digo".
${d.map((x, i) => `${i + 1}. ${x.antes ? `(nosotros dijimos: "${x.antes}") ` : ""}CLIENTE: "${x.texto}"`).join("\n")}
Respondé SOLO JSON: {"r":[{"n":1,"espera":true}]}`).catch(() => null);
  const ops = [];
  for (const y of r?.r || []) { const x = d[+y.n - 1]; if (x) ops.push(env.DB.prepare("INSERT OR REPLACE INTO w_crit (id, ts, mide) VALUES (?,?,?)").bind(x.id, x.ts, y.espera ? 1 : 0)); }
  if (ops.length) await env.DB.batch(ops);
  return ops.length;
}

// ---------- Mensajes a los grupos ----------
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const COMUNES = new Set("hola buenas precio precios unidad unidades pedido pedidos cupo cupos oferta combo combos envio envios stock disponible disponibles quiero info consulta mayorista china argentina importamos importacion rosario dolares pesos total puesto semana manana tarde gracias saludos fotos foto pedir lista listas modelos modelo color colores pasar saber tenes tienes necesito necesitaba antes catalogo estaba buscar cuantas cuantos cuanto hacer primero puedo tengo vender venden venta revender local estoy queria importar mensaje nada como estan chicos algo otro otra tambien pensar interesa grupo todos esta este para como desde hasta tiene tienen mandame escribime privado nuevo nuevos nueva productos producto calidad image video audio archivo cotizar cotizo cotizacion cotizaciones cotizamos fabrica fabricas aduana traer traemos costo costos negocio mercaderia proveedor proveedores comprar compramos compra llega llegan llego minimo dias tiempo importador importadora".split(" "));
const claves = (t) => new Set(norm(t).split(" ").filter((w) => w.length >= 4 && !/^\d+$/.test(w) && !COMUNES.has(w)));
const raiz = (w) => w.replace(/(es|s)$/, "");   // "mallas" y "malla" son el mismo producto
// "Mandame 'malla'", "manden **\"malla\"** al privado", "escribí SUECO": la palabra que pide el mensaje. Quien la manda, escribió por ese mensaje
export function palabraClave(t) {
  const s = String(t || "").replace(/[*_~]/g, "");
  const m = /\b(?:mand|escrib|envi|pon|dec)[a-záéíóú]*\s+(?:(?:la palabra|al privado|por privado)\s+)?["“'«]\s*([^"”'»\n]{2,20}?)\s*["”'»]/i.exec(s) || /\b(?:[Mm]and|[Ee]scrib|[Ee]nvi)[a-záéíóú]*\s+(?:la palabra\s+)?([A-ZÑ][A-ZÑ0-9]{2,14})\b/.exec(s);
  return m ? norm(m[1]).split(" ").map(raiz).join(" ") : "";
}
// Solo si mandó la palabra sola o con un saludo ("Malla", "hola malla"): "Hola! Quiero cotizar…" no es mandar "QUIERO"
const mandoPalabra = (texto, palabra) => { const w = norm(texto).split(" ").filter(Boolean); return !!palabra && w.length <= 3 && (" " + w.map(raiz).join(" ") + " ").includes(" " + palabra + " "); };
// "(H2)" al final del mensaje precargado de un link: vino de una historia (H), la bio (B), un anuncio (A)… Solo G es de un grupo
const otroCanal = (texto) => { const c = /\(([A-Z])\d{1,4}\)/.exec(String(texto || ""))?.[1]; return !!c && c !== "G"; };
const stanza = (id) => String(id || "").split(".").pop();   // el id de WhatsApp es el último tramo (los grupos traen puntos en el medio)

// "(image) texto" o "(image)" solo: así guarda el lector las fotos y los archivos
const RE_MEDIA = /^\((image|video|gif|document|archivo|audio|ptt|sticker|ubicación|contacto)\)\s*/i;
const JUNTO = 5 * 60e3;
// "Llegó el cupo de [mes]": una plantilla pegada sin completar no es una oferta y se lleva las consultas de otros mensajes
export const esPlantilla = (t) => /\[[^\]\n]{1,40}\]/.test(String(t || ""));   // una foto mandada aparte hasta 5 minutos antes o después del texto es parte de ese mensaje

// Junta cada mensaje nuestro a los grupos con quienes escribieron por privado después. La usan Medidores y mensajes.js
export async function atribuirGrupos(env, desde, { maxGrupos = 3000, maxPriv = 20000, excluidos = [] } = {}) {
  const fuera = new Set(excluidos), todosLosGrupos = new Map();
  const crudos = await todas(env, "SELECT m.id, m.conv, m.texto, m.ts, c.nombre FROM w_msg m LEFT JOIN w_conv c ON c.conv=m.conv WHERE m.ts>=? AND m.grupo=1 AND m.yo=1 AND m.hist=0 ORDER BY m.ts LIMIT ?", desde, maxGrupos);
  const conRe = "SELECT m.conv, m.texto, m.ts, m.re, c.nombre, c.producto FROM w_msg m LEFT JOIN w_conv c ON c.conv=m.conv WHERE m.ts>=? AND m.grupo=0 AND m.yo=0 AND m.hist=0 AND COALESCE(c.prov,0)=0 ORDER BY m.ts LIMIT ?";
  const priv = await todas(env, conRe, desde, maxPriv).catch(() => todas(env, conRe.replace("m.re,", "NULL AS re,"), desde, maxPriv));
  // Lo que les escribimos nosotros por privado (seguimientos, ofertas de cupo): quien contesta eso no está contestando el grupo
  const nuestros = new Map();
  for (const n of await todas(env, "SELECT conv, ts FROM w_msg WHERE ts>=? AND grupo=0 AND yo=1 AND hist=0 ORDER BY ts LIMIT ?", desde - DIA, maxPriv).catch(() => [])) { if (!nuestros.has(n.conv)) nuestros.set(n.conv, []); nuestros.get(n.conv).push(n.ts); }
  const leEscribimos = (conv, ts) => (nuestros.get(conv) || []).some((t) => t < ts && ts - t <= DIA);
  // El mismo texto mandado a varios grupos el mismo día es UN mensaje
  const msgs = new Map(), porStanza = new Map(), porGrupo = new Map(), ultimo = new Map(), sueltas = new Map();
  let envios = 0;
  const anotar = (m, texto, media) => {
    const k = diaAR(m.ts) + "|" + (norm(texto).slice(0, 120) || (media ? "foto:" + m.conv : m.id));
    const g = m.nombre || "Grupo sin nombre";
    const x = msgs.get(k) || { ts: m.ts, texto: corto(texto || m.texto, 200), completo: texto, foto: false, grupos: new Set(), claves: claves(texto), palabra: palabraClave(texto), respuestas: new Map() };
    if (media) x.foto = true;
    x.grupos.add(g); msgs.set(k, x); porStanza.set(stanza(m.id), x); porGrupo.set(g, (porGrupo.get(g) || 0) + 1); envios++;
    return x;
  };
  const pegar = (m, x) => { x.foto = true; porStanza.set(stanza(m.id), x); };
  for (const m of crudos) {
    const g = m.nombre || "Grupo sin nombre"; todosLosGrupos.set(g, (todosLosGrupos.get(g) || 0) + 1);
    if (fuera.has(g) || esPlantilla(m.texto)) continue;
    const tipo = RE_MEDIA.exec(String(m.texto || ""))?.[1]?.toLowerCase(), texto = String(m.texto || "").replace(RE_MEDIA, "").trim(), media = /^(image|video|gif|document|archivo)$/.test(tipo || "");
    if (!texto && media) {
      const u = ultimo.get(m.conv);
      if (u && m.ts - u.ts <= JUNTO) pegar(m, u.x); else sueltas.set(m.conv, [...(sueltas.get(m.conv) || []), m]);
      continue;
    }
    const x = anotar(m, texto, media);
    for (const s of sueltas.get(m.conv) || []) { if (m.ts - s.ts <= JUNTO) pegar(s, x); else anotar(s, "", true); }
    sueltas.delete(m.conv); ultimo.set(m.conv, { ts: m.ts, x });
  }
  for (const l of sueltas.values()) for (const s of l) anotar(s, "", true);
  const lista = [...msgs.values()].sort((a, b) => a.ts - b.ts);
  for (const p of priv) {
    const citado = p.re && porStanza.get(p.re), pide = pideRespuesta(p.texto) !== false;
    if (citado) { const r = citado.respuestas.get(p.conv); citado.respuestas.set(p.conv, { conv: p.conv, nombre: p.nombre || "", texto: corto(p.texto), exacta: true, como: "citó", ts: r?.ts ?? p.ts, pide: pide || !!r?.pide }); continue; }
    if (otroCanal(p.texto)) continue;
    // Mandó la palabra que pedía un mensaje de las últimas 48 h: seguro, aunque le hayamos escrito antes
    let porPalabra = null;
    for (let i = lista.length - 1; i >= 0 && !porPalabra; i--) { const x = lista[i]; if (x.ts > p.ts) continue; if (p.ts - x.ts > 2 * DIA) break; if (mandoPalabra(p.texto, x.palabra)) porPalabra = x; }
    if (porPalabra) { const r = porPalabra.respuestas.get(p.conv); if (!r || !r.exacta) porPalabra.respuestas.set(p.conv, { conv: p.conv, nombre: p.nombre || "", texto: corto(p.texto), exacta: true, como: "palabra", ts: p.ts, pide: true }); continue; }
    // Probable: escribió por privado dentro de las 24 h y el producto que pidió (el que anota el lector en su chat) está en
    // el mensaje del grupo. Si hay varios de ese producto, cuenta para el más reciente. Chat sin producto anotado: no se atribuye.
    const w = new Set([...claves(p.producto)].map(raiz).filter((x) => x.length >= 4));
    if (!w.size || leEscribimos(p.conv, p.ts)) continue;
    for (let i = lista.length - 1; i >= 0; i--) {
      const x = lista[i];
      if (x.ts > p.ts) continue;
      if (p.ts - x.ts > DIA) break;
      if ([...x.claves].some((k) => w.has(raiz(k)))) {
        const r = x.respuestas.get(p.conv);
        if (!r) x.respuestas.set(p.conv, { conv: p.conv, nombre: p.nombre || "", texto: corto(p.texto), exacta: false, ts: p.ts, pide }); else if (pide) r.pide = true;
        break;
      }
    }
  }
  return { lista, envios, porGrupo, todosLosGrupos: [...todosLosGrupos].map(([grupo, n]) => ({ grupo, n })).sort((a, b) => b.n - a.n), cortado: crudos.length >= maxGrupos || priv.length >= maxPriv };
}

export async function grupos(env, dias, ahora = Date.now()) {
  const { lista, envios, porGrupo } = await atribuirGrupos(env, ahora - dias * DIA);
  return {
    enviados: lista.length, envios, contestados: lista.filter((x) => x.respuestas.size).length,
    porGrupo: [...porGrupo].map(([grupo, n]) => ({ grupo, n })).sort((a, b) => b.n - a.n),
    mensajes: lista.reverse().slice(0, 60).map((x) => ({ ts: x.ts, texto: x.texto, grupos: [...x.grupos], respuestas: [...x.respuestas.values()].map(({ conv, nombre, texto, exacta }) => ({ conv, nombre, texto, exacta })) })),
  };
}

// ---------- Historias y videos por día ----------
export async function publicaciones(env, dias = 14, ahora = Date.now()) {
  const desde = Date.parse(diaAR(ahora - (dias - 1) * DIA) + "T00:00:00Z") + AR;
  const leer = (sql) => todas(env, sql, desde).catch(() => []);
  const [hist, ig, tt] = await Promise.all([
    leer("SELECT ts FROM ig_stories_pub WHERE ts>=?"), leer("SELECT ts FROM ig_posts WHERE ts>=? AND tipo='REELS'"), leer("SELECT ts FROM tt_posts WHERE ts>=?")]);
  const primera = (await env.DB.prepare("SELECT MIN(ts) t FROM ig_stories_pub").first().catch(() => null))?.t || null;
  const cuenta = (l, d) => l.filter((x) => diaAR(x.ts) === d).length;
  const filas = Array.from({ length: dias }, (_, i) => diaAR(ahora - i * DIA)).map((d) => ({
    dia: d, historias: !primera || d < diaAR(primera) ? null : cuenta(hist, d), reels: cuenta(ig, d), tiktok: cuenta(tt, d) }));
  let tiktokLeido = null; try { tiktokLeido = JSON.parse((await kvGet(env, "tt_ultimo")) || "null")?.ts || null; } catch {}
  return { dias: filas, igLeido: +(await kvGet(env, "ig_sync_ts")) || null, historiasLeido: +(await kvGet(env, "ig_historias_ts")) || null, tiktokLeido };
}

// ---------- Rendimiento del contenido ----------
const interacciones = (p) => (p.likes || 0) + (p.comentarios || 0) + (p.guardados || 0) + (p.compartidos || 0);
function sumar(l, base) {
  const con = l.filter((p) => p[base] > 0), total = con.reduce((s, p) => s + p[base], 0);
  return { videos: l.length, total, promedio: con.length ? Math.round(total / con.length) : null, engagement: total ? Math.round((con.reduce((s, p) => s + interacciones(p), 0) / total) * 1000) / 10 : null };
}
export async function rendimiento(env, dias = 30, ahora = Date.now()) {
  const desde = ahora - 2 * dias * DIA, corte = ahora - dias * DIA;
  const leer = (sql) => todas(env, sql, desde).catch(() => []);
  const [ig, tt] = await Promise.all([
    leer("SELECT ts, link, texto, alcance, vistas, likes, comentarios, guardados, compartidos FROM ig_posts WHERE ts>=? AND tipo='REELS' ORDER BY ts DESC"),
    leer("SELECT ts, link, texto, vistas, likes, comentarios, guardados, compartidos FROM tt_posts WHERE ts>=? ORDER BY ts DESC")]);
  const red = (l, base) => ({
    ahora: sumar(l.filter((p) => p.ts >= corte), base), antes: sumar(l.filter((p) => p.ts < corte), base),
    videos: l.filter((p) => p.ts >= corte).map((p) => ({ ts: p.ts, link: p.link, texto: corto(p.texto, 70), alcance: p.alcance ?? null, vistas: p.vistas ?? null, compartidos: p.compartidos ?? null, guardados: p.guardados ?? null,
      engagement: p[base] > 0 ? Math.round((interacciones(p) / p[base]) * 1000) / 10 : null })).sort((a, b) => (b[base] || 0) - (a[base] || 0)).slice(0, 30),
  });
  return { dias, instagram: red(ig, "alcance"), tiktok: red(tt, "vistas") };
}

// ---------- Ideas virales (las junta el worker buscador cada 5 días, ver buscador/src/ideas.js) ----------
// Semana de domingo a sábado: se identifica por la fecha del domingo
export const semanaDe = (ts) => { const d = new Date(ts - AR); return new Date(d.getTime() - d.getUTCDay() * DIA).toISOString().slice(0, 10); };
const ESQUEMA_REFS = "CREATE TABLE IF NOT EXISTS ideas_refs (semana TEXT, n INTEGER, grupo TEXT, titulo TEXT, ref TEXT, link TEXT, prueba TEXT, copiar TEXT, extra TEXT, PRIMARY KEY (semana, n))";
// Ideas buscadas a mano: se cargan desde el panel y quedan en la base (no en el código)
export async function cargarRefs(env, b) {
  const semana = semanaDe(Date.parse(String(b?.semana || "") + "T12:00:00Z") || Date.now()), s = (v, n = 600) => String(v || "").slice(0, n);
  await env.DB.prepare(ESQUEMA_REFS).run();
  const ops = (Array.isArray(b?.ideas) ? b.ideas : []).slice(0, 60).filter((x) => x.titulo && (!x.link || /^https:\/\//.test(x.link)))
    .map((x) => env.DB.prepare("INSERT OR REPLACE INTO ideas_refs (semana,n,grupo,titulo,ref,link,prueba,copiar,extra) VALUES (?,?,?,?,?,?,?,?,?)").bind(semana, +x.n || 0, s(x.grupo, 80), s(x.titulo, 200), s(x.ref, 80), s(x.link, 300), s(x.prueba), s(x.copiar), s(x.extra)));
  if (ops.length) await env.DB.batch(ops);
  if (b?.notas) await env.DB.prepare("INSERT INTO kv (k,v,exp) VALUES (?,?,NULL) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind("ideas_notas:" + semana, s(b.notas, 4000)).run();
  return ops.length;
}
export async function ideas(env, semana) {
  const lista = await todas(env, "SELECT * FROM ideas_virales ORDER BY tanda DESC, confirmado DESC, puntaje DESC LIMIT 60").catch(() => []);
  const json = async (k) => { try { return JSON.parse((await kvGet(env, k)) || "null"); } catch { return null; } };
  const refs = await todas(env, "SELECT * FROM ideas_refs ORDER BY semana DESC, n").catch(() => []);
  const semanas = [...new Set([semanaDe(Date.now()), ...refs.map((x) => x.semana), ...lista.map((x) => semanaDe(x.tanda))])].sort().reverse();
  const s = semanas.includes(semana) ? semana : semanaDe(Date.now());
  return { semana: s, semanas, refs: refs.filter((x) => x.semana === s), notas: (await kvGet(env, "ideas_notas:" + s)) || "", lista: lista.filter((x) => semanaDe(x.tanda) === s), ultimo: await json("ideas_ultimo"), corriendo: !!(await kvGet(env, "ideas_run")), pedido: !!(await kvGet(env, "ideas_forzar")) };
}

export async function apiMedidores(env, que, url, body) {
  const d = Math.min(Math.max(+url.searchParams.get("d") || 7, 1), 90);
  if (que === "respuestas") return respuestas(env, d);
  if (que === "grupos") return grupos(env, d);
  if (que === "publicaciones") return publicaciones(env);
  if (que === "rendimiento") return rendimiento(env, Math.max(d, 7));
  if (que === "ideas") {
    if (body?.accion === "buscar") await env.DB.prepare("INSERT INTO kv (k,v,exp) VALUES ('ideas_forzar',?,NULL) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(Date.now())).run();
    if (body?.accion === "cargar") await cargarRefs(env, body);
    return ideas(env, url.searchParams.get("s"));
  }
  return { error: "medidor desconocido" };
}
