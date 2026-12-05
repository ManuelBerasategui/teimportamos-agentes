// Campaña de seguimientos: mientras está activa, seguimientos.bat manda SOLO mensajes promocionando el cupo de la campaña
// (hoy: bolso celular) a clientes elegidos de los chats privados, personalizados según lo que hablamos con cada uno.
// Prueba dos estilos: A (con la lista de precios) y B (sin precios, ofrece pasarla). Cada envío queda en w_hito tipo 'campana'.
// Para apagarla: poner activa:false (o kv "campana_off" = "1").

export const CAMPANA = {
  id: "bolso-celular-0312",
  activa: true,
  hasta: "2026-12-12",          // después de este día se apaga sola
  meta: 100,                    // mensajes por día
  tanda: 100,
  producto: "bolso celular",
  re_producto: /bols(o|ito)s? (de |para )?celular|bols(o|ito)s? t[aá]ctil|porta ?celular|endaycon/i,   // si ya le hablamos de esto, no se repite
  descripcion: "bolso/riñonera para celular con ventana táctil (se usa el celu sin sacarlo), correa cruzada, varios bolsillos para tarjetas y billetes, cierre con traba dorada; colores Rosa, Negro, Rojo, Gris, Azul y Verde, combinables en el mismo pedido",
  precios: [[25, "$28.000"], [50, "$25.000"], [75, "$23.500"]],   // [unidades, pesos por unidad]
  aclaracion: "precios en pesos argentinos por unidad, todo incluido desde China (producto, envío e impuestos)",
  limitado: "oferta por cupo",
};

const listaPrecios = (c = CAMPANA) => c.precios.map(([u, p], i) => `${u}${i === c.precios.length - 1 ? " o más" : ""} u a ${p}`).join(", ");
// Afinidad: el bolso sirve para cualquiera que revenda (moda, accesorios, regalería, celulares, bazar). Solo se descartan rubros que no venden al público.
// Afinidad: el bolso es un accesorio de moda. Solo a quien vende ropa, calzado, carteras, accesorios, bijou o regalería (o se interesó en eso).
const RE_INTERES = /calzad|zapat|zapas|sandal|suec|crocs|ojota|ropa|indument|mallas?\b|remeras?|buzos?|moda|boutique|showroom|carter|bolsos?\b|mochil|ri[ñn]oner|billeter|accesorios de moda|bijou|regaler|marroquin|lencer|feria americana|tienda de ropa|local de ropa/i;
// Rubros que no tienen nada que ver (un servicio técnico de celulares no vende carteras)
const RE_NO_AFIN = /servicio t[eé]cnico|t[eé]cnico|cell\b|celulares|repuest|reparaci|autopart|ferreter|electr[oó]nic|inform[aá]tic|computaci|gamer|barber|peluquer|veterinar|inmobiliar|farmac|kiosco|librer|construcc|taller|insumos|maquinaria|industrial/i;
const RE_NO = /\bno (me )?(interesa|sirve|gracias|va|voy a (comprar|seguir))|lo dejo\b|lo dejamos\b|dej[aá] de escribir|no me escrib|no molest|borr[aá]me|dar de baja|ya tengo proveedor|no me convenc/i;
const RE_ACUSE = /^\s*(ok(a|as|ey|is)?|okay|dale|gracias|muchas gracias|mil gracias|genial|perfecto|buen[ií]simo|bueno|b[aá]rbaro|joya|listo|de una|👍|🙏|❤️|😊|🙌)[\s!.,a-záéíóúñ👍🙏]{0,40}$/i;
// La charla se cerró con un "después te aviso", "lo veo y te digo", "lo pienso", "gracias"...
const RE_CIERRE = /gracias|despu[eé]s te (aviso|digo|confirmo|escribo)|te (aviso|digo|confirmo|escribo) (despu[eé]s|luego|m[aá]s tarde|ma[ñn]ana|la semana)|lo (veo|pienso|charlo|consulto|hablo)|(veo|pienso|consulto|charlo) y te (digo|aviso|confirmo)|cualquier cosa (te|les) (aviso|escribo|digo)|lo tengo en cuenta|en estos d[ií]as te|m[aá]s adelante|por ahora (no|estoy)|ahora no puedo|cuando (pueda|tenga|cobre)|lo voy a pensar|\bok\b|\bdale\b|genial|perfecto|listo|joya|buen[ií]simo|👍|🙏/i;
// Le mandamos fotos/precios (por ejemplo de suecos) y no volvió
const RE_MANDAMOS_INFO = /usd|\$\s?\d|c\/u|precio|te paso|te mando|fotos?|cat[aá]logo|cupo/i;
export const RE_ACTIVO = /te (lo|los|las|la) (mando|mandamos|env[ií]o|enviamos|despacho|despachamos)|te (vamos|voy) a (mandar|enviar)|te van a llegar|cuando (te )?lleguen?|apenas lleguen?|ya (te )?(lo|los|las) (mand|envi)|reservad[oa]s? (a tu nombre|para vos)|te (lo|los) guardo|pag(o|u[eé]|aste|amos|ado)\b|transfer|comprobante|se[ñn]a(r|ste|mos)?\b|alias|cbu|cvu|factura|recib(imos|í) (el|tu) pago|tu pedido|su pedido|el pedido|despach|en camino|llega(ría)? (el|la|en)|cu[aá]ndo (me )?lleg|tracking|seguimiento del env|andreani|oca\b|correo argentino|retir(o|ar|ás) (el|en)/i;
// Números a los que NUNCA se les manda nada automático (pedido del dueño)
export const NO_TOCAR = new Set(["5491127313568"]);
const diaAR = (ts = Date.now()) => new Date(ts - 3 * 3600e3).toISOString().slice(0, 10);

