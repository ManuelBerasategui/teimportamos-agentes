// ============================================================================
// PLAN DE CONTENIDO (pestaña Agentes): qué historias, videos y carruseles hay que publicar cada día, por cuenta.
// Se guarda en el KV propio del worker (binding ESTADO, NO en D1): si D1 se queda sin cupo, el plan sigue andando.
// Una sola clave con todo el plan (son pocos cientos de renglones). Nada de esto va al repo, que es público.
//  - "¿Qué historias subo hoy?" se contesta directo desde acá, sin IA (respuestaDirecta): exacto y al toque.
//  - El agente de Redes propone y ajusta el plan en la charla (aplicarCambios con lo que devuelve la IA).
// API: GET/POST /panel/p/api/contenido (contrato en el README).
// ============================================================================
const AR = 3 * 3600e3, DIA = 86400e3, CLAVE = "contenido:v1";
export const CUENTAS = ["principal", "moda"];
export const TIPOS = ["historia", "video", "carrusel"];
export const NOM_CUENTA = { principal: "principal (te.importamos.arg)", moda: "moda (teimportamosmoda.arg)" };
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const diaAR = (ts = Date.now()) => new Date(ts - AR).toISOString().slice(0, 10);
const sumar = (dia, n) => new Date(Date.parse(dia + "T12:00:00Z") + n * DIA).toISOString().slice(0, 10);
export const lunesDe = (dia) => { const d = new Date(dia + "T12:00:00Z"); return sumar(dia, -((d.getUTCDay() + 6) % 7)); };
export const nombreDia = (dia) => { const d = new Date(dia + "T12:00:00Z"); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };
const txt = (v, n = 300) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const idDe = (x) => `${x.dia}|${x.cuenta}|${x.tipo}|${x.n}`;

