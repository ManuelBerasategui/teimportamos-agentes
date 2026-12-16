// Informe del domingo automático (informe-auto.js): la IA analiza, el código la controla, sale por Telegram y los objetivos se cambian desde ahí. Correr desde cotizador/.
import { DatabaseSync } from "node:sqlite";
import * as S from "../cotizador/src/semana.js";
import * as I from "../cotizador/src/informe-auto.js";
import * as A from "../cotizador/src/asistente.js";
import { prepararLector } from "../cotizador/src/lector.js";
import { prepararTablero, apiTablero } from "../cotizador/src/tablero.js";
import { ESQUEMA_IG } from "../cotizador/src/redes.js";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const H = 3600e3, D = 24 * H, dom = Date.parse("2026-12-13T10:00:00Z"), SEM = "2026-12-06";   // domingo 13/12, 7 h AR
const db0 = new DatabaseSync(":memory:");   // una sola base: los módulos recuerdan que ya crearon sus tablas. Cada caso la vacía
async function base() {
  const db = db0; for (const x of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()) db.exec(`DELETE FROM "${x.name}"`);
  const st = (sql, b = []) => ({ bind: (...x) => st(sql, x), run: async () => db.prepare(sql).run(...b), first: async () => db.prepare(sql).get(...b) ?? null, all: async () => ({ results: db.prepare(sql).all(...b) }) });
  const env = { DB: { prepare: (s) => st(s), batch: async (a) => { for (const x of a) await x.run(); } }, TELEGRAM_TOKEN: "t" };
  await prepararLector(env); await prepararTablero(env); for (const q of ESQUEMA_IG) try { db.exec(q); } catch {}
  for (const [k, v] of [["telegram_chat", "100"], ["telegram_chat:juan", "200"]]) db.prepare("INSERT INTO kv (k,v) VALUES (?,?)").run(k, v);
  const ini = S.inicioSemana(SEM), ch = (conv, producto, ts) => { db.prepare("INSERT INTO w_conv (conv,nombre,grupo,producto,primer_ts,ult_cliente_ts) VALUES (?,?,0,?,?,?)").run(conv, conv, producto, ts, ts); db.prepare("INSERT INTO w_msg (id,conv,grupo,yo,texto,ts,hist,tipo) VALUES (?,?,0,0,?,?,0,'text')").run("m" + conv, conv, "precio?", ts); };
  for (let k = 0; k < 14; k++) ch("5491" + k, k < 9 ? "mallas" : "termos", ini + D);
  for (let k = 0; k < 12; k++) ch("5492" + k, "x", ini - 3 * D);
  for (let k = 0; k < 11; k++) db.prepare("INSERT INTO ig_posts (id,tipo,ts,alcance) VALUES (?,'REELS',?,1000)").run("r" + k, k < 8 ? ini + D + k : ini - 3 * D + k);
  return { db, env };
}
let tg = [], falla = false; globalThis.fetch = async (u, o) => { const m = String(u).split("/").pop(), b = o?.body ? JSON.parse(o.body) : {}; if (!String(u).includes("api.telegram.org")) return new Response("{}"); tg.push({ m, ...b }); return Response.json({ ok: !falla, result: m === "getWebhookInfo" ? { url: "" } : m === "getMe" ? { username: "ti_bot" } : {} }); };
const msgs = () => tg.filter((x) => x.m === "sendMessage");
const buena = { funciono: "Entraron 14 chats nuevos contra 12 de la semana anterior", fallo: "No hubo ventas cargadas en la semana", acciones: [{ que: "Grabar 2 reels de mallas", area: "redes" }, { que: "Contestar primero a los que pidieron mallas", area: "ventas" }], cupos: ["Malla", "drones"], grupos: ["termo"], metas: { reels: 9, ventas: 5000, resp_min: 3 } };

