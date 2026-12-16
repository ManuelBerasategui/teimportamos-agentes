// Anuncio ganador cada 2 días (anuncios.js): avisos, respuestas, carga, historial y resultado. Correr desde cotizador/.
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import * as A from "../cotizador/src/anuncios.js";
import { prepararLector } from "../cotizador/src/lector.js";
import { apiTablero } from "../cotizador/src/tablero.js";
import { medirSemana } from "../cotizador/src/semana.js";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const db = new DatabaseSync(":memory:");
const st = (sql, b = []) => ({ bind: (...x) => st(sql, x), run: async () => db.prepare(sql).run(...b), first: async () => db.prepare(sql).get(...b) ?? null, all: async () => ({ results: db.prepare(sql).all(...b) }) });
const env = { TELEGRAM_TOKEN: "t", DB: { prepare: (s) => st(s), batch: async (a) => { for (const x of a) await x.run(); } } };
let tg = [], anda = true; globalThis.fetch = async (u, o) => { tg.push({ u, ...JSON.parse(o.body) }); if (!anda) throw new Error("sin red"); return { ok: true }; };
const H = 3600e3, D = 24 * H, ar = (dia, h, m = 0) => Date.parse(`${dia}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00-03:00`);
await prepararLector(env);
const kv = (k, v) => db.prepare("INSERT OR REPLACE INTO kv (k,v) VALUES (?,?)").run(k, v);
const T1 = ["2026-12-13", "2026-12-14"].find(A.tocaHoy), mas = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * D).toISOString().slice(0, 10), T2 = mas(T1, 2), T3 = mas(T1, 4), T4 = mas(T1, 6);
const api = (b, t = ar(T1, 12), q = "felipe") => A.apiAnuncios(env, { method: "POST" }, b, q, t);

chk("día por medio, también al cambiar de mes y de año", A.tocaHoy("2026-12-31") !== A.tocaHoy("2027-01-01") && A.tocaHoy("2026-12-31") === A.tocaHoy("2027-01-02"));
chk("el turno dura hasta el día siguiente", A.turnoActual(ar(T1, 23, 50)) === T1 && A.turnoActual(ar(mas(T1, 1), 15)) === T1);

// Avisos
kv("telegram_chat", "100");
const cron = (dia, h, m = 0, e = env) => A.cronAnuncios(e, ar(dia, h, m), "https://x");
chk("antes de las 10 no", (await cron(T1, 9, 50)) === "" && !tg.length);
chk("el otro día no", (await cron(mas(T1, 1), 10)) === "");
chk("apagado con ANUNCIOS=0", (await cron(T1, 10, 0, { ...env, ANUNCIOS: "0" })) === "");
chk("pregunta a las 10", (await cron(T1, 10)) === "preguntó" && tg.length === 1 && /¿Buscaste\? ¿Encontraste\?/.test(tg[0].text) && tg[0].text.includes("https://x/panel#anu") && tg[0].chat_id === "100");
chk("una sola vez", (await cron(T1, 10, 10)) === "" && (await cron(T1, 19, 50)) === "" && tg.length === 1);
chk("a las 20 insiste", (await cron(T1, 20)) === "insistió" && /todavía no respondiste/.test(tg[1].text));
chk("y no insiste más", (await cron(T1, 21)) === "" && tg.length === 2);
let v = await A.verAnuncios(env, "felipe", ar(T1, 22));
chk("el turno abierto no cuenta como sin respuesta", v.cuenta.sin_respuesta === 0 && v.actual.estado === "sin_respuesta");
chk("sugiere ropa primero, Argentina incluida", v.buscar[0] === "zapatillas" && v.buscar.includes("mallas") && v.paises.AR === "Argentina");

// A quién le pregunta
await api({ accion: "responsable" }); kv("telegram_chat:felipe", "200"); tg = [];
await cron(T2, 10); chk("le pregunta al responsable", tg.length === 1 && tg[0].chat_id === "200");
v = await A.verAnuncios(env, "felipe", ar(T2, 11));
chk("el turno anterior quedó sin respuesta", v.cuenta.sin_respuesta === 1 && v.avisos.mio && v.responsable === "felipe");

