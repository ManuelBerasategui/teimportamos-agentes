// Tablero nuevo (/panel/p): lo que se usa todos los días y nada más.
//  - Para hacer: TODOS los chats que necesitan algo, ordenados por cercanía a la venta (pago > ya cotizado > falta cotizar > seguimiento > consulta nueva).
//  - Equipo: chats y mensajes contestados por persona, guardados por día en eq_dia (se pueden ver semana y mes).
//  - Ventas: las carga el equipo con el botón "Vendido" (monto, ganancia, línea). Es la fuente de verdad de la plata.
//  - Origen: links de WhatsApp con código "(H3)"; cuando alguien escribe desde ese link, el chat queda marcado con su origen.
// No manda mensajes a nadie. Solo lee y guarda en D1.
import { seguimientos, nombreDisp, cargarMapaEquipo, esBotTexto, anotarSegManuales, aprenderSeguimientos } from "./lector.js";
import { esCierre } from "./cierre.js";
import { listarProspectos, editarProspecto } from "./prospeccion.js";
import { estadoIA } from "./ia-alterna.js";
import { esquemaAlDia, marcarEsquema, columnaYaEsta } from "./esquema.js";

const AR = 3 * 3600e3, DIA = 86400e3;
export const diaAR = (ts = Date.now()) => new Date(ts - AR).toISOString().slice(0, 10);
const inicioDia = (dia) => Date.parse(dia + "T00:00:00Z") + AR;
const NUMERO_805 = "5493418051515";
export const LINEAS = ["Cupo / compra grupal", "A medida (China)", "Catálogo / grupos", "Paraguay", "Proveedor local", "Informe de proveedores", "Otro"];
export const CANALES = { H: "Historia", B: "Bio de Instagram", A: "Anuncio", P: "Prospección", G: "Grupo de WhatsApp", T: "TikTok", W: "Web", O: "Otro" };
const RE_SPAM = /comprobaci[oó]n r[aá]pida|est[aá]s ofreciendo \*\*|this is an automated|mensaje autom[aá]tico de/i;
const RE_PAGO = /transfer|se[ñn]a\b|comprobante|alias|cbu|cvu|ya (te )?pagu|c[oó]mo (te )?pago|link de pago|mercado ?pago|abon[oéa]/i;
const RE_NO_VENDEMOS = /vap|elf ?bar|\bpods?\b/i;

let listo = false;
export async function prepararTablero(env) {
  if (listo) return;
  if (await esquemaAlDia(env, "tablero", prepararTablero)) { listo = true; return; }
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS eq_dia (dia TEXT, persona TEXT, chats INTEGER, mensajes INTEGER, act INTEGER, PRIMARY KEY (dia, persona))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS ventas (id TEXT PRIMARY KEY, ts INTEGER, conv TEXT, nombre TEXT, producto TEXT, monto REAL, moneda TEXT, ganancia REAL, linea TEXT, quien TEXT, nota TEXT)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS ventas_ts ON ventas(ts)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS origenes (codigo TEXT PRIMARY KEY, nombre TEXT, canal TEXT, creado INTEGER, quien TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER)"),
    // Atribución por evento: un contacto que YA existía y escribe con "(H5)" suma a H5 sin pisar su origen original (w_conv.origen_cod)
    env.DB.prepare("CREATE TABLE IF NOT EXISTS origen_ev (conv TEXT, codigo TEXT, ts INTEGER, PRIMARY KEY (conv, codigo))"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS origen_ev_cod ON origen_ev(codigo)"),
  ]);
  let completo = true;
  for (const col of ["origen_cod TEXT", "cierre_ts INTEGER", "nota TEXT", "nota_ts INTEGER", "nota_para TEXT", "nota_quien TEXT"]) await env.DB.prepare("ALTER TABLE w_conv ADD COLUMN " + col).run().catch((e) => { if (!columnaYaEsta(e)) completo = false; });
  listo = true;
  if (completo) await marcarEsquema(env, "tablero", prepararTablero);   // si w_conv todavía no existía, se reintenta en el próximo arranque
}
const kvGet = async (env, k) => (await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(k).first().catch(() => null))?.v ?? null;
const kvPut = (env, k, v) => env.DB.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)").bind(k, String(v)).run();
const todas = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];

// ---------------------------------------------------------------------------
// Equipo: cuántos chats y mensajes contestó cada persona cada día (queda guardado para siempre en eq_dia)
export async function calcularDiaEquipo(env, dia) {
  await cargarMapaEquipo(env);
  const d0 = inicioDia(dia);
  const ms = await todas(env, "SELECT conv, autor, texto FROM w_msg WHERE ts>=? AND ts<? AND grupo=0 AND yo=1 AND hist=0", d0, d0 + DIA);
  const P = {};
  for (const m of ms) {
    if (esBotTexto(m.texto)) continue;
    const n = nombreDisp(m.autor); if (!n) continue;
    const p = P[n] || (P[n] = { chats: new Set(), mensajes: 0 }); p.mensajes++; p.chats.add(m.conv);
  }
  const ops = [env.DB.prepare("DELETE FROM eq_dia WHERE dia=?").bind(dia)];
  for (const [n, p] of Object.entries(P)) ops.push(env.DB.prepare("INSERT INTO eq_dia (dia, persona, chats, mensajes, act) VALUES (?,?,?,?,?)").bind(dia, n, p.chats.size, p.mensajes, Date.now()));
  await env.DB.batch(ops);
  return P;
}

// Cron (cada minuto llama, trabaja cada 10): hoy, ayer cerrado una vez, y relleno hacia atrás de a 15 días hasta el primer mensaje guardado
export async function cronTablero(env) {
  if (!env.DB) return;
  await prepararTablero(env);
  // Cuidado con el cupo gratis de D1 (5 millones de filas leídas por día): todo lo pesado corre espaciado.
  const horaAR = new Date(Date.now() - AR).getUTCHours();
  const segAct = +((await kvGet(env, "tab_segs_ts")) || 0);
  if (horaAR >= 8 && horaAR < 24 && Date.now() - segAct > 120 * 60e3) await refrescarSegs(env).catch((e) => console.log("segs", e?.message || e));
  const ult = +((await kvGet(env, "tab_ult")) || 0);
  if (Date.now() - ult < 60 * 60e3) return;   // equipo y objetivos: una vez por hora alcanza
  if (horaAR >= 8 && Date.now() - +((await kvGet(env, "obj_ts")) || 0) > 60 * 60e3) { await calcularSeguimientosDia(env, diaAR()).catch((e) => console.log("obj", e?.message || e)); await kvPut(env, "obj_ts", Date.now()); }
  const ayerO = diaAR(Date.now() - DIA);
  // Una sola vez (19/11): rearmar los últimos 30 días para registrar el texto real de los seguimientos a mano y que la IA aprenda de ellos
  {
    let pend = null; try { pend = JSON.parse((await kvGet(env, "seg_mano_backfill")) || "null"); } catch {}
    if (pend === null) { pend = Array.from({ length: 30 }, (_, i) => diaAR(Date.now() - (i + 2) * DIA)); await kvPut(env, "seg_mano_backfill", JSON.stringify(pend)); }
    if (pend.length && horaAR >= 1 && horaAR < 7) {   // de madrugada, de a uno por pasada, para no cargar D1
      for (const d of pend.splice(0, 6)) await calcularSeguimientosDia(env, d).catch((e) => console.log("backfill seg", e?.message || e));
      await kvPut(env, "seg_mano_backfill", JSON.stringify(pend));
      if (!pend.length) await aprenderSeguimientos(env).catch((e) => console.log("aprender seg", e?.message || e));
    }
  }
  if (!(await kvGet(env, "objfin:" + ayerO))) { await calcularSeguimientosDia(env, ayerO).catch(() => {}); await kvPut(env, "objfin:" + ayerO, 1); }
  if ((await kvGet(env, "perdidos_dia")) !== diaAR()) { await perdidosAutomaticos(env).catch((e) => console.log("perdidos", e?.message || e)); await kvPut(env, "perdidos_dia", diaAR()); }
  await kvPut(env, "tab_ult", Date.now());
  const hoy = diaAR(), ayer = diaAR(Date.now() - DIA);
  await calcularDiaEquipo(env, hoy);
  if (!(await kvGet(env, "eqdia_fin:" + ayer))) { await calcularDiaEquipo(env, ayer); await kvPut(env, "eqdia_fin:" + ayer, Date.now()); }
  let primero = await kvGet(env, "eqdia_primero");
  if (!primero) { const r = await env.DB.prepare("SELECT MIN(ts) t FROM w_msg WHERE grupo=0 AND hist=0").first().catch(() => null); primero = r?.t ? diaAR(r.t) : hoy; await kvPut(env, "eqdia_primero", primero); }
  let hasta = (await kvGet(env, "eqdia_bf")) || ayer;   // último día ya rellenado hacia atrás
  const minimo = diaAR(Date.now() - 150 * DIA); if (primero < minimo) primero = minimo;
  for (let i = 0; i < 4 && hasta > primero; i++) { hasta = diaAR(inicioDia(hasta) - DIA / 2); await calcularDiaEquipo(env, hasta); }
  await kvPut(env, "eqdia_bf", hasta);
  await detectarOrigen(env).catch((e) => console.log("origen", e?.message || e));
}

