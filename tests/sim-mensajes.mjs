// Qué mensaje a los grupos trae más consultas (mensajes.js): atribución, ranking, comparaciones y pruebas. Correr desde cotizador/.
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import * as X from "../cotizador/src/mensajes.js";
import { atribuirGrupos } from "../cotizador/src/medidores.js";
import { prepararLector } from "../cotizador/src/lector.js";
import { generarDia } from "../cotizador/src/grupos.js";
import { apiTablero } from "../cotizador/src/tablero.js";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const db = new DatabaseSync(":memory:");
const st = (sql, b = []) => ({ bind: (...x) => st(sql, x), run: async () => db.prepare(sql).run(...b), first: async () => db.prepare(sql).get(...b) ?? null, all: async () => ({ results: db.prepare(sql).all(...b) }) });
const env = { DB: { prepare: (s) => st(s), batch: async (a) => { for (const x of a) await x.run(); } } };
const H = 3600e3, D = 24 * H, ahora = Date.now(); let i = 0;
const api = (b, d = 30) => X.apiMensajes(env, { method: "POST" }, new URL("https://x/p?d=" + d), b, "felipe");

// Reconocer características
const R = (k, texto, o = {}) => X.verRasgo(k).ver({ texto, ts: ahora, ...o });
chk("precio", R("precio", "Malla a $14.500") && R("precio", "sale 12 USD") && R("precio", "U$S 8 c/u") && !R("precio", "quedan 20 unidades"));
chk("lista", R("lista", "a $1\nb $2\nc $3") && !R("lista", "a $1 b $2"));
chk("urgencia", R("urgencia", "ÚLTIMOS cupos") && R("urgencia", "quedan 3") && !R("urgencia", "nuevo ingreso"));
chk("privado", R("privado", "consultas por privado") && R("privado", "escribinos") && !R("privado", "escribano"));
chk("rubros foco", R("zapatillas", "Zapatillas urbanas") && R("mallas", "bikinis") && R("remeras", "remera lisa"));
chk("palabra elegida, sin importar tildes", R("palabra:últimos", "ultimos cupos") && X.verRasgo("palabra:ab") === null && X.verRasgo("constructor") === null);

const vacio = { DB: env.DB }; await prepararLector(env);
chk("sin mensajes no rompe", (await X.verMensajes(vacio)).mensajes.length === 0 && (await X.verMensajes(vacio)).resumen.promedio === null);

