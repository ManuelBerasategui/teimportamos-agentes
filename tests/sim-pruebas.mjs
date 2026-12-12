// Pruebas de mensajes que propone y cierra el sistema y verifica una persona (mensajes.js). Correr desde cotizador/.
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
const ver = (t = Date.now()) => X.verMensajes(env, 30, t);

chk("sin historia no propone nada", !(await ver()).propuesta);
// Historia de 40 días: con foto traen más que sin foto
for (let k = 0; k < 6; k++) { mandar(`(image) Remeras modelo ${k} a buen precio`, ahora - (40 - k) * D, 4); mandar(`Zapatos nuevos ${k} disponibles`, ahora - (30 - k) * D, 1); }
let v = await ver();
chk("propone sola la prueba con más diferencia", v.propuesta && !v.prueba && /4 personas/.test(v.propuesta.que));
chk("la propuesta trae sus datos", v.propuesta && v.propuesta.datos.con.n === 6 && v.propuesta.datos.sin.n === 6 && Array.isArray(v.propuesta.datos.mezcla));
chk("no la arranca sola", !(await ver()).prueba);
const p1 = v.propuesta.id, r1 = v.propuesta.rasgo;
v = await api({ accion: "otra", id: p1 });
chk("'Otra' trae otra distinta", v.ok && v.propuesta && v.propuesta.id !== p1 && v.propuesta.rasgo !== r1);
chk("lo descartado no va al historial", v.cerradas.length === 0);
v = await api({ accion: "arrancar", id: v.propuesta.id });
chk("arrancar la pone en curso", v.ok && v.prueba && v.prueba.quien === "felipe" && !v.propuesta);
chk("con una en curso no propone otra", !(await ver()).propuesta);
chk("los mensajes del día la ven en curso", (await X.aprendido(env)).enCurso.length > 0);
// Se mandan mensajes nuevos: 5 de cada lado
const rasgo = v.prueba.rasgo, id = v.prueba.id, R = X.verRasgo(rasgo);
db.prepare("UPDATE g_prueba SET desde=? WHERE id=?").run(ahora - 10 * D, id);
const conTexto = ["(image) Termos nuevos", "Remeras Termos lisas", "Mallas a $5000 escriban por privado", "ÚLTIMOS cupos de termos", "¿Quién quiere termos?", "Termos a $5000"].find((t) => R.ver({ texto: t.replace(/^\(image\) /, ""), foto: /^\(image\)/.test(t), ts: ahora }));
for (let k = 0; k < 5; k++) { mandar(conTexto.replace("Termos", "Termos" + k), ahora - (9 - k) * D, 3); mandar(`Otra cosa ${k} distinta`, ahora - (9 - k) * D + 2 * H, 0); }
v = await ver();
chk("la cierra sola cuando hay casos y deja un borrador", v.revisar && v.revisar.id === id && !v.prueba && v.revisar.conclusion.length > 20 && !!v.revisar.datos.propuesto);
chk("el borrador dice qué parte es segura", v.revisar && /Seguros: \d+%/.test(v.revisar.conclusion));
chk("no se enseña hasta que alguien la verifica", !(await X.aprendido(env)).comprobado.length && db.prepare("SELECT COUNT(*) n FROM ag_mem").get().n === 0);
chk("mientras no se verifica no propone otra", !v.propuesta);
chk("pide conclusión", /conclusión/.test((await api({ accion: "confirmar", id, resultado: "sirve", conclusion: "ok" })).error));
const prop = v.revisar.datos.propuesto;
v = await api({ accion: "confirmar", id, resultado: prop, conclusion: v.revisar.conclusion });
chk("verificada pasa al historial y, si dice algo, a los agentes", v.ok && v.cerradas[0].id === id && !v.revisar && db.prepare("SELECT COUNT(*) n FROM ag_mem").get().n === (prop === "no_alcanza" ? 0 : 1));
chk("después propone la siguiente, sin repetir", !v.propuesta || v.propuesta.rasgo !== rasgo);
// Una que no junta casos vence a las 3 semanas
db.prepare("INSERT INTO g_prueba (que, rasgo, desde, estado, quien) VALUES ('Vieja','urgencia',?,'activa','felipe')").run(ahora - (X.MAX_DIAS_PRUEBA + 1) * D);
db.prepare("UPDATE g_prueba SET estado='descartada' WHERE estado='propuesta'").run();
v = await ver();
chk("vencida queda para revisar como 'no alcanza'", v.revisar && v.revisar.datos.propuesto === "no_alcanza");
chk("vencida con pocos casos no se puede dar por buena", v.revisar && /pocos mensajes/.test((await api({ accion: "confirmar", id: v.revisar.id, resultado: "sirve", conclusion: "Sirvió aunque hubo pocos" })).error));
// Veredicto
chk("veredicto", X.veredicto({ pocos: false, con: { promedio: 3 }, sin: { promedio: 1 } }).resultado === "sirve" && X.veredicto({ pocos: false, con: { promedio: 1 }, sin: { promedio: 1 } }).resultado === "no_sirve" && X.veredicto({ pocos: false, con: { promedio: 1.2 }, sin: { promedio: 1 } }).resultado === "no_alcanza");
console.log(`sim-pruebas: ${ok} ok, ${mal} fallas`);
if (mal) process.exitCode = 1;