async function kv(env, k, v) {
  if (v === undefined) return (await env.DB.prepare("SELECT v FROM kv WHERE k=?").bind(k).first().catch(() => null))?.v ?? null;
  await env.DB.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)").bind(k, v).run().catch(() => {});
}

export async function campanaActiva(env) {
  if (!CAMPANA.activa || diaAR() > CAMPANA.hasta) return null;
  if ((await kv(env, "campana_off")) === "1") return null;
  return CAMPANA;
}

// Mensaje de respaldo (si la IA no responde): personalizado con el nombre y lo que venía viendo
export function mensajeCampana(f, variante, c = CAMPANA) {
  const nom = String(f.nombre || "").split(/\s+/)[0].replace(/[^\p{L}]/gu, "").toLowerCase();
  const hola = nom && nom.length > 1 && nom.length < 15 ? `hola ${nom}, como va?` : "hola, como va?";
  const antes = f.producto && !c.re_producto.test(f.producto) ? ` te escribo porque cuando hablamos de ${String(f.producto).toLowerCase().slice(0, 40)} me quedaste en mente.` : "";
  if (variante === "A") return `${hola}${antes} tenemos en oferta el bolso para celular con ventana táctil, combinás colores en el mismo pedido: ${listaPrecios(c)} c/u, en pesos y todo incluido desde china. te interesa reservar?`;
  return `${hola}${antes} tenemos en oferta el bolso para celular con ventana táctil, en 6 colores combinables, precio en pesos y todo incluido desde china. querés que te pase fotos y precios?`;
}