// Seguimientos precalculados (son lentos: ~10 s). El panel lee la copia; el cron la renueva cada 3 minutos.
export async function refrescarSegs(env) {
  const segs = await seguimientos(env).catch(() => []);
  const liv = segs.map((s) => ({ conv: s.conv, nombre: s.nombre, producto: s.producto, revisado: !!s.revisado, dueno: !!s.dueno, situacion: s.situacion || 0, llamada: s.llamada || "", sit_texto: s.sit_texto || "",
    puntaje: s.puntaje || 0, presup_usd: s.presup_usd || 0, ult_texto: String(s.ult_texto || "").slice(0, 160), borrador: s.borrador || "", toque: s.toque || 1, dias_cot: s.dias_cot ?? null }));
  await kvPut(env, "tab_segs", JSON.stringify(liv)); await kvPut(env, "tab_segs_ts", Date.now());
  await anotarCandidatos(env, liv).catch((e) => console.log("cand", e?.message || e));
  return liv;
}
async function segsGuardados(env) {
  try { const v = await kvGet(env, "tab_segs"); if (v) return JSON.parse(v); } catch {}
  return refrescarSegs(env);
}

// Perdidos automáticos: cotizado o negociando, el cliente no escribe hace 12+ días y lo último fue un mensaje nuestro de hace 5+ días
// (ya se le hicieron los seguimientos). Si el cliente vuelve a escribir, la IA del lector lo reclasifica sola.
export async function perdidosAutomaticos(env) {
  const ahora = Date.now();
  const r = await env.DB.prepare(`UPDATE w_conv SET etapa='perdido', motivo=COALESCE(NULLIF(motivo,''),'no respondió (automático)'), cierre_ts=?
    WHERE grupo=0 AND etapa IN ('cotizado','negociando') AND ult_yo=1 AND COALESCE(ult_cliente_ts,0)<? AND COALESCE(ult_yo_ts,0)<?`).bind(ahora, ahora - 12 * DIA, ahora - 5 * DIA).run();
  return r?.meta?.changes || 0;
}

// ---------------------------------------------------------------------------
// Origen del lead: "(H3)" al final del mensaje precargado del link. También reconoce los textos de siempre.
export async function detectarOrigen(env, limite = 80) {
  await prepararTablero(env);
  const cods = Object.fromEntries((await todas(env, "SELECT codigo, canal FROM origenes")).map((o) => [o.codigo, o.canal]));
  await codigosEnMensajes(env, cods).catch((e) => console.log("origen_ev", e?.message || e));
  const completo = (await kvGet(env, "origen_bf")) === "1";   // después de la primera pasada solo mira los últimos 2 días
  const convs = await todas(env, "SELECT conv, origen FROM w_conv WHERE grupo=0 AND origen_cod IS NULL AND primer_ts>=? ORDER BY primer_ts DESC LIMIT ?", Date.now() - (completo ? 2 : 90) * DIA, limite);
  if (!convs.length && !completo) await kvPut(env, "origen_bf", "1");
  if (!convs.length) return 0;
  const ops = [];
  for (const c of convs) {
    const ms = await todas(env, "SELECT texto FROM w_msg WHERE conv=? AND yo=0 AND COALESCE(texto,'')<>'' ORDER BY ts LIMIT 3", c.conv);
    const t = ms.map((m) => m.texto).join(" ");
    const cod = (t.match(/\(([A-Z]\d{1,4})\)/) || [])[1];
    if (cod && cods[cod]) { ops.push(env.DB.prepare("UPDATE w_conv SET origen_cod=?, origen=? WHERE conv=?").bind(cod, cods[cod], c.conv)); continue; }
    let o = c.origen || "";
    if (!o && /vi un video tuyo/i.test(t)) o = "Instagram/TikTok (sin código)";
    else if (!o && /vengo del asistente/i.test(t)) o = "Web";
    ops.push(env.DB.prepare("UPDATE w_conv SET origen_cod='', origen=? WHERE conv=?").bind(o || null, c.conv));
  }
  for (let i = 0; i < ops.length; i += 50) await env.DB.batch(ops.slice(i, i + 50));
  return ops.length;
}

// Códigos en CUALQUIER mensaje nuevo de un cliente (también de contactos que ya existían): se guarda un evento por chat y código
// en origen_ev. Avanza por rowid (orden de llegada a D1), no por la hora del mensaje: si el lector se cae y después baja
// los mensajes atrasados con su hora original, igual se leen. La primera vez arranca desde los últimos 7 días.
export async function codigosEnMensajes(env, cods, lote = 2000) {
  if (!Object.keys(cods).length) return 0;
  const tope = (await env.DB.prepare("SELECT MAX(rowid) r FROM w_msg").first())?.r || 0;
  let desde = await kvGet(env, "origen_ev_row");
  if (desde === null) desde = ((await env.DB.prepare("SELECT MIN(rowid) r FROM w_msg WHERE ts>=?").bind(Date.now() - 7 * DIA).first())?.r || tope + 1) - 1;
  desde = +desde;
  if (desde >= tope) return 0;
  const ms = await todas(env, "SELECT rowid r, conv, texto, ts FROM w_msg WHERE rowid>? AND rowid<=? AND grupo=0 AND yo=0 AND texto LIKE '%(%' ORDER BY rowid LIMIT ?", desde, tope, lote);
  const ops = [];
  for (const m of ms) for (const [, cod] of String(m.texto || "").matchAll(/\(([A-Z]\d{1,4})\)/g))
    if (cods[cod]) ops.push(env.DB.prepare("INSERT OR IGNORE INTO origen_ev (conv, codigo, ts) VALUES (?,?,?)").bind(m.conv, cod, m.ts || Date.now()));
  for (let i = 0; i < ops.length; i += 50) await env.DB.batch(ops.slice(i, i + 50));
  await kvPut(env, "origen_ev_row", ms.length === lote ? ms[ms.length - 1].r : tope);
  return ops.length;
}