// 1) Sale solo el domingo a las 7
let { db, env } = await base(), prompts = [], ia = async (_e, p) => { prompts.push(p); return buena; };
const kv = (k) => db.prepare("SELECT v FROM kv WHERE k=?").get(k)?.v;
chk("el sábado no sale", (await S.cronSemana(env, dom - D, ia, "https://x")) === "" && !tg.length);
chk("antes de las 7 no sale", (await S.cronSemana(env, dom - H, ia, "https://x")) === "");
chk("se apaga con SEMANA=0", (await S.cronSemana({ ...env, SEMANA: "0" }, dom, ia)) === "");
const r1 = await S.cronSemana(env, dom, ia, "https://x"), inf = (await S.verInforme(env, SEM, dom)).informe;
chk("domingo a las 7: analizado, aprobado y mandado", r1 === "enviado" && inf.estado === "aprobado" && inf.quien === "Automático");
chk("le llega al chat general con números, análisis y link", msgs()[0].chat_id === "100" && /SEMANA DEL 06\/12 al 12\/12/.test(msgs()[0].text) && /14 chats nuevos/.test(msgs()[0].text) && /Chats nuevos: 14 \(antes 12\)/.test(msgs()[0].text) && msgs()[0].text.includes("https://x/panel#sem"));
chk("cupos y grupos solo de lo que pidió la gente", inf.analisis.cupos.join() === "malla" && inf.analisis.grupos.join() === "termo");
chk("la meta razonable de la IA vale y la disparatada no", inf.metas.reels === 9 && inf.metas.ventas < 10);
chk("lo que solo se compara no lleva meta", !("resp_min" in inf.metas) && !("chats_nuevos" in inf.metas));
const mem = () => db.prepare("SELECT tipo, texto FROM ag_mem").all();
chk("los agentes lo reciben, aclarando que es automático", mem().length === 1 && mem()[0].tipo === "aprendizaje" && /no es una orden del dueño/.test(mem()[0].texto) && /grupos esta semana: termo/.test(mem()[0].texto));
chk("los objetivos van aparte con botones", msgs().slice(1).every((x) => x.reply_markup && /Objetivos de/.test(x.text)) && msgs().some((x) => /Redes/.test(x.text)));
chk("los botones entran en el límite de Telegram", msgs().flatMap((x) => x.reply_markup?.inline_keyboard.flat() || []).every((b) => Buffer.byteLength(b.callback_data) <= 64));
chk("deja el bot escuchando los botones", tg.some((x) => x.m === "setWebhook" && x.allowed_updates.includes("callback_query")));
const n = tg.length;
chk("una sola vez", (await S.cronSemana(env, dom + H, ia, "https://x")) === "" && (await S.cronSemana(env, dom + D, ia, "https://x")) === "" && tg.length === n);