// Elige los clientes: chats privados con charla real, sin "no me interesa", sin algo pendiente de contestar, sin mensaje nuestro en las últimas 20 h
export async function candidatosCampana(env, c = CAMPANA, { max = 180 } = {}) {
  const ahora = Date.now();
  const hitos = (await env.DB.prepare("SELECT conv, ts, COALESCE(dato,'') AS dato FROM w_hito WHERE tipo='campana'").all().catch(() => ({}))).results || [];
  const ya = new Set(hitos.filter((r) => String(r.dato).startsWith(c.id + "|")).map((r) => String(r.conv)));
  const suecHito = new Map(hitos.filter((r) => /^suecos/.test(String(r.dato))).map((r) => [String(r.conv), r.ts]));
  const filas = (await env.DB.prepare(`SELECT conv, nombre, producto, puntaje, etapa, ult_ts, ult_yo, ult_texto, ult_cliente_ts, ult_yo_ts, COALESCE(perfil,'') AS perfil FROM w_conv
    WHERE grupo=0 AND COALESCE(archivado,0)=0 AND COALESCE(prov,0)=0 AND COALESCE(ult_cliente_ts,0) > ? AND ult_ts > ?
    ORDER BY COALESCE(puntaje,0) DESC, ult_ts DESC LIMIT 900`).bind(0, ahora - 180 * 864e5).all().catch(async () =>
    env.DB.prepare(`SELECT conv, nombre, producto, puntaje, etapa, ult_ts, ult_yo, ult_texto, ult_cliente_ts, ult_yo_ts, '' AS perfil FROM w_conv
    WHERE grupo=0 AND COALESCE(archivado,0)=0 AND COALESCE(ult_cliente_ts,0) > 0 AND ult_ts > ? ORDER BY COALESCE(puntaje,0) DESC, ult_ts DESC LIMIT 900`).bind(ahora - 120 * 864e5).all())).results || [];
  // Pedidos de la planilla que no están entregados ni cancelados: esos clientes esperan su compra
  const conPedido = new Set(((await env.DB.prepare("SELECT conv, tel, estado FROM planilla WHERE COALESCE(ts,0) > ?").bind(ahora - 120 * 864e5).all().catch(() => ({}))).results || [])
    .filter((p) => !/entregad|cancel|anulad/i.test(String(p.estado || ""))).flatMap((p) => [String(p.conv || ""), String(p.tel || "").replace(/\D/g, "")]).filter(Boolean));
  const pre = filas.filter((f) => !NO_TOCAR.has(String(f.conv)) && !/berasategui|mam[aá]\b|pap[aá]\b|abu|t[ií]a\b|t[ií]o\b|hermano|hermana|primo|prima/i.test(String(f.nombre || "")) && !conPedido.has(String(f.conv)) && !/vendido|pagad|pedido|envio|transito/i.test(String(f.etapa || ""))) .filter((f) => /^549\d{8,12}$/.test(String(f.conv)) && !ya.has(String(f.conv))
    && !/no_cliente|proveedor|spam|vendido_hoy/i.test(String(f.etapa || ""))
    && ahora - Math.max(f.ult_yo_ts || 0, f.ult_yo ? f.ult_ts : 0) > 20 * 3600e3);
  const out = [];
  for (let i = 0; i < pre.length && out.length < max; i += 25) {
    const tanda = pre.slice(i, i + 25);
    const charlas = await Promise.all(tanda.map((f) => env.DB.prepare("SELECT yo, texto, ts FROM w_msg WHERE conv=? AND COALESCE(texto,'')<>'' ORDER BY ts DESC LIMIT 14").bind(f.conv).all().then((r) => (r.results || []).reverse()).catch(() => [])));
    tanda.forEach((f, k) => {
      const ms = charlas[k]; if (!ms.length) return;
      const cli = ms.filter((m) => !m.yo); if (!cli.length) return;
      if (cli.some((m) => RE_NO.test(String(m.texto || "")))) return;                    // dijo que no
      const ult = ms[ms.length - 1];
      if (ms.some((m) => m.yo && ahora - m.ts < 20 * 3600e3)) return;                    // ya le escribimos hoy
      if (cli.some((m) => ahora - m.ts < 3 * 864e5)) return;                               // charla activa en los últimos 3 días: no se interrumpe con promo
      if (ms.some((m) => ahora - m.ts < 60 * 864e5 && RE_ACTIVO.test(String(m.texto || "")))) return;   // pagó / pedido en curso / esperando envío
      if (ms.some((m) => m.yo && c.re_producto.test(String(m.texto || "")))) return;     // ya le ofrecimos este producto
      // Segmento 1: la charla se cerró con un "gracias", "después te aviso", "lo veo y te digo"...
      const ultCli = cli[cli.length - 1], txtCli = String(ultCli.texto || "");
      const trasCli = ms.filter((m) => m.yo && m.ts > ultCli.ts);
      const cerro = RE_CIERRE.test(txtCli) && txtCli.length < 220 && !/\?\s*$/.test(txtCli) && trasCli.length <= 2;
      // Segmento 2: le hablamos de suecos (campaña o a mano), mostró interés, le mandamos fotos/precios y no volvió para reservar
      const iSuec = ms.findIndex((m) => m.yo && /suec/i.test(String(m.texto || "")));
      const suecos = (suecHito.has(String(f.conv)) || iSuec >= 0) && ult.yo
        && cli.some((m) => m.ts > (suecHito.get(String(f.conv)) || ms[Math.max(iSuec, 0)].ts)) && RE_MANDAMOS_INFO.test(String(ult.texto || ""));
      // Segmento 3: le pasamos fotos/precios de algo y no volvió (hace más de 5 días)
      const sinResp = ult.yo && RE_MANDAMOS_INFO.test(String(ult.texto || "")) && ahora - ult.ts > 5 * 864e5;
      if (!ult.yo && !cerro) return;                                                       // nos debe respuesta / charla abierta
      if (!cerro && !suecos && !sinResp) return;
      const todo = ms.map((m) => m.texto).join(" ") + " " + (f.producto || "") + " " + (f.perfil || "");
      const afin = suecos || RE_INTERES.test(cli.map((m) => m.texto).join(" ") + " " + (f.producto || "") + " " + (f.perfil || "") + " " + (f.nombre || ""));   // lo que dijo EL CLIENTE, no lo que le ofrecimos
      const RE_ELECTRO = /iphone|celulares|auricular|funda|cargador|parlante|smartwatch|repuesto|consola|notebook/i;
      const revende = /revend|revent|emprend|tienda|negocio|mi local|vendo por|vender en|showroom|feria/i.test(cli.map((m) => m.texto).join(" ") + " " + (f.perfil || ""))
        && !RE_ELECTRO.test(cli.map((m) => m.texto).join(" ") + " " + (f.producto || ""));
      if (!afin && !revende) return; 
      if (!suecos && RE_ELECTRO.test(String(f.producto || "") + " " + cli.map((m) => m.texto).join(" ")) && !RE_INTERES.test(cli.map((m) => m.texto).join(" "))) return;   // venía por tecnología y nunca habló de moda                                                                               // nunca habló de moda/accesorios: mensaje desperdiciado
      if (RE_NO_AFIN.test((f.nombre || "") + " " + (f.perfil || ""))) return;                          // el nombre dice otro rubro (ej. servicio técnico)
      const puntos = (afin ? 8 : 0) + (f.puntaje || 0) + (suecos ? 8 : 0) + (cerro ? 4 : 0) + (afin ? 0 : -4) + (/carter|bols|ri[ñn]oner|accesori|bijou|regaler|moda|ropa/i.test(todo) ? 6 : 0) + (/^[AB]$/.test(f.perfil) ? 3 : 0) + Math.max(0, 4 - (ahora - f.ult_ts) / (10 * 864e5));
      const ultYo = [...ms].reverse().find((m) => m.yo);
      out.push({ ...f, puntos, segmento: suecos ? "suecos" : cerro ? "cerro" : "sin_respuesta", charla: ms.slice(-8), cli_ultimo: !ult.yo, ult_cli_txt: !ult.yo ? String(ult.texto || "").replace(/\s+/g, " ").trim().slice(0, 200) : "", ult_yo_txt: String(ultYo?.texto || "").replace(/\s+/g, " ").trim().slice(0, 200) });
    });
  }
  return out.sort((a, b) => b.puntos - a.puntos);
}

