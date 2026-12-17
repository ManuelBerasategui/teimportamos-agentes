// Medidores del panel (tiempo de respuesta, grupos, publicaciones, rendimiento), ideas virales cada 5 días y sync de DMs.
// Correr desde cotizador/: node ../tests/sim-medidores.mjs
import { DatabaseSync } from "node:sqlite";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const base = () => {
  const db = new DatabaseSync(":memory:");
  const stmt = (sql, b = []) => ({ bind: (...x) => stmt(sql, x), run: async () => { db.prepare(sql).run(...b); return {}; }, first: async () => db.prepare(sql).get(...b) ?? null, all: async () => ({ results: db.prepare(sql).all(...b) }) });
  return { db, env: { DB: { prepare: (s) => stmt(s), batch: async (a) => { for (const x of a) await x.run(); } } } };
};
const M = await import("../cotizador/src/medidores.js");
const L = await import("../cotizador/src/lector.js");

// ---------- Qué se mide ----------
for (const t of ["gracias", "dale, vemos y te digo", "ok perfecto", "👍", "Lo pienso y te aviso", "(sticker)", "paso momentaneamente", "Paso momentáneamente, gracias", "yo paso"]) chk("no se mide: " + t, M.pideRespuesta(t) === false);
for (const t of ["paso a buscarlo mañana, a que hora?", "te paso mi direccion y quiero 20", "cuanto sale?", "sisi mandame", "una consulta sobre precios", "quiero 50 unidades", "(audio)", "Mandame las fotos, gracias"]) chk("se mide: " + t, M.pideRespuesta(t) === true);
chk("'dale' contestando nuestra pregunta se mide", M.pideRespuesta("dale", "¿Te paso las fotos?") === true);

const { db, env } = base();
await L.prepararLector(env);
const ahora = Date.parse("2026-12-07T18:00:00Z"), H = 3600e3;
let i = 0;
const msg = (conv, yo, texto, ts, grupo = 0, re = null) => db.prepare("INSERT INTO w_msg (id,conv,grupo,yo,texto,ts,hist,tipo,re) VALUES (?,?,?,?,?,?,0,'text',?)").run(`wmw.1.${conv}.x.S${++i}`, conv, grupo, yo, texto, ts, re) && "S" + i;
msg("111", 0, "cuanto sale la malla?", ahora - 5 * H);
msg("111", 1, "Te voy a derivar con alguien del equipo", ahora - 5 * H + 1000);
msg("111", 1, "Bienvenido!! Gracias por escribir 🙌 ¿qué estás buscando?", ahora - 5 * H + 2000);   // bot: no cuenta
msg("111", 1, "sale 10", ahora - 5 * H + 10 * 60e3);
msg("111", 0, "gracias", ahora - 4 * H);
msg("222", 0, "gracias", ahora - 4 * H);
msg("222", 0, "sisi mandame", ahora - 3 * H);
msg("222", 1, "va", ahora - 1 * H);
msg("333", 0, "tenes stock?", ahora - 2 * H);
let r = (await M.respuestas(env, 7, ahora)).whatsapp;
chk("dos respuestas medidas", r.respondidas === 2);
chk("promedio 65 min", r.promedio === 65);
chk("rápida y lenta con su chat", r.rapida.conv === "111" && r.rapida.min === 10 && r.lenta.conv === "222" && r.lenta.min === 120);
chk("uno esperando", r.esperando === 1 && r.pendientes[0].conv === "333");
chk("horario: de 23:00 a 9:30 son 30 min", M.minutosEnHorario(Date.parse("2026-12-07T02:00:00Z"), Date.parse("2026-12-07T12:30:00Z")) === 30);

msg("444", 0, "mmm y las otras", ahora - 1 * H);
chk("la IA decide los dudosos", (await M.clasificarDudosos(env, async () => ({ r: [{ n: 1, espera: false }] }), ahora)) === 1);
chk("el dudoso descartado ya no figura esperando", (await M.respuestas(env, 7, ahora)).whatsapp.esperando === 1);