// 2) Objetivos desde Telegram
const sec = await A.secretoTG(env), tocar = async (data, chat = 100) => { tg = []; await A.rutaTelegram(env, { json: async () => ({ callback_query: { id: "c", data, message: { message_id: 7, chat: { id: chat }, text: "x" } } }), headers: { get: () => sec } }, new URL("https://x/tg/" + sec), { waitUntil() {} }, ia); };
const escribir = async (text, chat = 100) => { tg = []; await A.rutaTelegram(env, { json: async () => ({ message: { chat: { id: chat }, text } }), headers: { get: () => sec } }, new URL("https://x/tg/" + sec), { waitUntil() {} }, ia); return msgs().map((x) => x.text).join("\n"); };
const meta = (k) => JSON.parse(db.prepare("SELECT metas FROM sem_inf WHERE semana=?").get(SEM).metas)[k];
await tocar(`sem:m:${SEM}:reels:+`); chk("➕ sube el objetivo y actualiza el mensaje", meta("reels") === 10 && tg.some((x) => x.m === "editMessageText" && /Reels: 10/.test(JSON.stringify(x.reply_markup))));
await tocar(`sem:m:${SEM}:reels:-`); chk("➖ lo baja", meta("reels") === 9);
await tocar(`sem:m:${SEM}:reels:+`, 999); chk("un chat desconocido no cambia nada", meta("reels") === 9);
await tocar("sem:m:2026-11-29:reels:+"); chk("los botones de otra semana no cambian nada", meta("reels") === 9 && /otra semana/.test(tg[0].text));
await tocar(`sem:m:${SEM}:resp_min:+`); chk("una clave que no es objetivo no entra", meta("resp_min") === undefined);
chk("escribiendo el objetivo", /Reels|reels: 15/.test(await escribir("objetivo reels 15")) && meta("reels") === 15);
await escribir("Objetivo alcance por reel 12.500"); chk("con varias palabras y miles", meta("alcance_ig") === 12500);
chk("si no entiende, explica cómo", /Escribilo así/.test(await escribir("objetivo tiempo 5")) && meta("reels") === 15);
chk("pide el informe cuando quiere", /SEMANA DEL/.test(await escribir("informe")) && /Objetivos de Redes/.test(await escribir("objetivos")));
chk("por ahora todo va al predeterminado, sin botón de encargados", !tg.some((x) => /quién los lleva/.test(JSON.stringify(x))) && msgs().every((x) => String(x.chat_id) === "100"));
db.prepare("INSERT INTO kv (k,v) VALUES ('area_resp:redes','juan')").run(); await escribir("objetivos"); chk("aunque haya un encargado guardado", !/a cargo de/.test(JSON.stringify(tg))); db.prepare("DELETE FROM kv WHERE k='area_resp:redes'").run();
await tocar(`sem:a:${SEM}:redes:juan`); chk("apagado no asigna a nadie", !kv("area_resp:redes"));
I.ENCARGADOS.activo = true;
await tocar(`sem:q:${SEM}:redes`); chk("muestra quién puede llevar el área", tg.some((x) => x.m === "editMessageText" && JSON.stringify(x.reply_markup).includes(`sem:a:${SEM}:redes:juan`)));
await tocar(`sem:a:${SEM}:redes:juan`); chk("la persona elegida los recibe", kv("area_resp:redes") === "juan" && msgs().some((x) => x.chat_id === "200" && /a cargo de Redes/.test(x.text)));
tg = []; const sig = S.sumarDias(SEM, 7); await S.cronSemana(env, dom + 7 * D + H, ia, "https://x");
chk("la semana siguiente: redes a su encargado y el resto al general", msgs().some((x) => x.chat_id === "200" && /Objetivos de Redes/.test(x.text)) && !msgs().some((x) => x.chat_id === "100" && /Objetivos de Redes/.test(x.text)) && msgs().filter((x) => /^📊/.test(x.text)).length === 2);
chk("compara contra el objetivo cambiado en Telegram", (await S.verInforme(env, sig, dom + 7 * D)).informe.filas.find((x) => x.k === "reels").meta === 15);

// Primer envío real: la semana anterior quedó sin mandar y sirve de referencia
I.ENCARGADOS.activo = false;
({ db, env } = await base()); tg = []; const ref = S.sumarDias(SEM, 7), t0 = S.inicioSemana(ref) + D;
for (let k = 0; k < 4; k++) db.prepare("INSERT INTO ig_posts (id,tipo,ts,alcance) VALUES (?,'REELS',?,1000)").run("n" + k, t0 + k);
chk("a mitad de semana no manda nada", (await S.cronSemana(env, dom + 3 * D, ia, "https://x")) === "" && !msgs().length);
await S.cronSemana(env, dom + 7 * D + H, ia, "https://x");
chk("el domingo manda solo el de esa semana, comparado con la anterior", msgs().filter((x) => /^📊/.test(x.text)).length === 1 && /13\/12 al 19\/12/.test(msgs()[0].text) && /Reels en Instagram: 4 \(antes 8\)/.test(msgs()[0].text) && msgs().every((x) => x.chat_id === "100"));