// Escribe los mensajes con la IA (10 por llamada); si no hay IA, usa el de respaldo. Alterna variante A (con precios) y B (sin precios).
export async function escribirCampana(env, iaJSON, lista, c = CAMPANA) {
  lista.forEach((f, i) => { f.variante = f.variante || (i % 2 === 0 ? "A" : "B"); });
  for (let i = 0; i < lista.length; i += 10) {
    const tanda = lista.slice(i, i + 10);
    let r = null;
    if (iaJSON) r = await iaJSON(env, `Atendés el WhatsApp de "Te Importamos" (Rosario): importamos para revendedores y comercios con cupos grupales.
Hoy ofrecemos por privado, EN OFERTA, el ${c.producto.toUpperCase()}: ${c.descripcion}. Precio por unidad según cantidad: ${listaPrecios(c)}. IMPORTANTE: ${c.aclaracion}; decilo siempre (en pesos, todo incluido desde china).
Son clientes con los que ya hablamos y la charla quedó cerrada ("gracias", "después te aviso", "lo veo y te digo") o que se interesaron en los suecos y no volvieron a reservar. Retomá con naturalidad, sin reclamar que no contestaron.
Tono: casual, como un mensaje a un conocido, corto, nada de vendedor ni de folleto. Ejemplo del estilo (NO lo copies, adaptalo):
- "hola como andas, te la tiro por si te sirve: tenemos en oferta el bolso para celular con ventana táctil, combinás colores. sale en pesos y todo incluido desde china. querés que te pase fotos y precios?"
Escribí UN mensaje de WhatsApp para cada cliente, personalizado según lo que hablamos antes (nombrá lo que venía viendo o su negocio si ayuda a conectar; si es segmento suecos, podés decir que como le interesaron los suecos le puede servir esto para sumar al local).
Variante A: incluí la lista de precios completa, corta, y aclarando pesos y todo incluido. Variante B: NO pongas precios; contá la oferta, que es en pesos y todo incluido desde china, y ofrecé mandarle fotos y precios.
Si el nombre no parece un nombre de pila real (iniciales, emojis, apodos raros, nombre de negocio, "-"), saludá sin nombre. Reglas: rioplatense, voseo, minúsculas como chat, sin ¿ ni ¡, sin emojis, máximo 3 oraciones, una sola pregunta al final, no inventes datos, plazos ni stock, no prometas descuentos extra, no digas que es un mensaje automático.
${tanda.map((f, k) => `CLIENTE ${k + 1} · variante ${f.variante} · segmento: ${f.segmento || "-"} · nombre: ${f.nombre || "-"} · venía viendo: ${f.producto || "-"}\n${f.charla.map((m) => (m.yo ? "Nosotros: " : "Cliente: ") + String(m.texto || "").replace(/\s+/g, " ").slice(0, 220)).join("\n")}`).join("\n\n")}
Respondé SOLO JSON: {"mensajes":[{"n":1,"mensaje":"..."}]}`, { prioridad: true }).catch(() => null);
    tanda.forEach((f, k) => {
      const m = (r?.mensajes || []).find((x) => +x.n === k + 1)?.mensaje;
      const limpio = String(m || "").replace(/[¿¡]/g, "").replace(/\s+/g, " ").trim();
      const okA = (f.variante !== "A" || /28\.?000/.test(limpio)) && /peso/i.test(limpio) && /inclu/i.test(limpio);
      f.mensaje = limpio.length > 30 && limpio.length < 600 && okA ? limpio : mensajeCampana(f, f.variante, c);
      f.ia = limpio.length > 30 && okA;
    });
  }
  return lista;
}

