// De lo más pedido al video, al grupo y al cupo (pedidos.js del panel y del buscador). Correr desde cotizador/.
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import * as P from "../cotizador/src/pedidos.js";
import * as B from "../buscador/src/pedidos.js";
import { prepararLector } from "../cotizador/src/lector.js";
import { apiTablero } from "../cotizador/src/tablero.js";
import { ESQUEMA_IG } from "../cotizador/src/redes.js";
import { medirSemana, semanaCerrada } from "../cotizador/src/semana.js";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const db = new DatabaseSync(":memory:");
const st = (sql, b = []) => ({ bind: (...x) => st(sql, x), run: async () => db.prepare(sql).run(...b), first: async () => db.prepare(sql).get(...b) ?? null, all: async () => ({ results: db.prepare(sql).all(...b) }) });
const env = { APIFY_TOKEN: "x", DB: { prepare: (s) => st(s), batch: async (a) => { for (const x of a) await x.run(); } } };
const H = 3600e3, D = 24 * H, ahora = Date.now();
const api = (b, d = 30) => P.apiPedidos(env, { method: "POST" }, new URL("https://x/p?d=" + d), b, "felipe");

chk("el esquema es el mismo en los dos workers", JSON.stringify(P.ESQUEMA_PED) === JSON.stringify(B.ESQUEMA_PED));
let v = await P.verPedidos(env);
chk("base vacía: muestra los rubros foco sin inventar", v.productos.map((p) => p.producto).sort().join() === "malla,remera,zapatilla" && v.productos.every((p) => p.personas === 0 && p.mejor === null) && v.nuestra.mediana === null);

await prepararLector(env); for (const q of ESQUEMA_IG) db.exec(q);
const conv = (c, producto, dias, prov = 0) => db.prepare("INSERT INTO w_conv (conv,nombre,grupo,primer_ts,ult_ts,ult_cliente_ts,producto,prov) VALUES (?,?,0,?,?,?,?,?)").run(c, "C" + c, 0, 0, ahora - dias * D, producto, prov);
conv("1", "termo stanley", 1); conv("2", "Termos x 20", 2); conv("3", "termo", 20); conv("4", "malla dama", 1); conv("5", "termo", 2, 1); conv("6", "vapes", 1); conv("7", "vapes x10", 1);
db.prepare("INSERT INTO w_msg (id,conv,grupo,yo,texto,ts,hist) VALUES ('g','g@g.us',1,1,'Llegaron los TERMOS',?,0),('h','g@g.us',1,1,'termómetros digitales',?,0)").run(ahora - 3 * D, ahora - D);
const reel = (id, texto, dias, vistas) => db.prepare("INSERT INTO ig_posts (id,ts,tipo,texto,vistas,alcance) VALUES (?,?,'REELS',?,?,?)").run(id, ahora - dias * D, texto, vistas, vistas);
for (let k = 0; k < 6; k++) reel("r" + k, k ? "algo" : "el termo que todos piden", 1 + k * 3.5, 1000 + k * 100);
v = await P.verPedidos(env); let t = v.productos.find((p) => p.producto === "termo");
chk("agrupa lo pedido sin proveedores ni prohibidos", t.personas === 3 && t.quienes.length === 3 && t.quienes[0].conv === "1" && !v.productos.some((p) => /vap/.test(p.producto)));
chk("último envío a grupos (termómetro no es termo)", t.grupos30 === 1 && Date.now() - t.grupoUlt > 2 * D);
chk("nuestros reels de ese producto", t.videos60 === 1 && t.mejor === 1000);
chk("el foco cuenta aunque lo pida uno", v.productos.find((p) => p.producto === "malla").personas === 1 && v.productos.find((p) => p.producto === "malla").foco);
chk("7 días", (await P.verPedidos(env, 7)).productos.find((p) => p.producto === "termo").personas === 2);
chk("nuestra cuenta: mediana y videos por semana", v.nuestra.mediana === 1250 && v.nuestra.porSemana === 2);
chk("al informe semanal no pasan teléfonos", !JSON.stringify((await medirSemana(env, semanaCerrada())).pedidos).includes("convs"));

