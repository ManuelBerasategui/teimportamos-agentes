// Pestañas Videos Moda / Principal (produccion.js): API con D1 simulada y JS del panel que compila. Correr desde cotizador/.
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import { apiVideos } from "../cotizador/src/produccion.js";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const db = new DatabaseSync(":memory:");
const st = (sql) => { const b = (...a) => ({ run: async () => db.prepare(sql).run(...a), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }) }); return { bind: b, ...b() }; };
const env = { DB: { prepare: st } };
const post = (b) => apiVideos(env, { method: "POST" }, b, "claude"), get = () => apiVideos(env, { method: "GET" }, {}, "x");
let r = await post({ accion: "agregar", videos: [{ codigo: "k2", titulo: "El outfit de Bizarrap", estado: "hecho", hecho: "2026-12-10", archivo: "C:\\a\\K2.mp4" }, { codigo: "P1", titulo: "x", cuenta: "principal" }] });
chk("agrega en lote", r.ok && r.agregados.join() === "K2,P1");
chk("cuenta por defecto moda", r.videos.find((v) => v.codigo === "K2").cuenta === "moda");
chk("no duplica", !(await post({ accion: "agregar", codigo: "K2" })).ok);
r = await post({ accion: "estado", codigo: "K2", estado: "publicado", fecha: "2026-12-10T19:30-03:00", redes: "ig, tiktok" });
const k2 = r.videos.find((v) => v.codigo === "K2");
chk("publica con fecha y redes", r.ok && k2.publicado === "2026-12-10T19:30-03:00" && k2.redes.join() === "ig,tiktok" && k2.hecho === "2026-12-10");
chk("rechaza red rara", !(await post({ accion: "estado", codigo: "K2", estado: "publicado", redes: "facebook" })).ok);
chk("rechaza fecha rara", !(await post({ accion: "editar", codigo: "K2", hecho: "ayer" })).ok);
chk("rechaza cuenta rara", !(await post({ accion: "editar", codigo: "K2", cuenta: "otra" })).ok);
r = await post({ accion: "editar", codigo: "K2", notas: "va con precio" });
chk("editar no pisa lo demás", r.videos.find((v) => v.codigo === "K2").titulo === "El outfit de Bizarrap" && r.videos.find((v) => v.codigo === "K2").notas === "va con precio");
chk("hecho sin fecha pone hoy", (await post({ accion: "estado", codigo: "P1", estado: "hecho" })).videos.find((v) => v.codigo === "P1").hecho.length === 10);
chk("borrar", (await post({ accion: "borrar", codigo: "P1" })).videos.length === 1);
chk("get lista", (await get()).cuenta.publicado === 1);
chk("accion desconocida", !(await post({ accion: "x", codigo: "K2" })).ok);
const src = fs.readFileSync("src/panel-p.js", "utf8"), i = src.indexOf("String.raw`") + 11, html = eval("String.raw`" + src.slice(i, src.lastIndexOf("`;")) + "`");
for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new Function(m[1]); chk("js compila", true); } catch (e) { chk("js: " + e.message, false); } }
chk("dos pestañas", html.includes('data-v="vidm">Videos Moda') && html.includes('data-v="vidp">Videos Principal') && html.includes('id="v-vid"'));
console.log(`sim-produccion: ${ok} ok, ${mal} fallas`);
