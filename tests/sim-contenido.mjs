// Plan de contenido (contenido.js): "¿qué historias subo hoy?" sin IA, cambios del agente, API y panel. Correr desde cotizador/.
import fs from "fs";
import { respuestaDirecta, entenderPregunta, aplicarCambios, apiContenido, textoPlanContenido } from "../cotizador/src/contenido.js";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const kv = new Map(), env = { KV: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => void kv.set(k, v) }, DB: { prepare: () => { throw new Error("D1 sin cupo"); } } };
const HOY = "2026-12-11";   // viernes
const sem = [["2026-12-11", "Mallas (segunda vuelta)", "Cuánto tarda y por qué: 25 a 40 días", "MALLA"], ["2026-12-12", "Ropa", "Una venta real: las mallas de noviembre", "ROPA"], ["2026-12-13", "Lo que llegó esta semana (detrás de escena)", "Qué NO traemos: réplicas ni marcas", "CUPO"]];
let r = await aplicarCambios(env, sem.flatMap(([dia, p, c, pal]) => [{ dia, cuenta: "principal", tipo: "historia", n: 2, tema: p, palabra: pal }, { dia, cuenta: "principal", tipo: "historias", n: 3, tema: c }]), "test");
chk("carga la semana", r.hechos.length === 6 && !r.errores.length);
chk("no depende de D1 (KV)", kv.has("contenido:v1"));
let d = await respuestaDirecta(env, "que historias subo hoy?", HOY);
chk("hoy directo", d && /viernes 11\/12/.test(d.respuesta) && /Historia 2: Mallas \(segunda vuelta\) · palabra MALLA/.test(d.respuesta) && /Historia 3: Cuánto tarda/.test(d.respuesta) && !/Ropa/.test(d.respuesta));
d = await respuestaDirecta(env, "y mañana?", HOY);
chk("mañana sin decir historias no se toma como directa", d === null);
d = await respuestaDirecta(env, "qué historias toca mañana", HOY);
chk("mañana", d && /sábado 12\/12/.test(d.respuesta) && /Ropa/.test(d.respuesta));
d = await respuestaDirecta(env, "que historias subo el domingo", HOY);
chk("por nombre de día", d && /domingo 13\/12/.test(d.respuesta) && /CUPO/.test(d.respuesta));
chk("pedir propuesta va al agente", entenderPregunta("qué historias me proponés subir esta semana cada día?", HOY) === null && entenderPregunta("cambiá la historia 2 de mañana", HOY) === null);
d = await respuestaDirecta(env, "que historias subo hoy en moda", HOY);
chk("cuenta sin plan", d && /no hay historias cargadas/.test(d.respuesta));
r = await aplicarCambios(env, [{ id: "2026-12-11|principal|historia|2", estado: "hecho" }]);
d = await respuestaDirecta(env, "qué historias subo hoy", HOY);
chk("marca subida", /hay que subir 1 \(1 ya subidas\)/.test(d.respuesta) && /✓ ya subida/.test(d.respuesta));
// Lo que devolvería el agente de Redes al proponer y después al confirmar
r = await aplicarCambios(env, [{ dia: "2026-12-15", cuenta: "principal", tipo: "historia", n: 2, tema: "Zapatillas por cantidad", palabra: "zapas", propuesta: true }, { dia: "2026-12-15", tipo: "historia", n: 9, tema: "" }, { dia: "ayer", tema: "x" }], "agente redes");
chk("propuesta del agente con errores claros", r.hechos.length === 1 && r.errores.length === 2);
chk("plan para el prompt con ids", /\[2026-12-15\|principal\|historia\|2\].*propuesta sin confirmar/.test(await textoPlanContenido(env, HOY)));
const req = (m) => ({ method: m }), url = (q = "") => new URL("https://x/panel/p/api/contenido" + q);
r = await apiContenido(env, req("POST"), url(), { accion: "confirmar", semana: "2026-12-15" }, "manu");
let g = await apiContenido(env, req("GET"), url("?desde=2026-12-15&hasta=2026-12-21"), {}, "manu");
chk("confirmar propuesta", g.items.length === 1 && g.items[0].propuesta === false && g.items[0].palabra === "ZAPAS" && Array.isArray(g.videos));
r = await apiContenido(env, req("POST"), url(), { accion: "guardar", items: [{ id: "2026-12-15|principal|historia|2", dia: "2026-12-16" }] }, "manu");
g = await apiContenido(env, req("GET"), url("?desde=2026-12-15&hasta=2026-12-21"), {}, "manu");
chk("mover de día", g.items.length === 1 && g.items[0].dia === "2026-12-16" && g.items[0].tema === "Zapatillas por cantidad");
r = await apiContenido(env, req("POST"), url(), { accion: "borrar", id: g.items[0].id }, "manu");
chk("borrar", (await apiContenido(env, req("GET"), url("?desde=2026-12-15&hasta=2026-12-21"), {}, "manu")).items.length === 0);
const src = fs.readFileSync("src/panel-p.js", "utf8"), i = src.indexOf("String.raw`") + 11, html = eval("String.raw`" + src.slice(i, src.lastIndexOf("`;")) + "`");
for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new Function(m[1]); chk("js compila", true); } catch (e) { chk("js: " + e.message, false); } }
chk("bloque en Agentes", html.includes('id="cont"') && html.indexOf('id="cont"') > html.indexOf('id="mesaChat"') && html.includes("cargarCont();"));
const mesa = fs.readFileSync("src/mesa.js", "utf8");
chk("mesa contesta directo y aplica el plan", mesa.includes("C.respuestaDirecta(env, q)") && mesa.includes("C.aplicarCambios(env, r.plan"));
console.log(`sim-contenido: ${ok} ok, ${mal} fallas`);
// "dale" confirma la propuesta sin IA
const { confirmarSiAprueba, pideCambioPlan } = await import("../cotizador/src/contenido.js");
await aplicarCambios(env, [{ dia: "2026-12-16", tipo: "historia", n: 2, tema: "Perfumes", propuesta: true }]);
chk("charla común no confirma", (await confirmarSiAprueba(env, "dale, y qué pasó con las ventas?", HOY)) === null);
const cf = await confirmarSiAprueba(env, "Dale!", HOY);
chk("dale confirma", cf && /confirmé la propuesta: 1/.test(cf.respuesta) && (await apiContenido(env, req("GET"), url("?desde=2026-12-14&hasta=2026-12-20"), {}, "m")).items.every((x) => !x.propuesta));
chk("sin propuesta, dale no hace nada", (await confirmarSiAprueba(env, "dale", HOY)) === null);
chk("detecta pedido de cambio", pideCambioPlan("sacale los horarios a las historias de la semana que viene") && pideCambioPlan("qué historias me proponés subir esta semana cada día?") && !pideCambioPlan("qué historias subo hoy") && !pideCambioPlan("por qué bajaron las ventas"));
console.log(`sim-contenido (2): ${ok} ok, ${mal} fallas`);
