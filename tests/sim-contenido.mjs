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
// REPLANIFICAR: "orientemos las historias de hoy a zapatillas y remeras vintage"
{
  const C = await import("../cotizador/src/contenido.js");
  const kv2 = new Map(), e2 = { KV: { get: async (k) => kv2.get(k) ?? null, put: async (k, v) => void kv2.set(k, v), delete: async (k) => void kv2.delete(k) }, DB: { prepare: () => { throw new Error("D1 sin cupo"); } } };
  const H = "2026-12-16", M = "2026-12-17";
  const dia = (d, temas, cuenta = "principal") => temas.map((t, i) => ({ dia: d, cuenta, tipo: "historia", n: i + 1, tema: t }));
  await C.aplicarCambios(e2, [...dia(H, ["Toque fácil", "Ropa y zapatillas", "Cupo mallas", "Prueba real", "Escribí CUPO"]), ...dia(M, ["M1", "M2", "M3", "M4", "M5"]), ...dia(H, ["Moda 1", "Moda 2"], "moda")]);
  await C.aplicarCambios(e2, [{ id: `${H}|principal|historia|1`, estado: "hecho" }, { id: `${H}|principal|historia|4`, fijo: true }]);
  chk("detecta orientación", C.pideReplanificar("orientemos todas las historias a zapatillas del video que vamos a subir hoy y remeras vintage") && C.pideReplanificar("hoy foco en remeras vintage, reordená las historias") && !C.pideReplanificar("qué historias subo hoy") && !C.pideReplanificar("por qué bajaron las ventas"));
  chk("alcance: principal, historia, hoy", JSON.stringify(C.alcanceOrden("orientemos las historias de hoy a zapatillas", H)) === JSON.stringify({ cuentas: ["principal"], tipo: "historia", dia: H }) && C.alcanceOrden("en moda orientemos a lino", H).cuentas[0] === "moda");
  // Lo que devolvería la IA: deja "Escribí CUPO" (id 5), suma 3 nuevas; "Ropa y zapatillas" y "Cupo mallas" quedan afuera
  const r = await C.replanificar(e2, { principal: [{ tema: "Encuesta: ¿cuánto pensás que sale?" }, { tema: "Remeras vintage en real", detalle: "fotos de Buko" }, { tema: "Zapatillas del video", detalle: "reel" }, { id: `${H}|principal|historia|5` }, { id: `${H}|principal|historia|1` }] }, { dia: H });
  const it = await C.planEntre(e2, H, "2026-12-20"), hoyP = it.filter((x) => x.dia === H && x.cuenta === "principal").sort((a, b) => a.n - b.n);
  chk("replan ok", r.ok && hoyP.length === 6);
  chk("respeta subida y fija en su número", hoyP.find((x) => x.n === 1).tema === "Toque fácil" && hoyP.find((x) => x.n === 4).tema === "Prueba real" && hoyP.find((x) => x.n === 4).fijo);
  chk("nuevas en los huecos", hoyP.filter((x) => x.propuesta).map((x) => x.n).join() === "2,3,5,6" && hoyP.find((x) => x.n === 2).tema.startsWith("Encuesta") && hoyP.find((x) => x.n === 6).tema === "Escribí CUPO");
  const man = it.filter((x) => x.dia === M && x.cuenta === "principal").sort((a, b) => a.n - b.n);
  chk("desplazadas van a mañana antes del cierre, sin empujar días", man.map((x) => x.tema).join() === "M1,M2,M3,M4,M5,Ropa y zapatillas,Cupo mallas" && /movida desde/.test(man[5].nota) && it.filter((x) => x.dia === "2026-12-18").length === 0);
  chk("moda no se toca", it.filter((x) => x.cuenta === "moda").length === 2 && it.filter((x) => x.cuenta === "moda").every((x) => !x.propuesta));
  chk("texto para el chat", /Pasan a otro día/.test(C.textoReplan(r)) && /Ropa y zapatillas → jueves 17\/12/.test(C.textoReplan(r)));
  // un cierre con palabra no se duplica en el día siguiente
  const k3 = new Map(), e3 = { KV: { get: async (k) => k3.get(k) ?? null, put: async (k, v) => void k3.set(k, v) }, DB: e2.DB };
  await C.aplicarCambios(e3, [{ dia: H, tipo: "historia", n: 1, tema: "A" }, { dia: H, tipo: "historia", n: 2, tema: "Escribí ZAPAS", palabra: "ZAPAS" }, { dia: M, tipo: "historia", n: 1, tema: "B" }, { dia: M, tipo: "historia", n: 2, tema: "Escribí CUPO", palabra: "CUPO" }]);
  const r3 = await C.replanificar(e3, { principal: [{ tema: "Remeras vintage" }, { tema: "Escribí REMERAS", palabra: "REMERAS" }] }, { dia: H }), m3 = (await C.planEntre(e3, M, M)).sort((a, b) => a.n - b.n).map((x) => x.tema);
  chk("cierre viejo no se pasa si mañana ya tiene cierre", r3.sacadas.length === 1 && r3.sacadas[0].tema === "Escribí ZAPAS" && m3.join() === "B,A,Escribí CUPO" && /No las paso/.test(C.textoReplan(r3)));
  chk("hay para deshacer", !!(await C.hayDeshacer(e2)) && C.pideDeshacer("deshacé") && C.pideDeshacer("volvé atrás") && !C.pideDeshacer("deshacé la historia 2 y poné otra"));
  const d = await C.deshacer(e2), vuelta = await C.planEntre(e2, H, "2026-12-20");
  chk("deshacer deja todo como estaba", d.ok && vuelta.length === 12 && vuelta.find((x) => x.id === `${H}|principal|historia|2`).tema === "Ropa y zapatillas" && !(await C.hayDeshacer(e2)));
  // "pasá lo que no subí a mañana"
  chk("detecta arrastrar", C.pideArrastrar("pasá lo que no subí a mañana") && C.pideArrastrar("las que quedaron pendientes pasalas a mañana") && !C.pideArrastrar("qué historias subo mañana"));
  const a = await C.arrastrar(e2, { dia: H, cuentas: ["principal"] }), tras = await C.planEntre(e2, H, "2026-12-20");
  chk("arrastrar mueve solo lo pendiente no fijo", a.ok && a.movidas.length + a.sacadas.length === 3 && tras.filter((x) => x.dia === H && x.cuenta === "principal").map((x) => x.tema).sort().join() === "Prueba real,Toque fácil");
  const req = { method: "GET" }, g = await C.apiContenido(e2, req, new URL("https://x/p?desde=" + H + "&hasta=2026-12-22"), {}, "m");
  chk("la API avisa que se puede deshacer", !!g.deshacer);
  const f = await C.apiContenido(e2, { method: "POST" }, new URL("https://x/p"), { accion: "fijo", id: `${M}|principal|historia|1`, fijo: true }, "m");
  chk("botón fijar", f.ok && (await C.planEntre(e2, M, M)).find((x) => x.n === 1).fijo);
  const mesa2 = fs.readFileSync("src/mesa.js", "utf8");
  chk("mesa usa la replanificación antes que lo directo", mesa2.indexOf("C.pideReplanificar(q)") > 0 && mesa2.indexOf("C.pideReplanificar(q)") < mesa2.indexOf("C.respuestaDirecta(env, q)") && mesa2.includes("C.replanificar(env, p.cuentas"));
  console.log(`sim-contenido (replan): ${ok} ok, ${mal} fallas`);
}
