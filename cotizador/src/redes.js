// Pestaña "Redes" del panel: /panel/redes (Instagram).
// Los datos de Instagram los guarda el worker "instagram" en D1 (ig_posts, ig_dms, kv ig_cuenta) cada 2 horas;
// los DMs, cada 30 min. Acá solo se leen, se generan ideas y reportes con Gemini, y se charla con el agente.
// Nada de esto publica en Instagram ni le manda mensajes a nadie.
import { telegram } from "./lector.js";
import { calcular } from "./cotizar.js";

// Copia idéntica de instagram/src/sync.js (la simulación verifica que sean iguales)
export const ESQUEMA_IG = [
  "CREATE TABLE IF NOT EXISTS ig_posts (id TEXT PRIMARY KEY, ts INTEGER, tipo TEXT, media TEXT, en_feed INTEGER, link TEXT, portada TEXT, texto TEXT, formato TEXT, gancho TEXT, alcance INTEGER, vistas INTEGER, guardados INTEGER, compartidos INTEGER, comentarios INTEGER, likes INTEGER, seguidores INTEGER, visitas INTEGER, tiempo_ms INTEGER, actualizado INTEGER)",
  "CREATE INDEX IF NOT EXISTS ig_posts_ts ON ig_posts(ts)",
  "CREATE TABLE IF NOT EXISTS ig_dms (conv TEXT PRIMARY KEY, usuario TEXT, usuario_id TEXT, ult_texto TEXT, ult_ts INTEGER, ult_yo INTEGER, actualizado INTEGER)",
  "CREATE INDEX IF NOT EXISTS ig_dms_pend ON ig_dms(ult_yo, ult_ts)",
];
const ESQUEMA_REDES = [
  "CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER)",
  "CREATE TABLE IF NOT EXISTS ig_ideas (id TEXT PRIMARY KEY, ts INTEGER, lote TEXT, titulo TEXT, formato TEXT, gancho TEXT, guion TEXT, cta TEXT, por_que TEXT, producto TEXT, hipotesis TEXT, estado TEXT DEFAULT 'nueva', pedido_por TEXT)",
  "CREATE INDEX IF NOT EXISTS ig_ideas_estado ON ig_ideas(estado, ts)",
  "CREATE TABLE IF NOT EXISTS ig_reportes (id TEXT PRIMARY KEY, ts INTEGER, datos TEXT, texto TEXT)",
  "CREATE TABLE IF NOT EXISTS ig_historias (id TEXT PRIMARY KEY, ts INTEGER, lote TEXT, tipo TEXT, titulo TEXT, mostrar TEXT, texto TEXT, sticker TEXT, por_que TEXT, producto TEXT, refs TEXT, clave TEXT, estado TEXT DEFAULT 'nueva', pedido_por TEXT)",
  "CREATE INDEX IF NOT EXISTS ig_historias_estado ON ig_historias(estado, ts)",
  "CREATE INDEX IF NOT EXISTS ig_reportes_ts ON ig_reportes(ts)",
  "CREATE TABLE IF NOT EXISTS ig_refs (id TEXT PRIMARY KEY, ts INTEGER, link TEXT, nicho TEXT, que_pasa TEXT, por_que TEXT, usos INTEGER DEFAULT 0, quien TEXT)",
];
// Copia de instagram/src/sync.js
export const FORMATOS = {
  historia: "Historia de cliente a cámara",
  reaccion: "Reacción con cara tapada (no lo puedo creer)",
  ml_vendi: "Vendí esto por Mercado Libre, ¿cuánto me quedó?",
  ml_vs_china: "ML vs China / buscando cosas de ML en China",
  producto: "Producto en mano mostrando qué es",
  pantalla: "Pantalla, web o calculadora",
  chatgpt: "Carteles o respuestas de ChatGPT",
  cronometro: "Cronómetro (horas buscando)",
  comentario: "Respuesta a un comentario",
  otro: "Otro",
};
const PROHIBIDO = /\b(vapes?|vapers?|vapeador|elf ?bar|lost ?mary|pods? desechables?|puffs?|cigarrillos?|tabaco|nicotina|medicamentos?|f[aá]rmacos?|suplementos?|drogas?|marihuana|cannabis|thc|cbd|armas?|r[eé]plicas?)\b/i;
// Lo que aprendimos en el diagnóstico del 8/10/2026 (120 publicaciones). Se usa como base para las ideas.
const APRENDIZAJES_BASE = `- La historia real de un cliente contada a cámara es el mejor formato (mediana 22.503 cuentas vs ~1.500 del resto). La historia del estadio pasó de 3.726 a 22.503 y a 247.098 en tres versiones: repetir una idea que funcionó, mejorada, sirve.
- Un número o una pregunta concreta en el primer segundo ("vendí a 10.200, ¿querés saber cuánto me quedó?", "tres millones") hace que se queden. Reels con más de 18 s de tiempo visto promedio: mediana 2.052; con menos de 13 s: 492.
- La serie "Vendí esto por ML" se gastó: los primeros llegaron a 64 mil, después casi todos quedaron en 1.500 o menos.
- "ML vs China Parte 1" se subió 18 veces sin Parte 2: no funciona. Arrancar con una pantalla tampoco.
- Carruseles (mediana 828) y fotos (477) no traen gente nueva. Los reels de prueba de ~1.500 cuentas son el piso normal.`;
const GUIONES_GANADORES = `ESTRUCTURA "BÚSQUEDA FRUSTRADA" (los 2 mejores reels de la cuenta: 428.317 y 35.130 vistas, 2,2% guardados):
1) Gancho fuerte de frase ("tenía que cerrar el estadio").
2) Producto concreto + necesidad concreta + cantidad ("un flaco con un pet shop necesitaba 50 o 100 de estos").
3) Recorrido mostrando precios en pantalla: Mercado Libre carísimo ("17 lucas, son unos ladrones") → Temu y Shein no sirven (4 piezas, no hay cantidad) → Alibaba sí, por cantidad y barato.
4) Número fuerte: "puesto en Argentina 186 dólares, muchísimo menos que Mercado Libre".
5) Obstáculo: "no lo puedo traer por cantidad, me lo retiene la aduana".
6) Solución en una frase: "mandé una foto por WhatsApp, me consiguen precio y proveedor, se encargan de la aduana, pago y me llega a casa".
7) CTA concreto de una palabra.
Por qué funcionó: se guarda porque enseña a buscar en Alibaba; el obstáculo de la aduana es exactamente lo que resolvemos.

ESTRUCTURA "CUÁNTO LE GANO" (60.910 y 83.517 vistas; el de 60 mil tuvo 367 comentarios por el CTA de una palabra "comentá WHATSAPP"):
"Vendí esto por Mercado Libre a 60.000 cada uno. ML se lleva entre 11 y 17%, a mí 15%, quedan 50 lucas, menos 5.000 de envío, 46.000. ¿Por qué gané igual? Porque compro baratísimo en cantidad: mando la foto, me consiguen proveedor y precio, se encargan de la aduana, pago y listo."

LO QUE FRACASÓ (2.039, 849 y 467 vistas, casi solo lo vieron seguidores = el gancho no retuvo):
- "No puede ser, hace 2 semanas que lo vengo buscando": gancho flojo, sin número, desvío por Paraguay y "pasero" que confunde, final vago ("tenían un catálogo, me volví loco"), vende "grupo mayorista" en vez del servicio. Además se subió dos veces el mismo guion.
- Testimonio en tercera persona sin producto, sin precios, sin China ni ML, cierre "¿y vos qué esperás?" sin acción concreta.`;
const UTILERIA = `UTILERÍA QUE EL DUEÑO TIENE A MANO (usala en ganchos y en "mostrar"; no inventes lugares ni cosas que no tiene: NO hay depósito, NO hay local, NO hay mercadería en stock):
- Varias botellas y termos distintos (tipo Stanley, botellas con tapa): ideal para "un cliente me pidió esto, mirá lo que encontré en China".
- Parlantes JBL y cajitas de AirPods (tecnología). Las cajas de iPhone NO se usan: iPhone no lo importamos más.
- Cajas de cartón: para armar una pila tipo "pedido que llegó", abrir una caja en cámara o tapar el fondo.
- Zapatillas propias usadas: solo para hablar del rubro, nunca como si fueran mercadería nueva.
Si se muestra un producto en mano, es una muestra del tipo de producto: nunca decir que esa unidad la importó un cliente.`;
const NEGOCIO = `"Te Importamos" (Rosario, Argentina): importación por encargo, nos encargamos de todo (buscar proveedor, aduana, envío). No hay stock: todo por encargo. Orígenes: China (principal), EE. UU. (originales de marca), Paraguay, Brasil.
Tarifa China real: honorarios USD 80 por operación + handling USD 30 + flete aéreo USD 18/kg hasta 50 kg (50 a 250 kg USD 950 fijo) + impuestos aprox. 30%. Aéreo 10 a 15 días, barco 40 a 60. Mínimos: tecnología, bazar y perfumes 5 u.; ropa 10 u.; zapatillas 3 pares. Cupos: varios clientes se juntan para llegar al mínimo.
Clientes: revendedores chicos y emprendedores (el grueso), negocios que piden insumos, consumidor final que quiere algo original de EE. UU.
NUNCA: vapes, tabaco, fármacos, suplementos, drogas, armas, réplicas. No prometer ganancias ni "hacerse millonario", ni envío gratis, ni precios no confirmados, ni decir "tenemos stock". CTA siempre al WhatsApp 341 805-1515 (los DM de Instagram están restringidos).`;

const AR = 3 * 3600e3;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const kvGet = async (env, k) => (await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(k).first())?.v ?? null;
// Reglas que el dueño le enseñó al Agente de Redes (pestaña Agentes del panel)
export async function reglasDe(env, clave) { try { return JSON.parse((await kvGet(env, clave)) || "[]").filter(Boolean); } catch { return []; } }
const bloqueReglas = (l) => l.length ? `\nREGLAS QUE TE ENSEÑÓ EL DUEÑO (obligatorias, mandan sobre todo lo demás):\n${l.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n` : "";
const kvPut = (env, k, v) => env.DB.prepare("INSERT INTO kv (k,v,exp) VALUES (?,?,NULL) ON CONFLICT(k) DO UPDATE SET v=excluded.v, exp=NULL").bind(k, String(v)).run();
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fecha = (ts) => new Date(ts - AR).toISOString().slice(0, 16).replace("T", " ").replace(/^(\d+)-(\d+)-(\d+)/, "$3/$2");
const n0 = (v) => (v == null ? "-" : Math.round(v).toLocaleString("es-AR"));
const pct = (a, b) => (a == null || !b ? null : Math.round(((a - b) / b) * 100));
export function mediana(xs) { const v = xs.filter((x) => x != null).sort((a, b) => a - b); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; }

const listo = new WeakSet();
export async function prepararRedes(env) {
  if (listo.has(env.DB)) return;
  await env.DB.batch([...ESQUEMA_REDES, ...ESQUEMA_IG].map((s) => env.DB.prepare(s)));   for (const s of ["ALTER TABLE ig_ideas ADD COLUMN motivo TEXT", "ALTER TABLE ig_ideas ADD COLUMN ganchos TEXT", "ALTER TABLE ig_ideas ADD COLUMN hecho_ts INTEGER", "ALTER TABLE ig_historias ADD COLUMN hecho_ts INTEGER", "ALTER TABLE ig_ideas ADD COLUMN n_videos INTEGER", "ALTER TABLE ig_ideas ADD COLUMN origen TEXT", "ALTER TABLE ig_ideas ADD COLUMN escena TEXT", "ALTER TABLE ig_ideas ADD COLUMN mostrar TEXT", "ALTER TABLE ig_ideas ADD COLUMN reels TEXT", "ALTER TABLE ig_historias ADD COLUMN motivo TEXT"]) { try { await env.DB.prepare(s).run(); } catch {} }
  listo.add(env.DB);
}