// Buscar: el panel deja el pedido y el buscador lo hace
chk("pide término", !(await api({ accion: "buscar", producto: "termo", termino: "" })).ok);
v = await api({ accion: "buscar", producto: "termo", termino: "termos stanley" });
chk("búsqueda pedida", v.ok && v.buscando && v.productos.find((p) => p.producto === "termo").busqueda.estado === "pedida");
chk("no se pide dos veces a la vez", /en curso/.test((await api({ accion: "buscar", producto: "termo", termino: "otra" })).error));
const lanzadas = []; let estado = "RUNNING", items = [], gasto = 1;
const apify = async (_e, ruta, o) => {
  if (ruta.startsWith("/acts/")) { lanzadas.push({ ruta, input: JSON.parse(o.body) }); return { ok: true, j: { data: { id: "run" + lanzadas.length } } }; }
  if (ruta.startsWith("/actor-runs/")) return { ok: true, j: { data: { status: estado, usageTotalUsd: 0.1, defaultDatasetId: "d" } } };
  return { ok: true, j: items };
};
const vuelta = (m = 0) => B.vueltaPedidos(env, { apify, gastoMes: async () => gasto, topeMes: 4.5, ahora: Date.now() + m * 60e3, propio: "te.importamos" });
await vuelta();
chk("lanza una búsqueda de 20 videos con tope de gasto", lanzadas.length === 1 && lanzadas[0].input.searchQueries[0] === "termos stanley" && lanzadas[0].input.resultsPerPage === 20 && /maxTotalChargeUsd=0.5/.test(lanzadas[0].ruta));
await vuelta(2); chk("mientras corre no relanza", lanzadas.length === 1);
const tt = (id, autor, vistas, fans, dias = 10) => ({ id: String(id), createTime: (ahora - dias * D) / 1000, authorMeta: { name: autor, fans }, text: "video " + id, playCount: vistas });
items = [tt(1, "a", 500000, 900000), tt(2, "b", 90000, 1000), tt(3, "te.importamos", 900000, 10), tt(4, "c", 800000, 10, 400), tt(1, "a", 500000, 900000), { roto: 1 }];
estado = "SUCCEEDED"; await vuelta(4);
v = await P.verPedidos(env); t = v.productos.find((p) => p.producto === "termo");
chk("guarda sin repetidos, sin los nuestros y sin viejos", t.videos.length === 2 && t.busqueda.estado === "lista" && t.videos.find((x) => x.autor === "b").porSeguidor === 90);
chk("el gasto se suma al tope compartido", +db.prepare("SELECT v FROM kv WHERE k LIKE 'tt_costo:%'").get().v === 0.1);
gasto = 4.45; await api({ accion: "buscar", producto: "termo", termino: "termos" }); await vuelta(6);
v = await P.verPedidos(env); t = v.productos.find((p) => p.producto === "termo");
chk("con el tope del mes no gasta y lo dice", lanzadas.length === 1 && t.busqueda.estado === "error" && /tope de Apify/.test(t.busqueda.error) && t.videos.length === 2);
gasto = 1; estado = "RUNNING"; await api({ accion: "buscar", producto: "malla", termino: "mallas" }); await vuelta(8); await vuelta(60);
chk("si tarda demasiado se corta", /tardó/.test((await P.verPedidos(env)).productos.find((p) => p.producto === "malla").busqueda.error));