// ---------------------------------------------------------------------------
// Para hacer: todo lo que necesita algo, ordenado por cercanía a la venta
const CATS = {
  recordatorio: { orden: -1, titulo: "Recordatorios de hoy (notas)" },
  venta: { orden: 0, titulo: "¿Se vendió? El agente detectó una venta: confirmala" },
  pago: { orden: 1, titulo: "Pago, seña o comprobante" },
  cotizado: { orden: 2, titulo: "Ya cotizado y espera respuesta" },
  cotizar: { orden: 3, titulo: "Falta cotizar" },
  llamar: { orden: 4, titulo: "Llamar o manejarlo vos" },
  consulta: { orden: 5, titulo: "Consulta sin responder" },
  seguimiento: { orden: 6, titulo: "Seguimiento que toca hoy" },
};
export async function paraHacer(env) {
  const ahora = Date.now();
  const filas = await todas(env, `SELECT conv, nombre, producto, etapa, accion, puntaje, presup_usd, perfil, ult_yo, ult_texto, ult_cliente_ts, ult_yo_ts, cot_pend, visto_ts, cierre_ts
    FROM w_conv WHERE ult_cliente_ts>=? AND grupo=0 AND archivado=0 AND COALESCE(prov,0)=0 AND COALESCE(etapa,'') NOT IN ('vendido','perdido','no_cliente')`, ahora - 10 * DIA);
  const items = new Map();
  const poner = (cat, c, extra = {}) => {
    const prev = items.get(c.conv);
    if (prev && CATS[prev.cat].orden <= CATS[cat].orden) return;
    items.set(c.conv, { cat, conv: c.conv, nombre: c.nombre || "", producto: c.producto || "", que: String(c.accion || "").replace(/\|p\d+$/, ""), puntaje: c.puntaje || 0, usd: c.presup_usd || 0,
      espera_h: Math.round((ahora - (c.ult_cliente_ts || ahora)) / 36e5), ultimo: String(c.ult_texto || "").replace(/\s+/g, " ").slice(0, 140), ...extra });
  };
  for (const c of filas) {
    if (c.ult_yo || (c.ult_yo_ts || 0) > (c.ult_cliente_ts || 0)) continue;              // lo último lo escribimos nosotros
    if ((c.cierre_ts || 0) >= (c.ult_cliente_ts || 0) || (c.visto_ts || 0) >= (c.ult_cliente_ts || 0)) continue;   // ya marcado como listo
    if (esCierre(c.ult_texto) || RE_SPAM.test(c.ult_texto || "") || RE_NO_VENDEMOS.test(c.producto || "")) continue;
    if (RE_PAGO.test(c.ult_texto || "") || RE_PAGO.test(c.accion || "")) poner("pago", c);
    else if (["cotizado", "negociando"].includes(c.etapa)) poner("cotizado", c);
    else if (c.cot_pend || c.etapa === "falta_cotizar") poner("cotizar", c);
    else poner("consulta", c);
  }
  // Ventas que el agente detectó en la charla y nadie confirmó todavía
  const vend = await todas(env, `SELECT h.conv, MAX(h.ts) ts, MAX(h.dato) dato, c.nombre, c.producto, c.presup_usd, c.cierre_ts FROM w_hito h JOIN w_conv c ON c.conv=h.conv
    WHERE h.tipo='venta' AND h.ts>=? AND COALESCE(h.oculto,0)=0 AND NOT EXISTS (SELECT 1 FROM ventas v WHERE v.conv=h.conv AND v.ts>=h.ts-3*86400000) GROUP BY h.conv`, ahora - 14 * DIA).catch(() => []);
  for (const v of vend) if ((v.cierre_ts || 0) < v.ts) poner("venta", { conv: v.conv, nombre: v.nombre, producto: v.producto, presup_usd: v.presup_usd, accion: "Detectado: " + String(v.dato || "venta").slice(0, 100) + ". Si es así tocá Vendido; si no, Listo.", ult_cliente_ts: v.ts });
  // Seguimientos (el agente ya decide a quién y redacta el mensaje). Los que van al dueño pasan a "Llamar".
  const segs = await segsGuardados(env);
  const cierres = Object.fromEntries((await todas(env, "SELECT conv, cierre_ts FROM w_conv WHERE cierre_ts IS NOT NULL AND cierre_ts>=?", ahora - 3 * DIA)).map((x) => [x.conv, x.cierre_ts]));
  // Al día: si ya le escribimos hoy, o ya está vendido/perdido/archivado, no se muestra aunque la lista guardada sea de hace un rato
  const hechos = new Set((await todas(env, "SELECT conv FROM w_conv WHERE grupo=0 AND (COALESCE(ult_yo_ts,0)>=? OR etapa IN ('vendido','perdido','no_cliente') OR archivado=1)", inicioDia(diaAR())).catch(() => [])).map((x) => x.conv));
  for (const s of segs) {
    if (cierres[s.conv] || hechos.has(s.conv) || !s.revisado || !s.borrador && !s.dueno) continue;   // solo los que la IA ya revisó y decidió seguir hoy (el resto lo revisa el cron durante el día)
    if (s.dueno && !(s.situacion === 8 || s.llamada || (s.presup_usd || 0) > 1000)) s.dueno = false;   // perfil A/B solo, sin monto ni negociación: seguimiento normal
    const c = { conv: s.conv, nombre: s.nombre, producto: s.producto, accion: s.dueno ? (s.llamada || "Pedido grande o negociación: conviene llamarlo") : (s.sit_texto || "Toca seguimiento"), puntaje: s.puntaje, presup_usd: s.presup_usd, ult_texto: s.ult_texto };
    poner(s.dueno ? "llamar" : "seguimiento", c, { borrador: s.borrador || "", toque: s.toque || 1, dias: s.dias_cot ?? null });
  }
  const porValor = new Set(["llamar", "seguimiento"]);   // en estas manda la plata en juego; en las demás, qué tan caliente está y cuánto espera
  // Notas del equipo: las que vencen hoy van arriba de todo; las demás se muestran en su tarjeta
  const notas = await todas(env, "SELECT conv, nombre, producto, presup_usd, puntaje, nota, nota_para, nota_quien FROM w_conv WHERE nota IS NOT NULL AND nota<>''").catch(() => []);
  const hoyD = diaAR();
  for (const n of notas) {
    if (n.nota_para && n.nota_para <= hoyD) { items.delete(n.conv); poner("recordatorio", { ...n, accion: n.nota, ult_cliente_ts: ahora }, { para: n.nota_para }); }
    const it = items.get(n.conv); if (it) { it.nota = n.nota; it.nota_para = n.nota_para || ""; }
  }
  const lista = [...items.values()].sort((a, b) => CATS[a.cat].orden - CATS[b.cat].orden || (porValor.has(a.cat) ? b.usd - a.usd || b.puntaje - a.puntaje : b.puntaje - a.puntaje || b.espera_h - a.espera_h));
  return { lista: lista.slice(0, 150), categorias: CATS };
}

// Marcar: listo (sale de la lista), vendido (queda registrada la venta), perdido (con motivo)
export async function marcar(env, accion, b, quien) {
  await prepararTablero(env);
  const conv = String(b.conv || "").replace(/\D/g, ""), ahora = Date.now();
  await kvPut(env, "tab_mark", ahora);
  const cerrarTareas = env.DB.prepare("UPDATE tareas SET estado='resuelta' WHERE (ref=? OR tel=?) AND estado='abierta'").bind("w805:" + conv, conv);
  if (accion === "nota") {
    if (!conv) return { error: "falta el chat" };
    const texto = String(b.nota || "").trim().slice(0, 500), para = /^\d{4}-\d{2}-\d{2}$/.test(b.para || "") ? b.para : null;
    await env.DB.prepare("UPDATE w_conv SET nota=?, nota_ts=?, nota_para=?, nota_quien=? WHERE conv=?").bind(texto || null, ahora, texto ? para : null, quien || "", conv).run();
    return { ok: true };
  }
  // "No es cliente" (proveedor, socio, servicio): sale de clientes, pendientes, perfiles y seguimientos, y la IA no lo vuelve a meter.
  // "Sí es cliente": deshace lo anterior (también si lo marcó la regla automática).
  if (accion === "proveedor" || accion === "es-cliente") {
    if (!conv) return { error: "falta el chat" };
    let m = {}; try { m = JSON.parse((await kvGet(env, "clientes_marca")) || "{}") || {}; } catch {}
    m[conv] = accion === "proveedor" ? "prov" : "cliente";
    await kvPut(env, "clientes_marca", JSON.stringify(m));
    if (accion === "proveedor") await env.DB.batch([env.DB.prepare("UPDATE w_conv SET prov=1, perfil=NULL, etapa='no_cliente', cot_pend=0 WHERE conv=?").bind(conv), cerrarTareas]);
    else await env.DB.prepare("UPDATE w_conv SET prov=0, etapa=CASE WHEN etapa='no_cliente' THEN 'consulta' ELSE etapa END, analizado_ts=0 WHERE conv=?").bind(conv).run();
    return { ok: true };
  }
  if (accion === "listo") {
    if (!conv) return { error: "falta el chat" };
    const rec = await env.DB.prepare("SELECT nota_para FROM w_conv WHERE conv=?").bind(conv).first().catch(() => null);
    if (rec?.nota_para && rec.nota_para <= diaAR()) { await env.DB.prepare("UPDATE w_conv SET nota_para=NULL WHERE conv=?").bind(conv).run(); return { ok: true }; }   // recordatorio cumplido: queda la nota, sin fecha
    await env.DB.batch([env.DB.prepare("UPDATE w_conv SET cierre_ts=?, seg_visto=? WHERE conv=?").bind(ahora, ahora, conv), cerrarTareas]);
    return { ok: true };
  }
  if (accion === "perdido") {
    if (!conv) return { error: "falta el chat" };
    await env.DB.batch([env.DB.prepare("UPDATE w_conv SET etapa='perdido', motivo=?, cierre_ts=?, seg_no=? WHERE conv=?").bind(String(b.motivo || "otro").slice(0, 60), ahora, ahora, conv), cerrarTareas]);
    return { ok: true };
  }
  if (accion === "vendido") {
    const monto = Number(String(b.monto || "").replace(/\./g, "").replace(",", ".")) || 0;
    if (!monto) return { error: "poné el monto" };
    const c = conv ? await env.DB.prepare("SELECT nombre, producto FROM w_conv WHERE conv=?").bind(conv).first() : null;
    const id = "v" + ahora.toString(36) + Math.random().toString(36).slice(2, 6);
    const ops = [env.DB.prepare("INSERT INTO ventas (id, ts, conv, nombre, producto, monto, moneda, ganancia, linea, quien, nota) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id, b.ts ? Date.parse(b.ts + "T15:00:00Z") || ahora : ahora, conv || null, String(b.nombre || c?.nombre || "").slice(0, 80), String(b.producto || c?.producto || "").slice(0, 120), monto,
        b.moneda === "USD" ? "USD" : "ARS", Number(String(b.ganancia || "").replace(/\./g, "").replace(",", ".")) || null, LINEAS.includes(b.linea) ? b.linea : "Otro", quien || "", String(b.nota || "").slice(0, 300))];
    if (conv) ops.push(env.DB.prepare("UPDATE w_conv SET etapa='vendido', cierre_ts=? WHERE conv=?").bind(ahora, conv), cerrarTareas);
    await env.DB.batch(ops);
    return { ok: true, id };
  }
  if (accion === "venta-borrar") { await env.DB.prepare("DELETE FROM ventas WHERE id=?").bind(String(b.id || "")).run(); return { ok: true }; }
  return { error: "acción desconocida" };
}