// ---------- Datos ----------
export function statsFormatos(posts) {
  const g = {};
  for (const p of posts) if (p.tipo === "REELS" && p.alcance != null) (g[p.formato || "sin_clasificar"] ||= []).push(p);
  return Object.entries(g).map(([f, ps]) => {
    const alc = ps.reduce((s, p) => s + (p.alcance || 0), 0);
    return { formato: f, nombre: FORMATOS[f] || "Sin clasificar", reels: ps.length, alcance_mediano: mediana(ps.map((p) => p.alcance)), mejor: Math.max(...ps.map((p) => p.alcance || 0)),
      tiempo_s: mediana(ps.map((p) => (p.tiempo_ms != null ? p.tiempo_ms / 1000 : null))), guardados_mil: alc ? Math.round((ps.reduce((s, p) => s + (p.guardados || 0), 0) / alc) * 10000) / 10 : null,
      compartidos_mil: alc ? Math.round((ps.reduce((s, p) => s + (p.compartidos || 0), 0) / alc) * 10000) / 10 : null };
  }).sort((a, b) => (b.alcance_mediano || 0) - (a.alcance_mediano || 0));
}
async function posts(env, dias) {
  return (await env.DB.prepare("SELECT id, ts, tipo, media, en_feed, link, portada, texto, formato, gancho, alcance, vistas, guardados, compartidos, comentarios, likes, seguidores, tiempo_ms FROM ig_posts WHERE ts > ? ORDER BY ts DESC LIMIT 400").bind(Date.now() - dias * 86400e3).all()).results || [];
}
// ---------- TikTok: resumen de la cuenta para Redes › Inicio ----------
// Los datos los trae el worker "buscador" (Apify) cada 2 días a las 6, o cuando se toca "Actualizar TikTok".
// Las vistas de TikTok se acumulan en cada video: "vistas 7 días" = vistas de los videos subidos en los últimos 7 días.
export async function resumenTikTok(env, ahora = Date.now()) {
  const todas = async (sql, ...b) => ((await env.DB.prepare(sql).bind(...b).all().catch(() => ({ results: [] }))).results || []);
  const D = 86400e3;
  const tt = await todas("SELECT id, ts, link, texto, duracion, vistas, likes, comentarios, compartidos, guardados, seguidores, actualizado FROM tt_posts WHERE ts>? ORDER BY ts DESC LIMIT 300", ahora - 60 * D);
  const cuentas = await todas("SELECT dia, ts, seguidores, likes_total, videos_total FROM tt_cuenta ORDER BY dia DESC LIMIT 40");
  const leer = async (k) => { try { return JSON.parse((await kvGet(env, k)) || "null"); } catch { return null; } };
  const [ultimo, aviso, run, pedido] = await Promise.all([leer("tt_ultimo"), leer("tt_aviso"), leer("tt_run"), kvGet(env, "tt_forzar").catch(() => null)]);
  const cta = cuentas[0] || null;
  const segHoy = cta?.seguidores ?? (tt.length ? Math.max(...tt.map((p) => p.seguidores || 0)) || null : null);
  const antes = cuentas.find((c) => cta && c.ts <= cta.ts - 6.5 * D) || null;
  const v7 = tt.filter((p) => p.ts > ahora - 7 * D), v7ant = tt.filter((p) => p.ts <= ahora - 7 * D && p.ts > ahora - 14 * D);
  const suma = (l, k) => l.reduce((s, p) => s + (p[k] || 0), 0);
  const inter = (l) => { const v = suma(l, "vistas"); return v ? Math.round(((suma(l, "likes") + suma(l, "comentarios") + suma(l, "compartidos") + suma(l, "guardados")) / v) * 1000) / 10 : null; };
  const med = mediana(tt.map((p) => p.vistas)) || null;
  const rel = (v) => (v == null || !med ? null : Math.round((v / med) * 10) / 10);
  const base = v7.length ? v7 : tt.slice(0, 10);
  return {
    hay_datos: tt.length > 0, usuario: env.TIKTOK_USUARIO && env.TIKTOK_USUARIO !== "te.importamos.arg" ? env.TIKTOK_USUARIO : "te.importamos",   // la cuenta pasó de @te.importamos.arg a @te.importamos
    seguidores: segHoy, seguidores_cambio: cta && antes ? cta.seguidores - antes.seguidores : null, likes_total: cta?.likes_total || null,
    videos7: v7.length, videos7_ant: v7ant.length,
    vistas7: v7.length ? suma(v7, "vistas") : null, vistas7_cambio: v7.length && v7ant.length ? pct(suma(v7, "vistas"), suma(v7ant, "vistas")) : null,
    interaccion: inter(base), interaccion_de: v7.length ? "videos de esta semana" : "últimos 10 videos",
    compartidos7: v7.length ? suma(v7, "compartidos") : null, guardados7: v7.length ? suma(v7, "guardados") : null,
    mediana60: med, n60: tt.length,
    mejor7: [...v7].sort((a, b) => (b.vistas || 0) - (a.vistas || 0))[0] || null,
    ultimos: tt.slice(0, 8).map((p) => ({ ts: p.ts, link: p.link, texto: String(p.texto || "").replace(/#\S+/g, "").trim().slice(0, 120), vistas: p.vistas, likes: p.likes, comentarios: p.comentarios, compartidos: p.compartidos, guardados: p.guardados, rel: rel(p.vistas) })),
    estado: { ultimo, aviso: aviso && (!ultimo?.ts || aviso.ts >= ultimo.ts) ? aviso : null, leyendo: !!run, pedido: !!pedido },
  };
}

// ---------- Instagram vs TikTok ----------
// Cada red se mide contra lo normal de esa red (su mediana): 50 mil en TikTok no vale lo mismo que 50 mil en Instagram.
// El mismo video en las dos redes se empareja por fecha (hasta 4 días) y por el texto del posteo.
const palabrasTxt = (t) => new Set(String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9ñ]+/).filter((w) => w.length > 3));
const parecidoTxt = (a, b) => { const A = palabrasTxt(a), B = palabrasTxt(b); if (!A.size || !B.size) return 0; let k = 0; for (const w of A) if (B.has(w)) k++; return k / Math.min(A.size, B.size); };
const veredicto = (ig, tt) => ig == null ? (tt >= 1.5 ? "Rindió en TikTok" : tt <= 0.7 ? "Flojo en TikTok" : "Normal en TikTok") : tt == null ? (ig >= 1.5 ? "Rindió en Instagram" : ig <= 0.7 ? "Flojo en Instagram" : "Normal en Instagram")
  : ig >= 1.5 && tt >= 1.5 ? "Funcionó en las dos" : ig >= 1.5 && tt < 1 ? "Solo Instagram" : tt >= 1.5 && ig < 1 ? "Solo TikTok" : ig <= 0.7 && tt <= 0.7 ? "No funcionó en ninguna" : "Normal";
export async function cruceRedes(env, dias = 60) {
  const desde = Date.now() - dias * 86400e3;
  const ig = (await env.DB.prepare("SELECT id, ts, link, texto, gancho, formato, alcance, vistas, guardados, compartidos, tiempo_ms, en_feed FROM ig_posts WHERE tipo='REELS' AND ts>? ORDER BY ts DESC LIMIT 300").bind(desde).all().catch(() => ({ results: [] }))).results || [];
  const tt = (await env.DB.prepare("SELECT * FROM tt_posts WHERE ts>? ORDER BY ts DESC LIMIT 300").bind(desde).all().catch(() => ({ results: [] }))).results || [];
  const mIg = mediana(ig.map((p) => p.alcance)) || null, mTt = mediana(tt.map((p) => p.vistas)) || null;
  const rel = (v, m) => (v == null || !m ? null : Math.round((v / m) * 10) / 10);
  // Emparejar: el par con más texto en común y fechas más cercanas, sin repetir
  const cands = [];
  for (const t of tt) for (const i of ig) {
    const dif = Math.abs(t.ts - i.ts) / 86400e3; if (dif > 4) continue;
    const pt = parecidoTxt(t.texto, i.texto), mismoDia = dif < 1 && ig.filter((x) => Math.abs(x.ts - t.ts) < 86400e3).length === 1 && tt.filter((x) => Math.abs(x.ts - i.ts) < 86400e3).length === 1;
    if (pt >= 0.35 || mismoDia) cands.push({ t, i, p: pt + (mismoDia ? 0.3 : 0) - dif * 0.05 });
  }
  const usadoT = new Set(), usadoI = new Set(), filas = [];
  for (const c of cands.sort((a, b) => b.p - a.p)) { if (usadoT.has(c.t.id) || usadoI.has(c.i.id)) continue; usadoT.add(c.t.id); usadoI.add(c.i.id); filas.push({ ig: c.i, tt: c.t }); }
  for (const i of ig) if (!usadoI.has(i.id)) filas.push({ ig: i, tt: null });
  for (const t of tt) if (!usadoT.has(t.id)) filas.push({ ig: null, tt: t });
  const out = filas.map(({ ig: i, tt: t }) => {
    const rI = i ? rel(i.alcance, mIg) : null, rT = t ? rel(t.vistas, mTt) : null;
    return { ts: Math.min(i?.ts ?? Infinity, t?.ts ?? Infinity), texto: String((i || t).texto || "").replace(/#\S+/g, "").trim().slice(0, 140), gancho: i?.gancho || "", formato: i?.formato || "",
      ig: i ? { link: i.link, alcance: i.alcance, guardados: i.guardados, compartidos: i.compartidos, tiempo_s: i.tiempo_ms ? Math.round(i.tiempo_ms / 1000) : null, prueba: i.en_feed === 0, rel: rI } : null,
      tt: t ? { link: t.link, vistas: t.vistas, likes: t.likes, compartidos: t.compartidos, guardados: t.guardados, comentarios: t.comentarios, rel: rT } : null,
      veredicto: veredicto(rI, rT) };
  }).sort((a, b) => b.ts - a.ts);
  // Por formato: cómo rinde cada formato en cada red (promedio de "veces lo normal")
  const g = {};
  for (const f of out.filter((x) => x.formato)) { const k = (g[f.formato] ||= { formato: f.formato, nombre: FORMATOS[f.formato] || f.formato, ig: [], tt: [] }); if (f.ig?.rel != null) k.ig.push(f.ig.rel); if (f.tt?.rel != null) k.tt.push(f.tt.rel); }
  const prom = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  const formatos = Object.values(g).map((k) => ({ formato: k.formato, nombre: k.nombre, n_ig: k.ig.length, n_tt: k.tt.length, ig: prom(k.ig), tt: prom(k.tt) })).sort((a, b) => (b.n_ig + b.n_tt) - (a.n_ig + a.n_tt));
  let ultimo = null; try { ultimo = JSON.parse((await env.DB.prepare("SELECT v FROM kv WHERE k='tt_ultimo'").first())?.v || "null"); } catch {}
  return { mediana_ig: mIg, mediana_tt: mTt, n_ig: ig.length, n_tt: tt.length, emparejados: filas.filter((x) => x.ig && x.tt).length, filas: out,
    mejores_ig: out.filter((x) => x.ig).sort((a, b) => (b.ig.alcance || 0) - (a.ig.alcance || 0)).slice(0, 5), mejores_tt: out.filter((x) => x.tt).sort((a, b) => (b.tt.vistas || 0) - (a.tt.vistas || 0)).slice(0, 5), formatos, tiktok_ultimo: ultimo };
}

// ---------- Lo que el agente único sabe de redes (todo medido por el código) ----------
// Manual de contenido del agente. Escrito con palabras propias a partir de lo que Instagram y TikTok publican sobre cómo
// recomiendan videos (tiempo visto, compartidos, guardados, originalidad) y de práctica de creadores. Para cambiarlo, editá este texto.
export const MANUAL_REDES = `
CÓMO DIAGNOSTICÁS CUANDO BAJAN LAS VISTAS O UN VIDEO NO ANDA (en este orden; decí cuál es EL cuello de botella, uno solo):
1. Volumen y constancia: cuántos videos se publicaron esta semana contra la anterior, en cada red. Menos videos = menos chances de pegar uno; el alcance de una cuenta chica depende de cuántos tiros hace.
2. Datos frescos: los videos de las últimas 48 h todavía están sumando. No compares una semana que recién empieza contra una cerrada sin aclararlo.
3. El gancho (primeros 1 a 3 s): es lo que más pesa. En Instagram se ve en el tiempo visto promedio (si cae debajo de ~13 s, el gancho o el ritmo no sostienen). Gancho fuerte = número concreto, pregunta, conflicto o resultado en pantalla desde el segundo 0. Arrancar con una pantalla o con contexto mata el video.
4. El formato y el tema: comparalo con la mediana de su formato en ESA red (los números de "veces lo normal"). Un formato gastado (que antes pegaba y ahora no) se renueva con otro producto, otra situación o otro giro, no se repite igual.
5. Las señales de calidad: compartidos y guardados (por cada mil de alcance) son lo que más hace que la red lo muestre a gente nueva. Muchos likes y pocos compartidos = gustó pero no se recomienda.
6. La distribución: en Instagram, los reels de prueba van primero a gente que no te sigue (su piso normal es ~1.500); en TikTok cada video arranca con una tanda chica y escala si retiene.
7. El negocio: vistas sin chats no sirven. Mirá si los chats nuevos del WhatsApp acompañan a las vistas y de qué video dicen que vienen.

DIFERENCIAS ENTRE REDES (usalas cuando un video anda en una y no en la otra):
- TikTok premia la retención pura y el ritmo: gancho más rápido, cortes más seguidos, texto en pantalla con palabras que la gente busca (TikTok funciona mucho como buscador: "importar de China", "Mercado Libre", el producto). Tolera más lo crudo y lo improvisado.
- Instagram premia que lo compartan por mensaje y lo guarden, y el contenido original (no reciclado con marca de agua de otra app). La portada y el texto del primer cuadro pesan más porque se ve en la grilla.
- Si un video anda en una sola red, la diferencia casi siempre está en el gancho (velocidad, texto en pantalla) o en el largo; mirá qué tienen en común los que anduvieron en cada red antes de opinar.

CÓMO PROPONÉS IDEAS:
- Cada idea sale de algo con datos: una referencia que funcionó, un reel nuestro que superó lo normal, o lo que más se pide por WhatsApp. Decí de dónde sale.
- Formato de cada idea: gancho (lo que se ve y se dice en el segundo 0), cuerpo en 3 a 5 frases, CTA, en qué red conviene probarla primero y qué número esperás si funciona (comparado con la mediana).
- Probá una sola variable a la vez (mismo cuerpo con dos ganchos, por ejemplo) para aprender qué funcionó.
- Nada de ideas genéricas ("hacé contenido de valor"): producto concreto, número concreto, situación concreta.
`;
const medianaN = (xs) => mediana(xs.filter((x) => x != null)) ?? null;
export async function contextoRedesAgente(env) {
  const D = 86400e3, ahora = Date.now(), s7 = ahora - 7 * D, s14 = ahora - 14 * D;
  const q = async (sql, ...b) => { try { return (await env.DB.prepare(sql).bind(...b).all()).results || []; } catch { return []; } };
  const [d, tt, cruce, ideas, refs, vids, origen] = await Promise.all([
    datosRedes(env).catch(() => null), q("SELECT * FROM tt_posts WHERE ts>? ORDER BY ts DESC", ahora - 60 * D), cruceRedes(env, 60).catch(() => null),
    q("SELECT estado, COUNT(*) n FROM ig_ideas GROUP BY estado"), q("SELECT COUNT(*) n FROM ig_refs WHERE que_pasa<>''"),
    q("SELECT estado, COUNT(*) n FROM ig_videos WHERE borrado=0 AND ts>? GROUP BY estado", s14),
    q("SELECT origen, COUNT(*) n FROM w_conv WHERE grupo=0 AND origen IS NOT NULL AND origen<>'' AND primer_ts>? GROUP BY origen ORDER BY n DESC LIMIT 10", s14),
  ]);
  const semana = (l, campo, desde, hasta) => { const x = l.filter((p) => p.ts > desde && p.ts <= hasta); return { videos: x.length, total: x.reduce((a, p) => a + (p[campo] || 0), 0), mediana: medianaN(x.map((p) => p[campo])) }; };
  const reels = d?.reels || [];
  const igSem = { esta: semana(reels, "alcance", s7, ahora), anterior: semana(reels, "alcance", s14, s7) };
  const ttSem = { esta: semana(tt, "vistas", s7, ahora), anterior: semana(tt, "vistas", s14, s7) };
  const tSem = (l) => medianaN(l.filter((p) => p.ts > s7 && p.tiempo_ms).map((p) => p.tiempo_ms / 1000));
  const fTt = (p) => `${fecha(p.ts)} · ${n0(p.vistas)} vistas · ${n0(p.likes)} likes · ${n0(p.compartidos)} compartidos · ${n0(p.guardados)} guardados · ${p.duracion || "?"} s · "${String(p.texto || "").replace(/#\S+/g, "").trim().slice(0, 90)}"`;
  const ttOrden = [...tt].sort((a, b) => (b.vistas || 0) - (a.vistas || 0));
  const dif = (cruce?.filas || []).filter((f) => /^Solo /.test(f.veredicto)).slice(0, 8);
  return `REDES (medido por el código; "x2" = el doble de la mediana de ESA red en 60 días)
INSTAGRAM · cuenta 7 días: ${JSON.stringify(d ? kpis(d) : null)}
INSTAGRAM · reels esta semana vs la anterior (alcance): ${JSON.stringify(igSem)} · tiempo visto mediano esta semana: ${tSem(reels) ?? "-"} s
TIKTOK · videos esta semana vs la anterior (vistas): ${JSON.stringify(ttSem)}${tt.length ? "" : " (todavía sin datos de TikTok: se leen cada 2 días)"}
MEDIANAS 60 días: Instagram ${n0(cruce?.mediana_ig)} cuentas por reel · TikTok ${n0(cruce?.mediana_tt)} vistas por video
FORMATOS EN CADA RED (veces lo normal, entre paréntesis cuántos videos): ${(cruce?.formatos || []).map((f) => `${f.nombre}: IG ${f.ig ?? "-"} (${f.n_ig}) · TikTok ${f.tt ?? "-"} (${f.n_tt})`).join(" | ") || "sin datos"}
ANDUVIERON EN UNA SOLA RED: ${dif.map((f) => `${fecha(f.ts)} "${f.texto}" gancho "${f.gancho || "?"}" → IG ${f.ig ? n0(f.ig.alcance) + " (x" + f.ig.rel + ")" : "no está"} · TikTok ${f.tt ? n0(f.tt.vistas) + " (x" + f.tt.rel + ")" : "no está"} = ${f.veredicto}`).join("\n") || "ninguno todavía"}
FORMATOS INSTAGRAM (60 días): ${(d?.formatos || []).map((f) => `${f.nombre}: ${f.reels} reels, mediana ${n0(f.alcance_mediano)}, mejor ${n0(f.mejor)}, tiempo ${f.tiempo_s ? Math.round(f.tiempo_s) + " s" : "-"}`).join(" | ")}
MEJORES REELS INSTAGRAM: ${(d?.top || []).slice(0, 6).map(resumenPost).join("\n")}
PEORES REELS INSTAGRAM: ${(d?.peores || []).slice(0, 4).map(resumenPost).join("\n")}
ÚLTIMOS REELS INSTAGRAM: ${reels.slice(0, 8).map(resumenPost).join("\n")}
MEJORES TIKTOK: ${ttOrden.slice(0, 6).map(fTt).join("\n") || "sin datos"}
ÚLTIMOS TIKTOK: ${tt.slice(0, 8).map(fTt).join("\n") || "sin datos"}
LO QUE YA APRENDIMOS DE LA CUENTA: ${APRENDIZAJES_BASE}
GUIONES QUE MEJOR ANDUVIERON: ${GUIONES_GANADORES}
PRODUCCIÓN (14 días): videos por estado ${JSON.stringify(vids)} · ideas por estado ${JSON.stringify(ideas)} · referencias cargadas: ${refs[0]?.n ?? 0}
DE DÓNDE DICEN QUE VIENEN LOS CHATS NUEVOS DEL WHATSAPP (14 días): ${origen.map((o) => o.origen + " " + o.n).join(", ") || "sin datos"}
DMS DE INSTAGRAM SIN RESPONDER: ${d?.dms?.length ?? "-"}`;
}

async function dmsPendientes(env, limite = 200) {
  return (await env.DB.prepare("SELECT conv, usuario, ult_texto, ult_ts FROM ig_dms WHERE ult_yo = 0 AND ult_ts > ? ORDER BY ult_ts DESC LIMIT ?").bind(Date.now() - 30 * 86400e3, limite).all()).results || [];
}
async function demandaWhatsApp(env, dias = 14) {
  try { return (await env.DB.prepare("SELECT producto, COUNT(*) n FROM w_conv WHERE grupo=0 AND producto<>'' AND ult_ts>=? GROUP BY lower(producto) ORDER BY n DESC LIMIT 20").bind(Date.now() - dias * 86400e3).all()).results || []; }
  catch { return []; }
}
async function comentariosIG(env, dias = 14) {
  try { return ((await env.DB.prepare("SELECT texto FROM ig_comentarios WHERE ts > ? AND tipo IN ('interes','revisar') ORDER BY ts DESC LIMIT 40").bind(Date.now() - dias * 86400e3).all()).results || []).map((x) => x.texto); }
  catch { return []; }
}
const resumenPost = (p) => `${fecha(p.ts)} · ${FORMATOS[p.formato] || p.formato || "sin clasificar"}${p.en_feed === 0 ? " · de prueba" : ""} · alcance ${n0(p.alcance)} · tiempo visto ${p.tiempo_ms ? Math.round(p.tiempo_ms / 1000) + " s" : "-"} · guardados ${n0(p.guardados)} · compartidos ${n0(p.compartidos)}${p.gancho ? ` · gancho: "${p.gancho}"` : ""}${p.texto ? ` · texto: "${String(p.texto).replace(/#\S+/g, "").trim().slice(0, 80)}"` : ""}`;

export async function datosRedes(env) {
  await prepararRedes(env);
  const [cuentaTxt, p60, dms, demanda, comentarios, syncTs, dmsErr, dmsTs] = await Promise.all([kvGet(env, "ig_cuenta"), posts(env, 60), dmsPendientes(env), demandaWhatsApp(env), comentariosIG(env), kvGet(env, "ig_sync_ts"), kvGet(env, "ig_dms_error"), kvGet(env, "ig_dms_sync")]);
  const cuenta = cuentaTxt ? JSON.parse(cuentaTxt) : null;
  const reels = p60.filter((p) => p.tipo === "REELS" && p.alcance != null);
  const porAlcance = [...reels].sort((a, b) => b.alcance - a.alcance);
  return { cuenta, posts: p60, reels, top: porAlcance.slice(0, 8), peores: porAlcance.slice(-5).reverse(), formatos: statsFormatos(p60), dms, demanda, comentarios, sync_ts: +syncTs || null, dms_error: dmsErr || "", dms_ts: +dmsTs || null };
}

function kpis(d) {
  const c = d.cuenta || {}, a = c.d7 || {}, b = c.d7ant || {};
  const seg = (c.seguidores_dia || []).slice(-7).reduce((s, x) => s + (+x.valor || 0), 0);
  const hace7 = Date.now() - 7 * 86400e3;
  const r7 = d.reels.filter((p) => p.ts > hace7);
  return {
    alcance7: a.reach ?? null, alcance7_cambio: pct(a.reach, b.reach), vistas7: a.views ?? null, guardados7: a.saves ?? null, guardados7_cambio: pct(a.saves, b.saves),
    compartidos7: a.shares ?? null, seguidores7: c.seguidores_dia?.length ? seg : null, seguidores_total: c.perfil?.seguidores ?? null, clics_link7: a.profile_links_taps ?? null,
    reels7: r7.length, prueba7: r7.filter((p) => p.en_feed === 0).length, dms_pendientes: d.dms.length,
  };
}

// ---------- Ideas de contenido ----------
export async function generarIdeas(env, iaJSON, quien = "auto", cantidad = 7, T = null) {
  const d = await datosRedes(env);
  const w = await datosWhatsApp(env, T);
  const previas = (await env.DB.prepare("SELECT titulo, formato, estado FROM ig_ideas ORDER BY ts DESC LIMIT 25").all()).results || [];   const rechazos = (await env.DB.prepare("SELECT titulo, gancho, motivo FROM ig_ideas WHERE estado='descartada' AND motivo<>'' ORDER BY ts DESC LIMIT 20").all()).results || [];   const aprobadas = (await env.DB.prepare("SELECT titulo, gancho FROM ig_ideas WHERE estado='grabada' ORDER BY ts DESC LIMIT 10").all()).results || [];
  const refs = (await env.DB.prepare("SELECT id, link, nicho, que_pasa, por_que, usos FROM ig_refs WHERE que_pasa<>'' ORDER BY usos ASC, ts DESC LIMIT 25").all()).results || [];
  const propias = ((await env.DB.prepare("SELECT titulo, ganchos, guion, origen FROM ig_ideas WHERE origen LIKE 'propia%' ORDER BY ts DESC LIMIT 8").all()).results || []).map((x) => ({ ...x, ganchos: jparse(x.ganchos), guion: jparse(x.guion) }));
  const ganadoras = await ideasGanadoras(env);
  const dmsTxt = d.dms.slice(0, 25).map((x) => String(x.ult_texto || "").slice(0, 120)).filter((t) => t && !t.startsWith("["));
  const pedir = async (n, ya) => iaJSON(env, `Sos el estratega de contenido de Instagram de este negocio:
${NEGOCIO}
${bloqueReglas(await reglasDe(env, "ig_reglas_ideas"))}
El dueño solo se graba; todo lo publica como REEL DE PRUEBA (le llega primero a gente que no lo sigue). Necesita ${n} guiones para grabar esta semana.${ya.length ? ` Ya armaste estas en esta tanda, hacé OTRAS distintas (otra referencia, otro producto, otra escena): ${ya.join(" | ")}.` : ""}

LO QUE YA SABEMOS (diagnóstico de 120 publicaciones):
${APRENDIZAJES_BASE}

GUIONES REALES DE LA CUENTA (copiá la ESTRUCTURA, no las palabras):
${GUIONES_GANADORES}  ${UTILERIA}

REFERENCIAS QUE EL DUEÑO JUNTÓ SCROLLEANDO (videos que le están funcionando a otros, de nuestro nicho o de otros; ESTA ES LA FUENTE PRINCIPAL DE IDEAS):
${refs.map((x) => `- [ref:${x.id}] nicho ${x.nicho || "?"}: ${x.que_pasa}${x.por_que ? ` | por qué engancha: ${x.por_que}` : ""} (usada ${x.usos || 0} veces)`).join("\n") || "(todavía ninguna: basate en nuestros reels que mejor anduvieron y en las ideas propias del dueño)"}

IDEAS QUE ARMÓ EL DUEÑO A MANO (este es el tono y el nivel de estímulo que busca: imperfecto, momento real, sorpresa, muy orgánico):
${propias.map((x) => `- "${x.titulo}"${x.origen ? ` (${x.origen})` : ""}: ganchos ${x.ganchos.map((g) => `"${g.texto}"`).join(" / ")} | cuerpo: ${x.guion.join(" ")}`).join("\n") || "(ninguna todavía)"}

RESULTADO REAL POR GANCHO DE NUESTRAS IDEAS GRABADAS Y SUBIDAS (qué apertura retuvo; repetí la MECÁNICA de lo que ganó con otro giro, nunca el mismo video):
${ganadoras.slice(0, 8).map(({ x }) => `- "${x.titulo}": ${x.vinculos.map((v) => `gancho "${(x.ganchos[v.gancho] || {}).texto || x.gancho}" [${(x.ganchos[v.gancho] || {}).tipo || "?"}] alcance ${n0(v.alcance)}, visto ${v.tiempo_s ?? "-"} s, guardados ${n0(v.guardados)}`).join(" | ")}`).join("\n") || "(todavía sin reels vinculados)"}

IDEAS QUE EL DUEÑO DESCARTÓ Y POR QUÉ (lo más importante: no repitas estos errores):
${rechazos.map((x) => `- "${x.titulo}" (gancho: "${x.gancho}") → ${x.motivo}`).join("\n") || "(todavía ninguna)"}
IDEAS QUE EL DUEÑO APROBÓ Y GRABÓ (este es el nivel que busca):
${aprobadas.map((x) => `- "${x.titulo}" (gancho: "${x.gancho}")`).join("\n") || "(todavía ninguna)"}

RENDIMIENTO POR FORMATO, ÚLTIMOS 60 DÍAS (datos reales de la API):
${d.formatos.map((f) => `- ${f.nombre}: ${f.reels} reels, alcance mediano ${n0(f.alcance_mediano)}, mejor ${n0(f.mejor)}, tiempo visto mediano ${f.tiempo_s ? Math.round(f.tiempo_s) + " s" : "-"}, guardados cada mil ${f.guardados_mil ?? "-"}`).join("\n") || "sin datos todavía"}

MEJORES REELS (60 días):
${d.top.map(resumenPost).join("\n") || "sin datos"}
PEORES REELS (60 días):
${d.peores.map(resumenPost).join("\n") || "sin datos"}

LO QUE PASA EN EL WHATSAPP 805 (datos reales):
${resumenWA(w)}
LO QUE PREGUNTAN EN COMENTARIOS DE INSTAGRAM: ${d.comentarios.slice(0, 25).map((t) => `"${String(t).slice(0, 100)}"`).join(" | ") || "sin datos"}
LO QUE ESCRIBEN POR DM (sin responder): ${dmsTxt.map((t) => `"${t}"`).join(" | ") || "sin datos"}

IDEAS QUE YA SE DIERON (no repetir el mismo título; si una "grabada" funcionó, se puede proponer una versión mejorada):
${previas.map((x) => `- ${x.titulo} [${x.formato}] (${x.estado})`).join("\n") || "(ninguna)"}

Reglas para los guiones:
- ORIGEN OBLIGATORIO. Ninguna idea sale de la nada. Si hay REFERENCIAS, al menos 2 de cada 3 ideas adaptan UNA referencia concreta: tomá su mecánica (lo que la hace enganchar: la sorpresa, el momento real, el giro, el formato) y trasladala a importación con nuestra utilería; en "origen" poné "ref:<id>". El resto son versiones RENOVADAS de lo que mejor nos anduvo (gancho ganador de arriba o mejores reels): misma mecánica, otro producto, otra situación, otro giro; en "origen" poné "reel: <cuál>". El mismo chiste no da risa dos veces: nunca la misma idea con otras palabras.
- PROHIBIDO el molde "El negocio de X por cantidad" / "Cuánto le gano a X": cambiar el producto NO es una idea nueva. Cada idea tiene una situación distinta (algo que pasó, salió mal, sorprendió, se descubrió) y las de una tanda usan escenas distintas (no todas a cámara).
- PROHIBIDO lo genérico y el cliché: "5 errores al importar", "tips para", "sabías que", "la verdad que nadie te cuenta", "el secreto de", listas, consejos sueltos, frases motivacionales. Cada idea es una SITUACIÓN concreta con estímulo (algo que pasa, se ve y sorprende), no un tema.
- "escena": qué tipo de video es (camara = yo hablando a cámara, mano = producto en mano, pantalla = grabación de pantalla, calle = caminando y hablando, mixto). "mostrar": qué se ve durante el cuerpo, concreto (ej: "caja de AirPods arrugada en la mano, después pantalla con el precio en ML").
- CADA IDEA ES UN CUERPO + 3 o 4 GANCHOS. El cuerpo es el guion que se graba una vez; los ganchos son aperturas distintas del primer segundo que se graban aparte y se pegan al mismo cuerpo, para testear cuál rinde.
- Los ganchos de una idea tienen que ser de TIPO VISUAL DISTINTO, sin repetir, de esta lista: reaccion (cara tapada o indignado a cámara), pantalla (precio de ML en grande), lejos (plano lejano, se ve el lugar), mano (producto en mano o caja abriéndose), split (ML vs China lado a lado), cartel (texto grande sobre fondo liso). El texto también cambia de tipo: número, queja, POV, pregunta, afirmación polémica. "Me tapo la cara" y "me agarro la cara" NO son ganchos distintos.
- Cuerpos: la mayoría con la estructura BÚSQUEDA FRUSTRADA (formato "ml_vs_china") y algunos CUÁNTO LE GANO (formato "ml_vendi"). Siempre producto concreto, cantidad concreta y al menos un número en pantalla en los primeros 5 segundos.
- MARCO: nunca el dueño haciéndose pasar por un cliente que "encontró" a Te Importamos (Instagram ya restringió la cuenta por eso). Usá "pov" (escena dramatizada, el gancho arranca con "POV:") o "importador" (el dueño cuenta: "un cliente con un pet shop me pidió 100 de estos, mirá lo que encontré"). Misma energía y lenguaje que los ganadores.
- Productos: los que piden de verdad por WhatsApp (datos de arriba). Nada de "Parte 1". - Por lo menos la mitad de las ideas siguen la BÚSQUEDA FRUSTRADA completa: precio de Mercado Libre en pantalla → Temu o Shein no sirven → Alibaba por cantidad → número puesto en Argentina. Sin contraste de precios no hay idea. - Ganchos: solo con lo que hay en la UTILERÍA o con la pantalla del celu o la compu. Nada de "plano del depósito", "señala la pantalla" ni gestos vacíos: cada gancho muestra algo concreto (un producto, un precio, una caja abriéndose). - No expliques la tarifa (80 de honorarios, 30 de handling, flete por kilo) dentro del guion: aburre. Alcanza con el número final puesto en Argentina.
- CTA: una sola palabra clave para escribir al WhatsApp del perfil ("escribime CARGADOR al WhatsApp del perfil"). La palabra cambia por idea: sirve para medir de qué video vino el chat.
- El gancho es el texto que va en pantalla en el primer segundo: corto, en minúscula o como habla un pibe de Rosario, que obligue a quedarse.
- Cuerpo: 6 a 10 frases cortas tal como se dicen a cámara, español rioplatense, sin emojis. Duración 35 a 60 segundos.
- Números: solo de la tarifa real de arriba. Si hace falta un precio de producto que no sabés, escribí [precio real] para que lo complete el dueño. No inventes casos con datos falsos: si la historia es un ejemplo, que sea creíble y genérico ("un cliente de Córdoba que revende auriculares").
- "por_que": el dato concreto de arriba en el que te basás (con su número).
- "hipotesis": qué estamos probando con este reel, medible ("gancho con precio en pesos retiene más de 18 s").
Respondé SOLO JSON: {"ideas":[{"titulo":"...","formato":"ml_vs_china|ml_vendi|producto|historia|reaccion|otro","marco":"pov|importador","origen":"ref:<id> o reel: <cuál>","escena":"camara|mano|pantalla|calle|mixto","mostrar":"qué se ve en el cuerpo","ganchos":[{"tipo":"reaccion|pantalla|lejos|mano|split|cartel","texto":"texto en pantalla","como":"qué se ve y qué se dice en el primer segundo"}],"guion":["...","..."],"cta":"...","por_que":"...","producto":"...","hipotesis":"qué gancho creés que gana y por qué"}]}`, { sinRespaldo: true });
  const r = { ideas: [] };
  if (refs.length) {
    // Con referencias: prompts cortos y enfocados, una idea por referencia (el modelo gratis rinde mucho mejor así).
    const elegidas = refs.slice(0, cantidad);
    for (let i = 0; i < elegidas.length; i += 2) {
      const grupo = elegidas.slice(i, i + 2);
      const x = await iaJSON(env, promptRefs(grupo, { propias, ganadoras, rechazos, ya: r.ideas.map((y) => y?.titulo).filter(Boolean).concat(previas.slice(0, 15).map((y) => y.titulo)) }), { sinRespaldo: true }).catch(() => null);
      if (Array.isArray(x?.ideas)) r.ideas.push(...x.ideas.map((y, j) => ({ ...y, origen: y.origen && /ref:/.test(y.origen) ? y.origen : "ref:" + (grupo[j] || grupo[0]).id })));
    }
  }
  if (r.ideas.length < Math.min(3, cantidad)) {
    const mitad = Math.ceil(cantidad / 2);
    for (const n of [mitad, cantidad - mitad]) {
      if (n <= 0) continue;
      const x = await pedir(n, r.ideas.map((y) => y?.titulo).filter(Boolean)).catch(() => null);
      if (Array.isArray(x?.ideas)) r.ideas.push(...x.ideas);
    }
  }
  const vistos = previas.map((x) => x.titulo);
  const ideas = (r?.ideas || []).filter((x) => {
    if (!x?.titulo || !(x?.gancho || x?.ganchos?.length) || PROHIBIDO.test(JSON.stringify(x))) return false;
    const cuerpo = (Array.isArray(x.guion) ? x.guion : [String(x.guion || "")]).join(" ");
    if (MOLDE_MALO.test(x.titulo) || TARIFA_EN_GUION.test(cuerpo)) return false;   // genérica o explica la tarifa
    if (COMO_CLIENTE.test(cuerpo) || /\$\s?\d/.test(cuerpo)) return false;   // se hace pasar por cliente o inventa precios
    if (vistos.some((t) => parecido(t, x.titulo) >= 0.75)) return false;   // repetida o casi igual a una que ya está
    vistos.push(x.titulo); return true;
  }).slice(0, cantidad);
  if (!ideas.length) return { ok: false, error: "La IA gratis no respondió (suele ser la cuota del día, que se renueva a las 5 de la mañana) o las ideas no pasaron el filtro de calidad. Probá más tarde." };
  const lote = id();
  await env.DB.batch(ideas.map((x) => stmtIdea(env, x, { lote, quien })));
  const usadas = [...new Set(ideas.map((x) => (String(x.origen || "").match(/ref:([a-z0-9]+)/i) || [])[1]).filter(Boolean))];
  if (usadas.length) await env.DB.batch(usadas.map((r) => env.DB.prepare("UPDATE ig_refs SET usos = COALESCE(usos,0) + 1 WHERE id=?").bind(r)));
  return { ok: true, cantidad: ideas.length };
}

// ---------- Ideas a partir de referencias (prompt corto) ----------
const MOLDE_MALO = /^(el negocio (de|detr[aá]s)|cu[aá]nto le gano|el mito de|el error de|tips|\d+ (errores|cosas|tips))/i;
const COMO_CLIENTE = /(a|de|con) (los chicos de |la gente de )?te importamos|le escrib(o|í) a te importamos|les escrib(o|í) a|mando la foto (por whatsapp )?a /i;
const TARIFA_EN_GUION = /honorario|handling|millonari|18 d[oó]lares|por kilo|30 ?(%|por ciento)|10 y 15 d[ií]as/i;
function promptRefs(grupo, { propias, ganadoras, rechazos, ya }) {
  return `Sos guionista de reels virales para "Te Importamos": traemos por encargo productos de China a Argentina (buscamos proveedor, aduana y envío). El dueño (Rosario, habla como pibe rioplatense) se graba solo con el celu. No hay local, depósito ni stock.
${UTILERIA}

LO QUE YA NOS FUNCIONÓ (copiá la ENERGÍA y la mecánica, no el caso):
${GUIONES_GANADORES.split("LO QUE FRACASÓ")[0].trim()}
${ganadoras.slice(0, 4).map(({ x }) => `- "${x.titulo}": ${x.vinculos.map((v) => `"${(x.ganchos[v.gancho] || {}).texto || x.gancho}" → ${n0(v.alcance)} cuentas`).join(", ")}`).join("\n")}
IDEAS DEL PROPIO DUEÑO (este es el tono: imperfecto, momento real, sorpresa, muy orgánico):
${propias.slice(0, 3).map((x) => `- ganchos: ${x.ganchos.map((g) => `"${g.texto}"`).join(" / ")} | cuerpo: ${x.guion.join(" ")}`).join("\n") || "-"}
LO QUE EL DUEÑO DESCARTÓ (no repetir): ${rechazos.slice(0, 8).map((x) => `"${x.titulo}" → ${x.motivo}`).join(" | ") || "-"}
NO REPETIR ESTOS TÍTULOS: ${ya.join(" | ") || "-"}

REFERENCIAS (videos que funcionan, de nuestro nicho o de otros). Hacé UNA idea por cada referencia, trasladando SU MECÁNICA a una situación concreta de importar:
${grupo.map((x) => `[ref:${x.id}] ${x.que_pasa}${x.por_que ? " | por qué engancha: " + x.por_que : ""}`).join("\n")}

Cómo tiene que ser cada idea:
- Una SITUACIÓN que pasa y se ve (algo llegó mal, un cliente pidió algo raro, un precio absurdo, un comentario, una prueba), nunca un tema ni un consejo. Título corto que describa la situación, prohibido "El negocio de...", "Cuánto le gano...", "El mito/error de...".
- 3 o 4 ganchos de tipo visual distinto (reaccion, pantalla, lejos, mano, split, cartel): el texto en pantalla del primer segundo, corto, en minúscula, como habla un pibe. En "como", qué se ve y qué se hace en esa toma, solo con la utilería real.
- Cuerpo: 5 a 8 frases cortas tal como se dicen a cámara. Tiene que haber un giro o sorpresa y un número concreto (precio en ML vs puesto en Argentina; si no sabés el precio poné [precio real]). PROHIBIDO explicar la tarifa (honorarios, handling, flete por kilo, porcentajes de impuestos, días de envío) y frases de vendedor ("no te prometo que te hagas millonario", "nos encargamos de todo el quilombo").
- Nunca hacerse pasar por cliente (Instagram ya nos restringió por eso): el que habla ES Te Importamos, en primera persona ("me pidió un cliente", "lo traje", "te lo consigo"). Prohibido "le escribo a Te Importamos" o "los chicos de Te Importamos". También vale POV dramatizado.
- Precios: no inventes ningún número de producto; usá [precio real] para que lo complete el dueño.
- CTA: una palabra al WhatsApp del perfil, distinta en cada idea.
Respondé SOLO JSON: {"ideas":[${FORMA_IDEA.slice(0, -1)},"origen":"ref:<id de la referencia que adaptaste>"}]}`;
}

// ---------- Ideas: guardar, ideas propias, variantes, referencias y reels vinculados ----------
const jparse = (t, d = []) => { try { return JSON.parse(t || "") ?? d; } catch { return d; } };
export const ESCENAS = { camara: "Yo a cámara", mano: "Producto en mano", pantalla: "Pantalla", calle: "Caminando en la calle", mixto: "Mixto" };
function stmtIdea(env, x, { lote, quien, origen, estado = "nueva" }) {
  const gs = (Array.isArray(x.ganchos) ? x.ganchos : []).filter((g) => g && g.texto).slice(0, 5).map((g) => ({ tipo: String(g.tipo || "").slice(0, 20), texto: String(g.texto).slice(0, 160), como: String(g.como || "").slice(0, 200) }));
  const nid = id(), ahora = Date.now();
  return env.DB.prepare("INSERT INTO ig_ideas (id, ts, lote, titulo, formato, gancho, ganchos, guion, cta, por_que, producto, hipotesis, estado, pedido_por, origen, escena, mostrar, hecho_ts, n_videos) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(nid, ahora, lote, String(x.titulo).slice(0, 140), FORMATOS[x.formato] ? x.formato : "otro", String(x.gancho || gs[0]?.texto || "").slice(0, 160), JSON.stringify(gs),
      JSON.stringify((Array.isArray(x.guion) ? x.guion : [String(x.guion || "")]).map((t) => String(t).slice(0, 300)).slice(0, 12)), String(x.cta || "").slice(0, 160), String(x.por_que || "").slice(0, 300),
      String(x.producto || "").slice(0, 80), String((x.marco ? "[" + x.marco + "] " : "") + (x.hipotesis || "")).slice(0, 260), estado, quien, String(origen ?? x.origen ?? "").slice(0, 200),
      ESCENAS[x.escena] ? x.escena : "", String(x.mostrar || "").slice(0, 300), estado === "grabada" ? ahora : null, estado === "grabada" ? Math.max(1, gs.length) : null);
}
const FORMA_IDEA = `{"titulo":"corto","formato":"${Object.keys(FORMATOS).join("|")}","marco":"pov|importador","escena":"camara|mano|pantalla|calle|mixto","mostrar":"qué se ve en el cuerpo","producto":"...","ganchos":[{"tipo":"reaccion|pantalla|lejos|mano|split|cartel","texto":"texto en pantalla / lo que se dice","como":"qué se ve en esa toma"}],"guion":["frase tal como se dice","..."],"cta":"...","por_que":"...","hipotesis":"qué probamos, medible"}`;

export async function ideaPropia(env, iaJSON, texto, grabada, quien) {
  texto = String(texto || "").trim().slice(0, 4000);
  if (texto.length < 15) return { ok: false, error: "Pegá la idea: ganchos y cuerpo" };
  const r = await iaJSON(env, `Ordená esta idea de reel que escribió el dueño de "Te Importamos" (importación por encargo desde Rosario). NO la mejores ni la reescribas: respetá SUS PALABRAS EXACTAS en ganchos y cuerpo (podés corregir solo tildes y puntuación). Separá los ganchos (cada apertura distinta es un gancho), el cuerpo en frases, y completá lo que falte: tipo de cada gancho, qué se ve en cada toma (si lo dice entre paréntesis, usalo), escena, qué se muestra, producto. Si no tiene cierre, proponé un CTA de una palabra al WhatsApp del perfil.
${UTILERIA}
NOTAS DEL DUEÑO:
"""${texto}"""
En "origen" poné de dónde salió la idea si lo dice (ej: "video de TikTok de AirPods arrugados"), si no, vacío. En "por_que" poné qué estímulo usa (sorpresa, momento real, queja, etc.).
Respondé SOLO JSON: ${FORMA_IDEA.slice(0, -1)},"origen":"..."}`);
  if (!r?.titulo || !(r.ganchos || []).length) return { ok: false, error: "La IA no respondió. Probá de nuevo en un minuto." };
  await stmtIdea(env, r, { lote: id(), quien, origen: "propia" + (r.origen ? ": " + r.origen : ""), estado: grabada ? "grabada" : "nueva" }).run();
  return { ok: true };
}

export async function ideaVariantes(env, iaJSON, ideaId, quien) {
  const x = await env.DB.prepare("SELECT * FROM ig_ideas WHERE id=?").bind(String(ideaId || "")).first();
  if (!x) return { ok: false, error: "No encontré la idea" };
  x.ganchos = jparse(x.ganchos); x.guion = jparse(x.guion); await vincularReels(env, [x]);
  const res = (x.vinculos || []).map((v) => `gancho ${v.gancho + 1} "${(x.ganchos[v.gancho] || {}).texto || x.gancho}": alcance ${n0(v.alcance)}, tiempo visto ${v.tiempo_s ?? "-"} s, guardados ${n0(v.guardados)}, compartidos ${n0(v.compartidos)}`).join("\n") || "todavía sin métricas (no hay reel vinculado)";
  const r = await iaJSON(env, `Sos el estratega de reels de este negocio:
${NEGOCIO}
${UTILERIA}
IDEA ORIGINAL (ya grabada):
Título: ${x.titulo}
Ganchos: ${x.ganchos.map((g, i) => `${i + 1}) [${g.tipo}] ${g.texto}`).join(" | ") || x.gancho}
Cuerpo: ${x.guion.join(" ")}
Cierre: ${x.cta || "-"}
RESULTADOS REALES:
${res}
Hacé 3 VARIANTES NUEVAS para seguir testeando. Mantené la MECÁNICA que hace funcionar la original (si un gancho ganó, su tipo y su estímulo), pero cambiá el producto, la situación o el giro: el mismo chiste no da risa dos veces. Nada genérico ni de consejos: situaciones concretas con estímulo. Cada variante: 3 o 4 ganchos de tipo visual distinto, cuerpo de 6 a 10 frases en rioplatense como se dicen a cámara, CTA de una palabra al WhatsApp del perfil (distinta en cada una). Solo utilería real. Precios que no sepas: [precio real].
Respondé SOLO JSON: {"ideas":[${FORMA_IDEA}]}`, { sinRespaldo: true });
  const ideas = (r?.ideas || []).filter((y) => y?.titulo && (y.ganchos || []).length && !PROHIBIDO.test(JSON.stringify(y))).slice(0, 3);
  if (!ideas.length) return { ok: false, error: "La IA no respondió. Probá de nuevo en un minuto." };
  const lote = id();
  await env.DB.batch(ideas.map((y) => stmtIdea(env, y, { lote, quien, origen: "variante de: " + x.titulo })));
  return { ok: true, cantidad: ideas.length };
}

function parecido(a, b) {
  const pal = (t) => new Set(normal(t).split(" ").filter((w) => w.length > 2));
  const A = pal(a), B = pal(b); if (!A.size || !B.size) return 0;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / Math.min(A.size, B.size);
}
const metr = (p) => ({ post: p.id, ts: p.ts, link: p.link, alcance: p.alcance, vistas: p.vistas, guardados: p.guardados, compartidos: p.compartidos, comentarios: p.comentarios, tiempo_s: p.tiempo_ms ? Math.round(p.tiempo_ms / 100) / 10 : null });
// Para cada idea grabada busca los reels subidos de cada gancho: primero los que vinculó el dueño, después por parecido del texto.
async function vincularReels(env, ideas) {
  const gr = ideas.filter((x) => x.estado === "grabada"); if (!gr.length) return ideas;
  const desde = Math.min(...gr.map((x) => x.hecho_ts || x.ts || Date.now())) - 3 * 86400e3;
  const ps = (await env.DB.prepare("SELECT id, ts, link, gancho, texto, alcance, vistas, guardados, compartidos, comentarios, tiempo_ms FROM ig_posts WHERE tipo='REELS' AND ts > ? ORDER BY ts ASC LIMIT 400").bind(desde).all()).results || [];
  const txtVid = {};
  try { for (const v of (await env.DB.prepare("SELECT media_id, texto FROM ig_videos WHERE media_id IS NOT NULL AND media_id<>'' AND ts > ?").bind(desde).all()).results || []) txtVid[v.media_id] = v.texto || ""; } catch {}
  const usados = new Set();
  for (const x of gr) for (const m of jparse(x.reels)) usados.add(m.post);
  for (const x of gr) {
    const out = [];
    for (const m of jparse(x.reels)) { const p = ps.find((q) => q.id === m.post); if (p) out.push({ ...metr(p), gancho: m.gancho || 0, manual: true }); }
    const gs = x.ganchos && x.ganchos.length ? x.ganchos : [{ texto: x.gancho }];
    gs.forEach((g, i) => {
      if (out.some((o) => o.gancho === i)) return;
      let mejor = null, ms = 0;
      for (const p of ps) {
        if (usados.has(p.id) || p.ts < (x.hecho_ts || x.ts || 0) - 2 * 86400e3) continue;
        const sc = Math.max(parecido(g.texto, txtVid[p.id] || ""), parecido(g.texto, p.gancho || ""), parecido(g.texto, p.texto || "") * 0.8);
        if (sc > ms) { ms = sc; mejor = p; }
      }
      if (mejor && ms >= 0.5) { usados.add(mejor.id); out.push({ ...metr(mejor), gancho: i }); }
    });
    x.vinculos = out.sort((a, b) => a.gancho - b.gancho);
  }
  return ideas;
}
async function ideasGanadoras(env) {
  const l = ((await env.DB.prepare("SELECT * FROM ig_ideas WHERE estado='grabada' ORDER BY hecho_ts DESC LIMIT 40").all()).results || []).map((x) => ({ ...x, ganchos: jparse(x.ganchos), guion: jparse(x.guion) }));
  await vincularReels(env, l);
  return l.filter((x) => x.vinculos && x.vinculos.length).map((x) => ({ x, mejor: Math.max(...x.vinculos.map((v) => v.alcance || 0)) })).sort((a, b) => b.mejor - a.mejor);
}

// ---------- Lo que pasa en el WhatsApp 805 (para historias, ideas y el agente) ----------
const normal = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
const sinDatosPersonales = (t) => String(t || "").replace(/\+?\d[\d\s-]{7,}\d/g, "[número]").replace(/@[a-z0-9._]+/gi, "@usuario");
export async function datosWhatsApp(env, T) {
  const ahora = Date.now(), d7 = ahora - 7 * 86400e3, q = async (sql, ...b) => { try { return (await env.DB.prepare(sql).bind(...b).all()).results || []; } catch { return []; } };
  const [manual, cotWA, ventas, dem14, dem3] = await Promise.all([
    q("SELECT id, num, ts, datos FROM cotiz_manual WHERE ts >= ? ORDER BY ts DESC LIMIT 20", d7),
    q("SELECT h.ts, h.dato, c.producto FROM w_hito h LEFT JOIN w_conv c ON c.conv=h.conv WHERE h.tipo='cotizacion' AND h.ts >= ? ORDER BY h.ts DESC LIMIT 60", d7),
    q("SELECT c.producto FROM w_hito h LEFT JOIN w_conv c ON c.conv=h.conv WHERE h.tipo='venta' AND h.ts >= ? AND COALESCE(h.oculto,0)=0", d7),
    q("SELECT producto, COUNT(*) n FROM w_conv WHERE grupo=0 AND producto<>'' AND ult_ts>=? GROUP BY lower(producto) ORDER BY n DESC LIMIT 15", ahora - 14 * 86400e3),
    q("SELECT producto, COUNT(*) n FROM w_conv WHERE grupo=0 AND producto<>'' AND ult_ts>=? GROUP BY lower(producto) ORDER BY n DESC LIMIT 8", ahora - 3 * 86400e3),
  ]);
  const cotizaciones = manual.map((c) => {
    let d = {}; try { d = JSON.parse(c.datos || "{}"); } catch {}
    const items = (d.items || []).filter((i) => i.nombre);
    let total = null; try { if (T && items.length) total = Math.round(calcular(items, d, T).total); } catch {}
    return { id: c.id, num: c.num, ts: c.ts, items: items.slice(0, 5).map((i) => ({ nombre: String(i.nombre).slice(0, 60), cantidad: i.cantidad })), total };
  }).filter((c) => c.items.length);
  const porProducto = {};
  for (const c of cotWA) { const k = c.producto || "sin producto"; porProducto[k] = (porProducto[k] || 0) + 1; }
  return {
    cotizaciones, cotizaciones_chat: cotWA.length,
    cotizados: Object.entries(porProducto).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([producto, n]) => ({ producto, n })),
    muestras_chat: cotWA.slice(0, 8).map((c) => sinDatosPersonales(c.dato).slice(0, 200)),
    ventas: ventas.length, vendidos: [...new Set(ventas.map((v) => v.producto).filter(Boolean))].slice(0, 8),
    demanda14: dem14, demanda3: dem3,
  };
}
const resumenWA = (w) => `COTIZACIONES ARMADAS EN EL PANEL (últimos 7 días, ${w.cotizaciones.length}): ${w.cotizaciones.map((c) => `[id ${c.id}] N° ${c.num}: ${c.items.map((i) => `${i.cantidad} × ${i.nombre}`).join(" + ")}${c.total ? ` = USD ${c.total} puesto en Argentina` : ""}`).join(" | ") || "ninguna"}
COTIZACIONES MANDADAS POR WHATSAPP (7 días): ${w.cotizaciones_chat}; productos: ${w.cotizados.map((x) => `${x.producto} (${x.n})`).join(", ") || "sin datos"}
EJEMPLOS DE COTIZACIONES MANDADAS: ${w.muestras_chat.map((t) => `"${t}"`).join(" | ") || "ninguno"}
VENTAS CERRADAS (7 días): ${w.ventas}${w.vendidos.length ? ` (${w.vendidos.join(", ")})` : ""}
LO MÁS CONSULTADO POR WHATSAPP, 14 DÍAS: ${w.demanda14.map((x) => `${x.producto} (${x.n})`).join(", ") || "sin datos"}
LO MÁS CONSULTADO, ÚLTIMOS 3 DÍAS: ${w.demanda3.map((x) => `${x.producto} (${x.n})`).join(", ") || "sin datos"}`;

// ---------- Ideas de historias ----------
export const TIPOS_HISTORIA = { cotizaciones: "Cotizaciones reales", producto: "Producto", encuesta: "Encuesta", pregunta: "Caja de preguntas", quiz: "Quiz", cupo: "Cupo abierto", detras: "Detrás de escena", resultado: "Pedido entregado", consejo: "Consejo" };
export async function generarHistorias(env, iaJSON, { T, quien = "auto", cantidad = 4 } = {}) {
  await prepararRedes(env);
  const w = await datosWhatsApp(env, T);
  const hace21 = Date.now() - 21 * 86400e3;
  const previas = (await env.DB.prepare("SELECT tipo, titulo, clave, refs, estado FROM ig_historias WHERE ts > ? ORDER BY ts DESC LIMIT 80").bind(hace21).all()).results || [];
  const usadas = new Set(previas.map((x) => x.clave));
  const cotUsadas = new Set(previas.flatMap((x) => { try { return JSON.parse(x.refs || "[]"); } catch { return []; } }));
  const cotLibres = w.cotizaciones.filter((c) => !cotUsadas.has(c.id));
  const [dms, coms] = await Promise.all([dmsPendientes(env, 30), comentariosIG(env, 7)]);
  const rechH = (await env.DB.prepare("SELECT tipo, titulo, texto, motivo FROM ig_historias WHERE estado='descartada' AND motivo<>'' ORDER BY ts DESC LIMIT 15").all().catch(() => ({ results: [] }))).results || [];
  const r = await iaJSON(env, `Sos quien maneja las HISTORIAS de Instagram de este negocio:
${NEGOCIO}
${bloqueReglas(await reglasDe(env, "ig_reglas_ideas"))}
${UTILERIA} Proponé ${cantidad} historias para subir HOY, sacadas de lo que pasa de verdad en el WhatsApp y en Instagram. Las historias NO son para viralizar: son para la gente que ya te sigue y todavía no compró. Generan CONFIANZA (somos reales, laburamos todos los días, a otros les sale bien) e INTERACCIÓN (que respondan, voten, pregunten) y los llevan al WhatsApp.
Armalas como una SECUENCIA del día, en este orden: 1) prueba real (cotización que salió, pedido que llegó, captura de un chat con datos tapados, backstage de laburo); 2) interacción (encuesta o quiz sobre un producto que se consultó de verdad); 3) objeción resuelta (una duda o miedo real de los que preguntan, respondido en una frase); 4) llamado directo (cupo abierto o "mandame la foto de lo que buscás al WhatsApp"). Título empieza con el número: "1. ...".

HISTORIAS QUE EL DUEÑO DESCARTÓ Y POR QUÉ (no repetir esos errores):
${rechH.map((x) => `- [${x.tipo}] "${x.titulo}" → ${x.motivo}`).join("\n") || "(ninguna)"}

DATOS REALES:
${resumenWA({ ...w, cotizaciones: cotLibres })}
PREGUNTAS POR DM DE INSTAGRAM: ${dms.slice(0, 15).map((x) => `"${sinDatosPersonales(x.ult_texto).slice(0, 100)}"`).join(" | ") || "sin datos"}
COMENTARIOS DE INSTAGRAM: ${coms.slice(0, 15).map((t) => `"${sinDatosPersonales(t).slice(0, 100)}"`).join(" | ") || "sin datos"}

HISTORIAS QUE YA SE PROPUSIERON (NO repetir el mismo producto con el mismo tipo, ni la misma encuesta, ni las mismas cotizaciones):
${previas.map((x) => `- [${x.tipo}] ${x.titulo} (${x.estado})`).join("\n") || "(ninguna)"}

Tipos posibles: ${Object.entries(TIPOS_HISTORIA).map(([k, v]) => `"${k}" (${v})`).join(", ")}.
Reglas:
- Variá los tipos. Si hay cotizaciones armadas, una historia "cotizaciones" que muestre varias juntas (captura del PDF o lista), con los ids en "cotizaciones". Si hay un producto que se consultó mucho, una "producto" o una "encuesta" sobre eso.
- Para encuesta o quiz: pregunta corta y 2 opciones (hasta 4 en quiz). Para caja de preguntas: la pregunta del sticker.
- "mostrar": qué grabar o capturar, concreto y que se haga en 2 minutos con el celular, solo con cosas de la UTILERÍA, la pantalla o capturas reales.
- "texto": lo que va escrito en la historia, corto (máximo 2 renglones), como habla un pibe de Rosario, sin emojis. Nada genérico tipo "mirá las cotizaciones del día" o "¿qué te interesa importar?": siempre producto, número o situación concreta.
- El CTA siempre al WhatsApp, nunca al DM (los DM de Instagram están restringidos).
- NUNCA nombres, teléfonos ni usuarios de clientes. En capturas de cotizaciones, tapar nombre y número del cliente.
- Precios: solo los de las cotizaciones de arriba (son "puesto en Argentina", del día). No inventes precios ni prometas ganancias.
- "por_que": el dato de arriba en el que te basás, con su número.
Respondé SOLO JSON: {"historias":[{"tipo":"...","titulo":"...","mostrar":"...","texto":"...","sticker":{"tipo":"encuesta|pregunta|quiz|link|ninguno","pregunta":"...","opciones":["..",".."]},"por_que":"...","producto":"... o vacío","cotizaciones":["id"]}]}`);
  const ids = new Set(cotLibres.map((c) => c.id));
  const nuevas = [], claves = new Set(usadas);
  for (const x of r?.historias || []) {
    if (!x?.titulo || !TIPOS_HISTORIA[x.tipo] || PROHIBIDO.test(JSON.stringify(x))) continue;
    const refs = (x.cotizaciones || []).map(String).filter((i) => ids.has(i));
    if (x.tipo === "cotizaciones" && !refs.length) continue;
    const st = x.sticker && ["encuesta", "pregunta", "quiz", "link"].includes(x.sticker.tipo) ? { tipo: x.sticker.tipo, pregunta: String(x.sticker.pregunta || "").slice(0, 120), opciones: (x.sticker.opciones || []).map((o) => String(o).slice(0, 40)).slice(0, 4) } : null;
    const clave = refs.length ? "cot:" + refs.sort().join(",") : ["encuesta", "quiz", "pregunta"].includes(x.tipo) ? x.tipo + ":" + normal(st?.pregunta || x.titulo).slice(0, 60) : x.tipo + ":" + normal(x.producto || x.titulo).slice(0, 60);
    if (claves.has(clave) || refs.some((i) => cotUsadas.has(i))) continue;
    claves.add(clave); refs.forEach((i) => cotUsadas.add(i));
    nuevas.push({ ...x, refs, st, clave });
  }
  if (!nuevas.length) return { ok: false, error: r ? "No salieron historias nuevas (todo lo de esta semana ya se propuso)." : "La IA no respondió. Probá de nuevo en un minuto." };
  const lote = id();
  await env.DB.batch(nuevas.map((x) => env.DB.prepare("INSERT INTO ig_historias (id, ts, lote, tipo, titulo, mostrar, texto, sticker, por_que, producto, refs, clave, estado, pedido_por) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'nueva',?)")
    .bind(id(), Date.now(), lote, x.tipo, String(x.titulo).slice(0, 140), String(x.mostrar || "").slice(0, 400), String(x.texto || "").slice(0, 300), x.st ? JSON.stringify(x.st) : null, String(x.por_que || "").slice(0, 300), String(x.producto || "").slice(0, 80), JSON.stringify(x.refs), x.clave, quien)));
  return { ok: true, lote, cantidad: nuevas.length, historias: nuevas.map((x) => ({ tipo: x.tipo, titulo: x.titulo })) };
}

// ---------- Reporte semanal ----------
export async function generarReporteRedes(env, iaJSON, { avisar = true, base = "" } = {}) {
  const d = await datosRedes(env);
  const k = kpis(d);
  const hace7 = Date.now() - 7 * 86400e3;
  const semana = d.reels.filter((p) => p.ts > hace7).sort((a, b) => b.alcance - a.alcance);
  const f30 = statsFormatos(d.posts.filter((p) => p.ts > Date.now() - 30 * 86400e3));
  const ia = await iaJSON(env, `Sos el analista de Instagram de ${NEGOCIO.split(":")[0]}. Con estos datos reales, escribí qué aprendimos esta semana y en qué enfocar la próxima. No inventes números: usá solo los de abajo. Español rioplatense, frases cortas, sin emojis.
CUENTA, últimos 7 días vs 7 anteriores: ${JSON.stringify({ alcance: k.alcance7, cambio_alcance_pct: k.alcance7_cambio, guardados: k.guardados7, cambio_guardados_pct: k.guardados7_cambio, compartidos: k.compartidos7, seguidores_nuevos: k.seguidores7, clics_link_perfil: k.clics_link7 })}
REELS DE ESTA SEMANA (${semana.length}, ${k.prueba7} de prueba):
${semana.map(resumenPost).join("\n") || "ninguno"}
FORMATOS, ÚLTIMOS 30 DÍAS: ${f30.map((f) => `${f.nombre}: ${f.reels} reels, mediana ${n0(f.alcance_mediano)}, tiempo visto ${f.tiempo_s ? Math.round(f.tiempo_s) + " s" : "-"}`).join(" | ") || "sin datos"}
DMS SIN RESPONDER: ${k.dms_pendientes}
LO QUE YA SABÍAMOS: ${APRENDIZAJES_BASE}
Respondé SOLO JSON: {"aprendimos":["3 frases, cada una con un número"],"foco":"una frase: qué grabar la semana que viene"}`);
  const datos = { kpis: k, mejores: semana.slice(0, 3).map((p) => ({ link: p.link, formato: p.formato, alcance: p.alcance, tiempo_s: p.tiempo_ms ? Math.round(p.tiempo_ms / 1000) : null, prueba: p.en_feed === 0 })), formatos30: f30.slice(0, 6), aprendimos: ia?.aprendimos || [], foco: ia?.foco || "" };
  const cambio = (v) => (v == null ? "" : ` (${v >= 0 ? "+" : ""}${v}% vs semana anterior)`);
  const lineas = [
    `📊 Instagram · semana al ${fecha(Date.now()).slice(0, 5)}`,
    `Alcance 7 días: ${n0(k.alcance7)}${cambio(k.alcance7_cambio)}`,
    `Seguidores nuevos: ${n0(k.seguidores7)} · Guardados: ${n0(k.guardados7)}${cambio(k.guardados7_cambio)}`,
    `Reels publicados: ${k.reels7} (${k.prueba7} de prueba) · DMs sin responder: ${k.dms_pendientes}`,
    semana[0] ? `Mejor reel: ${FORMATOS[semana[0].formato] || "sin clasificar"}, ${n0(semana[0].alcance)} cuentas ${semana[0].link}` : "",
    datos.aprendimos.length ? "\nQué aprendimos:\n" + datos.aprendimos.map((x) => "• " + x).join("\n") : "",
    datos.foco ? "\nFoco de la semana: " + datos.foco : "",
  ].filter(Boolean);
  const texto = lineas.join("\n");
  const rid = id();
  await env.DB.prepare("INSERT INTO ig_reportes (id, ts, datos, texto) VALUES (?,?,?,?)").bind(rid, Date.now(), JSON.stringify(datos), texto).run();
  if (avisar) await telegram(env, texto + (base ? `\n\nIdeas y DMs en el panel: ${base}/panel/redes` : "")).catch(() => false);
  return { ok: true, id: rid, texto, datos };
}

// Lunes 9:05 (hora Argentina): reporte + ideas nuevas. Lo llama el cron de cada minuto del worker principal.
export async function cronRedes(env, iaJSON, scheduledTime = Date.now(), base = "", T = null) {
  const t = new Date(scheduledTime - AR), dia = t.toISOString().slice(0, 10), hm = t.getUTCHours() * 60 + t.getUTCMinutes();
  if (hm === 9 * 60 + 10) {   // todos los días 9:10: historias del día
    await prepararRedes(env);
    if ((await kvGet(env, "redes_historias")) === dia) return false;
    await kvPut(env, "redes_historias", dia);
    const h = await generarHistorias(env, iaJSON, { T }).catch((e) => ({ ok: false, error: String(e) }));
    if (h.ok) await telegram(env, `Historias para hoy:\n${h.historias.map((x) => "• " + x.titulo).join("\n")}\n\n${base}/panel/redes#ideas`).catch(() => {});
    return true;
  }
  if (t.getUTCDay() !== 1 || hm !== 9 * 60 + 5) return false;   // lunes 9:05: ideas de reels + reporte
  await prepararRedes(env);
  if ((await kvGet(env, "redes_semanal")) === dia) return false;
  await kvPut(env, "redes_semanal", dia);
  await generarIdeas(env, iaJSON, "auto", 7, T).catch((e) => console.log("redes ideas", e?.stack || e));
  await generarReporteRedes(env, iaJSON, { base }).catch((e) => console.log("redes reporte", e?.stack || e));
  return true;
}

// ---------- Charla con el agente de Instagram ----------
// Datos de Instagram para el Agente de Redes unificado (pestaña Agentes del panel)
export async function contextoRedes(env, T = null) {
  try {
    const d = await datosRedes(env), w = await datosWhatsApp(env, T);
    const hist = (await env.DB.prepare("SELECT tipo, titulo, estado FROM ig_historias ORDER BY ts DESC LIMIT 15").all()).results || [];
    const ideas = (await env.DB.prepare("SELECT titulo, formato, gancho, estado, motivo FROM ig_ideas ORDER BY ts DESC LIMIT 25").all()).results || [];
    const rep = await env.DB.prepare("SELECT texto, ts FROM ig_reportes ORDER BY ts DESC LIMIT 1").first();
    return `DATOS DE INSTAGRAM (reales, ${fecha(Date.now())}):
CUENTA: ${JSON.stringify(kpis(d))}
LO QUE YA SABEMOS: ${APRENDIZAJES_BASE}
FORMATOS (60 días): ${d.formatos.map((f) => `${f.nombre}: ${f.reels} reels, mediana ${n0(f.alcance_mediano)}, mejor ${n0(f.mejor)}`).join(" | ")}
MEJORES REELS: ${d.top.map(resumenPost).join("\n")}
PEORES REELS: ${d.peores.map(resumenPost).join("\n")}
ÚLTIMOS REELS: ${d.reels.slice(0, 8).map(resumenPost).join("\n")}
DMS SIN RESPONDER: ${d.dms.length}
${resumenWA(w)}
HISTORIAS PROPUESTAS: ${hist.map((x) => `[${x.tipo}] ${x.titulo} (${x.estado})`).join(" | ") || "ninguna"}
IDEAS DE REELS: ${ideas.map((x) => `${x.titulo} [${x.estado}]${x.motivo ? " descartada porque: " + x.motivo : ""}`).join(" | ") || "ninguna"}
ÚLTIMO REPORTE: ${String(rep?.texto || "todavía no hay").slice(0, 1500)}`;
  } catch (e) { return "DATOS DE INSTAGRAM: no se pudieron leer ahora."; }
}
export async function preguntarRedes(env, iaJSON, pregunta, historial = [], T = null) {
  const q = String(pregunta || "").slice(0, 600);
  const d = await datosRedes(env);
  const w = await datosWhatsApp(env, T);
  const hist = (await env.DB.prepare("SELECT tipo, titulo, estado FROM ig_historias ORDER BY ts DESC LIMIT 15").all()).results || [];
  const ideas = (await env.DB.prepare("SELECT titulo, formato, gancho, estado FROM ig_ideas WHERE estado IN ('nueva','grabada') ORDER BY ts DESC LIMIT 20").all()).results || [];
  const rep = await env.DB.prepare("SELECT texto, ts FROM ig_reportes ORDER BY ts DESC LIMIT 1").first();
  const conv = (historial || []).slice(-6).map((h) => `${h.r === "u" ? "YO" : "AGENTE"}: ${String(h.t).slice(0, 600)}`).join("\n");
  const r = await iaJSON(env, `Sos el agente de Instagram de este negocio y le respondés al dueño en el panel interno. Ahora es ${fecha(Date.now())} (hora Argentina).
${NEGOCIO}
Reglas: usá SOLO los datos de abajo, no inventes números; si no alcanzan, decilo y decí cómo averiguarlo. Primero la respuesta directa, después una lista corta si hace falta. Español rioplatense, sin emojis. Si te pide ideas o guiones, dalos completos (gancho, guion de 3 a 5 frases, por qué). Para DMs, nombrá el @usuario y lo que escribió.
${conv ? "CHARLA PREVIA:\n" + conv + "\n" : ""}
DATOS:
CUENTA: ${JSON.stringify(kpis(d))}
LO QUE YA SABEMOS: ${APRENDIZAJES_BASE}
FORMATOS (60 días): ${d.formatos.map((f) => `${f.nombre}: ${f.reels} reels, mediana ${n0(f.alcance_mediano)}, mejor ${n0(f.mejor)}, tiempo ${f.tiempo_s ? Math.round(f.tiempo_s) + " s" : "-"}`).join(" | ")}
MEJORES REELS: ${d.top.map(resumenPost).join("\n")}
PEORES REELS: ${d.peores.map(resumenPost).join("\n")}
ÚLTIMOS REELS: ${d.reels.slice(0, 10).map(resumenPost).join("\n")}
DMS SIN RESPONDER (${d.dms.length}): ${d.dms.slice(0, 40).map((x) => `@${x.usuario || "?"} hace ${Math.round((Date.now() - x.ult_ts) / 3600e3)} h: "${String(x.ult_texto || "").slice(0, 140)}"`).join("\n") || (d.dms_error ? "no se pueden leer: " + d.dms_error : "ninguno")}
${resumenWA(w)}
HISTORIAS PROPUESTAS: ${hist.map((x) => `[${x.tipo}] ${x.titulo} (${x.estado})`).join(" | ") || "ninguna"}
IDEAS GUARDADAS: ${ideas.map((x) => `${x.titulo} [${x.estado}]: "${x.gancho}"`).join(" | ") || "ninguna"}
ÚLTIMO REPORTE: ${rep?.texto || "todavía no hay"}

PREGUNTA: ${q}
Respondé JSON: {"respuesta":"texto"}`);
  return { respuesta: r?.respuesta || "No pude responder ahora (la IA no contestó). Probá de nuevo en un minuto." };
}

// Llama al worker de Instagram por el binding IG (para actualizar al toque desde el panel)
async function llamarIG(env, ruta) {
  if (!env.IG?.fetch) return { ok: false, error: "El panel todavía no está conectado al worker de Instagram (falta el binding IG)." };
  const r = await env.IG.fetch(new Request(`https://instagram${ruta}?clave=${encodeURIComponent(env.VERIFY_TOKEN || "")}`)).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: String(e) }) }));
  const j = await r.json().catch(() => ({ error: "respuesta rara del worker de Instagram (" + r.status + ")" }));
  return r.ok ? { ok: true, ...j } : { ok: false, error: j.error || "error " + r.status };
}

