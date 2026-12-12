// Informe del domingo (semana.js): medición, metas propuestas, aprobación por una persona, cron y JS del panel. Correr desde cotizador/.
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import * as S from "../cotizador/src/semana.js";
import { prepararLector } from "../cotizador/src/lector.js";
import { prepararTablero, apiTablero } from "../cotizador/src/tablero.js";
import { ESQUEMA_IG } from "../cotizador/src/redes.js";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const db = new DatabaseSync(":memory:");
const st = (sql, b = []) => ({ bind: (...x) => st(sql, x), run: async () => db.prepare(sql).run(...b), first: async () => db.prepare(sql).get(...b) ?? null, all: async () => ({ results: db.prepare(sql).all(...b) }) });
const env = { DB: { prepare: (s) => st(s), batch: async (a) => { for (const x of a) await x.run(); } } };
const H = 3600e3, D = 24 * H;
const dom = Date.parse("2026-12-13T12:00:00Z");   // domingo 13/12, 9 h AR

chk("semana cerrada = domingo 6 a sábado 12", S.semanaCerrada(dom) === "2026-12-06");
chk("el sábado a la noche todavía es la anterior", S.semanaCerrada(Date.parse("2026-12-13T02:00:00Z")) === "2026-11-29");
chk("singular", S.singular("mallas") === "malla" && S.singular("relojes") === "reloj" && S.singular("parlantes") === "parlante");
const g = S.agruparPedidos([{ conv: "1", producto: "Mallas x 50" }, { conv: "2", producto: "malla dama" }, { conv: "3", producto: "zapatillas" }, { conv: "4", producto: "zapatillas urbanas" }, { conv: "5", producto: "zapatilla" }, { conv: "6", producto: "dron" }, { conv: "7", producto: "vapes" }, { conv: "8", producto: "vaper x100" }]);
chk("agrupa y ordena por personas", g.map((x) => x.producto + x.personas).join() === "zapatilla3,malla2");
const p = S.proponerMetas({ reels: 10, resp_min: 100, historias: 20, vistas_tt: null, ventas: 0 }, { historias: 28, vistas_tt: 500, reels: 10 });
chk("llegó: un paso más", p.reels.valor === 12);
chk("no llegó: se mantiene", p.historias.valor === 28);
chk("el tiempo de respuesta baja", p.resp_min.valor === 85);
chk("sin dato: mantiene la meta", p.vistas_tt.valor === 500);
chk("desde cero pide uno", p.ventas.valor === 1);
chk("sin dato ni meta: no propone", !("tiktoks" in p));

// Base vacía: nada se informa como cero
const vacio = await S.medirSemana(env, "2026-12-06", dom);
chk("sin tablas no rompe y no inventa ceros", ["resp_min", "chats_nuevos", "historias", "reels", "tiktoks", "pedidos"].every((k) => vacio.valores[k] === null));

