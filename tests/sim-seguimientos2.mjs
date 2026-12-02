// Seguimientos: situaciones, máximo 3 toques, recálculo sin prometer descuentos, pasar al dueño y fecha futura. Correr desde cotizador/
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import os from "os";
import path from "path";
import { pathToFileURL } from "node:url";
let ok = 0, mal = 0; const chk = (n, c) => { c ? (ok++, console.log("✓ " + n)) : (mal++, console.log("FALLA: " + n)); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seg2-"));
const sourceDir = new URL("../cotizador/src/", import.meta.url);
for (const f of fs.readdirSync(sourceDir)) fs.copyFileSync(new URL(f, sourceDir), path.join(dir, f));
const db = new DatabaseSync(":memory:");
const stmt = (sql, b = []) => ({ bind: (...x) => stmt(sql, x), run: async () => { db.prepare(sql).run(...b); return {}; }, first: async () => db.prepare(sql).get(...b) ?? null, all: async () => ({ results: db.prepare(sql).all(...b) }) });
const env = { DB: { prepare: (s) => stmt(s), batch: async (a) => { for (const x of a) await x.run(); } } };
const L = await import(pathToFileURL(path.join(dir, "lector.js")));
await L.prepararLector(env);
const D = 86400e3, ahora = Date.now(), h = (d) => ahora - d * D;
let nm = 0;
const msg = (conv, yo, texto, ts) => db.prepare("INSERT INTO w_msg (id,conv,grupo,yo,texto,ts,hist,tipo) VALUES (?,?,0,?,?,?,0,'text')").run("m" + nm++, conv, yo, texto, ts);
const conv = (c, o) => db.prepare(`INSERT INTO w_conv (conv,nombre,grupo,primer_ts,ult_ts,ult_yo,ult_cliente_ts,ult_yo_ts,ult_texto,n,analizado_ts,puntaje,etapa,producto,perfil,presup_usd,resp,cot_pend,archivado,prov)
  VALUES (?,?,0,?,?,?,?,?,?,5,?,7,'cotizado',?,?,?,0,0,0,0)`).run(c, o.nombre, h(20), o.ult, o.ult_yo, o.cli ?? 0, o.yo ?? 0, o.texto ?? "", o.ult, o.producto ?? "", o.perfil ?? "C", o.usd ?? null);
const cot = (c, ts) => db.prepare("INSERT INTO w_hito (id,conv,tipo,ts,dato) VALUES (?,?,'cotizacion',?,'')").run("c:" + c + ts, c, ts);
// Ana: cotizada hace 2 días, silencio → toque 1
conv("5493410000001", { nombre: "Ana", ult: h(2), ult_yo: 1, yo: h(2), producto: "auriculares", usd: 400 });
msg("5493410000001", 0, "cuanto 20 auriculares?", h(2.1)); msg("5493410000001", 1, "Total USD 400 puesto en tu casa", h(2)); cot("5493410000001", h(2));
// Beto: cotizado hace 5 días, le escribimos hace 4 → toque 2 (va la oferta)
conv("5493410000002", { nombre: "Beto", ult: h(4), ult_yo: 1, yo: h(4), producto: "sandalias", usd: 300 });
msg("5493410000002", 1, "Total USD 300", h(5)); msg("5493410000002", 1, "lo ajustamos?", h(4)); cot("5493410000002", h(5));
// Caro: ya le escribimos 3 días distintos sin respuesta → no hay cuarto
conv("5493410000003", { nombre: "Caro", ult: h(10), ult_yo: 1, yo: h(10), producto: "termos", usd: 200 });
msg("5493410000003", 1, "Total USD 200", h(20)); for (const d of [18, 14, 10]) msg("5493410000003", 1, "toque", h(d)); cot("5493410000003", h(20));
// Dani: perfil A (Mercado Libre) → pasa al dueño, nunca sale solo
conv("5493410000004", { nombre: "Dani", ult: h(2), ult_yo: 1, yo: h(2), producto: "tarjetas nfc", perfil: "A", usd: 3000 });
msg("5493410000004", 1, "Total USD 3000", h(2)); cot("5493410000004", h(2));
// Eli: pidió que le escribamos en una fecha futura
conv("5493410000005", { nombre: "Eli", ult: h(2), ult_yo: 1, yo: h(2), producto: "gorras", usd: 250 });
msg("5493410000005", 1, "Total USD 250", h(2)); cot("5493410000005", h(2));
// Fede: la cotización original quedó fuera de la ventana (hace 34 días); después 3 seguimientos nuestros que repiten el precio, sin respuesta → perdido, sin cuarto
conv("5493410000006", { nombre: "Fede", ult: h(3), ult_yo: 1, yo: h(3), producto: "camisetas" });
msg("5493410000006", 1, "se venden a partir de 10, por 10 que seria lo minimo estan a $20.5 c/u", h(34));
msg("5493410000006", 1, "Pudiste ver los modelos y las de jugador a 20.5 USD? Con 10 ya armamos el pedido, avisanos si querés que avancemos.", h(14));
msg("5493410000006", 1, "Hola! Las camisetas de jugador a USD 20.5 c/u vuelan para revender. Con solo 10 ya armamos el pedido, querés que avancemos?", h(12));
msg("5493410000006", 1, "hola, como va? veo que no respondiste a la cotizacion de camisetas de jugador, decime si te interesa seguir adelante", h(3));
// Gabi: como Fede, pero el lector registró una "cotización" el día del último seguimiento (que nombra la cotización) → igual perdido
conv("5493410000007", { nombre: "Gabi", ult: h(5), ult_yo: 1, yo: h(5), producto: "camisetas" });
msg("5493410000007", 1, "Pudiste ver los modelos a 20.5 USD? querés que avancemos?", h(19));
msg("5493410000007", 1, "Hola! Las camisetas a USD 20.5 c/u, querés que avancemos?", h(17));
msg("5493410000007", 1, "hola, veo que no respondiste a la cotizacion, decime si te interesa seguir adelante", h(8));
msg("5493410000007", 1, "hola como va? pudiste ver la cotizacion de las 10 unidades de camisetas? si algo no te cerro decime y lo vemos", h(5));
cot("5493410000007", h(5) + 60000);
// Hugo: le cotizamos hace 3 días, contestó ayer "lo sigo evaluando, en estos días te confirmo" → nada hasta 48 h después
conv("5493410000008", { nombre: "Hugo", ult: h(1), ult_yo: 0, cli: h(1), yo: h(3), producto: "mallas" });
msg("5493410000008", 1, "Total USD 300 las mallas puestas en tu casa", h(3)); cot("5493410000008", h(3));
msg("5493410000008", 0, "Hola como estas? Lo sigo evaluando! Estoy charlandolo con mi socio, muchas gracias!", h(1.2));
msg("5493410000008", 0, "En estos dias te confirmo", h(1.2) + 60000);
// Iván: igual pero lo dijo hace 2,5 días → ya entra
conv("5493410000009", { nombre: "Ivan", ult: h(2.5), ult_yo: 0, cli: h(2.5), yo: h(4), producto: "mallas" });
msg("5493410000009", 1, "Total USD 300 las mallas puestas en tu casa", h(4)); cot("5493410000009", h(4));
msg("5493410000009", 0, "Bueno joya, ahora lo evaluamos y te aviso", h(2.5));
// Juli: le pasamos precio, después le prometimos el catálogo y contestó "dale" → nos toca a nosotros, no es seguimiento
conv("5493410000010", { nombre: "Juli", ult: h(2), ult_yo: 0, cli: h(2), yo: h(2.1), producto: "zapatillas" });
msg("5493410000010", 1, "Las zapatillas salen USD 25 c/u", h(4)); cot("5493410000010", h(4));
msg("5493410000010", 1, "te consigo el catalogo y te paso los modelos asi me decis cuantos queres", h(2.1));
msg("5493410000010", 0, "dale", h(2));
// Feli: viejo cliente de barbería; ahora contestó "precio" a un mensaje de los grupos y solo le respondió el bot → nos toca contestar, no seguimiento viejo
conv("5493410000011", { nombre: "Feli", ult: h(1.5), ult_yo: 0, cli: h(1.5), yo: h(9), producto: "insumos barberia", resp: 0, analizado_ts: h(1) });
msg("5493410000011", 1, "El combo de barberia sale USD 120", h(9)); cot("5493410000011", h(9));
msg("5493410000011", 0, "precio", h(1.5));
// Kevin: pagó y su pedido viene de China → la IA no le escribe nada
conv("5493410000012", { nombre: "Kevin", ult: h(4), ult_yo: 1, yo: h(4), producto: "auriculares" });
msg("5493410000012", 1, "Los auriculares salen USD 4 c/u", h(10)); cot("5493410000012", h(10));
msg("5493410000012", 0, "listo te transferí, ahí va el comprobante", h(8));
msg("5493410000012", 1, "recibido! ya los pedimos, vienen de china en 20 días", h(4));
const futura = new Date(ahora + 5 * D).toISOString().slice(0, 10);
let prompts = [];
const ia = async (_e, p) => { prompts.push(p); const n = (nom) => { const m = p.match(new RegExp("#(\\d+) " + nom)); return m ? +m[1] : 0; };
  return { mensajes: [
    { n: n("Ana"), situacion: 2, seguir: true, mensaje: "¡buenas ana! 🙌 los 20 auriculares quedan en usd 400 puestos en tu casa, plazo 25 a 40 dias. arrancamos?", total: "USD 400" },
    { n: n("Beto"), situacion: 2, seguir: true, mensaje: "beto, con las sandalias se puede arrancar con menos pares de prueba. te lo armo?" },
    { n: n("Dani"), situacion: 5, seguir: true, dueno: true, llamada: "pregunta por flete y factura", mensaje: "dani, te llamo y lo vemos?" },
    { n: n("Eli"), situacion: 7, seguir: true, no_antes: futura, mensaje: "eli, como quedamos?" },
  ].filter((x) => x.n) }; };
const l = await L.revisarSeguimientos(env, ia, { limite: 0 });
const por = Object.fromEntries(l.map((x) => [x.nombre, x]));
chk("toque 1 y toque 2 entran", por.Ana?.toque === 1 && por.Beto?.toque === 2);
chk("con 3 toques sin respuesta no hay cuarto", !por.Caro);
chk("el prompt clasifica situaciones y lee la charla", /PASO 1/.test(prompts[0]) && /pendiente nuestro/.test(prompts[0]) && /TOQUE 1 de 3/.test(prompts[0]));
chk("no promete descuentos y ofrece revisar otra cantidad", /no prometas descuentos/.test(prompts[0]) && !/50% off en nuestros honorarios/.test(prompts[0]) && /a cuánto lo venderías/.test(L.borradorBase({ nombre: "Ana", toque: 2, conv: "5493410000001" })) && /arrancar con menos/.test(L.borradorBase({ nombre: "Ana", toque: 1, conv: "5493410000002" })));
chk("plan A/B fijo por cliente: par A, impar B, y el prompt lo indica", L.plantillaSeg("5493410000002") === "A" && L.plantillaSeg("5493410000001") === "B" && /PLAN A \(oferta concreta/.test(prompts[0]) && /PLAN B \(entender/.test(prompts[0]) && /· PLAN [AB] · TOQUE 1 de 3/.test(prompts[0]));
chk("al mensaje se le sacan ¿ ¡ y emojis", por.Ana && !/[¿¡🙌]/u.test(por.Ana.borrador));
chk("situación guardada en w_conv", db.prepare("SELECT seg_situacion s FROM w_conv WHERE conv='5493410000001'").get().s === "2");
chk("perfil A pasa al dueño con tarea de llamada", por.Dani?.dueno && !!db.prepare("SELECT 1 FROM tareas WHERE tel='5493410000004' AND tipo='llamar'").get());
chk("pidió fecha futura: no aparece antes", !por.Eli);
chk("seguimientos que repiten el precio cuentan como toques: Fede no recibe otro", !por.Fede);
chk("cotización registrada por un seguimiento no reinicia: Gabi sin quinto y perdido", !por.Gabi && db.prepare("SELECT etapa FROM w_conv WHERE conv='5493410000007'").get().etapa === "perdido");
chk("dijo 'lo evaluamos y te aviso': nada antes de 48 h (Hugo no, Iván sí)", !por.Hugo && !!por.Ivan);
chk("le prometimos algo y no se lo mandamos: Juli no va a seguimientos", !por.Juli);
chk("pidió 'precio' (aunque la IA lo marque sin respuesta): Feli no va a seguimientos", !por.Feli);
chk("pedido pagado en camino: Kevin no recibe seguimiento", !por.Kevin);
chk("Fede queda como perdido (sin_respuesta)", (() => { const r = db.prepare("SELECT etapa, motivo FROM w_conv WHERE conv='5493410000006'").get(); return r.etapa === "perdido" && r.motivo === "sin_respuesta"; })());
chk("borrador de respaldo sin emojis ni ¿ y toque 3 con opciones", !/[¿¡🙌]/u.test(L.borradorBase({ nombre: "Ana", toque: 1 })) && /1\) el precio total/.test(L.borradorBase({ toque: 3, conv: "5493410000001" })) && /sostengo hasta fin de mes/.test(L.borradorBase({ toque: 3, conv: "5493410000002" })));
// Envío automático: nada hasta 10 buenos; después solo situaciones simples sin dueño
chk("sin 10 buenos el programa de la PC no manda nada", (await L.seguimientosAuto805(env)).length === 0);
const api = (r, b) => L.apiLector(env, new Request("https://x/panel/api/805/" + r, { method: "POST", body: JSON.stringify(b) }), new URL("https://x/panel/api/805/" + r), null).then((x) => x.json());
for (let i = 0; i < 10; i++) await api("seguimiento-listo", { conv: "5493410009999" });
let auto = (await L.seguimientosAuto805(env)).map((x) => x.nombre);
chk("con 10 buenos salen solos los simples y no el del dueño", auto.includes("Ana") && auto.includes("Beto") && !auto.includes("Dani"));
await api("seguimiento-listo", { conv: "5493410009999", bien: false });
chk("un Mal vuelve a cero", (await L.seguimientosAuto805(env)).length === 0);
const rep = await (await L.apiLector(env, new Request("https://x/panel/api/805/seg-reporte"), new URL("https://x/panel/api/805/seg-reporte"), null)).json();
chk("reporte por situación con el registro", rep.buenos === 0 && rep.oferta === true && Array.isArray(rep.por_situacion));
// Cotización del panel con el número del cliente: queda ligada a su chat
const C = await import(pathToFileURL(path.join(dir, "cotizar.js")));
const conv2 = await C.vincularCotizacion(env, "+54 9 341 000-0001", "abc", 7, [{ cantidad: 20, nombre: "auriculares" }], 412);
chk("cotización vinculada al chat por el número", conv2 === "5493410000001" && /total USD 412/.test(db.prepare("SELECT dato FROM w_hito WHERE id='cotm:abc'").get().dato));
// Seguimientos escritos desde afuera (cuando la IA del worker no tiene cupo)
db.prepare("DELETE FROM kv WHERE k='seg_ia'").run();
const ext = await L.segExternos(env);
chk("externos: trae los que faltan con la charla", ext.faltan.length >= 2 && ext.faltan.some((x) => x.charla.length));
const conv0 = ext.faltan[0].conv;
await L.guardarSegExternos(env, [{ conv: conv0, situacion: 2, mensaje: "¡hola! 🙌 te armo el total?" }]);
const tras = await L.seguimientos(env);
chk("externos: queda revisado con el mensaje (sin ¿¡ ni emojis)", tras.some((x) => x.conv === conv0 && x.revisado && x.borrador === "hola! te armo el total?"));
console.log(`\nsim-seguimientos2: ${ok} ok, ${mal} fallas`); if (mal) throw new Error("simulations failed");
