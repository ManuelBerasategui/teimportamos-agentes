// Panel (/panel/p): Agentes (la mesa, es la pantalla principal) · Hoy · Chats · Números · Prospección · Links. Datos en tablero.js y mesa.js.
export const PANEL_P = String.raw`<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Te Importamos</title>
<style>
:root{--bg:#f4f1ec;--card:#fff;--tx:#1b1916;--mu:#76705f;--li:#e6e0d6;--ac:#e8590c;--ac2:#ff922b;--ok:#2b8a3e;--bad:#c92a2a;--warn:#e67700;--chip:#f3eee6;--sh:0 1px 2px #0000000d,0 6px 18px #0000000a;
 --c-recordatorio:#fab005;--c-venta:#7048e8;--c-pago:#2b8a3e;--c-cotizado:#e8590c;--c-cotizar:#f59f00;--c-llamar:#1c7ed6;--c-consulta:#0ca678;--c-seguimiento:#868e96}
:root[data-t="d"],:root:not([data-t="l"]){color-scheme:light dark}
@media (prefers-color-scheme:dark){:root:not([data-t="l"]){--bg:#121110;--card:#1c1a17;--tx:#f1ede6;--mu:#a49d90;--li:#2f2b26;--chip:#26231f;--sh:0 1px 2px #0006}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:15px/1.5 "Inter",system-ui,-apple-system,Segoe UI,Roboto,sans-serif;-webkit-font-smoothing:antialiased}
header{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid var(--li)}
.hw{max-width:1000px;margin:0 auto;padding:10px 16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.logo{font-weight:900;letter-spacing:.3px;font-size:17px;display:flex;align-items:center;gap:8px}.logo i{width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,var(--ac),var(--ac2));display:inline-block;box-shadow:0 3px 10px #e8590c55}.logo span{color:var(--ac)}
nav{display:flex;gap:2px;flex-wrap:wrap;background:var(--chip);padding:3px;border-radius:11px}nav button{border:0;background:none;color:var(--mu);padding:6px 12px;border-radius:9px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
nav button.on{background:var(--card);color:var(--tx);box-shadow:var(--sh)}
.viejo{margin-left:auto;color:var(--mu);font-size:12px}.web{margin-left:auto;white-space:nowrap;letter-spacing:.3px}.web+.viejo{margin-left:0}
main{max-width:1000px;margin:0 auto;padding:16px 16px 70px}
.est{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}.pill{background:var(--card);border:1px solid var(--li);border-radius:20px;padding:4px 11px;font-size:12.5px}
.pill.ok::before,.pill.bad::before,.pill.warn::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:6px;vertical-align:1px}
.pill.ok::before{background:var(--ok)}.pill.bad::before{background:var(--bad)}.pill.warn::before{background:var(--warn)}
h2{font-size:13px;text-transform:uppercase;letter-spacing:.6px;color:var(--mu);margin:26px 0 10px;display:flex;gap:8px;align-items:center}h2 .n{background:var(--k,var(--ac));color:#fff;border-radius:20px;padding:1px 8px;font-size:11.5px;letter-spacing:0}
h2::before{content:"";width:10px;height:10px;border-radius:3px;background:var(--k,var(--ac))}
.card{background:var(--card);border:1px solid var(--li);border-radius:14px;padding:12px 14px;margin-bottom:9px;box-shadow:var(--sh)}
[data-cat]{border-left:4px solid var(--k,var(--li))}
.nota{margin-top:7px;background:color-mix(in srgb,#fab005 16%,var(--card));border-radius:8px;padding:6px 9px;font-size:13.5px}
.borr[data-copiar]{cursor:pointer}.borr[data-copiar]:hover{border-color:var(--ac)}
details.grupo>summary{list-style:none;cursor:pointer}details.grupo>summary::-webkit-details-marker{display:none}details.grupo>summary h2::after{content:"▸";margin-left:auto;color:var(--mu);transition:transform .15s}details.grupo[open]>summary h2::after{transform:rotate(90deg)}details.grupo>summary h2{margin:16px 0 10px;padding:10px 12px;background:var(--card);border:1px solid var(--li);border-radius:12px}
.obj{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:8px}.obj .kp{display:flex;justify-content:space-between}.obj b{font-size:20px}
.barra{height:8px;border-radius:6px;background:var(--chip);overflow:hidden;margin-top:4px}.barra i{display:block;height:100%;background:linear-gradient(90deg,var(--ac),var(--ac2));border-radius:6px}.barra i.ok{background:var(--ok)}
.tel{font-weight:800;font-size:15.5px;cursor:pointer;border-radius:6px;padding:0 4px;margin:0 -4px;transition:background .15s,color .15s}.tel:hover{background:var(--chip);color:var(--ac)}.tel.ok{color:var(--ok)}
.top{display:flex;gap:8px;flex-wrap:wrap;align-items:baseline}.top b{font-size:15.5px}.mu{color:var(--mu);font-size:13px}.tag{background:var(--chip);border-radius:6px;padding:1px 7px;font-size:12px;font-weight:600}
.que{margin-top:5px;font-weight:500}.ult{color:var(--mu);font-size:13px;margin-top:3px;font-style:italic}
.borr{margin-top:8px;background:var(--chip);border-radius:10px;padding:8px 10px;font-size:13px;white-space:pre-wrap;border:1px dashed var(--li)}
.acc{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.b{border:1px solid var(--li);background:var(--card);color:var(--tx);border-radius:9px;padding:6px 12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;text-decoration:none;transition:transform .08s}.b:active{transform:scale(.97)}
.b.p{background:linear-gradient(135deg,var(--ac),var(--ac2));border-color:transparent;color:#fff}.b.v{color:var(--ok)}.b.x{color:var(--bad)}
.vacio{color:var(--mu);padding:24px 0;text-align:center}
.eq{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:9px}.eq .card{margin:0}.eq .card b{font-size:28px;display:block;line-height:1.2;font-weight:800}
.kp{font-size:11.5px;text-transform:uppercase;letter-spacing:.5px;color:var(--mu);font-weight:700}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--li);border-radius:14px;overflow:hidden;font-size:14px;box-shadow:var(--sh)}
th,td{padding:8px 10px;border-bottom:1px solid var(--li);text-align:right;white-space:nowrap}th:first-child,td:first-child{text-align:left}th{color:var(--mu);font-weight:700;font-size:11.5px;text-transform:uppercase;letter-spacing:.4px;background:var(--chip)}
tr:last-child td{border-bottom:0}
.tw{overflow-x:auto;margin-bottom:6px}
input,select,textarea{font:inherit;border:1px solid var(--li);background:var(--card);color:var(--tx);border-radius:10px;padding:9px 11px;width:100%}
input:focus,select:focus,textarea:focus{outline:2px solid color-mix(in srgb,var(--ac) 40%,transparent);border-color:var(--ac)}
.fila{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:8px}
.modal{position:fixed;inset:0;background:#0008;display:none;align-items:center;justify-content:center;padding:16px;z-index:20}.modal.on{display:flex}
.modal .card{width:100%;max-width:440px}.modal .card.ancho{max-width:860px;max-height:88vh;overflow:auto}.hchat{margin-top:14px;padding-top:8px;border-top:1px solid #ffffff1a}.hmsg{font-size:14px;margin:4px 0;white-space:pre-wrap}.hmsg span{color:var(--mu);font-size:12px;margin-right:6px}.modal label{font-size:13px;color:var(--mu);display:block;margin:9px 0 3px}
.seg{display:inline-flex;background:var(--chip);border-radius:10px;padding:3px}.seg button{border:0;background:none;padding:5px 13px;border-radius:8px;font:inherit;font-weight:600;color:var(--mu);cursor:pointer}.seg button.on{background:var(--card);color:var(--tx);box-shadow:var(--sh)}
.hilo{display:flex;flex-direction:column;gap:8px;margin-bottom:10px}.msg{max-width:85%;padding:10px 13px;border-radius:14px;white-space:pre-wrap}.msg.u{align-self:flex-end;background:linear-gradient(135deg,var(--ac),var(--ac2));color:#fff}.msg.a{align-self:flex-start;background:var(--card);border:1px solid var(--li)}
#consejo{background:linear-gradient(135deg,color-mix(in srgb,var(--ac) 9%,var(--card)),var(--card));border-color:color-mix(in srgb,var(--ac) 30%,var(--li))}#consejo>b{font-size:15px}
.cons{white-space:pre-wrap;color:var(--tx);margin-top:6px}
.link{font-size:12px;word-break:break-all;color:var(--mu)}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.chip{border:1px solid var(--li);background:var(--card);color:var(--tx);border-radius:20px;padding:5px 12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}.chip.on{background:var(--tx);color:var(--bg);border-color:var(--tx)}.chip.sug{font-weight:500;color:var(--mu);border-style:dashed}
.msg .quien{display:block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;color:var(--ac);margin-bottom:2px}.msg .ent{display:block;font-size:12.5px;color:var(--mu);border-left:3px solid var(--li);padding-left:8px;margin-bottom:6px}
#mesaHilo{max-height:60vh;overflow-y:auto;padding:2px}
.turno{display:flex;gap:10px;margin-top:9px}.turno .av{flex:0 0 86px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.4px;color:var(--k,var(--mu));padding-top:3px}.turno .tx{flex:1;background:var(--chip);border-radius:10px;padding:7px 10px;font-size:14px;border-left:3px solid var(--k,var(--li))}
.tri{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:9px;margin-top:10px}.tri div{background:var(--chip);border-radius:10px;padding:8px 10px;font-size:13.5px}.tri ul{margin:4px 0 0;padding-left:18px}
.vir{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:9px}.vir .card{margin:0}.vir a{color:var(--ac);font-weight:700;text-decoration:none}
.toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:var(--tx);color:var(--bg);padding:9px 15px;border-radius:10px;display:none;z-index:30;font-weight:600}
@media (max-width:560px){.viejo{display:none}nav button{padding:6px 9px;font-size:13px}}
.lector-caido{background:#c92a2a;color:#fff;padding:14px 18px;font-size:15px;line-height:1.45;display:flex;gap:14px;align-items:center;flex-wrap:wrap;position:sticky;top:0;z-index:25;box-shadow:0 2px 10px rgba(0,0,0,.25)}
.lector-caido[hidden]{display:none}
#v-med h2,#v-ideas h2{margin:34px 0 6px}#v-med h3{margin:22px 0 10px;font-size:17px;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}
#v-med>p,#v-ideas>p{margin:0 0 12px;max-width:70ch}
#v-med .eq{gap:12px;margin-bottom:12px}#v-med .eq .card{padding:14px 16px;display:flex;flex-direction:column;gap:6px}#v-med .eq .card b{font-size:24px;white-space:nowrap;font-variant-numeric:tabular-nums}
#v-med .eq .card .tel{font-size:14px}#v-med .cita{border-left:3px solid var(--li);padding-left:8px;font-style:italic;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#v-med .tw{margin-bottom:14px}#v-med td{font-variant-numeric:tabular-nums;vertical-align:top}#v-med th.txt,#v-med td.txt{text-align:left;white-space:normal;min-width:180px}#v-med td .tel{font-size:14px;white-space:nowrap}#v-med td a{color:var(--ac);font-weight:600;text-decoration:none;white-space:nowrap}
#v-med>.card,#v-med #medGru>.card,#v-ideas .card{margin-bottom:10px;line-height:1.55}#v-ideas .vir{gap:12px}#v-ideas .vir .card{margin:0}#v-ideas .top{margin-bottom:4px}.lector-caido b{font-size:16px}.lector-caido .lt{flex:1;min-width:220px}.lector-caido a{background:#fff;color:#c92a2a;font-weight:800;padding:9px 14px;border-radius:9px;text-decoration:none;white-space:nowrap}
#v-vid .eq{margin-bottom:12px}#v-vid .eq .card{cursor:pointer}#v-vid .eq .card.on{outline:2px solid var(--ac)}#v-vid .vv{border-left:4px solid var(--k,var(--li))}#v-vid .vv[data-e="pendiente"]{--k:var(--warn)}#v-vid .vv[data-e="hecho"]{--k:#1c7ed6}#v-vid .vv[data-e="publicado"]{--k:var(--ok)}
#v-vid .vv .top b{font-size:16px}#v-vid .est-t{color:#fff;background:var(--k)}#v-vid .arch{font:12.5px ui-monospace,Consolas,monospace;color:var(--mu);word-break:break-all;cursor:pointer;margin-top:6px}#v-vid .arch:hover{color:var(--ac)}#v-vid .dat{margin-top:6px;font-size:13.5px;display:flex;gap:14px;flex-wrap:wrap}#v-vid .acc select{width:auto;padding:5px 9px;font-size:13px}
#v-ideas [hidden]{display:none}#v-ideas details.guarda{margin-top:14px}#v-ideas details.guarda>summary{cursor:pointer;font-weight:700;padding:13px 16px;background:var(--card);border:1px solid var(--li);border-radius:12px}#v-ideas details.guarda[open]>summary{margin-bottom:12px}
#tabRes{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin:14px 0}#tabRes .card{margin:0}#tabRes ul{margin:8px 0 0;padding:0;list-style:none}#tabRes li{padding:7px 0;border-top:1px solid var(--li);font-size:14px}#tabRes li:first-child{border-top:0}#tabRes .gr{font-size:24px;font-weight:800;line-height:1.2}
#v-ideas .card.ide{padding:16px;margin-bottom:12px}.ide .cab{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap}.ide .cab>div{flex:1;min-width:220px}.ide .cab b{font-size:17px}.ide .ver{border-radius:20px;padding:4px 12px;font-size:13px;font-weight:700;color:#fff;background:var(--k);white-space:nowrap}
.cels{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}.cel{border-radius:11px;border:1.5px solid color-mix(in srgb,var(--k) 45%,var(--card));background:color-mix(in srgb,var(--k) 13%,var(--card));padding:10px 11px;min-height:92px;font:inherit;color:var(--tx);text-align:left;display:flex;flex-direction:column;gap:3px;min-width:0}
.cel .p{font-size:12px;font-weight:700;color:var(--mu)}.cel .m{font-weight:800;font-size:14.5px}.cel .v{font-size:12.5px;line-height:1.4;color:var(--tx);text-decoration:none;overflow-wrap:anywhere}.cel a.v:hover{text-decoration:underline}.cel .v+.v{margin-top:3px}
button.cel{border-style:dashed;border-color:var(--mu);background:none;cursor:pointer}button.cel:hover,button.cel:focus-visible{border-color:var(--ac);color:var(--ac)}
[data-m="pego"]{--k:#2b8a3e}[data-m="normal"]{--k:#e0a100}[data-m="flojo"]{--k:#c92a2a}[data-m="midiendo"],[data-m="programado"]{--k:#1c7ed6}[data-m="hecho"]{--k:#7048e8}[data-m="sindato"],[data-m="pendiente"],[data-m="falta"]{--k:#868e96}
.leye{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:12.5px;color:var(--mu);margin:4px 0 12px}.leye i{display:inline-block;width:11px;height:11px;border-radius:3px;background:var(--k);margin-right:5px;vertical-align:-1px}
.ide .av{display:flex;justify-content:space-between;font-size:13px;color:var(--mu)}.ide .pie{display:flex;gap:8px 14px;flex-wrap:wrap;align-items:center;font-size:14px;margin-top:10px}.ide .pie select{width:auto;padding:5px 9px;font-size:13px;margin-left:auto}
@media (max-width:640px){.cels{grid-template-columns:1fr 1fr}.ide .pie select{margin-left:0}}
#cont th.txt{text-align:left}#cont td{vertical-align:top}#vidForm label{font-size:13px;color:var(--mu);display:block;margin:0 0 3px}#vidForm .chk{display:flex;gap:14px;align-items:center;padding-top:22px}#vidForm .chk label{display:inline-flex;gap:5px;align-items:center;margin:0;color:var(--tx)}#vidForm .chk input{width:auto}
#v-ped h2{margin:30px 0 6px}#v-ped>div>p{margin:0 0 10px;max-width:70ch}#v-ped .card{line-height:1.55;margin-bottom:10px}#v-ped [hidden]{display:none}#pedLista details.pp,#pedCtas .card{padding:14px 16px}#pedLista details.pp{background:var(--card,transparent);border:1px solid var(--li);border-radius:14px;margin-bottom:10px;line-height:1.55}#pedLista details.pp>summary{cursor:pointer}#pedLista .nn{font-size:17px}#v-ped h4{margin:18px 0 6px;font-size:15px}#v-ped .pv{border-top:1px solid var(--li);padding:10px 0}#v-ped .pv.el{border-left:3px solid var(--ac);padding-left:10px}#v-ped .pv a,#pedCtas a{color:var(--ac);font-weight:600}#v-ped td{font-variant-numeric:tabular-nums}@media (max-width:560px){#v-ped th,#v-ped td{white-space:normal;padding:8px 7px}}#v-ped .ck{display:flex;gap:8px;align-items:center;font-weight:400}#v-ped .ck input{width:auto}
#v-anu h2{margin:30px 0 6px}#v-anu>div>p{margin:0 0 10px;max-width:70ch}#v-anu .card{line-height:1.55;margin-bottom:10px}#v-anu [hidden]{display:none}#v-anu .eq{gap:12px;margin:10px 0}#v-anu .eq .card b{font-size:24px}#v-anu a{color:var(--ac);font-weight:600}#v-anu .chips a{text-decoration:none;color:var(--tx)}#v-anu .fila{align-items:end}
#v-msj h2{margin:30px 0 6px}#v-msj>div>p{margin:0 0 10px;max-width:70ch}#v-msj .card{line-height:1.55}#msjTop .card,#msjHist .card{margin-bottom:10px}#v-msj .eq{gap:12px;margin:12px 0}#v-msj .eq .card b{font-size:24px}#v-msj [hidden]{display:none}#v-msj td{vertical-align:top;font-variant-numeric:tabular-nums}#v-msj .tw td:first-child{white-space:normal;min-width:130px}#msjTop .tx{white-space:pre-wrap;overflow-wrap:anywhere;max-height:7.8em;overflow:hidden;margin:6px 0}#msjTop .tx.ab{max-height:none}#msjTop .nn{font-size:18px}#msjPru .tri{margin:10px 0}#msjGru label{display:flex;gap:10px;align-items:center;margin:0;padding:6px 0;font-weight:400}#msjGru input{width:auto;flex:none}
@media (max-width:560px){#v-msj th,#v-msj td{padding:8px 6px;white-space:normal}#v-msj .tw td:first-child{min-width:104px}}
#v-sem [hidden]{display:none}@media (max-width:560px){#v-sem th:nth-child(3),#v-sem td:nth-child(3){display:none}#v-sem .tw td:last-child{width:100px}#v-sem th,#v-sem td{padding:8px 7px;white-space:normal}#v-sem .tw td:first-child{min-width:96px}#v-sem .tw td input{width:78px}}
#v-sem h3{margin:18px 0 8px;font-size:16px}#v-sem td{vertical-align:top;font-variant-numeric:tabular-nums}#v-sem td:first-child{white-space:normal;min-width:150px}#v-sem td:last-child{white-space:normal;width:210px}#v-sem td input{width:110px;text-align:right;padding:6px 9px}#v-sem>div>p{margin:0 0 10px;max-width:70ch}
.semc{font-size:12.5px;font-weight:600;color:var(--mu)}.semc.si{color:var(--ok)}.semc.no{color:var(--bad)}.semp{border:0;background:none;color:var(--ac);font:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:4px 0;text-decoration:underline}
.semq{display:flex;gap:10px;align-items:flex-start;padding:7px 0;cursor:pointer}.semq input{width:auto;margin-top:5px}#semAna label{font-size:13.5px;font-weight:600;display:block;margin:12px 0 4px}#semVid ul{padding-left:0;list-style:none}#semVid li{margin-top:8px}#semVid a{color:var(--ac)}
</style></head><body>
<header><div class="hw"><div class="logo"><i></i>TE <span>IMPORTAMOS</span></div>
<nav id="tabs"><button data-v="mesa" class="on">Agentes</button><button data-v="sem">Semana</button><button data-v="msj">Mensajes</button><button data-v="ped">Pedidos</button><button data-v="anu">Anuncios</button><button data-v="med">Medidores</button><button data-v="ideas">Ideas virales</button><button data-v="vidm">Videos Moda</button><button data-v="vidp">Videos Principal</button><button data-v="hoy">Hoy</button><button data-v="chats">Chats y ventas</button><button data-v="cot">Cotizar</button><button data-v="ml">Mercado Libre</button><button data-v="num">Números</button><button data-v="prosp">Prospección</button><button data-v="links">Links</button></nav>
<a class="b p web" href="/panel/web" title="Visitas, búsquedas, categorías y clics a WhatsApp de la página (PostHog)">📈 ESTADÍSTICAS WEB</a><a class="viejo" href="/panel/viejo">panel viejo</a></div></header>
<div id="lectorCaido" class="lector-caido" hidden></div>
<main>
<section id="v-hoy" hidden><div class="est" id="estado"></div><div class="card" id="objetivos"><div class="top"><b>Objetivos de hoy</b><button class="b" id="objEdit" style="margin-left:auto">Editar</button></div><div id="objBody" class="mu">Cargando…</div></div><div class="card" id="consejo"><b>Lo que dicen los datos</b><div class="mu" id="consTxt">Cargando…</div><div class="acc"><button class="b" id="consBtn">Actualizar análisis</button></div></div><div class="eq" id="equipoHoy"></div><div id="lista"><div class="vacio">Cargando…</div></div></section>
<section id="v-chats" hidden>
 <div class="fila"><input id="q" placeholder="Buscar chat por nombre, número o producto"><button class="b p" id="ventaSuelta">Registrar venta sin chat</button></div>
 <div id="res"></div><h2>Ventas registradas</h2><div id="ventas"></div>
</section>
<section id="v-cot" hidden>
 <div class="est" id="cotEst"></div>
 <div class="card"><div class="top"><b>Cuánto queda puesto en Argentina</b><span class="mu">La misma cuenta de la calculadora de la web, con los valores que tenés cargados en el admin.</span></div>
  <div id="cotFilas"></div>
  <div class="acc"><button class="b" id="cotMas">+ Otro producto</button><div class="seg" id="cotVia"><button data-via="" class="on">Automático</button><button data-via="aereo">Avión</button><button data-via="maritimo">Barco</button></div></div>
  <div id="cotRes" class="mu" style="margin-top:10px">Cargá cantidad, precio FOB por unidad y peso por unidad.</div>
 </div>
 <div class="card"><div class="top"><b>Leer links de Alibaba</b></div><p class="mu">Los links que mandan los clientes por WhatsApp entran solos. Acá podés pegar otros. Los lee tu PC (cotizar_links.bat): Alibaba no deja leerlos desde internet sin pasar su verificación.</p>
  <div class="fila"><textarea id="cotLinks" rows="2" placeholder="Pegá uno o varios links de Alibaba"></textarea><input id="cotCant" type="number" placeholder="Cantidad (opcional)"></div><button class="b p" id="cotLeer">Poner en la cola</button>
 </div>
 <h2>Cotizaciones automáticas <span class="n" id="cotN">0</span></h2><div id="cotLista"></div>
 <h2>Links esperando lectura <span class="n" id="cotColaN">0</span></h2><div id="cotCola"></div>
</section>
<section id="v-ml" hidden>
 <h2>Conexión con Mercado Libre</h2>
 <div class="card" id="mlApi"><div class="mu">Cargando…</div></div>
 <h2>Tendencias para publicar</h2>
 <p class="mu">Google Trends Argentina (búsquedas en aumento y curva de 90 días) cruzado con Mercado Libre. Todos los días a las 9:10 llega por WhatsApp el del día; los lunes, el de la semana; el día 1, el del mes.</p>
 <div class="acc" style="margin:8px 0 12px"><button class="b p" data-tend="dia">Día</button><button class="b" data-tend="semana">Semana</button><button class="b" data-tend="mes">Mes</button><span class="mu" id="tendEstado"></span></div>
 <div id="tendLista"><div class="vacio">Cargando tendencias…</div></div>
 <h2>Candidatos para importar <span class="n" id="candN">0</span></h2>
 <p class="mu">Filtro objetivo: semanas seguidas en Mercado Libre, ventas de los de arriba, tiendas oficiales, competencia (Full, calificación) y precio. Los que pasan se buscan solos en 1688 (hasta 3 por día) y se calcula el costo puesto con la calculadora de la web y el margen neto después de comisión, envío y publicidad.</p>
 <div class="acc" style="margin:8px 0 12px"><button class="b p" id="candCorrer">Buscar en 1688 ahora</button><span class="mu" id="candEstado"></span></div>
 <div id="candLista"><div class="vacio">Cargando candidatos…</div></div>
 <h2>Tendencias de Mercado Libre</h2>
 <p class="mu">Mercado Libre actualiza sus tendencias de búsqueda semanalmente; el lector toma una nueva lectura diaria. Priorizamos el puesto visible y la repetición en días distintos, y mostramos una publicación con precio para revisar competencia. Esto mide interés de búsqueda, no ventas ni rentabilidad garantizadas.</p>
 <div class="acc" style="margin:8px 0 12px"><button class="b p" id="mlActualizar">Actualizar lectura</button><span class="mu" id="mlEstado"></span></div>
 <div id="mlLista"><div class="vacio">Cargando tendencias…</div></div>
</section>
<section id="v-num" hidden>
 <div class="seg" id="per"><button data-p="dia">Día</button><button data-p="semana" class="on">Semana</button><button data-p="mes">Mes</button></div>
 <h2>Resultados</h2><div class="tw" id="tRes"></div>
 <h2>Plata por línea de negocio</h2><div class="tw" id="tLin"></div>
 <h2>De dónde vinieron los chats nuevos</h2><div class="tw" id="tOri"></div>
 <h2>Chats contestados por persona</h2><div class="tw" id="tEq"></div>
 <h2>Por día (últimos 31)</h2><div class="tw" id="tDias"></div>
 <h2>Dispositivos</h2><p class="mu">Cada vez que alguien vincula de nuevo el WhatsApp aparece un dispositivo nuevo. Asignalo una vez y se recalcula todo el historial.</p><div id="disp"></div>
</section>
<section id="v-prosp" hidden>
 <p class="mu">Lo que manda y lee el prospector (PROSPECCION.bat) desde cada compu. Se actualiza cada vez que el programa manda o revisa respuestas.</p>
 <div class="eq" id="pRes"></div>
 <div class="fila" style="margin-top:12px"><div class="seg" id="pFil"><button data-f="hoy" class="on">Para hoy</button><button data-f="resp">Respondieron</button><button data-f="caliente">Calientes</button><button data-f="todos">Todos</button></div><input id="pQ" placeholder="Buscar negocio, rubro o número"></div>
 <div id="pLista"></div>
</section>
<section id="v-links" hidden>
 <p class="mu">Creá un link para cada historia, anuncio, bio o campaña. Cuando alguien escribe desde ese link, el chat queda marcado con su origen y lo ves en Números.</p>
 <div class="card"><div class="fila"><input id="lNom" placeholder="Nombre (ej. historia cupo noviembre)"><select id="lCan"></select></div>
 <input id="lTxt" placeholder="Mensaje que le aparece escrito al cliente (opcional)"><div class="acc"><button class="b p" id="lCrear">Crear link</button></div><div id="lNuevo"></div></div>
 <div id="lLista"></div>
</section>
<section id="v-sem" hidden>
 <div class="card"><div class="top"><b>Informe del domingo</b><select id="semSel" style="width:auto;margin-left:auto"></select><button class="b" id="semArmar">Armar informe</button></div><div class="mu" id="semEst">Cargando…</div><div class="mu" id="semAviso" style="margin-top:6px"></div></div>
 <div id="semCuerpo" hidden>
  <div id="semAvisos"></div>
  <h2>Cómo fue la semana y metas</h2><p class="mu">La meta propuesta es una cuenta: un paso más si se llegó, la misma si no. La que vale es la que escribís vos.</p><div id="semNum"></div>
  <h2>Videos contra lo normal</h2><p class="mu">"x2" es el doble de la mediana de 60 días de esa red. Los que tienen menos de 2 días todavía están sumando.</p><div class="tri" id="semVid"></div>
  <h2>Lo más pedido por WhatsApp</h2><p class="mu">Personas distintas que pidieron algo parecido. Marcá los que conviene sacar como cupo de importación.</p><div class="card" id="semPed"></div>
  <h2>Tu análisis</h2>
  <div class="card" id="semAna">
   <div class="nota" id="semAcord" hidden></div>
   <label>Qué funcionó y por qué</label><textarea id="semSi" rows="3" placeholder="Qué dato lo muestra y qué creés que lo explica"></textarea>
   <label>Qué no funcionó y por qué</label><textarea id="semNo" rows="3" placeholder="Qué dato lo muestra y qué creés que lo explica"></textarea>
   <label>Qué se hace esta semana</label><div id="semAcc"></div><button class="b" id="semMas">+ Otra acción</button>
   <div class="acc" id="semBot"><button class="b p" id="semAprobar">Aprobar informe</button><button class="b" id="semGuardar">Guardar borrador</button></div>
   <div class="acc" id="semBot2" hidden><button class="b p" id="semCopiar">Copiar para WhatsApp</button><button class="b" id="semReabrir">Corregir</button></div>
  </div>
 </div>
</section>
<section id="v-msj" hidden>
 <div class="seg" id="msjPer"><button data-d="30" class="on">30 días</button><button data-d="60">60 días</button></div>
 <div class="mu" id="msjEst">Cargando…</div>
 <div id="msjCuerpo" hidden>
  <div id="msjAvisos"></div><div class="eq" id="msjRes"></div>
  <h2>Los mensajes que más consultas trajeron</h2><p class="mu">"Citó" es seguro. "Probable" es alguien que en las 24 h siguientes nombró el mismo producto por privado.</p><div id="msjTop"></div><button class="b" id="msjMas" hidden>Ver más</button>
  <h2>Prueba en curso</h2><div class="card" id="msjPru"></div>
  <h2>Qué tienen los que traen consultas</h2><p class="mu">Personas que escribieron por privado, en promedio por mensaje: los que tienen eso contra los que no. Son pistas, no pruebas: para confirmar una, tocá Probar.</p><div id="msjCmp"></div>
  <h2>Lo que ya probamos</h2><p class="mu">Lo que sirve y lo que no lo usa el que propone los mensajes del día.</p><div id="msjHist"></div>
  <h2>Grupos que cuentan</h2><p class="mu">Destildá los que no son de clientes, por ejemplo el del equipo.</p><div class="card" id="msjGru"></div>
 </div>
</section>
<section id="v-ped" hidden>
 <div class="seg" id="pedPer"><button data-d="7">7 días</button><button data-d="30" class="on">30 días</button></div>
 <div class="mu" id="pedEst">Cargando…</div>
 <div id="pedCuerpo" hidden>
  <h2>Lo que más piden por WhatsApp</h2><p class="mu">Elegí un producto, buscá un video que pegue con él, escribí el mensaje para los grupos y decidí si va cupo. Cada búsqueda gasta unos USD 0,10 de los 5 del mes.</p><div id="pedLista"></div>
  <h2>Nosotros contra la competencia</h2><p class="mu">Cuentas de importación o dropshipping a las que les vaya bien. Se miran sus últimos 20 videos contra los nuestros. Leer una cuenta gasta unos USD 0,05.</p><div id="pedNos"></div>
  <div class="card"><label>Sumar una cuenta</label><div class="fila"><input id="cmpUsu" placeholder="Usuario o link del perfil" style="grid-column:span 2"><select id="cmpRed" aria-label="Red"><option value="instagram">Instagram</option><option value="tiktok">TikTok</option></select></div><div class="acc"><button class="b p" data-pa="cuenta-agregar">Sumar cuenta</button></div></div>
  <div id="pedCtas"></div>
 </div>
</section>
<section id="v-anu" hidden>
 <div class="mu" id="anuEst">Cargando…</div>
 <div id="anuCuerpo" hidden>
  <div class="card" id="anuTurno"></div><div id="anuTg"></div>
  <h2>1. Buscá</h2><p class="mu">Se abre la biblioteca de anuncios de Meta con los videos activos, primero los más vistos. Fijate en los que llevan 30 días o más o tienen varias versiones: si no vendieran, ya los habrían apagado.</p>
  <div class="card"><div class="fila"><div><label>País</label><select id="anuPais"></select></div><div style="grid-column:span 2"><label>Otro producto</label><div style="display:flex;gap:8px"><input id="anuOtro" placeholder="Ej: buzos de friza"><button class="b" id="anuAbrir">Buscar</button></div></div></div><div class="chips" id="anuChips" style="margin-top:10px"></div><div class="mu" style="margin-top:8px"><a href="https://ads.tiktok.com/creative/creativeCenter" target="_blank" rel="noopener">Anuncios de TikTok</a> (Top Ads, pide iniciar sesión)</div></div>
  <h2>2. Cargá el ganador</h2>
  <div class="card" id="anuForm">
   <label>Link del anuncio</label><input id="anLink" placeholder="https://www.facebook.com/ads/library/?id=…">
   <div class="fila"><div><label>Producto</label><input id="anProd" placeholder="Ej: malla con control"></div><div><label>Quién lo publica</label><input id="anAnun" placeholder="Nombre de la marca"></div></div>
   <div class="fila"><div><label>Activo desde</label><input id="anDesde" type="date"></div><div><label>Cuántas versiones tiene</label><input id="anVers" type="number" min="1"></div></div>
   <label>Gancho: qué se ve o se lee en el primer segundo</label><input id="anGan">
   <label>Por qué es ganador</label><textarea id="anPor" rows="2" placeholder="Qué dato lo muestra y qué hace bien"></textarea>
   <label>Cómo lo usaríamos nosotros (opcional)</label><textarea id="anIdea" rows="2"></textarea>
   <div class="nota" id="anuAvisa" hidden>Con menos de 30 días activo y menos de 3 versiones todavía no hay señales de que venda. Podés cargarlo igual si tenés otro motivo.</div>
   <div class="acc"><button class="b p" id="anuCargar">Cargar y avisar al equipo</button></div>
  </div>
  <h2>Historial</h2><div class="eq" id="anuCuenta"></div><div id="anuLista"></div>
  <details><summary>Todos los turnos</summary><div id="anuHist"></div></details>
 </div>
</section>
<section id="v-med" hidden>
 <div class="seg" id="medPer"><button data-d="1">24 h</button><button data-d="7" class="on">7 días</button><button data-d="30">30 días</button></div>
 <h2>Cuánto tardamos en contestar</h2><p class="mu">Se mide solo lo que espera respuesta (preguntas, pedidos, "sí, mandame"). No cuentan los "gracias" ni los "lo vemos y te digo", ni el bot. Pasadas 72 h cuenta como sin respuesta.</p><div id="medResp" class="mu">Cargando…</div>
 <h2>Historias y videos por día</h2><div id="medPub" class="mu">Cargando…</div>
 <h2>Mensajes a los grupos</h2><p class="mu">"Citó el mensaje" es seguro. "Probable" es alguien que en las 24 h siguientes escribió por privado nombrando el mismo producto.</p><div id="medGru" class="mu">Cargando…</div>
 <h2>Rendimiento del contenido</h2><p class="mu">Engagement = me gusta, comentarios, guardados y compartidos sobre el alcance (Instagram) o sobre las vistas (TikTok, que no da alcance). Se compara con el período anterior; con 24 h o 7 días elegidos muestra 7 días.</p><div id="medRen" class="mu">Cargando…</div>
</section>
<section id="v-ideas" hidden>
 <div class="card"><b>Qué estamos probando</b><div class="mu">Cada idea se graba una vez con cada producto. A las 72 horas se lee cómo le fue. Con todos leídos: si pegaron 2 o más, la idea funcionó y se repite; si no pegó ninguno, se pasa a otra.</div></div>
 <div id="tabRes"></div>
 <div class="leye" id="tabLey"></div>
 <div id="tabIdeas" class="mu">Cargando…</div>
 <details class="guarda"><summary>Ideas guardadas para probar después <span class="mu" id="refsN"></span></summary>
  <div class="top" style="margin-bottom:8px"><b>Semana</b><select id="ideasSem" style="width:auto"></select></div>
  <div id="ideasRefs"></div></details>
 <details class="guarda"><summary>Virales que encontró el buscador <span class="mu" id="listaN"></span></summary>
  <div class="card"><div class="top"><b>Búsqueda automática</b><button class="b p" id="ideasYa" style="margin-left:auto">Buscar ahora</button></div><div class="mu">Se buscan solas cada 5 días en Instagram y TikTok (videos de hasta 30 días). "Viral confirmado" = 5 veces o más la mediana de los últimos videos de esa cuenta. Vistas no son ventas: se mide con comentarios "CUPO" y entradas al grupo.</div><div class="mu" id="ideasEst"></div></div>
  <div id="ideasLista"></div></details>
</section>
<section id="v-vid" hidden>
 <div class="card"><div class="top"><b id="vidTit">Videos</b><span class="mu">Qué falta hacer, qué está terminado sin subir y qué ya salió. Las vistas de la cuenta principal se leen solas.</span><button class="b p" id="vidNuevo" style="margin-left:auto">+ Agregar video</button></div></div>
 <div class="eq" id="vidCuenta"></div>
 <div class="card" id="vidForm" hidden>
  <div class="top" style="margin-bottom:8px"><b id="vidFormT">Agregar video</b></div>
  <div class="fila"><div><label>Código</label><input id="vfCod" placeholder="K3"></div><div style="grid-column:span 2"><label>Título</label><input id="vfTit" placeholder="El outfit de ..."></div></div>
  <div class="fila"><div><label>Cuenta</label><select id="vfCta"><option value="moda">Moda (teimportamosmoda.arg)</option><option value="principal">Principal (te.importamos.arg)</option></select></div><div><label>Estado</label><select id="vfEst"><option value="pendiente">Pendiente</option><option value="hecho">Hecho</option><option value="publicado">Publicado</option></select></div><div><label>Terminado el</label><input id="vfHecho" type="date"></div></div>
  <div class="fila"><div><label>Publicado / programado</label><input id="vfPub" type="datetime-local"></div><div class="chk"><label><input type="checkbox" id="vfIg"> Instagram</label><label><input type="checkbox" id="vfTt"> TikTok</label></div></div>
  <div class="fila"><div><label>Idea que prueba</label><select id="vfIdea"></select></div><div><label>Producto</label><select id="vfProd"></select></div></div>
  <div class="fila"><div><label>Archivo final</label><input id="vfArch" placeholder="C:\Users\...\Finales\ropa\K3_algo.mp4"></div></div>
  <div class="fila"><div><label>Notas</label><textarea id="vfNotas" rows="2"></textarea></div></div>
  <div class="acc"><button class="b p" id="vfGuardar">Guardar</button><button class="b" id="vfCancelar">Cancelar</button><button class="b x" id="vfBorrar" style="margin-left:auto" hidden>Borrar</button></div>
 </div>
 <div id="vidLista" class="mu">Cargando…</div>
</section>
<section id="v-mesa">
 <div class="est" id="mesaEst"></div>
 <div class="card" id="mesaChat"><div class="top"><b>Hablá con los agentes</b><span class="mu">Escribí corto: ellos amplían la pregunta, buscan en los chats, los videos y los números, y te contestan con datos.</span></div>
  <div class="chips" id="mesaQuien"><button class="chip on" data-q="mesa">Toda la mesa</button><button class="chip" data-q="whatsapp">WhatsApp</button><button class="chip" data-q="redes">Redes</button><button class="chip" data-q="productos">Productos</button><button class="chip" data-q="web">Web</button></div>
  <div class="hilo" id="mesaHilo"></div>
  <div class="chips" id="mesaSug"></div>
  <div class="fila"><textarea id="mesaQ" rows="2" placeholder="Ej: qué pasa que no estamos cerrando?"></textarea></div><button class="b p" id="mesaEnv">Preguntar</button>
 </div>
 <h2>Lo que hay que publicar</h2><p class="mu">Historias, videos y carruseles de cada día, por cuenta. Preguntale a los agentes "¿qué historias subo hoy?" (contesta directo con esta lista) o al de Redes "proponeme las historias de la semana que viene" (las carga acá como propuesta y las van ajustando en la charla). Tildá lo que ya subiste.</p>
 <div class="card" id="cont">
  <div class="acc" style="margin-top:0"><div class="seg" id="contSem"><button data-s="0" class="on">Esta semana</button><button data-s="1">La que viene</button></div><div class="seg" id="contCta"><button data-c="" class="on">Las dos cuentas</button><button data-c="principal">Principal</button><button data-c="moda">Moda</button></div><button class="b" id="contMas" style="margin-left:auto">+ Agregar</button><button class="b p" id="contConf" hidden>Confirmar propuesta</button></div>
  <div class="mu" id="contVid" style="margin-top:8px"></div>
  <div id="contForm" hidden style="margin-top:10px"><div class="fila"><input id="cfDia" type="date"><select id="cfCta"><option value="principal">Principal</option><option value="moda">Moda</option></select><select id="cfTipo"><option value="historia">Historia</option><option value="video">Video</option><option value="carrusel">Carrusel</option></select><input id="cfN" type="number" min="1" max="20" placeholder="N.º (orden del día)"></div><div class="fila"><input id="cfTema" placeholder="Tema: qué se muestra"><input id="cfPal" placeholder="Palabra (opcional)" style="max-width:180px"><input id="cfHora" placeholder="Hora HH:MM (opcional)" style="max-width:180px"></div><div class="fila"><input id="cfDet" placeholder="Detalle (opcional)"></div><div class="acc"><button class="b p" id="cfGuardar">Guardar</button><button class="b" id="cfCancelar">Cancelar</button></div></div>
  <div id="contLista" class="mu" style="margin-top:8px">Cargando…</div>
 </div>
 <h2>Ideas de los agentes <span class="n" id="mesaIdeasN">0</span></h2><p class="mu">Las dejan solos en cada corrida (06:10, 13:30 y 20:30). Marcá las que te sirven y las que no: en la corrida siguiente proponen más de las primeras y dejan de repetir las segundas.</p><div id="mesaIdeas"></div>
 <div class="card" id="mesaLectura"><div class="top"><b>Lectura de hoy</b><button class="b" id="mesaCorrer" style="margin-left:auto">Correr ahora</button></div><div class="cons mu" id="mesaLecTxt">Todavía no corrió.</div><div id="mesaDec"></div><div id="mesaRumbo"></div></div>
 <h2>La discusión entre los agentes</h2><p class="mu">Antes de decidir, cada agente le contesta a los otros con sus datos y un crítico ataca la conclusión más floja.</p><div class="card" id="mesaDebate"><div class="mu">Todavía no hubo discusión.</div></div>
 <h2>Hipótesis en curso <span class="n" id="mesaHipN">0</span></h2><p class="mu">Una hipótesis es una apuesta: "si hacemos X, el número Y pasa de tanto a tanto antes de tal fecha". Al vencer, se cierra como cumplida o fallida si hay datos suficientes; si la muestra es chica, queda como sin datos y no se toma como aprendizaje concluyente. Descartá solo la que te parezca mal planteada.</p><div class="tw" id="mesaHip"></div>
 <h2>Lo que vio cada agente</h2><div id="mesaAg"></div>
 <h2>Lo que se está pegando en otras cuentas</h2><p class="mu">Se actualiza solo cada 5 días (ver la pestaña Ideas virales); "Leer ahora" lee las fuentes de abajo en TikTok. El agente de Redes lo cruza con lo que publicamos.</p>
 <div class="card"><div class="fila"><input id="virHash" placeholder="Hashtags separados por coma"><input id="virPerf" placeholder="Cuentas a seguir (sin @), separadas por coma"></div><div class="acc"><button class="b" id="virGuardar">Guardar fuentes</button><button class="b" id="virLeer">Leer ahora</button><span class="mu" id="virEst"></span></div></div>
 <div class="vir" id="mesaVir"></div>
 <h2>Posibles ventas para confirmar <span class="n" id="mesaVentasN">0</span></h2><p class="mu">El sistema vio una señal de pago en estos chats. No las cuenta como venta segura hasta que vos digas. "Sí, fue venta" la carga; "No fue venta" la saca de las cuentas.</p><div id="mesaVentas"></div>
 <h2>Números de la última corrida</h2><p class="mu">Son los datos que el código midió y que leyeron los agentes. Arriba el embudo (cuántos entran, a cuántos se cotiza, cuántos compran); después dónde se traba cada etapa.</p><div class="eq" id="mesaNum"></div>
</section>
</main>
<div class="modal" id="mod"><div class="card" id="modC"></div></div><div class="toast" id="toast"></div>
<script>
var $ = function (s) { return document.querySelector(s); };
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
// Cartel rojo si el lector del WhatsApp 805 no anda (se revisa al abrir y cada 2 minutos)
function revisarLector() {
  api("lector").then(function (d) {
    var el = $("#lectorCaido"); if (!d || !d.caido) { el.hidden = true; return; }
    var cuando = d.ultimo_txt ? "desde el " + d.ultimo_txt + (d.horas != null ? " (hace " + (d.horas >= 48 ? Math.round(d.horas / 24) + " días" : Math.round(d.horas) + " h") + ")" : "") : "";
    el.innerHTML = '<div class="lt"><b>🔴 ' + (d.desvinculado ? "El WhatsApp 805 se desvinculó del lector" : "El lector del WhatsApp 805 no está andando") + "</b><br>" +
      (d.desvinculado ? "WhatsApp cerró la sesión del lector " + esc(d.desde_txt ? "el " + d.desde_txt : "") + ". " : "No llega ningún mensaje " + esc(cuando) + ". ") +
      "Los chats, pendientes, seguimientos y números del panel NO están al día hasta que lo conecten. " +
      (d.desvinculado ? "Hay que volver a vincularlo: celular del 805 → WhatsApp → Dispositivos vinculados → Vincular un dispositivo." : "Revisen que el lector esté prendido y que en el celular del 805 (WhatsApp → Dispositivos vinculados) siga el dispositivo del lector; si no está, vuelvan a vincularlo.") +
      '</div><a href="/panel/805?v=conf">Conectarlo</a>';
    el.hidden = false;
  }).catch(function () {});
}
function api(p, body) { return fetch("/panel/p/api/" + p, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}).then(function (r) { if (r.status === 401) { location.href = "/login?volver=/panel/p"; } return r.json(); }); }
function toast(t) { var e = $("#toast"); e.textContent = t; e.style.display = "block"; setTimeout(function () { e.style.display = "none"; }, 2200); }
function telFmt(c) { c = String(c || ""); var m = c.match(/^549(\d{2,4})(\d{6,8})$/); return "+" + (m ? "54 9 " + m[1] + " " + m[2].slice(0, -4) + "-" + m[2].slice(-4) : c); }
document.addEventListener("click", function (e) { var t = e.target.closest("[data-tel]"); if (!t) return; var n = "+" + t.dataset.tel;
  (navigator.clipboard ? navigator.clipboard.writeText(n) : Promise.reject()).then(function () { t.classList.add("ok"); setTimeout(function () { t.classList.remove("ok"); }, 900); toast("Número copiado"); }).catch(function () { prompt("Número:", n); }); });
function plata(n) { return Math.round(n || 0).toLocaleString("es-AR"); }
function hace(h) { return h < 1 ? "recién" : h < 48 ? "hace " + h + " h" : "hace " + Math.round(h / 24) + " días"; }
var LINEAS = [], DATA = null;
api("lineas").then(function (r) { LINEAS = r.lineas || []; });

// ---- pestañas
var cargado = {};
$("#tabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; ver(b.dataset.v); });
function ver(v) {
  [].forEach.call(document.querySelectorAll("#tabs button"), function (x) { x.classList.toggle("on", x.dataset.v === v); });
  [].forEach.call(document.querySelectorAll("main section"), function (s) { s.hidden = s.id !== "v-" + (/^vid/.test(v) ? "vid" : v); });
  history.replaceState(null, "", "#" + v);
  if (v === "hoy") cargarHoy(); if (v === "chats") { buscar(); cargarVentas(); } if (v === "num") cargarNum(); if (v === "links") cargarLinks(); if (v === "prosp") cargarProsp(); if (v === "mesa") cargarMesa(); if (v === "med") cargarMed(); if (v === "sem") cargarSem(SEM_S); if (v === "msj") cargarMsj(); if (v === "ped") cargarPed(); if (v === "anu") cargarAnu(); if (v === "ideas") cargarIdeas(); if (/^vid/.test(v)) { VID_C = v === "vidp" ? "principal" : "moda"; VID_F = ""; $("#vidForm").hidden = true; cargarVid(); } if (v === "ml") cargarMercadoLibre(); if (v === "cot") cargarCot();
}

// ---- Lo que dicen los datos (el agente lo arma una vez por día; se puede actualizar)
function pintarConsejo(r) { var t = (r && r.texto) || ""; $("#consTxt").className = t ? "cons" : "mu"; $("#consTxt").textContent = t || "Todavía no hay análisis de hoy."; $("#consBtn").textContent = t ? "Actualizar análisis" : "Generar análisis de hoy"; }
function cargarConsejo() { api("consejo").then(pintarConsejo).catch(function () {}); }
$("#consBtn").onclick = function () { $("#consTxt").className = "mu"; $("#consTxt").textContent = "El agente está leyendo los números, los chats y los videos… (puede tardar un minuto)"; api("consejo", {}).then(pintarConsejo).catch(function () { $("#consTxt").textContent = "No pude generarlo ahora. Probá de nuevo."; }); };
cargarConsejo();

// ---- Objetivos (se cuentan solos: historias desde Instagram, seguimientos desde el lector)
var OBJ = null;
function haceT(t) { if (!t) return "nunca"; var h = Math.round((Date.now() - t) / 36e5); return h < 1 ? "hace minutos" : h < 48 ? "hace " + h + " h" : "hace " + Math.round(h / 24) + " días"; }
function barra(v, meta) { var p = meta ? Math.min(100, Math.round(v / meta * 100)) : 0; return '<div class="barra"><i class="' + (v >= meta ? "ok" : "") + '" style="width:' + p + '%"></i></div>'; }
function cargarObj(recalc) {
  api("objetivos" + (recalc ? "?recalcular=1" : "")).then(function (d) {
    OBJ = d; var o = d.obj, por = Object.keys(d.seguimientosPor || {}).map(function (p) { return esc(p) + " " + d.seguimientosPor[p]; }).join(" · ");
    $("#objBody").className = ""; $("#objBody").innerHTML = '<div class="obj">' +
      '<div><div class="kp"><span>Historias de Instagram</span></div><b>' + d.historias + " / " + o.historias + "</b>" + barra(d.historias, o.historias) + "</div>" +
      '<div><div class="kp"><span>Seguimientos</span></div><b>' + d.seguimientos + " / " + o.seg_min + "–" + o.seg_max + "</b>" + barra(d.seguimientos, o.seg_min) + (por ? '<div class="mu">' + por + "</div>" : "") + "</div>" +
      '<div><div class="kp"><span>Videos de la semana (dom a sáb)</span></div>' +
        '<b>' + d.videosIG + " / " + o.videos_semana + '</b><div class="mu" style="margin-top:2px">Se cuentan los de Instagram (los mismos van a TikTok) · leído ' + haceT(d.igLeido) + "</div>" + barra(d.videosIG, o.videos_semana) + "</div></div>" +
      '<div class="mu" style="margin-top:6px">Seguimientos actualizados ' + (d.actualizado ? new Date(d.actualizado).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }) : "—") + ' · se cuentan solos cada hora (historias: 1 vez por día a las 23) · <a href="#" id="objRec">actualizar ahora</a>' + (d.igHist ? '<br>Historias: ' + esc(d.igHist) : '') + '</div>';
    $("#objRec").onclick = function (e) { e.preventDefault(); $("#objBody").className = "mu"; cargarObj(true); };
  }).catch(function () {});
}
$("#objEdit").onclick = function () {
  var o = (OBJ && OBJ.obj) || {};
  $("#modC").innerHTML = '<b>Objetivos</b><label>Historias por día</label><input id="oH" type="number" value="' + (o.historias || 4) + '"><label>Seguimientos por día (mínimo y máximo)</label><div class="fila"><input id="oS1" type="number" value="' + (o.seg_min || 40) + '"><input id="oS2" type="number" value="' + (o.seg_max || 50) + '"></div><label>Videos por semana (por red)</label><input id="oV" type="number" value="' + (o.videos_semana || 24) + '"><div class="acc"><button class="b p" id="oOk">Guardar</button><button class="b" data-cerrar>Cancelar</button></div>';
  $("#mod").classList.add("on");
  $("#oOk").onclick = function () { api("objetivos", { historias: $("#oH").value, seg_min: $("#oS1").value, seg_max: $("#oS2").value, videos_semana: $("#oV").value }).then(function () { cerrarModal(); toast("Objetivos guardados"); cargarObj(); }); };
};
cargarObj();
setInterval(function () { if (!document.hidden && document.hasFocus() && !$("#v-hoy").hidden) cargarObj(); }, 300000);

// ---- Hoy
var IA_EST = null, RD_EST = null;
function cargarHoy(liviano) {
  api("hoy" + (liviano ? "?liviano=1" : "")).then(function (d) {
    if (d.ia) IA_EST = d.ia; else d.ia = IA_EST;
    if (d.redes) RD_EST = d.redes; else d.redes = RD_EST;
    DATA = d; var est = [];
    var lect = d.lector || {}, fresco = lect.ultimoMensaje && Date.now() - lect.ultimoMensaje < 6 * 3600e3;
    est.push('<span class="pill ' + (lect.evento === "connected" && fresco ? "ok" : "bad") + '">WhatsApp 805 ' + (lect.evento === "connected" && fresco ? "sincronizado" : "sin datos nuevos hace rato: revisá el lector") + "</span>");
    var ia = d.ia || {}, alts = (ia.alternativas || []);
    var libres = alts.filter(function (a) { return !a.descansando; }).length;
    if (!alts.length) est.push('<span class="pill warn">IA: solo Gemini y Cloudflare. Cargá una clave gratis de Groq para que no se quede sin IA</span>');
    else est.push('<span class="pill ' + (libres ? "ok" : "warn") + '">IA de respaldo: ' + alts.map(function (a) { return a.id + (a.descansando ? " (sin cupo)" : ""); }).join(", ") + "</span>");
    var rd = d.redes; if (rd) {
      var hs = function (t) { if (!t) return "nunca"; var h = Math.round((Date.now() - t) / 36e5); return h < 1 ? "hace minutos" : h < 48 ? "hace " + h + " h" : "hace " + Math.round(h / 24) + " días"; };
      var igOk = rd.ig.leido && Date.now() - rd.ig.leido < 36 * 3600e3;
      est.push('<span class="pill ' + (igOk ? "ok" : "bad") + '">Instagram: ' + rd.ig.videos7 + " publicaciones en 7 días · leído " + hs(rd.ig.leido) + "</span>");
      var ttOk = rd.tt.estado !== "ERROR" && rd.tt.leido && Date.now() - rd.tt.leido < 4 * 86400e3;
      est.push('<span class="pill ' + (ttOk ? "ok" : "bad") + '">TikTok: ' + (rd.tt.estado === "ERROR" ? "error en la última lectura" : rd.tt.videos7 + " videos en 7 días") + " · leído " + hs(rd.tt.leido) + "</span>");
    }
    if (ia.geminiModelosSinCupo) est.push('<span class="pill warn">Gemini: ' + ia.geminiModelosSinCupo + " modelos sin cupo</span>");
    $("#estado").innerHTML = est.join("");
    var por = {}; (d.equipo || []).forEach(function (e) { var p = por[e.persona] || (por[e.persona] = { hoy: 0, ayer: 0, mh: 0 }); if (e.dia === d.hoy) { p.hoy += e.chats; p.mh += e.mensajes; } else p.ayer += e.chats; });
    $("#equipoHoy").innerHTML = Object.keys(por).sort(function (a, b) { return por[b].hoy - por[a].hoy; }).map(function (n) { var p = por[n], dn = (n.match(/^Sin identificar \(dispositivo (\d+)\)/) || [])[1]; return '<div class="card"><span class="kp">' + esc(n) + '</span><b>' + p.hoy + '</b><span class="mu">chats hoy · ' + p.mh + " mensajes · ayer " + p.ayer + "</span>" + (dn ? '<div class="dispId" data-dn="' + dn + '"><button class="b" data-vermsj="' + dn + '" style="margin-top:8px">Ver últimos mensajes</button> <button class="b" data-verhoy="' + dn + '" style="margin-top:8px">Todo lo de hoy</button></div>' : "") + "</div>"; }).join("") || '<div class="mu">Todavía no hay chats contestados hoy.</div>';
    pintarLista();
  }).catch(function () { $("#lista").innerHTML = '<div class="vacio">No pude cargar. Recargá la página.</div>'; });
}
var ABIERTOS = {}; try { ABIERTOS = JSON.parse(localStorage.getItem("ti_abiertos") || "{}") || {}; } catch (e) {}
document.addEventListener("toggle", function (e) { var d = e.target; if (!d.classList || !d.classList.contains("grupo")) return; ABIERTOS[d.dataset.k] = d.open; try { localStorage.setItem("ti_abiertos", JSON.stringify(ABIERTOS)); } catch (er) {} }, true);
function pintarLista() {
  var d = DATA, cats = d.categorias, orden = Object.keys(cats).sort(function (a, b) { return cats[a].orden - cats[b].orden; });
  if (!d.lista.length) { $("#lista").innerHTML = '<div class="vacio">Nada pendiente. Buen momento para grabar contenido o prospectar.</div>'; return; }
  $("#lista").innerHTML = orden.map(function (k) {
    var it = d.lista.filter(function (i) { return i.cat === k; }); if (!it.length) return "";
    var abierto = ABIERTOS[k] != null ? ABIERTOS[k] : ["recordatorio", "venta", "pago"].indexOf(k) >= 0;
    return '<details class="grupo" data-k="' + k + '"' + (abierto ? " open" : "") + '><summary><h2 style="--k:var(--c-' + k + ')">' + esc(cats[k].titulo) + ' <span class="n">' + it.length + "</span></h2></summary>" + it.map(tarjeta).join("") + "</details>";
  }).join("");
}
function tarjeta(i) {
  return '<div class="card" data-cat="' + i.cat + '" style="--k:var(--c-' + i.cat + ')" data-conv="' + esc(i.conv) + '"><div class="top"><span class="tel" data-tel="' + esc(i.conv) + '" title="' + esc(i.nombre || "") + '">' + telFmt(i.conv) + "</span>" + (i.producto ? '<span class="mu">' + esc(i.producto) + "</span>" : "") +
    (i.usd ? '<span class="tag">~USD ' + plata(i.usd) + "</span>" : "") + (i.cat !== "seguimiento" && i.cat !== "llamar" ? '<span class="mu">' + hace(i.espera_h) + "</span>" : (i.toque ? '<span class="tag">toque ' + i.toque + "</span>" : "")) + "</div>" +
    (i.que ? '<div class="que">' + esc(i.que) + "</div>" : "") + (i.ultimo ? '<div class="ult">"' + esc(i.ultimo) + '"</div>' : "") + (i.borrador ? '<div class="borr" data-copiar="' + esc(i.borrador) + '" title="Tocá para copiar">' + esc(i.borrador) + "</div>" : "") +
    (i.nota && i.cat !== "recordatorio" ? '<div class="nota">📝 ' + esc(i.nota) + (i.nota_para ? ' <span class="mu">· ' + esc(i.nota_para.slice(5)) + "</span>" : "") + "</div>" : "") +
    '<div class="acc"><button class="b" data-a="nota" data-nota="' + esc(i.nota || "") + '" data-para="' + esc(i.nota_para || "") + '">Nota</button><button class="b" data-a="listo">Listo</button><button class="b v" data-a="vendido">Vendido</button><button class="b x" data-a="perdido">Perdido</button><button class="b" data-a="proveedor" title="Proveedor, socio o servicio: sale de clientes y de los pendientes">No es cliente</button></div></div>';
}
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-a]"); if (!b) return;
  var card = b.closest("[data-conv]"), conv = card ? card.dataset.conv : "", a = b.dataset.a;
  if (a === "listo") api("listo", { conv: conv }).then(function () { card.remove(); toast("Listo, sale de la lista"); });
  if (a === "vendido") modalVenta(conv, card);
  if (a === "perdido") modalPerdido(conv, card);
  if (a === "proveedor" && confirm("¿Marcar este chat como NO cliente (proveedor, socio o servicio)? Sale de pendientes, perfiles y seguimientos.")) api("proveedor", { conv: conv }).then(function () { if (card) card.remove(); toast("Listo: no es cliente, no vuelve a aparecer como pendiente"); });
  if (a === "nota") modalNota(conv, card, b.dataset.nota || "", b.dataset.para || "");
  if (a === "borrarVenta") { if (confirm("¿Borrar esta venta?")) api("venta-borrar", { id: b.dataset.id }).then(function () { cargarVentas(); toast("Venta borrada"); }); }
});
function cerrarModal() { $("#mod").classList.remove("on"); $("#modC").classList.remove("ancho"); }
$("#mod").addEventListener("click", function (e) { if (e.target.id === "mod" || e.target.dataset.cerrar !== undefined) cerrarModal(); });
function modalVenta(conv, card) {
  var nombre = card ? ((card.querySelector("[data-tel]") || card.querySelector("b") || {}).textContent || "") : "";
  $("#modC").innerHTML = "<b>Registrar venta" + (nombre ? " · " + esc(nombre) : "") + "</b>" + (conv ? "" : '<label>Nombre del cliente</label><input id="vNom">') +
    '<label>Monto total cobrado</label><div class="fila"><input id="vMonto" inputmode="decimal" placeholder="ej. 350000"><select id="vMon"><option>ARS</option><option>USD</option></select></div>' +
    '<label>Ganancia nuestra (lo que nos queda)</label><input id="vGan" inputmode="decimal" placeholder="ej. 60000">' +
    '<label>Línea</label><select id="vLin">' + LINEAS.map(function (l) { return "<option>" + esc(l) + "</option>"; }).join("") + "</select>" +
    '<label>Producto</label><input id="vProd"><label>Nota (opcional)</label><input id="vNota"><div class="acc"><button class="b p" id="vOk">Guardar venta</button><button class="b" data-cerrar>Cancelar</button></div>';
  $("#mod").classList.add("on"); $("#vMonto").focus();
  $("#vOk").onclick = function () {
    api("vendido", { conv: conv, monto: $("#vMonto").value, moneda: $("#vMon").value, ganancia: $("#vGan").value, linea: $("#vLin").value, producto: $("#vProd").value, nota: $("#vNota").value, nombre: conv ? "" : ($("#vNom") || {}).value })
      .then(function (r) { if (r.error) return toast(r.error); cerrarModal(); if (card) card.remove(); toast("Venta registrada"); cargarVentas(); });
  };
}
function manana() { var d = new Date(Date.now() - 3 * 3600e3 + 86400e3); return d.toISOString().slice(0, 10); }
function modalNota(conv, card, nota, para) {
  $("#modC").innerHTML = '<b>Nota</b><label>Qué hay que hacer o recordar</label><textarea id="nTxt" rows="3" placeholder="Ej: escribir mañana para que pague">' + esc(nota) + '</textarea>' +
    '<label>Recordármelo el</label><div class="fila"><input id="nPara" type="date" value="' + esc(para) + '"><button class="b" id="nMan">Mañana</button></div><div class="mu">Con fecha, ese día aparece arriba de todo y el agente te lo marca como importante.</div>' +
    '<div class="acc"><button class="b p" id="nOk">Guardar</button>' + (nota ? '<button class="b x" id="nBorrar">Borrar nota</button>' : "") + '<button class="b" data-cerrar>Cancelar</button></div>';
  $("#mod").classList.add("on"); $("#nTxt").focus();
  $("#nMan").onclick = function () { $("#nPara").value = manana(); };
  var guardar = function (txt) { api("nota", { conv: conv, nota: txt, para: $("#nPara").value }).then(function (r) { if (r.error) return toast(r.error); cerrarModal(); toast(txt ? "Nota guardada" : "Nota borrada"); cargarHoy(); }); };
  $("#nOk").onclick = function () { guardar($("#nTxt").value.trim()); };
  if ($("#nBorrar")) $("#nBorrar").onclick = function () { guardar(""); };
}
function modalPerdido(conv, card) {
  var motivos = ["Precio total", "Plazo", "Cantidad mínima", "Lo compra en otro lado / más barato acá", "No respondió más", "No es el momento", "Desconfianza", "Otro"];
  $("#modC").innerHTML = '<b>Marcar como perdido</b><label>Motivo</label><select id="pMot">' + motivos.map(function (m) { return "<option>" + m + "</option>"; }).join("") + '</select><div class="acc"><button class="b x" id="pOk">Marcar perdido</button><button class="b" data-cerrar>Cancelar</button></div>';
  $("#mod").classList.add("on");
  $("#pOk").onclick = function () { api("perdido", { conv: conv, motivo: $("#pMot").value }).then(function () { cerrarModal(); if (card) card.remove(); toast("Marcado como perdido"); }); };
}

// ---- Chats y ventas
var tq = null; $("#q").addEventListener("input", function () { clearTimeout(tq); tq = setTimeout(buscar, 300); });
$("#ventaSuelta").onclick = function () { modalVenta("", null); };
function buscar() {
  api("buscar?q=" + encodeURIComponent($("#q").value)).then(function (l) {
    $("#res").innerHTML = (l || []).map(function (c) {
      return '<div class="card" data-conv="' + esc(c.conv) + '"><div class="top"><b>' + esc(c.nombre || "+" + c.conv) + '</b><span class="mu">' + esc(c.producto || "") + '</span><span class="tag">' + esc(c.etapa || "sin etapa") + '</span></div><div class="ult">"' + esc(String(c.ult_texto || "").slice(0, 120)) + '"</div>' +
        '<div class="acc"><button class="b" data-a="nota">Nota</button><button class="b v" data-a="vendido">Vendido</button><button class="b x" data-a="perdido">Perdido</button><button class="b" data-a="proveedor" title="Proveedor, socio o servicio: sale de clientes y de los pendientes">No es cliente</button></div></div>';
    }).join("") || '<div class="vacio">Sin resultados.</div>';
  });
}
function cargarVentas() {
  api("numeros?p=mes&n=3").then(function (d) {
    $("#ventas").innerHTML = (d.ventas || []).length ? '<div class="tw"><table><tr><th>Fecha</th><th>Cliente</th><th>Producto</th><th>Línea</th><th>Monto</th><th>Ganancia</th><th></th></tr>' + d.ventas.map(function (v) {
      return "<tr><td>" + new Date(v.ts).toLocaleDateString("es-AR") + "</td><td>" + esc(v.nombre || "") + "</td><td>" + esc(v.producto || "") + "</td><td>" + esc(v.linea) + "</td><td>" + v.moneda + " " + plata(v.monto) + "</td><td>" + (v.ganancia ? v.moneda + " " + plata(v.ganancia) : "—") + '</td><td><button class="b x" data-a="borrarVenta" data-id="' + esc(v.id) + '">borrar</button></td></tr>';
    }).join("") + "</table></div>" : '<div class="vacio">Todavía no cargaron ventas. Usá el botón Vendido en cada chat.</div>';
  });
}

// ---- Números
var PER = "semana";
$("#per").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; PER = b.dataset.p; [].forEach.call(document.querySelectorAll("#per button"), function (x) { x.classList.toggle("on", x === b); }); cargarNum(); });
function tabla(cab, filas) { return "<table><tr>" + cab.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr>" + filas.map(function (f) { return "<tr>" + f.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</table>"; }
function dinero(ars, usd) { var p = []; if (ars) p.push("$" + plata(ars)); if (usd) p.push("USD " + plata(usd)); return p.join(" + ") || "—"; }
function cargarNum() {
  api("numeros?p=" + PER).then(function (d) {
    var F = d.filas;
    $("#tRes").innerHTML = tabla(["Período", "Chats nuevos", "Cotizados", "Ventas", "Facturado", "Ganancia"], F.map(function (f) { return [esc(f.periodo), f.nuevos, f.cotizados, f.ventas, dinero(f.ARS, f.USD), dinero(f.ganARS, f.ganUSD)]; }));
    var lin = {}; F.slice(0, 2).forEach(function (f, i) { Object.keys(f.linea).forEach(function (l) { lin[l] = lin[l] || [null, null]; lin[l][i] = f.linea[l]; }); });
    $("#tLin").innerHTML = Object.keys(lin).length ? tabla(["Línea", "Ventas (actual)", "Facturado", "Ganancia", "Ventas (anterior)"], Object.keys(lin).map(function (l) { var a = lin[l][0] || { ventas: 0 }, b = lin[l][1] || { ventas: 0 }; return [esc(l), a.ventas, dinero(a.ARS, a.USD), dinero(a.ganARS, a.ganUSD), b.ventas]; })) : '<div class="mu">Aparece cuando carguen ventas con el botón Vendido.</div>';
    var ori = {}; F.slice(0, 4).forEach(function (f, i) { Object.keys(f.origen).forEach(function (o) { ori[o] = ori[o] || [0, 0, 0, 0]; ori[o][i] = f.origen[o]; }); });
    $("#tOri").innerHTML = tabla(["Origen"].concat(F.slice(0, 4).map(function (f) { return f.periodo; })), Object.keys(ori).sort(function (a, b) { return ori[b][0] - ori[a][0]; }).map(function (o) { return [esc(o)].concat(ori[o]); }));
    var per = {}; F.forEach(function (f) { Object.keys(f.equipo).forEach(function (p) { per[p] = 1; }); });
    var P = Object.keys(per);
    $("#tEq").innerHTML = P.length ? tabla(["Período"].concat(P), F.map(function (f) { return [esc(f.periodo)].concat(P.map(function (p) { var e = f.equipo[p]; return e ? e.chats + ' <span class="mu">(' + e.mensajes + " msj)</span>" : "—"; })); })) : '<div class="mu">Se está calculando el historial (tarda unas horas la primera vez).</div>';
  });
  api("equipo?d=31").then(function (d) {
    var dias = {}, per = {}; (d.dias || []).forEach(function (e) { (dias[e.dia] = dias[e.dia] || {})[e.persona] = e.chats; per[e.persona] = 1; });
    var P = Object.keys(per), D = Object.keys(dias).sort().reverse();
    $("#tDias").innerHTML = D.length ? tabla(["Día"].concat(P), D.map(function (x) { return [x.slice(5)].concat(P.map(function (p) { return dias[x][p] || 0; })); })) : '<div class="mu">Sin datos todavía.</div>';
    $("#disp").innerHTML = (d.dispositivos || []).map(function (x) {
      return '<div class="card"><div class="fila"><div><b>Dispositivo ' + esc(x.disp) + '</b><div class="mu">' + x.mensajes + " mensajes en 30 días · último " + new Date(x.ult).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + '</div></div><input data-disp="' + esc(x.disp) + '" value="' + esc(x.persona || "") + '" placeholder="¿De quién es?"></div>' +
        (x.ejemplos && x.ejemplos.length ? '<div class="mu" style="margin-top:6px">Últimos mensajes de este dispositivo:</div>' + x.ejemplos.map(function (m) { return '<div class="ult">' + new Date(m.ts).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + " · a " + esc(m.a) + ": " + esc(m.texto) + "</div>"; }).join("") : "") + "</div>";
    }).join("");
  });
}
$("#equipoHoy").addEventListener("click", function (e) {
  var b = e.target.closest("[data-vermsj]"); if (!b) return; var dn = b.dataset.vermsj, box = b.parentNode; b.disabled = true; b.textContent = "Cargando...";
  api("dispmsj?d=" + dn).then(function (r) {
    var ms = (r && r.msgs) || [];
    box.innerHTML = '<button class="b" data-verhoy="' + dn + '" style="margin-top:8px">Todo lo de hoy</button>' + (ms.length ? ms.map(function (m) { return '<div class="ult">' + new Date(m.ts).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + " · a " + esc(m.a) + ": " + esc(m.texto) + "</div>"; }).join("") : '<div class="mu" style="margin-top:6px">No hay mensajes de texto de este dispositivo en los últimos 3 días.</div>') +
      '<input data-asig="' + dn + '" placeholder="¿De quién es? (ej. Buko)" style="margin-top:8px;width:100%">';
  }).catch(function () { b.disabled = false; b.textContent = "Ver últimos mensajes"; toast("No pude cargar, probá de nuevo"); });
});
$("#equipoHoy").addEventListener("click", function (e) {
  var b = e.target.closest("[data-verhoy]"); if (!b) return; var dn = b.dataset.verhoy, M = $("#mod"), C = $("#modC");
  C.classList.add("ancho"); C.innerHTML = '<div class="mu">Cargando todo lo de hoy del dispositivo ' + esc(dn) + "...</div>"; M.classList.add("on");
  api("disphoy?d=" + dn).then(function (r) {
    var ms = (r && r.msgs) || [], ch = {}, orden = [];
    ms.forEach(function (m) { if (!ch[m.conv]) { ch[m.conv] = { a: m.a, ms: [] }; orden.push(m.conv); } ch[m.conv].ms.push(m); });
    var hora = function (t) { return new Date(t).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }); };
    C.innerHTML = '<div class="fila" style="justify-content:space-between;align-items:center"><b>Dispositivo ' + esc(dn) + " · hoy: " + ms.length + " mensajes en " + orden.length + ' chats</b><button class="b" data-cerrar>Cerrar</button></div>' +
      '<div class="mu" style="margin-top:4px">Ordenado por el primer mensaje de cada chat. Escribí de quién es:</div><input data-asig="' + dn + '" placeholder="¿De quién es? (ej. Buko)" style="margin-top:6px;width:100%">' +
      (orden.length ? orden.map(function (k) { var c = ch[k]; return '<div class="hchat"><b>' + esc(c.a) + '</b> <span class="mu">(' + c.ms.length + ")</span>" + c.ms.map(function (m) { return '<div class="hmsg"><span>' + hora(m.ts) + "</span>" + esc(m.texto) + "</div>"; }).join("") + "</div>"; }).join("") : '<div class="vacio">No mandó nada hoy.</div>');
  }).catch(function () { C.innerHTML = '<div class="mu">No pude cargar.</div><button class="b" data-cerrar>Cerrar</button>'; });
});
$("#mod").addEventListener("change", function (e) { var i = e.target.closest("[data-asig]"); if (!i || !i.value.trim()) return; api("asignar", { disp: i.dataset.asig, persona: i.value.trim() }).then(function () { toast("Guardado: dispositivo " + i.dataset.asig + " es de " + i.value.trim()); }); });
$("#equipoHoy").addEventListener("change", function (e) { var i = e.target.closest("[data-asig]"); if (!i || !i.value.trim()) return; api("asignar", { disp: i.dataset.asig, persona: i.value.trim() }).then(function () { toast("Guardado: dispositivo " + i.dataset.asig + " es de " + i.value.trim() + ". El historial se recalcula en las próximas horas"); }); });
$("#disp").addEventListener("change", function (e) { var i = e.target.closest("[data-disp]"); if (!i) return; api("asignar", { disp: i.dataset.disp, persona: i.value }).then(function () { toast("Guardado. Se recalcula el historial en las próximas horas"); }); });

// ---- Prospección
var PROSP = null, PFIL = "hoy";
var TEMP = { caliente: ["Caliente", "var(--bad)"], neutro: ["Neutro", "var(--warn)"], frio: ["Frío", "var(--mu)"] };
function cargarProsp() { api("prospectos").then(function (d) { PROSP = d; pintarProsp(); }); }
function pintarProsp() {
  if (!PROSP) return; var r = PROSP.resumen, hoy = r.hoy, q = $("#pQ").value.trim().toLowerCase();
  $("#pRes").innerHTML = [["Mensajes enviados", r.enviados], ["Respondieron", r.respondieron], ["Calientes", r.caliente], ["Para recontactar hoy", r.paraHoy], ["Sin WhatsApp", r.sinWhatsapp]]
    .map(function (x) { return '<div class="card"><div class="kp">' + x[0] + "</div><b>" + x[1] + "</b></div>"; }).join("");
  var l = PROSP.prospectos.filter(function (p) {
    if (q && (p.negocio + " " + p.rubro + " " + p.tel + " " + (p.ciudad || "")).toLowerCase().indexOf(q) < 0) return false;
    if (PFIL === "hoy") return p.recontacto && p.recontacto <= hoy && p.temperatura !== "frio";
    if (PFIL === "resp") return !!p.respuesta; if (PFIL === "caliente") return p.temperatura === "caliente"; return true;
  });
  if (PFIL === "hoy") l.sort(function (a, b) { return (a.recontacto || "").localeCompare(b.recontacto || ""); });
  $("#pLista").innerHTML = l.slice(0, 300).map(function (p) {
    var t = TEMP[p.temperatura];
    return '<div class="card" data-cat style="--k:' + (t ? t[1] : "var(--li)") + '"><div class="top"><span class="tel" data-tel="' + esc(p.tel) + '">' + esc(telFmt(p.tel)) + "</span><b>" + esc(p.negocio) + "</b>" +
      (t ? '<span class="tag">' + t[0] + "</span>" : "") + '<span class="mu">' + esc([p.rubro, p.ciudad, p.quien].filter(Boolean).join(" · ")) + "</span></div>" +
      '<div class="mu">' + esc(p.estado || "") + (p.recontacto ? " · recontactar el " + esc(p.recontacto.split("-").reverse().join("/")) : "") + "</div>" +
      (p.respuesta ? '<div class="que">Respondió: ' + esc(p.respuesta) + "</div>" : "") +
      (p.le_contestamos ? '<div class="ult">Le contestamos: ' + esc(p.le_contestamos) + "</div>" : "") +
      (p.proximo_mensaje ? '<div class="borr" data-copiar="' + esc(p.proximo_mensaje) + '" title="Tocá para copiar">' + esc(p.proximo_mensaje) + "</div>" : "") +
      (p.nota ? '<div class="nota">' + esc(p.nota) + "</div>" : "") +
      '<div class="acc"><select data-ptemp="' + esc(p.tel) + '" style="width:auto"><option value="">Temperatura</option><option value="caliente"' + (p.temperatura === "caliente" ? " selected" : "") + '>Caliente</option><option value="neutro"' + (p.temperatura === "neutro" ? " selected" : "") + '>Neutro</option><option value="frio"' + (p.temperatura === "frio" ? " selected" : "") + ">Frío</option></select>" +
      '<input type="date" data-pfecha="' + esc(p.tel) + '" value="' + esc(p.recontacto || "") + '" style="width:auto">' +
      '<button class="b" data-pnota="' + esc(p.tel) + '">Nota</button>' + (p.recontacto ? '<button class="b v" data-phecho="' + esc(p.tel) + '">Ya le escribí</button>' : "") + "</div></div>";
  }).join("") || '<div class="vacio">' + (PFIL === "hoy" ? "Nadie para recontactar hoy." : "No hay prospectos con ese filtro.") + "</div>";
}
$("#pFil").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; PFIL = b.dataset.f; [].forEach.call($("#pFil").children, function (x) { x.classList.toggle("on", x === b); }); pintarProsp(); });
$("#pQ").addEventListener("input", pintarProsp);
function editarP(d, msg) { api("prospectos", d).then(function () { toast(msg); cargarProsp(); }); }
$("#pLista").addEventListener("change", function (e) { var t = e.target;
  if (t.dataset.ptemp) editarP({ tel: t.dataset.ptemp, temperatura: t.value }, "Temperatura guardada");
  if (t.dataset.pfecha) editarP({ tel: t.dataset.pfecha, recontacto: t.value }, "Fecha guardada"); });
$("#pLista").addEventListener("click", function (e) {
  var h = e.target.closest("[data-phecho]"); if (h) return editarP({ tel: h.dataset.phecho, hecho: true }, "Listo");
  var n = e.target.closest("[data-pnota]"); if (n) { var v = prompt("Nota para este negocio:"); if (v != null) editarP({ tel: n.dataset.pnota, nota: v }, "Nota guardada"); } });

// ---- Links
function copiar(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Copiado"); }).catch(function () { prompt("Copiá:", t); }); }
function cargarLinks() {
  api("links").then(function (d) {
    var c = d.canales || {}; $("#lCan").innerHTML = Object.keys(c).map(function (k) { return '<option value="' + k + '">' + esc(c[k]) + "</option>"; }).join("");
    $("#lLista").innerHTML = (d.links || []).map(function (l) {
      return '<div class="card"><div class="top"><b>' + esc(l.nombre) + '</b><span class="tag">' + esc(l.codigo) + '</span><span class="mu">' + esc(l.canal) + " · " + l.leads + " chats" + (l.vuelven ? " (" + l.vuelven + " ya eran contactos)" : "") + " · " + l.ventas + ' ventas</span></div><div class="link">' + esc(l.link) + '</div><div class="acc"><button class="b" data-copiar="' + esc(l.link) + '">Copiar link</button></div></div>';
    }).join("") || '<div class="vacio">Todavía no hay links.</div>';
  });
}
document.addEventListener("click", function (e) { var b = e.target.closest("[data-copiar]"); if (b) copiar(b.dataset.copiar); });
$("#lCrear").onclick = function () {
  api("link", { nombre: $("#lNom").value, canal: $("#lCan").value, texto: $("#lTxt").value }).then(function (r) {
    if (r.error) return toast(r.error);
    $("#lNuevo").innerHTML = '<div class="borr">Código ' + esc(r.codigo) + "<br>" + esc(r.link) + '</div><div class="acc"><button class="b p" data-copiar="' + esc(r.link) + '">Copiar link</button></div>';
    $("#lNom").value = ""; $("#lTxt").value = ""; cargarLinks();
  });
};

// ---- Cotizar (misma cuenta que la calculadora de la web)
var COT_IT = [{ nombre: "", cantidad: "", fob: "", peso: "", volumen: "" }], COT_VIA = "", COT_T = null;
function usd(n) { return "USD " + (+n || 0).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function cotFilaHtml(i, n, pref) { return '<div class="fila" data-n="' + n + '" style="grid-template-columns:2fr 1fr 1fr 1fr 1fr"><input data-k="nombre" placeholder="Producto" value="' + esc(i.nombre || "") + '"><input data-k="cantidad" type="number" placeholder="Cantidad" value="' + (i.cantidad || "") + '"><input data-k="fob" type="number" step="0.01" placeholder="FOB USD c/u" value="' + (i.fob || "") + '"><input data-k="peso" type="number" step="0.001" placeholder="Peso kg c/u" value="' + (i.peso || "") + '"><input data-k="volumen" type="number" step="0.001" placeholder="m³ total (barco)" value="' + (i.volumen || "") + '"></div>'; }
function cotResHtml(c) {
  if (!c) return "";
  if (!c.ok) return '<div class="nota"><b>Falta:</b> ' + esc((c.falta || []).join("; ")) + "</div>";
  return '<div class="eq">' + c.items.map(function (i) { return '<div class="card"><div class="kp">' + esc(i.nombre || "Producto") + " · " + i.cantidad + " u</div><b>" + usd(i.unitario) + '</b><span class="mu">cada uno puesto' + (c.dolar ? " (~$" + plata(i.unitario * c.dolar) + ")" : "") + " · FOB " + usd(i.fob) + (i.veces ? " · x" + i.veces : "") + "</span></div>"; }).join("") +
    '<div class="card"><div class="kp">Total puesto · ' + (c.via === "maritimo" ? "barco" : "avión") + "</div><b>" + usd(c.total) + '</b><span class="mu">' + (c.totalArs ? "~$" + plata(c.totalArs) + " · " : "") + esc(c.plazo || "") + " · seña " + usd(c.sena) + "</span></div></div>" +
    '<div class="mu" style="margin-top:6px">Mercadería ' + usd(c.fob) + " + flete " + usd(c.flete) + " (" + c.kg + " kg" + (c.m3 ? ", " + c.m3 + " m³" : "") + ") + manejo " + usd(c.handling) + " + impuestos " + c.impuestosPct + "% " + usd(c.impuestos) + " + honorarios " + usd(c.honorarios) + " + despachante " + usd(c.despachante) + (c.gastosFijos ? " + gastos fijos de barco " + usd(c.gastosFijos) : "") + "</div>" +
    (c.aviso ? '<div class="nota">' + esc(c.aviso) + "</div>" : "") + ((c.avisos || []).length ? '<div class="nota">' + esc(c.avisos.join("; ")) + "</div>" : "") +
    '<div class="acc"><button class="b" data-copiar="' + esc(c.texto || "") + '">Copiar resumen</button></div>';
}
function cotPintarFilas() { $("#cotFilas").innerHTML = COT_IT.map(function (i, n) { return cotFilaHtml(i, n); }).join(""); }
function cotCalcular() {
  var its = COT_IT.filter(function (i) { return +i.cantidad > 0; });
  if (!its.length) { $("#cotRes").className = "mu"; $("#cotRes").textContent = "Cargá cantidad, precio FOB por unidad y peso por unidad."; return; }
  api("cotizar", { accion: "calcular", items: its, via: COT_VIA }).then(function (c) { $("#cotRes").className = ""; $("#cotRes").innerHTML = cotResHtml(c); });
}
$("#cotFilas").addEventListener("input", function (e) { var k = e.target.dataset.k; if (!k) return; COT_IT[e.target.closest("[data-n]").dataset.n][k] = e.target.value; clearTimeout(COT_T); COT_T = setTimeout(cotCalcular, 450); });
$("#cotMas").onclick = function () { COT_IT.push({ nombre: "", cantidad: "", fob: "", peso: "", volumen: "" }); cotPintarFilas(); };
$("#cotVia").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; COT_VIA = b.dataset.via; [].forEach.call($("#cotVia").children, function (x) { x.classList.toggle("on", x === b); }); cotCalcular(); });
$("#cotLeer").onclick = function () { api("cotizar", { accion: "links", texto: $("#cotLinks").value, cantidad: $("#cotCant").value }).then(function (r) { if (r.error) return toast(r.error); $("#cotLinks").value = ""; toast(r.anotados + " link(s) en la cola"); cargarCot(); }); };
var COT_D = null;
function cargarCot() {
  if (!$("#cotFilas").children.length) cotPintarFilas();
  api("cotizar").then(function (d) {
    COT_D = d; var c = d.cfg || {}, pc = d.pc, est = [];
    est.push('<span class="pill ' + (c.origen === "web" ? "ok" : "warn") + '">Valores: ' + (c.origen === "web" ? "los de tu web" : "de respaldo (no pude leer la web)") + " · flete " + c.fleteKg + " USD/kg · impuestos " + c.impuestosPct + "% · honorarios " + c.honorariosPct + "% (mín " + c.honorariosMin + ", tope " + c.honorariosTope + ") · dólar " + (c.dolar || "-") + "</span>");
    var fresco = pc && Date.now() - pc.ts < 20 * 60e3;
    est.push('<span class="pill ' + (fresco && pc.estado === "leyendo" ? "ok" : "warn") + '">Lector de la PC: ' + (pc ? esc(pc.estado) + " · " + haceT(pc.ts) + (pc.detalle ? " · " + esc(pc.detalle) : "") : "nunca se conectó (abrí cotizar_links.bat)") + "</span>");
    $("#cotEst").innerHTML = est.join("");
    $("#cotN").textContent = (d.lista || []).length;
    $("#cotLista").innerHTML = (d.lista || []).map(function (x) {
      var cab = '<div class="top">' + (x.conv ? '<span class="tel" data-tel="' + esc(x.conv) + '">' + telFmt(x.conv) + "</span>" : '<span class="tag">pegado a mano</span>') + (x.nombre ? "<b>" + esc(x.nombre) + "</b>" : "") + '<span class="mu">' + fechaHoraM(x.ts) + "</span>" + (x.estado === "lista" ? '<span class="tag" style="color:var(--ok)">lista</span>' : '<span class="tag" style="color:var(--warn)">falta un dato</span>') + "</div>";
      var cuerpo = x.estado === "lista" ? cotResHtml(Object.assign({ texto: x.texto }, x.detalle)) : '<div class="nota"><b>Falta:</b> ' + esc(x.falta || "") + "</div>";
      var edit = '<details style="margin-top:8px"><summary class="mu">Corregir o completar datos</summary>' + (x.items || []).map(function (i, n) { return cotFilaHtml(i, n) + (i.link ? '<div class="link"><a href="' + esc(i.link) + '" target="_blank" rel="noopener">' + esc(i.link.slice(0, 90)) + "</a>" + ((i.tramos || []).length ? " · precios: " + i.tramos.map(function (t) { return t.desde + "+ USD " + t.precio; }).join(", ") : "") + "</div>" : ""); }).join("") + '<div class="acc"><button class="b p" data-cotok="' + esc(x.id) + '">Recalcular</button><button class="b x" data-cotdel="' + esc(x.id) + '">Borrar</button></div></details>';
      return '<div class="card" data-cot="' + esc(x.id) + '">' + cab + cuerpo + edit + "</div>";
    }).join("") || '<div class="mu">Todavía no hay ninguna. Aparecen solas cuando un cliente manda un link de Alibaba y tu PC lo lee.</div>';
    $("#cotColaN").textContent = (d.cola || []).length;
    $("#cotCola").innerHTML = (d.cola || []).map(function (q) { return '<div class="card"><div class="top">' + (q.conv ? '<span class="tel" data-tel="' + esc(q.conv) + '">' + telFmt(q.conv) + "</span>" : '<span class="tag">pegado a mano</span>') + '<span class="mu">' + fechaHoraM(q.ts) + " · " + (q.estado === "fallo" ? "no se pudo leer" : q.intentos ? q.intentos + " intento(s)" : "esperando a la PC") + (q.error ? " · " + esc(q.error) : "") + '</span></div><div class="link"><a href="' + esc(q.link) + '" target="_blank" rel="noopener">' + esc(q.link.slice(0, 110)) + '</a></div><div class="acc">' + (q.estado === "fallo" ? '<button class="b" data-cotre="' + esc(q.clave) + '">Reintentar</button>' : "") + '<button class="b x" data-cotq="' + esc(q.clave) + '">Quitar</button></div></div>'; }).join("") || '<div class="mu">Ningún link esperando.</div>';
  });
}
$("#cotLista").addEventListener("click", function (e) {
  var ok = e.target.closest("[data-cotok]"), del = e.target.closest("[data-cotdel]");
  if (del) { if (confirm("¿Borrar esta cotización?")) api("cotizar", { accion: "borrar", id: del.dataset.cotdel }).then(cargarCot); return; }
  if (!ok) return; var card = ok.closest("[data-cot]"), items = [];
  [].forEach.call(card.querySelectorAll("details [data-n]"), function (f) { var o = {}; [].forEach.call(f.querySelectorAll("[data-k]"), function (i) { o[i.dataset.k] = i.value; }); items.push(o); });
  api("cotizar", { accion: "completar", id: ok.dataset.cotok, items: items }).then(function (r) { toast(r.ok ? "Recalculada" : "Todavía falta un dato"); cargarCot(); });
});
$("#cotCola").addEventListener("click", function (e) { var q = e.target.closest("[data-cotq]"), re = e.target.closest("[data-cotre]"); if (q) api("cotizar", { accion: "quitar_link", clave: q.dataset.cotq }).then(cargarCot); if (re) api("cotizar", { accion: "reintentar", clave: re.dataset.cotre }).then(cargarCot); });

// ---- Mesa de agentes
var MESA = null, MESA_HILO = [];
function cargarMesa() { api("mesa").then(function (d) { MESA = d; pintarMesa(d); }).catch(function () {}); cargarCont(); }
// ---- Lo que hay que publicar (contenido.js, guardado en el KV del worker; copia en este navegador por si el servidor no responde)
var CONT_S = 0, CONT_C = "", CONT = null, CONT_DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
function contSumar(d, n) { return new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10); }
function contHoy() { return new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); }
function contLunes(d) { var w = (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7; return contSumar(d, -w); }
function cargarCont() {
  var desde = contSumar(contLunes(contHoy()), 7 * CONT_S), k = "cont:" + desde;
  api("contenido?desde=" + desde + "&hasta=" + contSumar(desde, 6)).then(function (d) { if (d.error) throw d; try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) {} pintarCont(d); })
    .catch(function () { var c = null; try { c = JSON.parse(localStorage.getItem(k) || "null"); } catch (e) {} if (c) { pintarCont(c); $("#contVid").textContent = "El servidor no respondió: muestro la última copia guardada en este navegador."; } else $("#contLista").textContent = "No pude leer el plan."; });
}
function pintarCont(d) {
  CONT = d; var hoy = d.hoy || contHoy();
  var it = d.items.filter(function (x) { return !CONT_C || x.cuenta === CONT_C; });
  var vids = (d.videos || []).filter(function (v) { return !CONT_C || v.cuenta === CONT_C; });
  $("#contVid").innerHTML = vids.length ? "Videos terminados sin publicar (pestañas Videos): <b>" + vids.map(function (v) { return esc(v.codigo + (v.titulo ? " · " + v.titulo : "")) + " (" + v.cuenta + ")"; }).join(", ") + "</b>" : "";
  $("#contConf").hidden = !d.items.some(function (x) { return x.propuesta; });
  var dias = []; for (var i = 0; i < 7; i++) dias.push(contSumar(d.desde, i));
  $("#contLista").className = "";
  $("#contLista").innerHTML = '<div class="tw"><table><tr><th>Día</th><th class="txt">Qué se publica</th></tr>' + dias.map(function (dia) {
    var del = it.filter(function (x) { return x.dia === dia; }), f = new Date(dia + "T12:00:00Z");
    var cab = CONT_DIAS[f.getUTCDay()] + " " + f.getUTCDate() + "/" + (f.getUTCMonth() + 1) + (dia === hoy ? ' <span class="tag" style="background:var(--ac);color:#fff">hoy</span>' : "");
    return '<tr' + (dia < hoy ? ' style="opacity:.55"' : "") + '><td style="vertical-align:top">' + cab + '</td><td class="txt" style="white-space:normal;text-align:left">' + (del.map(function (x) {
      return '<div class="contIt" data-id="' + esc(x.id) + '" style="display:flex;gap:8px;align-items:baseline;margin:3px 0"><input type="checkbox" data-hecho' + (x.estado === "hecho" ? " checked" : "") + ' style="width:auto"><span' + (x.estado === "hecho" ? ' style="text-decoration:line-through;color:var(--mu)"' : "") + '><span class="tag">' + (CONT_C ? "" : (x.cuenta === "moda" ? "Moda · " : "Principal · ")) + x.tipo + " " + x.n + (x.hora ? " · " + esc(x.hora) : "") + "</span> " + esc(x.tema) + (x.palabra ? ' <b>' + esc(x.palabra) + "</b>" : "") + (x.detalle ? ' <span class="mu">— ' + esc(x.detalle) + "</span>" : "") + (x.propuesta ? ' <span class="tag" style="color:var(--warn)">propuesta</span>' : "") + '</span><span style="margin-left:auto;white-space:nowrap"><button class="b" data-ed style="padding:2px 8px">Editar</button> <button class="b x" data-del style="padding:2px 8px">✕</button></span></div>';
    }).join("") || '<span class="mu">—</span>') + "</td></tr>";
  }).join("") + "</table></div>";
}
$("#contSem").addEventListener("click", function (e) { var b = e.target.closest("[data-s]"); if (!b) return; CONT_S = +b.dataset.s; [].forEach.call(this.children, function (x) { x.classList.toggle("on", x === b); }); cargarCont(); });
$("#contCta").addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (!b) return; CONT_C = b.dataset.c; [].forEach.call(this.children, function (x) { x.classList.toggle("on", x === b); }); if (CONT) pintarCont(CONT); });
function contRes(r) { if (r && r.errores && r.errores.length) toast(r.errores[0]); else if (r && r.error) toast(r.error); cargarCont(); }
$("#contLista").addEventListener("change", function (e) { var c = e.target.closest("[data-hecho]"); if (!c) return; api("contenido", { accion: "estado", id: c.closest("[data-id]").dataset.id, estado: c.checked ? "hecho" : "pendiente" }).then(contRes); });
$("#contLista").addEventListener("click", function (e) {
  var row = e.target.closest("[data-id]"); if (!row) return; var id = row.dataset.id;
  if (e.target.closest("[data-del]")) { if (confirm("¿Sacar esto del plan?")) api("contenido", { accion: "borrar", id: id }).then(contRes); return; }
  if (e.target.closest("[data-ed]")) { var x = CONT.items.filter(function (y) { return y.id === id; })[0]; if (x) contAbrir(x); }
});
var CONT_ED = null;
function contAbrir(x) {
  CONT_ED = x ? x.id : null; x = x || { dia: CONT_S ? contSumar(contLunes(contHoy()), 7) : contHoy(), cuenta: CONT_C || "principal", tipo: "historia", n: "", tema: "", palabra: "", hora: "", detalle: "" };
  $("#cfDia").value = x.dia; $("#cfCta").value = x.cuenta; $("#cfTipo").value = x.tipo; $("#cfN").value = x.n; $("#cfTema").value = x.tema || ""; $("#cfPal").value = x.palabra || ""; $("#cfHora").value = x.hora || ""; $("#cfDet").value = x.detalle || "";
  $("#contForm").hidden = false;
}
$("#contMas").onclick = function () { contAbrir(null); };
$("#cfCancelar").onclick = function () { $("#contForm").hidden = true; };
$("#cfGuardar").onclick = function () {
  var it = { dia: $("#cfDia").value, cuenta: $("#cfCta").value, tipo: $("#cfTipo").value, n: +$("#cfN").value || 1, tema: $("#cfTema").value, palabra: $("#cfPal").value, hora: $("#cfHora").value, detalle: $("#cfDet").value, propuesta: false };
  if (CONT_ED) it.id = CONT_ED;
  api("contenido", { accion: "guardar", items: [it] }).then(function (r) { if (r.ok) $("#contForm").hidden = true; contRes(r); });
};
$("#contConf").onclick = function () { api("contenido", { accion: "confirmar", semana: CONT.desde }).then(function (r) { toast("Propuesta confirmada"); contRes(r); }); };
function fechaHoraM(ts) { return ts ? new Date(ts).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "-"; }
var CAND_ESTADO = { ganador: ["ok", "Ganador"], no_da: ["warn", "No da el margen"], falta_dato: ["warn", "Falta un dato"], buscando: ["", "Buscando en 1688"], sin_proveedor: ["warn", "Sin proveedor en 1688"], en_cola: ["", "Pasa ML · en cola para 1688"], observando: ["", "Observando"] };
function cargarCandidatos() { api("mesa?cand=1").then(pintarCandidatos).catch(function () { var e = $("#candEstado"); if (e) e.textContent = "No pude cargar los candidatos."; }); }
function pintarCandidatos(d) {
  d = d || {}; var r = d.resumen || {}, l = $("#candLista"); $("#candN").textContent = r.ganadores || 0;
  $("#candEstado").textContent = (r.observados || 0) + " búsquedas observadas · " + (r.pasan_ml || 0) + " pasan Mercado Libre · " + (r.buscando || 0) + " buscando en 1688 · " + (r.semanas_con_datos || 0) + " semana(s) con datos" + (d.descartados ? " · " + d.descartados + " descartadas" : "");
  var chk = function (k) { return '<div class="mu">' + (k.ok === true ? "✅" : k.ok === false ? "❌" : "⏳") + " " + esc(k.texto) + "</div>"; };
  l.innerHTML = (d.items || []).map(function (x) {
    var e = CAND_ESTADO[x.estado] || ["", x.estado], c = x.china || {}, m = c.cuenta || {}, p = c.mejor;
    var ml = (x.top || []).map(function (t) { return t.url ? '<a href="' + esc(t.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t.titulo) + "</a>" : esc(t.titulo); }).join(" · ");
    var china = p ? '<div class="mu" style="margin-top:6px"><b>1688:</b> <a href="' + esc(p.link) + '" target="_blank" rel="noopener noreferrer">' + esc(p.titulo) + "</a> · USD " + p.fob_usd + " FOB · mín " + (p.minimo || "?") + (m.ok ? " · lote " + m.cantidad + " u = USD " + plata(m.inversion_usd) + " puesto (USD " + m.unitario_usd + "/u)" : "") + "</div>" : "";
    return '<div class="card"><div class="top"><b>' + esc(x.palabra) + '</b><span class="pill ' + e[0] + '">' + e[1] + '</span><span class="tag">puntaje ' + x.puntaje + "</span>" + (m.ok ? '<span class="tag">margen ' + Math.round(m.margen * 100) + "%</span>" : "") + '<span class="mu">' + esc(x.categoria || "") + "</span></div>" +
      (x.checks || []).concat(c.checks || []).map(chk).join("") + (ml ? '<div class="mu" style="margin-top:6px"><b>En ML:</b> ' + ml + "</div>" : "") + china +
      '<div class="acc"><button class="b v" data-mlestado="interesa" data-mlclave="' + esc(x.clave) + '">Me interesa</button><button class="b x" data-mlestado="descartada" data-mlclave="' + esc(x.clave) + '">Descartar 30 días</button></div></div>';
  }).join("") || '<div class="vacio">Todavía no hay candidatos: hacen falta lecturas de la PC en al menos ' + ((d.umbrales || {}).semanas || 3) + " semanas distintas.</div>";
}
$("#candCorrer").onclick = function () { $("#candEstado").textContent = "Corriendo…"; api("mesa", { accion: "cand_correr" }).then(function (r) { toast(r.lanzadas && r.lanzadas.length ? "Buscando en 1688: " + r.lanzadas.join(", ") : "No hay candidatos nuevos para buscar hoy"); cargarCandidatos(); }); };
$("#candLista").addEventListener("click", function (e) { var b = e.target.closest("[data-mlestado]"); if (!b) return; api("mesa", { accion: "ml_feedback", clave: b.dataset.mlclave, estado: b.dataset.mlestado, nota: "" }).then(function (r) { toast(r.ok ? "Señal guardada" : "No pude guardar"); cargarCandidatos(); }); });
function cargarMLApi() {
  api("mesa?mlapi=1").then(function (d) {
    var u = d.ultima || {}, h = "";
    if (d.falta && d.falta.length) h = '<b>Falta crear la app gratis de Mercado Libre.</b><div class="mu">1) Entrá a developers.mercadolibre.com.ar → Mis aplicaciones → Crear aplicación. 2) En "URI de redirect" pegá: <code>' + esc(d.redireccion) + '</code>. 3) Permisos: lectura. 4) Copiá el App ID y la Clave secreta a Cloudflare → Variables: ML_APP_ID y ML_SECRET. 5) Volvé acá y tocá Conectar.</div>';
    else if (!d.conectado) h = '<b>App lista, falta conectar tu cuenta.</b><div class="acc"><a class="b p" href="' + esc(d.url_conectar) + '" target="_blank" rel="noopener">Conectar Mercado Libre</a></div>';
    else h = '<span class="pill ok">Conectado' + (d.usuario ? " · " + esc(d.usuario) : "") + '</span> <span class="mu">Lee solo todos los días a las 7:00 (tendencias por categoría y listados, sin navegador).' + (u.ts ? " Última: " + new Date(u.ts).toLocaleString("es-AR") + " · " + (u.trends || 0) + " tendencias · " + (u.busquedas || 0) + " listados" + (d.en_cola ? " · " + d.en_cola + " en cola" : "") : "") + (u.error ? " · ⚠️ " + esc(u.error) : "") + ((u.errores || []).length ? " · errores: " + esc(u.errores.join(" | ")) : "") + '</span><div class="acc"><button class="b" id="mlApiCorrer">Leer ahora</button><a class="b" href="' + esc(d.url_conectar) + '" target="_blank" rel="noopener">Reconectar</a></div>';
    $("#mlApi").innerHTML = h;
    var b = $("#mlApiCorrer"); if (b) b.onclick = function () { b.textContent = "Leyendo…"; api("mesa", { accion: "mlapi_correr" }).then(function (r) { toast(r.ok ? "Leídas " + (r.hechas || 0) + " · sigue sola en segundo plano" : "No pude: " + (r.motivo || "")); cargarMLApi(); }); };
  }).catch(function () { $("#mlApi").innerHTML = '<div class="mu">No pude ver el estado de la conexión.</div>'; });
}
var TEND_P = "dia";
function cargarTendencias(p) {
  TEND_P = p || TEND_P; document.querySelectorAll("[data-tend]").forEach(function (b) { b.className = "b" + (b.dataset.tend === TEND_P ? " p" : ""); });
  $("#tendEstado").textContent = "Cargando…";
  api("mesa?tend=" + TEND_P).then(function (d) {
    var u = d.ultima, l = $("#tendLista"), f = d.fuentes || {};
    $("#tendEstado").textContent = (u ? "Última lectura de la PC: " + new Date(u.ts).toLocaleString("es-AR") + (u.aviso ? " · " + u.aviso : "") : "La PC todavía no mandó datos de Google") + " · " + (f.google_curvas || 0) + " curvas de Google · " + (f.google_aumento || 0) + " búsquedas en aumento";
    var t = d.textos || {};
    var copiar = function (id, txt, rotulo) { return txt ? '<div class="card"><div class="top"><b>' + rotulo + '</b><button class="b v" data-copiar="' + id + '">Copiar</button></div><pre id="' + id + '" style="white-space:pre-wrap;font:inherit;margin:6px 0 0">' + esc(txt) + "</pre></div>" : ""; };
    l.innerHTML = (d.lista || []).map(function (x, i) {
      return '<div class="card"><div class="top"><b>' + (i + 1) + ". " + esc(x.palabra) + '</b><span class="tag">puntaje ' + x.puntaje + "</span>" + (x.cruce ? '<span class="pill ok">Google + Mercado Libre</span>' : "") + (x.poco_volumen ? '<span class="pill warn">poco volumen</span>' : "") + "</div>" +
        (x.motivos || []).map(function (m) { return '<div class="mu">• ' + esc(m) + "</div>"; }).join("") +
        '<div class="acc"><button class="b v" data-mlestado="interesa" data-mlclave="' + esc(x.clave) + '">Me interesa</button><button class="b x" data-mlestado="descartada" data-mlclave="' + esc(x.clave) + '">Descartar 30 días</button></div></div>';
    }).join("") + copiar("tendWa", t.whatsapp, "Texto para los grupos de WhatsApp") + copiar("tendIg", t.instagram, "Texto para Instagram") || '<div class="vacio">Sin tendencias para este período todavía. Hace falta que corra tendencias_ml.bat en la PC.</div>';
  }).catch(function () { $("#tendEstado").textContent = "No pude cargar las tendencias."; });
}
document.querySelectorAll("[data-tend]").forEach(function (b) { b.onclick = function () { cargarTendencias(b.dataset.tend); }; });
$("#tendLista").addEventListener("click", function (e) {
  var c = e.target.closest("[data-copiar]"); if (c) { var t = $("#" + c.dataset.copiar).textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Copiado"); }, function () { toast("No pude copiar: seleccioná el texto"); }); return; }
  var b = e.target.closest("[data-mlestado]"); if (!b) return; api("mesa", { accion: "ml_feedback", clave: b.dataset.mlclave, estado: b.dataset.mlestado, nota: "" }).then(function (r) { toast(r.ok ? "Señal guardada" : "No pude guardar"); cargarTendencias(); });
});
function cargarMercadoLibre() {
  cargarMLApi();
  cargarTendencias();
  cargarCandidatos();
  var estado = $("#mlEstado"); if (estado) estado.textContent = "Actualizando…";
  api("mesa?ml=1").then(pintarMercadoLibre).catch(function () { if (estado) estado.textContent = "No pude cargar las tendencias."; });
}
function pintarMercadoLibre(ml) {
  ml = ml || {}; var estado = $("#mlEstado"), lista = $("#mlLista");
  if (estado) estado.textContent = ml.actualizado ? "Última lectura: " + fechaHoraM(ml.actualizado) + " · " + (ml.cantidad_dias || 0) + " día(s) con datos" : "Todavía no hay datos guardados. Ejecutá tendencias_ml.bat en la computadora lectora.";
  var secciones = [["dia", "Lectura más reciente · hasta 1 producto"], ["semana", "Repetidos en 7 días · hasta 3 productos"], ["mes", "Repetidos en 30 días · hasta 5 productos"]];
  function tarjetas(items) { return (items || []).map(function (x) {
    var p = (x.top || []).find(function (z) { return z.titulo && z.url; }) || (x.top || []).find(function (z) { return z.titulo; });
    var tituloPub = p && p.url ? '<a href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer" style="color:var(--ac);font-weight:700">' + esc(p.titulo) + '</a>' : (p ? esc(p.titulo) : "");
    var pub = p ? '<div class="mu" style="margin-top:6px">Publicación encontrada' + (x.publicacion_ts ? ' · referencia del ' + fechaHoraM(x.publicacion_ts) : '') + ': ' + tituloPub + (p.precio ? ' · $' + plata(p.precio) : "") + (p.vendidos ? ' · contador visible: ' + esc(p.vendidos) : "") + '</div>' : "";
    var puesto = x.rank_promedio == null ? "Puesto no disponible en la lectura" : "Puesto promedio en tendencias: #" + x.rank_promedio;
    var criterios = x.criterios && x.criterios.length ? ' · tipo de señal: ' + esc(x.criterios.join(", ")) : "";
    return '<div class="card"><div class="top"><b>' + esc(x.palabra) + '</b><span class="tag">' + x.dias + ' día(s) observado(s)</span><span class="tag">' + esc(x.confianza) + '</span><span class="mu">' + esc(x.categoria || "Mercado Libre") + '</span></div><div class="mu">' + puesto + criterios + (x.resultados ? ' · ' + plata(x.resultados) + ' publicaciones' : "") + (x.precio_min && x.precio_max ? ' · rango $' + plata(x.precio_min) + '–$' + plata(x.precio_max) : "") + '</div>' + pub + (x.nota ? '<div class="mu">Resultado que anotaste: ' + esc(x.nota) + '</div>' : '') + '<div class="acc"><button class="b v" data-mlestado="interesa" data-mlclave="' + esc(x.clave) + '">Me interesa</button><button class="b" data-mlestado="probado" data-mlclave="' + esc(x.clave) + '">Ya lo probé</button><button class="b x" data-mlestado="descartada" data-mlclave="' + esc(x.clave) + '">Descartar 30 días</button></div></div>';
  }).join("") || '<div class="vacio">No hay productos con publicaciones y precios verificables para este período.</div>'; }
  if (lista) lista.innerHTML = secciones.map(function (s) { return '<h2>' + s[1] + '</h2>' + tarjetas(ml[s[0]]); }).join("");
}
$("#mlActualizar").onclick = cargarMercadoLibre;
function pintarMesa(d) {
  var est = [], u = d.ultima;
  est.push('<span class="pill ' + (u ? "ok" : "warn") + '">' + (u ? "Última corrida " + fechaHoraM(u.ts) + " (" + esc(u.motivo) + ")" : "Todavía no corrió") + "</span>");
  est.push('<span class="pill">Corre sola 06:10, 13:30 y 20:30 · te avisa por WhatsApp</span>');
  var vr = d.virales || {}, vu = vr.ultimo;
  est.push('<span class="pill ' + ((vr.lista || []).length ? "ok" : "warn") + '">Virales de otros: ' + ((vr.lista || []).length ? (vr.lista.length + " guardados · leído " + fechaHoraM(vu && vu.ts)) : (vr.leyendo ? "leyendo…" : "sin lectura todavía")) + "</span>");
  $("#mesaEst").innerHTML = est.join("");
  var it = d.informes.integrador, dt = (it && it.datos) || {};
  $("#mesaLecTxt").className = dt.lectura ? "cons" : "cons mu"; $("#mesaLecTxt").textContent = dt.lectura || "Todavía no hay lectura. Tocá Correr ahora.";
  $("#mesaDec").innerHTML = (dt.decisiones || []).map(function (x, i) { return '<div class="nota"><b>' + (i + 1) + ". " + esc(x.que) + '</b> <span class="mu">(' + esc(x.quien) + ')</span><div class="mu">' + esc(x.por_que) + "</div></div>"; }).join("");
  $("#mesaRumbo").innerHTML = dt.cambio_rumbo ? '<div class="nota" style="background:color-mix(in srgb,var(--bad) 12%,var(--card))"><b>Cambio de rumbo:</b> ' + esc(dt.cambio_rumbo) + "</div>" : "";
  var ids = d.ideas || [], NOMI = { whatsapp: "WhatsApp", redes: "Redes", productos: "Productos", web: "Web" };
  $("#mesaIdeasN").textContent = ids.filter(function (i) { return i.estado === "nueva"; }).length;
  $("#mesaIdeas").innerHTML = ids.map(function (i) { return '<div class="card" data-idea="' + esc(i.id) + '"><div class="top"><span class="tag">' + esc(NOMI[i.agente] || i.agente) + '</span><span class="mu">' + fechaHoraM(i.ts) + "</span>" + (i.estado === "util" ? '<span class="tag" style="color:var(--ok)">me sirve</span>' : "") + '</div><div class="que">' + esc(i.texto) + '</div><div class="acc">' + (i.estado === "util" ? "" : '<button class="b v" data-e="util">Me sirve</button>') + '<button class="b" data-e="hecha">Ya lo hice</button><button class="b x" data-e="descartada">No sirve</button><button class="b" data-e="preguntar">Preguntarle más</button></div></div>'; }).join("") || '<div class="mu">Todavía no hay ideas. Aparecen después de la próxima corrida.</div>';
  var vs = (d.hechos && d.hechos.ventas_sin_cargar) || [];
  $("#mesaVentasN").textContent = vs.length;
  $("#mesaVentas").innerHTML = vs.map(function (v) { return '<div class="card" data-conv="' + esc(v.conv) + '"><div class="top"><span class="tel" data-tel="' + esc(v.conv) + '">' + telFmt(v.conv) + "</span><b>" + esc(v.nombre) + '</b><span class="mu">' + esc(v.producto || "") + " · " + esc(v.fecha) + "</span>" + (v.usd ? '<span class="tag">~USD ' + plata(v.usd) + "</span>" : "") + "</div>" + (v.evidencia ? '<div class="ult">Señal: "' + esc(v.evidencia) + '"</div>' : "") + '<div class="acc"><button class="b v" data-a="vendido">Sí, fue venta</button><button class="b x" data-ventano="1">No fue venta</button></div></div>'; }).join("") +
    ((d.hechos && d.hechos.movimientos || []).length ? '<div class="mu" style="margin-top:6px">Pagos de clientes que ya habían comprado (no se cuentan como venta nueva): ' + d.hechos.movimientos.map(function (m) { return esc(m.nombre) + " " + esc(m.fecha); }).join(" · ") + "</div>" : "") || '<div class="mu">Ninguna señal de pago nueva.</div>';
  var db = d.informes.debate, dd = (db && db.datos) || {}, NOM = { whatsapp: "WhatsApp", redes: "Redes", productos: "Productos", web: "Web", critico: "Crítico", todos: "todos" }, COL = { whatsapp: "var(--c-consulta)", redes: "var(--c-venta)", productos: "var(--c-cotizar)", web: "var(--c-llamar)", critico: "var(--bad)" };
  var lista3 = function (t, l) { return (l || []).length ? "<div><b>" + t + "</b><ul>" + l.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" : ""; };
  $("#mesaDebate").innerHTML = (dd.turnos || []).length ? '<div class="mu">' + fechaHoraM(db.ts) + "</div>" + dd.turnos.map(function (t) { return '<div class="turno" style="--k:' + (COL[t.agente] || "var(--mu)") + '"><div class="av">' + esc(NOM[t.agente] || t.agente) + (t.a && t.a !== "todos" ? '<div class="mu" style="font-weight:500;text-transform:none">a ' + esc(NOM[t.a] || t.a) + "</div>" : "") + '</div><div class="tx">' + esc(t.texto) + "</div></div>"; }).join("") +
    '<div class="tri">' + lista3("Acuerdos", dd.acuerdos) + lista3("Desacuerdos abiertos", dd.desacuerdos) + lista3("Falta medir", dd.falta_medir) + "</div>" : '<div class="mu">Todavía no hubo discusión. Aparece en la próxima corrida.</div>';
  if (document.activeElement !== $("#virHash") && document.activeElement !== $("#virPerf")) { $("#virHash").value = ((vr.fuentes || {}).hashtags || []).join(", "); $("#virPerf").value = ((vr.fuentes || {}).perfiles || []).join(", "); }
  $("#virEst").textContent = vr.leyendo ? "Leyendo… tarda unos minutos, recargá después." : vu ? ("Última lectura " + fechaHoraM(vu.ts) + (vu.error ? " · " + vu.error : vu.estado && vu.estado !== "SUCCEEDED" ? " · " + vu.estado : "") + (vu.guardados != null ? " · " + vu.guardados + " guardados" : "")) : "";
  $("#mesaVir").innerHTML = (vr.lista || []).map(function (v) { var x = v.seguidores ? Math.round(v.vistas / v.seguidores) : 0; return '<div class="card"><div class="top"><a href="' + esc(v.link) + '" target="_blank" rel="noopener">@' + esc(v.autor) + '</a><span class="tag">' + plata(v.vistas) + " vistas</span>" + (x >= 2 ? '<span class="tag">' + x + "x sus seguidores</span>" : "") + '<span class="mu">' + new Date(v.ts).toLocaleDateString("es-AR") + " · " + esc(v.fuente || "") + '</span></div><div class="que">' + esc(v.texto) + "</div>" + (v.guion ? '<div class="ult">Dice: ' + esc(v.guion) + "</div>" : "") + '<div class="mu">' + plata(v.guardados) + " guardados · " + plata(v.compartidos) + " compartidos</div></div>"; }).join("") || '<div class="mu">Todavía no hay videos leídos. Tocá Leer ahora (usa el lector de Apify del buscador, dentro del tope mensual).</div>';
  var hip = d.hipotesis || [], act = hip.filter(function (h) { return h.estado === "activa"; });
  $("#mesaHipN").textContent = act.length;
  var est2 = { activa: "en curso", cumplida: "cumplida", fallida: "fallida", sin_datos: "sin datos suficientes", descartada: "descartada" };
  $("#mesaHip").innerHTML = hip.length ? "<table><tr><th>Hipótesis</th><th>Acción</th><th>Métrica</th><th>Base</th><th>Hoy</th><th>Meta</th><th>Vence</th><th>Estado</th><th></th></tr>" + hip.map(function (h) {
    return '<tr><td style="white-space:normal;min-width:180px">' + esc(h.texto) + '<div class="mu">' + esc(h.agente) + " · " + esc(h.dia) + '</div></td><td style="white-space:normal;min-width:160px">' + esc(h.accion) + "</td><td>" + esc((d.metricas || {})[h.metrica] || h.metrica) + "</td><td>" + (h.base == null ? "-" : h.base) + "</td><td>" + (h.actual == null ? "-" : h.actual) + "</td><td>" + h.meta + "</td><td>" + esc(h.vence) + "</td><td>" + (est2[h.estado] || esc(h.estado)) + (h.resultado ? '<div class="mu">' + esc(h.resultado) + "</div>" : "") + "</td><td>" + (h.estado === "activa" ? '<button class="b x" data-hip="' + esc(h.id) + '">Descartar</button>' : "") + "</td></tr>";
  }).join("") + "</table>" : '<div class="mu">Todavía no hay hipótesis.</div>';
  var nombres = { whatsapp: "Agente de WhatsApp", redes: "Agente de Redes", productos: "Agente de Productos", web: "Agente de la Web" };
  $("#mesaAg").innerHTML = ["whatsapp", "redes", "productos", "web"].map(function (k) {
    var inf = d.informes[k]; if (!inf) return '<div class="card"><b>' + nombres[k] + '</b><div class="mu">' + (k === "web" ? "Sin informe todavía: corre con cada foto nueva de PostHog (cada 14 días)." : "Sin informe todavía.") + '</div></div>';
    var x = inf.datos || {};
    return '<details class="card"><summary><b>' + nombres[k] + '</b> <span class="mu">' + fechaHoraM(inf.ts) + '</span><div class="que">' + esc(x.resumen || inf.texto || "") + "</div></summary>" +
      (x.hallazgos || []).map(function (h) { return '<div class="nota"><b>' + esc(h.titulo) + "</b>: " + esc(h.detalle) + ' <span class="mu">' + esc(h.evidencia) + "</span></div>"; }).join("") +
      ((x.ideas || []).length ? '<div class="mu" style="margin-top:8px"><b>Ideas:</b><ul>' + x.ideas.map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("") + "</ul></div>" : "") +
      ((x.para_manuel || []).length ? '<div class="mu"><b>Para Manuel:</b><ul>' + x.para_manuel.map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("") + "</ul></div>" : "") +
      ((x.plan || []).length ? '<div style="margin-top:8px"><b>Qué hacer:</b><ol>' + x.plan.map(function (p) { return "<li><b>" + esc(p.accion) + "</b>" + (p.quien ? ' <span class="mu">(' + esc(p.quien) + ")</span>" : "") + '<div class="mu">' + esc(p.por_que) + "</div></li>"; }).join("") + "</ol></div>" : "") +
      (x.como_seguir ? '<div class="nota" style="white-space:pre-line"><b>Cómo seguir:</b> ' + esc(x.como_seguir) + "</div>" : "") + "</details>";
  }).join("");
  var h = d.hechos, kp = function (t, v, s) { return '<div class="card"><div class="kp">' + t + "</div><b>" + v + "</b>" + (s ? '<div class="mu">' + s + "</div>" : "") + "</div>"; };
  var conf = h && h.embudo.ventas_confirmadas != null ? h.embudo.ventas_confirmadas : null;
  $("#mesaNum").innerHTML = h ? [
    kp("Embudo de 7 días", h.embudo.nuevos + " → " + h.embudo.cotizados + " → " + h.embudo.ventas, "chats nuevos → cotizados → ventas" + (conf != null ? " (" + conf + " confirmadas, " + (h.embudo.ventas - conf) + " sin confirmar)" : "") + ". Semana anterior: " + h.embudo_ant.nuevos + " → " + h.embudo_ant.cotizados + " → " + h.embudo_ant.ventas),
    kp("Clientes buenos entre los nuevos", h.perfiles.ab_pct + "%", "de cada 100 chats nuevos, cuántos son perfil A (revende, USD 1.000+) o B (negocio). Detalle: " + esc(JSON.stringify(h.perfiles.v7))),
    kp("Cuánto tardamos en contestar", (h.respuesta.p50 == null ? "-" : h.respuesta.p50 + " min"), "tiempo típico hasta la primera respuesta de una persona (no el bot). " + h.respuesta.mas_1h_pct + "% esperó más de 1 h y " + h.respuesta.mas_12h + " más de 12 h"),
    kp("Preguntas sin responder", h.pendientes, "clientes que preguntaron algo hace más de 24 h" + (h.esperando_total != null ? ". En total hay " + h.esperando_total + " chats donde el último mensaje es del cliente, pero el resto son gracias, ok o saludos" : "")),
    kp("Cotizaciones que quedaron en nada", h.cotizaciones.sin_resp_pct + "%", "de " + (h.cotizaciones.maduras ?? h.cotizaciones.n) + " cotizaciones de la semana que ya tuvieron 48 h para responder; " + (h.cotizaciones.recientes_sin_madurar ?? 0) + " todavía están en plazo"),
    kp("Embudo por perfil", "A/B/C", (h.perfiles.embudo || []).map(function (x) { return x.perfil + ": " + x.chats + " chats → " + x.cotizados + " cotizados → " + x.ventas + " ventas (" + x.ventas_confirmadas + " confirmadas)"; }).join(" · ") || "sin datos"),
    kp("Seguimientos que contestan", h.seguimientos.total.resp_pct + "%", "de " + h.seguimientos.total.n + " en 14 días. Plan A (oferta concreta): " + h.seguimientos.A.n + " enviados, contesta " + h.seguimientos.A.resp_pct + "%. Plan B (entender su negocio): " + h.seguimientos.B.n + " enviados, contesta " + h.seguimientos.B.resp_pct + "%." + (h.seguimientos.M && h.seguimientos.M.n ? " Mandados a mano, sin plan: " + h.seguimientos.M.n + ", contesta " + h.seguimientos.M.resp_pct + "%." : "") + (Math.min(h.seguimientos.A.n, h.seguimientos.B.n) < 15 ? " Todavía son pocos por plan para decir cuál gana." : "") + " Compraron después: " + h.seguimientos.total.compro),
    kp("Prospección que contesta", h.prospeccion.resp_pct + "%", h.prospeccion.enviados_7d + " mensajes en frío en 7 días · " + h.prospeccion.calientes_7d + " interesados"),
    kp("Chats asociados a videos", h.redes && h.redes.consultas_por_video != null ? h.redes.consultas_por_video : "-", (h.redes ? h.redes.videos_maduros : 0) + " videos con ventana completa de 48 h; asociación temporal, no prueba de que el video causó el chat. " + ((h.redes && h.redes.chats_ab_asociados) || 0) + " chats A/B, " + ((h.redes && h.redes.cotizados_asociados) || 0) + " cotizados y " + ((h.redes && h.redes.ventas_confirmadas_asociadas) || 0) + " ventas confirmadas."),
    kp("Canales que convierten", "14 días", (h.redes && h.redes.canales_14d || []).map(function (x) { return x.origen + ": " + x.chats + " chats → " + x.cotizados + " cotizados → " + x.ventas + " ventas (" + x.ventas_confirmadas + " confirmadas)"; }).join(" · ") || "sin origen registrado"),
    kp("Consultas que trae cada cupo", h.cupos.promedio_consultas == null ? "-" : h.cupos.promedio_consultas, "consultas por ese producto en las 72 h después de publicarlo en los grupos · " + (h.cupos.lista || []).length + " cupos en 14 días"),
    kp("Posibles ventas sin confirmar", (h.ventas_sin_cargar || []).length, esc((h.ventas_sin_cargar || []).map(function (v) { return v.nombre; }).join(", ")) || "confirmalas o descartalas arriba"),
    kp("Mercado Libre", h.ml ? "con datos" : "sin datos", h.ml ? "tendencias leídas desde tu PC" : "abrí tendencias_ml.bat en la PC"),
  ].join("") : '<div class="mu">Corré la mesa para ver los números.</div>';
  if (!MESA_OCUPADA) { MESA_HILO = d.chat || []; pintarMesaHilo(); }
}
var QUIEN = "mesa", NOMQ = { mesa: "Mesa", whatsapp: "WhatsApp", redes: "Redes", productos: "Productos", web: "Web" };
var SUG_BASE = { mesa: ["qué pasa que no estamos cerrando?", "qué hago hoy primero?", "en qué no están de acuerdo los agentes?"], whatsapp: ["por qué no contestan las cotizaciones?", "qué objeción aparece más?", "plan A o plan B, cuál rinde más?"], redes: ["qué grabo esta semana?", "qué video trajo consultas que compran?", "qué viral de otros conviene adaptar?"], productos: ["qué producto empujo esta semana?", "mismo cupo, antes vendió y ahora no: por qué?", "qué dejo de cotizar?"] , web: ["qué producto conviene sacar en cupo por lo que buscan en la web?", "qué categoría miran más y qué hago con eso?", "dónde se cae la gente en la tienda?"]};
function pintarSug(l) { $("#mesaSug").innerHTML = (l && l.length ? l : SUG_BASE[QUIEN]).map(function (t) { return '<button class="chip sug" data-sug="' + esc(t) + '">' + esc(t) + "</button>"; }).join(""); }
function pintarMesaHilo() {
  $("#mesaHilo").innerHTML = MESA_HILO.map(function (m) { var u = m.rol === "u";
    return '<div class="msg ' + (u ? "u" : "a") + '">' + (u ? "" : '<span class="quien">' + esc(NOMQ[m.agente] || "Mesa") + "</span>") + (m.entendi ? '<span class="ent">Entendí: ' + esc(m.entendi) + (m.consultas && m.consultas.length ? "<br>Busqué: " + esc(m.consultas.join(" · ")) : "") + "</span>" : "") + esc(m.texto) + "</div>"; }).join("");
  var h = $("#mesaHilo"); h.scrollTop = h.scrollHeight;
}
$("#mesaQuien").addEventListener("click", function (e) { var b = e.target.closest("[data-q]"); if (!b) return; QUIEN = b.dataset.q; [].forEach.call($("#mesaQuien").children, function (x) { x.classList.toggle("on", x === b); }); pintarSug(); $("#mesaQ").focus(); });
$("#mesaSug").addEventListener("click", function (e) { var b = e.target.closest("[data-sug]"); if (!b) return; $("#mesaQ").value = b.dataset.sug; preguntarMesa(); });
pintarSug();
$("#mesaCorrer").onclick = function () {
  var b = $("#mesaCorrer"); b.disabled = true; b.textContent = "Corriendo (2 a 3 min)…";
  api("mesa", { accion: "correr" }).then(function (r) { b.disabled = false; b.textContent = "Correr ahora"; toast(r.sin_ia ? "La IA no respondió (sin cupo)" : "Listo"); cargarMesa(); }).catch(function () { b.disabled = false; b.textContent = "Correr ahora"; toast("No pude correrla"); });
};
var MESA_OCUPADA = false;
function preguntarMesa() {
  var q = $("#mesaQ").value.trim(); if (!q || MESA_OCUPADA) return; $("#mesaQ").value = ""; MESA_OCUPADA = true;
  var quien = QUIEN;
  MESA_HILO.push({ rol: "u", texto: q }, { rol: "a", agente: quien, texto: "Entendiendo la pregunta y buscando los datos…" }); pintarMesaHilo();
  api("mesa", { accion: "preguntar", pregunta: q, agente: quien }).then(function (r) { MESA_OCUPADA = false; MESA_HILO[MESA_HILO.length - 1] = { rol: "a", agente: r.agente || quien, texto: r.respuesta || r.error || "No pude responder ahora.", entendi: r.entendi, consultas: r.consultas }; pintarMesaHilo(); pintarSug(r.seguir); if (r.plan) cargarCont(); })
    .catch(function () { MESA_OCUPADA = false; MESA_HILO[MESA_HILO.length - 1] = { rol: "a", agente: quien, texto: "No pude responder ahora. Probá de nuevo." }; pintarMesaHilo(); });
}
$("#mesaEnv").onclick = preguntarMesa;
$("#mesaQ").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); preguntarMesa(); } });
$("#virGuardar").onclick = function () { api("mesa", { accion: "fuentes", hashtags: $("#virHash").value, perfiles: $("#virPerf").value }).then(function (r) { toast(r.ok ? "Fuentes guardadas" : "No pude guardar"); }); };
$("#virLeer").onclick = function () { api("mesa", { accion: "fuentes", hashtags: $("#virHash").value, perfiles: $("#virPerf").value }).then(function () { return api("mesa", { accion: "virales_leer" }); }).then(function () { toast("Lectura pedida: tarda unos minutos"); $("#virEst").textContent = "Leyendo… tarda unos minutos, recargá después."; }); };
$("#mesaIdeas").addEventListener("click", function (e) { var b = e.target.closest("[data-e]"); if (!b) return; var card = b.closest("[data-idea]"), est = b.dataset.e;
  if (est === "preguntar") { $("#mesaQ").value = "Desarrollame esta idea con datos y decime cómo la hago paso a paso: " + card.querySelector(".que").textContent; window.scrollTo(0, 0); preguntarMesa(); return; }
  var nota = est === "descartada" ? (prompt("Por qué no sirve? (opcional, así no la repiten)") || "") : "";
  api("mesa", { accion: "idea", id: card.dataset.idea, estado: est, nota: nota }).then(function () { toast(est === "util" ? "Anotado: más de estas" : est === "hecha" ? "Anotado como hecho" : "Descartada"); if (est === "util") cargarMesa(); else card.remove(); }); });
$("#mlLista").addEventListener("click", function (e) { var b = e.target.closest("[data-mlestado]"); if (!b) return; var nota = b.dataset.mlestado === "probado" ? (prompt("Qué resultado tuvo? (consultas, cotizaciones, ventas o margen)") || "") : ""; api("mesa", { accion: "ml_feedback", clave: b.dataset.mlclave, estado: b.dataset.mlestado, nota: nota }).then(function (r) { toast(r.ok ? (b.dataset.mlestado === "descartada" ? "Se oculta por 30 días" : "Señal guardada") : "No pude guardar"); cargarMercadoLibre(); }); });
$("#mesaVentas").addEventListener("click", function (e) { var b = e.target.closest("[data-ventano]"); if (!b) return; var card = b.closest("[data-conv]"); api("mesa", { accion: "venta_no", conv: card.dataset.conv }).then(function () { card.remove(); toast("Listo, no se cuenta como venta"); }); });
$("#mesaHip").addEventListener("click", function (e) { var b = e.target.closest("[data-hip]"); if (!b) return; api("mesa", { accion: "hipotesis", id: b.dataset.hip, estado: "descartada" }).then(function () { toast("Descartada"); cargarMesa(); }); });

revisarLector(); setInterval(function () { if (!document.hidden) revisarLector(); }, 120000);
// ---- Medidores
var MED_D = 7;
function dur(m) { return m == null ? "—" : m < 1 ? "< 1 min" : m < 60 ? m + " min" : m < 1440 ? Math.floor(m / 60) + " h " + (m % 60) + " min" : (m / 1440).toFixed(1).replace(".", ",") + " días"; }
function tablaM(cab, filas, txt) { var cl = function (i) { return (txt || [0]).indexOf(i) >= 0 ? ' class="txt"' : ""; }; return '<div class="tw"><table><tr>' + cab.map(function (c, i) { return "<th" + cl(i) + ">" + c + "</th>"; }).join("") + "</tr>" + filas.map(function (f) { return "<tr>" + f.map(function (c, i) { return "<td" + cl(i) + ">" + (c == null ? "—" : c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>"; }
function quien(x, red) { return red === "ig" ? "@" + esc(x.nombre || "sin usuario") : '<span class="tel" data-tel="' + esc(x.conv) + '">' + telFmt(x.conv) + "</span> " + esc(x.nombre || ""); }
function tarjeta(t, v, abajo) { return '<div class="card"><div class="kp">' + t + "</div><b>" + v + "</b>" + (abajo ? '<div class="mu">' + abajo + "</div>" : "") + "</div>"; }
function bloqueResp(titulo, d, red) {
  if (!d.mensajes) return '<h2>' + titulo + '</h2><div class="card mu">Sin mensajes en el período.' + (d.error ? " Error de Instagram: " + esc(d.error) : "") + "</div>";
  var caso = function (t, x) { return x ? tarjeta(t, dur(x.min), '<div>' + quien(x, red) + '</div><div class="cita">“' + esc(x.texto) + "”</div><div>" + fechaHoraM(x.ts) + "</div>") : ""; };
  return "<h3>" + titulo + (red === "ig" && d.desde ? ' <span class="mu">(historial desde ' + fechaHoraM(d.desde) + ")</span>" : "") + '</h3><div class="eq">' +
    tarjeta("Promedio", dur(d.promedio), "en horario de 9 a 23: " + dur(d.promedioHorario) + "<br>mediana: " + dur(d.mediana) + " · " + d.respondidas + " respuestas") +
    caso("La más rápida", d.rapida) + caso("La más lenta", d.lenta) + tarjeta("Esperando ahora", d.esperando, d.sinRespuesta + " quedaron sin respuesta (+72 h)") + "</div>" +
    (d.pendientes.length ? tablaM(["Esperando", "Qué preguntó", "Hace"], d.pendientes.map(function (x) { return [quien(x, red), esc(x.texto), dur(x.min)]; }), [0, 1]) : "");
}
function cargarResp() { api("med/respuestas?d=" + MED_D).then(function (d) { $("#medResp").className = ""; $("#medResp").innerHTML = bloqueResp("WhatsApp", d.whatsapp, "wa") + bloqueResp("DMs de Instagram", d.instagram, "ig") + '<h3>DMs de TikTok</h3><div class="card mu">Sin datos: TikTok no permite leer los mensajes privados desde afuera, así que no se puede medir.</div>'; }).catch(function () { $("#medResp").textContent = "No pude leer los tiempos."; }); }
function cargarGru() { api("med/grupos?d=" + MED_D).then(function (d) {
  $("#medGru").className = "";
  $("#medGru").innerHTML = '<div class="eq">' + tarjeta("Mensajes distintos", d.enviados, d.envios + " envíos contando cada grupo") + tarjeta("Con respuesta por privado", d.contestados, "") + "</div>" +
    (d.porGrupo.length ? tablaM(["Grupo", "Mensajes"], d.porGrupo.map(function (g) { return [esc(g.grupo), g.n]; })) : '<div class="mu">No hay mensajes nuestros en grupos en el período.</div>') +
    d.mensajes.map(function (m) { return '<div class="card"><div class="mu">' + fechaHoraM(m.ts) + " · " + m.grupos.length + (m.grupos.length === 1 ? " grupo" : " grupos") + "</div><div>" + esc(m.texto) + "</div>" + (m.respuestas.length ? m.respuestas.map(function (r) { return '<div class="nota">' + quien(r, "wa") + " · " + (r.exacta ? "citó el mensaje" : "probable") + ': “' + esc(r.texto) + "”</div>"; }).join("") : '<div class="mu">Sin respuesta por privado.</div>') + "</div>"; }).join("");
}).catch(function () { $("#medGru").textContent = "No pude leer los grupos."; }); }
function cargarPub() { api("med/publicaciones").then(function (d) {
  $("#medPub").className = "";
  $("#medPub").innerHTML = '<div class="mu">Instagram leído ' + haceT(d.igLeido) + " · historias " + haceT(d.historiasLeido) + " · TikTok " + haceT(d.tiktokLeido) + ' (se lee cada 2 días). "—" = no se registraba.</div>' +
    tablaM(["Día", "Historias IG", "Reels IG", "TikTok"], d.dias.map(function (x) { return [x.dia.slice(8) + "/" + x.dia.slice(5, 7), x.historias, x.reels, x.tiktok]; }));
}).catch(function () { $("#medPub").textContent = "No pude leer las publicaciones."; }); }
function cargarRen() { api("med/rendimiento?d=" + (MED_D < 7 ? 7 : MED_D)).then(function (d) {
  var red = function (nombre, r, base, rotulo) { var a = r.ahora, b = r.antes;
    return "<h3>" + nombre + " · " + d.dias + ' días</h3><div class="eq">' + tarjeta(rotulo + " total", plata(a.total), "antes: " + plata(b.total)) + tarjeta(rotulo + " por video", a.promedio == null ? "—" : plata(a.promedio), "antes: " + (b.promedio == null ? "—" : plata(b.promedio))) + tarjeta("Engagement", a.engagement == null ? "—" : a.engagement + "%", "antes: " + (b.engagement == null ? "—" : b.engagement + "%")) + tarjeta("Videos", a.videos, "antes: " + b.videos) + "</div>" +
      (r.videos.length ? tablaM(["Video", rotulo, "Engagement", "Compartidos", "Guardados"], r.videos.map(function (v) { return ['<a href="' + esc(v.link) + '" target="_blank" rel="noopener">' + fechaHoraM(v.ts) + "</a> " + esc(v.texto.slice(0, 40)), v[base] == null ? null : plata(v[base]), v.engagement == null ? null : v.engagement + "%", v.compartidos, v.guardados]; })) : ""); };
  $("#medRen").className = ""; $("#medRen").innerHTML = red("Instagram", d.instagram, "alcance", "Alcance") + red("TikTok", d.tiktok, "vistas", "Vistas");
}).catch(function () { $("#medRen").textContent = "No pude leer el rendimiento."; }); }
function cargarMed() { cargarResp(); cargarPub(); cargarGru(); cargarRen(); }
$("#medPer").addEventListener("click", function (e) { var b = e.target.closest("[data-d]"); if (!b) return; MED_D = +b.dataset.d; [].forEach.call($("#medPer").children, function (x) { x.classList.toggle("on", x === b); }); cargarResp(); cargarGru(); cargarRen(); });
// ---- Informe del domingo (semana.js): el código mide y propone; la persona pone las metas, escribe el análisis y aprueba
var SEM = null, SEM_S = "", SEM_SUCIO = false;
function semDia(s) { return s.slice(8) + "/" + s.slice(5, 7); }
function semRango(s) { var d = new Date(Date.parse(s + "T12:00:00Z") + 6 * 864e5).toISOString().slice(0, 10); return semDia(s) + " al " + semDia(d); }
function semVal(k, v) { var i = SEM.indicadores[k]; if (v == null) return null; if (i.unidad === "min") return v >= 60 ? dur(Math.round(v)) : v + " min"; return Number(v).toLocaleString("es-AR") + (i.unidad ? " " + i.unidad : ""); }
function semPorDia(k, v) { var i = SEM.indicadores[k]; if (v === "" || v == null || !i.total) return ""; var n = function (x) { return x.toLocaleString("es-AR", { maximumFractionDigits: 1 }); }; return n(v / 7) + " por día · " + Math.round(v / 7 * 30).toLocaleString("es-AR") + " por mes"; }
function semAccion(x) { return '<div class="fila semA"><input data-q placeholder="Qué se hace" style="grid-column:span 2" value="' + esc(x && x.que) + '"><input data-p placeholder="Quién" value="' + esc(x && x.quien) + '"></div>'; }
function semAviso() { api("anuncios").then(function (d) { if (!d.avisos) return; var soy = d.responsable && d.responsable === d.yo;
  $("#semAviso").innerHTML = "El aviso de que el informe está listo le llega " + (d.responsable ? (soy ? "a vos" : "a " + esc(d.responsable)) : "al chat general") + "." + (soy && !d.avisos.mio ? ' Todavía no conectaste tu chat, así que va al general: <a href="/panel/busquedas" target="_blank" rel="noopener">conectalo en Búsquedas</a>.' : "") + (soy ? "" : ' <button class="b" id="semMio">Que me llegue a mí</button>'); }).catch(function () {}); }
$("#semAviso").addEventListener("click", function (e) { if (e.target.id === "semMio") api("anuncios", { accion: "responsable" }).then(function () { toast("Listo: los avisos te llegan a vos"); semAviso(); }); });
function cargarSem(s) { semAviso(); $("#semEst").textContent = "Cargando…"; api("semana" + (s ? "?s=" + s : "")).then(pintarSem).catch(function () { $("#semEst").textContent = "No pude leer el informe. Probá de nuevo."; }); }
function pintarSem(d) {
  if (d.error && !d.indicadores) { $("#semEst").textContent = d.error; return; }
  SEM = d; SEM_S = d.semana; SEM_SUCIO = false;
  var l = d.semanas.slice(); if (!l.some(function (x) { return x.semana === d.cerrada; })) l.unshift({ semana: d.cerrada, estado: "sin armar" });
  $("#semSel").innerHTML = l.map(function (x) { return '<option value="' + x.semana + '"' + (x.semana === d.semana ? " selected" : "") + ">" + semRango(x.semana) + " · " + x.estado + "</option>"; }).join("");
  var f = d.informe, ok = !!f && f.estado === "aprobado";
  $("#semCuerpo").hidden = !f; $("#semArmar").hidden = ok; $("#semArmar").textContent = f ? "Volver a medir" : "Armar informe"; $("#semArmar").className = f ? "b" : "b p";
  if (!f) { $("#semEst").textContent = "Todavía no se armó el informe de esta semana. Se arma solo los domingos a las 9, o ahora con el botón."; return; }
  $("#semEst").textContent = ok ? "Aprobado por " + (f.quien || "el equipo") + " el " + fechaHoraM(f.aprobado_ts) + " · los agentes ya lo tienen en cuenta." : "Borrador medido el " + fechaHoraM(f.medido_ts) + " · falta tu análisis: las metas no valen hasta que lo apruebes.";
  $("#semAvisos").innerHTML = f.avisos.map(function (a) { return '<div class="nota">' + esc(a) + "</div>"; }).join("") + (f.fotoAntes ? "" : '<div class="nota">La semana anterior no tiene informe: se midió ahora, con videos que tuvieron 7 días más para sumar. La comparación de alcance y vistas es orientativa.</div>');
  var g = "", filas = [], html = "";
  var cerrar = function () { if (filas.length) html += "<h3>" + g + "</h3>" + tablaM(["", "Esta semana", "Anterior", "Meta que había", "Meta nueva"], filas); filas = []; };
  f.filas.forEach(function (x) { var i = d.indicadores[x.k], p = f.propuestas[x.k], m = f.metas[x.k];
    if (i.grupo !== g) { cerrar(); g = i.grupo; }
    var bien = x.cambio == null || !x.cambio ? null : (x.cambio > 0) === (i.mejor === "sube");
    filas.push([esc(i.que), x.valor == null ? '<span class="mu">sin dato</span>' : "<b>" + semVal(x.k, x.valor) + "</b>" + (x.cambio == null ? "" : '<div class="semc ' + (bien == null ? "" : bien ? "si" : "no") + '">' + (x.cambio > 0 ? "+" : "") + x.cambio + "%</div>"),
      semVal(x.k, x.antes), x.meta == null ? null : semVal(x.k, x.meta) + (x.cumplida == null ? "" : '<div class="semc ' + (x.cumplida ? 'si">se llegó' : 'no">no se llegó') + "</div>"),
      ok ? (m == null ? null : "<b>" + semVal(x.k, m) + '</b><div class="mu">' + semPorDia(x.k, m) + "</div>")
        : '<input type="number" min="0" step="any" aria-label="Meta: ' + esc(i.que) + '" data-meta="' + x.k + '" value="' + (m == null ? "" : m) + '"><div class="mu" data-dia>' + semPorDia(x.k, m) + "</div>" + (p ? '<button class="semp" data-usar="' + p.valor + '" title="' + esc(p.por) + '">Usar ' + semVal(x.k, p.valor) + '</button>' + (x.meta == null ? "" : '<div class="mu">' + esc(p.por) + "</div>") : "")]); });
  cerrar(); $("#semNum").innerHTML = html;
  var lv = function (t, v) { return "<div><b>" + t + "</b>" + (v.length ? "<ul>" + v.map(function (x) { return "<li><b>x" + String(x.veces).replace(".", ",") + "</b> " + x.red + " · " + plata(x.valor) + (x.seg ? " · " + String(x.seg).replace(".", ",") + " s vistos" : "") + (x.fresco ? " · todavía suma" : "") + "<br>" + (x.link ? '<a href="' + esc(x.link) + '" target="_blank" rel="noopener">' + esc(x.texto || "ver video") + "</a>" : esc(x.texto)) + "</li>"; }).join("") + "</ul>" : '<div class="mu">Sin videos para mostrar.</div>') + "</div>"; };
  $("#semVid").innerHTML = lv("Los que más rindieron", f.videos.mejores) + lv("Los que menos rindieron", f.videos.peores);
  var a = f.analisis || {}, cup = a.cupos || [];
  $("#semPed").innerHTML = f.pedidos.length ? f.pedidos.map(function (p) { return '<label class="semq"><input type="checkbox" data-cupo="' + esc(p.producto) + '"' + (cup.indexOf(p.producto) >= 0 ? " checked" : "") + (ok ? " disabled" : "") + "><span><b>" + esc(p.producto) + "</b> · " + p.personas + ' personas<br><span class="mu">' + esc(p.ejemplos.join(" · ")) + "</span></span></label>"; }).join("") : '<div class="mu">Esta semana no hubo productos pedidos por más de una persona.</div>';
  $("#semAcord").hidden = !f.acordado.length; $("#semAcord").innerHTML = "<b>La semana pasada se acordó:</b> " + f.acordado.map(function (x) { return esc(x.que) + (x.quien ? " (" + esc(x.quien) + ")" : ""); }).join(" · ");
  $("#semSi").value = a.funciono || ""; $("#semNo").value = a.fallo || ""; $("#semAcc").innerHTML = (a.acciones && a.acciones.length ? a.acciones : [{}]).map(semAccion).join("");
  [].forEach.call(document.querySelectorAll("#semAna textarea,#semAna input"), function (x) { x.disabled = ok; });
  $("#semMas").hidden = ok; $("#semBot").hidden = ok; $("#semBot2").hidden = !ok;
}
function semDatos() { var m = {}; [].forEach.call(document.querySelectorAll("[data-meta]"), function (x) { m[x.dataset.meta] = x.value; });
  return { semana: SEM_S, metas: m, analisis: { funciono: $("#semSi").value, fallo: $("#semNo").value, acciones: [].map.call(document.querySelectorAll(".semA"), function (x) { return { que: x.querySelector("[data-q]").value, quien: x.querySelector("[data-p]").value }; }), cupos: [].map.call(document.querySelectorAll("[data-cupo]:checked"), function (x) { return x.dataset.cupo; }) } }; }
function semMandar(accion, listo) { var b = semDatos(); b.accion = accion; return api("semana", b).then(function (r) { if (r.ok) { pintarSem(r); if (listo) toast(listo); } else { if (/^Se guardó/.test(r.error || "")) SEM_SUCIO = false; alert(r.error || "No pude guardar"); } return r; }).catch(function () { toast("No pude guardar. Probá de nuevo."); return { ok: false }; }); }
$("#semSel").onchange = function () { if (SEM_SUCIO && !confirm("Hay cambios sin guardar. Cambiar de semana igual?")) { this.value = SEM_S; return; } cargarSem(this.value); };
$("#semArmar").onclick = function () { var b = this, sigue = function () { b.disabled = true; b.textContent = "Midiendo…"; api("semana", { accion: "armar", semana: SEM_S }).then(function (r) { b.disabled = false; if (r.ok) pintarSem(r); else { b.textContent = "Armar informe"; alert(r.error || "No pude armarlo"); } }).catch(function () { b.disabled = false; b.textContent = "Armar informe"; toast("No pude armarlo. Probá de nuevo."); }); };
  if (SEM && SEM.informe) semMandar("guardar").then(function (r) { if (r.ok) sigue(); }); else sigue(); };
$("#semGuardar").onclick = function () { semMandar("guardar", "Borrador guardado"); };
$("#semAprobar").onclick = function () { semMandar("aprobar", "Informe aprobado"); };
$("#semReabrir").onclick = function () { api("semana", { accion: "reabrir", semana: SEM_S }).then(function (r) { if (r.ok) pintarSem(r); }); };
$("#semMas").onclick = function () { if (document.querySelectorAll(".semA").length < 5) $("#semAcc").insertAdjacentHTML("beforeend", semAccion()); };
$("#v-sem").addEventListener("input", function (e) { if (e.target.id === "semSel") return; SEM_SUCIO = true; if (e.target.dataset.meta) e.target.parentNode.querySelector("[data-dia]").textContent = semPorDia(e.target.dataset.meta, e.target.value); });
$("#semNum").addEventListener("click", function (e) { var b = e.target.closest("[data-usar]"); if (!b) return; var i = b.parentNode.querySelector("[data-meta]"); i.value = b.dataset.usar; i.dispatchEvent(new Event("input", { bubbles: true })); });
// El texto para el grupo del equipo lo copia y lo manda la persona
function semTexto() { var f = SEM.informe, a = f.analisis, L = ["*Informe semanal " + semRango(SEM.semana) + "*", ""];
  f.filas.forEach(function (x) { if (x.valor != null) L.push("• " + SEM.indicadores[x.k].que + ": " + semVal(x.k, x.valor) + (x.cambio == null ? "" : " (" + (x.cambio > 0 ? "+" : "") + x.cambio + "%)") + (x.cumplida == null ? "" : x.cumplida ? ", se llegó a la meta" : ", no se llegó a la meta")); });
  L.push("", "*Qué funcionó*", a.funciono, "", "*Qué no funcionó*", a.fallo, "", "*Metas de esta semana*");
  Object.keys(f.metas).forEach(function (k) { L.push("• " + SEM.indicadores[k].que + ": " + semVal(k, f.metas[k])); });
  if (a.cupos && a.cupos.length) L.push("", "*Cupos para sacar:* " + a.cupos.join(", "));
  L.push("", "*Qué se hace*"); a.acciones.forEach(function (x) { L.push("• " + x.que + (x.quien ? " (" + x.quien + ")" : "")); });
  return L.join("\n"); }
$("#semCopiar").onclick = function () { var t = semTexto(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Copiado"); }).catch(function () { prompt("Copiá el texto:", t); }); };
// ---- Mensajes a los grupos: cuál trae más consultas y pruebas
var MSJ = null, MSJ_D = 30, MSJ_N = 5;
function msjNum(v) { return v == null ? "—" : String(v).replace(".", ","); }
function msjPers(n) { return n === 1 ? "1 persona" : n + " personas"; }
function cargarMsj() { $("#msjEst").hidden = false; $("#msjEst").textContent = "Cargando…"; api("mensajes?d=" + MSJ_D).then(pintarMsj).catch(function () { $("#msjEst").textContent = "No pude leer los mensajes. Probá de nuevo."; }); }
function msjMandar(b, listo) { return api("mensajes?d=" + MSJ_D, b).then(function (r) { if (r.ok) { pintarMsj(r); toast(listo); } else alert(r.error || "No pude guardar"); return r; }).catch(function () { toast("No pude guardar. Probá de nuevo."); return { ok: false }; }); }
function msjLados(c) { var l = function (t, x) { return '<div><b>' + t + "</b><br>" + (x.n ? msjNum(x.promedio) + " personas por mensaje" + '<div class="mu">' + x.n + (x.n === 1 ? " mensaje" : " mensajes") + " · " + x.conConsulta + "% trajo alguna consulta</div>" : '<span class="mu">Todavía no hay mensajes</span>') + "</div>"; };
  return '<div class="tri">' + l("Con", c.con) + l("Sin", c.sin) + "</div>"; }
function msjNota(c) { return (c.pocos ? "Pocos casos: puede ser casualidad. " : "") + (c.alcance ? "Ojo: los que " + (c.alcance === "con" ? "lo tienen" : "no lo tienen") + " fueron a más grupos." : ""); }
function pintarMsj(d) {
  if (!d.mensajes) { $("#msjEst").textContent = d.error || "No pude leer los mensajes."; return; }
  MSJ = d; $("#msjEst").hidden = true; $("#msjCuerpo").hidden = false;
  var r = d.resumen;
  $("#msjAvisos").innerHTML = (d.cortado ? '<div class="nota">Hay demasiados mensajes para este período: los últimos días pueden faltar. Mirá 30 días.</div>' : "") + (d.sinTexto ? '<div class="nota">' + d.sinTexto + " envíos de fotos sueltas, sin texto cerca, no entran en el ranking.</div>" : "");
  $("#msjRes").innerHTML = tarjeta("Mensajes distintos", r.mensajes, "en " + d.dias + " días") + tarjeta("Trajeron alguna consulta", r.conConsulta, r.mensajes ? Math.round(r.conConsulta / r.mensajes * 100) + "% de los mensajes" : "") + tarjeta("Personas que escribieron", r.personas, msjNum(r.promedio) + " por mensaje en promedio");
  var p = d.prueba;
  $("#msjPru").innerHTML = p ? "<b>" + esc(p.que) + '</b><div class="mu">' + esc(p.rasgoQue) + " · desde el " + fechaHoraM(p.desde) + (p.quien ? " · " + esc(p.quien) : "") + "</div>" + msjLados(p) + (msjNota(p) ? '<div class="nota">' + msjNota(p) + "</div>" : "") +
      '<label>Resultado</label><select id="msjResu"><option value="">Elegí…</option><option value="sirve">Sirve: trae más consultas</option><option value="no_sirve">No sirve</option><option value="no_alcanza">No alcanza para saber</option></select><label>Tu conclusión</label><textarea id="msjCon" rows="3" placeholder="Qué dato lo muestra y qué hacemos de ahora en más"></textarea><div class="acc"><button class="b p" data-m="cerrar">Cerrar prueba</button><button class="b" data-m="cancelar">Cancelarla</button></div>'
    : '<div class="mu">Probá una sola cosa por vez: unos mensajes la tienen y otros no. Hacen falta ' + d.minimo + ' de cada lado para concluir.</div><label>Qué probás y qué esperás que pase</label><input id="msjQue" placeholder="Ej: con el precio en la primera línea van a escribir más"><label>Qué cambia en el mensaje</label><select id="msjRas"><option value="">Elegí…</option>' + Object.keys(d.rasgos).map(function (k) { return '<option value="' + k + '">' + esc(d.rasgos[k]) + "</option>"; }).join("") + '<option value="palabra">Dice una palabra o frase…</option></select><input id="msjPal" placeholder="Palabra o frase" aria-label="Palabra o frase" style="margin-top:8px" hidden><div class="acc"><button class="b p" data-m="probar">Empezar prueba</button></div>';
  $("#msjCmp").innerHTML = d.comparaciones.length ? tablaM(["", "Con", "Sin", ""], d.comparaciones.map(function (c) { var l = function (x) { return "<b>" + msjNum(x.promedio) + '</b><div class="mu">' + x.n + " mens.</div>"; }; return [esc(c.que) + (msjNota(c) ? '<div class="mu">' + msjNota(c) + "</div>" : ""), l(c.con), l(c.sin), p ? "" : '<button class="b" data-probar="' + c.rasgo + '">Probar</button>']; })) : '<div class="vacio">Todavía no hay mensajes suficientes para comparar.</div>';
  pintarMsjTop();
  var nom = { sirve: "Sirve", no_sirve: "No sirve", no_alcanza: "No alcanzó" };
  $("#msjHist").innerHTML = d.cerradas.length ? d.cerradas.map(function (c) { return '<div class="card"><span class="tag">' + nom[c.estado] + "</span> <b>" + esc(c.que) + "</b><div>" + esc(c.conclusion) + '</div><div class="mu">' + (c.datos && c.datos.con.n && c.datos.sin.n ? msjNum(c.datos.con.promedio) + " personas por mensaje con, " + msjNum(c.datos.sin.promedio) + " sin · " : "") + esc(c.quien) + " " + fechaHoraM(c.ts) + "</div></div>"; }).join("") : '<div class="vacio">Todavía no cerraste ninguna prueba.</div>';
  $("#msjGru").innerHTML = d.grupos.length ? d.grupos.map(function (g) { return '<label><input type="checkbox" data-g="' + esc(g.grupo) + '"' + (d.excluidos.indexOf(g.grupo) < 0 ? " checked" : "") + "><span>" + esc(g.grupo) + ' <span class="mu">' + g.n + " envíos</span></span></label>"; }).join("") : '<div class="mu">No hay mensajes nuestros en grupos en este período.</div>';
}
function pintarMsjTop() { var l = MSJ.mensajes;
  $("#msjTop").innerHTML = l.length ? l.slice(0, MSJ_N).map(function (m) {
    return '<div class="card"><div class="top"><b class="nn">' + (m.veces > 1 ? msjNum(m.promedio) + (m.promedio === 1 ? " persona" : " personas") + " en promedio" : m.personas ? msjPers(m.personas) : "Nadie escribió") + '</b><span class="mu">' + (m.personas ? m.seguras + (m.seguras === 1 ? " citó" : " citaron") + " · " + (m.personas - m.seguras) + " probables" : "") + (m.cotizaron ? " · " + m.cotizaron + " con cotización después" : "") + (m.compraron ? " · " + m.compraron + " con venta después" : "") + '</span></div><div class="mu">' + (m.veces > 1 ? "Se mandó " + m.veces + " veces; la mejor trajo " + msjPers(m.personas) + ": " : "") + fechaHoraM(m.ts) + " · " + m.grupos + (m.grupos === 1 ? " grupo" : " grupos") + (m.foto ? " · con foto" : "") + (m.fresco ? " · todavía suma" : "") + (m.caido ? " · WhatsApp sin lectura ese día: pueden faltar" : "") + '</div><div class="tx">' + esc(m.texto) + "</div>" +
      (m.quienes.length ? "<details><summary>Quiénes escribieron</summary>" + m.quienes.map(function (q) { return '<div class="nota">' + quien(q, "wa") + " · " + (q.exacta ? "citó" : "probable") + ": “" + esc(q.texto) + "”</div>"; }).join("") + "</details>" : "") + "</div>"; }).join("") : '<div class="vacio">No hay mensajes nuestros en grupos en este período.</div>';
  $("#msjMas").hidden = l.length <= MSJ_N; }
$("#msjMas").onclick = function () { MSJ_N += 20; pintarMsjTop(); };
$("#msjPer").onclick = function (e) { var b = e.target.closest("[data-d]"); if (!b) return; MSJ_D = +b.dataset.d; MSJ_N = 5; [].forEach.call(this.children, function (x) { x.classList.toggle("on", x === b); }); cargarMsj(); };
$("#msjTop").addEventListener("click", function (e) { var t = e.target.closest(".tx"); if (t) t.classList.toggle("ab"); });
$("#msjPru").addEventListener("change", function (e) { if (e.target.id === "msjRas") $("#msjPal").hidden = e.target.value !== "palabra"; });
$("#msjPru").addEventListener("click", function (e) { var b = e.target.closest("[data-m]"); if (!b) return; var a = b.dataset.m, ya = function () { b.disabled = false; };
  if (a === "cancelar" && !confirm("¿Cancelar la prueba? No queda conclusión guardada.")) return;
  b.disabled = true;
  if (a === "probar") msjMandar({ accion: a, que: $("#msjQue").value, rasgo: $("#msjRas").value, palabra: $("#msjPal").value }, "Prueba en curso").then(ya);
  else if (a === "cerrar") msjMandar({ accion: a, id: MSJ.prueba.id, resultado: $("#msjResu").value, conclusion: $("#msjCon").value }, "Prueba cerrada").then(ya);
  else msjMandar({ accion: a }, "Prueba cancelada").then(ya); });
$("#msjCmp").addEventListener("click", function (e) { var b = e.target.closest("[data-probar]"); if (!b) return; $("#msjRas").value = b.dataset.probar; $("#msjPal").hidden = true; $("#msjPru").scrollIntoView({ block: "center" }); $("#msjQue").focus({ preventScroll: true }); });
$("#msjGru").addEventListener("change", function () { msjMandar({ accion: "grupos", excluidos: [].map.call(document.querySelectorAll("#msjGru input:not(:checked)"), function (x) { return x.dataset.g; }) }, "Grupos guardados"); });
// ---- Pedidos: de lo más pedido al video, al grupo y al cupo; y la competencia
var PED = null, PED_D = 30, PED_AB = {}, PED_T = null, PED_ESCR = false;
function cargarPed(callado) { if (!callado) { $("#pedEst").hidden = false; $("#pedEst").textContent = "Cargando…"; } api("pedidos?d=" + PED_D).then(function (d) { if (callado && PED_ESCR) { pedEsperar(d); return; } pintarPed(d); }).catch(function () { if (!callado) $("#pedEst").textContent = "No pude leer los pedidos. Probá de nuevo."; }); }
// Mientras hay una lectura en curso mira cada 30 segundos; si hay algo a medio escribir, avisa en vez de redibujar
function pedEsperar(d) { clearTimeout(PED_T); if (d.buscando) PED_T = setTimeout(function () { if (!$("#v-ped").hidden) cargarPed(true); }, 30000); else if (PED_ESCR) { $("#pedEst").hidden = false; $("#pedEst").textContent = "Terminó una lectura. Guardá lo que estás escribiendo para verla."; } }
function pedMandar(b, listo, bot) { if (bot) bot.disabled = true; return api("pedidos?d=" + PED_D, b).then(function (r) { if (bot) bot.disabled = false; if (r.ok) { PED_ESCR = false; pintarPed(r); if (listo) toast(typeof listo === "function" ? listo(r) : listo); } else alert(r.error || "No pude guardar"); return r; }).catch(function () { if (bot) bot.disabled = false; toast("No pude guardar. Probá de nuevo."); return { ok: false }; }); }
function pedHace(ts) { var d = Math.floor((Date.now() - ts) / 864e5); return d < 1 ? "hoy" : d === 1 ? "ayer" : "hace " + d + " días"; }
function pedBusq(b) { return !b ? "" : b.estado === "pedida" || b.estado === "leyendo" ? '<div class="nota">Buscando… tarda unos minutos.</div>' : b.estado === "error" ? '<div class="nota">No salió: ' + esc(b.error) + "</div>" : '<div class="mu">Última lectura: ' + fechaHoraM(b.ts) + "</div>"; }
function pedVid(v, prod, fijo) { var ig = v.red === "instagram";
  return '<div class="pv' + (v.estado === "elegido" ? " el" : "") + '" data-id="' + esc(v.id) + '" data-clave="' + esc(v.clave) + '">' + (v.estado === "elegido" ? '<span class="tag">Elegido</span> ' : "") + '<a href="' + esc(v.link) + '" target="_blank" rel="noopener">' + (v.autor ? "@" + esc(v.autor) : "Ver video") + "</a> · " + (ig ? "Instagram" : "TikTok") + (v.vistas ? " · <b>" + plata(v.vistas) + "</b> vistas" : "") + (v.veces ? " · x" + String(v.veces).replace(".", ",") + " de lo normal en esa cuenta" : v.porSeguidor >= 2 ? " · x" + String(v.porSeguidor).replace(".", ",") + " sus seguidores" : "") + (v.vistas ? ' <span class="mu">' + fechaHoraM(v.ts).split(",")[0] + "</span>" : "") +
    (v.texto ? '<div class="mu">' + esc(v.texto) + "</div>" : "") + (v.rival ? '<div class="nota">Es de una cuenta de la competencia: sirve para grabar nuestra versión, no para mandarlo a clientes.</div>' : "") + (v.motivo ? "<div>" + esc(v.motivo) + "</div>" : "") +
    (fijo ? "" : '<div class="acc">' + (prod && v.estado !== "elegido" ? '<button class="b" data-pa="elegir">Elegir</button>' : "") + '<button class="b" data-pa="grabar">Grabar nuestra versión</button>' + (v.estado === "elegido" ? "" : '<button class="b x" data-pa="descartar">No sirve</button>') + "</div>") + "</div>"; }
function pedProd(p) { var pl = p.plan || { texto: "", cupo: "", cupoNota: "", conLink: false }, ok = pl.estado === "listo", el = p.videos.filter(function (v) { return v.estado === "elegido"; })[0], dis = ok ? " disabled" : "";
  var falta = !p.videos60 && !p.grupos30 ? "Ni grabado ni mandado a los grupos" : (p.grupos30 ? "En los grupos " + pedHace(p.grupoUlt) + " (" + p.grupos30 + (p.grupos30 === 1 ? " envío" : " envíos") + " en 30 días)" : "Sin mandar a los grupos en 30 días") + " · " + (p.videos60 ? p.videos60 + (p.videos60 === 1 ? " reel nuestro" : " reels nuestros") + " en 60 días" + (p.mejor ? ", el mejor con " + plata(p.mejor) + " de alcance" : "") : "sin reels nuestros en 60 días");
  return '<details class="pp" data-p="' + esc(p.producto) + '"' + (PED_AB[p.producto] ? " open" : "") + '><summary><b class="nn">' + esc(p.producto) + "</b> · " + (p.personas === 1 ? "1 persona" : p.personas + " personas") + (p.foco ? ' <span class="tag">Foco</span>' : "") + (ok ? ' <span class="tag">' + (pl.cupo === "si" ? "Va cupo" : "Sin cupo") + "</span>" : "") + '<div class="mu">' + falta + "</div></summary>" +
    (p.quienes.length ? "<details><summary>Quiénes lo pidieron</summary>" + p.quienes.map(function (q) { return '<div class="nota">' + quien(q, "wa") + " · " + esc(q.producto) + " · " + pedHace(q.ts) + "</div>"; }).join("") + "</details>" : "") +
    "<h4>1. Un video que pegue</h4>" + (ok ? (el ? pedVid(el, true, true) : "") : '<label>Qué buscar en TikTok</label><div class="fila"><input data-termino style="grid-column:span 2" value="' + esc(p.termino) + '"><button class="b" data-pa="buscar">Buscar virales</button></div><label>¿Encontraste uno vos? Pegá el link</label><div class="fila"><input data-link placeholder="https://www.tiktok.com/…" style="grid-column:span 2"><button class="b" data-pa="pegar">Sumar</button></div>' + pedBusq(p.busqueda) + (p.videos.length ? p.videos.map(function (v) { return pedVid(v, true); }).join("") : "")) +
    '<h4>2. Mensaje para los grupos</h4><textarea data-texto rows="4" aria-label="Mensaje para los grupos" placeholder="Escribilo como se lo dirías a un cliente"' + dis + ">" + esc(pl.texto) + "</textarea>" + (el && !el.rival ? '<label class="ck"><input type="checkbox" data-conlink' + (pl.conLink ? " checked" : "") + dis + ">Sumar el link del video (fijate que no sea de alguien que vende lo mismo)</label>" : "") + '<div class="acc"><button class="b" data-pa="copiar">Copiar mensaje</button></div>' +
    '<h4>3. ¿Sacamos cupo?</h4><select data-cupo aria-label="Cupo"' + dis + '><option value="">Elegí…</option><option value="si"' + (pl.cupo === "si" ? " selected" : "") + '>Sí, va cupo</option><option value="no"' + (pl.cupo === "no" ? " selected" : "") + '>No por ahora</option></select><textarea data-cuponota rows="2" style="margin-top:8px" aria-label="Por qué" placeholder="Por qué, con qué mínimo y a qué precio"' + dis + ">" + esc(pl.cupoNota) + "</textarea>" +
    '<div class="acc">' + (ok ? '<span class="mu">Cerrado por ' + esc(pl.quien) + " el " + fechaHoraM(pl.ts) + '</span><button class="b" data-pa="reabrir">Corregir</button>' : '<button class="b p" data-pa="cerrar">Cerrar producto</button><button class="b" data-pa="guardar">Guardar</button>') + "</div></details>"; }
function pintarPed(d) {
  if (!d.productos) { $("#pedEst").textContent = d.error || "No pude leer los pedidos."; return; }
  PED = d; $("#pedEst").hidden = true; $("#pedCuerpo").hidden = false;
  $("#pedLista").innerHTML = d.productos.map(pedProd).join("") || '<div class="vacio">Nadie pidió productos en este período.</div>';
  var f = function (x) { return [x.porSemana == null ? null : String(x.porSemana).replace(".", ","), x.mediana == null ? null : plata(x.mediana)]; };
  $("#pedNos").innerHTML = tablaM(["Cuenta", "Videos por semana", "Vistas de un video normal"], [["<b>Nosotros</b>"].concat(f(d.nuestra))].concat(d.cuentas.map(function (c) { return ["@" + esc(c.usuario) + (c.red === "tiktok" ? " (TikTok)" : "")].concat(f(c)); })));
  $("#pedCtas").innerHTML = d.cuentas.map(function (c) { return '<div class="card" data-cta="' + esc(c.cuenta) + '"><div class="top"><b><a href="https://www.' + (c.red === "tiktok" ? "tiktok.com/@" : "instagram.com/") + esc(c.usuario) + '" target="_blank" rel="noopener">@' + esc(c.usuario) + '</a></b><button class="b" data-pa="cuenta-leer" style="margin-left:auto">Leer sus videos</button><button class="b x" data-pa="cuenta-sacar">Sacar</button></div>' + pedBusq(c.busqueda) +
    (c.mejores.length ? "<h4>Los que le funcionaron</h4>" + c.mejores.map(function (v) { return pedVid(v, false); }).join("") : c.n ? '<div class="mu">' + (c.n < 5 ? "Hay pocos videos para saber qué le funciona." : "Ningún video reciente pasó de 1,5 veces lo normal.") + "</div>" : "") +
    '<label>Qué hace que nosotros no</label><textarea data-nota rows="2" placeholder="Qué ves en los que le funcionaron">' + esc(c.nota) + '</textarea><div class="acc"><button class="b" data-pa="cuenta-nota">Guardar nota</button></div></div>'; }).join("");
  pedEsperar(d);
}
$("#pedPer").onclick = function (e) { var b = e.target.closest("[data-d]"); if (!b) return; if (PED_ESCR && !confirm("Hay cambios sin guardar. ¿Cambiar igual?")) return; PED_ESCR = false; PED_D = +b.dataset.d; [].forEach.call(this.children, function (x) { x.classList.toggle("on", x === b); }); cargarPed(); };
$("#pedLista").addEventListener("toggle", function (e) { if (e.target.dataset.p) PED_AB[e.target.dataset.p] = e.target.open; }, true);
$("#v-ped").addEventListener("input", function (e) { if (e.target.matches("[data-texto],[data-cuponota],[data-cupo],[data-conlink],[data-nota]")) PED_ESCR = true; });
$("#v-ped").addEventListener("click", function (e) { var b = e.target.closest("[data-pa]"); if (!b) return;
  var a = b.dataset.pa, pp = b.closest("[data-p]"), pv = b.closest(".pv"), ct = b.closest("[data-cta]"), q = function (s) { return pp.querySelector(s); }, m = { accion: a };
  if (pp) m.producto = pp.dataset.p; if (pv) { m.id = pv.dataset.id; m.clave = pv.dataset.clave; } if (ct) m.cuenta = ct.dataset.cta;
  var plan = function () { m.texto = q("[data-texto]").value; m.conLink = !!(q("[data-conlink]") && q("[data-conlink]").checked); m.cupo = q("[data-cupo]").value; m.cupoNota = q("[data-cuponota]").value; };
  if (a === "copiar") { var p = PED.productos.filter(function (x) { return x.producto === m.producto; })[0], el = p.videos.filter(function (v) { return v.estado === "elegido"; })[0], c = q("[data-conlink]"), t = q("[data-texto]").value.trim(); if (!t) { toast("Primero escribí el mensaje"); return; } if (el && c && c.checked) t += "\n\n" + el.link; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Copiado"); }).catch(function () { prompt("Copiá el texto:", t); }); return; }
  if (a === "guardar" || a === "cerrar") { plan(); pedMandar(m, a === "cerrar" ? "Producto cerrado" : "Guardado", b); return; }
  var sigue = function () {
    if (a === "buscar") { m.termino = q("[data-termino]").value; pedMandar(m, "Búsqueda pedida", b); }
    else if (a === "pegar") { m.link = q("[data-link]").value; pedMandar(m, "Video sumado", b); }
    else if (a === "elegir") { var mo = prompt("¿Por qué este video pega con el producto?", ""); if (mo === null) return; m.motivo = mo; pedMandar(m, "Elegido", b); }
    else if (a === "grabar") { var ti = prompt("Título de nuestra versión:", ""); if (!ti) return; var qt = ct ? prompt("¿Qué tomamos de este video?", "") : ""; if (qt === null) return; m.titulo = ti; m.motivo = qt; m.cuenta = confirm("¿Es para la cuenta de moda? Aceptar: moda. Cancelar: principal.") ? "moda" : "principal"; pedMandar(m, function (r) { return "Quedó pendiente en Videos como " + r.codigo; }, b); }
    else if (a === "cuenta-agregar") { m.usuario = $("#cmpUsu").value; m.red = $("#cmpRed").value; pedMandar(m, "Cuenta sumada", b).then(function (r) { if (r.ok) $("#cmpUsu").value = ""; }); }
    else if (a === "cuenta-sacar") { if (confirm("¿Sacar esta cuenta? Se borran sus videos leídos y tu nota.")) pedMandar(m, "Cuenta sacada", b); }
    else if (a === "cuenta-nota") { m.nota = ct.querySelector("[data-nota]").value; pedMandar(m, "Nota guardada", b); }
    else pedMandar(m, a === "cuenta-leer" ? "Lectura pedida" : "Listo", b); };
  // Si hay algo escrito en ese producto se guarda antes, para que el resto de los botones no lo pise
  if (pp && PED_ESCR && PED.productos.some(function (x) { return x.producto === m.producto && !(x.plan && x.plan.estado === "listo"); })) { var g = { accion: "guardar", producto: m.producto, texto: q("[data-texto]").value, conLink: !!(q("[data-conlink]") && q("[data-conlink]").checked), cupo: q("[data-cupo]").value, cupoNota: q("[data-cuponota]").value }; api("pedidos?d=" + PED_D, g).then(function (r) { if (r.ok) { PED_ESCR = false; sigue(); } else alert(r.error); }).catch(function () { toast("No pude guardar. Probá de nuevo."); }); }
  else sigue(); });
// ---- Anuncio ganador cada 2 días
var ANU = null, ANU_E = { encontre: "Encontró", no_encontre: "Buscó y no encontró", no_busque: "No buscó", sin_respuesta: "Sin respuesta" };
function anuDia(s) { return s.slice(8, 10) + "/" + s.slice(5, 7); }
function anuUrl(q) { return "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=" + $("#anuPais").value + "&media_type=video&search_type=keyword_unordered&q=" + encodeURIComponent(q) + "&sort_data[mode]=total_impressions&sort_data[direction]=desc"; }
function anuChips() { $("#anuChips").innerHTML = ANU.buscar.map(function (q) { return '<a class="chip" href="' + esc(anuUrl(q)) + '" target="_blank" rel="noopener">' + esc(q) + "</a>"; }).join(""); }
function cargarAnu() { $("#anuEst").hidden = false; $("#anuEst").textContent = "Cargando…"; api("anuncios").then(pintarAnu).catch(function () { $("#anuEst").textContent = "No pude leer los anuncios. Probá de nuevo."; }); }
function anuMandar(b, listo, bot) { if (bot) bot.disabled = true; return api("anuncios", b).then(function (r) { if (bot) bot.disabled = false; if (r.ok) { pintarAnu(r); if (listo) toast(typeof listo === "function" ? listo(r) : listo); } else alert(r.error || "No pude guardar"); return r; }).catch(function () { if (bot) bot.disabled = false; toast("No pude guardar. Probá de nuevo."); return { ok: false }; }); }
function pintarAnu(d) {
  if (!d.ganadores) { $("#anuEst").textContent = d.error || "No pude leer los anuncios."; return; }
  ANU = d; $("#anuEst").hidden = true; $("#anuCuerpo").hidden = false;
  var a = d.actual, cuando = d.turno === d.hoy ? "Hoy toca anuncio ganador" : "Turno de ayer, " + anuDia(d.turno);
  $("#anuTurno").innerHTML = a.estado === "sin_respuesta" ? "<b>" + cuando + ". ¿Buscaste? ¿Encontraste?</b>" + '<div class="acc"><button class="b p" data-an="si">Sí, encontré</button><button class="b" data-an="no_encontre">Busqué y no encontré</button><button class="b" data-an="no_busque">No busqué</button></div>' : "<b>" + cuando + ": " + ANU_E[a.estado].toLowerCase() + "</b>" + (a.nota ? "<div>" + esc(a.nota) + "</div>" : "") + '<div class="mu">El próximo es el ' + anuDia(d.proximo) + "." + (a.estado === "encontre" ? "" : " Si encontrás uno antes, cargalo igual.") + "</div>";
  // Los avisos se conectan en la pantalla de Búsquedas, que ya tenía el botón: acá solo se elige a quién le pregunta
  var t = d.avisos, soy = d.responsable && d.responsable === d.yo, con = '<a href="/panel/busquedas" target="_blank" rel="noopener">Conectá tus avisos en Búsquedas</a>';
  $("#anuTg").innerHTML = !t.hay ? '<div class="nota">Falta configurar el bot: los avisos no salen.</div>' : soy && t.mio ? "" : '<div class="card"><b>¿A quién le llegan los avisos?</b> <span class="mu">(el del anuncio y el del informe del domingo)</span><div class="mu">' + (d.responsable ? "Ahora le pregunta a " + esc(d.responsable) + "." : t.general ? "Ahora le pregunta al chat general." : "Todavía no hay ningún chat conectado.") + (t.mio ? "" : soy ? " Como todavía no conectaste tu chat, va al general. " + con + "." : " Para recibirlo vos: " + con + " y después volvé.") + "</div>" + (soy ? "" : '<div class="acc"><button class="b" data-an="responsable">Que me lleguen a mí</button></div>') + "</div>";
  if (!$("#anuPais").options.length) $("#anuPais").innerHTML = Object.keys(d.paises).sort(function (x, y) { return (y === "AR") - (x === "AR"); }).map(function (k) { return '<option value="' + k + '">' + d.paises[k] + "</option>"; }).join("");
  anuChips();
  var c = d.cuenta; $("#anuCuenta").innerHTML = tarjeta("Encontró", c.encontre, "turnos en 30 días") + tarjeta("Buscó y no encontró", c.no_encontre, "") + tarjeta("No buscó o no respondió", c.no_busque + c.sin_respuesta, "");
  $("#anuLista").innerHTML = d.ganadores.map(function (g) { return '<div class="card" data-g="' + g.id + '"><div class="top"><span class="tag">' + d.estados[g.estado] + "</span><b>" + esc(g.producto) + '</b><a href="' + esc(g.link) + '" target="_blank" rel="noopener" style="margin-left:auto">Ver anuncio</a></div><div class="mu">' + anuDia(g.dia) + (g.anunciante ? " · " + esc(g.anunciante) : "") + " · " + esc(d.paises[g.pais] || "") + (g.senales.fuertes.length ? " · " + g.senales.fuertes.join(" · ") : "") + (g.quien ? " · " + esc(g.quien) : "") + "</div><div><b>Gancho:</b> " + esc(g.gancho) + "</div><div><b>Por qué:</b> " + esc(g.porque) + "</div>" + (g.idea ? "<div><b>Para nosotros:</b> " + esc(g.idea) + "</div>" : "") +
    '<details><summary>Cómo le fue</summary><select data-e aria-label="Cómo le fue">' + Object.keys(d.estados).map(function (k) { return '<option value="' + k + '"' + (k === g.estado ? " selected" : "") + ">" + d.estados[k] + "</option>"; }).join("") + '</select><textarea data-r rows="2" style="margin-top:8px" aria-label="Qué pasó" placeholder="Qué pasó cuando lo usamos, con un dato">' + esc(g.resultado) + '</textarea><div class="acc"><button class="b" data-an="resultado">Guardar</button></div></details><div class="acc"><button class="b" data-an="grabar">Grabar nuestra versión</button><button class="b x" data-an="borrar">Borrar</button></div></div>'; }).join("") || '<div class="vacio">Todavía no hay ganadores cargados.</div>';
  $("#anuHist").innerHTML = d.historia.map(function (h) { return '<div class="nota">' + anuDia(h.dia) + ": " + ANU_E[h.estado] + (h.n > 1 ? " (" + h.n + ")" : "") + (h.nota ? " · " + esc(h.nota) : "") + "</div>"; }).join("");
}
$("#anuPais").onchange = anuChips;
$("#anuAbrir").onclick = function () { var q = $("#anuOtro").value.trim(); if (q) window.open(anuUrl(q), "_blank", "noopener"); else toast("Escribí un producto"); };
$("#anuOtro").addEventListener("keydown", function (e) { if (e.key === "Enter") $("#anuAbrir").click(); });
$("#anuForm").addEventListener("input", function () { var f = $("#anDesde").value, v = +$("#anVers").value, dias = f ? (Date.now() - Date.parse(f + "T00:00:00-03:00")) / 864e5 : 0; $("#anuAvisa").hidden = !(f || v) || dias >= 30 || v >= 3; });
$("#anuCargar").onclick = function () { anuMandar({ accion: "cargar", link: $("#anLink").value, producto: $("#anProd").value, anunciante: $("#anAnun").value, pais: $("#anuPais").value, activo_desde: $("#anDesde").value, versiones: $("#anVers").value, gancho: $("#anGan").value, porque: $("#anPor").value, idea: $("#anIdea").value }, function (r) { ["anLink", "anProd", "anAnun", "anDesde", "anVers", "anGan", "anPor", "anIdea"].forEach(function (i) { $("#" + i).value = ""; }); $("#anuAvisa").hidden = true; return r.enviados ? "Cargado y avisado" : "Cargado, pero el aviso no salió"; }, this); };
$("#v-anu").addEventListener("click", function (e) { var b = e.target.closest("[data-an]"); if (!b) return; var a = b.dataset.an, c = b.closest("[data-g]"), id = c && +c.dataset.g;
  if (a === "si") { $("#anuForm").scrollIntoView({ block: "center" }); $("#anLink").focus({ preventScroll: true }); }
  else if (a === "no_busque") anuMandar({ accion: "responder", estado: a }, "Anotado", b);
  else if (a === "no_encontre") { var n = prompt("¿Qué buscaste? Así la próxima se busca otra cosa.", ""); if (n !== null) anuMandar({ accion: "responder", estado: a, nota: n }, "Anotado", b); }
  else if (a === "responsable") anuMandar({ accion: a }, "Listo: los avisos te llegan a vos", b);
  else if (a === "resultado") anuMandar({ accion: a, id: id, estado: c.querySelector("[data-e]").value, resultado: c.querySelector("[data-r]").value }, "Guardado", b);
  else if (a === "grabar") { var ti = prompt("Título de nuestra versión:", ""); if (!ti) return; anuMandar({ accion: a, id: id, titulo: ti, cuenta: confirm("¿Es para la cuenta de moda? Aceptar: moda. Cancelar: principal.") ? "moda" : "principal" }, function (r) { return "Quedó pendiente en Videos como " + r.codigo; }, b); }
  else if (a === "borrar" && confirm("¿Borrar este anuncio del historial?")) anuMandar({ accion: a, id: id }, "Borrado", b); });
// ---- Ideas virales
var IDEAS_SEM = "";
function diaCorto(s, mas) { var d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + mas); return d.getUTCDate() + "/" + (d.getUTCMonth() + 1); }
var REFS = null, TAB = { ideas: [], videos: [], bases: {}, productos: [] };
var PRN = { mallas: "Mallas", remeras: "Remeras", zapatillas: "Zapatillas", otro: "Otro producto" };
var MAR = { pego: "Pegó", normal: "Normal", flojo: "Flojo", midiendo: "Midiendo", programado: "Programado", hecho: "Listo, sin subir", sindato: "Publicado", pendiente: "Anotado para grabar" };
var VEI = { falta: ["#c2410c", "En prueba"], subir: ["#7048e8", "Falta subir"], midiendo: ["#1971c2", "Midiendo"], mirar: ["#5c636a", "Decidilo vos"], gano: ["#2b8a3e", "Funcionó"], dudosa: ["#8a6400", "Pegó uno solo"], perdio: ["#c92a2a", "No funcionó"], funciono: ["#2b8a3e", "Funcionó"], no: ["#c92a2a", "Descartada"], pausa: ["#5c636a", "En pausa"] };
function enPrueba(ref) { return TAB.ideas.some(function (i) { return i.ref === ref; }); }
function enLista(l) { l = l.map(function (p) { return PRN[p].toLowerCase(); }); return l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " y " + l[l.length - 1]; }
function tabLinea(v) {
  var n = [v.ig ? plata(v.ig.vistas) + " en Instagram" : "", v.tt ? plata(v.tt.vistas) + " en TikTok" : ""].filter(Boolean).join(", "), u = v.ig ? v.ig.link : v.tt ? v.tt.link : "";
  var t = esc(v.titulo) + (n ? ": " + n : v.marca === "programado" ? ": sale el " + vidFecha(v.publicado) : v.marca === "hecho" ? ": sin subir" : "");
  return u ? '<a class="v" href="' + esc(u) + '" target="_blank" rel="noopener">' + t + "</a>" : '<span class="v">' + t + "</span>";
}
function tabQueHacer(i) {
  if (i.estado === "falta") return "<b>Te falta grabar:</b> " + enLista(i.faltan) + ".";
  if (i.estado === "subir") return "Ya está todo grabado. Falta que salga: " + enLista(i.enCola) + ".";
  if (i.estado === "midiendo") return "Ya está todo grabado. Esperá a que el último cumpla 72 horas para decidir.";
  if (i.estado === "mirar") return "Salieron todos, pero las vistas de esta cuenta no se leen solas. Miralas y decidí.";
  if (i.estado === "gano") return "Pegaron " + i.pegaron + " de " + i.leidos + ". Repetila con más productos.";
  if (i.estado === "dudosa") return "Pegó 1 de " + i.leidos + ". Hacé otro igual al que pegó antes de decidir.";
  if (i.estado === "perdio") return "Se leyeron " + i.leidos + " videos y ninguno pegó. Pasá a otra idea.";
  return i.nota ? esc(i.nota) : "Cerrada.";
}
function tabCelda(c) {
  if (c.marca === "falta") return '<button class="cel" data-m="falta" data-pr="' + c.producto + '"><span class="p">' + PRN[c.producto] + '</span><span class="m">Falta grabar</span><span class="v">Tocá para anotarlo</span></button>';
  var vs = c.videos.map(function (x) { return TAB.videos.filter(function (v) { return v.codigo === x; })[0]; });
  return '<div class="cel" data-m="' + c.marca + '"><span class="p">' + PRN[c.producto] + '</span><span class="m">' + MAR[c.marca] + "</span>" + vs.slice(0, 4).map(tabLinea).join("") + (vs.length > 4 ? '<span class="v">y ' + (vs.length - 4) + " más</span>" : "") + "</div>";
}
function pintarTab(d) {
  if (!d || d.error || !d.ideas) { $("#tabIdeas").textContent = d && d.error ? d.error : "No pude leer el tablero."; return; }
  TAB = d; VID = d.videos || []; var por = {}, n = 0, b = d.bases || {};
  d.ideas.forEach(function (i) { if (!i.decision) i.faltan.forEach(function (p) { (por[p] = por[p] || []).push(i.titulo); n++; }); });
  var cola = d.videos.filter(function (v) { return v.marca === "programado" || v.marca === "hecho"; }).sort(function (x, y) { return (x.marca === "hecho") - (y.marca === "hecho") || x.publicado.localeCompare(y.publicado); });
  $("#tabRes").innerHTML = '<div class="card"><div class="mu">Te falta grabar</div><div class="gr">' + n + (n === 1 ? " video" : " videos") + "</div><ul>" + d.productos.filter(function (p) { return por[p]; }).map(function (p) { return "<li><b>" + PRN[p] + " (" + por[p].length + "):</b> " + por[p].map(esc).join(" · ") + "</li>"; }).join("") + "</ul></div>" +
    '<div class="card"><div class="mu">Terminados que todavía no salieron</div><div class="gr">' + cola.length + (cola.length === 1 ? " video" : " videos") + "</div><ul>" + cola.map(function (v) { return "<li><b>" + (v.marca === "programado" ? vidFecha(v.publicado) : "Sin programar") + "</b> · " + esc(v.titulo) + ' <span class="mu">(' + (v.cuenta === "moda" ? "Moda" : "Principal") + ")</span></li>"; }).join("") + "</ul></div>";
  $("#tabLey").innerHTML = [["pego", "Pegó: 1,5 veces lo normal o más"], ["normal", "Normal"], ["flojo", "Flojo: menos de 0,7"], ["midiendo", "Midiendo o programado"], ["hecho", "Listo, sin subir"], ["falta", "Falta grabar"]].map(function (x) { return '<span data-m="' + x[0] + '"><i></i>' + x[1] + "</span>"; }).join("") + (b.ig ? "<span>Lo normal de la cuenta principal: " + plata(b.ig) + " vistas en Instagram" + (b.tiktok ? " y " + plata(b.tiktok) + " en TikTok" : "") + "</span>" : "");
  $("#tabIdeas").className = ""; $("#tabIdeas").innerHTML = d.ideas.map(function (i) { var ve = VEI[i.estado];
    return '<div class="card ide" data-i="' + esc(i.clave) + '"><div class="cab"><div><b>' + esc(i.titulo) + '</b><div class="mu">' + esc(i.que) + '</div><div class="mu">Desde el ' + vidFecha(i.desde) + " · " + i.videos + (i.videos === 1 ? " video" : " videos") + (i.link ? ' · <a href="' + esc(i.link) + '" target="_blank" rel="noopener" style="color:var(--ac);font-weight:600">Ver el viral</a>' : "") + '</div></div><span class="ver" style="--k:' + ve[0] + '">' + ve[1] + "</span></div>" +
      '<div class="cels">' + i.celdas.map(tabCelda).join("") + '</div><div class="av"><span>Productos grabados</span><span>' + i.listos + " de " + i.total + "</span></div>" + barra(i.listos, i.total) +
      '<div class="pie"><span>' + tabQueHacer(i) + '</span><select data-dec aria-label="Decisión sobre la idea">' + [["", "Decisión: automática"], ["funciono", "Funcionó, repetirla"], ["no", "No funcionó, descartarla"], ["pausa", "En pausa"]].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === (i.decision || "") ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div></div>"; }).join("") || '<div class="vacio">Todavía no hay ideas en prueba.</div>';
  if (REFS) pintarRefs(REFS);
}
$("#tabIdeas").addEventListener("click", function (e) { var b = e.target.closest("[data-pr]"); if (!b) return;
  var i = b.closest("[data-i]").dataset.i, p = b.dataset.pr, t = TAB.ideas.filter(function (x) { return x.clave === i; })[0], moda = TAB.videos.some(function (v) { return v.idea === i && v.cuenta === "moda"; });
  ver(moda ? "vidm" : "vidp"); vidAbrir(""); $("#vfCod").value = i + "_" + p.slice(0, 3).toUpperCase(); $("#vfTit").value = t.titulo + " · " + PRN[p]; vidSelects(i, p); });
$("#tabIdeas").addEventListener("change", function (e) { var s = e.target.closest("[data-dec]"); if (!s) return; api("videos", { accion: "idea", clave: s.closest("[data-i]").dataset.i, decision: s.value }).then(function (d) { toast(d.ok ? "Guardado" : d.error); pintarTab(d.ok ? d : TAB); }); });
$("#ideasRefs").addEventListener("click", function (e) { var b = e.target.closest("[data-probar]"); if (!b) return; var v = REFS.refs.filter(function (x) { return x.n === +b.dataset.probar; })[0];
  api("videos", { accion: "idea", clave: "I" + REFS.semana.slice(2).replace(/-/g, "") + "_" + v.n, titulo: v.titulo, que: v.copiar.slice(0, 200), ref: REFS.semana + ":" + v.n, link: v.link }).then(function (d) { if (!d.ok) { toast(d.error); return; } toast("Quedó en el tablero"); pintarTab(d); }); });
function pintarRefs(d) {
  var g = ""; REFS = d; $("#refsN").textContent = "(" + d.refs.length + ")";
  $("#ideasSem").innerHTML = d.semanas.map(function (s) { return '<option value="' + s + '"' + (s === d.semana ? " selected" : "") + ">Del " + diaCorto(s, 0) + " al " + diaCorto(s, 6) + "</option>"; }).join("");
  $("#ideasRefs").innerHTML = d.refs.map(function (v) { var h = v.grupo !== g ? "<h2>" + esc(g = v.grupo) + "</h2>" : "";
    return h + '<div class="card"><div class="top"><span class="tag">' + v.n + "</span><b>" + esc(v.titulo) + '</b></div><div style="margin:6px 0">' + (v.link ? '<a class="b p" href="' + esc(v.link) + '" target="_blank" rel="noopener">▶ Ver referencia</a> ' : "") + '<span class="mu">' + esc(v.ref) + (v.link ? "" : " (sin link)") + "</span>" + (enPrueba(d.semana + ":" + v.n) ? ' <span class="tag">En el tablero</span>' : ' <button class="b" data-probar="' + v.n + '">Empezar a probar</button>') + "</div>" +
      (v.prueba ? '<div class="mu">Prueba: ' + esc(v.prueba) + "</div>" : "") + '<div class="nota"><b>Para nosotros:</b> ' + esc(v.copiar) + "</div>" + (v.extra ? '<div class="mu">' + esc(v.extra) + "</div>" : "") + "</div>"; }).join("") +
    (d.notas ? '<div class="card"><b>Antes de usar los guiones</b><div class="cons">' + esc(d.notas) + "</div></div>" : "");
}
$("#ideasSem").onchange = function () { IDEAS_SEM = this.value; api("med/ideas?s=" + IDEAS_SEM).then(pintarIdeas); };
function pintarIdeas(d) {
  pintarRefs(d); $("#listaN").textContent = "(" + d.lista.length + ")";
  var u = d.ultimo || {};
  $("#ideasEst").innerHTML = d.corriendo ? "Buscando ahora… (tarda unos minutos)" : d.pedido ? "Pedido anotado: arranca en un par de minutos." : u.ts ? (u.error ? "Última búsqueda: " + esc(u.error) : "Última búsqueda " + fechaHoraM(u.ts) + ": " + (u.leidos || 0) + " videos mirados, " + (u.guardados || 0) + " ideas, USD " + (u.costo || 0).toFixed(2)) + ((u.fallas || []).length ? "<br>Fallas: " + esc(u.fallas.join(" · ")) : "") : "Todavía no corrió.";
  $("#ideasLista").innerHTML = '<div class="vir">' + d.lista.map(function (v) { return '<div class="card"><div class="top"><span class="tag">' + (v.red === "tiktok" ? "TikTok" : "Instagram") + '</span><span class="tag">' + (v.confirmado ? "Viral confirmado" : "Candidato") + '</span><span class="mu">#' + esc(v.tema) + " · " + fechaHoraM(v.ts) + "</span></div>" +
    '<div style="margin:6px 0"><a class="b p" href="' + esc(v.link) + '" target="_blank" rel="noopener">▶ Ver el video</a> <span class="mu">@' + esc(v.autor) + "</span></div>" +
    "<div><b>" + plata(v.vistas) + "</b> vistas" + (v.veces ? " · " + String(v.veces).replace(".", ",") + "× su mediana" : " · mediana sin confirmar") + (v.compartidos ? " · " + plata(v.compartidos) + " compartidos" : "") + (v.guardados ? " · " + plata(v.guardados) + " guardados" : "") + (v.claude ? " · dice Claude" : "") + "</div>" +
    '<div class="mu">' + esc((v.texto || "").slice(0, 160)) + "</div>" + '<div class="nota"><b>Para nosotros:</b> ' + (v.angulo ? esc(v.angulo) : "el ángulo se está escribiendo.") + "</div></div>"; }).join("") + "</div>";
}
function cargarTab() { api("videos").then(pintarTab).catch(function () { $("#tabIdeas").textContent = "No pude leer el tablero."; }); }
function cargarIdeas() { cargarTab(); api("med/ideas" + (IDEAS_SEM ? "?s=" + IDEAS_SEM : "")).then(pintarIdeas).catch(function () { $("#ideasEst").textContent = "No pude leer las ideas."; }); }
$("#ideasYa").onclick = function () { if (!confirm("Una búsqueda gasta unos USD 0,45 de los 5 del mes. ¿La lanzo?")) return; api("med/ideas", { accion: "buscar" }).then(pintarIdeas); };
// ---- Videos (produccion.js): pendientes, hechos y publicados
var VID = [], VID_C = "moda", VID_F = "", VID_ED = null, VID_PUB0 = "";
var VID_EST = { pendiente: "Pendiente", hecho: "Hecho", publicado: "Publicado" }, VID_RED = { ig: "Instagram", tiktok: "TikTok" };
function vidFecha(s) { if (!s) return ""; var d = s.slice(8, 10) + "/" + s.slice(5, 7); return s.length > 10 ? d + " " + s.slice(11, 16) : d; }
function vidCuando(s) { var t = Date.parse(s.length === 10 ? s + "T23:59:00-03:00" : s); return t > Date.now() ? "Programado para el " : "Publicado el "; }
function pintarVid(d) {
  if (!d || d.error) { var m = d && d.error ? (/row write limit/.test(d.error) ? "La base (D1) llegó al tope gratis de escrituras del día. Vuelve a andar a las 21:00 (hora de Argentina)." : d.error) : "No pude guardar"; toast(m); if (!VID.length) { $("#vidLista").className = "card mu"; $("#vidLista").textContent = m; } return; }
  VID = d.videos || []; if (d.ideas) TAB = d;
  var deC = VID.filter(function (v) { return v.cuenta === VID_C; }), n = function (e) { return deC.filter(function (v) { return v.estado === e; }).length; };
  $("#vidTit").textContent = VID_C === "principal" ? "Videos · cuenta principal (te.importamos.arg)" : "Videos · cuenta de moda (teimportamosmoda.arg)";
  $("#vidCuenta").innerHTML = ["", "pendiente", "hecho", "publicado"].map(function (e) { return '<div class="card' + (VID_F === e ? " on" : "") + '" data-f="' + e + '"><div class="kp">' + (e ? VID_EST[e] + "s" : "Todos") + "</div><b>" + (e ? n(e) : deC.length) + "</b></div>"; }).join("");
  var l = deC.filter(function (v) { return !VID_F || v.estado === VID_F; });
  $("#vidLista").className = "";
  $("#vidLista").innerHTML = l.map(function (v) {
    return '<div class="card vv" data-e="' + v.estado + '" data-c="' + esc(v.codigo) + '"><div class="top"><span class="tag est-t">' + VID_EST[v.estado] + "</span><b>" + esc(v.codigo) + (v.titulo ? " · " + esc(v.titulo) : "") + "</b></div>" +
      '<div class="dat">' + (v.hecho ? "<span>Terminado el " + vidFecha(v.hecho) + "</span>" : "") + (v.estado === "publicado" && v.publicado ? "<span>" + vidCuando(v.publicado) + vidFecha(v.publicado) + (v.redes.length ? " en " + v.redes.map(function (r) { return VID_RED[r] || r; }).join(" y ") : "") + "</span>" : "") + (v.ig ? "<span>" + plata(v.ig.vistas) + " vistas en Instagram</span>" : "") + (v.tt ? "<span>" + plata(v.tt.vistas) + " en TikTok</span>" : "") + (v.idea ? '<span class="mu">Idea: ' + esc((TAB.ideas.filter(function (i) { return i.clave === v.idea; })[0] || { titulo: v.idea }).titulo) + (v.producto ? " · " + PRN[v.producto] : "") + "</span>" : "") + "</div>" +
      (v.archivo ? '<div class="arch" data-arch="' + esc(v.archivo) + '" title="Copiar la ruta">' + esc(v.archivo) + "</div>" : "") + (v.notas ? '<div class="nota">' + esc(v.notas) + "</div>" : "") +
      '<div class="acc"><select data-est>' + ["pendiente", "hecho", "publicado"].map(function (e) { return '<option value="' + e + '"' + (e === v.estado ? " selected" : "") + ">" + VID_EST[e] + "</option>"; }).join("") + '</select><button class="b" data-ed>Editar</button></div></div>';
  }).join("") || '<div class="vacio">No hay videos ' + (VID_F ? VID_EST[VID_F].toLowerCase() + "s" : "cargados") + ".</div>";
}
function cargarVid() { api("videos").then(pintarVid).catch(function () { $("#vidLista").textContent = "No pude leer los videos."; }); }
$("#vidCuenta").addEventListener("click", function (e) { var c = e.target.closest("[data-f]"); if (!c) return; VID_F = c.dataset.f; pintarVid({ videos: VID }); });
$("#vidLista").addEventListener("click", function (e) {
  var a = e.target.closest("[data-arch]");
  if (a) { (navigator.clipboard ? navigator.clipboard.writeText(a.dataset.arch) : Promise.reject()).then(function () { toast("Ruta copiada"); }).catch(function () { prompt("Ruta:", a.dataset.arch); }); return; }
  var b = e.target.closest("[data-ed]"); if (b) vidAbrir(b.closest("[data-c]").dataset.c);
});
$("#vidLista").addEventListener("change", function (e) {
  var s = e.target.closest("[data-est]"); if (!s) return;
  var c = s.closest("[data-c]").dataset.c, body = { accion: "estado", codigo: c, estado: s.value };
  if (s.value === "publicado") {
    var ahora = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
    var f = prompt("¿Cuándo se publicó o se programó? (AAAA-MM-DD HH:MM, hora de Argentina)", ahora); if (f === null) { cargarVid(); return; }
    var r = prompt("¿En qué redes? (ig, tiktok)", "ig, tiktok"); if (r === null) { cargarVid(); return; }
    f = f.trim(); body.fecha = f.length > 10 ? f.replace(" ", "T") + "-03:00" : f; body.redes = r;
  }
  api("videos", body).then(function (d) { if (d.ok) toast(c + ": " + VID_EST[s.value]); pintarVid(d); if (!d.ok) cargarVid(); });
});
function vidSelects(i, p) {
  $("#vfIdea").innerHTML = '<option value="">Ninguna</option>' + TAB.ideas.map(function (x) { return '<option value="' + esc(x.clave) + '">' + esc(x.titulo) + "</option>"; }).join("");
  $("#vfProd").innerHTML = '<option value="">Sin producto</option>' + Object.keys(PRN).map(function (x) { return '<option value="' + x + '">' + PRN[x] + "</option>"; }).join("");
  $("#vfIdea").value = i || ""; $("#vfProd").value = p || "";
}
function vidAbrir(c) {
  var v = VID.filter(function (x) { return x.codigo === c; })[0] || { codigo: "", titulo: "", cuenta: VID_C, estado: "pendiente", hecho: "", publicado: "", redes: [], archivo: "", notas: "" };
  VID_ED = c || null; VID_PUB0 = v.publicado || "";
  $("#vidFormT").textContent = c ? "Editar " + c : "Agregar video";
  $("#vfCod").value = v.codigo; $("#vfCod").disabled = !!c; $("#vfTit").value = v.titulo; $("#vfCta").value = v.cuenta; $("#vfEst").value = v.estado;
  $("#vfHecho").value = (v.hecho || "").slice(0, 10); $("#vfPub").value = v.publicado ? (v.publicado.length > 10 ? v.publicado.slice(0, 16) : v.publicado + "T12:00") : "";
  $("#vfIg").checked = v.redes.indexOf("ig") >= 0; $("#vfTt").checked = v.redes.indexOf("tiktok") >= 0; $("#vfArch").value = v.archivo; $("#vfNotas").value = v.notas; vidSelects(v.idea, v.producto);
  $("#vfBorrar").hidden = !c; $("#vidForm").hidden = false; $("#vidForm").scrollIntoView({ behavior: "smooth", block: "center" });
}
$("#vidNuevo").onclick = function () { vidAbrir(""); };
$("#vfCancelar").onclick = function () { $("#vidForm").hidden = true; };
$("#vfBorrar").onclick = function () { if (!confirm("¿Borrar " + VID_ED + " de la lista? (el archivo no se toca)")) return; api("videos", { accion: "borrar", codigo: VID_ED }).then(function (d) { if (d.ok) { $("#vidForm").hidden = true; toast("Borrado"); } pintarVid(d); }); };
$("#vfGuardar").onclick = function () {
  var pub = $("#vfPub").value, p0 = VID_PUB0;
  var pubOut = !pub ? "" : p0 && (p0.length > 10 ? p0.slice(0, 16) : p0 + "T12:00") === pub ? p0 : pub + "-03:00";
  var body = { accion: VID_ED ? "editar" : "agregar", codigo: VID_ED || $("#vfCod").value, titulo: $("#vfTit").value, cuenta: $("#vfCta").value, estado: $("#vfEst").value, hecho: $("#vfHecho").value, publicado: pubOut,
    redes: [$("#vfIg").checked ? "ig" : "", $("#vfTt").checked ? "tiktok" : ""].filter(Boolean), archivo: $("#vfArch").value, notas: $("#vfNotas").value, idea: $("#vfIdea").value, producto: $("#vfProd").value };
  api("videos", body).then(function (d) { if (d.ok) { $("#vidForm").hidden = true; toast("Guardado"); } pintarVid(d); });
};
var INI = (location.hash || "").slice(1); if (INI === "ag") INI = "mesa"; if (INI === "vid") INI = "vidm";
ver(/^vid[mp]$/.test(INI) || document.getElementById("v-" + INI) ? INI : "" || "mesa");
setInterval(function () { if (!document.hidden && document.hasFocus() && !$("#v-hoy").hidden && !$("#mod").classList.contains("on")) cargarHoy(true); }, 30000);
document.addEventListener("visibilitychange", function () { if (!document.hidden && !$("#v-hoy").hidden) cargarHoy(true); });
</script></body></html>`;
