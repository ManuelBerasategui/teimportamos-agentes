// ============================================================================
// QUÉ MENSAJE TRAE MÁS CONSULTAS (pestaña Mensajes del panel)
// Ordena los mensajes mandados a los grupos por las personas que después escribieron por privado, y compara los que
// tienen una característica (precio, foto, urgencia…) contra los que no. Las pruebas las elige, arranca, cierra y concluye el
// código con reglas fijas (avanzarPruebas). Las conclusiones las lee el que propone los mensajes del día (grupos.js).
// No usa IA y no le manda nada a nadie.
// ============================================================================
import { atribuirGrupos } from "./medidores.js";

const AR = 3 * 3600e3, DIA = 86400e3;
const todas = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];
const J = (t, def) => { try { return JSON.parse(t) ?? def; } catch { return def; } };
const kvJson = async (env, k, def) => J((await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(k).first().catch(() => null))?.v, def);
const corto = (t, n) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const limpio = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const r1 = (x) => Math.round(x * 10) / 10;

export const MINIMO = 5;   // con menos mensajes de un lado, la diferencia puede ser casualidad
const RE_PRECIO = /(?:u\$s|us\$|usd|ars|\$)\s*\d[\d.,]*|\b\d[\d.,]*\s*(?:usd|u\$s|dolares|pesos|lucas)\b/g;
const precios = (t) => (limpio(t).match(RE_PRECIO) || []).length;

// Características que el código reconoce solo. Reciben { texto, foto, ts }
export const RASGOS = {
  precio: { que: "Con precio a la vista", ver: (m) => precios(m.texto) > 0 },
  lista: { que: "Lista con 3 precios o más", ver: (m) => precios(m.texto) >= 3 },
  foto: { que: "Con foto o video", ver: (m) => !!m.foto },
  pregunta: { que: "Con una pregunta", ver: (m) => /\?/.test(m.texto) },
  urgencia: { que: "Con urgencia (últimos, hoy, cierra)", ver: (m) => /\bultim[oa]s?\b|\bquedan\b|\b(solo|hasta|cierra|cerramos) (por )?hoy\b|\bcierr[ae]|\bcerramos\b|tiempo limitado|hasta agotar/.test(limpio(m.texto)) },
  privado: { que: "Invita a escribir por privado", ver: (m) => /\bprivado\b|\bescrib(i|a|an|ime|anme|annos|inos)\b|\bal priv\b/.test(limpio(m.texto)) },
  corto: { que: "Corto (hasta 300 letras)", ver: (m) => m.texto.length <= 300 },
  manana: { que: "Mandado antes de las 13 h", ver: (m) => new Date(m.ts - AR).getUTCHours() < 13 },
  zapatillas: { que: "De zapatillas", ver: (m) => /\bzapatilla/.test(limpio(m.texto)) },
  mallas: { que: "De mallas", ver: (m) => /\bmallas?\b|\bbikini/.test(limpio(m.texto)) },
  remeras: { que: "De remeras", ver: (m) => /\bremera/.test(limpio(m.texto)) },
  palabra: { que: "Pide una palabra (\"mandame MALLA\")", ver: (m) => !!m.palabra },
};
// "palabra:texto" permite probar algo que no está en la lista
export function verRasgo(rasgo) {
  if (Object.hasOwn(RASGOS, rasgo)) return RASGOS[rasgo];
  const p = /^palabra:(.{3,40})$/.exec(String(rasgo || ""))?.[1]?.trim();
  return p && p.length >= 3 ? { que: `Dice "${p}"`, ver: (m) => limpio(m.texto).includes(limpio(p)) } : null;
}