// A mano desde el panel: conectarse y mandarlo ya a todos
({ db, env } = await base()); tg = []; const panel = async (b, q = "felipe") => (await apiTablero(env, { method: "POST", json: async () => b }, new URL("https://x/panel/p/api/semana"), q, ia)).json();
const lk = await panel({ accion: "conectar" }), cod = lk.url.split("start=")[1];
chk("link propio para conectarse", /^https:\/\/t\.me\/ti_bot\?start=[0-9a-f]{24}$/.test(lk.url));
await escribir("/start " + "0".repeat(24), 300); chk("un código inventado no conecta", !kv("telegram_chat:felipe"));
await escribir("/start " + cod, 300); chk("el código conecta a quien lo pidió", String(kv("telegram_chat:felipe")) === "300" && /Listo felipe/.test(msgs()[0].text) && !kv("tg_codigo:" + cod));
await escribir("/start " + cod, 400); chk("el código sirve una sola vez", String(kv("telegram_chat:felipe")) === "300");
tg = []; const pv = await panel({ accion: "publicar", semana: SEM });
chk("a mano le llega a todos los conectados", pv.ok && pv.chats === 3 && ["100", "200", "300"].every((c) => msgs().filter((x) => String(x.chat_id) === c && /^📊/.test(x.text)).length === 1));
tg = []; await S.cronSemana(env, dom + 7 * D + H, ia, "https://x");
chk("y el domingo sale igual el de la semana nueva, al predeterminado", msgs().length > 0 && /13\/12 al 19\/12/.test(msgs()[0].text) && msgs().every((x) => x.chat_id === "100"));

// 3) La IA controlada
({ db, env } = await base()); tg = []; prompts = []; let v = 0;
ia = async (_e, p) => { prompts.push(p); return ++v === 1 ? { ...buena, funciono: "Las ventas crecieron un 340% gracias a los reels" } : buena; };
await S.cronSemana(env, dom, ia, "https://x"); chk("si inventa un número se le pide de nuevo", prompts.length === 2 && /340/.test(prompts[1]) && /14 chats nuevos/.test(msgs()[0].text) && !/340/.test(msgs()[0].text));
({ db, env } = await base()); tg = []; ia = async () => ({ ...buena, fallo: "Se perdieron 77 clientes por demora" });
chk("si insiste, a las 7 espera", (await S.cronSemana(env, dom, ia, "https://x")) === "espera a la IA" && !msgs().length);
chk("y a las 8 sale igual con los números reales", (await S.cronSemana(env, dom + H, ia, "https://x")) === "enviado" && !/77 clientes/.test(msgs()[0].text) && /La IA no respondió/.test(msgs()[0].text) && /malla/.test(msgs()[0].text));
({ db, env } = await base()); tg = []; falla = true; ia = async () => buena;
const f1 = await S.cronSemana(env, dom, ia, "https://x"); falla = false; tg = [];
chk("si Telegram falla, reintenta y no lo pierde", /no pudo/.test(f1) && (await S.cronSemana(env, dom + H, ia, "https://x")) === "enviado" && msgs().length >= 1);
({ db, env } = await base()); tg = []; await S.armarInforme(env, { semana: SEM, ahora: dom });
db.prepare("UPDATE sem_inf SET analisis=?, quien='felipe'").run(JSON.stringify({ funciono: "Lo escribió una persona del equipo", fallo: "También lo escribió una persona", acciones: [], cupos: ["termo"] }));
await S.cronSemana(env, dom, ia, "https://x"); chk("lo que escribió una persona no se pisa", /Lo escribió una persona/.test(msgs()[0].text) && /cupos: termo/.test(msgs()[0].text));
tg = []; const r = await (await apiTablero(env, { method: "POST", json: async () => ({ accion: "publicar", semana: SEM }) }, new URL("https://x/panel/p/api/semana"), "felipe", ia)).json(); chk("desde el panel se puede mandar de nuevo", r.ok && msgs().length >= 1);
chk("números con miles, coma y fechas", !I.inventados("1.250 vistas, 15,5 min, 3 reels, semana del 06/12", { a: 1250, b: 15.5, s: "06/12" }).length && I.inventados("subió 23%", { a: 5 }).join() === "23");
chk("el mensaje entra en Telegram", I.textoInforme({ ...inf, avisos: Array(80).fill("un aviso bastante largo para llenar el mensaje entero") }, { cerradas: [], enCurso: "" }, "https://x").length <= 4000);