// ---------- API del panel (/panel/api/redes/...) ----------
export async function apiRedes(env, req, url, quien, iaJSON, base = "", T = null) {
  await prepararRedes(env);
  const r = url.pathname.replace("/panel/api/redes/", "");
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  if (r === "resumen") {
    const d = await datosRedes(env);
    const rep = await env.DB.prepare("SELECT id, ts, texto, datos FROM ig_reportes ORDER BY ts DESC LIMIT 1").first();
    const nuevas = (await env.DB.prepare("SELECT COUNT(*) n FROM ig_ideas WHERE estado='nueva'").first())?.n || 0;
    const histNuevas = (await env.DB.prepare("SELECT COUNT(*) n FROM ig_historias WHERE estado='nueva' AND ts > ?").bind(Date.now() - 3 * 86400e3).first())?.n || 0;
    return json({ kpis: kpis(d), perfil: d.cuenta?.perfil || null, formatos: d.formatos, reporte: rep ? { ...rep, datos: JSON.parse(rep.datos || "{}") } : null, ideas_nuevas: nuevas, historias_nuevas: histNuevas, sync_ts: d.sync_ts, dms_ts: d.dms_ts, dms_error: d.dms_error, hay_datos: d.posts.length > 0 });
  }
  if (r === "ideas") {
    const est = ["nueva", "grabada", "descartada"].includes(url.searchParams.get("estado")) ? url.searchParams.get("estado") : "nueva";
    const l = (await env.DB.prepare("SELECT * FROM ig_ideas WHERE estado=? ORDER BY ts DESC LIMIT 60").bind(est).all()).results || [];
    return json(await vincularReels(env, l.map((x) => ({ ...x, guion: jparse(x.guion), ganchos: jparse(x.ganchos) }))));
  }
  if (r === "idea-propia" && req.method === "POST") return json(await ideaPropia(env, iaJSON, body.texto, !!body.grabada, quien || "panel"));
  if (r === "idea-variantes" && req.method === "POST") return json(await ideaVariantes(env, iaJSON, body.id, quien || "panel"));
  if (r === "idea-vincular" && req.method === "POST") {
    const x = await env.DB.prepare("SELECT reels FROM ig_ideas WHERE id=?").bind(String(body.id || "")).first();
    if (!x) return json({ error: "No encontré la idea" }, 404);
    const l = jparse(x.reels).filter((m) => m.post !== body.post && m.gancho !== +body.gancho);
    if (body.post) l.push({ post: String(body.post), gancho: Math.max(0, parseInt(body.gancho) || 0) });
    await env.DB.prepare("UPDATE ig_ideas SET reels=? WHERE id=?").bind(JSON.stringify(l.slice(-10)), String(body.id)).run();
    return json({ ok: true });
  }
  if (r === "refs") return json(((await env.DB.prepare("SELECT * FROM ig_refs ORDER BY ts DESC LIMIT 100").all()).results || []));
  if (r === "ref-agregar" && req.method === "POST") {
    const q = String(body.que_pasa || "").trim();
    if (q.length < 10) return json({ ok: false, error: "Contá qué pasa en el video" });
    await env.DB.prepare("INSERT INTO ig_refs (id, ts, link, nicho, que_pasa, por_que, usos, quien) VALUES (?,?,?,?,?,?,0,?)").bind(id(), Date.now(), String(body.link || "").trim().slice(0, 300), String(body.nicho || "").trim().slice(0, 60), q.slice(0, 800), String(body.por_que || "").trim().slice(0, 400), quien || "panel").run();
    return json({ ok: true });
  }
  if (r === "refs-lote" && req.method === "POST") {
    const lineas = String(body.texto || "").split(/\n+/).map((t) => t.trim()).filter(Boolean).slice(0, 60);
    const ya = new Set(((await env.DB.prepare("SELECT link FROM ig_refs").all()).results || []).map((x) => x.link));
    let n = 0, rep = 0;
    for (const l of lineas) {
      const link = (l.match(/https?:\/\/\S+/) || [""])[0].replace(/[),.]+$/, ""), nota = l.replace(link, "").replace(/^[\s\-–:|]+/, "").trim();
      if (!link && nota.length < 10) continue;
      if (link && ya.has(link)) { rep++; continue; }
      let posteo = "";
      if (/tiktok\.com/i.test(link)) { try { const o = await fetch("https://www.tiktok.com/oembed?url=" + encodeURIComponent(link), { signal: AbortSignal.timeout(4000) }).then((x) => x.json()); posteo = [o.author_name ? "@" + o.author_name : "", o.title || ""].filter(Boolean).join(": "); } catch {} }
      const que = nota || (posteo ? "Texto del posteo: " + posteo : "");
      await env.DB.prepare("INSERT INTO ig_refs (id, ts, link, nicho, que_pasa, por_que, usos, quien) VALUES (?,?,?,?,?,?,0,?)").bind(id(), Date.now(), link.slice(0, 300), /tiktok/i.test(link) ? "tiktok" : /instagram/i.test(link) ? "instagram" : "", que.slice(0, 800), "", quien || "panel").run();
      if (link) ya.add(link); n++;
    }
    return json({ ok: true, cargadas: n, repetidas: rep });
  }
  if (r === "ref-borrar" && req.method === "POST") { await env.DB.prepare("DELETE FROM ig_refs WHERE id=?").bind(String(body.id || "")).run(); return json({ ok: true }); }
  if (r === "generar-ideas" && req.method === "POST") return json(await generarIdeas(env, iaJSON, quien || "panel", 8, T));
  if (r === "historias") {
    const est = ["nueva", "subida", "descartada"].includes(url.searchParams.get("estado")) ? url.searchParams.get("estado") : "nueva";
    const l = (await env.DB.prepare("SELECT * FROM ig_historias WHERE estado=? AND (estado<>'nueva' OR ts > ?) ORDER BY ts DESC LIMIT 40").bind(est, Date.now() - 3 * 86400e3).all()).results || [];
    const nums = {};
    for (const c of (await env.DB.prepare("SELECT id, num FROM cotiz_manual WHERE ts > ?").bind(Date.now() - 30 * 86400e3).all().catch(() => ({ results: [] }))).results || []) nums[c.id] = c.num;
    return json(l.map((x) => ({ ...x, sticker: x.sticker ? JSON.parse(x.sticker) : null, refs: JSON.parse(x.refs || "[]").map((i) => ({ id: i, num: nums[i] || null })) })));
  }
  if (r === "generar-historias" && req.method === "POST") return json(await generarHistorias(env, iaJSON, { T, quien: quien || "panel" }));
  if (r === "historia-estado" && req.method === "POST") {
    if (!["nueva", "subida", "descartada"].includes(body.estado)) return json({ error: "estado inválido" }, 400);
    await env.DB.prepare("UPDATE ig_historias SET estado=?, hecho_ts=?, motivo=? WHERE id=?").bind(body.estado, body.estado === "subida" ? Date.now() : null, body.estado === "descartada" ? String(body.motivo || "").slice(0, 300) : null, String(body.id || "")).run();
    return json({ ok: true });
  }
  if (r === "idea-estado" && req.method === "POST") {
    if (!["nueva", "grabada", "descartada"].includes(body.estado)) return json({ error: "estado inválido" }, 400);
        await env.DB.prepare("UPDATE ig_ideas SET estado=?, motivo=?, hecho_ts=?, n_videos=? WHERE id=?").bind(body.estado, body.estado === "descartada" ? String(body.motivo || "").slice(0, 300) : null, body.estado === "grabada" ? Date.now() : null, body.estado === "grabada" ? Math.max(1, Math.min(10, parseInt(body.n) || 1)) : null, String(body.id || "")).run();
    return json({ ok: true });
  }
    if (r === "calendario") {
    const mp = url.searchParams.get("mes") || "", m = /^\d{4}-\d{2}$/.test(mp) ? mp : new Date(Date.now() - AR).toISOString().slice(0, 7);
    const [y, mm] = m.split("-").map(Number), ini = Date.UTC(y, mm - 1, 1) + AR, fin = Date.UTC(y, mm, 1) + AR;
    const q = async (sql) => { try { return (await env.DB.prepare(sql).bind(ini, fin).all()).results || []; } catch { return []; } };
    const [v, h, c] = await Promise.all([
            (async () => { try { return (await env.DB.prepare("SELECT hecho_ts, titulo, gancho, ganchos, n_videos FROM ig_ideas WHERE estado='grabada' AND hecho_ts>=? AND hecho_ts<?").bind(ini - 10 * 86400e3, fin).all()).results || []; } catch { return []; } })().then((l) => l.flatMap((x) => { let gs = []; try { gs = JSON.parse(x.ganchos || "[]"); } catch {} const n = x.n_videos || 1; return Array.from({ length: n }, (_, i) => ({ ts: x.hecho_ts + i * 86400e3, titulo: (x.titulo || "") + (n > 1 ? " · video " + (i + 1) + " de " + n : ""), detalle: (gs[i] && gs[i].texto) || x.gancho || "" })).filter((e) => e.ts >= ini && e.ts < fin); })),
      q("SELECT hecho_ts ts, titulo, texto detalle FROM ig_historias WHERE estado='subida' AND hecho_ts>=? AND hecho_ts<?"),
      q("SELECT publicado_ts ts, titulo, caption detalle FROM ig_carruseles WHERE estado='publicado' AND borrado=0 AND publicado_ts>=? AND publicado_ts<?"),
    ]);
    const dias = {};
    for (const [tipo, l] of [["video", v], ["historia", h], ["carrusel", c]]) for (const x of l) (dias[new Date(x.ts - AR).toISOString().slice(0, 10)] ||= []).push({ tipo, ts: x.ts, titulo: x.titulo || "", detalle: String(x.detalle || "").slice(0, 300) });
    return json({ mes: m, dias });
  }
  if (r === "dms") { const d = await dmsPendientes(env); return json({ dms: d, error: (await kvGet(env, "ig_dms_error")) || "", ts: +(await kvGet(env, "ig_dms_sync")) || null }); }
  if (r === "actualizar" && req.method === "POST") return json(await llamarIG(env, body.todo ? "/sync" : "/sync-dms"));
  if (r === "reels") {
    const dias = Math.min(365, Math.max(7, +url.searchParams.get("dias") || 60));
    return json((await posts(env, dias)).map((p) => ({ ...p, texto: String(p.texto || "").slice(0, 120) })));
  }
  if (r === "tiktok") return json(await resumenTikTok(env));
  if (r === "tiktok-actualizar" && req.method === "POST") {
    // No se puede forzar más de una vez cada 6 h (cada lectura gasta del tope de Apify)
    let u = null; try { u = JSON.parse((await kvGet(env, "tt_ultimo")) || "null"); } catch {}
    const espera = u?.ts && u.estado !== "ERROR" ? Math.ceil((u.ts + 6 * 3600e3 - Date.now()) / 60000) : 0;
    if (espera > 0) return json({ ok: false, error: `Ya se leyó hace poco. Probá de nuevo en ${espera >= 60 ? Math.round(espera / 60) + " h" : espera + " min"}.` });
    await kvPut(env, "tt_forzar", Date.now());
    return json({ ok: true, texto: "Pedido. En 2 a 5 minutos se empieza a leer y en unos 10 minutos están los números." });
  }
  if (r === "cruce") return json(await cruceRedes(env, Math.min(365, Math.max(7, +url.searchParams.get("dias") || 60))));
  if (r === "post-formato" && req.method === "POST") {
    if (!FORMATOS[body.formato]) return json({ error: "formato inválido" }, 400);
    await env.DB.prepare("UPDATE ig_posts SET formato=? WHERE id=?").bind(body.formato, String(body.id || "")).run();
    return json({ ok: true });
  }
  if (r === "reporte" && req.method === "POST") return json(await generarReporteRedes(env, iaJSON, { avisar: !!body.telegram, base }));
  if (r === "reportes") return json(((await env.DB.prepare("SELECT id, ts, texto FROM ig_reportes ORDER BY ts DESC LIMIT 12").all()).results || []));
  if (r === "preguntar" && req.method === "POST") return json(await preguntarRedes(env, iaJSON, body.pregunta, body.historial, T));
  return json({ error: "ruta desconocida" }, 404);
}