const lado = (l) => ({
  n: l.length,
  promedio: l.length ? r1(l.reduce((s, m) => s + m.personas, 0) / l.length) : null,
  conConsulta: l.length ? Math.round((l.filter((m) => m.personas).length / l.length) * 100) : null,
  grupos: l.length ? r1(l.reduce((s, m) => s + m.grupos, 0) / l.length) : null,
  // Qué parte de las personas contadas es segura (citó o mandó la palabra): cuanto más alta, más confiable el promedio
  seguros: l.length ? Math.round((100 * l.reduce((s, m) => s + (m.seguras || 0), 0)) / Math.max(1, l.reduce((s, m) => s + m.personas, 0))) : null,
});
// Solo entran mensajes que ya cumplieron 24 h y sin cortes del lector
export function comparar(mensajes, rasgo) {
  const r = verRasgo(rasgo), sirven = mensajes.filter((m) => !m.fresco && !m.caido);
  const con = lado(sirven.filter(r.ver)), sin = lado(sirven.filter((m) => !r.ver(m)));
  const pocos = con.n < MINIMO || sin.n < MINIMO;
  // Si unos fueron a muchos más grupos, la diferencia puede venir de ahí
  const alcance = con.grupos && sin.grupos && Math.max(con.grupos, sin.grupos) / Math.min(con.grupos, sin.grupos) >= 1.3 ? (con.grupos > sin.grupos ? "con" : "sin") : null;
  // Otra característica muy repartida de un lado y no del otro: la diferencia puede venir de esa, no de la que se prueba
  const conL = sirven.filter(r.ver), sinL = sirven.filter((m) => !r.ver(m)), pct = (l, f) => (l.length ? Math.round((100 * l.filter(f).length) / l.length) : 0);
  const mezcla = conL.length && sinL.length ? Object.entries(RASGOS).filter(([k]) => k !== rasgo).map(([, o]) => ({ que: o.que, con: pct(conL, o.ver), sin: pct(sinL, o.ver) })).filter((x) => Math.abs(x.con - x.sin) >= 40) : [];
  return { rasgo, que: r.que, con, sin, pocos, alcance, mezcla };
}

// ---------- Pruebas: las elige, las arranca y las cierra el sistema ----------
// Estados: activa → sirve / no_sirve / no_alcanza. Nadie las revisa, así que con datos flojos se pide mucha más diferencia.
export const MAX_DIAS_PRUEBA = 21;
export function elegirPrueba(mensajes, excluir = new Set()) {
  const l = Object.keys(RASGOS).filter((k) => !excluir.has(k)).map((k) => comparar(mensajes, k)).filter((c) => !c.pocos && c.con.promedio != null && c.sin.promedio != null);
  const puntaje = (c) => (Math.abs(c.con.promedio - c.sin.promedio) / Math.max(c.sin.promedio, c.con.promedio, 0.5)) * (c.alcance ? 0.6 : 1) * (c.mezcla.length ? 0.7 : 1);
  return l.filter((c) => Math.abs(c.con.promedio - c.sin.promedio) >= 0.5).sort((a, b) => puntaje(b) - puntaje(a))[0] || null;
}
// Datos flojos: un lado fue a más grupos, hay otra característica mezclada o pocas consultas seguras
export const SEGUROS_MIN = 30;
export const esFlojo = (p) => !!p.alcance || !!p.mezcla?.length || [p.con, p.sin].some((l) => l.promedio > 0 && l.seguros != null && l.seguros < SEGUROS_MIN);
// Sirve si con eso escribe al menos 30% más gente (el doble, si los datos son flojos) y medio punto más por mensaje; no sirve si no mejora
export function veredicto(p) {
  if (p.pocos) return { resultado: "no_alcanza", motivo: `En ${MAX_DIAS_PRUEBA} días hubo ${p.con.n} mensajes con y ${p.sin.n} sin: hacen falta ${MINIMO} de cada lado.` };
  const c = p.con.promedio, s = p.sin.promedio, flojo = esFlojo(p);
  if (c >= s * (flojo ? 2 : 1.3) && c - s >= 0.5) return { resultado: "sirve", motivo: `Con eso escribieron ${c} personas por mensaje y sin eso ${s}.` };
  if (c <= s * (flojo ? 0.8 : 1.1)) return { resultado: "no_sirve", motivo: `Con eso escribieron ${c} personas por mensaje y sin eso ${s}: no mejora.` };
  return { resultado: "no_alcanza", motivo: `Con eso ${c} y sin eso ${s}: ${flojo ? "hay diferencias entre los dos grupos de mensajes que no dejan asegurarlo" : "la diferencia es chica para asegurarlo"}.` };
}
const borrador = (p, v) => [v.motivo,
  p.con.seguros != null ? `Seguros: ${p.con.seguros}% de las consultas con y ${p.sin.seguros}% sin.` : "",
  p.alcance ? `Ojo: los ${p.alcance === "con" ? "que lo tienen" : "que no lo tienen"} fueron a más grupos.` : "",
  p.mezcla.length ? `Ojo: también cambió ${p.mezcla.map((x) => `"${x.que}" (${x.con}% con, ${x.sin}% sin)`).join(", ")}.` : ""].filter(Boolean).join(" ");