// ---------------------------------------------------------------------------
// Números por semana o mes: lo justo para decidir
const lunes = (ts) => { const d = new Date(ts - AR); const w = (d.getUTCDay() + 6) % 7; return Date.parse(d.toISOString().slice(0, 10) + "T00:00:00Z") + AR - w * DIA; };
export async function numeros(env, periodo = "semana", n = 8) {
  await prepararTablero(env);
  const ahora = Date.now(), cortes = [];
  if (periodo === "dia") {
    const h0 = inicioDia(diaAR(ahora));
    for (let i = 0; i < n; i++) { const a = h0 - i * DIA; cortes.push([a, a + DIA, diaAR(a).slice(5)]); }
  } else if (periodo === "mes") {
    const d = new Date(ahora - AR);
    for (let i = 0; i < n; i++) { const a = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1) + AR, b = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i + 1, 1) + AR; cortes.push([a, b, new Date(a - AR).toISOString().slice(0, 7)]); }
  } else {
    const l = lunes(ahora);
    for (let i = 0; i < n; i++) { const a = l - i * 7 * DIA; cortes.push([a, a + 7 * DIA, "sem " + diaAR(a).slice(5)]); }
  }
  const desde = cortes[cortes.length - 1][0];
  const [nuevos, cots, ventas, eq] = await Promise.all([
    todas(env, "SELECT primer_ts ts, COALESCE(NULLIF(origen,''),'sin dato') origen FROM w_conv WHERE grupo=0 AND COALESCE(prov,0)=0 AND COALESCE(nuevo_ok,1)=1 AND primer_ts>=?", desde),
    todas(env, "SELECT conv, MIN(ts) ts FROM w_hito WHERE tipo='cotizacion' AND ts>=? GROUP BY conv", desde),
    todas(env, "SELECT * FROM ventas WHERE ts>=? ORDER BY ts DESC", desde),
    todas(env, "SELECT dia, persona, chats, mensajes FROM eq_dia WHERE dia>=?", diaAR(desde)),
  ]);
  const filas = cortes.map(([a, b, et]) => {
    const en = (x) => x.ts >= a && x.ts < b, v = ventas.filter(en);
    const suma = (mon, k) => v.filter((x) => x.moneda === mon).reduce((s, x) => s + (Number(x[k]) || 0), 0);
    const equipo = {}; for (const e of eq) { const t = inicioDia(e.dia); if (t >= a && t < b) { const p = equipo[e.persona] || (equipo[e.persona] = { chats: 0, mensajes: 0 }); p.chats += e.chats; p.mensajes += e.mensajes; } }
    const origen = {}; for (const x of nuevos.filter(en)) origen[x.origen] = (origen[x.origen] || 0) + 1;
    const linea = {}; for (const x of v) { const l = linea[x.linea] || (linea[x.linea] = { ventas: 0, ARS: 0, USD: 0, ganARS: 0, ganUSD: 0 }); l.ventas++; l[x.moneda] += x.monto || 0; l["gan" + x.moneda] += x.ganancia || 0; }
    return { periodo: et, desde: a, nuevos: nuevos.filter(en).length, cotizados: cots.filter(en).length, ventas: v.length, ARS: suma("ARS", "monto"), USD: suma("USD", "monto"), ganARS: suma("ARS", "ganancia"), ganUSD: suma("USD", "ganancia"), equipo, origen, linea };
  });
  return { periodo, filas, ventas: ventas.slice(0, 60) };
}

// Equipo por día (para el gráfico y el detalle)
export async function equipoDias(env, dias = 31) {
  await prepararTablero(env);
  const desde = diaAR(Date.now() - (dias - 1) * DIA);
  return todas(env, "SELECT dia, persona, chats, mensajes FROM eq_dia WHERE dia>=? ORDER BY dia", desde);
}