// Lista para la PC (misma forma que /seguimientos). Guarda la tanda del día en kv para no recalcular en cada pedido.
export async function listaCampana(env, iaJSON, { excluir = new Set(), lim = 20 } = {}) {
  const c = await campanaActiva(env); if (!c) return null;
  const hoy = diaAR(), clave = "camp_lista8:" + c.id;
  let est = null; try { est = JSON.parse((await kv(env, clave)) || "null"); } catch {}
  if (!est || est.dia !== hoy) {
    const cands = (await candidatosCampana(env, c)).slice(0, Math.round(c.meta * 1.4));
    est = { dia: hoy, items: cands.map(({ charla, ...f }) => ({ ...f, charla })), enviados: [] };
  }
  // Si se agotó la lista (muchos salteados porque no abrió el chat) y falta para la meta, se suman más candidatos
  const pend = () => est.items.filter((f) => !excluir.has(String(f.conv)) && !est.enviados.includes(String(f.conv)));
  if (pend().length < lim && est.enviados.length < c.meta && (est.recargas || 0) < 6) {
    const hay = new Set(est.items.map((f) => String(f.conv)));
    const mas = (await candidatosCampana(env, c, { max: 400 })).filter((f) => !hay.has(String(f.conv))).slice(0, 40);
    est.items.push(...mas); est.recargas = (est.recargas || 0) + 1;
  }
  const faltan = est.items.filter((f) => !f.mensaje && !excluir.has(String(f.conv)) && !est.enviados.includes(String(f.conv))).slice(0, lim);
  if (faltan.length) await escribirCampana(env, iaJSON, faltan, c);
  await kv(env, clave, JSON.stringify(est));
  const enviadosHoy = est.enviados.length;
  const lista = est.items.filter((f) => f.mensaje && !excluir.has(String(f.conv)) && !est.enviados.includes(String(f.conv))).slice(0, lim)
    .map((f) => ({ conv: f.conv, nombre: f.nombre, producto: c.producto, toque: 1, situacion: "campana", revisado: true, dueno: false, borrador: f.mensaje, campana: c.id, variante: f.variante,
      cli_ultimo: !!f.cli_ultimo, ult_cli_txt: f.ult_cli_txt || "", ult_yo_txt: f.ult_yo_txt || "" }));
  const objetivo = c.tanda ? Math.min(c.meta, (Math.floor(enviadosHoy / c.tanda) + 1) * c.tanda) : c.meta;
  return { lista, campana: c.id, meta: objetivo, enviados_hoy: enviadosHoy, restantes: Math.max(0, objetivo - enviadosHoy) };
}