// Lo aprendido de una prueba, una sola vez aunque se cierre desde dos lados a la vez
async function ensenar(env, x, resultado, conclusion, d, ahora) {
  const marca = `Prueba en los grupos #${x.id},`;
  await env.DB.prepare("DELETE FROM ag_mem WHERE substr(texto,1,?)=?").bind(marca.length, marca).run();
  if (resultado !== "no_alcanza") await env.DB.prepare("INSERT INTO ag_mem (ts, tipo, texto) VALUES (?,?,?)").bind(ahora, "aprendizaje", corto(`${marca} ${NOMBRE[resultado]}: ${verRasgo(x.rasgo)?.que || x.que}. ${conclusion} (${d.con?.promedio} personas por mensaje con, ${d.sin?.promedio} sin)`, 900)).run();
}
// Un paso por día (cronSemana): cierra la que juntó casos o venció y arranca la siguiente
export async function avanzarPruebas(env, ahora = Date.now()) {
  await preparar(env);
  let cerro = "";
  // Las que quedaron esperando a una persona antes del 16/12/2026
  for (const x of await todas(env, "SELECT * FROM g_prueba WHERE estado='para_revisar'")) {
    const d = J(x.datos, {}), v = d.con && d.sin ? veredicto({ ...d, pocos: !(d.con.n >= MINIMO && d.sin.n >= MINIMO) }) : { resultado: "no_alcanza" };
    await env.DB.prepare("UPDATE g_prueba SET estado=?, cerro='sistema' WHERE id=?").bind(v.resultado, x.id).run();
    await ensenar(env, x, v.resultado, x.conclusion, d, ahora).catch((e) => console.log("mensajes memoria", e?.message || e));
    cerro = v.resultado;
  }
  const a = await activa(env);
  if (a) {
    const m = await medirMensajes(env, a.desde, ahora), p = comparar(m.mensajes.filter((x) => x.ts >= a.desde), a.rasgo);
    if (p.pocos && ahora - a.desde <= MAX_DIAS_PRUEBA * DIA) return cerro;
    const v = veredicto(p), conclusion = borrador(p, v), d = { con: p.con, sin: p.sin, alcance: p.alcance, mezcla: p.mezcla };
    await env.DB.prepare("UPDATE g_prueba SET estado=?, conclusion=?, datos=?, cerro='sistema', cerrada_ts=? WHERE id=? AND estado='activa'").bind(v.resultado, conclusion, JSON.stringify(d), ahora, a.id).run();
    await ensenar(env, a, v.resultado, conclusion, d, ahora).catch((e) => console.log("mensajes memoria", e?.message || e));
    cerro = v.resultado;
  }
  // La que estaba propuesta arranca ahora; si no hay, se elige otra. Lo concluido no se repite por 90 días y lo demás por 30
  const arrancar = (que, rasgo, datos) => env.DB.prepare("INSERT INTO g_prueba (que, rasgo, desde, estado, quien, datos) SELECT ?,?,?,'activa','sistema',? WHERE NOT EXISTS (SELECT 1 FROM g_prueba WHERE estado='activa')").bind(que, rasgo, ahora, datos).run();
  const prop = await env.DB.prepare("SELECT * FROM g_prueba WHERE estado='propuesta' ORDER BY id DESC LIMIT 1").first();
  if (prop) { await env.DB.prepare("DELETE FROM g_prueba WHERE estado='propuesta'").run(); await arrancar(prop.que, prop.rasgo, prop.datos); return cerro || "arrancó"; }
  const ya = await todas(env, "SELECT rasgo, estado, COALESCE(cerrada_ts, desde) t FROM g_prueba WHERE estado<>'activa'");
  const excluir = new Set(ya.filter((x) => ahora - x.t < (["sirve", "no_sirve"].includes(x.estado) ? 90 : 30) * DIA).map((x) => x.rasgo));
  const m = await medirMensajes(env, ahora - 60 * DIA, ahora), c = elegirPrueba(m.mensajes, excluir);
  if (!c) return cerro;
  await arrancar(`${c.que}: en los últimos 60 días los que lo tienen trajeron ${c.con.promedio} personas por mensaje y los que no ${c.sin.promedio}. ¿Se confirma con los mensajes que vienen?`, c.rasgo, JSON.stringify({ con: c.con, sin: c.sin, alcance: c.alcance, mezcla: c.mezcla }));
  return cerro || "arrancó";
}
// Para el informe del domingo: lo que se cerró en la semana y lo que se está probando. Solo lee
export async function resumenPruebas(env, desde) {
  await preparar(env);
  const a = await activa(env), l = await todas(env, "SELECT * FROM g_prueba WHERE estado IN ('sirve','no_sirve','no_alcanza') AND cerrada_ts>=? ORDER BY id DESC LIMIT 5", desde);
  return { cerradas: l.map((x) => ({ que: verRasgo(x.rasgo)?.que || x.que, estado: x.estado, conclusion: x.conclusion || "" })), enCurso: a ? verRasgo(a.rasgo)?.que || a.que : "" };
}