// Almacén: KV de Cloudflare (env.KV) o, si no está, la tabla kv de D1 (simulaciones)
async function leerTodo(env) {
  try { const v = env.KV ? await env.KV.get(CLAVE) : (await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(CLAVE).first())?.v; return JSON.parse(v || "null")?.items || []; } catch { return []; }
}
async function guardarTodo(env, items) {
  const hoy = diaAR(), viejo = sumar(hoy, -60);
  const v = JSON.stringify({ items: items.filter((x) => x.dia >= viejo).sort((a, b) => a.dia.localeCompare(b.dia) || a.cuenta.localeCompare(b.cuenta) || a.tipo.localeCompare(b.tipo) || a.n - b.n), ts: Date.now() });
  if (env.KV) await env.KV.put(CLAVE, v);
  else await env.DB.prepare("INSERT INTO kv (k,v,exp) VALUES (?,?,NULL) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(CLAVE, v).run();
}

// Normaliza un renglón (de la API o de la IA). Tira error con un mensaje claro si algo no va.
export function normalizar(x, previo = {}) {
  const o = { ...previo };
  const dia = txt(x.dia ?? previo.dia, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || isNaN(Date.parse(dia))) throw new Error(`dia inválido "${dia}" (AAAA-MM-DD)`);
  const cuenta = txt(x.cuenta ?? previo.cuenta ?? "principal", 20).toLowerCase();
  if (!CUENTAS.includes(cuenta)) throw new Error(`cuenta "${cuenta}" no va (principal o moda)`);
  const tipo = txt(x.tipo ?? previo.tipo ?? "historia", 20).toLowerCase().replace(/s$/, "");
  if (!TIPOS.includes(tipo)) throw new Error(`tipo "${tipo}" no va (historia, video o carrusel)`);
  Object.assign(o, { dia, cuenta, tipo, n: Math.max(1, Math.min(20, Math.round(+(x.n ?? previo.n) || 1))) });
  for (const [k, n] of [["tema", 160], ["detalle", 600], ["palabra", 30], ["hora", 5], ["nota", 300], ["video", 40]]) if (x[k] !== undefined) o[k] = txt(x[k], n);
  if (o.palabra) o.palabra = o.palabra.toUpperCase();
  if (o.hora && !/^\d{1,2}:\d{2}$/.test(o.hora)) o.hora = "";
  if (x.estado !== undefined) { const e = txt(x.estado, 12).toLowerCase(); if (!["pendiente", "hecho"].includes(e)) throw new Error(`estado "${e}" no va (pendiente o hecho)`); o.estado = e; }
  if (x.propuesta !== undefined) o.propuesta = !!x.propuesta;
  if (x.fijo !== undefined) o.fijo = !!x.fijo;   // fijo: la replanificación no lo toca ni lo mueve
  o.estado = o.estado || "pendiente";
  if (!o.tema) throw new Error(`falta el tema de ${tipo} ${o.n} del ${dia}`);
  o.id = idDe(o);
  return o;
}

// Aplica cambios: {dia,cuenta,tipo,n,...} crea o actualiza ese lugar; {id, borrar:true} lo saca; {id, ...} edita.
export async function aplicarCambios(env, cambios, quien = "") {
  const items = await leerTodo(env), porId = new Map(items.map((x) => [x.id, x])), hechos = [], errores = [];
  for (const c of (Array.isArray(cambios) ? cambios : []).slice(0, 120)) {
    try {
      const previo = porId.get(c.id) || (c.dia && porId.get(idDe({ dia: c.dia, cuenta: c.cuenta || "principal", tipo: String(c.tipo || "historia").replace(/s$/, ""), n: Math.round(+c.n || 1) })));
      if (c.borrar) { if (previo) { porId.delete(previo.id); hechos.push("borrado " + previo.id); } continue; }
      const o = normalizar(c, previo || {});
      if (previo && previo.id !== o.id) porId.delete(previo.id);
      porId.set(o.id, { ...o, quien: txt(quien, 40), ts: Date.now() });
      hechos.push((previo ? "cambiado " : "nuevo ") + o.id);
    } catch (e) { errores.push(String(e?.message || e)); }
  }
  if (hechos.length) await guardarTodo(env, [...porId.values()]);
  return { hechos, errores };
}

export async function planEntre(env, desde, hasta) {
  return (await leerTodo(env)).filter((x) => x.dia >= desde && x.dia <= hasta);
}

// Videos de la pestaña Videos que están hechos y todavía no se publicaron (D1; si D1 no anda, se sigue sin ellos)
async function videosParaSubir(env) {
  try { return (await env.DB.prepare("SELECT codigo, titulo, cuenta FROM prod_videos WHERE estado='hecho' ORDER BY codigo").all()).results || []; } catch { return []; }
}

const linea = (x) => `${x.fijo ? "📌 " : ""}${x.tipo === "historia" ? "Historia" : x.tipo === "video" ? "Video" : "Carrusel"} ${x.n}${x.hora ? ` (${x.hora})` : ""}: ${x.tema}${x.detalle ? ` — ${x.detalle}` : ""}${x.palabra ? ` · palabra ${x.palabra}` : ""}${x.estado === "hecho" ? " ✓ ya subida" : ""}${x.propuesta ? " (propuesta sin confirmar)" : ""}`;
export function textoDia(items, dia) {
  const del = items.filter((x) => x.dia === dia);
  if (!del.length) return `${nombreDia(dia)}: nada cargado.`;
  return `${nombreDia(dia)}:\n` + CUENTAS.filter((c) => del.some((x) => x.cuenta === c)).map((c) => `Cuenta ${NOM_CUENTA[c]}\n` + del.filter((x) => x.cuenta === c).map((x) => "· " + linea(x)).join("\n")).join("\n");
}
// La lista que se agrega a la respuesta del agente: los días que tocó, como quedaron
export async function textoCambios(env, cambios) {
  const dias = [...new Set((cambios || []).map((c) => c.dia || String(c.id || "").split("|")[0]).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  if (!dias.length) return "";
  const items = await planEntre(env, dias[0], dias[dias.length - 1]);
  return dias.map((d) => textoDia(items, d)).join("\n\n");
}
// Para el prompt de los agentes: el plan de esta semana y la que viene, con id de cada renglón
export async function textoPlanContenido(env, hoy = diaAR()) {
  const desde = lunesDe(hoy), hasta = sumar(desde, 13), items = await planEntre(env, desde, hasta);
  const dias = Array.from({ length: 14 }, (_, i) => sumar(desde, i));
  return `HOY ES ${nombreDia(hoy)} (${hoy}).\n` + (items.length ? dias.filter((d) => items.some((x) => x.dia === d)).map((d) => `${d} ${nombreDia(d)}\n` + items.filter((x) => x.dia === d).map((x) => `  [${x.id}] ${x.cuenta} · ${linea(x)}`).join("\n")).join("\n") : "El plan de contenido está vacío para esta semana y la que viene.");
}

// ---------- "¿Qué historias subo hoy?": respuesta exacta sin IA ----------
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const RE_PLANEAR = /\b(propon|propone|propo|sugeri|sugeris|arma|armame|planifi|organiz|cambi|move|mov[eé]|reemplaz|agreg|borra|saca|pone|ideas?|por que|porque|que te parece|mejor)/;
// ¿Le pide al agente que proponga o cambie el plan? (para avisar si la IA no guardó nada)
export const pideCambioPlan = (texto) => { const t = norm(texto); return RE_PLANEAR.test(t) && /\b(historias?|videos?|carrusel|plan|semana|horarios?|dia|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(t); };
export function entenderPregunta(texto, hoy = diaAR()) {
  const t = norm(texto);
  if (RE_PLANEAR.test(t)) return null;   // quiere planificar o cambiar algo: eso lo hace el agente
  if (!/\b(historias?|videos?|carrusel(es)?|publico|publicar|subo|subir|toca|hay que)\b/.test(t)) return null;
  if (!/^(que|cuales|cual|y|hoy|manana|el|la|las|los|decime|dame|pasame)\b|\?|que (historias|videos|subo|publico|toca)/.test(t)) return null;
  let dias = null;
  if (/\bpasado manana\b/.test(t)) dias = [sumar(hoy, 2)];
  else if (/\bmanana\b/.test(t)) dias = [sumar(hoy, 1)];
  else if (/\bhoy\b/.test(t)) dias = [hoy];
  else if (/\besta semana\b|\bsemana\b/.test(t)) { const l = lunesDe(hoy); dias = Array.from({ length: 7 }, (_, i) => sumar(l, i)).filter((d) => d >= hoy); }
  else {
    const i = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"].findIndex((d) => new RegExp("\\b" + d + "\\b").test(t));
    if (i >= 0) { let d = hoy; for (let k = 0; k < 7 && new Date(d + "T12:00:00Z").getUTCDay() !== i; k++) d = sumar(d, 1); dias = [d]; }
  }
  if (!dias) return null;
  const tipos = TIPOS.filter((x) => new RegExp("\\b" + x).test(t));
  const cuentas = /\bmoda\b/.test(t) ? ["moda"] : /\bprincipal\b|te\.?importamos/.test(t) ? ["principal"] : CUENTAS;
  return { dias, tipos: tipos.length ? tipos : TIPOS, cuentas };
}
export async function respuestaDirecta(env, texto, hoy = diaAR()) {
  const p = entenderPregunta(texto, hoy);
  if (!p) return null;
  const items = (await planEntre(env, p.dias[0], p.dias[p.dias.length - 1])).filter((x) => p.tipos.includes(x.tipo) && p.cuentas.includes(x.cuenta));
  const que = p.tipos.length === 1 ? (p.tipos[0] === "historia" ? "historias" : p.tipos[0] === "video" ? "videos" : "carruseles") : "publicaciones";
  const fem = que === "historias" || que === "publicaciones", cargadas = fem ? "cargadas" : "cargados", las = fem ? "las" : "los";
  const partes = p.dias.map((d) => {
    const del = items.filter((x) => x.dia === d);
    if (!del.length) return `${nombreDia(d)}: no hay ${que} ${cargadas} en el plan.`;
    const falta = del.filter((x) => x.estado !== "hecho"), ya = del.length - falta.length;
    return `${nombreDia(d)}${falta.length ? `, hay que subir ${falta.length}` : ", ya está todo subido"}${ya && falta.length ? ` (${ya} ya subidas)` : ""}:\n` +
      CUENTAS.filter((c) => del.some((x) => x.cuenta === c)).map((c) => `Cuenta ${NOM_CUENTA[c]}\n` + del.filter((x) => x.cuenta === c).map((x) => "· " + linea(x)).join("\n")).join("\n");
  });
  let extra = "";
  if (p.tipos.includes("video") && p.dias[0] === hoy) {
    const v = (await videosParaSubir(env)).filter((x) => p.cuentas.includes(x.cuenta));
    if (v.length) extra = `\n\nVideos terminados que todavía no se publicaron (pestañas Videos): ${v.map((x) => `${x.codigo}${x.titulo ? " · " + x.titulo : ""} (${x.cuenta})`).join(", ")}.`;
  }
  const vacio = !items.length;
  return { respuesta: partes.join("\n\n") + extra + (vacio ? `\n\nSi querés, pedile al agente de Redes: "proponeme ${las} ${que} de esta semana".` : ""), directa: true };
}

// "Dale" / "confirmado" con una propuesta pendiente: se confirma toda la propuesta de hoy en adelante, sin IA
export async function confirmarSiAprueba(env, texto, hoy = diaAR()) {
  const t = norm(texto).replace(/[!.¡ ]+$/g, "").trim();
  if (!/^(dale|va|ok|okey|si|listo|perfecto|de una|confirmo|confirmado|confirmada|aprobado|aprobada|apruebo|me gusta)( (la propuesta|el plan|todo|asi))?$/.test(t)) return null;
  const prop = (await planEntre(env, hoy, sumar(hoy, 62))).filter((x) => x.propuesta);
  if (!prop.length) return null;
  await aplicarCambios(env, prop.map((x) => ({ id: x.id, propuesta: false })), "manuel");
  const dias = [...new Set(prop.map((x) => x.dia))];
  return { respuesta: `Listo, confirmé la propuesta: ${prop.length} publicaciones entre el ${nombreDia(dias[0])} y el ${nombreDia(dias[dias.length - 1])}. Ya son el plan; las ves en "Lo que hay que publicar" y te las digo cuando preguntes qué subir.` };
}
// ---------- REPLANIFICAR: Manuel da una orientación y se rearma el día; lo que no entra pasa al día siguiente ----------
// La IA solo decide QUÉ va hoy (lista corta por cuenta). Mover, renumerar y correr lo desplazado lo hace este código,
// sin tope de renglones. Antes de tocar nada se guarda una copia para poder deshacer con un botón o diciendo "deshacé".
const RE_ORIENTAR = /\b(orient\w*|enfoc\w*|enfoqu\w*|reorden\w*|replanif\w*|reacomod\w*|reorganiz\w*|prioriz\w*|readapt\w*|adapt\w*|foco|centremos|cambiemos todo|todo (a|para|sobre))\b/;
export const pideReplanificar = (texto) => { const t = norm(texto); return RE_ORIENTAR.test(t) && /\b(historias?|videos?|carrusel\w*|plan|hoy|manana|todo|todas|estructura|semana)\b/.test(t); };
const RE_DESHACER = /^(deshace|deshacelo|deshacer|volve atras|volve para atras|como estaba|dejalo como estaba|no,? deshace\w*)( (la replanificacion|el cambio|todo|eso))?$/;
export const pideDeshacer = (texto) => RE_DESHACER.test(norm(texto).replace(/[!.¡ ]+$/g, "").replace(/[é]/g, "e").trim());
// "Pasá lo que no subí (hoy) a mañana": sin IA
export const pideArrastrar = (texto) => { const t = norm(texto); return /\b(pas\w*|move\w*|corr\w*|llev\w*|dej\w*)\b/.test(t) && /\b(no (las |lo )?(subi|subo|llego|llegue)|pendientes?|quedaron|lo que falta|que faltan?|sin subir)\b/.test(t) && /\bmanana\b/.test(t); };
// Qué entiende de la orden: qué cuentas, qué tipo y desde qué día
export function alcanceOrden(texto, hoy = diaAR()) {
  const t = norm(texto);
  const cuentas = /\bmoda\b/.test(t) && !/\bprincipal\b/.test(t) ? ["moda"] : /\bprincipal\b/.test(t) && !/\bmoda\b/.test(t) ? ["principal"] : /\b(las dos|ambas|todas las cuentas)\b/.test(t) ? CUENTAS : ["principal"];
  const tipo = /\bvideos?\b/.test(t) && !/\bhistorias?\b/.test(t) ? "video" : /\bcarrusel/.test(t) && !/\bhistorias?\b/.test(t) ? "carrusel" : "historia";
  const dia = /\bmanana\b/.test(t) && !/\bhoy\b/.test(t) ? sumar(hoy, 1) : hoy;
  return { cuentas, tipo, dia };
}
const fijoO = (x) => x.estado === "hecho" || x.fijo;
// Mete "llegan" en "dia" ANTES del cierre con palabra de ese día (el día crece; no empuja a los siguientes).
// Una historia de cierre (con palabra) que llega a un día que ya tiene su cierre no se mueve: se saca (queda en la copia para deshacer).
// Solo si el día pasa de 8 renglones, lo que sobra va al día siguiente.
const TOPE_DIA = 8;
function encolar(items, llegan, { dia, cuenta, tipo }, movidas, sacadas = [], tope = 7) {
  let cola = llegan.slice();
  for (let k = 0; cola.length && k < tope; k++, dia = sumar(dia, 1)) {
    const del = items.filter((x) => x.dia === dia && x.cuenta === cuenta && x.tipo === tipo).sort((a, b) => a.n - b.n);
    const tieneCierre = del.some((x) => x.palabra);
    if (tieneCierre) { for (const x of cola.filter((y) => y.palabra)) sacadas.push({ tema: x.tema, de: x.dia }); cola = cola.filter((y) => !y.palabra); }
    if (!cola.length) break;
    const fijos = del.filter(fijoO), libres = del.filter((x) => !fijoO(x));
    let iCierre = -1; for (let q = libres.length - 1; q >= 0; q--) if (libres[q].palabra) { iCierre = q; break; }
    const orden = iCierre >= 0 ? [...libres.slice(0, iCierre), ...cola, ...libres.slice(iCierre)] : [...libres, ...cola];
    const lugar = Math.max(0, TOPE_DIA - fijos.length);
    // si no entra todo, lo que sobra son los que llegaron (los del día quedan)
    const sobran = orden.length > lugar ? cola.slice(cola.length - (orden.length - lugar)) : [];
    const entran = orden.filter((x) => !sobran.includes(x));
    for (const x of libres) items.splice(items.indexOf(x), 1);
    numerar(items, fijos, entran, { dia, cuenta, tipo }, movidas);
    cola = sobran;
  }
}
// Pone los renglones de "nuevos" en ese día en los números que dejan libres los fijos
function numerar(items, fijos, nuevos, { dia, cuenta, tipo }, movidas) {
  const usados = new Set(fijos.map((x) => x.n)); let n = 1;
  for (const x of nuevos) {
    while (usados.has(n)) n++;
    const de = x.dia;
    const o = { ...x, dia, cuenta, tipo, n, propuesta: true, quien: "replanificación", ts: Date.now() };
    if (de && de !== dia) { o.nota = txt(`movida desde el ${nombreDia(de)}`, 300); movidas.push({ tema: x.tema, de, a: dia }); }
    o.id = idDe(o); items.push(o); usados.add(n);
  }
}
// orden: { [cuenta]: [ {id} para dejar uno que ya estaba | {tema, detalle, palabra} nuevo ] }
export async function replanificar(env, orden, { dia = diaAR(), tipo = "historia" } = {}) {
  const items = await leerTodo(env), copia = JSON.parse(JSON.stringify(items));
  const porId = new Map(items.map((x) => [x.id, x])), movidas = [], sacadas = [], hoyQueda = {}, errores = [];
  for (const [cuenta, lista] of Object.entries(orden || {})) {
    if (!CUENTAS.includes(cuenta) || !Array.isArray(lista) || !lista.length) continue;
    const del = items.filter((x) => x.dia === dia && x.cuenta === cuenta && x.tipo === tipo);
    const fijos = del.filter(fijoO), libres = del.filter((x) => !fijoO(x));
    const nuevos = [], usados = new Set();
    for (const r of lista.slice(0, 10)) {
      const previo = r?.id ? porId.get(r.id) : null;
      if (previo) { if (!fijoO(previo) && !usados.has(previo.id) && previo.cuenta === cuenta && previo.tipo === tipo) { usados.add(previo.id); nuevos.push(previo); } continue; }
      const tema = txt(r?.tema, 160); if (!tema) { errores.push("un renglón sin tema"); continue; }
      nuevos.push({ tema, detalle: txt(r.detalle, 600), palabra: txt(r.palabra, 30).toUpperCase(), estado: "pendiente" });
    }
    if (!nuevos.length) continue;
    // Lo que estaba hoy y no quedó: se corre a mañana (al principio), y lo de mañana se corre si no entra
    const desplazados = libres.filter((x) => !usados.has(x.id));
    for (const x of [...libres, ...nuevos.filter((y) => y.id && y.dia !== dia)]) { const i = items.indexOf(x); if (i >= 0) items.splice(i, 1); }
    numerar(items, fijos, nuevos, { dia, cuenta, tipo }, []);
    encolar(items, desplazados, { dia: sumar(dia, 1), cuenta, tipo }, movidas, sacadas);
    hoyQueda[cuenta] = items.filter((x) => x.dia === dia && x.cuenta === cuenta && x.tipo === tipo).sort((a, b) => a.n - b.n);
  }
  if (!Object.keys(hoyQueda).length) return { ok: false, errores: errores.length ? errores : ["no llegó ninguna historia para hoy"] };
  await guardarCopia(env, copia);
  await guardarTodo(env, items);
  return { ok: true, dia, hoy: hoyQueda, movidas, sacadas, errores };
}
// "Pasá lo que no subí a mañana": lo pendiente (no fijo) de ese día va al principio del siguiente
export async function arrastrar(env, { dia = diaAR(), cuentas = CUENTAS, tipo = "historia" } = {}) {
  const items = await leerTodo(env), copia = JSON.parse(JSON.stringify(items)), movidas = [], sacadas = [];
  for (const cuenta of cuentas) {
    const pend = items.filter((x) => x.dia === dia && x.cuenta === cuenta && x.tipo === tipo && !fijoO(x)).sort((a, b) => a.n - b.n);
    if (!pend.length) continue;
    for (const x of pend) items.splice(items.indexOf(x), 1);
    encolar(items, pend, { dia: sumar(dia, 1), cuenta, tipo }, movidas, sacadas);
  }
  if (!movidas.length && !sacadas.length) return { ok: false, movidas, sacadas };
  await guardarCopia(env, copia); await guardarTodo(env, items);
  return { ok: true, movidas, sacadas };
}
const CLAVE_COPIA = "contenido:deshacer";
async function guardarCopia(env, items) {
  const v = JSON.stringify({ items, ts: Date.now() });
  if (env.KV) await env.KV.put(CLAVE_COPIA, v, { expirationTtl: 3 * 86400 });
  else await env.DB.prepare("INSERT INTO kv (k,v,exp) VALUES (?,?,NULL) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(CLAVE_COPIA, v).run();
}
async function leerCopia(env) { try { const v = env.KV ? await env.KV.get(CLAVE_COPIA) : (await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(CLAVE_COPIA).first())?.v; return JSON.parse(v || "null"); } catch { return null; } }
async function borrarCopia(env) { try { if (env.KV) await (env.KV.delete ? env.KV.delete(CLAVE_COPIA) : env.KV.put(CLAVE_COPIA, "null")); else await env.DB.prepare("DELETE FROM kv WHERE k=?").bind(CLAVE_COPIA).run(); } catch {} }
export async function deshacer(env) {
  const c = await leerCopia(env); if (!c?.items) return { ok: false, error: "No hay ninguna replanificación para deshacer." };
  await guardarTodo(env, c.items); await borrarCopia(env);
  return { ok: true, ts: c.ts };
}
export async function hayDeshacer(env) { const c = await leerCopia(env); return c?.items ? c.ts : null; }
// Texto de lo que quedó (para el chat)
export function textoReplan(r) {
  const L = [];
  for (const [c, l] of Object.entries(r.hoy || {})) L.push(`Cuenta ${NOM_CUENTA[c]}, ${nombreDia(r.dia)}:\n` + l.map((x) => "· " + linea(x)).join("\n"));
  if (r.movidas?.length) L.push("Pasan a otro día (antes del cierre de ese día):\n" + r.movidas.map((m) => `· ${m.tema} → ${nombreDia(m.a)}`).join("\n"));
  if (r.sacadas?.length) L.push("No las paso (el día siguiente ya tiene su cierre con palabra):\n" + r.sacadas.map((m) => `· ${m.tema}`).join("\n"));
  return L.join("\n\n");
}
// ---------- API ----------
export async function apiContenido(env, req, url, body, quien) {
  const hoy = diaAR();
  if (req.method !== "POST") {
    const desde = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get("desde") || "") ? url.searchParams.get("desde") : lunesDe(hoy);
    const hasta = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get("hasta") || "") ? url.searchParams.get("hasta") : sumar(desde, 6);
    return { hoy, desde, hasta, items: await planEntre(env, desde, hasta), videos: await videosParaSubir(env), deshacer: await hayDeshacer(env) };
  }
  const b = body || {}, a = txt(b.accion, 20);
  if (a === "guardar") { const r = await aplicarCambios(env, Array.isArray(b.items) ? b.items : [b], quien); return { ok: !r.errores.length, ...r }; }
  if (a === "estado") { const r = await aplicarCambios(env, [{ id: b.id, estado: b.estado }], quien); return { ok: !r.errores.length, ...r }; }
  if (a === "borrar") { const r = await aplicarCambios(env, [{ id: b.id, borrar: true }], quien); return { ok: true, ...r }; }
  if (a === "confirmar") {   // la propuesta de una semana pasa a ser el plan
    const l = lunesDe(/^\d{4}-\d{2}-\d{2}$/.test(b.semana || "") ? b.semana : hoy), items = await planEntre(env, l, sumar(l, 6));
    const r = await aplicarCambios(env, items.filter((x) => x.propuesta).map((x) => ({ id: x.id, propuesta: false })), quien); return { ok: true, ...r };
  }
  if (a === "fijo") { const r = await aplicarCambios(env, [{ id: b.id, fijo: !!b.fijo }], quien); return { ok: !r.errores.length, ...r }; }
  if (a === "deshacer") return await deshacer(env);
  if (a === "arrastrar") return await arrastrar(env, { dia: /^\d{4}-\d{2}-\d{2}$/.test(b.dia || "") ? b.dia : hoy, cuentas: CUENTAS.includes(b.cuenta) ? [b.cuenta] : CUENTAS });
  return { ok: false, error: `accion desconocida "${a}" (guardar, estado, borrar, confirmar, fijo, deshacer o arrastrar)` };
}
