// Agente de Redes con el historial propio de 90 días (por formato: mediana de vistas, % guardados, % compartidos; virales propios)
// y las palabras de los cierres de los videos (PRECIO, COMBO, DÍA, LISTA, WHATSAPP) en chats y comentarios de Instagram.
// Correr desde cotizador/: node ../tests/sim-redes90.mjs
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
let ok = 0, mal = 0; const chk = (n, c) => { c ? ok++ : (mal++, console.log("FALLA:", n)); };
const dir = fs.mkdtempSync("/tmp/redes90-");
for (const f of fs.readdirSync("src")) fs.copyFileSync("src/" + f, dir + "/" + f);
const db = new DatabaseSync(":memory:");
const stmt = (sql, b = []) => ({ bind: (...x) => stmt(sql, x), run: async () => { db.prepare(sql).run(...b); return {}; }, first: async () => db.prepare(sql).get(...b) ?? null, all: async () => ({ results: db.prepare(sql).all(...b) }) });
const env = { DB: { prepare: (s) => stmt(s), batch: async (a) => { for (const x of a) await x.run(); } }, __captura: [] };
const L = await import(dir + "/lector.js");
const T = await import(dir + "/tablero.js");
const M = await import(dir + "/mesa.js");
await L.prepararLector(env); await T.prepararTablero(env); await M.prepararMesa(env);
db.exec("CREATE TABLE IF NOT EXISTS ig_posts (id TEXT PRIMARY KEY, ts INTEGER, tipo TEXT, media TEXT, en_feed INTEGER, link TEXT, portada TEXT, texto TEXT, formato TEXT, gancho TEXT, alcance INTEGER, vistas INTEGER, guardados INTEGER, compartidos INTEGER, comentarios INTEGER, likes INTEGER, seguidores INTEGER, tiempo_ms INTEGER, actualizado INTEGER)");
db.exec("CREATE TABLE IF NOT EXISTS ig_comentarios (id TEXT PRIMARY KEY, media TEXT, permalink TEXT, usuario TEXT, texto TEXT, respuesta TEXT, tipo TEXT, estado TEXT, ts INTEGER, respondido INTEGER)");
db.exec("CREATE TABLE IF NOT EXISTS ag_mem (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, tipo TEXT, texto TEXT)");
const D = 86400e3, ahora = Date.now(), h = (d) => ahora - d * D;
let nm = 0;
const msg = (conv, yo, texto, ts, grupo = 0) => db.prepare("INSERT INTO w_msg (id,conv,grupo,yo,autor,texto,ts,hist,tipo) VALUES (?,?,?,?,?,?,?,0,'text')").run("m" + nm++, conv, grupo, yo, null, texto, ts);
const post = (id, d, formato, texto, vistas, guardados, compartidos, tipo = "REELS") => db.prepare("INSERT INTO ig_posts (id, ts, tipo, texto, formato, gancho, alcance, vistas, guardados, compartidos) VALUES (?,?,?,?,?,?,?,?,?,?)").run(id, h(d), tipo, texto, formato, texto, vistas, vistas, guardados, compartidos);
const com = (id, usuario, media, texto, d = 1) => db.prepare("INSERT INTO ig_comentarios (id, media, usuario, texto, ts) VALUES (?,?,?,?,?)").run(id, media, usuario, texto, h(d));

// Reels propios de 90 días: el viral "Que locura" (historia, 501.000) hace 59 días, más el resto; uno de hace 100 días no entra
post("viral", 59, "historia", "Que locura", 501000, 9000, 15000);
post("h2", 40, "historia", "Un flaco necesitaba 50", 12000, 240, 120);
post("h3", 20, "historia", "Me pidieron termos", 8000, 80, 40);
post("r1", 10, "reaccion", "No lo puedo creer", 3000, 15, 6);
post("r2", 5, "reaccion", "Mirá lo que llegó", 2000, 10, 2);
post("m1", 3, "ml_vendi", "Vendí esto por ML", 1500, 30, 3);
post("viejo", 100, "historia", "Muy viejo", 900000, 1, 1);
post("hist_ig", 2, "historia", "una historia de IG", 99999, 0, 0, "STORY");
msg("120363@g.us", 0, "buen dia grupo", ahora - 60e3, 1);   // el lector está leyendo