export async function medirMensajes(env, desde, ahora = Date.now()) {
  const excluidos = await kvJson(env, "msj_grupos_no", []);
  const { lista, cortado, todosLosGrupos } = await atribuirGrupos(env, desde, { maxGrupos: 9000, maxPriv: 30000, excluidos });
  const hitos = await todas(env, "SELECT conv, tipo, ts FROM w_hito WHERE tipo IN ('cotizacion','venta') AND ts>=? AND COALESCE(oculto,0)=0", desde).catch(() => []);
  const porConv = new Map(); for (const h of hitos) { if (!porConv.has(h.conv)) porConv.set(h.conv, []); porConv.get(h.conv).push(h); }
  const despues = (r, tipo, dias) => (porConv.get(r.conv) || []).some((h) => h.tipo === tipo && h.ts >= r.ts && h.ts <= r.ts + dias * DIA);
  const caidas = await kvJson(env, "lector_caidas", []);
  const sinTexto = lista.filter((x) => !x.completo).length;
  const mensajes = lista.filter((x) => x.completo).map((x) => {
    const rs = [...x.respuestas.values()].filter((r) => r.pide);   // un "gracias" no es una consulta
    return { ts: x.ts, texto: x.completo, foto: x.foto, grupos: x.grupos.size, nombres: [...x.grupos], personas: rs.length, seguras: rs.filter((r) => r.exacta).length,
      cotizaron: rs.filter((r) => despues(r, "cotizacion", 7)).length, compraron: rs.filter((r) => despues(r, "venta", 30)).length,
      convs: rs.map((r) => r.conv), quienes: rs.slice(0, 12).map((r) => ({ conv: r.conv, nombre: r.nombre, texto: r.texto, exacta: r.exacta, como: r.como || "" })), palabra: x.palabra || "",
      fresco: ahora - x.ts < DIA, caido: caidas.some((c) => c.desde < x.ts + DIA && (c.hasta || ahora) > x.ts) };
  });
  return { mensajes, sinTexto, cortado, grupos: todosLosGrupos, excluidos };
}