// Decidir
chk("elegir exige el porqué", !(await api({ accion: "elegir", producto: "termo", id: "tt:2", motivo: "lindo" })).ok);
v = await api({ accion: "elegir", producto: "termo", id: "tt:2", motivo: "Muestra el termo con hielo a las 24 h" }); t = v.productos.find((p) => p.producto === "termo");
chk("elegido va primero", t.videos[0].id === "tt:2" && t.videos[0].estado === "elegido");
await api({ accion: "elegir", producto: "termo", id: "tt:1", motivo: "Este se entiende sin sonido" });
chk("hay un solo elegido", db.prepare("SELECT COUNT(*) n FROM ped_vid WHERE estado='elegido'").get().n === 1);
let r = await api({ accion: "cerrar", producto: "termo", texto: "Gente, llegaron los termos. Pidan por privado", cupo: "", cupoNota: "" });
chk("no se cierra sin decidir el cupo, pero guarda el texto", !r.ok && /cupo/.test(r.error) && /llegaron los termos/.test(db.prepare("SELECT texto FROM ped_plan").get().texto));
r = await api({ accion: "cerrar", producto: "termo", texto: "Gente, llegaron los termos. Pidan por privado", conLink: true, cupo: "si", cupoNota: "Lo piden 3, mínimo 50 unidades" }); t = r.productos.find((p) => p.producto === "termo");
chk("cerrado con quién", r.ok && t.plan.estado === "listo" && t.plan.quien === "felipe" && t.plan.conLink);
chk("los agentes reciben la decisión", /"termo": se saca cupo \(Lo piden 3/.test(db.prepare("SELECT texto FROM ag_mem").get().texto));
await api({ accion: "reabrir", producto: "termo" }); await api({ accion: "cerrar", producto: "termo", texto: "Gente, llegaron los termos. Pidan por privado", cupo: "no", cupoNota: "Todavía hay stock local" });
chk("corregir no duplica la memoria", db.prepare("SELECT COUNT(*) n FROM ag_mem").get().n === 1 && /no se saca cupo/.test(db.prepare("SELECT texto FROM ag_mem").get().texto));
r = await api({ accion: "grabar", clave: "p:termo", id: "tt:1", titulo: "El termo que aguanta 24 h", cuenta: "principal" });
chk("pasa a Videos como pendiente con la referencia", r.ok && r.codigo === "PED1" && /Referencia: https:\/\/www\.tiktok\.com/.test(db.prepare("SELECT notas FROM prod_videos WHERE codigo='PED1'").get().notas));
chk("el siguiente toma otro código", (await api({ accion: "grabar", clave: "p:termo", id: "tt:1", titulo: "Otra versión", cuenta: "moda" })).codigo === "PED2");
r = await api({ accion: "pegar", producto: "malla", link: "https://www.instagram.com/reel/ABC_d-1/?igsh=xx" });
chk("link encontrado a mano", r.ok && r.productos.find((p) => p.producto === "malla").videos[0].link === "https://www.instagram.com/reel/ABC_d-1/");
chk("rechaza un link que no es video", !(await api({ accion: "pegar", producto: "malla", link: "javascript:alert(1)" })).ok && P.leerVideo("https://malo.com/tiktok.com/@a/video/1") === null);
await api({ accion: "descartar", clave: "p:malla", id: "ig:ABC_d-1" });
chk("descartado no aparece", !(await P.verPedidos(env)).productos.find((p) => p.producto === "malla").videos.length);

// Competencia
chk("usuario o link", P.leerCuenta("instagram", "@AgusImportador") === "instagram:agusimportador" && P.leerCuenta("instagram", "https://www.tiktok.com/@bb?x=1") === "tiktok:bb" && P.leerCuenta("instagram", "dos palabras") === null);
r = await api({ accion: "cuenta-agregar", red: "instagram", usuario: "@agusimportador" });
chk("sumar no gasta: no lee sola", r.ok && r.cuentas.length === 1 && r.cuentas[0].busqueda === null && !r.buscando);
await api({ accion: "cuenta-leer", cuenta: "instagram:agusimportador" }); await vuelta(70);
chk("lee 20 reels de esa cuenta", lanzadas.at(-1).input.username[0] === "agusimportador" && lanzadas.at(-1).input.resultsLimit === 20);
const ig = (c, vistas, dias) => ({ shortCode: c, ownerUsername: "agusimportador", timestamp: new Date(ahora - dias * D).toISOString(), caption: "reel " + c, videoPlayCount: vistas });
items = [ig("a", 1000, 1), ig("b", 1200, 2), ig("c", 9000, 3), ig("d", 1100, 4), ig("e", 900, 5), ig("f", 1000, 8)]; estado = "SUCCEEDED"; await vuelta(72);
let c = (await P.verPedidos(env)).cuentas[0];
chk("mediana, ritmo y lo que le funcionó", c.mediana === 1050 && c.porSemana === 5 && c.mejores.length === 1 && c.mejores[0].veces === 8.6 && c.mejores[0].rival);
chk("nota", (await api({ accion: "cuenta-nota", cuenta: "instagram:agusimportador", nota: "Muestra el precio al segundo 1" })).cuentas[0].nota === "Muestra el precio al segundo 1");
items = []; await api({ accion: "cuenta-leer", cuenta: "instagram:agusimportador" }); await vuelta(74); await vuelta(76); c = (await P.verPedidos(env)).cuentas[0];
chk("una lectura vacía avisa y no borra lo anterior", /privada/.test(c.busqueda.error) && c.n === 6);
r = await api({ accion: "cuenta-sacar", cuenta: "instagram:agusimportador" });
chk("sacar borra sus videos", !r.cuentas.length && !db.prepare("SELECT 1 FROM ped_vid WHERE clave LIKE 'c:%'").get());
chk("apagado no hace nada", (await B.vueltaPedidos({ ...env, PEDIDOS: "0" }, { apify })) === "");
chk("ruta del panel", (await (await apiTablero(env, { method: "GET" }, new URL("https://x/panel/p/api/pedidos?d=7"), "felipe")).json()).dias === 7);

const src = fs.readFileSync("src/panel-p.js", "utf8"), k0 = src.indexOf("String.raw`") + 11, html = eval("String.raw`" + src.slice(k0, src.lastIndexOf("`;")) + "`");
for (const s of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new Function(s[1]); chk("js compila", true); } catch (e) { chk("js: " + e.message, false); } }
chk("pestaña Pedidos", html.includes('data-v="ped">Pedidos') && html.includes('id="v-ped"'));
console.log(`sim-pedidos: ${ok} ok, ${mal} fallas`);
if (mal) process.exitCode = 1;
