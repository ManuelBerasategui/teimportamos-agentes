// Lectura de WhatsApp caída (el lector del 805 dejó de guardar mensajes): la mesa lo dice en una línea, no saca conclusiones
// de chats ni ventas, las hipótesis que vencen van a sin_datos (no a fallida) y las vencidas el 27/11/2026 se corrigen.
// Correr desde cotizador/: node ../tests/sim-lector-caido.mjs
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const dir = fs.mkdtempSync("/tmp/caido-");
for (const f of fs.readdirSync("src")) fs.copyFileSync("src/" + f, dir + "/" + f);
const db = new DatabaseSync(":memory:");
const stmt = (sql, b = []) => ({ bind: (...x) => stmt(sql, x), run: async () => { db.prepare(sql).run(...b); return {}; }, first: async () => db.prepare(sql).get(...b) ?? null, all: async () => ({ results: db.prepare(sql).all(...b) }) });
const env = { DB: { prepare: (s) => stmt(s), batch: async (a) => { for (const x of a) await x.run(); } }, __captura: [] };
const L = await import(dir + "/lector.js");
const T = await import(dir + "/tablero.js");
const M = await import(dir + "/mesa.js");
await L.prepararLector(env); await T.prepararTablero(env); await M.prepararMesa(env);
db.exec("CREATE TABLE IF NOT EXISTS ag_mem (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, tipo TEXT, texto TEXT)");
const D = 86400e3, H = 3600e3, AR = 3 * H, ahora = Date.now(), dia = (ts) => new Date(ts - AR).toISOString().slice(0, 10);
const fh = (ts) => { const d = new Date(ts - AR).toISOString(); return `${d.slice(8, 10)}/${d.slice(5, 7)} ${d.slice(11, 16)}`; };
let nm = 0;
const msg = (conv, yo, texto, ts, grupo = 0) => db.prepare("INSERT INTO w_msg (id,conv,grupo,yo,autor,texto,ts,hist,tipo) VALUES (?,?,?,?,?,?,?,0,'text')").run("m" + nm++, conv, grupo, yo, null, texto, ts);
const hip = (id, o) => db.prepare("INSERT INTO mesa_hip (id, ts, dia, agente, texto, accion, metrica, base, meta, vence, estado, actual, resultado, verificado) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
  .run(id, o.ts ?? ahora - 8 * D, "x", "whatsapp", o.texto, "acción", o.metrica, o.base ?? 5, o.meta ?? 10, o.vence, o.estado ?? "activa", o.actual ?? null, o.resultado ?? null, o.verificado ?? null);

// El lector guardó el último mensaje hace 30 h
const ultimo = ahora - 30 * H;
db.prepare("INSERT INTO w_conv (conv,nombre,grupo,primer_ts,ult_ts,ult_yo,ult_cliente_ts,ult_yo_ts,ult_texto,n,analizado_ts,etapa,perfil) VALUES ('5493410000001','Ana',0,?,?,0,?,0,'hola',1,?,'consulta','A')").run(ultimo, ultimo, ultimo, ultimo);
msg("5493410000001", 0, "hola, cuanto sale?", ultimo);

hip("vence_ayer", { texto: "Si contestamos en 10 minutos entran más chats", metrica: "chats_nuevos_7d", vence: dia(ahora - D) });
hip("en_curso", { texto: "Bajan las preguntas sin responder", metrica: "preguntas_sin_responder", base: 20, meta: 5, vence: dia(ahora + 3 * D) });
hip("planilla", { texto: "Más pedidos en la planilla", metrica: "planilla_pedidos_7d", base: 1, meta: 3, vence: dia(ahora - D) });
hip("del_27", { texto: "El cupo de NFC trae ventas", metrica: "ventas_7d", vence: "2026-11-27", estado: "fallida", actual: 0, resultado: "ventas_7d quedó en 0 (base 5, meta 10, muestra 9)", verificado: Date.parse("2026-11-27T09:10:00-03:00") });
hip("del_27_planilla", { texto: "Pedidos planilla", metrica: "planilla_pedidos_7d", vence: "2026-11-27", estado: "fallida", resultado: "planilla_pedidos_7d quedó en 1" });
hip("vieja_ok", { texto: "Una vieja cumplida", metrica: "chats_nuevos_7d", vence: "2026-11-20", estado: "cumplida", resultado: "pasó" });
db.prepare("INSERT INTO ag_mem (ts, tipo, texto) VALUES (?, 'aprendizaje', ?)").run(Date.parse("2026-11-27T09:10:00-03:00"), 'Hipótesis fallida: "El cupo de NFC trae ventas" → ventas_7d quedó en 0 (base 5, meta 10, muestra 9)');

// 1) Hechos y texto para los agentes
const h = await M.hechos(env);
chk("detecta la lectura caída (más de 6 h sin mensajes)", h.lector.caido === true && h.lector.desde === ultimo);
chk("el aviso dice desde cuándo", M.avisoLector(h.lector) === "Lectura de WhatsApp caída desde " + fh(ultimo));
const txt = M.textoHechos(h);
chk("los hechos arrancan con el aviso y prohíben conclusiones de chats y ventas", txt.startsWith("ATENCIÓN: LECTURA DE WHATSAPP CAÍDA DESDE " + fh(ultimo)) && /No saques conclusiones de chats ni de ventas/.test(txt));
chk("la caída queda registrada", JSON.parse(db.prepare("SELECT v FROM kv WHERE k='lector_caidas'").get().v)[0].desde === ultimo);

// 2) Corrida de la mesa con la lectura caída
const prompts = [];
const ia = async (_e, p) => {
  prompts.push(p);
  if (/AGENTE DE REDES/.test(p)) return { resumen: "El reel de NFC tuvo 9.000 vistas.", hallazgos: [], hipotesis: [{ texto: "x", accion: "x", metrica: "chats_nuevos_7d", meta: 99, dias: 7 }], ideas: [] };
  if (/AGENTE DE PRODUCTOS/.test(p)) return { resumen: "NFC se busca en la web.", hallazgos: [], hipotesis: [], ideas: [] };
  if (/^DISCUSIÓN DE LA MESA/.test(p)) return { turnos: [{ agente: "redes", a: "todos", texto: "solo redes" }], acuerdos: [], desacuerdos: [], falta_medir: [] };
  if (/INTEGRADOR/.test(p)) return { lectura: "Bajaron los chats a cero.", decisiones: [{ que: "Revincular el 805", quien: "Manuel", por_que: "sin lectura" }], hipotesis: [{ texto: "Suben los chats", accion: "x", metrica: "chats_nuevos_7d", meta: 50, dias: 7 }], cambio_rumbo: "", mensaje: "Bajaron los chats a cero." };
  return null;
};
const r = await M.correrMesa(env, ia, { forzar: true, motivo: "panel" });
chk("el agente de WhatsApp no gasta IA y su informe es una línea con el aviso", !prompts.some((p) => /AGENTE DE WHATSAPP/.test(p)) && r.informes.whatsapp.resumen.startsWith("Lectura de WhatsApp caída desde " + fh(ultimo)) && !r.informes.whatsapp.hallazgos.length);
chk("los informes de los otros agentes empiezan con el aviso", r.informes.redes.resumen.startsWith("Lectura de WhatsApp caída desde") && r.informes.productos.resumen.startsWith("Lectura de WhatsApp caída desde"));
chk("al Integrador se le pide no sacar conclusiones de chats ni ventas", prompts.some((p) => /INTEGRADOR/.test(p) && /No saques conclusiones de chats, cotizaciones, seguimientos ni ventas/.test(p)));
chk("la lectura del Integrador y el mensaje a Manuel empiezan con el aviso", r.integrador.lectura.startsWith("Lectura de WhatsApp caída desde " + fh(ultimo)) && env.__captura[0].includes("Lectura de WhatsApp caída desde " + fh(ultimo)));
chk("no se crean hipótesis con métricas de chats mientras está caída", !db.prepare("SELECT 1 FROM mesa_hip WHERE estado='activa' AND metrica='chats_nuevos_7d'").get());
const est = (id) => db.prepare("SELECT estado, resultado FROM mesa_hip WHERE id=?").get(id);
chk("la que vence en la caída va a sin_datos, no a fallida", est("vence_ayer").estado === "sin_datos" && /lectura de WhatsApp estuvo caída desde/.test(est("vence_ayer").resultado));
chk("la que todavía no vence sigue activa (no se da por cumplida con cero preguntas)", est("en_curso").estado === "activa");
chk("la de la planilla no depende del lector", !/caída/.test(est("planilla").resultado || ""));
chk("las vencidas el 27/11 se vuelven a marcar sin_datos", est("del_27").estado === "sin_datos" && /caída desde 23\/11 10:28/.test(est("del_27").resultado));
chk("la memoria de la mesa ya no dice 'fallida' para esa hipótesis", /^Hipótesis sin_datos/.test(db.prepare("SELECT texto FROM ag_mem WHERE tipo='aprendizaje' ORDER BY id LIMIT 1").get().texto));
chk("la de planilla del 27/11 y las de antes de la caída no se tocan", est("del_27_planilla").estado === "fallida" && est("vieja_ok").estado === "cumplida");

// 3) Vuelve la lectura: se cierra la caída y lo que se midió durante ella sigue sin evaluarse
hip("durante", { texto: "Medida durante la caída", metrica: "cotizados_7d", ts: ahora - 20 * H, vence: dia(ahora - D) });
msg("5493410000001", 0, "sigo esperando", ahora - 60e3);
const h2 = await M.hechos(env);
const caidas = JSON.parse(db.prepare("SELECT v FROM kv WHERE k='lector_caidas'").get().v);
chk("con mensajes nuevos ya no está caída y la caída queda cerrada", !h2.lector.caido && caidas[0].hasta >= ahora - 60e3);
chk("los agentes saben que esos días están incompletos", /estuvo caída del/.test(M.textoHechos(h2)));
await M.verificarHipotesis(env, h2);
chk("lo medido durante la caída va a sin_datos con el período", est("durante").estado === "sin_datos" && /caída del .* al /.test(est("durante").resultado));

// Cartel rojo del panel: dice si el lector anda (misma regla de 6 h) o si WhatsApp lo desvinculó
{
  chk("panel: sin LECTOR_TOKEN no hay cartel", (await T.saludLector(env)).caido === false);
  env.LECTOR_TOKEN = "x";
  db.exec("DELETE FROM w_msg"); db.exec("DELETE FROM kv WHERE k IN ('lector_ultimo','lector_caidas','lector_estado')");   // arranca de cero: último mensaje hace 30 h
  msg("5493410000001", 0, "hola, cuanto sale?", ultimo);
  const s1 = await T.saludLector(env);
  chk("panel: 30 h sin mensajes → cartel con desde cuándo", s1.caido && !s1.desvinculado && s1.ultimo_txt === fh(ultimo) && s1.horas >= 29);
  msg("5493410000001", 0, "hola de nuevo", Date.now() - 10 * 60e3);
  chk("panel: con un mensaje reciente se va el cartel", (await T.saludLector(env)).caido === false);
  db.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('lector_estado', ?)").run(JSON.stringify({ evento: "logged_out", cuando: Date.now() }));
  const s2 = await T.saludLector(env);
  chk("panel: si WhatsApp lo desvinculó después del último mensaje, cartel de desvinculado aunque haga poco", s2.caido && s2.desvinculado);
  // Al volver a vincularlo (Termux avisa "paired") el cartel se va enseguida, sin esperar el primer mensaje
  const qr = new Request("https://x/lector/qr", { method: "POST", headers: { Authorization: "Bearer x", "Content-Type": "application/json" }, body: JSON.stringify({ qr: "", estado: "paired" }) });
  await L.rutaLector(env, qr, new URL(qr.url));
  const s3 = await T.saludLector(env);
  chk("panel: recién vinculado (paired) se va el cartel de desvinculado", !s3.caido && !s3.desvinculado);
  // La noche no cuenta: último mensaje 23:30, a las 7:30 nadie escribió todavía y el lector anda
  db.exec("DELETE FROM w_msg"); db.exec("DELETE FROM kv WHERE k IN ('lector_ultimo','lector_caidas','lector_estado')");
  const t = (s) => Date.parse(s + "-03:00");
  msg("5493410000001", 0, "buenas noches", t("2026-12-01T23:30:00"));
  chk("panel: 8 h de silencio de noche (23:30 a 7:30) no es caída", (await T.saludLector(env, t("2026-12-02T07:30:00"))).caido === false);
  chk("panel: a las 10 de la mañana (2,5 h de día sin nada) tampoco", (await T.saludLector(env, t("2026-12-02T10:00:00"))).caido === false);
  chk("panel: a las 15 (7,5 h de día sin nada) sí es caída", (await T.saludLector(env, t("2026-12-02T15:00:00"))).caido === true);
  chk("horas activas: de 1:00 a 8:30 cuenta solo media hora", Math.abs(M.horasActivas(t("2026-12-02T01:00:00"), t("2026-12-02T08:30:00")) - 0.5) < 0.01);
  db.exec("DELETE FROM kv WHERE k IN ('lector_caidas')");
  delete env.LECTOR_TOKEN;
  const { PANEL_P } = await import(dir + "/panel-p.js"), { PANEL_805 } = await import(dir + "/lector-panel.js");
  chk("panel: el cartel está arriba de todo, se revisa solo y lleva a Conexión", PANEL_P.includes('id="lectorCaido"') && PANEL_P.includes('api("lector")') && PANEL_P.includes('href="/panel/805?v=conf"') && PANEL_805.includes("get('v')==='conf')vista('conf')"));
  new Function(PANEL_P.match(/<script>([\s\S]*)<\/script>/)[1]);
}
console.log(`\nsim-lector-caido: ${ok} ok, ${mal} fallas`); if (mal) throw new Error("simulations failed");