const ESQUEMA = "CREATE TABLE IF NOT EXISTS g_prueba (id INTEGER PRIMARY KEY AUTOINCREMENT, que TEXT, rasgo TEXT, desde INTEGER, estado TEXT DEFAULT 'activa', conclusion TEXT, datos TEXT, quien TEXT, cerro TEXT, cerrada_ts INTEGER)";
const preparar = (env) => env.DB.prepare(ESQUEMA).run();
const activa = (env) => env.DB.prepare("SELECT * FROM g_prueba WHERE estado='activa' ORDER BY id DESC LIMIT 1").first();
const NOMBRE = { sirve: "SIRVE", no_sirve: "NO SIRVE", no_alcanza: "NO ALCANZA PARA SABER" };

// Para el que propone los mensajes del día: lo ya comprobado y la prueba en curso
export async function aprendido(env) {
  const l = await todas(env, "SELECT * FROM g_prueba WHERE estado IN ('activa','sirve','no_sirve') ORDER BY id DESC LIMIT 15").catch(() => []);
  const a = l.find((x) => x.estado === "activa");
  return { comprobado: l.filter((x) => x.estado !== "activa").map((x) => `${NOMBRE[x.estado]}: ${x.que}. ${corto(x.conclusion, 300)}`), enCurso: a ? `${a.que} (${verRasgo(a.rasgo)?.que || a.rasgo})` : "" };
}

// El mismo texto mandado en días distintos ocupa un solo lugar: se ordena por su promedio y se muestra la vez que más trajo
export function agruparRepetidos(mensajes) {
  const g = new Map();
  for (const m of mensajes) { const k = limpio(m.texto).replace(/[^a-z0-9$]+/g, " ").trim().slice(0, 200) || m.texto; if (!g.has(k)) g.set(k, []); g.get(k).push(m); }
  const orden = (x, y) => y.personas - x.personas || y.seguras - x.seguras || y.ts - x.ts;
  return [...g.values()].map((l) => {
    const firmes = l.filter((m) => !m.fresco && !m.caido), base = firmes.length ? firmes : l;
    return { ...[...l].sort(orden)[0], veces: l.length, promedio: r1(base.reduce((s, m) => s + m.personas, 0) / base.length) };
  }).sort((x, y) => y.promedio - x.promedio || orden(x, y));
}

export async function verMensajes(env, dias = 30, ahora = Date.now()) {
  await preparar(env);
  const d = dias >= 60 ? 60 : 30, desde = ahora - d * DIA, a = await activa(env);
  const desdePrueba = a ? Math.max(a.desde, ahora - 60 * DIA) : desde;
  const m = await medirMensajes(env, Math.min(desde, desdePrueba), ahora);
  const del = m.mensajes.filter((x) => x.ts >= desde);
  const personas = new Set(del.flatMap((x) => x.convs));
  const cerradas = await todas(env, "SELECT * FROM g_prueba WHERE estado IN ('sirve','no_sirve','no_alcanza') ORDER BY id DESC LIMIT 20");
  return {
    dias: d, minimo: MINIMO, sinTexto: m.sinTexto, cortado: m.cortado, grupos: m.grupos, excluidos: m.excluidos,
    resumen: { mensajes: del.length, conConsulta: del.filter((x) => x.personas).length, personas: personas.size, promedio: lado(del.filter((x) => !x.fresco && !x.caido)).promedio },
    mensajes: agruparRepetidos(del).slice(0, 80).map((x) => ({ ...x, convs: undefined, texto: x.texto.slice(0, 1500), rasgos: Object.keys(RASGOS).filter((k) => RASGOS[k].ver(x)) })),
    rasgos: Object.fromEntries(Object.entries(RASGOS).map(([k, r]) => [k, r.que])),
    comparaciones: Object.keys(RASGOS).map((k) => comparar(del, k)).filter((c) => c.con.n && c.sin.n),
    prueba: a ? { ...comparar(m.mensajes.filter((x) => x.ts >= desdePrueba), a.rasgo), id: a.id, que: a.que, rasgoQue: verRasgo(a.rasgo).que, desde: a.desde, quien: a.quien } : null,
    cerradas: cerradas.map((x) => ({ id: x.id, que: x.que, estado: x.estado, conclusion: x.conclusion, quien: x.cerro, ts: x.cerrada_ts, datos: J(x.datos, null) })),
    maxDias: MAX_DIAS_PRUEBA,
  };
}