db.prepare("INSERT INTO w_conv (conv,nombre,grupo) VALUES ('g1@g.us','Mayoristas 1',1),('g2@g.us','Mayoristas 2',1),('g3@g.us','Equipo',1)").run();
const msg = (conv, yo, texto, ts, re = null) => { const s = "S" + ++i; db.prepare("INSERT INTO w_msg (id,conv,grupo,yo,texto,ts,hist,tipo,re) VALUES (?,?,?,?,?,?,0,'text',?)").run(`w.${conv}.${s}`, conv, /@g/.test(conv) ? 1 : 0, yo, texto, ts, re); return s; };
const T = ahora - 10 * D;
const malla = msg("g1@g.us", 1, "Malla Billabong a $14.500, consultas por privado", T);
const fotoM = msg("g1@g.us", 1, "(image)", T + 60e3);                       // foto aparte: es del mensaje anterior
msg("g2@g.us", 1, "(image)", T + 2 * 60e3); msg("g2@g.us", 1, "Malla Billabong a $14.500, consultas por privado", T + 3 * 60e3);   // foto antes
const termo = msg("g1@g.us", 1, "(image) Termos Stanley, escriban", T + 5 * H);
msg("g1@g.us", 1, "Buen finde para todos", T + 8 * H);
msg("g1@g.us", 1, "(image)", T + 12 * H);                                   // foto suelta
msg("g3@g.us", 1, "Muchachos reunion el lunes billabong", T + 12 * H);     // grupo del equipo
msg("c1", 0, "precio?", T + H, malla); msg("c1", 0, "gracias", T + 2 * H, malla);
msg("c2", 0, "info de esto", T + H, fotoM);
msg("c3", 0, "hola tenes las billabong?", T + 2 * H);
db.prepare("INSERT INTO w_conv (conv,grupo,producto) VALUES ('c3',0,'malla billabong'),('c7',0,''),('c8',0,'auriculares')").run();
msg("c7", 0, "hola quiero la malla billabong", T + 2 * H);          // sin producto anotado: no se le atribuye a nada
msg("c8", 0, "hola, info de las mallas billabong?", T + 2 * H);      // pidió otro producto: no cuenta para el de mallas
db.prepare("INSERT INTO w_conv (conv,grupo,producto) VALUES ('c10',0,'mallas billabong')").run();
msg("c10", 1, "hola, tenemos un cupo de mallas billabong, te paso la lista?", T + H); msg("c10", 0, "dale pasame", T + 90 * 60e3);   // contesta lo que le escribimos nosotros
msg("c4", 0, "gracias", T + H, malla);                                      // no es consulta
msg("c5", 0, "quiero 10", T + 6 * H, termo);
msg("c6", 0, "(image)", T + 6 * H);                                         // una foto del cliente no se atribuye a nada
db.prepare("INSERT INTO w_hito (id,conv,tipo,ts) VALUES ('a','c1','cotizacion',?),('b','c2','cotizacion',?),('c','c1','venta',?),('d','c3','cotizacion',?)").run(T + 3 * H, T - H, T + 9 * D, T + 8 * D);
let v = await X.verMensajes(env), m = v.mensajes[0];
chk("el primero es el que más personas trajo", /Billabong/.test(m.texto) && m.personas === 3);
chk("la foto aparte es parte del mensaje, y quien la cita cuenta", m.foto === true && m.seguras === 2 && m.grupos === 2);
chk("probable = mismo producto anotado en su chat y dentro de las 24 h", m.quienes.some((q) => q.conv === "c3" && !q.exacta) && !v.mensajes.some((x) => x.quienes.some((q) => q.conv === "c7" || q.conv === "c8")));
chk("quien contesta lo que le escribimos por privado no cuenta para el grupo", !v.mensajes.some((x) => x.quienes.some((q) => q.conv === "c10")));
chk("un 'gracias' solo no cuenta como consulta", !m.quienes.some((q) => q.conv === "c4"));
chk("cotización después, no antes ni a los 8 días; venta a los 9 sí", m.cotizaron === 1 && m.compraron === 1);
chk("la foto suelta no entra al ranking pero se informa", v.sinTexto === 1 && v.mensajes.length === 4);
chk("foto del cliente no se atribuye", !v.mensajes.some((x) => x.quienes.some((q) => q.conv === "c6")));
chk("resumen", v.resumen.personas === 4 && v.resumen.conConsulta === 2);
chk("no manda datos internos de más", !("convs" in JSON.parse(JSON.stringify(m))));
v = await api({ accion: "grupos", excluidos: ["Equipo"] });
chk("el grupo destildado no cuenta y sigue en la lista", v.ok && v.mensajes.length === 3 && v.grupos.some((g) => g.grupo === "Equipo"));
const nuevo = msg("g1@g.us", 1, "Recien salido a $10", ahora - H);
v = await X.verMensajes(env);
chk("lo de hoy figura como que todavía suma y no entra en las comparaciones", v.mensajes.find((x) => /Recien/.test(x.texto)).fresco && v.comparaciones.find((c) => c.rasgo === "precio").con.n === 1);
db.prepare("INSERT INTO kv (k,v) VALUES ('lector_caidas',?)").run(JSON.stringify([{ desde: T + 2 * H, hasta: T + 4 * H }]));
v = await X.verMensajes(env);
chk("con el lector caído ese mensaje se avisa y no se compara", v.mensajes[0].caido && !v.comparaciones.some((c) => c.rasgo === "precio"));
db.prepare("DELETE FROM kv WHERE k='lector_caidas'").run();
chk("aviso si se llega al tope de lectura", (await atribuirGrupos(env, 0, { maxGrupos: 2 })).cortado === true);