// Dispositivos sin dueño (para asignarlos una vez)
export async function dispositivos(env) {
  await cargarMapaEquipo(env);
  // Pesado (30 días de mensajes): se recalcula una vez por día y se guarda
  let ms = null; try { const c = JSON.parse((await kvGet(env, "disp_cache")) || "null"); if (c && Date.now() - c.ts < 24 * 3600e3) ms = c.ms; } catch {}
  if (!ms) { ms = await todas(env, "SELECT autor, COUNT(*) n, MAX(ts) ult FROM w_msg INDEXED BY w_msg_priv WHERE ts>=? AND grupo=0 AND yo=1 AND hist=0 GROUP BY autor", Date.now() - 30 * DIA).catch(() => todas(env, "SELECT autor, COUNT(*) n, MAX(ts) ult FROM w_msg WHERE ts>=? AND grupo=0 AND yo=1 AND hist=0 GROUP BY autor", Date.now() - 30 * DIA)); await kvPut(env, "disp_cache", JSON.stringify({ ts: Date.now(), ms })); }
  // Liviano y al momento: lo de hoy (así un dispositivo recién vinculado aparece enseguida, sin esperar la caché del día)
  const hoyMs = await todas(env, "SELECT autor, COUNT(*) n, MAX(ts) ult FROM w_msg WHERE ts>=? AND grupo=0 AND yo=1 AND hist=0 GROUP BY autor", inicioDia(diaAR())).catch(() => []);
  const vistos = new Set(ms.map((m) => m.autor));
  ms = ms.concat(hoyMs.filter((m) => !vistos.has(m.autor)).map((m) => ({ ...m, soloHoy: true })));
  for (const h of hoyMs) { const x = ms.find((m) => m.autor === h.autor); if (x && h.ult > x.ult) x.ult = h.ult; }
  const out = {};
  for (const m of ms) {
    const d = (String(m.autor || "").match(/:(\d+)/) || [])[1]; if (d === undefined) continue;
    const o = out[d] || (out[d] = { disp: d, persona: nombreDisp(m.autor), mensajes: 0, ult: 0 }); o.mensajes += m.n; o.ult = Math.max(o.ult, m.ult);
  }
  // Para los que no tienen dueño: los últimos mensajes que mandó ese dispositivo (a quién y qué), así se reconoce quién es
  for (const o of Object.values(out)) if ((!o.persona || /^Sin identificar/.test(o.persona)) && Date.now() - o.ult < 7 * DIA)
    o.ejemplos = (await todas(env, "SELECT m.texto, m.ts, m.conv, m.autor, c.nombre FROM w_msg m INDEXED BY w_msg_priv LEFT JOIN w_conv c ON c.conv=m.conv WHERE m.ts>=? AND m.grupo=0 AND m.yo=1 AND m.hist=0 AND m.autor LIKE ? ORDER BY m.ts DESC LIMIT 20", o.ult - 2 * DIA, "%:" + o.disp + "%").catch(() => []))
      .filter((m) => (String(m.autor || "").match(/:(\d+)/) || [])[1] === o.disp && m.texto && !/^\(archivo\)/.test(m.texto)).slice(0, 5).map((m) => ({ texto: String(m.texto || "").slice(0, 160), ts: m.ts, a: m.nombre || m.conv }));
  return Object.values(out).sort((a, b) => b.ult - a.ult);
}
// Últimos mensajes de UN dispositivo (a pedido desde el panel, para reconocer de quién es). Solo 3 días y 30 filas: pocas lecturas.
export async function mensajesDispositivo(env, disp) {
  const d = String(disp || "").replace(/\D/g, ""); if (!d) return { error: "falta el dispositivo" };
  const filas = await todas(env, "SELECT m.texto, m.ts, m.conv, m.autor, c.nombre FROM w_msg m INDEXED BY w_msg_priv LEFT JOIN w_conv c ON c.conv=m.conv WHERE m.ts>=? AND m.grupo=0 AND m.yo=1 AND m.hist=0 AND m.autor LIKE ? ORDER BY m.ts DESC LIMIT 30", Date.now() - 3 * DIA, "%:" + d + "%")
    .catch(() => todas(env, "SELECT m.texto, m.ts, m.conv, m.autor, c.nombre FROM w_msg m LEFT JOIN w_conv c ON c.conv=m.conv WHERE m.ts>=? AND m.grupo=0 AND m.yo=1 AND m.hist=0 AND m.autor LIKE ? ORDER BY m.ts DESC LIMIT 30", Date.now() - 3 * DIA, "%:" + d + "%").catch(() => []));
  const msgs = filas.filter((m) => (String(m.autor || "").match(/:(\d+)/) || [])[1] === d && m.texto && !/^\(archivo\)/.test(m.texto))
    .slice(0, 8).map((m) => ({ texto: String(m.texto).slice(0, 200), ts: m.ts, a: m.nombre || m.conv }));
  return { disp: d, msgs };
}
// Todo lo que mandó UN dispositivo hoy (desde las 0 h de Argentina), en orden, incluidos archivos. A pedido.
export async function hoyDispositivo(env, disp) {
  const d = String(disp || "").replace(/\D/g, ""); if (!d) return { error: "falta el dispositivo" };
  const desde = Math.floor((Date.now() - 3 * 3600e3) / DIA) * DIA + 3 * 3600e3;
  const q = (idx) => todas(env, "SELECT m.texto, m.ts, m.conv, m.autor, c.nombre FROM w_msg m " + idx + " LEFT JOIN w_conv c ON c.conv=m.conv WHERE m.ts>=? AND m.grupo=0 AND m.yo=1 AND m.hist=0 AND m.autor LIKE ? ORDER BY m.ts ASC LIMIT 800", desde, "%:" + d + "%");
  const filas = await q("INDEXED BY w_msg_priv").catch(() => q("").catch(() => []));
  const msgs = filas.filter((m) => (String(m.autor || "").match(/:(\d+)/) || [])[1] === d)
    .map((m) => ({ texto: String(m.texto || "(sin texto)").slice(0, 1500), ts: m.ts, conv: m.conv, a: m.nombre || m.conv }));
  return { disp: d, desde, msgs };
}
export async function asignarDispositivo(env, disp, persona) {
  const mapa = JSON.parse((await kvGet(env, "equipo_disp")) || "{}");
  const d = String(disp || "").replace(/\D/g, ""); if (!d) return { error: "falta el dispositivo" };
  mapa[d] = String(persona || "").trim().slice(0, 30) || null;
  await kvPut(env, "equipo_disp", JSON.stringify(mapa));
  await env.DB.prepare("DELETE FROM kv WHERE k IN ('eqdia_bf','tab_ult') OR k LIKE 'eqdia_fin:%' OR k LIKE 'equipo_cache:%'").run();   // se recalcula todo el historial de a poco
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Links con código de origen
export async function crearLink(env, b, quien) {
  await prepararTablero(env);
  const canal = CANALES[b.canal] ? b.canal : "O";
  const nombre = String(b.nombre || "").trim().slice(0, 60); if (!nombre) return { error: "poné un nombre (ej. historia cupo noviembre)" };
  const n = ((await env.DB.prepare("SELECT COUNT(*) n FROM origenes WHERE canal=?").bind(CANALES[canal]).first())?.n || 0) + 1;
  let codigo = canal + n; while (await env.DB.prepare("SELECT 1 FROM origenes WHERE codigo=?").bind(codigo).first()) codigo = canal + (+codigo.slice(1) + 1);
  await env.DB.prepare("INSERT INTO origenes (codigo, nombre, canal, creado, quien) VALUES (?,?,?,?,?)").bind(codigo, nombre, CANALES[canal], Date.now(), quien || "").run();
  return { ok: true, codigo, link: linkDe(codigo, b.texto) };
}
export const linkDe = (codigo, texto) => `https://wa.me/${NUMERO_805}?text=${encodeURIComponent((String(texto || "").trim() || "Hola! Quiero info para importar") + ` (${codigo})`)}`;
export async function links(env) {
  await prepararTablero(env);
  // nuevos = chats que empezaron con el código; vuelven = contactos que ya existían y escribieron con el código (origen_ev).
  // Ventas de los que vuelven: solo las cargadas después de escribir con el código.
  const ev = "FROM origen_ev e WHERE e.codigo=o.codigo AND NOT EXISTS (SELECT 1 FROM w_conv c WHERE c.conv=e.conv AND c.origen_cod=o.codigo)";
  const os = await todas(env, `SELECT o.codigo, o.nombre, o.canal, o.creado,
    (SELECT COUNT(*) FROM w_conv c WHERE c.origen_cod=o.codigo) nuevos,
    (SELECT COUNT(*) ${ev}) vuelven,
    (SELECT COUNT(*) FROM ventas v JOIN w_conv c ON c.conv=v.conv WHERE c.origen_cod=o.codigo)
      + (SELECT COUNT(*) FROM ventas v JOIN origen_ev e ON e.conv=v.conv WHERE e.codigo=o.codigo AND v.ts>=e.ts AND NOT EXISTS (SELECT 1 FROM w_conv c WHERE c.conv=e.conv AND c.origen_cod=o.codigo)) ventas
    FROM origenes o ORDER BY o.creado DESC`);
  return os.map((o) => ({ ...o, leads: o.nuevos + o.vuelven, link: linkDe(o.codigo) }));
}

// ---------------------------------------------------------------------------
// Objetivos diarios: historias (de Instagram) y seguimientos (del lector), contados solos
export const OBJ_DEF = { historias: 4, seg_min: 40, seg_max: 50, videos_semana: 24 };
// Seguimiento = (a) lo que registra el sender al mandarlo (w_seg_log, quien='auto') o (b) un mensaje nuestro, a mano,
// a un chat que ESE DÍA estaba en la lista de seguimientos del agente (seg_cand). Un "¿avanzamos con el pago?" a otro chat no cuenta.
async function anotarCandidatos(env, lista) {
  const dia = diaAR(), ahora = Date.now();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS seg_cand (dia TEXT, conv TEXT, ts INTEGER, PRIMARY KEY (dia, conv))").run();
  const ops = lista.filter((x) => x.revisado && (x.borrador || x.dueno)).map((x) => env.DB.prepare("INSERT OR IGNORE INTO seg_cand (dia, conv, ts) VALUES (?,?,?)").bind(dia, x.conv, ahora));
  for (let i = 0; i < ops.length; i += 50) await env.DB.batch(ops.slice(i, i + 50));
}
export async function calcularSeguimientosDia(env, dia) {
  await cargarMapaEquipo(env);
  const d0 = inicioDia(dia);
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS seg_cand (dia TEXT, conv TEXT, ts INTEGER, PRIMARY KEY (dia, conv))").run();
  const [cand, auto] = await Promise.all([
    todas(env, "SELECT conv, ts FROM seg_cand WHERE dia=?", dia),
    todas(env, "SELECT conv FROM w_seg_log WHERE ts>=? AND ts<? AND quien IN ('auto','dueno')", d0, d0 + DIA).catch(() => []),
  ]);
  const hechos = new Map();
  for (const a of auto) hechos.set(a.conv, "Sender");
  const desde = Object.fromEntries(cand.map((c) => [c.conv, c.ts]));
  const lista = Object.keys(desde).filter((c) => !hechos.has(c)), aMano = [];
  for (let i = 0; i < lista.length; i += 90) {
    const lote = lista.slice(i, i + 90);
    for (const m of await todas(env, `SELECT conv, autor, texto, ts FROM w_msg WHERE conv IN (${lote.map(() => "?").join(",")}) AND ts>=? AND ts<? AND yo=1 AND grupo=0 AND hist=0 ORDER BY ts`, ...lote, d0, d0 + DIA))
      if (m.ts >= desde[m.conv] && !hechos.has(m.conv) && !esBotTexto(m.texto)) { hechos.set(m.conv, nombreDisp(m.autor) || "Sin identificar"); aMano.push({ conv: m.conv, texto: m.texto, ts: m.ts }); }
  }
  // El texto real de cada seguimiento a mano queda registrado para que la IA aprenda de los que tuvieron respuesta
  await anotarSegManuales(env, aMano).catch((e) => console.log("seg a mano", e?.message || e));
  const por = {}; for (const p of hechos.values()) por[p] = (por[p] || 0) + 1;
  await env.DB.batch([env.DB.prepare("CREATE TABLE IF NOT EXISTS obj_dia (dia TEXT, clave TEXT, valor INTEGER, PRIMARY KEY (dia, clave))"),
    env.DB.prepare("DELETE FROM obj_dia WHERE dia=? AND clave LIKE 'seg:%'").bind(dia),
    env.DB.prepare("INSERT OR REPLACE INTO obj_dia (dia, clave, valor) VALUES (?, 'seg:total', ?)").bind(dia, hechos.size),
    ...Object.entries(por).map(([p, n]) => env.DB.prepare("INSERT OR REPLACE INTO obj_dia (dia, clave, valor) VALUES (?, ?, ?)").bind(dia, "seg:" + p, n))]);
  return { total: hechos.size, por };
}
export async function objetivos(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS obj_dia (dia TEXT, clave TEXT, valor INTEGER, PRIMARY KEY (dia, clave))").run();
  let obj = OBJ_DEF; try { obj = { ...OBJ_DEF, ...JSON.parse((await kvGet(env, "objetivos")) || "{}") }; } catch {}
  const hoyD = diaAR(), d0 = inicioDia(hoyD), sem = d0 - new Date(d0 - AR).getUTCDay() * DIA;   // semana de domingo a sábado
  const [seg, hist, ig, tt] = await Promise.all([
    todas(env, "SELECT clave, valor FROM obj_dia WHERE dia=? AND clave LIKE 'seg:%'", hoyD),
    env.DB.prepare("SELECT COUNT(*) n FROM ig_stories_pub WHERE ts>=? AND ts<?").bind(d0, d0 + DIA).first().catch(() => null),
    env.DB.prepare("SELECT COUNT(*) n FROM ig_posts WHERE ts>=? AND COALESCE(tipo,'')<>'STORY'").bind(sem).first().catch(() => null),
    Promise.resolve(null)]);   // TikTok ya no se cuenta aparte: los videos son los mismos que en Instagram
  const [igL, ttL] = await Promise.all([kvGet(env, "ig_sync_ts"), kvGet(env, "tt_ultimo")]);
  let ttLeido = 0; try { ttLeido = JSON.parse(ttL || "{}").ts || 0; } catch {}
  const s = Object.fromEntries(seg.map((x) => [x.clave.slice(4), x.valor]));
  const segTotal = s.total || 0; delete s.total;
  return { obj, historias: hist?.n || 0, seguimientos: segTotal, seguimientosPor: s, videosIG: ig?.n || 0, videosTT: tt?.n || 0, igLeido: +(igL || 0), ttLeido, actualizado: +((await kvGet(env, "obj_ts")) || 0) };
}

// ---------------------------------------------------------------------------
// TikTok Studio (desde la PC): guarda en tt_posts, la misma tabla que usa Apify, así el agente y el panel lo ven igual
const num = (x) => { const v = Number(String(x ?? "").replace(/[^\d.]/g, "")); return Number.isFinite(v) && String(x ?? "") !== "" ? Math.round(v) : null; };
export async function guardarStudio(env, b) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS tt_posts (id TEXT PRIMARY KEY, ts INTEGER, link TEXT, texto TEXT, duracion INTEGER, portada TEXT, vistas INTEGER, likes INTEGER, comentarios INTEGER, compartidos INTEGER, guardados INTEGER, seguidores INTEGER, actualizado INTEGER)").run();
  for (const col of ["tiempo_ms INTEGER", "completado REAL", "fuente TEXT"]) await env.DB.prepare("ALTER TABLE tt_posts ADD COLUMN " + col).run().catch(() => {});
  const ahora = Date.now(), vids = (Array.isArray(b?.videos) ? b.videos : []).slice(0, 300).filter((v) => /^\d{6,25}$/.test(String(v.id || "")));
  const ops = vids.map((v) => {
    let ts = num(v.ts); if (ts && ts < 1e12) ts *= 1000;
    return env.DB.prepare(`INSERT INTO tt_posts (id, ts, link, texto, duracion, portada, vistas, likes, comentarios, compartidos, guardados, seguidores, actualizado, tiempo_ms, completado, fuente)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'studio') ON CONFLICT(id) DO UPDATE SET ts=COALESCE(excluded.ts, tt_posts.ts), texto=COALESCE(NULLIF(excluded.texto,''), tt_posts.texto),
      vistas=MAX(COALESCE(excluded.vistas,0), COALESCE(tt_posts.vistas,0)), likes=MAX(COALESCE(excluded.likes,0), COALESCE(tt_posts.likes,0)), comentarios=MAX(COALESCE(excluded.comentarios,0), COALESCE(tt_posts.comentarios,0)),
      compartidos=MAX(COALESCE(excluded.compartidos,0), COALESCE(tt_posts.compartidos,0)), guardados=MAX(COALESCE(excluded.guardados,0), COALESCE(tt_posts.guardados,0)),
      tiempo_ms=COALESCE(excluded.tiempo_ms, tt_posts.tiempo_ms), completado=COALESCE(excluded.completado, tt_posts.completado), actualizado=excluded.actualizado, fuente='studio'`)
      .bind(String(v.id), ts, v.link || `https://www.tiktok.com/@te.importamos/video/${v.id}`, String(v.texto || "").slice(0, 600), num(v.duracion), String(v.portada || "").slice(0, 500),
        num(v.vistas), num(v.likes), num(v.comentarios), num(v.compartidos), num(v.guardados), num(b?.seguidores), ahora, num(v.tiempo_ms), v.completado != null ? Number(v.completado) : null);
  });
  for (let i = 0; i < ops.length; i += 50) await env.DB.batch(ops.slice(i, i + 50));
  await kvPut(env, "tt_ultimo", JSON.stringify({ ts: ahora, estado: vids.length ? "OK" : "VACIO", fuente: "studio", videos: vids.length }));
  if (vids.length) await env.DB.prepare("DELETE FROM kv WHERE k='tt_aviso'").run().catch(() => {});
  return { ok: true, guardados: vids.length };
}