await prepararLector(env); await prepararTablero(env); for (const q of ESQUEMA_IG) db.exec(q);
db.exec("CREATE TABLE ig_stories_pub (id TEXT PRIMARY KEY, ts INTEGER); CREATE TABLE obj_dia (dia TEXT, clave TEXT, valor INTEGER, PRIMARY KEY (dia, clave)); CREATE TABLE tt_posts (id TEXT PRIMARY KEY, ts INTEGER, link TEXT, texto TEXT, vistas INTEGER, completado REAL, tiempo_ms INTEGER)");
const ini = S.inicioSemana("2026-12-06"); let i = 0;
const conv = (c, producto, ts) => db.prepare("INSERT INTO w_conv (conv,nombre,grupo,primer_ts,ult_ts,ult_cliente_ts,producto) VALUES (?,?,0,?,?,?,?)").run(c, "Cliente " + c, ts, ts, ts, producto);
const msg = (c, yo, texto, ts) => db.prepare("INSERT INTO w_msg (id,conv,grupo,yo,texto,ts,hist,tipo) VALUES (?,?,0,?,?,?,0,'text')").run("m" + ++i, c, yo, texto, ts);
conv("111", "mallas", ini + 12 * H); conv("222", "malla nena", ini + 12 * H); conv("333", "zapatillas", ini + 13 * H);
msg("111", 0, "cuanto sale?", ini + 12 * H); msg("111", 1, "sale 10", ini + 12 * H + 10 * 60e3);
msg("222", 0, "precio?", ini + 12 * H); msg("222", 1, "sale 20", ini + 12 * H + 30 * 60e3);
msg("333", 0, "tenes stock?", ini + 13 * H);
msg("333", 0, "hola? precio?", ini + 7 * D + 2 * H);   // ya es domingo: no es de esta semana
db.prepare("INSERT INTO w_hito (id,conv,tipo,ts) VALUES ('a','111','cotizacion',?),('b','111','cotizacion',?)").run(ini + D, ini + 2 * D);
for (let d = 0; d < 7; d++) db.prepare("INSERT INTO obj_dia VALUES (?,?,?)").run(S.sumarDias("2026-12-06", d), "seg:total", 10);
db.prepare("INSERT INTO ig_stories_pub VALUES ('h0',?),('h1',?),('h2',?)").run(ini - 3 * D, ini + H, ini + D);
const reel = (id, ts, alcance, ms) => db.prepare("INSERT INTO ig_posts (id,ts,tipo,link,texto,alcance,tiempo_ms) VALUES (?,?,'REELS','https://instagram.com/r',?,?,?)").run(id, ts, "reel " + id, alcance, ms);
reel("r0", ini - 2 * D, 1000, 5000); reel("r1", ini + D, 1000, 6000); reel("r2", ini + 2 * D, 4000, 9000);
db.prepare("INSERT INTO tt_posts (id,ts,link,texto,vistas,completado) VALUES ('t1',?,'https://tiktok.com/x','tt',500,0.2)").run(ini + D);

let r = await S.medirSemana(env, "2026-12-06", dom), v = r.valores;
chk("mediana de respuesta", v.resp_min === 20);
chk("una consulta sin contestar; la del domingo no cuenta", v.sin_resp === 1);
chk("chats nuevos, cotizados sin repetir y seguimientos", v.chats_nuevos === 3 && v.cotizados === 1 && v.seguimientos === 70);
chk("historias y reels de la semana", v.historias === 2 && v.reels === 2 && v.alcance_ig === 2500 && v.visto_ig === 7.5);
chk("TikTok sin lectura = sin dato con aviso", v.tiktoks === null && r.avisos.some((x) => /TikTok sin datos/.test(x)));
const kv = (k, x) => db.prepare("INSERT OR REPLACE INTO kv (k,v) VALUES (?,?)").run(k, JSON.stringify(x));
kv("tt_ultimo", { ts: dom - H, videos: 0 });
chk("lectura vacía de TikTok no es cero", (await S.medirSemana(env, "2026-12-06", dom)).valores.tiktoks === null);
kv("tt_ultimo", { ts: dom - H, videos: 25 });
r = await S.medirSemana(env, "2026-12-06", dom);
chk("TikTok leído: videos, vistas y retención", r.valores.tiktoks === 1 && r.valores.vistas_tt === 500 && r.valores.retencion_tt === 20);
chk("lo más pedido", r.pedidos[0].producto === "malla" && r.pedidos[0].personas === 2);
chk("videos contra la mediana", r.videos.mejores[0].valor === 4000 && r.videos.mejores[0].veces === 4);
kv("lector_caidas", [{ desde: ini + D, hasta: ini + 2 * D }]);
chk("lector caído: avisa", (await S.medirSemana(env, "2026-12-06", dom)).caida === true);
kv("lector_caidas", []);

// Cron
const avisos = [], avisar = async (_, t) => avisos.push(t);
chk("no corre el sábado", (await S.cronSemana(env, dom - D, avisar)) === "" && !avisos.length);
chk("no corre antes de las 7", (await S.cronSemana(env, dom - 3 * H, avisar)) === "");
chk("se apaga con SEMANA=0", (await S.cronSemana({ ...env, SEMANA: "0" }, dom, avisar)) === "");
chk("si a las 9 no pudo, lo arma más tarde", (await S.cronSemana(env, dom + 3 * H, avisar, "https://x")) === "armado" && avisos.length === 1 && avisos[0].includes("06/12 al 12/12") && avisos[0].includes("https://x/panel#sem"));
chk("una sola vez", (await S.cronSemana(env, dom + 4 * H, avisar)) === "" && avisos.length === 1);