const rep = X.agruparRepetidos([{ texto: "Malla $10!", personas: 4, seguras: 1, ts: 1 }, { texto: "malla  $10", personas: 0, seguras: 0, ts: 2 }, { texto: "malla $10", personas: 9, seguras: 0, ts: 3, fresco: true }, { texto: "Termo", personas: 3, seguras: 3, ts: 4 }]);
chk("un texto repetido ocupa un lugar y vale su promedio, sin contar lo de hoy", rep.length === 2 && rep[0].texto === "Termo" && rep[1].veces === 3 && rep[1].promedio === 2);

// Comparar
const f = (n, personas, texto, grupos = 2) => Array.from({ length: n }, () => ({ texto, personas, grupos, ts: ahora, foto: false }));
let c = X.comparar([...f(5, 3, "a $10"), ...f(5, 1, "b")], "precio");
chk("promedios por mensaje", c.con.promedio === 3 && c.sin.promedio === 1 && !c.pocos && c.alcance === null);
chk("pocos casos", X.comparar([...f(4, 3, "a $10"), ...f(5, 1, "b")], "precio").pocos);
chk("avisa si unos fueron a más grupos", X.comparar([...f(5, 3, "a $10", 6), ...f(5, 1, "b", 2)], "precio").alcance === "con");

// Pruebas
chk("pide decir qué se prueba", !(await api({ accion: "probar", que: "x", rasgo: "precio" })).ok);
chk("pide qué cambia", !(await api({ accion: "probar", que: "Con precio van a escribir más", rasgo: "nada" })).ok);
v = await api({ accion: "probar", que: "Con precio van a escribir más", rasgo: "precio" });
chk("prueba en curso", v.ok && v.prueba.que === "Con precio van a escribir más" && v.prueba.quien === "felipe" && v.prueba.con.n === 0);
chk("una sola por vez", /en curso/.test((await api({ accion: "probar", que: "Otra prueba distinta", rasgo: "foto" })).error));
const id = v.prueba.id, con = "El doble de personas con precio: lo ponemos siempre";
chk("con pocos casos no deja decir que sirve", /pocos mensajes/.test((await api({ accion: "cerrar", id, resultado: "sirve", conclusion: con })).error));
let prompts = []; const ia = async (_e, p) => { prompts.push(p); return { mensajes: [] }; };
await generarDia(env, ia, { dia: "2026-12-12" });
chk("los mensajes del día reciben la prueba en curso", /PRUEBA EN CURSO: .*Con precio van a escribir más/.test(prompts[0]));
db.prepare("UPDATE g_prueba SET desde=?").run(ahora - 9 * D);
for (let k = 0; k < 5; k++) { const a = msg("g1@g.us", 1, `Oferta numero${k} a $${k + 1}000`, ahora - 8 * D + k * H); msg("g1@g.us", 1, `Novedad distinta${k}`, ahora - 7 * D + k * H); msg("p" + k, 0, "lo quiero", ahora - 8 * D + (k + 1) * H, a); }
chk("exige conclusión", /conclusión/.test((await api({ accion: "cerrar", id, resultado: "sirve", conclusion: "si" })).error));
chk("exige resultado", !(await api({ accion: "cerrar", id, resultado: "toString", conclusion: con })).ok);
v = await api({ accion: "cerrar", id, resultado: "sirve", conclusion: con });
chk("se cierra con los números del momento", v.ok && v.prueba === null && v.cerradas[0].estado === "sirve" && v.cerradas[0].datos.con.promedio === 1 && v.cerradas[0].datos.sin.promedio === 0);
chk("va a la memoria de los agentes", /SIRVE: Con precio/.test(db.prepare("SELECT texto FROM ag_mem").get()?.texto || ""));
prompts = []; await generarDia(env, ia, { dia: "2026-12-13" });
chk("los mensajes del día respetan lo comprobado", prompts[0].includes(con) && !/PRUEBA EN CURSO/.test(prompts[0]));
v = await api({ accion: "probar", que: "Mandar con foto trae más", rasgo: "palabra", palabra: "novedad" });
chk("prueba por palabra", v.ok && v.prueba.rasgoQue === 'Dice "novedad"');
await api({ accion: "cerrar", id: v.prueba.id, resultado: "no_alcanza", conclusion: "No mandamos suficientes mensajes" });
chk("'no alcanza' queda en el historial pero no se enseña", (await X.verMensajes(env)).cerradas.length === 2 && db.prepare("SELECT COUNT(*) n FROM ag_mem").get().n === 1);
await api({ accion: "probar", que: "Prueba que se cancela", rasgo: "foto" }); v = await api({ accion: "cancelar" });
chk("cancelar libera sin dejar conclusión", v.ok && !v.prueba && v.cerradas.length === 2);
chk("ruta del panel", (await (await apiTablero(env, { method: "GET" }, new URL("https://x/panel/p/api/mensajes?d=60"), "felipe")).json()).dias === 60);