const hh = await M.hechos(env);
const hi = hh.redes.historial_90d;
chk("lee 90 días de reels (no solo 14): 6 reels, sin el de hace 100 días ni las historias", hi.reels === 6);
const fh = hi.por_formato.find((f) => f.formato === "historia");
chk("resumen por formato: mediana de vistas", fh.reels === 3 && fh.mediana_vistas === 12000);
chk("resumen por formato: % de guardados y % de compartidos (mediana por reel)", fh.guardados_pct === 1.8 && fh.compartidos_pct === 1);
chk("el mejor de cada formato", fh.mejor.texto === "Que locura" && fh.mejor.vistas === 501000);
chk("formatos ordenados por mediana de vistas", hi.por_formato[0].formato === "historia");
chk("virales propios: Que locura primero, con cuántas veces la mediana", hi.virales[0].texto === "Que locura" && hi.virales[0].veces > 50 && hi.virales[0].formato === "historia");
const txt = M.textoHechos(hh, ["redes"]);
chk("el texto de Redes trae el historial y los virales propios", /HISTORIAL PROPIO INSTAGRAM 90 DÍAS \(6 reels/.test(txt) && /VIRALES PROPIOS 90d .*"Que locura" \[Historia de cliente a cámara\] 501\.000 vistas/.test(txt));

// El agente de Redes recibe el historial y el criterio de comparar contra los virales propios
const prompts = [];
const ia = async (_e, p) => { prompts.push(p); if (/INTEGRADOR/.test(p)) return { lectura: "x", decisiones: [], hipotesis: [], cambio_rumbo: "", mensaje: "x" }; return { resumen: "x", hallazgos: [], hipotesis: [], ideas: [] }; };
await M.correrMesa(env, ia, { forzar: true, motivo: "panel" });
const pr = prompts.find((p) => /AGENTE DE REDES/.test(p)) || "";
chk("el prompt del agente de Redes tiene el historial de 90 días y la comparación contra los virales propios", /HISTORIAL PROPIO INSTAGRAM 90 DÍAS/.test(pr) && /virales propios de 90 días/.test(pr) && /Que locura/.test(pr));

// Palabras de los cierres: chats cortos y comentarios de Instagram (un usuario por video), sin "buen día" ni charlas largas
msg("5493410000001", 0, "PRECIO", h(1)); msg("5493410000001", 0, "precio porfa", h(1) + 60e3);   // mismo chat: 1
msg("5493410000002", 0, "Buen día! cómo va?", h(1));                                          // no es DÍA
msg("5493410000003", 0, "Día termo", h(2));
msg("5493410000004", 0, "hola quería saber cuál es el precio del envío a Córdoba y si hacen factura", h(1));   // charla larga: no cuenta
msg("5493410000005", 0, "Lista", h(1)); msg("5493410000006", 0, "WhatsApp", h(1)); msg("5493410000007", 0, "combo!", h(3));
msg("5493410000008", 0, "PRECIO", h(9));   // fuera de los 7 días
com("c1", "ana", "viral", "Precio"); com("c2", "ana", "viral", "PRECIO 🙏");   // mismo usuario y video: 1
com("c3", "beto", "viral", "precio"); com("c4", "caro", "h2", "DIA nfc"); com("c5", "dani", "h2", "WHATSAPP"); com("c6", "eli", "h2", "wsp");
com("c7", "fede", "h3", "COMBO"); com("c8", "gabi", "h3", "lista"); com("c9", "hugo", "h3", "precio", 10);   // fuera de los 7 días
const h2 = await M.hechos(env);
const kw = (k) => M.medir(h2, k);
chk("kw_precio_7d = 1 chat + 2 comentarios", kw("kw_precio_7d") === 3 && h2.familias.chats.precio === 1 && h2.familias.comentarios.precio === 2);
chk("kw_dia_7d no cuenta 'buen día'", kw("kw_dia_7d") === 2);
chk("kw_combo_7d, kw_lista_7d, kw_whatsapp_7d", kw("kw_combo_7d") === 2 && kw("kw_lista_7d") === 2 && kw("kw_whatsapp_7d") === 3);
chk("las métricas nuevas están en la lista de métricas para hipótesis", ["kw_precio_7d", "kw_combo_7d", "kw_dia_7d", "kw_lista_7d", "kw_whatsapp_7d"].every((m) => M.METRICAS[m]?.mejor === "sube"));
chk("las de siempre siguen", M.METRICAS.kw_mallas_7d && M.METRICAS.kw_combos_7d);
chk("los agentes ven las palabras con chats y comentarios", /PALABRAS PEDIDAS EN LOS CIERRES 7d .*PRECIO 3 \(1 chats, 2 comentarios\)/.test(M.textoHechos(h2, ["redes"])));

console.log(`\nsim-redes90: ${ok} ok, ${mal} fallas`); if (mal) throw new Error("simulations failed");