// Responder
chk("'no encontré' pide contar qué se buscó", !(await api({ accion: "responder", estado: "no_encontre" }, ar(T2, 12))).ok);
chk("rechaza otra respuesta", !(await api({ accion: "responder", estado: "encontre" }, ar(T2, 12))).ok);
v = await api({ accion: "responder", estado: "no_encontre", nota: "busqué jeans, todos nuevos" }, ar(T2, 12));
chk("queda anotado", v.ok && v.actual.estado === "no_encontre" && v.cuenta.no_encontre === 1);
tg = []; chk("si respondió no insiste", (await cron(T2, 20)) === "" && !tg.length);

// Cargar
const bueno = { accion: "cargar", link: "https://www.facebook.com/ads/library/?id=123456&country=AR", producto: "Malla con control", anunciante: "Marca X", pais: "AR", activo_desde: mas(T3, -45), versiones: "6", gancho: "La prueba mojada a cámara", porque: "Lleva 45 días y muestra la duda que todos tienen", idea: "Hacerlo con la Billabong" };
const en3 = ar(T3, 12);
for (const [n, c] of [["link", { link: "https://malo.com/ads/library/?id=1" }], ["link sin anuncio", { link: "https://www.facebook.com/ads/library/?q=mallas" }], ["gancho", { gancho: "" }], ["porqué", { porque: "lindo" }], ["fecha futura", { activo_desde: "2030-01-01" }], ["versiones", { versiones: "-2" }]]) chk("rechaza sin " + n, !(await api({ ...bueno, ...c }, en3)).ok);
chk("nada salió por Telegram", !tg.length);
v = await api(bueno, en3);
chk("carga el ganador y cierra el turno", v.ok && v.actual.estado === "encontre" && v.ganadores[0].link === "https://www.facebook.com/ads/library/?id=123456");
chk("sale a todos los conectados, una vez a cada uno", v.enviados === 2 && tg.map((x) => x.chat_id).sort().join() === "100,200" && /Señales: 45 días activo, 6 versiones/.test(tg[0].text) && /lo encontró felipe/.test(tg[0].text));
chk("no acepta repetidos", /ya está en el historial/.test((await api({ ...bueno, link: "https://m.facebook.com/ads/library/?id=123456" }, en3)).error));
anda = false; v = await api({ ...bueno, link: "https://www.tiktok.com/@a/video/9", activo_desde: "", versiones: "" }, en3); anda = true;
chk("si Telegram falla igual se guarda y lo dice", v.ok && v.enviados === 0 && v.ganadores.length === 2 && v.ganadores[0].senales.fuertes.length === 0);
chk("dos en un turno cuentan como un turno", v.cuenta.encontre === 1 && v.historia[0].n === 2);
chk("no se puede decir 'no busqué' con uno cargado", !(await api({ accion: "responder", estado: "no_busque" }, en3)).ok);

// Qué pasó después
const id = v.ganadores.find((g) => g.versiones === 6).id;
v = await api({ accion: "grabar", id, titulo: "La malla a prueba de agua", cuenta: "moda" }, en3);
chk("pasa a Videos y queda probando", v.codigo === "ANU1" && v.ganadores.find((g) => g.id === id).estado === "probando" && /Gancho: La prueba mojada/.test(db.prepare("SELECT notas FROM prod_videos").get().notas));
chk("cerrar pide un dato", !(await api({ accion: "resultado", id, estado: "funciono", resultado: "bien" }, en3)).ok);
await api({ accion: "resultado", id, estado: "funciono", resultado: "Nuestro reel hizo 3 veces el alcance normal" }, en3);
await api({ accion: "resultado", id, estado: "no_funciono", resultado: "Corregido: tuvo vistas pero ninguna consulta" }, en3);
const mem = db.prepare("SELECT texto FROM ag_mem").all();
chk("los agentes lo aprenden, sin duplicar al corregir", mem.length === 1 && /No funcionó cuando lo adaptamos/.test(mem[0].texto));
v = await api({ accion: "borrar", id }, en3); await api({ accion: "borrar", id: v.ganadores[0].id }, en3);
v = await A.verAnuncios(env, "felipe", en3);
chk("borrar los del turno lo vuelve a abrir", v.ganadores.length === 0 && v.actual.estado === "sin_respuesta" && db.prepare("SELECT COUNT(*) n FROM ag_mem").get().n === 0);