msg("g1@g.us", 1, "Llegó el cupo de [mes]. Detrás de escena: hoy estuvimos con fábricas. ¿Cuánto tarda? Entre [N] y [N] días", T + 2 * D);
msg("c9", 0, "hola, cuanto tarda en llegar desde las fabricas?", T + 2 * D + H);
v = await X.verMensajes(env);
chk("una plantilla sin completar no cuenta como mensaje ni se lleva consultas", !v.mensajes.some((x) => /\[mes\]/.test(x.texto)) && !v.mensajes.some((x) => x.quienes.some((q) => q.conv === "c9")));
const T2 = T + 3 * D;
msg("g1@g.us", 1, "Llegaron termos 🔥 manden **\"termo\"** al privado y les paso precios", T2);
msg("c11", 0, "Termos", T2 + 30 * H);                                   // sin producto anotado, pero mandó la palabra
msg("c12", 1, "hola, te paso los termos?", T2 + H); msg("c12", 0, "termo", T2 + 2 * H);   // le escribimos, pero mandó la palabra: cuenta
msg("c13", 0, "hola", T2 + H); db.prepare("INSERT INTO w_conv (conv,grupo,producto) VALUES ('c14',0,'termos')").run();
msg("c14", 0, "Hola! Quiero info para importar (H2)", T2 + H);          // vino de una historia
msg("g1@g.us", 1, "QUEDAN 3 CUPOS. Escribime “QUIERO” y te reservo el tuyo", T2 + 4 * H);
msg("c15", 0, "Hola! Quiero cotizar la importación de este producto", T2 + 5 * H); msg("c16", 0, "QUIERO", T2 + 5 * H);
v = await X.verMensajes(env);
{ const tm = v.mensajes.find((x) => /termos/i.test(x.texto)); chk("mandar la palabra es seguro, aunque le hayamos escrito o no tenga producto", tm && tm.palabra === "termo" && tm.quienes.filter((q) => q.como === "palabra").map((q) => q.conv).sort().join() === "c11,c12" && tm.seguras === 2);
  { const qm = v.mensajes.find((x) => x.palabra === "quiero"); chk("una frase larga con la palabra no es mandar la palabra", qm && qm.quienes.some((q) => q.conv === "c16" && q.como === "palabra") && !qm.quienes.some((q) => q.conv === "c15" && q.como === "palabra")); }
  chk("un 'hola' no cuenta y quien vino de una historia tampoco", tm && !tm.quienes.some((q) => q.conv === "c13" || q.conv === "c14")); }
const src = fs.readFileSync("src/panel-p.js", "utf8"), k0 = src.indexOf("String.raw`") + 11, html = eval("String.raw`" + src.slice(k0, src.lastIndexOf("`;")) + "`");
for (const s of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new Function(s[1]); chk("js compila", true); } catch (e) { chk("js: " + e.message, false); } }
chk("pestaña Mensajes", html.includes('data-v="msj">Mensajes') && html.includes('id="v-msj"'));
console.log(`sim-mensajes: ${ok} ok, ${mal} fallas`);
if (mal) process.exitCode = 1;