// ---------- Cupo de D1: leer solo lo reciente, nunca la tabla entera ----------
{
  const { medirSemana } = await import("../cotizador/src/semana.js"), vistas = [];
  const espia = { ...env, DB: { ...env.DB, prepare: (s) => { vistas.push(s); return env.DB.prepare(s); } } };
  await M.clasificarDudosos(espia, async () => ({ r: [] }), ahora);
  await medirSemana(espia, "2026-12-07", ahora);
  const q = vistas.filter((s) => /FROM w_msg m .*ORDER BY m\.conv, m\.ts/.test(s));
  const plan = (s) => db.prepare("EXPLAIN QUERY PLAN " + s).all(...Array((s.match(/\?/g) || []).length).fill(1)).map((x) => x.detail).join(" / ");
  chk("tiempos de respuesta y Semana usan el índice de privados", q.length === 2 && q.every((s) => /SEARCH m USING INDEX w_msg_priv/.test(plan(s))));
  const antes = JSON.stringify((await M.respuestas(env, 7, ahora)).whatsapp);
  db.exec("DROP INDEX w_msg_priv");
  chk("sin el índice da lo mismo", antes === JSON.stringify((await M.respuestas(env, 7, ahora)).whatsapp));
  db.exec("CREATE INDEX w_msg_priv ON w_msg(ts) WHERE grupo=0 AND hist=0");
}

// ---------- Grupos ----------
db.prepare("INSERT INTO w_conv (conv,nombre,grupo) VALUES ('g1@g.us','Mayoristas 1',1),('g2@g.us','Mayoristas 2',1)").run();
const s1 = msg("g1@g.us", 1, "Abrimos cupo de mallas deportivas", ahora - 20 * H, 1);
msg("g2@g.us", 1, "Abrimos cupo de mallas deportivas", ahora - 20 * H + 1000, 1);
msg("g1@g.us", 1, "Llegaron auriculares inalambricos", ahora - 19 * H, 1);
msg("555", 0, "precio por 20?", ahora - 18 * H, 0, s1);
msg("666", 0, "hola, por las mallas", ahora - 17 * H); db.prepare("INSERT INTO w_conv (conv,grupo,producto) VALUES ('666',0,'malla deportiva'),('777',0,'')").run();
msg("777", 0, "hola, tenes fotos de como serian?", ahora - 17 * H);
const g = await M.grupos(env, 7, ahora);
chk("2 mensajes distintos en 3 envíos", g.enviados === 2 && g.envios === 3 && g.porGrupo[0].n === 2);
const mallas = g.mensajes.find((m) => /mallas/.test(m.texto));
chk("respuesta citada y probable", mallas.respuestas.length === 2 && mallas.respuestas.some((x) => x.exacta && x.conv === "555") && mallas.respuestas.some((x) => !x.exacta && x.conv === "666"));
chk("el otro sin respuesta", g.contestados === 1);

// El lector guarda el mensaje citado
const envL = { ...env, LECTOR_TOKEN: "t" };
await L.rutaLector(envL, new Request("https://x/lector/whatsapp-web-webhook", { method: "POST", headers: { Authorization: "Bearer t" }, body: JSON.stringify({ messages: [{ external_id: "wmw.1.888.888.AAA", conversation_address: "888", sender_address: "5491100000888", timestamp: new Date().toISOString(), content: { type: "text", text: "info", re_message_id: "wmw.1.888.999.STZ" } }] }) }), new URL("https://x/lector/whatsapp-web-webhook"), { waitUntil() {} });
chk("guarda la cita", db.prepare("SELECT re FROM w_msg WHERE conv='888'").get()?.re === "STZ");

const vacio = base();
await vacio.env.DB.prepare("CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER)").run();
const p = await M.publicaciones(vacio.env), ren = await M.rendimiento(vacio.env);
chk("sin tablas no explota", p.dias.length === 14 && p.dias[0].historias === null && ren.instagram.ahora.videos === 0 && (await M.ideas(vacio.env)).lista.length === 0);

// ---------- Sync de Instagram: historial de DMs ----------
const S = await import("../instagram/src/sync.js");
const ig = base(); await S.prepararSync(ig.env);
const igApi = async (ruta) => ruta === "/me" ? { user_id: "9", username: "nos" } : { data: [{ id: "c1", participants: { data: [{ id: "9", username: "nos" }, { id: "5", username: "cli" }] }, messages: { data: [
  { id: "m2", from: { id: "9" }, message: "sale 10", created_time: new Date(ahora - H).toISOString() }, { id: "m1", from: { id: "5" }, message: "precio?", created_time: new Date(ahora - 2 * H).toISOString() }] } }] };
await S.syncDMs(ig.env, igApi);
const ri = (await M.respuestas(ig.env, 7, ahora)).instagram;
chk("DMs: mide con el historial", ri.respondidas === 1 && ri.promedio === 60 && ri.rapida.nombre === "cli");