// Guiones: la PC baja el video y el worker lo transcribe con Whisper de Groq (gratis con GROQ_API_KEY). Una sola vez por video.
export async function tiktokSinGuion(env) {
  await env.DB.prepare("ALTER TABLE tt_posts ADD COLUMN guion TEXT").run().catch(() => {});
  if (!env.GROQ_API_KEY) return { ids: [], aviso: "falta GROQ_API_KEY en Cloudflare" };
  const r = await todas(env, "SELECT id FROM tt_posts WHERE guion IS NULL AND COALESCE(vistas,0)>0 ORDER BY (ts>=?) DESC, vistas DESC LIMIT 15", Date.now() - 14 * DIA);
  return { ids: r.map((x) => x.id) };
}
export async function transcribirTikTok(env, id, buf) {
  id = String(id || ""); if (!/^\d{6,25}$/.test(id)) return { error: "id inválido" };
  if (!buf || buf.byteLength < 1000) return { error: "video vacío" };
  if (buf.byteLength > 24 * 1024 * 1024) { await env.DB.prepare("UPDATE tt_posts SET guion='' WHERE id=?").bind(id).run(); return { error: "video muy pesado (más de 24 MB), se saltea" }; }
  await env.DB.prepare("ALTER TABLE tt_posts ADD COLUMN guion TEXT").run().catch(() => {});
  const fd = new FormData();
  fd.append("file", new Blob([buf], { type: "video/mp4" }), id + ".mp4");
  fd.append("model", env.GROQ_WHISPER || "whisper-large-v3-turbo"); fd.append("language", "es"); fd.append("response_format", "text"); fd.append("temperature", "0");
  const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: "Bearer " + env.GROQ_API_KEY }, body: fd });
  if (!r.ok) return { error: "Groq " + r.status + ": " + (await r.text()).slice(0, 200) };
  const texto = (await r.text()).trim().slice(0, 4000);
  await env.DB.prepare("UPDATE tt_posts SET guion=? WHERE id=?").bind(texto, id).run();
  return { ok: true, caracteres: texto.length };
}