// Si a la mañana no corrió, un solo aviso a la noche
tg = []; await cron(T4, 20); await cron(T4, 21); chk("aviso tardío, uno solo", tg.length === 1);
const semana = mas(T1, -new Date(T1 + "T12:00:00Z").getUTCDay());
await api({ ...bueno, link: "https://www.tiktok.com/@a/video/10" }, ar(T1, 12));
chk("entra en el informe del domingo", (await medirSemana(env, semana, ar(T4, 12) + 9 * D)).valores.anuncios === 1);
chk("antes de existir es sin dato, no cero", (await medirSemana(env, mas(semana, -14))).valores.anuncios === null);
chk("ruta del panel", (await (await apiTablero(env, { method: "GET" }, new URL("https://x/panel/p/api/anuncios"), "felipe")).json()).yo === "felipe");
chk("sin Telegram no rompe", (await A.cronAnuncios({ DB: env.DB }, ar(mas(T4, 2), 10))) === "preguntó");
tg = []; await A.avisarSemana(env, "Informe listo"); chk("sin responsable del informe, el aviso del domingo va al chat general", tg.length === 1 && tg[0].chat_id === "100");
kv("telegram_chat:bera", "300"); await A.apiAnuncios(env, { method: "POST" }, { accion: "responsable", de: "semana" }, "bera", en3); tg = []; await A.avisarSemana(env, "Informe listo");
v = await A.verAnuncios(env, "felipe", en3);
chk("cada aviso tiene su responsable", tg.length === 1 && tg[0].chat_id === "300" && v.responsable === "felipe" && v.responsableSemana === "bera");
// Quien tocó el botón cuando era uno solo (lo hace el del informe) pasa a ser el del domingo, una sola vez
const db2 = new DatabaseSync(":memory:"), st2 = (sql, b = []) => ({ bind: (...x) => st2(sql, x), run: async () => db2.prepare(sql).run(...b), first: async () => db2.prepare(sql).get(...b) ?? null, all: async () => ({ results: db2.prepare(sql).all(...b) }) });
const env2 = { TELEGRAM_TOKEN: "t", DB: { prepare: (s) => st2(s), batch: async (a) => { for (const x of a) await x.run(); } } }; db2.exec("CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); CREATE TABLE w_conv (conv TEXT, producto TEXT, grupo INTEGER, prov INTEGER, ult_cliente_ts INTEGER)");
db2.prepare("INSERT INTO kv (k,v) VALUES ('anu_responsable','felipe'),('telegram_chat:felipe','200'),('telegram_chat','100')").run();
let v2 = await A.verAnuncios(env2, "felipe", en3); await A.apiAnuncios(env2, { method: "POST" }, { accion: "responsable" }, "bera", en3); v2 = await A.verAnuncios(env2, "felipe", en3);
chk("se separan una sola vez", v2.responsableSemana === "felipe" && v2.responsable === "bera");
const w = fs.readFileSync("src/worker.js", "utf8"); chk("el domingo lo analiza la IA", /cronSemana\(env, evento\.scheduledTime \|\| Date\.now\(\), iaJSON,/.test(w)); chk("el cron está conectado", /await cronAnuncios\(env/.test(w) && /import \{ cronAnuncios \}/.test(w));

// Puesto por impresiones
chk("el puesto es una señal si está entre los 10 primeros", A.senales({ puesto: 3, puesto_en: "mallas" }).fuertes.join() === 'puesto 3 por impresiones en "mallas"' && !A.senales({ puesto: 25 }).fuertes.length);
chk("rechaza un puesto imposible", !(await api({ ...bueno, link: "https://www.tiktok.com/@a/video/11", puesto: "0" }, en3)).ok);
tg = []; v = await api({ ...bueno, link: "https://www.tiktok.com/@a/video/11", puesto: "2", puesto_en: "mallas" }, en3);
chk("guarda el puesto y lo avisa", v.ganadores[0].puesto === 2 && v.ganadores[0].puesto_en === "mallas" && /puesto 2 por impresiones en "mallas"/.test(tg[0].text));
const viejo = new DatabaseSync(":memory:"), st3 = (sql, b = []) => ({ bind: (...x) => st3(sql, x), run: async () => viejo.prepare(sql).run(...b), first: async () => viejo.prepare(sql).get(...b) ?? null, all: async () => ({ results: viejo.prepare(sql).all(...b) }) });
viejo.exec("CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); CREATE TABLE anu_gan (id INTEGER PRIMARY KEY AUTOINCREMENT, dia TEXT, link TEXT UNIQUE, producto TEXT, anunciante TEXT, pais TEXT, activo_desde TEXT, versiones INTEGER, gancho TEXT, porque TEXT, idea TEXT, estado TEXT DEFAULT 'nuevo', resultado TEXT, quien TEXT, ts INTEGER, editado_ts INTEGER); INSERT INTO anu_gan (dia,link,producto,pais) VALUES ('2026-12-13','https://x.com/1','de antes','AR')");
const env3 = { DB: { prepare: (s) => st3(s), batch: async (a) => { for (const x of a) await x.run(); } } }, v3 = await A.apiAnuncios(env3, { method: "POST" }, { ...bueno, puesto: 4 }, "felipe", en3);
chk("la base que ya existía se actualiza sin perder nada", v3.ok && v3.ganadores.length === 2 && v3.ganadores[0].puesto === 4);
// Varios para mirar
const pegado = `[08:23, 12/15/2026] Manuel: https://www.facebook.com/ads/library/?id=111

https://www.facebook.com/ads/library/?id=222
https://www.facebook.com/ads/library/?id=222
[12:04, 12/15/2026] Manuel: https://www.facebook.com/ads/library/?active_status=active&search_type=page&view_all_page_id=914100601794185Anunciante\tLink\tEn circulacion desde\tTipo
Marca Uno\thttps://www.facebook.com/ads/library/?id=333\t17/11/2026\tMayorista importado\tPreventa; al llegar sube 20-25%\tTexto completo\tPuesto 3 de 16
Trucho\thttps://malo.com/?id=4\t17/11/2026`;
tg = []; v = await api({ accion: "mirar", texto: pegado }, en3); const m3 = v.mirar.find((x) => /id=333$/.test(x.link));
chk("lee varios de un chat y de una planilla", v.ok && v.agregados === 4 && m3.anunciante === "Marca Uno" && m3.activo_desde === "2026-11-17" && m3.tipo === "Mayorista importado" && /20-25%/.test(m3.ofrece) && m3.puesto === 3 && m3.total === 16);
chk("no toma como marca lo que dice el chat", v.mirar.find((x) => /id=111$/.test(x.link)).anunciante === "");
chk("acepta la página de una marca", v.mirar.some((x) => /view_all_page_id=914100601794185&/.test(x.link)));
chk("para mirar no avisa ni cuenta como ganador", !tg.length && v.ganadores.length === (await A.verAnuncios(env, "felipe", en3)).ganadores.length && !v.ganadores.some((x) => /id=333$/.test(x.link)));
v = await api({ accion: "mirar", texto: pegado }, en3); chk("pegarlos de nuevo no los repite", v.agregados === 0 && v.repetidos === 4 && v.mirar.length === 4);
chk("sin links lo dice", /No encontré/.test((await api({ accion: "mirar", texto: "hola" }, en3)).error));
v = await api({ ...bueno, link: "https://www.facebook.com/ads/library/?id=333" }, en3); chk("al cargarlo como ganador sale de la lista", v.ok && v.mirar.length === 3);
v = await api({ accion: "mirar_quitar", id: v.mirar[0].id }, en3); chk("se puede quitar", v.mirar.length === 2);

const src = fs.readFileSync("src/panel-p.js", "utf8"), k0 = src.indexOf("String.raw`") + 11, html = eval("String.raw`" + src.slice(k0, src.lastIndexOf("`;")) + "`");
for (const s of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new Function(s[1]); chk("js compila", true); } catch (e) { chk("js: " + e.message, false); } }
chk("pestaña Anuncios", html.includes('data-v="anu">Anuncios') && html.includes('id="v-anu"'));
console.log(`sim-anuncios: ${ok} ok, ${mal} fallas`);
if (mal) process.exitCode = 1;