export async function apiMensajes(env, req, url, body, quien) {
  const dias = +url.searchParams.get("d") || 30;
  if (req.method !== "POST") return verMensajes(env, dias);
  const b = body || {};
  try {
    await preparar(env);
    const a = await activa(env);
    if (b.accion === "probar") {
      if (a && a.quien !== "sistema") throw new Error("Ya hay una prueba en curso: cerrala antes de empezar otra, así se sabe qué causó la diferencia");
      const que = corto(b.que, 200), rasgo = b.rasgo === "palabra" ? "palabra:" + corto(b.palabra, 40) : String(b.rasgo || "");
      if (que.length < 10) throw new Error("Escribí qué querés probar y qué esperás que pase");
      if (!verRasgo(rasgo)) throw new Error("Elegí qué cambia en el mensaje (si es una palabra, de 3 letras o más)");
      // Lo que elige una persona le gana a lo que eligió el sistema
      if (a) await env.DB.prepare("UPDATE g_prueba SET estado='cancelada', cerro=?, cerrada_ts=? WHERE id=?").bind(corto(quien, 60), Date.now(), a.id).run();
      await env.DB.prepare("INSERT INTO g_prueba (que, rasgo, desde, quien) VALUES (?,?,?,?)").bind(que, rasgo, Date.now(), corto(quien, 60)).run();
    } else if (b.accion === "cancelar") {
      if (a) await env.DB.prepare("UPDATE g_prueba SET estado='cancelada', cerro=?, cerrada_ts=? WHERE id=?").bind(corto(quien, 60), Date.now(), a.id).run();
    } else if (b.accion === "cerrar") {
      if (!a || a.id !== +b.id) throw new Error("Esa prueba ya no está en curso");
      if (!Object.hasOwn(NOMBRE, b.resultado)) throw new Error("Elegí el resultado");
      const conclusion = corto(b.conclusion, 600);
      if (conclusion.length < 15) throw new Error("Escribí tu conclusión: qué dato lo muestra y qué hacemos de ahora en más");
      const m = await medirMensajes(env, a.desde, Date.now()), p = comparar(m.mensajes.filter((y) => y.ts >= a.desde), a.rasgo), d = { con: p.con, sin: p.sin };
      if (p.pocos && b.resultado !== "no_alcanza") throw new Error(`Todavía hay pocos mensajes (${p.con.n} con y ${p.sin.n} sin; hacen falta ${MINIMO} de cada lado). Esperá o cerrala como "No alcanza"`);
      await env.DB.prepare("UPDATE g_prueba SET estado=?, conclusion=?, datos=?, cerro=?, cerrada_ts=? WHERE id=?").bind(b.resultado, conclusion, JSON.stringify(d), corto(quien, 60), Date.now(), a.id).run();
      await ensenar(env, a, b.resultado, conclusion, d, Date.now()).catch((e) => console.log("mensajes memoria", e?.message || e));
    } else if (b.accion === "grupos") {
      const no = [...new Set((Array.isArray(b.excluidos) ? b.excluidos : []).map((x) => String(x).slice(0, 200)))].slice(0, 100);
      await env.DB.prepare("INSERT INTO kv (k,v,exp) VALUES ('msj_grupos_no',?,NULL) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(JSON.stringify(no)).run();
    } else throw new Error("acción desconocida");
    return { ok: true, ...(await verMensajes(env, dias)) };
  } catch (e) { return { ok: false, error: String(e?.message || e) }; }
}