// ---------------------------------------------------------------------------
// Pantalla Hoy en una sola llamada
export async function hoy(env, liviano = false) {
  await prepararTablero(env);
  const m = await env.DB.prepare("SELECT MAX(ult_ts) t FROM w_conv").first().catch(() => null);
  const clave = [m?.t || 0, (await kvGet(env, "tab_segs_ts")) || 0, (await kvGet(env, "tab_mark")) || 0, diaAR()].join("|");
  if (liviano) { try { const c = JSON.parse((await kvGet(env, "tab_hoy")) || "null"); if (c && c.clave === clave) return { ...c.data, cache: true }; } catch {} }
  const data = await hoyCalcular(env, liviano);
  await kvPut(env, "tab_hoy", JSON.stringify({ clave, data: { ...data, ia: null } })).catch(() => {});
  return data;
}
async function hoyCalcular(env, liviano) {
  const [ph, eq, lect, ultMsg, ia] = await Promise.all([
    paraHacer(env),
    todas(env, "SELECT dia, persona, chats, mensajes FROM eq_dia WHERE dia IN (?, ?)", diaAR(), diaAR(Date.now() - DIA)),
    kvGet(env, "lector_estado"),
    env.DB.prepare("SELECT MAX(ts) t FROM w_msg").first().catch(() => null),
    liviano ? null : estadoIA(env).catch(() => null),
  ]);
  let redes = null;
  if (!liviano) {
    const s7 = Date.now() - 7 * DIA, uno = (sql, ...b) => env.DB.prepare(sql).bind(...b).first().catch(() => null);
    const [ig, igAct, tt, ttUlt, ttAviso] = await Promise.all([
      uno("SELECT COUNT(*) n, SUM(alcance) alcance FROM ig_posts WHERE ts>=?", s7), uno("SELECT MAX(actualizado) t FROM ig_posts"),
      uno("SELECT COUNT(*) n, SUM(vistas) vistas, MAX(ts) ult FROM tt_posts WHERE ts>=?", s7), kvGet(env, "tt_ultimo"), kvGet(env, "tt_aviso")]);
    let tu = null; try { tu = JSON.parse(ttUlt || "null"); } catch {}
    redes = { ig: { videos7: ig?.n || 0, alcance7: ig?.alcance || 0, leido: igAct?.t || 0 }, tt: { videos7: tt?.n || 0, vistas7: tt?.vistas || 0, leido: tu?.ts || 0, estado: tu?.estado || "", aviso: String(ttAviso || "").replace(/^\{.*"texto":"?|"?\}$/g, "").slice(0, 160) } };
  }
  let lector = null; try { lector = JSON.parse(lect || "null"); } catch {}
  return { ...ph, redes, equipo: eq, hoy: diaAR(), lector: { evento: lector?.evento || "", ultimoMensaje: ultMsg?.t || 0 }, ia };
}

// Resumen para el agente: números reales, no estimados
const ahoraMs = () => Date.now();
export async function contextoTablero(env) {
  try {
    const [n, ph] = await Promise.all([numeros(env, "semana", 4), paraHacer(env)]);
    const f = n.filas.map((x) => `${x.periodo}: ${x.nuevos} chats nuevos, ${x.cotizados} cotizados, ${x.ventas} ventas registradas (ARS ${Math.round(x.ARS)}, USD ${Math.round(x.USD)}, ganancia ARS ${Math.round(x.ganARS)} / USD ${Math.round(x.ganUSD)}), origen ${JSON.stringify(x.origen)}, por línea ${JSON.stringify(x.linea)}, equipo ${JSON.stringify(x.equipo)}`).join("\n");
    const cuenta = {}; for (const i of ph.lista) cuenta[i.cat] = (cuenta[i.cat] || 0) + 1;
    const nd = await numeros(env, "dia", 14);
    const desde = nd.filas[nd.filas.length - 1].desde;
    const [ig, tt, perd] = await Promise.all([
      todas(env, "SELECT ts, tipo, formato, gancho, texto, alcance, vistas, guardados, compartidos, comentarios, tiempo_ms FROM ig_posts WHERE ts>=? ORDER BY ts", desde).catch(() => []),
      todas(env, "SELECT ts, texto, vistas, likes, compartidos, guardados FROM tt_posts WHERE ts>=? ORDER BY ts", desde).catch(() => []),
      todas(env, "SELECT motivo, COUNT(*) n FROM w_conv WHERE etapa='perdido' AND COALESCE(cierre_ts, ult_ts)>=? GROUP BY motivo ORDER BY n DESC LIMIT 8", ahoraMs() - 30 * DIA).catch(() => []),
    ]);
    const dias = nd.filas.slice().reverse().map((x) => {
      const en = (p) => p.ts >= x.desde && p.ts < x.desde + DIA;
      const v = ig.filter(en).map((p) => `IG ${p.tipo || ""} formato=${p.formato || "?"} gancho="${String(p.gancho || "").slice(0, 60)}" texto="${String(p.texto || "").replace(/\s+/g, " ").slice(0, 90)}" alcance=${p.alcance ?? "?"} guardados=${p.guardados ?? "?"} compartidos=${p.compartidos ?? "?"} comentarios=${p.comentarios ?? "?"} tiempo=${p.tiempo_ms ? Math.round(p.tiempo_ms / 1000) + "s" : "?"}`)
        .concat(tt.filter(en).map((p) => `TikTok "${String(p.texto || "").replace(/\s+/g, " ").slice(0, 90)}" vistas=${p.vistas ?? "?"} compartidos=${p.compartidos ?? "?"}`));
      return `${x.periodo}: ${x.nuevos} chats nuevos, ${x.cotizados} cotizados, ${x.ventas} ventas | videos: ${v.length ? v.join(" ; ") : "ninguno"}`;
    }).join("\n");
    const nts = await todas(env, "SELECT conv, nombre, producto, nota, nota_para FROM w_conv WHERE nota IS NOT NULL AND nota<>'' ORDER BY nota_ts DESC LIMIT 40").catch(() => []);
    const notasTxt = nts.map((n) => `${n.nombre || n.conv} (+${n.conv}${n.producto ? ", " + n.producto : ""}): "${n.nota}"${n.nota_para ? " → recordar el " + n.nota_para + (n.nota_para <= diaAR() ? " (HOY: IMPORTANTE)" : "") : ""}`).join("\n");
    const guiones = await todas(env, "SELECT ts, texto, vistas, likes, compartidos, guardados, guion FROM tt_posts WHERE guion IS NOT NULL AND guion<>'' AND ts>=? ORDER BY vistas DESC LIMIT 10", Date.now() - 60 * DIA).catch(() => []);
    const guionesTxt = guiones.map((g) => `${diaAR(g.ts)} · ${g.vistas} vistas · ${g.guardados ?? "?"} guardados · ${g.compartidos ?? "?"} compartidos · gancho escrito "${String(g.texto || "").slice(0, 60)}"\n  GUION: ${String(g.guion).replace(/\s+/g, " ").slice(0, 900)}`).join("\n");
    const hechos = [
      `CHATS SIN RESPONDER DE VERDAD AHORA: ${ph.lista.filter((i) => ["pago", "cotizado", "cotizar", "consulta"].includes(i.cat)).length} (ya sin cierres tipo "gracias/dale/ok", spam ni saludos sueltos). Usá ESTE número, no otro conteo de "sin responder".`,
      diaAR() <= "2026-11-09" ? "Los DMs de Instagram están BLOQUEADOS por Instagram hasta el 09/11/2026: no recomiendes contestarlos antes de esa fecha." : "",
      "Las ventas reales son solo las cargadas con el botón Vendido; si casi no hay cargadas, decí que falta registrar ventas antes de concluir que no se vendió.",
      "Si preguntan por qué no se vende: separá en etapas con números (chats nuevos vs semanas anteriores → cotizados → ventas) y señalá en qué etapa se cae; decí qué dato falta medir en vez de suponer.",
    ].filter(Boolean).join("\n");
    return `HECHOS DEL NEGOCIO (mandan sobre cualquier otro dato):\n${hechos}\nGUIONES TRANSCRIPTOS DE LOS MEJORES VIDEOS DE TIKTOK (60 días, por vistas; usalos para comparar estructuras: gancho, desarrollo, giro, CTA):\n${guionesTxt || "todavía no hay guiones transcriptos"}\nNOTAS DEL EQUIPO (las escribe Manuel; si una tiene fecha de hoy o vencida, mencionala primero como importante):\n${notasTxt || "ninguna"}\nTABLERO (datos reales; las ventas son las que el equipo cargó con el botón Vendido):\n${f}\nDÍA POR DÍA, CHATS DE WHATSAPP CRUZADOS CON LOS VIDEOS PUBLICADOS ESE DÍA (últimos 14):\n${dias}\nMOTIVOS DE PÉRDIDA (30 días): ${JSON.stringify(perd)}\nPARA HACER AHORA: ${JSON.stringify(cuenta)}. Primeros: ${ph.lista.slice(0, 12).map((i) => `${i.nombre || i.conv} (${ph.categorias[i.cat].titulo}${i.producto ? ", " + i.producto : ""}${i.usd ? ", ~USD " + i.usd : ""})`).join("; ")}`;
  } catch (e) { return `TABLERO: no pude leerlo (${String(e?.message || e).slice(0, 100)})`; }
}

