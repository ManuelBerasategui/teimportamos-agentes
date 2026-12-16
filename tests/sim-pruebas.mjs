// Pruebas de mensajes que elige, arranca, cierra y concluye el sistema solo (mensajes.js). Correr desde cotizador/.
import { DatabaseSync } from "node:sqlite";
import * as X from "../cotizador/src/mensajes.js";
import { prepararLector } from "../cotizador/src/lector.js";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const db = new DatabaseSync(":memory:");
const st = (sql, b = []) => ({ bind: (...x) => st(sql, x), run: async () => db.prepare(sql).run(...b), first: async () => db.prepare(sql).get(...b) ?? null, all: async () => ({ results: db.prepare(sql).all(...b) }) });
const env = { DB: { prepare: (s) => st(s), batch: async (a) => { for (const x of a) await x.run(); } } };
const H = 3600e3, D = 24 * H, ahora = Date.now(); let i = 0, c = 0;
await prepararLector(env);
db.prepare("INSERT INTO w_conv (conv,nombre,grupo) VALUES ('g1@g.us','Mayoristas 1',1)").run();
const msg = (conv, yo, texto, ts, re = null) => { const s = "S" + ++i; db.prepare("INSERT INTO w_msg (id,conv,grupo,yo,texto,ts,hist,tipo,re) VALUES (?,?,?,?,?,?,0,'text',?)").run(`w.${conv}.${s}`, conv, conv.endsWith("@g.us") ? 1 : 0, yo, texto, ts, re); return s; };
// Un mensaje al grupo y n personas que lo citan
const mandar = (texto, ts, n) => { const s = msg("g1@g.us", 1, texto, ts); for (let k = 0; k < n; k++) msg("q" + ++c, 0, "precio?", ts + H, s); };
const api = (b, q = "felipe") => X.apiMensajes(env, { method: "POST" }, new URL("https://x/p?d=30"), b, q);
const ver = (t = Date.now()) => X.verMensajes(env, 30, t), paso = async (t = ahora) => { await X.avanzarPruebas(env, t); return ver(); }, nMem = () => { try { return db.prepare("SELECT COUNT(*) n FROM ag_mem").get().n; } catch { return 0; } };

chk("sin historia no arranca nada", !(await paso()).prueba);
// Historia de 40 días: con foto traen más que sin foto
for (let k = 0; k < 6; k++) { mandar(`(image) Remeras modelo ${k} a buen precio`, ahora - (40 - k) * D, 4); mandar(`Zapatos nuevos ${k} disponibles`, ahora - (30 - k) * D, 1); }
chk("mirar el panel no arranca nada", !(await ver()).prueba);
let v = await paso();
chk("elige y arranca sola la de más diferencia", v.prueba && v.prueba.quien === "sistema" && /4 personas/.test(v.prueba.que));
const id = v.prueba.id, rasgo = v.prueba.rasgo;
v = await paso(); chk("una sola a la vez", v.prueba.id === id);
chk("los mensajes del día la ven en curso", (await X.aprendido(env)).enCurso.length > 0);
// Se mandan mensajes nuevos: 5 de cada lado, con el resto igual
db.prepare("UPDATE g_prueba SET desde=?, rasgo='foto' WHERE id=?").run(ahora - 10 * D, id);
for (let k = 0; k < 5; k++) { mandar(`(image) Termos ${"abcde"[k]} nuevos`, ahora - (9 - k) * D, 3); mandar(`Termos ${"fghij"[k]} distintos`, ahora - (9 - k) * D + 2 * H, 1); }
v = await paso();
const fin = v.cerradas.find((x) => x.id === id);
chk("la cierra y concluye sola cuando hay casos", fin && fin.estado === "sirve" && fin.quien === "sistema" && /Seguros: 100%/.test(fin.conclusion));
chk("lo concluido llega a los agentes una sola vez", nMem() === 1 && (await X.aprendido(env)).comprobado.length === 1 && (await paso(), nMem() === 1));
chk("sigue con otra, sin repetir", !v.prueba || (v.prueba.id !== id && v.prueba.rasgo !== "foto"));
chk("el informe recibe lo cerrado", (await X.resumenPruebas(env, ahora - D)).cerradas.some((x) => x.estado === "sirve" && x.que === "Con foto o video"));
// Una que no junta casos vence a las 3 semanas
db.prepare("DELETE FROM g_prueba WHERE estado='activa'").run();
db.prepare("INSERT INTO g_prueba (que, rasgo, desde, estado, quien) VALUES ('Vieja','urgencia',?,'activa','sistema')").run(ahora - (X.MAX_DIAS_PRUEBA + 1) * D);
v = await paso();
chk("vencida con pocos casos cierra como 'no alcanza' y no se enseña", v.cerradas[0].estado === "no_alcanza" && nMem() === 1);
// Lo que había quedado esperando a una persona
db.prepare("DELETE FROM g_prueba WHERE estado='activa'").run();
db.prepare("INSERT INTO g_prueba (que, rasgo, desde, estado, quien) VALUES ('De mallas','mallas',?,'propuesta','sistema')").run(ahora - 5 * D);
v = await paso(); chk("la propuesta que esperaba arranca desde hoy", v.prueba?.rasgo === "mallas" && v.prueba.desde === ahora);
db.prepare("INSERT INTO g_prueba (que, rasgo, desde, estado, conclusion, datos, cerrada_ts) VALUES ('Corto','corto',?,'para_revisar','Con eso 3 y sin eso 1.',?,?)").run(ahora - 9 * D, JSON.stringify({ con: { n: 6, promedio: 3 }, sin: { n: 6, promedio: 1 } }), ahora - D);
v = await paso(); chk("la que esperaba revisión se concluye", v.cerradas.some((x) => x.que === "Corto" && x.estado === "sirve") && nMem() === 2);
v = await api({ accion: "probar", que: "Con una pregunta van a contestar más", rasgo: "pregunta" });
chk("la que empieza una persona reemplaza a la del sistema", v.ok && v.prueba.quien === "felipe" && v.prueba.rasgo === "pregunta");
chk("y el sistema la respeta", (await paso()).prueba.quien === "felipe" && /en curso/.test((await api({ accion: "probar", que: "Otra prueba distinta", rasgo: "foto" })).error));
// Veredicto
chk("veredicto", X.veredicto({ pocos: false, con: { promedio: 3 }, sin: { promedio: 1 } }).resultado === "sirve" && X.veredicto({ pocos: false, con: { promedio: 1 }, sin: { promedio: 1 } }).resultado === "no_sirve" && X.veredicto({ pocos: false, con: { promedio: 1.2 }, sin: { promedio: 1 } }).resultado === "no_alcanza");
const lado = (promedio, seguros = 80) => ({ promedio, seguros });
chk("con datos flojos pide el doble", X.veredicto({ con: lado(1.6), sin: lado(1), mezcla: [{}] }).resultado === "no_alcanza" && X.veredicto({ con: lado(3), sin: lado(1), mezcla: [{}] }).resultado === "sirve" && X.veredicto({ con: lado(1.6, 10), sin: lado(1) }).resultado === "no_alcanza" && X.veredicto({ con: lado(1.6), sin: lado(1) }).resultado === "sirve");
console.log(`sim-pruebas: ${ok} ok, ${mal} fallas`);
if (mal) process.exitCode = 1;