// Al confirmarse un envío: queda registrado (para medir qué variante respondió más) y sale de la lista
export async function marcarCampana(env, conv) {
  const c = await campanaActiva(env); if (!c) return false;
  const clave = "camp_lista8:" + c.id;
  let est = null; try { est = JSON.parse((await kv(env, clave)) || "null"); } catch {}
  const it = est?.items?.find((f) => String(f.conv) === String(conv)); if (!it) return false;
  if (!est.enviados.includes(String(conv))) est.enviados.push(String(conv));
  await kv(env, clave, JSON.stringify(est));
  await env.DB.prepare("INSERT OR IGNORE INTO w_hito (id, conv, tipo, ts, dato) VALUES (?,?,'campana',?,?)").bind(`camp:${c.id}:${conv}`, String(conv), Date.now(), `${c.id}|${it.variante}|${it.ia ? "ia" : "respaldo"}`).run().catch(() => {});
  return true;
}

// Resultado: cuántos respondieron por variante (clientes que escribieron después del mensaje de campaña)
export async function resultadoCampana(env, c = CAMPANA) {
  const hs = (await env.DB.prepare("SELECT conv, ts, dato FROM w_hito WHERE tipo='campana' AND dato LIKE ?").bind(c.id + "%").all().catch(() => ({}))).results || [];
  const r = { A: { enviados: 0, respondieron: 0 }, B: { enviados: 0, respondieron: 0 } };
  for (const h of hs) {
    const v = String(h.dato).split("|")[1] === "A" ? "A" : "B"; r[v].enviados++;
    const resp = await env.DB.prepare("SELECT 1 AS x FROM w_msg WHERE conv=? AND yo=0 AND ts>? LIMIT 1").bind(h.conv, h.ts).first().catch(() => null);
    if (resp) r[v].respondieron++;
  }
  return r;
}