// ---------------------------------------------------------------------------
const PREGUNTA_CONSEJO = `Analizá los datos del TABLERO y de REDES (día por día: chats nuevos cruzados con los videos de ese día, cotizados, ventas, motivos de pérdida, formatos y ganchos) y decime qué hacer HOY y esta semana para vender más.
Reglas: lista numerada de acciones concretas ordenadas por impacto en ventas. Cada acción en 1 o 2 líneas y con el dato que la justifica entre paréntesis (número real del tablero, con fecha o video). Si un dato no está, decí que falta; no inventes ni estimes. Nada de teoría ni métricas sueltas: solo acciones. Máximo 8.`;
// ¿Anda el lector del 805? Para el cartel rojo del panel. Misma regla que la mesa (estadoLector: más de LECTOR_CAIDO_H horas,
// 6 por defecto, sin mensajes guardados) y además el aviso de WhatsApp de que se desvinculó (lector_estado = logged_out).
export async function saludLector(env, ahora = Date.now()) {
  if (!env.LECTOR_TOKEN) return { configurado: false, caido: false };
  const ult = Math.max(+(await kvGet(env, "lector_ultimo")) || 0, (await env.DB.prepare("SELECT MAX(ts) t FROM w_msg").first().catch(() => null))?.t || 0);
  const { estadoLector } = await import("./mesa.js");
  const l = await estadoLector(env, ult, ahora);
  let ev = null; try { ev = JSON.parse((await kvGet(env, "lector_estado")) || "null"); } catch {}
  const desvinculado = ev?.evento === "logged_out" && (ev.cuando || 0) > ult;
  const fh = (ts) => { const d = new Date(ts - AR).toISOString(); return `${d.slice(8, 10)}/${d.slice(5, 7)} ${d.slice(11, 16)}`; };
  return { configurado: true, caido: !!(l.caido || desvinculado), desvinculado, horas: ult ? Math.round(((ahora - ult) / 3600e3) * 10) / 10 : null, ultimo: ult || null, ultimo_txt: ult ? fh(ult) : "", desde_txt: desvinculado ? fh(ev.cuando) : l.desde_txt };
}

export async function apiTablero(env, req, url, quien, iaJSON) {
  const r = url.pathname.replace("/panel/p/api/", "");
  const json = (d) => Response.json(d, { headers: { "Cache-Control": "no-store" } });
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  await prepararTablero(env);
  if (r === "lector") return json(await saludLector(env));
  if (r === "hoy") return json(await hoy(env, url.searchParams.get("liviano") === "1"));
  if (r === "prospectos") return json(req.method === "POST" ? await editarProspecto(env, body, quien) : await listarProspectos(env));
  if (r === "consejo") {
    const k = "consejo:" + diaAR();
    if (req.method !== "POST") { const v = await kvGet(env, k); if (v) return json(JSON.parse(v)); if (url.searchParams.get("generar") !== "1") return json({ texto: "", ts: 0 }); }
    if (!iaJSON) return json({ error: "sin IA" });
    const { preguntarAgente } = await import("./agente.js");
    const r2 = await preguntarAgente(env, iaJSON, PREGUNTA_CONSEJO);
    const out = { texto: r2?.respuesta || "No pude generar el análisis ahora.", ts: Date.now() };
    if (r2?.respuesta) await kvPut(env, k, JSON.stringify(out));
    return json(out);
  }
  if (["listo", "perdido", "vendido", "venta-borrar", "nota", "proveedor", "es-cliente"].includes(r) && req.method === "POST") return json(await marcar(env, r, body, quien));
  if (r === "numeros") return json(await numeros(env, ["mes", "dia"].includes(url.searchParams.get("p")) ? url.searchParams.get("p") : "semana", Math.min(31, +url.searchParams.get("n") || (url.searchParams.get("p") === "dia" ? 14 : 8))));
  if (r === "equipo") return json({ dias: await equipoDias(env, Math.min(400, +url.searchParams.get("d") || 31)), dispositivos: await dispositivos(env) });
  if (r === "dispmsj") return json(await mensajesDispositivo(env, url.searchParams.get("d")));
  if (r === "disphoy") return json(await hoyDispositivo(env, url.searchParams.get("d")));
  if (r === "asignar" && req.method === "POST") return json(await asignarDispositivo(env, body.disp, body.persona));
  if (r === "links") return json({ links: await links(env), canales: CANALES });
  if (r === "link" && req.method === "POST") return json(await crearLink(env, body, quien));
  if (r === "buscar") {
    const q = "%" + String(url.searchParams.get("q") || "").trim().toLowerCase() + "%";
    return json(await todas(env, "SELECT conv, nombre, producto, etapa, ult_ts, ult_texto, presup_usd FROM w_conv WHERE grupo=0 AND COALESCE(prov,0)=0 AND (lower(COALESCE(nombre,'')) LIKE ? OR conv LIKE ? OR lower(COALESCE(producto,'')) LIKE ?) ORDER BY ult_ts DESC LIMIT 40", q, q, q));
  }
  if (r === "lineas") return json({ lineas: LINEAS });
  if (r.startsWith("med/")) { const { apiMedidores } = await import("./medidores.js"); return json(await apiMedidores(env, r.slice(4), url, body)); }
  if (r === "anuncios") { const { apiAnuncios } = await import("./anuncios.js"); return json(await apiAnuncios(env, req, body, quien)); }
  if (r === "pedidos") { const { apiPedidos } = await import("./pedidos.js"); return json(await apiPedidos(env, req, url, body, quien)); }
  if (r === "mensajes") { const { apiMensajes } = await import("./mensajes.js"); return json(await apiMensajes(env, req, url, body, quien)); }
  if (r === "semana") { const { apiSemana } = await import("./semana.js"); return json(await apiSemana(env, req, url, body, quien)); }
  if (r === "contenido") { const { apiContenido } = await import("./contenido.js"); return json(await apiContenido(env, req, url, body, quien)); }
  if (r === "videos") { const { apiVideos } = await import("./produccion.js"); return json(await apiVideos(env, req, body, quien)); }
  if (r === "cotizar") { const { apiAutocot } = await import("./autocot.js"); return apiAutocot(env, req, url, iaJSON, body); }
  if (r === "mesa") { const { apiMesa } = await import("./mesa.js"); return apiMesa(env, req, url, iaJSON, body); }
  if (r === "objetivos") {
    if (req.method === "POST") {
      const o = {}; for (const k of Object.keys(OBJ_DEF)) if (body[k] != null && body[k] !== "") o[k] = Math.max(0, Math.min(500, +body[k] || 0));
      await kvPut(env, "objetivos", JSON.stringify(o));
    }
    let igHist = null;
    if (url.searchParams.get("recalcular") === "1") {
      await calcularSeguimientosDia(env, diaAR()); await kvPut(env, "obj_ts", Date.now());
      // historias de Instagram solo cuando lo pedís (o 1 vez por día a las 23); el resultado se muestra en el panel para ver si Instagram respondió
      if (!env.IG?.fetch) igHist = "el panel no está conectado al worker de Instagram";
      else igHist = await env.IG.fetch(new Request(`https://instagram/historias?clave=${encodeURIComponent(env.VERIFY_TOKEN || "")}`)).then(async (r) => { const t = await r.text(); try { const j = JSON.parse(t); return j.error ? "error: " + j.error : "Instagram devolvió " + j.historias + " historias activas"; } catch { return "error " + r.status + ": " + t.slice(0, 120); } }).catch((e) => "error: " + e.message);
    }
    return json({ ...(await objetivos(env)), igHist });
  }
  return json({ error: "ruta desconocida" });
}