// Lo que hace la persona (fecha real: se usa la semana cerrada de hoy)
const sem = S.semanaCerrada(), url = new URL("https://x/panel/p/api/semana"), api = (b) => S.apiSemana(env, { method: "POST" }, url, b, "felipe");
chk("sin armar no se puede aprobar", !(await api({ accion: "aprobar", semana: sem })).ok);
chk("arma", (await api({ accion: "armar", semana: sem })).informe.estado === "borrador");
r = await api({ accion: "aprobar", semana: sem, metas: { reels: "20" }, analisis: { funciono: "corto", acciones: [] } });
chk("no aprueba sin análisis, pero guarda lo escrito", !r.ok && /qué no funcionó/.test(r.error) && (await S.verInforme(env, sem)).informe.metas.reels === 20);
chk("sigue en borrador", (await S.verInforme(env, sem)).informe.estado === "borrador");
chk("rechaza meta inválida", !(await api({ accion: "guardar", semana: sem, metas: { reels: "-3" } })).ok);
chk("rechaza una semana sin terminar", !(await api({ accion: "armar", semana: S.sumarDias(sem, 7) })).ok);
chk("rechaza una fecha que no es domingo", !(await api({ accion: "armar", semana: S.sumarDias(sem, -2) })).ok);
const completo = { accion: "aprobar", semana: sem, metas: { reels: "20", resp_min: "15,5" }, analisis: { funciono: "Los reels con precio a la vista", fallo: "Se contestó tarde el fin de semana", acciones: [{ que: "Guardia el sábado", quien: "Buko" }, { que: "" }], cupos: ["malla"] } };
await api({ ...completo, accion: "guardar" });
await api({ accion: "armar", semana: sem });
chk("volver a medir no pisa lo escrito", (await S.verInforme(env, sem)).informe.analisis.funciono === "Los reels con precio a la vista");
r = await api(completo);
chk("aprueba y queda quién", r.ok && r.informe.estado === "aprobado" && r.informe.quien === "felipe" && r.informe.metas.resp_min === 15.5 && r.informe.analisis.acciones.length === 1);
const mem = () => db.prepare("SELECT tipo, texto FROM ag_mem").all();
chk("los agentes lo reciben", mem().length === 1 && mem()[0].tipo === "decision" && /Guardia el sábado \(Buko\)/.test(mem()[0].texto) && /malla/.test(mem()[0].texto));
chk("aprobado no se edita", !(await api({ accion: "guardar", semana: sem })).ok);
chk("aprobado no se vuelve a medir", (await api({ accion: "armar", semana: sem })).informe.estado === "aprobado");
await api({ accion: "reabrir", semana: sem }); await api(completo);
chk("corregir no duplica la memoria", mem().length === 1);
const sig = S.sumarDias(sem, 7); await S.armarInforme(env, { semana: sig, ahora: S.inicioSemana(sig) + 7 * D + 12 * H });
const otro = (await S.verInforme(env, sig)).informe;
chk("la semana siguiente trae las metas y lo acordado", otro.filas.find((x) => x.k === "reels").meta === 20 && otro.acordado[0].que === "Guardia el sábado" && otro.fotoAntes);
await api({ accion: "reabrir", semana: sem });
chk("metas sin aprobar no valen", (await S.verInforme(env, sig)).informe.filas.find((x) => x.k === "reels").meta === null);
chk("ruta del panel", (await (await apiTablero(env, { method: "GET" }, new URL("https://x/panel/p/api/semana?s=" + sem), "felipe")).json()).semana === sem);