export const PANEL_REDES = String.raw`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Redes · Te Importamos</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Patrick+Hand&family=Anton&family=Archivo+Black&display=swap" rel="stylesheet">
<style>
:root{--nar:#EA5B0C;--fondo:#f5f7fb;--borde:#e3e8f0;--txt:#0f172a;--gris:#64748b;--rojo:#dc2626;--verde:#16a34a;--ambar:#d97706}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--fondo);color:var(--txt)}
header{display:flex;align-items:center;gap:12px;padding:10px 16px;padding-top:max(10px,env(safe-area-inset-top));background:#0B0B0B;position:sticky;top:0;z-index:5}
header b{color:#fff;font-size:17px;white-space:nowrap}header b span{color:var(--nar)}
.volver{display:inline-flex;align-items:center;gap:4px;color:#D1D5DB;text-decoration:none;font-weight:600;font-size:14px;padding:6px 8px 6px 2px;border-radius:8px}.volver:hover{color:#fff}
.sync{margin-left:auto;color:#9CA3AF;font-size:12px;text-align:right}
.ic{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;vertical-align:-4px}
.btn .ic{margin-right:6px}.btn[aria-label] .ic{margin-right:0}
.modos{display:flex;gap:6px;margin-bottom:14px}
.modos button{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;border:1px solid var(--borde);background:#fff;padding:10px 12px;border-radius:10px;font-weight:700;font-size:14px;color:var(--gris);cursor:pointer;min-width:0;font-family:inherit}
.modos button:hover{color:var(--txt)}.modos button.on{background:var(--nar);color:#fff;border-color:var(--nar)}
.modos .ico{position:relative;display:inline-flex}.modos .ic{width:20px;height:20px;vertical-align:0}.modos .ct{display:none}.modos .lg{white-space:nowrap}
.modos .bd{position:absolute;top:-8px;left:-13px;min-width:18px;height:18px;padding:0 5px;border-radius:99px;background:var(--rojo);color:#fff;font-size:11px;line-height:18px;text-align:center;font-weight:800;box-shadow:0 0 0 2px #fff}
.modos button.on .bd{box-shadow:0 0 0 2px var(--nar)}
.modos-sub{display:flex;gap:6px;margin:-5px 0 14px;overflow-x:auto;scrollbar-width:none}.modos-sub button{flex:none;border:1px solid var(--borde);background:#fff;border-radius:999px;padding:7px 12px;color:var(--gris);font:600 13px system-ui;cursor:pointer}.modos-sub button.on{background:#ffedd5;border-color:#fdba74;color:#9a3412}
.barraher{display:flex;gap:8px;align-items:center}.barraher select{flex:none;max-width:none;padding:9px 10px;font-size:14px;border-radius:8px}.ayuda{margin:8px 0 12px}
.chips{display:flex;gap:8px;margin-top:8px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}.chips .btn{white-space:nowrap;border-radius:99px;flex:none}
.espacio{display:flex;align-items:center;gap:10px;margin-bottom:12px}.espacio .estado{white-space:nowrap}.espacio .barra{flex:1}
.drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;border:2px dashed #f4b593;background:#fff7f2;border-radius:14px;padding:22px 16px;cursor:pointer;transition:background .15s,border-color .15s}
.drop:hover,.drop.sobre{background:#ffedd5;border-color:var(--nar)}.drop{position:relative}.drop input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:0}
.drop-ic{width:52px;height:52px;border-radius:50%;background:var(--nar);color:#fff;display:flex;align-items:center;justify-content:center;margin-bottom:6px}.drop-ic .ic{width:26px;height:26px;vertical-align:0}
.drop b{font-size:16px}
.cl{display:grid;grid-template-columns:40px 1fr auto;gap:10px;align-items:center;border:1px solid var(--borde);border-radius:12px;padding:10px;margin-top:10px;background:#fff}
.cl-ic{width:40px;height:40px;border-radius:10px;background:#f1f5f9;color:var(--gris);display:flex;align-items:center;justify-content:center}.cl-ic .ic{vertical-align:0}
.cl-n{min-width:0}.cl-n b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cl-n .estado{font-size:12px}
.quitar{width:34px;height:34px;border:0;background:none;color:var(--gris);border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center}.quitar:hover{background:#f1f5f9;color:var(--rojo)}.quitar .ic{vertical-align:0}
.seg{grid-column:1/-1;display:flex;background:#f1f5f9;border-radius:10px;padding:3px;gap:3px}
.seg button{flex:1;border:0;background:none;padding:8px 4px;border-radius:8px;font-weight:700;font-size:13px;color:var(--gris);cursor:pointer;font-family:inherit}.seg button.on{background:#fff;color:var(--nar);box-shadow:0 1px 3px rgba(15,23,42,.12)}
.seg button:disabled{cursor:default}
.cprog{grid-column:1/-1;height:4px;background:#f1f5f9;border-radius:99px;overflow:hidden;display:none}.cprog i{display:block;height:100%;width:0;background:var(--nar);transition:width .3s}.cprog.ok i{background:var(--verde)}
.resumensel{display:flex;justify-content:space-between;margin-top:10px;font-size:13px;color:var(--gris)}
.btn.grande{width:100%;padding:13px;font-size:16px;border-radius:12px;margin-top:12px;display:flex;align-items:center;justify-content:center}
.btn.grande .ic{width:20px;height:20px;vertical-align:0}
.prog{margin-top:8px;text-align:center}
details.reglas summary{cursor:pointer;font-weight:700}details.reglas[open] summary{margin-bottom:6px}

main{padding:16px;max-width:1100px;margin:0 auto}
.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:8px}.cal .cab{font-size:11px;color:var(--gris);text-align:center;font-weight:700}.cal .d{border:1px solid var(--borde);border-radius:8px;min-height:62px;padding:4px 5px;font-size:11px;background:#fff;cursor:pointer;overflow:hidden}.cal .d.vac{border:0;background:none;cursor:default}.cal .d.hoy{border-color:var(--nar);border-width:2px}.cal .d b{display:block;font-size:12px;margin-bottom:2px}.cal .d span{display:block;line-height:1.35;white-space:nowrap}.cal .d.cero{color:#B9BEC6;cursor:default} .calpop{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:50;padding:16px}.calpop>div{background:#fff;border-radius:14px;max-width:520px;width:100%;max-height:80vh;overflow:auto;padding:16px}.calpop .it{border-top:1px solid var(--borde);padding:8px 0;font-size:14px;line-height:1.4}.calpop .it small{color:var(--gris);display:block}
h2{font-size:16px;margin:0 0 10px}.estado{font-size:13px;color:var(--gris);font-weight:400}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:12px}.kpi{background:#fff;border:1px solid var(--borde);border-radius:12px;padding:12px}
.kpi small{display:block;color:var(--gris);font-size:12px;font-weight:600}.kpi b{display:block;font-size:24px;margin-top:4px}.kpi i{font-style:normal;font-size:12px;font-weight:700}.sube{color:var(--verde)}.baja{color:var(--rojo)}
.btn{border:1px solid var(--borde);background:#fff;padding:8px 12px;border-radius:8px;cursor:pointer;font-weight:600;font-size:14px;color:var(--txt);text-decoration:none;display:inline-block}
.btn.p{background:var(--nar);color:#fff;border-color:var(--nar)}.btn:disabled{opacity:.5;cursor:wait}.btn.ch{padding:5px 10px;font-size:13px}
.fila{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
table{width:100%;border-collapse:collapse;font-size:14px}th{text-align:left;color:var(--gris);font-size:12px;font-weight:700;padding:6px 8px;border-bottom:1px solid var(--borde);white-space:nowrap}
td{padding:8px;border-bottom:1px solid #f0f2f6;vertical-align:top}th.n,td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.tabla{overflow-x:auto}
.pill{display:inline-block;padding:2px 8px;border-radius:99px;font-size:12px;font-weight:700;background:#eef2f7;color:var(--gris);white-space:nowrap}.pill.n{background:#ffedd5;color:#c2410c}.pill.pr{background:#ede9fe;color:#6d28d9}
.reporte{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.5;background:#fafbfd;border:1px solid var(--borde);border-radius:10px;padding:12px}
.idea{border:1px solid var(--borde);border-radius:12px;padding:14px;margin-bottom:10px;background:#fff}
.idea h3{margin:0 0 6px;font-size:16px}.gancho{background:#0B0B0B;color:#fff;border-radius:10px;padding:12px 14px;font-size:18px;font-weight:800;margin:8px 0;line-height:1.3}
.gancho small{display:block;color:var(--nar);font-size:11px;font-weight:700;letter-spacing:.04em;margin-bottom:4px}
details.idea>summary{list-style:none;display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;font-size:16px;flex-wrap:wrap}details.idea>summary::-webkit-details-marker{display:none}details.idea>summary .st{flex:1;min-width:160px}details.idea[open]>summary{margin-bottom:8px}details.idea .sel{width:22px;height:22px;flex:none;margin:0}details.idea>summary:after{content:"+";font-size:20px;color:var(--nar)}details.idea[open]>summary:after{content:"−"}
.campo{width:100%;box-sizing:border-box;border:1px solid var(--borde);border-radius:8px;padding:8px;font:inherit;font-size:14px;margin:4px 0}.metg{font-size:12px;font-weight:600;color:#fff;opacity:.9;margin-top:6px}.metg b{color:var(--nar)}
.idea ol{margin:6px 0 8px;padding-left:22px;line-height:1.5;font-size:15px}.idea .pq{font-size:13px;color:var(--gris);margin-top:4px;line-height:1.4}
.dm{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid #f0f2f6}.dm:last-child{border-bottom:0}
.dm b{font-size:15px}.dm .t{font-size:14px;color:#334155;margin-top:2px;overflow-wrap:anywhere}.dm .h{font-size:12px;color:var(--gris)}
.nota{background:#fffbeb;border:1px solid #fde68a;color:#92400e;border-radius:8px;padding:10px 12px;font-size:14px;margin-bottom:12px;line-height:1.45}
.vacio{color:var(--gris);font-size:14px;padding:10px 0}
.hilo{height:52vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:4px}.burb{max-width:85%;padding:10px 12px;border-radius:12px;font-size:15px;line-height:1.45;white-space:pre-wrap}
.burb.u{align-self:flex-end;background:var(--nar);color:#fff}.burb.a{align-self:flex-start;background:#f1f5f9}
.preg{display:flex;gap:8px;margin-top:10px}.preg input{flex:1;padding:10px;border:1px solid var(--borde);border-radius:8px;font-size:15px;font-family:inherit}
select{padding:5px 6px;border:1px solid var(--borde);border-radius:6px;font-size:13px;background:#fff;color:var(--txt);max-width:170px}
.vgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}.vcard{border:1px solid var(--borde);border-radius:12px;padding:10px;background:#fff;display:flex;flex-direction:column;gap:8px}
.vcard video{width:100%;aspect-ratio:9/16;background:#000;border-radius:8px;object-fit:contain}.vcard textarea{width:100%;min-height:90px;border:1px solid var(--borde);border-radius:8px;padding:8px;font:inherit;font-size:13px}
.barra{height:8px;background:#eef2f7;border-radius:99px;overflow:hidden}.barra i{display:block;height:100%;background:var(--nar)}.barra.ok i{background:var(--verde)}
.clip{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #f0f2f6;font-size:14px}.clip .nom{overflow-wrap:anywhere}
.reglas{font-size:13px;color:#334155;line-height:1.55;background:#fafbfd;border:1px solid var(--borde);border-radius:10px;padding:10px 12px;margin-top:12px}
.prog{font-size:13px;color:var(--gris)}
.tabs2{margin-bottom:12px}.tabs2 button{font-size:14px;padding:10px 6px}.bd2{display:inline-block;min-width:18px;margin-left:6px;padding:0 5px;border-radius:99px;background:var(--rojo);color:#fff;font-size:11px;line-height:18px}.bd2:empty{display:none}
.sticker{border:1px dashed #c4b5fd;background:#f5f3ff;border-radius:10px;padding:10px 12px;margin:8px 0}.sticker small{display:block;color:#6d28d9;font-size:11px;font-weight:700;letter-spacing:.04em;margin-bottom:4px}
.sticker .ops{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.sticker .ops span{background:#fff;border:1px solid #ddd6fe;border-radius:99px;padding:4px 10px;font-size:13px;font-weight:600}
.refs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}
.idea .tit{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}.idea .tit h3{flex:1}
.aviso{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:#0f172a;color:#fff;padding:10px 16px;border-radius:10px;font-size:14px;display:none;z-index:20;max-width:90vw}
.acciones .btn{display:inline-flex;align-items:center}
@media(max-width:760px){
  body{padding-bottom:calc(70px + env(safe-area-inset-bottom))}
  main{padding:12px 12px 16px}
  header{padding:10px 12px;gap:8px}header b{font-size:16px}.volver span{display:none}.sync{font-size:11px;max-width:40%}
  .modos{position:fixed;left:0;right:0;bottom:0;z-index:10;margin:0;gap:0;background:#0B0B0B;padding:6px 4px calc(6px + env(safe-area-inset-bottom));box-shadow:0 -2px 12px rgba(0,0,0,.25)}
  .modos button{flex-direction:column;gap:3px;border:0;background:none;color:#9CA3AF;padding:6px 2px;border-radius:10px;font-size:11px;font-weight:600}
  .modos-sub{position:sticky;top:48px;z-index:4;background:var(--fondo);padding:7px 0;margin:0 0 10px}
  .modos button.on{background:none;color:var(--nar)}.modos button.on .ico{background:rgba(234,91,12,.16)}
  .modos .ico{padding:3px 12px;border-radius:99px}.modos .ic{width:22px;height:22px}
  .modos .lg{display:none}.modos .ct{display:block}
  .modos .bd{top:-4px;left:auto;right:2px;box-shadow:0 0 0 2px #0B0B0B}.modos button.on .bd{box-shadow:0 0 0 2px #0B0B0B}
  .sololg{display:none}
  .kpis{grid-template-columns:1fr 1fr;gap:8px}.kpi{padding:10px}.kpi b{font-size:21px}
  .card{padding:12px;border-radius:14px}
  .card>.fila:first-child{flex-direction:column;align-items:stretch}.card>.fila:first-child h2{margin-bottom:8px}
  .acciones{display:grid;grid-template-columns:1fr 1fr}.acciones .btn{justify-content:center;padding:10px 8px;font-size:13px}
  .barraher .btn{flex:1;display:inline-flex;align-items:center;justify-content:center;padding:10px}
  .idea{padding:12px}.idea .fila .btn{flex:1;text-align:center}.gancho{font-size:17px}
  .dm{grid-template-columns:1fr}.dm .btn{text-align:center;padding:9px}
  .vgrid{grid-template-columns:1fr}.vcard video{max-height:70vh}.vcard .fila .btn{flex:1;text-align:center}
  .hilo{height:calc(100vh - 330px);min-height:280px}.burb{max-width:90%}.preg input{font-size:16px}
  .tabla.cards table,.tabla.cards tbody,.tabla.cards tr,.tabla.cards td{display:block}
  .tabla.cards tr:first-child{display:none}
  .tabla.cards tr{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 10px;border:1px solid var(--borde);border-radius:12px;padding:10px;margin-bottom:8px}
  .tabla.cards td{padding:0;border:0;text-align:left!important;white-space:normal!important;font-size:14px}
  .tabla.cards td[data-l]::before{content:attr(data-l);display:block;font-size:11px;color:var(--gris);font-weight:600;margin-bottom:1px}
  .tabla.cards td.t1{grid-column:1/-1;font-weight:700}.tabla.cards td.t0{grid-column:span 2;white-space:nowrap!important;font-weight:600}.tabla.cards td.t2{grid-column:span 1;text-align:right!important}.tabla.cards td.t3{grid-column:1/-1}.tabla.cards td.t3 select{max-width:none;width:100%;padding:8px;font-size:14px}
  .tabla.cards td.ver{grid-column:1/-1}.tabla.cards td.ver .btn{display:block;text-align:center}
  .aviso{bottom:calc(84px + env(safe-area-inset-bottom))}
  .clip{grid-template-columns:1fr}.clip .fila{justify-content:flex-start}
}
.red-tit{font-size:13px;margin:2px 0 8px;color:#6B7280;font-weight:700;text-transform:uppercase;letter-spacing:.04em}.red-ig,.red-tt{display:inline-flex;align-items:center;gap:6px}.red-ig::before,.red-tt::before{content:"";width:9px;height:9px;border-radius:50%;background:#C13584}.red-tt::before{background:#111827;box-shadow:2px 0 0 #25F4EE,-2px 0 0 #FE2C55}#ttKpis{margin:10px 0 4px}#ttKpis .kpi{background:#F9FAFB}.ttv{display:grid;grid-template-columns:1fr auto;gap:2px 12px;padding:9px 10px;border:1px solid #EEF0F2;border-radius:10px;margin:6px 0;color:inherit;text-decoration:none;font-size:13px}.ttv b{font-size:15px}.ttv .m{grid-column:1/-1;color:#6B7280;font-size:12.5px}.ttv .x{text-align:right;white-space:nowrap}
.cruce2{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:6px}.top1{display:block;padding:8px 10px;border:1px solid #EEF0F2;border-radius:10px;margin:6px 0;color:inherit;text-decoration:none;font-size:13px}.top1 span{display:block;color:#6B7280;font-size:12.5px;margin-top:2px}.sub3{font-size:13.5px;margin:14px 0 6px}#fCruce{margin:4px 0 8px}#fCruce .on{background:#111827;color:#fff}@media (max-width:760px){.cruce2{grid-template-columns:1fr}#cruce table,#cruce tbody,#cruce tr,#cruce td{display:block;width:auto}#cruce tr:first-child{display:none}#cruce tr{border-bottom:1px solid #EEF0F2;padding:8px 0}#cruce td{border:0;padding:2px 4px;text-align:left!important}#cruce td[data-l]::before{content:attr(data-l) ": ";color:#6B7280}}
</style></head><body>
<header><a class="volver" href="/panel" aria-label="Volver al panel"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg><span>Panel</span></a><b>Te Importamos · <span>Redes</span></b><span class="sync" id="sync"></span></header>
<main>
<nav class="modos" id="modos-main"><button data-view="resumen" class="on">Inicio</button><button data-view="contenido">Contenido</button><button data-view="dms">Mensajes <span class="bd" id="bDmsMain" style="display:none"></span></button><button data-view="agente" onclick="location.href='/panel?tab=agentes&amp;ag=redes'">Agente</button></nav>
<nav class="modos-sub" id="modos-sub" style="display:none"><button data-sub="ideas">Ideas e historias</button><button data-sub="videos">Videos</button><button data-sub="reels">Rendimiento</button></nav>
<nav class="modos" id="modos" style="display:none!important"><button data-m="resumen" class="on"><span class="ico"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20h18"/><rect x="5" y="11" width="3" height="6" rx="1"/><rect x="10.5" y="7" width="3" height="10" rx="1"/><rect x="16" y="4" width="3" height="13" rx="1"/></svg></span><span class="lg">Resumen</span><span class="ct">Resumen</span></button><button data-m="ideas"><span class="ico"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-3.9 11.7c.6.5.9 1.2.9 1.9V17h6v-.9c0-.7.3-1.4.9-1.9A6.5 6.5 0 0 0 12 2.5z"/></svg><span class="bd" id="bIdeas" style="display:none"></span></span><span class="lg">Ideas para grabar</span><span class="ct">Ideas</span></button><button data-m="dms"><span class="ico"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 12a8.5 8.5 0 0 1-12.3 7.6L3.5 21l1.4-4.6A8.5 8.5 0 1 1 20.5 12z"/></svg><span class="bd" id="bDms" style="display:none"></span></span><span class="lg">DMs sin responder</span><span class="ct">DMs</span></button><button data-m="videos"><span class="ico"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="M15.5 10.2l6-3.2v10l-6-3.2z"/></svg><span class="bd" id="bVid" style="display:none"></span></span><span class="lg">Videos</span><span class="ct">Videos</span></button><button data-m="reels"><span class="ico"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4.5"/><path d="M3 8.5h18M8.5 3l2.5 5.5M14 3l2.5 5.5"/><path d="M10.2 12.2v5.6l4.8-2.8z"/></svg></span><span class="lg">Reels</span><span class="ct">Reels</span></button><button data-m="agente"><span class="ico"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="8" width="16" height="12" rx="3.5"/><path d="M12 8V4.5"/><circle cx="12" cy="3.5" r="1"/><path d="M9 13.5v1.5M15 13.5v1.5M1.5 13v3M22.5 13v3"/></svg></span><span class="lg">Preguntale al agente</span><span class="ct">Agente</span></button></nav>

<div id="m-resumen">
  <div class="nota" id="sinDatos" style="display:none">Todavía no hay datos guardados. El agente de Instagram los trae solo cada 2 horas, o tocá <b>Traer datos ahora</b>.</div>
  <h3 class="red-tit"><span class="red-ig">Instagram</span></h3>
  <div class="kpis" id="kpis"></div>
  <section class="card" id="ttCard"><div class="fila" style="justify-content:space-between"><h2><span class="red-tt">TikTok</span> <a class="estado" id="ttUser" target="_blank" rel="noopener" href="https://www.tiktok.com/@te.importamos.arg">@te.importamos.arg</a></h2><span class="fila acciones"><span class="estado" id="ttSync"></span><button class="btn" id="bTT"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>Actualizar TikTok</button></span></div>
    <div class="nota" id="ttAviso" style="display:none"></div>
    <div class="kpis" id="ttKpis"></div>
    <h3 class="sub3">Últimos videos <span class="estado">x2 = el doble de lo normal en tu TikTok</span></h3>
    <div id="ttVideos"><div class="vacio">Cargando...</div></div></section>
  <section class="card"><div class="fila" style="justify-content:space-between"><h2>Reporte semanal <span class="estado" id="repFecha"></span></h2><span class="fila acciones"><button class="btn" id="bTraer"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>Traer datos ahora</button><button class="btn p" id="bReporte"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>Generar reporte</button></span></div>
    <div id="reporte" class="vacio">Sale solo los lunes a las 9 y te llega por Telegram.</div></section>
    <section class="card"><div class="fila" style="justify-content:space-between"><h2>Constancia <span class="estado">lo que marcaste como grabado o subido</span></h2><span class="fila"><button class="btn" id="calAnt">&lt;</button><b id="calMes"></b><button class="btn" id="calSig">&gt;</button></span></div><div class="cal" id="cal"></div></section>
  <section class="card"><h2>Qué formato funciona <span class="estado">reels de los últimos 60 días</span></h2><div class="tabla" id="formatos"></div></section>
</div>

<div id="m-ideas" style="display:none">
  <div class="seg tabs2" id="ideasTipo"><button data-k="reels" class="on">Reels para grabar<span class="bd2" id="bIR"></span></button><button data-k="hist">Historias de hoy<span class="bd2" id="bIH"></span></button></div>
  <div id="i-reels">
  <div class="barraher"><button class="btn p" id="bIdeasGen"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>Generar ideas nuevas</button><select id="fIdeas"><option value="nueva">Para grabar</option><option value="grabada">Ya grabadas</option><option value="descartada">Descartadas</option></select><button class="btn" id="bPropia">Cargar mi idea</button><button class="btn" id="bRefs">Referencias</button><button class="btn" data-todas="ideas">Marcar todas</button><button class="btn" id="bDescSel">Descartar marcadas</button></div>
  <p class="estado ayuda">Salen de tus <b>Referencias</b> (videos que les funcionan a otros) y de tus reels que mejor anduvieron, gancho por gancho. Cuantas más referencias cargues, mejores ideas. También salen solas cada lunes a las 9.</p>
  <div id="pPropia" class="idea" style="display:none"><h3>Cargar mi idea</h3><p class="pq">Pegala como la anotaste: ganchos, cuerpo, de dónde salió. La IA solo la ordena, no te cambia las palabras.</p><textarea id="tPropia" class="campo" style="min-height:170px"></textarea><label class="pq"><input type="checkbox" id="cPropiaG"> Ya la grabé</label><div class="fila" style="margin-top:8px"><button class="btn p" id="bPropiaOk">Guardar idea</button></div></div>
  <div id="pRefs" class="idea" style="display:none"><h3>Referencias</h3><p class="pq">Cada video que te pegue mientras scrolleás (de importación o de cualquier nicho): el link y en una línea qué pasa y por qué engancha. Con eso el generador adapta la mecánica a lo nuestro en vez de inventar.</p><textarea id="rLote" class="campo" style="min-height:150px" placeholder="Pegá todos los links juntos, uno por renglón. Si querés, después del link escribí qué pasa o por qué engancha:
https://www.tiktok.com/@cuenta/video/123  airpods arrugados en la caja, se queja a cámara
https://www.instagram.com/reel/abc"></textarea><p class="pq">Acá la IA no mira los videos: de TikTok lee solo el texto del posteo, de Instagram nada. Para que lo mire entero, <b>reenviale el video descargado al bot de Telegram</b>: saca el gancho, la estructura y por qué engancha. Si lo cargás acá, unas palabras al lado del link valen mucho más que el link solo. Los links sin nota quedan guardados pero no se usan hasta que les agregues algo.</p><div class="fila"><button class="btn p" id="bRefOk">Agregar referencias</button></div><div id="lRefs"></div></div>
  <div id="ideas"><div class="vacio">Cargando...</div></div>
</div>
  <div id="i-hist" style="display:none">
  <div class="barraher"><button class="btn p" id="bHistGen"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>Generar historias</button><select id="fHist"><option value="nueva">Para subir</option><option value="subida">Ya subidas</option><option value="descartada">Descartadas</option></select><button class="btn" data-todas="historias">Marcar todas</button><button class="btn" id="bDescHist">Descartar marcadas</button></div>
  <p class="estado ayuda">Salen solas todos los días a las 9 como secuencia: prueba real, interacción, duda resuelta y llamado al WhatsApp. Las que no subiste en 3 días se esconden solas.</p>
  <div id="historias"><div class="vacio">Cargando...</div></div>
  </div>
</div>

<div id="m-dms" style="display:none">
  <div class="nota" id="dmErr" style="display:none"></div>
  <section class="card"><div class="fila" style="justify-content:space-between"><h2>DMs sin responder <span class="estado" id="dmTs"></span></h2><button class="btn" id="bDmAct"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>Actualizar</button></div>
  <div id="dms"><div class="vacio">Cargando...</div></div></section>
  <section class="card"><div class="fila" style="justify-content:space-between"><h2><span class="red-tt">Mensajes de TikTok</span></h2><a class="btn p" target="_blank" rel="noopener" href="https://www.tiktok.com/messages">Abrir bandeja de TikTok</a></div>
  <p class="estado" style="margin-top:0">Los DMs de TikTok todavía no entran al panel: TikTok solo los da por su API de mensajes para empresas, que hay que pedir aparte (cuenta de empresa + app aprobada). Mientras tanto, para que las <b>solicitudes</b> no queden escondidas: en la app, Perfil › ☰ › Configuración y privacidad › Privacidad › Mensajes directos › <b>Todos</b>. Así entran directo a la bandeja en vez de a "Solicitudes".</p></section>
</div>

<div id="m-videos" style="display:none">
  <section class="card"><h2>Subir clips <span class="estado">se editan solos y te llegan acá para aprobar</span></h2>
    <div class="espacio"><span class="estado" id="vEspacio">Espacio</span><div class="barra" id="vBarra"><i style="width:0"></i></div></div>
    <div class="estado" style="margin:6px 0 10px">Los aprobados se publican uno por horario, a las <b id="vHoras">19</b> h. <button class="btn ch" id="vHorasBtn" type="button">Cambiar horarios</button></div>
    <div class="drop" id="vDrop"><input type="file" id="vArch" accept="video/*,.mov,.mp4,.m4v" multiple><input type="file" id="vRes" accept="video/*,.mov,.mp4,.m4v" multiple style="display:none">
      <span class="drop-ic"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4 14.5V18a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 18v-3.5"/></svg></span>
      <b>Elegí tus clips</b><span class="estado"><span class="sololg">o arrastralos acá · </span>podés elegir varios a la vez</span></div>
    <div class="estado" style="margin-top:8px;text-align:center">¿No aparecen los clips? Usá este botón común: <input type="file" id="vArch2" multiple style="max-width:100%;font-size:14px;margin-top:6px"></div>
    <div class="estado" id="vDiag" style="text-align:center;margin-top:4px"></div>
    <div id="vSel"></div>
    <button class="btn p grande" id="bSubir" disabled><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4 14.5V18a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 18v-3.5"/></svg>Subir y editar</button><div class="prog" id="vProg"></div>
    <details class="reglas"><summary>Cómo grabar para que salga bien</summary><br>• Marcá cada clip: <b>Gancho</b> (el arranque), <b>Cuerpo</b> (el resto, con el cierre adentro) o <b>Completo</b> (gancho y cuerpo juntos).<br>• Si subís varios ganchos y un cuerpo, sale un reel por cada gancho: así probamos cuál retiene más.<br>• Si te equivocás, hacé una pausa de 2 segundos y repetí la frase desde el principio: queda la última toma.<br>• Los silencios se cortan solos. Grabá vertical y con buena luz.</details>
  </section>
  <section class="card"><h2>En edición</h2><div id="vLotes"><div class="vacio">Nada en edición.</div></div></section>
  <section class="card"><h2>Para revisar <span class="estado">al aprobar, sale el próximo día libre a las 19 h como reel de prueba</span></h2><div class="nota" id="vPermiso" style="display:none"></div><div class="vgrid" id="vRev"><div class="vacio">Cargando...</div></div></section>
  <section class="card"><h2>Programados y publicados</h2><div id="vProx"></div></section>
</div>
<div id="m-reels" style="display:none">
  <section class="card"><div class="fila" style="justify-content:space-between"><h2>Instagram vs TikTok</h2><span class="estado" id="ttEstado"></span></div>
  <p class="estado" style="margin-top:0">Cada red se compara con lo normal de esa red: <b>x2</b> es el doble de lo que suele dar ese video en esa red. Si el mismo video está en las dos, va en la misma fila.</p>
  <div class="cruce2" id="mejores"></div>
  <h3 class="sub3">Qué formato rinde en cada red</h3><div class="tabla" id="porFormato"></div>
  <h3 class="sub3">Video por video</h3><div class="chips" id="fCruce"><button class="btn ch on" data-v="">Todos</button><button class="btn ch" data-v="Solo TikTok">Solo TikTok</button><button class="btn ch" data-v="Solo Instagram">Solo Instagram</button><button class="btn ch" data-v="Funcionó en las dos">En las dos</button></div><div class="tabla" id="cruce"></div></section>
  <section class="card"><div class="fila" style="justify-content:space-between"><h2>Reels y publicaciones</h2><select id="fDias"><option value="30">30 días</option><option value="60" selected>60 días</option><option value="120">120 días</option></select></div>
  <p class="estado" style="margin-top:0">Si el formato está mal, cambialo: así las ideas aprenden de lo que de verdad funcionó.</p>
  <div class="tabla" id="reels"></div></section>
</div>

<div id="m-agente" style="display:none">
  <section class="card"><h2>Agente de Instagram <span class="estado">conoce tus métricas, formatos, DMs, ideas y lo que piden por WhatsApp</span></h2>
  <div class="hilo" id="hilo"></div>
  <div class="chips" id="sug"><button class="btn ch">¿Qué grabo hoy?</button><button class="btn ch">¿Qué formato rindió mejor este mes?</button><button class="btn ch">¿A quién le debo respuesta por DM?</button><button class="btn ch">¿Qué producto conviene mostrar esta semana?</button></div>
  <form class="preg" id="fPreg"><input id="pregunta" placeholder="Preguntale lo que quieras" autocomplete="off"><button class="btn p" aria-label="Enviar"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.5 2.5L10.5 13.5M21.5 2.5l-7 19-4-8-8-4z"/></svg><span class="sololg">Enviar</span></button></form></section>
</div>
</main>
<div class="aviso" id="aviso"></div>
<script>
var $ = function (s) { return document.querySelector(s); };
var FORMATOS = { historia: "Historia de cliente a cámara", reaccion: "Reacción cara tapada", ml_vendi: "Vendí esto por ML", ml_vs_china: "ML vs China", producto: "Producto en mano", pantalla: "Pantalla / calculadora", chatgpt: "Carteles ChatGPT", cronometro: "Cronómetro buscando", comentario: "Responder comentario", otro: "Otro", sin_clasificar: "Sin clasificar" };
var HIST = [];
function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function aviso(t) { var a = $("#aviso"); a.textContent = t; a.style.display = "block"; clearTimeout(a._t); a._t = setTimeout(function () { a.style.display = "none"; }, 3500); }
function api(r, body) { return fetch("/panel/api/redes/" + r, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}).then(function (x) { if (x.status === 401) { location.href = "/login?volver=/panel/redes"; throw 0; } return x.json(); }); }
function num(v) { return v == null ? "-" : Math.round(v).toLocaleString("es-AR"); }
function hace(ms) { if (!ms) return "nunca"; var m = Math.round((Date.now() - ms) / 60000); return m < 60 ? "hace " + m + " min" : m < 1440 ? "hace " + Math.round(m / 60) + " h" : "hace " + Math.round(m / 1440) + " d"; }
function fecha(ts) { var d = new Date(ts); return d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }); }
function cambio(v) { return v == null ? "" : '<i class="' + (v >= 0 ? "sube" : "baja") + '">' + (v >= 0 ? "+" : "") + v + "% vs semana anterior</i>"; }
var ultimoContenido = "ideas", vistasContenido = ["ideas", "videos", "reels"];
function modo(m) {
  if (m === "agente") { location.href = "/panel?tab=agentes"; return; }
  if (m === "contenido") m = ultimoContenido;
  var enContenido = vistasContenido.indexOf(m) >= 0, principal = enContenido ? "contenido" : m;
  document.querySelectorAll("#modos-main button").forEach(function (b) { b.classList.toggle("on", b.dataset.view === principal); });
  document.querySelectorAll("#modos-sub button").forEach(function (b) { b.classList.toggle("on", b.dataset.sub === m); });
  $("#modos-sub").style.display = enContenido ? "" : "none";
  ["resumen", "ideas", "dms", "videos", "reels", "agente"].forEach(function (x) { $("#m-" + x).style.display = x === m ? "" : "none"; });
  if (enContenido) ultimoContenido = m;
  if (location.hash.slice(1) !== m) history.replaceState(null, "", "#" + m);
  if (m === "ideas") ideasTipo(IDEAS_K); if (m === "dms") cargarDms(); if (m === "reels") cargarReels(); if (m === "videos") cargarVideos(); if (m === "agente") pintarHilo();
}
document.querySelectorAll("#modos-main button").forEach(function (b) { b.onclick = function () { modo(b.dataset.view); }; });
document.querySelectorAll("#modos-sub button").forEach(function (b) { b.onclick = function () { modo(b.dataset.sub); }; });

function cargarResumen() {   cargarCal(); cargarTikTok();
  api("resumen").then(function (r) {
    var k = r.kpis || {};
    $("#sinDatos").style.display = r.hay_datos ? "none" : "";
    $("#sync").textContent = "Datos de Instagram: " + hace(r.sync_ts);
    $("#kpis").innerHTML = [["Alcance 7 días", num(k.alcance7), cambio(k.alcance7_cambio)], ["Seguidores nuevos 7 días", num(k.seguidores7), k.seguidores_total ? "<i>" + num(k.seguidores_total) + " en total</i>" : ""],
      ["Guardados 7 días", num(k.guardados7), cambio(k.guardados7_cambio)], ["DMs sin responder", r.dms_error ? "?" : num(k.dms_pendientes), r.dms_error ? '<i class="baja">falta permiso</i>' : ""]].map(function (x) { return '<div class="kpi"><small>' + x[0] + "</small><b>" + x[1] + "</b>" + x[2] + "</div>"; }).join("");
    badge("#bIdeas", (r.ideas_nuevas || 0) + (r.historias_nuevas || 0)); $("#bIR").textContent = r.ideas_nuevas || ""; $("#bIH").textContent = r.historias_nuevas || ""; badge("#bDmsMain", r.dms_error ? 0 : k.dms_pendientes);
    if (r.reporte) { $("#reporte").className = "reporte"; $("#reporte").textContent = String(r.reporte.texto || "").replace(/^[\u2600-\u27BF\uD83C-\uDBFF\uDC00-\uDFFF\uFE0F]+\s*/, ""); $("#repFecha").textContent = fecha(r.reporte.ts); }
    var f = r.formatos || [];
    $("#formatos").className = "tabla cards"; $("#formatos").innerHTML = f.length ? "<table><tr><th>Formato</th><th class=\"n\">Reels</th><th class=\"n\">Alcance mediano</th><th class=\"n\">Mejor</th><th class=\"n\">Tiempo visto</th><th class=\"n\">Guardados cada mil</th></tr>" + f.map(function (x) {
      return '<tr><td class="t1">' + esc(FORMATOS[x.formato] || x.nombre) + '</td><td class="n" data-l="Reels">' + x.reels + '</td><td class="n" data-l="Alcance mediano"><b>' + num(x.alcance_mediano) + '</b></td><td class="n" data-l="Mejor">' + num(x.mejor) + '</td><td class="n" data-l="Tiempo visto">' + (x.tiempo_s ? Math.round(x.tiempo_s) + " s" : "-") + '</td><td class="n" data-l="Guardados ‰">' + (x.guardados_mil == null ? "-" : x.guardados_mil) + "</td></tr>"; }).join("") + "</table>" : '<div class="vacio">Sin reels guardados todavía.</div>';
  }).catch(function () {});
}
function cargarTikTok() {
  api("tiktok").then(function (t) {
    var e = t.estado || {}, u = e.ultimo;
    $("#ttUser").textContent = "@" + (t.usuario || "te.importamos"); $("#ttUser").href = "https://www.tiktok.com/@" + (t.usuario || "te.importamos");
    $("#ttSync").textContent = e.leyendo ? "Leyendo ahora…" : e.pedido ? "Pedido, arranca en minutos" : u && u.ts ? "Actualizado " + hace(u.ts) : "";
    var av = e.aviso ? e.aviso.texto : (!t.hay_datos && !e.leyendo && !e.pedido ? "Todavía no hay datos de TikTok. Se leen solos cada 2 días a las 6, o tocá Actualizar TikTok." : "");
    $("#ttAviso").style.display = av ? "" : "none"; $("#ttAviso").textContent = String(av || "").replace(/^TikTok:\s*/, "");
    var seg = t.seguidores_cambio == null ? (t.likes_total ? "<i>" + num(t.likes_total) + " likes en total</i>" : "") : '<i class="' + (t.seguidores_cambio >= 0 ? "sube" : "baja") + '">' + (t.seguidores_cambio >= 0 ? "+" : "") + num(t.seguidores_cambio) + " en 7 días</i>";
    $("#ttKpis").innerHTML = !t.hay_datos ? "" : [["Vistas de los videos de esta semana", num(t.vistas7), t.vistas7 == null ? "<i>no subiste videos en 7 días</i>" : cambio(t.vistas7_cambio)], ["Seguidores", num(t.seguidores), seg],
      ["Videos subidos 7 días", num(t.videos7), "<i>" + num(t.videos7_ant) + " la semana anterior</i>"], ["Interacción", t.interaccion == null ? "-" : String(t.interaccion).replace(".", ",") + "%", "<i>likes, coment., compart. y guardados / vistas · " + esc(t.interaccion_de) + "</i>"]].map(function (x) { return '<div class="kpi"><small>' + x[0] + "</small><b>" + x[1] + "</b>" + x[2] + "</div>"; }).join("");
    var l = t.ultimos || [];
    $("#ttVideos").innerHTML = l.length ? l.map(function (v) { return '<a class="ttv" target="_blank" rel="noopener" href="' + esc(v.link) + '"><span>' + esc(v.texto || "(sin texto)") + '</span><span class="x"><b>' + num(v.vistas) + "</b> vistas " + xN(v.rel) + '</span><span class="m">' + fecha(v.ts) + " · " + num(v.likes) + " likes · " + num(v.comentarios) + " coment. · " + num(v.compartidos) + " compart. · " + num(v.guardados) + " guardados</span></a>"; }).join("") + '<div class="estado" style="margin-top:6px">Lo normal: ' + num(t.mediana60) + " vistas por video (" + t.n60 + " videos de 60 días). La comparación con Instagram está en Contenido › Rendimiento.</div>" : '<div class="vacio">Sin videos de TikTok guardados todavía.</div>';
  }).catch(function () { $("#ttVideos").innerHTML = '<div class="vacio">No se pudo cargar TikTok.</div>'; });
}
$("#bTT").onclick = function () { var b = this; b.disabled = true; api("tiktok-actualizar", {}).then(function (r) { b.disabled = false; aviso(r.ok ? r.texto : r.error); cargarTikTok(); }).catch(function () { b.disabled = false; }); };
function badge(s, n) { var b = $(s); b.style.display = n ? "" : "none"; b.textContent = n || ""; }
$("#bReporte").onclick = function () { var b = this; b.disabled = true; b.lastChild.textContent = "Generando..."; api("reporte", { telegram: confirm("¿Mandarlo también por Telegram?") }).then(function (r) { b.disabled = false; b.lastChild.textContent = "Generar reporte"; if (!r.ok) return aviso(r.error || "No se pudo"); cargarResumen(); aviso("Reporte listo"); }); };
$("#bTraer").onclick = function () { var b = this; b.disabled = true; b.lastChild.textContent = "Trayendo..."; api("actualizar", { todo: true }).then(function (r) { b.disabled = false; b.lastChild.textContent = "Traer datos ahora"; aviso(r.ok ? "Listo: " + ((r.posts && r.posts.guardadas) || 0) + " publicaciones actualizadas" : "No se pudo: " + r.error); cargarResumen(); }); };

var ESCENAS = { camara: "Yo a cámara", mano: "Producto en mano", pantalla: "Pantalla", calle: "Caminando en la calle", mixto: "Mixto" };
function metG(x, i) {
  var v = (x.vinculos || []).filter(function (o) { return o.gancho === i; })[0]; if (!v) return x.estado === "grabada" ? '<div class="metg">sin reel vinculado todavía</div>' : "";
  var max = Math.max.apply(null, (x.vinculos || []).map(function (o) { return o.alcance || 0; }));
  return '<div class="metg">' + ((x.vinculos || []).length > 1 && v.alcance === max ? "<b>GANADOR</b> · " : "") + "alcance " + num(v.alcance) + " · visto " + (v.tiempo_s == null ? "-" : String(v.tiempo_s).replace(".", ",")) + " s · guardados " + num(v.guardados) + " · compartidos " + num(v.compartidos) + (v.link ? ' · <a href="' + esc(v.link) + '" target="_blank" rel="noopener" style="color:#fff">ver</a>' : "") + "</div>";
}
function cargarIdeas() {
  cargarRefs();
  api("ideas?estado=" + $("#fIdeas").value).then(function (l) {
    $("#ideas").innerHTML = l.length ? l.map(function (x) {
      var mej = (x.vinculos || []).reduce(function (m, v) { return Math.max(m, v.alcance || 0); }, 0);
      return '<details class="idea" data-id="' + esc(x.id) + '"><summary><input type="checkbox" class="sel" value="' + esc(x.id) + '"><span class="st">' + esc(x.titulo) + "</span>" + (x.escena ? '<span class="pill">' + esc(ESCENAS[x.escena] || x.escena) + "</span>" : "") + (mej ? '<span class="pill n">' + num(mej) + "</span>" : "") + "</summary>" + '<div class="fila"><span class="pill n">' + esc(FORMATOS[x.formato] || x.formato) + "</span>" + (x.producto ? '<span class="pill">' + esc(x.producto) + "</span>" : "") + "</div>" +
        (x.ganchos && x.ganchos.length ? x.ganchos.map(function (g, i) { return '<div class="gancho"><small>GANCHO ' + (i + 1) + " · " + esc(g.tipo).toUpperCase() + "</small>" + esc(g.texto) + (g.como ? '<div style="font-size:13px;font-weight:400;opacity:.8;margin-top:4px">' + esc(g.como) + "</div>" : "") + metG(x, i) + "</div>"; }).join("") : '<div class="gancho"><small>TEXTO EN PANTALLA, PRIMER SEGUNDO</small>' + esc(x.gancho) + "</div>") + (x.origen || x.escena || x.mostrar ? '<div class="pq">' + (x.origen ? "<b>Sale de:</b> " + esc(x.origen) + " " : "") + (x.escena ? "<b>Escena:</b> " + esc(ESCENAS[x.escena] || x.escena) + " " : "") + (x.mostrar ? "<b>Se ve:</b> " + esc(x.mostrar) : "") + "</div>" : "") + '<div class="pq"><b>Cuerpo (se graba una vez):</b></div><ol>' + (x.guion || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ol>" +
        (x.cta ? "<div><b>Cierre:</b> " + esc(x.cta) + "</div>" : "") + '<div class="pq"><b>Por qué:</b> ' + esc(x.por_que) + "</div>" + (x.hipotesis ? '<div class="pq"><b>Qué probamos:</b> ' + esc(x.hipotesis) + "</div>" : "") + (x.motivo ? '<div class="pq"><b>Por qué la descartaste:</b> ' + esc(x.motivo) + "</div>" : "") +
        '<div class="fila" style="margin-top:10px">' + (x.estado !== "grabada" ? '<button class="btn p ch" data-e="grabada">Ya lo grabé</button>' : "") + (x.estado !== "descartada" ? '<button class="btn ch" data-e="descartada">Descartar</button>' : "") + (x.estado !== "nueva" ? '<button class="btn ch" data-e="nueva">Volver a pendientes</button>' : "") + '<button class="btn ch" data-c="1">Copiar guion</button>' + (x.estado === "grabada" ? '<button class="btn ch" data-v="1">3 variantes</button><button class="btn ch" data-l="1">Vincular reel</button>' : "") + "</div></details>";
    }).join("") : '<div class="vacio">No hay ideas acá. Tocá <b>Generar ideas nuevas</b>.</div>';
    window.__ideas = l;
  });
}
$("#fIdeas").onchange = cargarIdeas;
var CAL_M = "", CAL = {};
function hoyAR() { return new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); }
function cargarCal() {
  if (!CAL_M) CAL_M = hoyAR().slice(0, 7);
  var p = CAL_M.split("-"), y = +p[0], m = +p[1], MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  $("#calMes").textContent = MESES[m - 1] + " " + y;
  api("calendario?mes=" + CAL_M).then(function (r) {
    CAL = r.dias || {};
    var dias = new Date(Date.UTC(y, m, 0)).getUTCDate(), off = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, hoy = hoyAR();
    var h = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sa", "Do"].map(function (d) { return '<div class="cab">' + d + "</div>"; }).join("");
    for (var i = 0; i < off; i++) h += '<div class="d vac"></div>';
    for (var d = 1; d <= dias; d++) {
      var k = CAL_M + "-" + (d < 10 ? "0" : "") + d, l = CAL[k] || [], n = { video: 0, historia: 0, carrusel: 0 };
      l.forEach(function (x) { n[x.tipo]++; });
      h += '<div class="d' + (l.length ? "" : " cero") + (k === hoy ? " hoy" : "") + '" data-k="' + k + '"><b>' + d + "</b>" + (n.video ? "<span>" + n.video + (n.video > 1 ? " videos" : " video") + "</span>" : "") + (n.historia ? "<span>" + n.historia + " hist.</span>" : "") + (n.carrusel ? "<span>" + n.carrusel + " carr.</span>" : "") + "</div>";
    }
    $("#cal").innerHTML = h;
  });
}
function movCal(s) { var p = CAL_M.split("-"), y = +p[0], m = +p[1] + s; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } CAL_M = y + "-" + (m < 10 ? "0" : "") + m; cargarCal(); }
$("#calAnt").onclick = function () { movCal(-1); };
$("#calSig").onclick = function () { movCal(1); };
$("#cal").onclick = function (ev) {
  var c = ev.target.closest(".d[data-k]"); if (!c) return;
  var l = (CAL[c.dataset.k] || []).slice().sort(function (a, b) { return a.ts - b.ts; }); if (!l.length) return;
  var NOM = { video: "Video", historia: "Historia", carrusel: "Carrusel" };
  var pop = document.createElement("div"); pop.className = "calpop";
  pop.innerHTML = '<div><div class="fila" style="justify-content:space-between"><h2>' + esc(c.dataset.k.split("-").reverse().join("/")) + '</h2><button class="btn" data-x="1">Cerrar</button></div>' + l.map(function (x) { return '<div class="it"><small>' + NOM[x.tipo] + " · " + new Date(x.ts - 3 * 3600e3).toISOString().slice(11, 16) + " h</small><b>" + esc(x.titulo) + "</b>" + (x.detalle ? "<div>" + esc(x.detalle) + "</div>" : "") + "</div>"; }).join("") + "</div>";
  pop.onclick = function (e) { if (e.target === pop || e.target.closest("[data-x]")) pop.remove(); };
  document.body.appendChild(pop);
};
function marcadas(c) { return [].slice.call(document.querySelectorAll("#" + c + " .sel:checked")); }
document.addEventListener("click", function (e) { var t = e.target.closest("[data-todas]"); if (!t) return; var l = [].slice.call(document.querySelectorAll("#" + t.dataset.todas + " .sel")), todas = l.length && l.every(function (c) { return c.checked; }); l.forEach(function (c) { c.checked = !todas; }); t.textContent = todas ? "Marcar todas" : "Desmarcar"; });
$("#bDescHist").onclick = function () { var sel = marcadas("historias"); if (!sel.length) return aviso("Marcá al menos una"); var mh = prompt("¿Por qué no sirven? (opcional, un motivo para todas)", ""); if (mh === null) return; Promise.all(sel.map(function (c) { return api("historia-estado", { id: c.value, estado: "descartada", motivo: mh }); })).then(function () { cargarHist(); cargarResumen(); aviso(sel.length + " descartadas"); }); };
$("#bDescSel").onclick = function () { var sel = marcadas("ideas"); if (!sel.length) { aviso("Marcá al menos una"); return; } var m = prompt("¿Por qué descartás estas " + sel.length + "? (un motivo para todas, ej: genéricas, cliché, no basadas en nada real)"); if (m === null) return; m = m.trim(); if (!m) { aviso("Escribí un motivo"); return; } Promise.all(sel.map(function (c) { return api("idea-estado", { id: c.value, estado: "descartada", motivo: m, n: 1 }); })).then(function () { cargarIdeas(); cargarResumen(); aviso(sel.length + " descartadas"); }); }; $("#ideas").onclick = function (ev) {
  var b = ev.target.closest("button"); if (!b) return; var card = b.closest(".idea"), idv = card.dataset.id;
    if (b.dataset.c) { var x = (window.__ideas || []).filter(function (i) { return i.id === idv; })[0]; if (!x) return; var NL = String.fromCharCode(10); navigator.clipboard.writeText((x.ganchos && x.ganchos.length ? x.ganchos.map(function (g, i) { return "GANCHO " + (i + 1) + " (" + g.tipo + "): " + g.texto + (g.como ? " / " + g.como : ""); }).join(NL) : "GANCHO: " + x.gancho) + NL + NL + "CUERPO:" + NL + (x.guion || []).map(function (t, i) { return (i + 1) + ". " + t; }).join(NL) + (x.cta ? NL + NL + "CIERRE: " + x.cta : "")).then(function () { aviso("Guion copiado"); }); return; }
  if (b.dataset.v) { b.disabled = true; b.textContent = "Pensando..."; api("idea-variantes", { id: idv }).then(function (r) { b.disabled = false; b.textContent = "3 variantes"; if (!r.ok) return aviso(r.error); cargarResumen(); aviso(r.cantidad + " variantes nuevas en Para grabar"); }); return; }
  if (b.dataset.l) { vincular(idv); return; }
  if (!b.dataset.e) return;
  var motivo = "";   if (b.dataset.e === "descartada") { motivo = prompt("¿Por qué la descartás? Esto es lo que la hace aprender (ej: gancho genérico, no tiene número, ese producto no lo vendemos)"); if (motivo === null) return; motivo = motivo.trim(); if (!motivo) { aviso("Escribí un motivo, aunque sea corto"); return; } }   var nv = 1; if (b.dataset.e === "grabada") { var xi = (window.__ideas || []).filter(function (i) { return i.id === idv; })[0], def = xi && xi.ganchos && xi.ganchos.length ? xi.ganchos.length : 1; var rv = prompt("¿Cuántos videos salieron de esta idea? Se reparten uno por día en el calendario", def); if (rv === null) return; nv = Math.max(1, Math.min(10, parseInt(rv) || def)); }   api("idea-estado", { id: idv, estado: b.dataset.e, motivo: motivo, n: nv }).then(function () { card.remove(); cargarResumen(); });
};
function vincular(idv) {
  var x = (window.__ideas || []).filter(function (i) { return i.id === idv; })[0];
  api("reels?dias=45").then(function (l) {
    l = l.filter(function (p) { return p.tipo === "REELS"; });
    var pop = document.createElement("div"); pop.className = "calpop";
    pop.innerHTML = '<div><div class="fila" style="justify-content:space-between"><h2>¿Qué reel es?</h2><button class="btn" data-x="1">Cerrar</button></div>' + (l.map(function (p) { return '<div class="it fila" style="justify-content:space-between;gap:8px"><div style="flex:1"><small>' + fecha(p.ts) + " · alcance " + num(p.alcance) + "</small><div>" + esc(p.gancho || p.texto || "(sin texto)") + '</div></div><button class="btn" data-p="' + esc(p.id) + '">Elegir</button></div>'; }).join("") || '<div class="vacio">No hay reels en los últimos 45 días.</div>') + "</div>";
    pop.onclick = function (e) {
      if (e.target === pop || e.target.closest("[data-x]")) { pop.remove(); return; }
      var bp = e.target.closest("[data-p]"); if (!bp) return;
      var n = x && x.ganchos && x.ganchos.length > 1 ? prompt("¿Qué gancho lleva este reel? (1 a " + x.ganchos.length + ")", "1") : "1"; if (n === null) return;
      api("idea-vincular", { id: idv, post: bp.dataset.p, gancho: Math.max(0, (parseInt(n) || 1) - 1) }).then(function () { pop.remove(); cargarIdeas(); aviso("Reel vinculado"); });
    };
    document.body.appendChild(pop);
  });
}
function cargarRefs() {
  api("refs").then(function (l) {
    $("#bRefs").textContent = "Referencias (" + l.length + ")";
    $("#lRefs").innerHTML = l.map(function (r) { return '<div class="pq" style="border-top:1px solid var(--borde);padding:8px 0"><b>' + esc(r.nicho || "sin nicho") + "</b> · usada " + (r.usos || 0) + (r.usos === 1 ? " vez" : " veces") + (r.link ? ' · <a href="' + esc(r.link) + '" target="_blank" rel="noopener">ver</a>' : "") + "<br>" + (r.que_pasa ? esc(r.que_pasa) : '<span style="color:var(--nar)">Sin nota: la IA no la usa todavía</span>') + (r.por_que ? "<br><i>" + esc(r.por_que) + "</i>" : "") + ' <button class="btn" data-rb="' + esc(r.id) + '">Borrar</button></div>'; }).join("") || '<div class="vacio">Todavía no cargaste referencias.</div>';
  });
}
$("#bPropia").onclick = function () { var p = $("#pPropia"); p.style.display = p.style.display === "none" ? "" : "none"; $("#pRefs").style.display = "none"; };
$("#bRefs").onclick = function () { var p = $("#pRefs"); p.style.display = p.style.display === "none" ? "" : "none"; $("#pPropia").style.display = "none"; cargarRefs(); };
$("#bRefOk").onclick = function () { var b = this, t = $("#rLote").value.trim(); if (!t) return aviso("Pegá los links"); b.disabled = true; b.textContent = "Cargando..."; api("refs-lote", { texto: t }).then(function (r) { b.disabled = false; b.textContent = "Agregar referencias"; if (!r.ok) return aviso(r.error || "No se pudo guardar"); $("#rLote").value = ""; cargarRefs(); aviso(r.cargadas + " cargadas" + (r.repetidas ? ", " + r.repetidas + " ya estaban" : "")); }); };
$("#lRefs").onclick = function (e) { var b = e.target.closest("[data-rb]"); if (!b || !confirm("¿Borrar esta referencia?")) return; api("ref-borrar", { id: b.dataset.rb }).then(cargarRefs); };
$("#bPropiaOk").onclick = function () { var b = this, t = $("#tPropia").value.trim(), g = $("#cPropiaG").checked; if (t.length < 15) return aviso("Pegá la idea"); b.disabled = true; b.textContent = "Ordenando..."; api("idea-propia", { texto: t, grabada: g }).then(function (r) { b.disabled = false; b.textContent = "Guardar idea"; if (!r.ok) return aviso(r.error); $("#tPropia").value = ""; $("#pPropia").style.display = "none"; $("#fIdeas").value = g ? "grabada" : "nueva"; cargarIdeas(); cargarResumen(); aviso("Idea guardada"); }); };
$("#bIdeasGen").onclick = function () { var b = this; b.disabled = true; b.lastChild.textContent = "Pensando ideas..."; api("generar-ideas", {}).then(function (r) { b.disabled = false; b.lastChild.textContent = "Generar ideas nuevas"; if (!r.ok) return aviso(r.error); $("#fIdeas").value = "nueva"; cargarIdeas(); cargarResumen(); aviso(r.cantidad + " ideas nuevas"); }); };

function cargarDms() {
  api("dms").then(function (r) {
    $("#dmTs").textContent = "actualizado " + hace(r.ts);
    var e = $("#dmErr");
    if (r.error) { e.style.display = ""; e.innerHTML = "<b>No puedo leer los DMs todavía.</b> Al token de Instagram le falta el permiso <b>instagram_business_manage_messages</b>.<br>1. developers.facebook.com → tu app → Casos de uso → Instagram → Personalizar → agregá ese permiso.<br>2. En Configuración de la API con inicio de sesión de Instagram, generá un token nuevo.<br>3. Cloudflare → Workers → instagram → Settings → Variables and Secrets → editá IG_TOKEN → Deploy.<br><small>Detalle: " + esc(r.error) + "</small>"; }
    else e.style.display = "none";
    badge("#bDms", r.error ? 0 : r.dms.length);
    $("#dms").innerHTML = r.dms.length ? r.dms.map(function (d) {
      return '<div class="dm"><div><b>@' + esc(d.usuario || "sin usuario") + '</b> <span class="h">' + hace(d.ult_ts) + '</span><div class="t">' + esc(d.ult_texto) + "</div></div>" +
        (d.usuario ? '<a class="btn p ch" target="_blank" rel="noopener" href="https://ig.me/m/' + encodeURIComponent(d.usuario) + '">Responder</a>' : '<a class="btn ch" target="_blank" rel="noopener" href="https://www.instagram.com/direct/inbox/">Abrir DMs</a>') + "</div>";
    }).join("") : '<div class="vacio">' + (r.error ? "" : "No hay DMs esperando respuesta.") + "</div>";
  });
}
$("#bDmAct").onclick = function () { var b = this; b.disabled = true; api("actualizar", {}).then(function (r) { b.disabled = false; if (!r.ok) aviso("No se pudo: " + r.error); cargarDms(); }); };

var CRUCE = null, F_CRUCE = "";
function xN(r) { return r == null ? '<span class="estado">-</span>' : '<b style="color:' + (r >= 1.5 ? "#15803D" : r <= 0.7 ? "#B91C1C" : "#374151") + '">x' + r + "</b>"; }
function pintarCruce() {
  var d = CRUCE; if (!d) return;
  var u = d.tiktok_ultimo;
  $("#ttEstado").textContent = d.n_tt ? "TikTok: " + d.n_tt + " videos" + (u && u.ts ? " · actualizado " + fecha(u.ts) : "") + " · " + d.emparejados + " emparejados con Instagram" : (u && u.estado === "ERROR" ? "TikTok: error al leer (" + (u.error || "") + ")" : "TikTok: todavía sin datos (se leen cada 2 días a las 6)");
  var top = function (l, red) { return l.length ? l.map(function (f) { var x = f[red]; return '<a class="top1" target="_blank" href="' + esc(x.link) + '"><b>' + num(red === "ig" ? x.alcance : x.vistas) + "</b> " + (red === "ig" ? "cuentas" : "vistas") + " " + xN(x.rel) + "<span>" + esc(f.texto || f.gancho || "(sin texto)") + "</span></a>"; }).join("") : '<div class="vacio">Sin datos</div>'; };
  $("#mejores").innerHTML = '<div><h3 class="sub3">Mejores en TikTok</h3>' + top(d.mejores_tt, "tt") + '</div><div><h3 class="sub3">Mejores en Instagram</h3>' + top(d.mejores_ig, "ig") + "</div>";
  $("#porFormato").innerHTML = d.formatos.length ? "<table><tr><th>Formato</th><th class=\"n\">Instagram</th><th class=\"n\">TikTok</th></tr>" + d.formatos.map(function (f) { return "<tr><td>" + esc(f.nombre) + '</td><td class="n">' + xN(f.ig) + ' <span class="estado">(' + f.n_ig + ')</span></td><td class="n">' + xN(f.tt) + ' <span class="estado">(' + f.n_tt + ")</span></td></tr>"; }).join("") + "</table>" : '<div class="vacio">Todavía no hay reels con formato en este período.</div>';
  var l = d.filas.filter(function (f) { return !F_CRUCE || f.veredicto === F_CRUCE; });
  $("#cruce").innerHTML = l.length ? "<table><tr><th>Fecha</th><th>Video</th><th class=\"n\">Instagram</th><th class=\"n\">TikTok</th><th>Resultado</th></tr>" + l.map(function (f) {
    var ig = f.ig ? '<a target="_blank" href="' + esc(f.ig.link) + '">' + num(f.ig.alcance) + "</a> " + xN(f.ig.rel) : '<span class="estado">no está</span>';
    var tt = f.tt ? '<a target="_blank" href="' + esc(f.tt.link) + '">' + num(f.tt.vistas) + "</a> " + xN(f.tt.rel) : '<span class="estado">no está</span>';
    return '<tr><td style="white-space:nowrap">' + fecha(f.ts) + "</td><td>" + esc(f.texto || "(sin texto)") + (f.gancho ? '<div class="estado">Gancho: ' + esc(f.gancho) + "</div>" : "") + (f.formato ? '<div class="estado">' + esc(FORMATOS[f.formato] || f.formato) + "</div>" : "") + '</td><td class="n" data-l="Instagram">' + ig + '</td><td class="n" data-l="TikTok">' + tt + "</td><td data-l=\"Resultado\"><b>" + esc(f.veredicto) + "</b></td></tr>";
  }).join("") + "</table>" : '<div class="vacio">Nada en este filtro.</div>';
}
function cargarCruce() { api("cruce?dias=" + $("#fDias").value).then(function (d) { CRUCE = d; pintarCruce(); }).catch(function () {}); }
$("#fCruce").onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; F_CRUCE = b.dataset.v; document.querySelectorAll("#fCruce button").forEach(function (x) { x.classList.toggle("on", x === b); }); pintarCruce(); };
function cargarReels() {
  cargarCruce();
  api("reels?dias=" + $("#fDias").value).then(function (l) {
    var ops = Object.keys(FORMATOS).filter(function (k) { return k !== "sin_clasificar"; });
    $("#reels").className = "tabla cards"; $("#reels").innerHTML = l.length ? "<table><tr><th>Fecha</th><th>Tipo</th><th>Formato</th><th class=\"n\">Alcance</th><th class=\"n\">Tiempo visto</th><th class=\"n\">Guardados</th><th class=\"n\">Compartidos</th><th class=\"n\">Coment.</th><th></th></tr>" + l.map(function (p) {
      var tipo = p.tipo === "REELS" ? (p.en_feed === 0 ? '<span class="pill pr">Reel de prueba</span>' : '<span class="pill">Reel</span>') : '<span class="pill">' + (p.media === "CAROUSEL_ALBUM" ? "Carrusel" : p.media === "IMAGE" ? "Foto" : "Publicación") + "</span>";
      var sel = p.tipo === "REELS" ? '<select data-id="' + esc(p.id) + '">' + (p.formato ? "" : '<option value="">Sin clasificar</option>') + ops.map(function (k) { return '<option value="' + k + '"' + (p.formato === k ? " selected" : "") + ">" + FORMATOS[k] + "</option>"; }).join("") + "</select>" + (p.gancho ? '<div class="estado" style="margin-top:3px">"' + esc(p.gancho) + '"</div>' : "") : "";
      return '<tr><td class="t0" style="white-space:nowrap">' + fecha(p.ts) + '</td><td class="t2">' + tipo + '</td><td class="t3">' + sel + '</td><td class="n" data-l="Alcance"><b>' + num(p.alcance) + '</b></td><td class="n" data-l="Tiempo visto">' + (p.tiempo_ms ? Math.round(p.tiempo_ms / 1000) + " s" : "-") + '</td><td class="n" data-l="Guardados">' + num(p.guardados) + '</td><td class="n" data-l="Compartidos">' + num(p.compartidos) + '</td><td class="n" data-l="Comentarios">' + num(p.comentarios) + '</td><td class="ver"><a class="btn ch" target="_blank" rel="noopener" href="' + esc(p.link) + '">Ver en Instagram</a></td></tr>';
    }).join("") + "</table>" : '<div class="vacio">Sin publicaciones guardadas en este período.</div>';
  });
}
$("#fDias").onchange = cargarReels;
$("#reels").onchange = function (ev) { var s = ev.target; if (!s.dataset.id || !s.value) return; api("post-formato", { id: s.dataset.id, formato: s.value }).then(function (r) { aviso(r.ok ? "Formato guardado" : r.error); }); };

function pintarHilo() {
  var h = HIST.length ? HIST : [{ r: "a", t: "Preguntame lo que quieras sobre tu Instagram: qué grabar, qué funcionó, qué DMs quedaron sin responder o qué producto conviene mostrar." }];
  $("#hilo").innerHTML = h.map(function (m) { return '<div class="burb ' + (m.r === "u" ? "u" : "a") + '">' + esc(m.t) + "</div>"; }).join("");
  $("#hilo").scrollTop = 1e9;
}
function preguntar(q) {
  if (!q.trim()) return; $("#pregunta").value = "";
  var previo = HIST.slice(-6); HIST.push({ r: "u", t: q }, { r: "a", t: "Pensando..." }); pintarHilo();
  api("preguntar", { pregunta: q, historial: previo }).then(function (r) { HIST[HIST.length - 1] = { r: "a", t: r.respuesta }; pintarHilo(); }).catch(function () { HIST[HIST.length - 1] = { r: "a", t: "No pude responder. Probá de nuevo." }; pintarHilo(); });
}
$("#fPreg").onsubmit = function (e) { e.preventDefault(); preguntar($("#pregunta").value); };
$("#sug").onclick = function (ev) { var b = ev.target.closest("button"); if (b) preguntar(b.textContent); };

// ---------- Historias ----------
var TIPOS_H = { cotizaciones: "Cotizaciones reales", producto: "Producto", encuesta: "Encuesta", pregunta: "Caja de preguntas", quiz: "Quiz", cupo: "Cupo abierto", detras: "Detrás de escena", resultado: "Pedido entregado", consejo: "Consejo" };
var STK = { encuesta: "STICKER DE ENCUESTA", pregunta: "STICKER DE PREGUNTAS", quiz: "STICKER DE QUIZ", link: "STICKER DE ENLACE (WhatsApp 805)" };
var IDEAS_K = "reels";
function ideasTipo(k) {
  IDEAS_K = k; document.querySelectorAll("#ideasTipo button").forEach(function (b) { b.classList.toggle("on", b.dataset.k === k); });
  $("#i-reels").style.display = k === "reels" ? "" : "none"; $("#i-hist").style.display = k === "hist" ? "" : "none";
  if (k === "hist") cargarHist(); else cargarIdeas();
}
$("#ideasTipo").onclick = function (ev) { var b = ev.target.closest("button"); if (b) ideasTipo(b.dataset.k); };
function cargarHist() {
  api("historias?estado=" + $("#fHist").value).then(function (l) {
    window.__hist = l;
    $("#historias").innerHTML = l.length ? l.map(function (x) {
      var st = x.sticker;
      return '<details class="idea" data-id="' + esc(x.id) + '"><summary><input type="checkbox" class="sel" value="' + esc(x.id) + '"><span class="st">' + esc(x.titulo) + '</span><span class="pill n">' + esc(TIPOS_H[x.tipo] || x.tipo) + "</span></summary>" +
        (x.mostrar ? '<div class="pq" style="color:var(--txt);font-size:14px"><b>Qué mostrar:</b> ' + esc(x.mostrar) + "</div>" : "") +
        (x.texto ? '<div class="gancho"><small>TEXTO EN LA HISTORIA</small>' + esc(x.texto) + "</div>" : "") +
        (st ? '<div class="sticker"><small>' + (STK[st.tipo] || "STICKER") + "</small>" + (st.pregunta ? "<b>" + esc(st.pregunta) + "</b>" : "") + (st.opciones && st.opciones.length ? '<div class="ops">' + st.opciones.map(function (o) { return "<span>" + esc(o) + "</span>"; }).join("") + "</div>" : "") + "</div>" : "") +
        (x.refs && x.refs.length ? '<div class="refs">' + x.refs.map(function (c) { return '<a class="btn ch" target="_blank" rel="noopener" href="/panel/cotizar/pdf?id=' + encodeURIComponent(c.id) + '">Ver cotización' + (c.num ? " N° " + c.num : "") + "</a>"; }).join("") + "</div>" : "") +
        '<div class="pq"><b>Por qué:</b> ' + esc(x.por_que) + "</div>" +
        '<div class="fila" style="margin-top:10px">' + (x.estado !== "subida" ? '<button class="btn p ch" data-e="subida">Ya la subí</button>' : "") + (x.estado !== "descartada" ? '<button class="btn ch" data-e="descartada">Descartar</button>' : "") + (x.estado !== "nueva" ? '<button class="btn ch" data-e="nueva">Volver a pendientes</button>' : "") + (x.texto ? '<button class="btn ch" data-c="1">Copiar texto</button>' : "") + "</div></details>";
    }).join("") : '<div class="vacio">No hay historias acá. Tocá <b>Generar historias</b>.</div>';
  });
}
$("#fHist").onchange = cargarHist;
$("#historias").onclick = function (ev) {
  var b = ev.target.closest("button"); if (!b) return; var card = b.closest(".idea"), idv = card.dataset.id;
  if (b.dataset.c) { var x = (window.__hist || []).filter(function (i) { return i.id === idv; })[0]; if (x) navigator.clipboard.writeText(x.texto + (x.sticker && x.sticker.pregunta ? "\n\n" + x.sticker.pregunta + (x.sticker.opciones && x.sticker.opciones.length ? "\n" + x.sticker.opciones.join(" / ") : "") : "")).then(function () { aviso("Texto copiado"); }); return; }
  var mh = ""; if (b.dataset.e === "descartada") { mh = prompt("¿Por qué no sirve? (opcional, así aprende)", ""); if (mh === null) return; }
  api("historia-estado", { id: idv, estado: b.dataset.e, motivo: mh }).then(function () { card.remove(); cargarResumen(); });
};
$("#bHistGen").onclick = function () { var b = this; b.disabled = true; var t = b.lastChild.textContent; b.lastChild.textContent = "Pensando historias..."; api("generar-historias", {}).then(function (r) { b.disabled = false; b.lastChild.textContent = t; if (!r.ok) return aviso(r.error); $("#fHist").value = "nueva"; cargarHist(); cargarResumen(); aviso(r.cantidad + " historias nuevas"); }); };

// ---------- Videos ----------
var VAPI = function (r, body, metodo, extra) { return fetch("/panel/api/videos/" + r, { method: metodo || (body ? "POST" : "GET"), headers: Object.assign(body && !(body instanceof Blob) ? { "Content-Type": "application/json" } : {}, extra || {}), body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined }).then(function (x) { if (x.status === 401) { location.href = "/login?volver=/panel/redes%23videos"; throw 0; } return x.json(); }); };
var VSEL = [], VEST = null, vTimer = null, SUBIENDO = false;
function gbs(b) { return b < 1073741824 ? Math.max(1, Math.round(b / 1048576)) + " MB" : (b / 1073741824).toFixed(2).replace(".", ",") + " GB"; }
function cuando(ts) { var d = new Date(ts); return d.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "numeric" }) + " " + d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }) + " h"; }
function tipoInicial(f, i, todos) { var n = f.name.toLowerCase(); return /gancho|hook/.test(n) ? "gancho" : /cuerpo|body/.test(n) ? "cuerpo" : todos.length === 1 ? "completo" : i === 0 ? "gancho" : "cuerpo"; }
function agregarArchivos(lista) {
  if (SUBIENDO) return;
  var nuevos = Array.prototype.slice.call(lista || []).filter(function (f) { return f && f.size > 0 && !/^image\//.test(f.type || ""); });
  if (!nuevos.length) return aviso(lista && lista.length ? "Esos archivos no son videos" : "No llegó ningún archivo: probá de nuevo");
  var todos = VSEL.map(function (x) { return x.f; }).concat(nuevos);
  VSEL = VSEL.concat(nuevos.map(function (f, i) { return { f: f, tipo: tipoInicial(f, VSEL.length + i, todos) }; })).slice(0, 12);
  pintarSel();
}
var ultSel = "";
function tomarArchivos(inp) { var fs = inp.files; if (!fs || !fs.length) return; esperandoGaleria = false; var firma = Array.prototype.map.call(fs, function (f) { return f.name + f.size; }).join("|"); if (firma === ultSel) return; ultSel = firma; agregarArchivos(fs); setTimeout(function () { inp.value = ""; ultSel = ""; }, 1500); }
function diag(inp, ev) { var fs = inp.files || []; $("#vDiag").textContent = "v4 · " + ev + ": recibí " + fs.length + " archivo" + (fs.length === 1 ? "" : "s") + (fs.length ? " (" + Array.prototype.map.call(fs, function (f) { return (f.type || "sin tipo") + " " + Math.round(f.size / 1048576) + " MB"; }).join(", ") + ")" : ""); }
$("#vArch").addEventListener("change", function () { diag(this, "change"); tomarArchivos(this); });
$("#vArch2").addEventListener("change", function () { diag(this, "botón común"); tomarArchivos(this); });
$("#vArch").addEventListener("input", function () { diag(this, "input"); tomarArchivos(this); });
var esperandoGaleria = false;
$("#vArch").addEventListener("click", function () { esperandoGaleria = true; });
window.addEventListener("focus", function () { if (!esperandoGaleria) return; setTimeout(function () { if (esperandoGaleria && !VSEL.length) aviso("El teléfono no entregó los videos. Probá elegir de a uno, o desde Archivos en vez de Fotos."); esperandoGaleria = false; }, 2500); });
var DROP = $("#vDrop");
["dragenter", "dragover"].forEach(function (e) { DROP.addEventListener(e, function (ev) { ev.preventDefault(); DROP.classList.add("sobre"); }); });
["dragleave", "drop"].forEach(function (e) { DROP.addEventListener(e, function (ev) { ev.preventDefault(); DROP.classList.remove("sobre"); }); });
DROP.addEventListener("drop", function (ev) { if (ev.dataTransfer && ev.dataTransfer.files) agregarArchivos(ev.dataTransfer.files); });
function pl(n, a, b) { return n + " " + (n === 1 ? a : b); }
var TIPOS = [["gancho", "Gancho"], ["cuerpo", "Cuerpo"], ["completo", "Completo"]];
function pintarSel() {
  var tot = VSEL.reduce(function (s, x) { return s + x.f.size; }, 0);
  $("#vSel").innerHTML = VSEL.map(function (x, i) {
    return '<div class="cl" data-i="' + i + '"><span class="cl-ic"><svg class=\"ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"2.5\" y=\"6\" width=\"13\" height=\"12\" rx=\"2.5\"/><path d=\"M15.5 10.2l6-3.2v10l-6-3.2z\"/></svg></span><span class="cl-n"><b>' + esc(x.f.name) + '</b><span class="estado" id="vp' + i + '">' + (x.f.size / 1048576).toFixed(0) + ' MB</span></span>' +
      (SUBIENDO ? "<span></span>" : '<button class="quitar" data-q="' + i + '" aria-label="Quitar clip"><svg class=\"ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M6 6l12 12M18 6L6 18\"/></svg></button>') +
      '<div class="seg">' + TIPOS.map(function (t) { return '<button data-t="' + t[0] + '"' + (x.tipo === t[0] ? ' class="on"' : "") + (SUBIENDO ? " disabled" : "") + ">" + t[1] + "</button>"; }).join("") + '</div><div class="cprog" id="vb' + i + '"><i></i></div></div>';
  }).join("") + (VSEL.length ? '<div class="resumensel"><span>' + VSEL.length + " clip" + (VSEL.length === 1 ? "" : "s") + " · " + gbs(tot) + "</span><span>" + pl(VSEL.filter(function (x) { return x.tipo === "gancho"; }).length, "gancho", "ganchos") + " · " + pl(VSEL.filter(function (x) { return x.tipo === "cuerpo"; }).length, "cuerpo", "cuerpos") + "</span></div>" : "");
  $("#bSubir").disabled = !VSEL.length || SUBIENDO;
  $("#vDrop").style.display = SUBIENDO ? "none" : "";
}
$("#vSel").onclick = function (ev) {
  var b = ev.target.closest("button"); if (!b || SUBIENDO) return;
  if (b.dataset.q != null) { VSEL.splice(+b.dataset.q, 1); pintarSel(); return; }
  var c = b.closest(".cl"); if (b.dataset.t && c) { VSEL[+c.dataset.i].tipo = b.dataset.t; pintarSel(); }
};
function conTope(pr, ms) { return Promise.race([pr, new Promise(function (_, no) { setTimeout(function () { no(new Error("se cortó la conexión")); }, ms); })]); }
function reintentar(fn, n) { return fn().catch(function (e) { if (n <= 1) throw e; return new Promise(function (ok) { setTimeout(ok, 5000); }).then(function () { return reintentar(fn, n - 1); }); }); }
var WL = null; function despierto(si) { try { if (si && navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { WL = w; }).catch(function () {}); else if (!si && WL) { WL.release(); WL = null; } } catch (e) {} }
function subirClip(lote, i, x, parteTam) {
  var f = x.f, tipo = f.type || "video/mp4", base = "lote=" + lote + "&n=" + i, el = $("#vp" + i), bar = $("#vb" + i), mb = (f.size / 1048576).toFixed(0) + " MB";
  function marca(p, pc) { if (el) el.textContent = mb + " · " + p; if (bar) { bar.style.display = "block"; bar.firstChild.style.width = (pc == null ? 100 : pc) + "%"; bar.classList.toggle("ok", pc == null); } }
  if (f.size <= parteTam) { marca("subiendo...", 50); return reintentar(function () { return conTope(VAPI("subir-simple?" + base, f, "PUT", { "x-tipo": tipo }), 300000).then(function (r) { if (!r.ok) throw new Error(r.error || "error"); marca("subido"); }); }, 4); }
  return reintentar(function () { return conTope(VAPI("subir-inicio?" + base, {}, "POST", { "x-tipo": tipo }), 60000); }, 4).then(function (r) {
    if (!r.uploadId) throw new Error(r.error || "no se pudo empezar");
    var total = Math.ceil(f.size / parteTam), partes = [], k = 0;
    function sig() {
      if (k >= total) return reintentar(function () { return conTope(VAPI("subir-fin?" + base, { partes: partes }), 120000).then(function (z) { if (!z.ok) throw new Error(z.error || "error al cerrar"); marca("subido"); }); }, 4);
      var n = k + 1, trozo = f.slice(k * parteTam, Math.min(f.size, (k + 1) * parteTam));
      marca("subiendo " + Math.round((k / total) * 100) + "%", Math.max(4, Math.round((k / total) * 100)));
      return reintentar(function () { return conTope(VAPI("subir-parte?" + base + "&parte=" + n, trozo, "PUT"), 180000).then(function (p) { if (!p.etag) throw new Error(p.error || "parte fallida"); return p; }); }, 5).then(function (p) { partes.push(p); k++; return sig(); });
    }
    return sig();
  });
}
$("#bSubir").onclick = function () {
  if (!VSEL.length || SUBIENDO) return; SUBIENDO = true; despierto(true); pintarSel(); $("#vProg").textContent = "Preparando...";
  var lote;
  VAPI("lote-nuevo", { clips: VSEL.map(function (x) { return { nombre: x.f.name, tipo: x.tipo, bytes: x.f.size }; }) }).then(function (r) {
    if (!r.lote) throw new Error(r.error || "No se pudo crear el lote");
    lote = r.lote; var parte = (VEST && VEST.parte) || 20971520, i = 0;
    function sig() { if (i >= VSEL.length) return; var j = i++; $("#vProg").textContent = "Subiendo clip " + (j + 1) + " de " + VSEL.length + ". No cierres esta pantalla ni bloquees el celular."; return subirClip(lote, j, VSEL[j], parte).then(sig); }
    return sig();
  }).then(function () { return VAPI("lote-listo", { lote: lote }); }).then(function (r) {
    if (!r.ok) throw new Error(r.error || "error");
    SUBIENDO = false; despierto(false); VSEL = []; $("#vArch").value = ""; pintarSel(); $("#vProg").textContent = r.editor === "ya" ? "Listo. Ya se están editando: en 10 a 15 minutos te aviso por Telegram." : "Listo. Se editan en la próxima vuelta del editor y te aviso por Telegram."; cargarVideos();
  }).catch(function (e) {
    SUBIENDO = false; despierto(false); pintarSel(); $("#vProg").textContent = "Se cortó la subida (" + (e && e.message ? e.message : "error") + "). Lo que ya subió queda guardado: tocá Continuar en la lista de abajo y elegí los mismos archivos."; cargarVideos();
  });
};
var SEGUIR = null;
$("#vRes").onchange = function () {
  var l = SEGUIR, fs = [].slice.call(this.files || []); this.value = ""; if (!l || !fs.length) return;
  var falta = l.clips.filter(function (c) { return !c.subido; }), pares = [], no = [];
  falta.forEach(function (c) { var f = fs.filter(function (x) { return x.name === c.nombre; })[0]; if (f) pares.push({ c: c, f: f }); else no.push(c.nombre); });
  if (no.length) { $("#vProg").textContent = "Faltan estos archivos: " + no.join(", ") + ". Volvé a tocar Continuar y elegilos también."; return; }
  SUBIENDO = true; despierto(true); cargarVideos(); var parte = (VEST && VEST.parte) || 20971520, i = 0;
  function sig() { if (i >= pares.length) return; var p = pares[i++]; $("#vProg").textContent = "Subiendo " + p.c.nombre + " (" + i + " de " + pares.length + "). No cierres esta pantalla ni bloquees el celular."; return subirClip(l.id, p.c.n, { f: p.f, tipo: p.c.tipo }, parte).then(sig); }
  Promise.resolve().then(sig).then(function () { return VAPI("lote-listo", { lote: l.id }); }).then(function (r) {
    if (!r.ok) throw new Error(r.error || "error");
    SUBIENDO = false; despierto(false); $("#vProg").textContent = "Listo, se completó la subida. Te aviso por Telegram cuando estén editados."; cargarVideos();
  }).catch(function (e) { SUBIENDO = false; despierto(false); $("#vProg").textContent = "Se cortó otra vez (" + (e && e.message ? e.message : "error") + "). Podés tocar Continuar de nuevo."; cargarVideos(); });
};
var ESTL = { subiendo: "Subida sin terminar", en_cola: "En cola para editar", procesando: "Editando...", error: "Error" };
$("#vHorasBtn").onclick = function () {
  var h = prompt("¿A qué horas se publican los videos aprobados? Hasta 4, separadas por coma (ej: 12, 19 o 12, 16, 20)", (VEST && VEST.hora ? VEST.hora : "19").replace(/ y /g, ", "));
  if (h === null) return;
  VAPI("horas", { horas: h }).then(function (r) { if (r.error) { aviso(r.error); return; } aviso("Horarios: " + r.horas + " h"); cargarVideos(); });
};
function cargarVideos() {
  VAPI("estado").then(function (r) {
    VEST = r; if (r.hora) $("#vHoras").textContent = r.hora; if (r.error) { $("#vRev").innerHTML = '<div class="vacio">' + esc(r.error) + "</div>"; return; }
    var pc = Math.min(100, Math.round((r.usado / r.tope) * 100));
    $("#vEspacio").textContent = "Espacio: " + gbs(r.usado) + " de " + gbs(r.tope);
    $("#vBarra").className = "barra" + (pc < 70 ? " ok" : ""); $("#vBarra").firstChild.style.width = pc + "%";
    $("#vLotes").innerHTML = r.lotes.length ? r.lotes.map(function (l) { return '<div class="clip"><span>' + l.clips.length + " clips (" + l.clips.map(function (c) { return c.tipo; }).join(", ") + ') <span class="estado">' + hace(l.ts) + "</span>" + (l.error ? '<div class="estado" style="color:var(--rojo)">' + esc(l.error) + "</div>" : "") + '</span><span class="fila"><span class="pill' + (l.estado === "error" ? "" : " n") + '">' + (ESTL[l.estado] || l.estado) + "</span>" + (l.estado === "error" ? '<button class="btn p ch" data-retry="' + l.id + '">Reintentar</button>' : "") + (l.estado === "subiendo" && !SUBIENDO ? '<button class="btn p ch" data-seguir="' + l.id + '">Continuar (' + l.clips.filter(function (c) { return c.subido; }).length + " de " + l.clips.length + " subidos)</button>" : "") + (l.estado !== "procesando" ? '<button class="btn ch" data-cancel="' + l.id + '">Cancelar</button>' : "") + "</span></div>"; }).join("") : '<div class="vacio">Nada en edición.</div>';
    var rev = r.videos.filter(function (v) { return v.estado === "revision" || v.estado === "error"; });
    badge("#bVid", rev.length);
    var perm = r.videos.filter(function (v) { return v.estado === "error" && /instagram_business_content_publish/.test(v.error || ""); }).length;
    $("#vPermiso").style.display = perm ? "" : "none";
    $("#vPermiso").innerHTML = "<b>Para publicar falta un permiso.</b> developers.facebook.com → tu app → Casos de uso → Instagram → Personalizar → agregá <b>instagram_business_content_publish</b>. Generá un token nuevo y pegalo en Cloudflare → Workers → instagram → Settings → Variables and Secrets → IG_TOKEN. Después volvé a aprobar el video.";
    $("#vRev").innerHTML = rev.length ? rev.map(function (v) {
      return '<div class="vcard" data-id="' + v.id + '"><video controls playsinline preload="metadata" poster="/panel/api/videos/ver?q=portada&id=' + v.id + '" src="/panel/api/videos/ver?id=' + v.id + '"></video>' +
        '<div class="fila" style="justify-content:space-between"><b>' + esc(v.texto || "") + '</b><span class="estado">' + Math.round(v.duracion || 0) + " s</span></div>" +
        (v.estado === "error" ? '<div class="nota" style="margin:0">No se pudo publicar: ' + esc(v.error || "") + "</div>" : "") +
        '<label class="estado">Texto del posteo</label><textarea data-cap="1">' + esc(v.caption || "") + "</textarea>" +
        '<div class="fila"><button class="btn p ch" data-a="aprobar"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>Aprobar para las ' + r.hora + ' h</button><a class="btn ch" href="/panel/api/videos/bajar?id=' + v.id + '"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M4 15.5V18a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 18v-2.5"/></svg>Descargar</a><button class="btn ch" data-a="descartar">Descartar</button></div></div>';
    }).join("") : '<div class="vacio">No hay videos esperando revisión.</div>';
    var prox = r.videos.filter(function (v) { return ["aprobado", "publicando", "publicado"].indexOf(v.estado) >= 0; });
    $("#vProx").innerHTML = prox.length ? prox.map(function (v) {
      var est = v.estado === "aprobado" ? '<span class="pill n">Sale el ' + cuando(v.programado_ts) + "</span>" : v.estado === "publicando" ? '<span class="pill n">Publicando...</span>' : '<span class="pill pr">Publicado como reel de prueba</span>';
      return '<div class="clip" data-id="' + v.id + '"><span><b>' + esc(v.texto || "Video") + "</b> " + est + "</span><span class=\"fila\">" + (v.link ? '<a class="btn ch" target="_blank" rel="noopener" href="' + esc(v.link) + '">Ver en Instagram</a>' : "") + (!v.borrado ? '<a class="btn ch" href="/panel/api/videos/bajar?id=' + v.id + '">Descargar</a>' : "") + (v.estado === "aprobado" ? '<button class="btn ch" data-a="desaprobar">Frenar</button>' : "") + "</span></div>";
    }).join("") : '<div class="vacio">Nada programado todavía.</div>';
    clearTimeout(vTimer);
    if (r.lotes.some(function (l) { return l.estado === "en_cola" || l.estado === "procesando"; }) && $("#m-videos").style.display !== "none") vTimer = setTimeout(cargarVideos, 60000);
  }).catch(function () {});
}
$("#m-videos").onclick = function (ev) {
  var b = ev.target.closest("button"); if (!b) return;
  if (b.dataset.retry) { b.disabled = true; VAPI("lote-reintentar", { lote: b.dataset.retry }).then(function (r) { if (!r.ok) { b.disabled = false; return aviso(r.error || "No se pudo"); } aviso("Reintentando: en 10 a 15 minutos te aviso"); cargarVideos(); }); return; }
  if (b.dataset.seguir) { SEGUIR = (VEST.lotes || []).filter(function (l) { return l.id === b.dataset.seguir; })[0]; if (SEGUIR) $("#vRes").click(); return; }
  if (b.dataset.cancel) { if (!confirm("¿Cancelar este lote? Se borran los clips.")) return; VAPI("lote-cancelar", { lote: b.dataset.cancel }).then(cargarVideos); return; }
  var card = b.closest("[data-id]"); if (!card || !b.dataset.a) return;
  var ta = card.querySelector("textarea"), a = b.dataset.a;
  if (a === "descartar" && !confirm("¿Descartar este video? Se borra.")) return;
  b.disabled = true;
  VAPI(a, { id: card.dataset.id, caption: ta ? ta.value : undefined }).then(function (r) { if (!r.ok) { b.disabled = false; return aviso(r.error || "No se pudo"); } if (a === "aprobar") aviso("Programado: sale el " + cuando(r.programado_ts)); cargarVideos(); });
};
$("#m-videos").addEventListener("change", function (ev) { var t = ev.target; if (!t.dataset.cap) return; var card = t.closest("[data-id]"); VAPI("caption", { id: card.dataset.id, caption: t.value }).then(function (r) { if (r.ok) aviso("Texto guardado"); }); });
VAPI("estado").then(function (r) { if (r.videos) badge("#bVid", r.videos.filter(function (v) { return v.estado === "revision" || v.estado === "error"; }).length); }).catch(function () {});

cargarResumen();
api("dms").then(function (r) { badge("#bDmsMain", r.error ? 0 : r.dms.length); }).catch(function () {});
function desdeHash() { var h = location.hash.slice(1); modo(["resumen", "ideas", "dms", "videos", "reels", "agente", "contenido"].indexOf(h) >= 0 ? h : "resumen"); }
window.addEventListener("hashchange", desdeHash);
desdeHash();
</script></body></html>`;