// ---------- Ideas virales ----------
const I = await import("../buscador/src/ideas.js");
const v = base(); await v.env.DB.prepare("CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER)").run();
const iso = (d) => new Date(ahora - d * 24 * H).toISOString();
const tt = (id, autor, vistas, dias = 3, tag = "ropachina") => ({ id, createTimeISO: iso(dias), playCount: vistas, shareCount: 900, collectCount: 500, text: "video " + id, authorMeta: { name: autor, fans: 1000 }, searchHashtag: { name: tag } });
const lanzados = [];
const datos = {
  d0: [tt("1", "ana", 400000), tt("2", "vieja", 900000, 60), tt("3", "poco", 800)],
  d1: [{ shortCode: "AbC", ownerUsername: "beto", timestamp: iso(2), videoPlayCount: 120000, caption: "importar con Claude" }],
  d2: Array.from({ length: 8 }, (_, k) => tt("p" + k, "ana", 10000, 10 + k)),
  d3: Array.from({ length: 8 }, (_, k) => ({ shortCode: "q" + k, ownerUsername: "beto", timestamp: iso(10 + k), videoPlayCount: 100000 })),
};
const apify = async (_e, ruta, o) => {
  if (ruta.includes("/runs?")) { lanzados.push({ ruta, input: JSON.parse(o.body) }); return { ok: true, j: { data: { id: "r" + (lanzados.length - 1) } } }; }
  const run = ruta.match(/actor-runs\/r(\d+)/); if (run) return { ok: true, j: { data: { status: "SUCCEEDED", usageTotalUsd: 0.1, defaultDatasetId: "d" + run[1] } } };
  return { ok: true, j: datos[ruta.match(/datasets\/(d\d)/)[1]] };
};
const op = { apify, gastoMes: async () => 0, topeMes: 4.5, iaJSON: async () => ({ r: [{ n: 1, angulo: "Contalo en primera persona" }] }), ahora };
v.env.APIFY_TOKEN = "x";
await I.vueltaIdeas(v.env, op);
chk("barrida: un lector de TikTok y uno de Instagram con tope de gasto", lanzados.length === 2 && lanzados.every((l) => l.ruta.includes("maxTotalChargeUsd=0.5")) && lanzados[0].input.hashtags.length === 4 && lanzados[1].input.hashtags.length === 2);
await I.vueltaIdeas(v.env, op); await I.vueltaIdeas(v.env, op);
const filas = v.db.prepare("SELECT * FROM ideas_virales").all();
chk("confirma contra la mediana y descarta lo normal de la cuenta", filas.length === 1 && filas[0].autor === "ana" && filas[0].confirmado === 1 && filas[0].veces === 40);
chk("link directo y ángulo", /^https:\/\/www\.tiktok\.com\/@ana\/video\/1$/.test(filas[0].link) && filas[0].angulo === "Contalo en primera persona");
chk("gasto sumado al tope del mes", Math.abs(+v.db.prepare("SELECT v FROM kv WHERE k='tt_costo:2026-12'").get().v - 0.4) < 1e-9);
const n0 = lanzados.length;
await I.vueltaIdeas(v.env, { ...op, ahora: ahora + 4 * 24 * H });
chk("antes de 5 días no corre", lanzados.length === n0);
await I.vueltaIdeas(v.env, { ...op, ahora: ahora + 5 * 24 * H });
chk("a los 5 días corre con otros hashtags", lanzados.length === n0 + 2 && lanzados[n0].input.hashtags[0] !== lanzados[0].input.hashtags[0]);
const t = base(); await t.env.DB.prepare("CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER)").run(); t.env.APIFY_TOKEN = "x";
const n1 = lanzados.length;
await I.vueltaIdeas(t.env, { ...op, gastoMes: async () => 4.4 });
chk("sin presupuesto no lanza", lanzados.length === n1);

await M.apiMedidores(vacio.env, "ideas", new URL("https://x/"), { accion: "cargar", semana: "2026-12-07", notas: "avión", ideas: [{ n: 1, titulo: "Idea", link: "https://x/v" }, { n: 2, titulo: "link raro", link: "javascript:alert(1)" }] });
const sem = await M.ideas(vacio.env, "2026-12-06");
chk("referencias por semana de domingo a sábado", sem.semana === "2026-12-06" && sem.refs.length === 1 && sem.notas === "avión" && (await M.ideas(vacio.env, "2020-01-01")).semanas.includes("2026-12-06"));

// ---------- La pantalla ----------
const { PANEL_P } = await import("../cotizador/src/panel-p.js");
let js = true; try { for (const m of PANEL_P.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(m[1]); } catch (e) { js = e.message; }
chk("el JavaScript del panel compila " + js, js === true);

console.log(`sim-medidores: ${ok} ok, ${mal} fallas`);
process.exit(mal ? 1 : 0);