const src = fs.readFileSync("src/panel-p.js", "utf8"), k = src.indexOf("String.raw`") + 11, html = eval("String.raw`" + src.slice(k, src.lastIndexOf("`;")) + "`");
for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new Function(m[1]); chk("js compila", true); } catch (e) { chk("js: " + e.message, false); } }
chk("pestaña Semana", html.includes('data-v="sem">Semana') && html.includes('id="v-sem"'));
// Web (PostHog) cruzada con WhatsApp
{
  const d = S.cruzarDemanda([{ producto: "malla", personas: 3, ejemplos: ["mallas dama"] }], { busquedas: [{ que: "mallas", personas: 5 }, { que: "camiseta", personas: 4 }, { que: "vaper", personas: 9 }, { que: "va", personas: 2 }],
    productos: [{ que: "Mallas Retro y Billabong Importadas", personas: 6 }, { que: "Jordan Retro 4", personas: 1 }], clicsProducto: [{ que: "Jordan Retro 4", personas: 1 }] });
  const m = d.find((x) => x.producto === "malla");
  chk("cruce: WhatsApp, búsquedas y vistas del mismo producto en una fila", m && m.whatsapp === 3 && m.busquedas === 5 && m.vistas === 6 && d[0] === m);
  chk("cruce: lo que solo se busca en la web también aparece", d.some((x) => x.producto === "camiseta" && x.busquedas === 4 && x.whatsapp === 0));
  chk("cruce: lo prohibido y lo de un solo caso no aparecen", !d.some((x) => /vap/.test(x.producto)) && d.some((x) => x.producto === "jordan" && x.total === 2) && !d.some((x) => x.producto === "va"));
  chk("cruce: sin web queda lo de WhatsApp", S.cruzarDemanda([{ producto: "termo", personas: 2 }]).length === 1);
  const consultas = [], viejo = globalThis.fetch;
  globalThis.fetch = async (url, o) => { const q = JSON.parse(o.body).query; consultas.push(q.query || ""); if (/insights\//.test(url)) return new Response(JSON.stringify({ results: [] }));
    const s = q.query || ""; const r = /count\(DISTINCT if/.test(s) ? [[120, 30, 4, 1]] : /catalog_search/.test(s) ? [["mallas", 5]] : /catalog_filter/.test(s) ? [["Perfumes Arabes", 7]] : /\/producto\//.test(s) ? [["/producto/x", 6, "Mallas Retro | Te Importamos"]] : [];
    return new Response(JSON.stringify({ results: r })); };
  const envW = { ...env, POSTHOG_PERSONAL_KEY: "phx_x", POSTHOG_PROJECT_ID: "1" };
  const r = await S.medirSemana(envW, "2026-12-06", dom);
  globalThis.fetch = viejo;
  chk("web: visitantes, clics, carrito y compras", r.valores.visitantes_web === 120 && r.valores.clics_wa === 30 && r.valores.carrito_web === 4 && r.valores.compras_web === 1);
  chk("web: la semana con fechas fijas", consultas.some((s) => s.includes("toDateTime('2026-12-06 03:00:00', 'UTC')") && s.includes("toDateTime('2026-12-13 03:00:00', 'UTC')")));
  chk("web: categorías y búsquedas en el informe", r.web.categorias[0].que === "Perfumes Arabes" && r.web.busquedas[0].que === "mallas" && r.demanda.some((x) => x.producto === "malla" && x.busquedas === 5));
  { const { juntarTipeo } = await import("../cotizador/src/posthog.js"); const j = juntarTipeo([{ que: "perfumes ara", personas: 1 }, { que: "perfumes arabes", personas: 1 }, { que: "malla", personas: 2 }, { que: "a", personas: 1 }]).map((x) => x.que);
    chk("web: lo que se tipeó a medias no cuenta aparte", j.join() === "perfumes arabes,malla"); }
  chk("web: sin claves no hay dato, no cero", (await S.medirSemana(env, "2026-12-06", dom)).valores.visitantes_web === null);
  const p = fs.readFileSync("src/panel-p.js", "utf8");
  chk("panel: marcar para grupos y pasarlo al texto", /data-grupo/.test(p) && /Para mandar por los grupos/.test(p));
}
console.log(`sim-semana: ${ok} ok, ${mal} fallas`);
if (mal) process.exitCode = 1;