// 4) "mostrame los chats cotizados"
({ db, env } = await base()); tg = []; ia = async () => buena; const i0 = S.inicioSemana(SEM);
const cot = (id, conv, ts, dato) => db.prepare("INSERT INTO w_hito (id,conv,tipo,ts,dato) VALUES (?,?,'cotizacion',?,?)").run(id, conv, ts, dato);
db.prepare("INSERT INTO w_conv (conv,nombre,grupo) VALUES ('5491122223333','Carla',0)").run();
cot("q1", "5491122223333", i0 + D + H, "100 mallas"); cot("q2", "5491122223333", i0 + 2 * D, "50 termos"); cot("q3", "5491144445555", i0 + 3 * D, "drones"); cot("q4", "5491166667777", i0 - H, "de otra semana"); cot("q5", "5491188889999", i0 + 7 * D + H, "semana siguiente");
db.prepare("INSERT INTO kv (k,v) VALUES ('lector_caidas',?)").run(JSON.stringify([{ desde: i0 + D + 5 * H, hasta: i0 + 3 * D }]));
await S.cronSemana(env, dom, ia, "https://x");
chk("el informe avisa cómo ver la lista", /escribí "chats cotizados"/.test(msgs()[0].text));
const lst = await escribir("Mostrame los chats cotizados");
chk("lista los mismos que contó el informe", (await S.verInforme(env, SEM, dom)).informe.filas.find((x) => x.k === "cotizados").valor === 2 && /\n2 chats\./.test(lst) && !/El informe contó/.test(lst) && !/otra semana|semana siguiente/.test(lst));
chk("cada uno con nombre, número y producto, sin repetir", /1\. Carla \(\+5491122223333\) · 100 mallas · 2 cotizaciones/.test(lst) && /2\. \+5491144445555 · drones/.test(lst));
chk("dice qué días leyó y cuáles no", /Lunes 07\/12: 🟠 lector caído parte del día, 14 chats leídos/.test(lst) && /Domingo 06\/12: 🔴 no se leyó/.test(lst) && /pueden faltar/.test(lst));
chk("se puede pedir de varias formas", (await Promise.all(["chats cotizados", "cotizaciones", "pasame la lista de cotizaciones que tuvo en cuenta para hacer el analisis", "mostrame los chats que se cotizaron", "mostrame las cotizaciones del informe"].map((x) => I.chatsCotizados(env, x)))).every((x) => x?.length));
chk("una tarea no dispara la lista", (await Promise.all(["hacer las cotizaciones de juan", "mandar cotizaciones a los clientes", "cotizaciones de zapatillas para maria"].map((x) => I.chatsCotizados(env, x)))).every((x) => x === null));
chk("la semana en curso", /semana en curso/.test((await I.chatsCotizados(env, "chats cotizados esta semana", i0 + 8 * D)).join()) && /semana siguiente/.test((await I.chatsCotizados(env, "chats cotizados esta semana", i0 + 8 * D)).join()));
chk("un desconocido no la ve", !/Carla/.test(await escribir("mostrame los chats cotizados", 999)));
for (let k = 0; k < 120; k++) cot("z" + k, "54933000" + (10000 + k), i0 + 4 * D + k, "producto con un nombre bastante largo para llenar el mensaje entero");
const largo = await I.chatsCotizados(env, "chats cotizados", dom);
chk("si es larga la parte sin perder ninguno y avisa que cambió", largo.length > 1 && largo.every((x) => x.length <= 4000) && /\n122\. /.test(largo.join("\n")) && /El informe contó 2/.test(largo[0]));
console.log(`sim-informe-auto: ${ok} ok, ${mal} fallas`);
if (mal) process.exitCode = 1;
