// Pantalla del panel: /panel/805 · WhatsApp (solo lectura del 805) + asistente interno
export const PANEL_805 = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>WhatsApp · Te Importamos</title>
<style>
:root{--neg:#0B0B0B;--nar:#EA5B0C;--ver:#1FA855;--ver2:#E7F6EC;--fondo:#F4F5F7;--borde:#E4E7EB;--txt:#111827;--gris:#6B7280;--gris2:#9CA3AF;
 --rojo:#DC2626;--rojo2:#FDECEC;--amb:#B45309;--amb2:#FEF3C7;--azul:#2563EB;--azul2:#E8F0FE}
*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--fondo);color:var(--txt);font-size:14px}
header{display:flex;align-items:center;gap:6px;padding:0 18px;height:54px;background:var(--neg);border-bottom:3px solid var(--nar);position:sticky;top:0;z-index:5}
header b{color:#25D366;font-size:17px;margin-right:14px;letter-spacing:.2px}header a{color:#D1D5DB;text-decoration:none;font-weight:600;margin-left:auto;font-size:13px}
.tab{border:0;background:none;padding:7px 12px;border-radius:7px;font-weight:600;color:#D1D5DB;cursor:pointer;font-size:14px}.tab.on{background:#25D366;color:var(--neg)}
main{padding:16px;max-width:1320px;margin:0 auto}
.barra{display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap}.estado{font-size:12.5px;color:var(--gris)}.punto{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:middle}
.seg{display:inline-flex;background:#fff;border:1px solid var(--borde);border-radius:8px;padding:2px}.seg button{border:0;background:none;padding:6px 12px;border-radius:6px;font-weight:600;color:var(--gris);cursor:pointer;font-size:13px}.seg button.on{background:var(--neg);color:#fff}
.btn{border:1px solid var(--borde);background:#fff;padding:7px 12px;border-radius:8px;cursor:pointer;font-weight:600;font-size:13px;color:var(--txt)}.btn.p{background:var(--ver);border-color:var(--ver);color:#fff}.btn:disabled{opacity:.6}
.kpis{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin-bottom:12px}
.kpi{background:#fff;border:1px solid var(--borde);border-radius:10px;padding:10px 12px;border-top:3px solid var(--c,var(--gris2))}.kpi small{color:var(--gris);font-weight:600;font-size:12px;display:block}.kpi div{font-size:24px;font-weight:700;margin-top:2px}.kpi i{font-style:normal;font-size:11.5px;color:var(--gris2)}
.grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:12px}
.card{background:#fff;border:1px solid var(--borde);border-radius:10px;min-width:0;display:flex;flex-direction:column}
.card h3{margin:0;font-size:13.5px;font-weight:700;padding:11px 14px;border-bottom:1px solid var(--borde);display:flex;align-items:center;gap:8px}
.card h3 .cnt{background:var(--fondo);color:var(--gris);border-radius:99px;padding:1px 8px;font-size:12px}
.subtabs{display:flex;gap:2px;padding:8px 10px 0;border-bottom:1px solid var(--borde)}.subtabs button{border:0;background:none;padding:8px 10px;font-weight:600;color:var(--gris);cursor:pointer;border-bottom:2px solid transparent;font-size:13px}.subtabs button.on{color:var(--txt);border-color:var(--nar)}
.subtabs button span{margin-left:5px;font-size:11.5px;background:var(--fondo);border-radius:99px;padding:0 6px}
table{width:100%;border-collapse:collapse}td{padding:9px 12px;border-bottom:1px solid #F0F1F3;vertical-align:top}tr{cursor:pointer}tr:hover td{background:#FAFAFB}
td.n{width:30%}td.n b{display:block;font-size:13.5px}td.n small{color:var(--gris2);font-size:11.5px}td.p{color:var(--gris);font-size:12.5px}td.a{font-size:12.5px;color:var(--txt)}td.h{white-space:nowrap;text-align:right;color:var(--gris);font-size:12px;width:70px}
.sc{display:inline-block;min-width:26px;text-align:center;border-radius:6px;padding:1px 6px;font-size:12px;font-weight:700;margin-top:3px}.sc.c{background:var(--rojo2);color:var(--rojo)}.sc.t{background:var(--amb2);color:var(--amb)}.sc.f{background:var(--azul2);color:var(--azul)}.sc.s{background:var(--fondo);color:var(--gris)}
.vacio{color:var(--gris2);padding:16px 14px;font-size:13px}.scroll{overflow:auto;max-height:440px}
.lado{display:flex;flex-direction:column;gap:12px;min-width:0}
.asis{height:520px}.msgs{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:#FAFAFB}
.b{max-width:92%;padding:8px 11px;border-radius:10px;white-space:pre-wrap;line-height:1.45;font-size:13.5px}.b.u{align-self:flex-end;background:var(--neg);color:#fff}.b.a{align-self:flex-start;background:#fff;border:1px solid var(--borde)}.b a{color:var(--ver);font-weight:600;cursor:pointer;text-decoration:none}
.sug{display:flex;gap:6px;flex-wrap:wrap;padding:8px 12px 0}.sug button{border:1px solid var(--borde);background:#fff;border-radius:99px;padding:4px 10px;font-size:12px;color:var(--gris);cursor:pointer}
.comp{display:flex;gap:8px;padding:10px 12px;border-top:1px solid var(--borde)}.comp input{flex:1;padding:9px 11px;border:1px solid var(--borde);border-radius:8px;font-size:14px}
.bars{display:flex;align-items:flex-end;gap:4px;height:80px;padding:18px 14px 6px}.bars div{flex:1;background:#BFE8CC;border-radius:3px 3px 0 0;position:relative;min-height:2px}.bars div.hoy{background:var(--ver)}.bars span{position:absolute;top:-15px;left:0;right:0;text-align:center;font-size:10.5px;color:var(--gris)}
.prods{padding:4px 14px 12px;display:flex;flex-wrap:wrap;gap:6px}.prods span{background:var(--fondo);border-radius:6px;padding:3px 8px;font-size:12px;color:var(--txt)}.prods span b{color:var(--nar);margin-left:4px}
.chats{display:grid;grid-template-columns:340px 1fr;gap:12px;height:calc(100vh - 130px)}.lista{overflow:auto}.conv{background:#EFEAE2;border:1px solid var(--borde);border-radius:10px;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:6px}
.wa{display:inline-block;font-size:11.5px;font-weight:600;color:#fff;background:#25D366;border-radius:6px;padding:2px 7px;text-decoration:none;margin-left:4px;white-space:nowrap}.wa:hover{background:#1DA851}.it{padding:9px 12px;border-bottom:1px solid #F0F1F3;cursor:pointer}.it:hover{background:#FAFAFB}.it .t{display:flex;justify-content:space-between;gap:8px;font-weight:600;font-size:13.5px}.it .s{color:var(--gris);font-size:12.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.m{max-width:75%;padding:7px 10px;border-radius:8px;background:#fff;white-space:pre-wrap;word-wrap:break-word;font-size:13.5px}.m.yo{align-self:flex-end;background:#D9FDD3}.m small{display:block;color:var(--gris);font-size:11px;margin-top:3px;text-align:right}
.ficha{background:#fff;border-radius:8px;padding:10px 12px;font-size:13px;margin-bottom:6px;line-height:1.5}
input.f,select{padding:8px 10px;border:1px solid var(--borde);border-radius:8px;font-size:13.5px;background:#fff}
.rep{background:#fff;border:1px solid var(--borde);border-radius:10px;margin-bottom:8px}.rep summary{display:flex;align-items:center;gap:12px;padding:12px 16px;cursor:pointer;list-style:none}.rep summary::-webkit-details-marker{display:none}.rep summary:before{content:"";width:7px;height:7px;border-right:2px solid var(--gris);border-bottom:2px solid var(--gris);transform:rotate(-45deg);transition:.15s}.rep[open] summary:before{transform:rotate(45deg)}.rt{font-weight:700}.rk{color:var(--gris);font-size:12.5px;flex:1}.borrar{padding:4px 10px;font-size:12px;color:var(--rojo)}.rb{padding:0 16px 14px;border-top:1px solid var(--borde)}.rep h5{margin:12px 0 4px;font-size:13px}.dif{border:1px solid var(--borde);border-left:3px solid var(--ver);border-radius:8px;padding:10px 12px;margin:8px 0}.dt{display:flex;justify-content:space-between;align-items:center;gap:8px}.dif pre{white-space:pre-wrap;font-family:inherit;background:var(--fondo);border-radius:6px;padding:8px 10px;margin:6px 0 0;font-size:13px}.rep h4{margin:0 0 2px}.rep ul{margin:6px 0;padding-left:18px}.rep .kv{display:flex;gap:16px;flex-wrap:wrap;margin:8px 0;font-size:13px}.rep .kv b{font-size:16px;display:block}
.conf{max-width:760px}.conf .card{padding:14px 16px;margin-bottom:12px}.conf h4{margin:0 0 6px}
.cbar{display:flex;align-items:center;gap:10px;margin:-12px -12px 6px;padding:8px 12px;background:#F0F2F5;border-bottom:1px solid var(--borde);position:sticky;top:-12px;z-index:2}.cbar .cn{flex:1;min-width:0}.cbar .cn b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:15px}.cbar .cn small{color:var(--gris);font-size:12px}.cvolver{display:none;border:0;background:none;font-size:26px;line-height:1;padding:2px 8px 4px 0;color:var(--txt);cursor:pointer}
.av{flex:0 0 auto;width:38px;height:38px;border-radius:50%;background:#DFE5E7;color:#54656F;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px}.it{display:flex;gap:10px;align-items:center}.it .cu{flex:1;min-width:0}.it .t>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
details.ficha summary{cursor:pointer;font-weight:600;color:var(--gris);list-style:none}details.ficha summary::-webkit-details-marker{display:none}details.ficha[open] summary{margin-bottom:4px}
code{display:block;background:var(--neg);color:#25D366;padding:8px;border-radius:8px;margin:8px 0;font-size:12px;word-break:break-all}
@media(max-width:640px){header{gap:1px;padding:0 8px;overflow-x:auto;white-space:nowrap}header a{font-size:0}header a:after{content:"\\2190";font-size:18px}.tab{padding:5px 6px;font-size:12px}header b{font-size:14px;margin-right:4px}.subtabs{overflow-x:auto}.subtabs button{white-space:nowrap}body{overflow-x:hidden}}
@media(max-width:760px){#v-chats .barra{position:sticky;top:54px;z-index:3;background:var(--fondo);margin:-10px -10px 0;padding:10px;flex-wrap:nowrap}#v-chats .barra input,#v-chats .barra select{font-size:16px}#v-chats .barra select{max-width:42%}
 .chats{display:block}.lista{max-height:none!important;margin:0 -10px;border-radius:0;border-left:0;border-right:0}.it{padding:12px 14px}.it .t{font-size:15px}.it .s{font-size:13.5px}.av{width:44px;height:44px;font-size:17px}
 .conv{display:none!important}body.abierto{overflow:hidden}body.abierto .conv{display:flex!important;position:fixed;inset:0;z-index:20;border:0;border-radius:0;min-height:0;padding:12px 10px calc(12px + env(safe-area-inset-bottom))}
 .cbar{margin:-12px -10px 6px;padding:8px 10px;padding-top:calc(8px + env(safe-area-inset-top));top:-12px}.cvolver{display:block}.m{max-width:85%;font-size:15px}.ficha{font-size:14px}}
@media(max-width:1000px){.kpis{grid-template-columns:repeat(3,1fr)}.grid{grid-template-columns:1fr}.asis{height:460px}.chats{grid-template-columns:1fr;height:auto}.lista{max-height:45vh}.conv{min-height:60vh}td.p{display:none}main{padding:10px}header{padding:0 10px}header b{margin-right:4px}.tab{padding:6px 8px;font-size:13px}}
.gr{max-width:900px}.gr .top{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.gr .top h2{margin:0;font-size:17px;flex:1;min-width:200px}
.gm{background:#fff;border:1px solid var(--borde);border-radius:12px;padding:12px 14px;margin-bottom:12px}.gm.env{border-color:var(--ver);background:#F6FCF8}.gm.desc{opacity:.55}
.gm .gh{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.gm .hr{font-weight:800;font-size:15px}.gm .tp{background:var(--fondo);border-radius:99px;padding:2px 9px;font-size:12px;color:var(--gris);font-weight:600}.gm .pr{font-weight:700;flex:1;min-width:140px}
.gm .ok{color:var(--ver);font-weight:700;font-size:12.5px}.gm .pq{font-size:12.5px;color:var(--gris);margin:2px 0}.gm .ft{font-size:12.5px;color:#92400E;background:#FFFBEB;border-radius:8px;padding:5px 9px;margin:6px 0}
.gm textarea{width:100%;box-sizing:border-box;min-height:170px;border:1px solid var(--borde);border-radius:10px;padding:10px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;resize:vertical;background:#FAFAF9}
.gm .ac{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.gm .falta{font-size:12.5px;color:#B45309;font-weight:600}
.gconf{font-size:12.5px;color:var(--gris);background:#fff;border:1px dashed var(--borde);border-radius:10px;padding:10px 12px;margin-top:16px;line-height:1.6}
.ghist{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.ghist button{border:1px solid var(--borde);background:#fff;border-radius:99px;padding:3px 10px;font-size:12px;cursor:pointer}
</style><script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script></head><body>
<header><b>WhatsApp</b><button class="tab on" data-v="chats">Chats</button><button class="tab" data-v="grupos">Grupos</button><button class="tab" data-v="conf">Conexión</button><a href="/panel">Panel principal</a></header>
<main>
<section id="v-res" hidden>
  <div class="barra"><span class="estado" id="estado"></span><span style="flex:1"></span><div class="seg" id="periodo"><button data-p="dia" class="on">Hoy</button><button data-p="semana">7 días</button><button data-p="mes">30 días</button></div><button class="btn" id="bAnalizar">Analizar ahora</button></div>
  <div class="kpis" id="kpis"></div>
  <div class="grid">
    <div class="card">
      <h3>Para hacer</h3>
      <div class="subtabs" id="st"><button data-l="sin" class="on">Responder ya<span id="n-sin"></span></button><button data-l="esc">Escribirles<span id="n-esc"></span></button><button data-l="cot">Esperan cotización<span id="n-cot"></span></button><button data-l="ven">Ventas<span id="n-ven"></span></button></div>
      <div class="scroll"><table id="tabla"></table></div>
    </div>
    <div class="lado">
      <div class="card asis">
        <h3>Asistente</h3>
        <div class="msgs" id="msgs"><div class="b a">Preguntame lo que quieras sobre los chats del 805. Por ejemplo: a quién le tenías que mandar un producto, qué se pidió más hoy o quién quedó sin respuesta.</div></div>
        <div class="sug" id="sug"><button>Qué productos se pidieron más hoy</button><button>A quién tengo que responder primero</button><button>Qué cotizaciones quedaron pendientes</button></div>
        <form class="comp" id="fAsis"><input id="pregunta" placeholder="Escribí tu pregunta" autocomplete="off"><button class="btn p">Enviar</button></form>
      </div>
      <div class="card"><h3>Chats nuevos por día <span class="cnt">14 días</span></h3><div class="bars" id="barras"></div><h3 style="border-top:1px solid var(--borde)">Más pedidos <span class="cnt">7 días</span></h3><div class="prods" id="lProd"></div></div>
    </div>
  </div>
</section>
<section id="v-chats" hidden>
  <div class="barra"><input class="f" id="q" placeholder="Buscar nombre, número o producto" style="flex:1;min-width:180px"><select id="f"><option value="todos">Todos</option><option value="urgentes">Urgentes</option><option value="calientes">Calientes</option><option value="sin">Sin responder</option><option value="cotizar">Esperan cotización</option><option value="grupos">Grupos</option><option value="archivados">Archivados</option></select></div>
  <div class="chats"><div class="card lista" id="lista"></div><div class="conv" id="conv"><div class="vacio">Elegí un chat. Esta vista es solo lectura: para responder usá el celular.</div></div></div>
</section>
<section id="v-reps" hidden>
  <div class="barra"><button class="btn p" id="bDiario">Generar reporte de hoy</button><button class="btn" id="bSemanal">Generar reporte semanal</button><span class="estado">Se generan solos a las 21:00, y los domingos el semanal.</span></div>
  <div id="reps"></div>
</section>
<section id="v-grupos" hidden><div class="gr">
  <div class="top"><h2 id="gTit">Mensajes para los grupos</h2><button class="btn" id="gHoy" hidden>Volver a hoy</button><button class="btn" id="gGen">Generar de nuevo</button></div>
  <div class="estado" id="gEst" style="margin:-4px 0 12px">Se generan solos todos los días a las 7:00 con el estilo de lo que ya mandamos, los reportes y lo que más piden. Las fotos las ponen ustedes.</div>
  <div id="gLista"><div class="vacio">Cargando…</div></div>
  <div class="ghist" id="gHist"></div>
  <div class="gconf"><b>Cómo aprende.</b> Usa como ejemplos los mensajes que mandamos en los grupos: el chat exportado que se sube acá, los que el lector ve salir del 805 y los que marcás como enviados (si los editaste, aprende de tu corrección). Lo que descartás no lo vuelve a proponer.<br>
  <span id="gEstilo"></span><br>
  <label class="btn" style="display:inline-block;margin-top:6px">Subir chat exportado (.zip o .txt)<input type="file" id="gFile" accept=".zip,.txt" hidden></label> <span id="gImp"></span><br>
  <label style="display:inline-flex;gap:6px;align-items:center;margin-top:8px"><input type="checkbox" id="gTg"> Avisarme por Telegram cuando estén listos</label></div>
</div></section>
<section id="v-conf" hidden><div class="conf">
  <div class="card"><h4>Estado del lector</h4><div id="confEstado" class="estado"></div></div>
  <div class="card"><h4>Vincular con QR</h4>
    <div class="estado">En el celular del 805, en Termux, corré este comando. El QR aparece acá; escanealo desde WhatsApp Business, Dispositivos vinculados, Vincular un dispositivo.</div>
    <code>QR=1 bash -c "$(curl -sL https://raw.githubusercontent.com/ManuelBerasategui/teimportamos-agentes/main/lector/termux.sh)"</code>
    <div id="qrBox" class="estado" style="display:inline-block;padding:10px;border:1px solid var(--borde);border-radius:10px;min-width:120px">Esperando QR</div></div>
  <div class="card"><h4>Alertas por Telegram</h4>
    <ol class="estado" style="line-height:1.7;margin:4px 0 10px;padding-left:18px"><li>En Telegram abrí @BotFather, /newbot, y poné un nombre. Te da un token.</li><li>En Cloudflare, cotizador, Settings, Variables: agregá TELEGRAM_TOKEN (tipo Secret).</li><li>Abrí tu bot y escribile /start.</li><li>Tocá Conectar Telegram.</li></ol>
    <button class="btn p" id="bTg">Conectar Telegram</button> <button class="btn" id="bProbar">Probar alertas</button> <span id="tgRes" class="estado"></span></div>
</div></section>
</main>
<script>
const $=s=>document.querySelector(s);const api=(p,b)=>fetch('/panel/api/805/'+p,b?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}:{}).then(r=>r.json());
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const hora=ts=>{if(!ts)return'';const d=new Date(ts),h=new Date();return d.toDateString()===h.toDateString()?d.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',hour12:false}):d.toLocaleDateString('es-AR',{day:'2-digit',month:'2-digit'})};
const hace=ts=>{const m=Math.round((Date.now()-ts)/60000);return m<60?m+' min':m<1440?Math.round(m/60)+' h':Math.round(m/1440)+' d'};
const tel=c=>/^\\d+$/.test(c)?'+'+c:c;
const sc=c=>c.puntaje?'<span class="sc '+({caliente:'c',tibio:'t',frio:'f'}[c.temp]||'s')+'">'+c.puntaje+'</span>':'';
const acc=a=>a?String(a).replace(/\\|p\\d$/,''):'';
const nom=c=>esc(c.nombre||tel(c.conv));
const ini=c=>{const n=String(c.nombre||'').replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9 ]/g,'').trim();return esc((n[0]||'#').toUpperCase())};
const movil=()=>matchMedia('(max-width:760px)').matches;
const waNum=c=>{const x=String(c.conv||'');if(/g\\.us|-/.test(x)||c.grupo)return '';const n=x.split('@')[0].split(':')[0].replace(/\\D/g,'');return n.length>=10&&n.length<=13?n:''};
const wa=c=>waNum(c)?' <a class="wa" href="https://wa.me/'+waNum(c)+'" target="_blank" rel="noopener" title="Abrir este chat en WhatsApp">WhatsApp</a>':'';
// Horas sin mensajes que cuentan (la noche, de 0 a 8 h de Argentina, no suma): misma regla que el cartel rojo del panel
const silencioDia=(a,b)=>{if(b-a>3*864e5)return(b-a)/36e5;let n=0;for(let t=a;t<b;t+=3e5)if(new Date(t-108e5).getUTCHours()>=8)n+=Math.min(3e5,b-t);return n/36e5};
let datos=null,per='dia',lista='sin';
async function cargar(){datos=await api('resumen');pintar()}
function fila(c,extra,txt){return '<tr data-c="'+esc(c.conv)+'"><td class="n"><b>'+nom(c)+'</b>'+(c.nombre?'<small>'+tel(c.conv)+'</small> ':'')+sc(c)+wa(c)+'</td><td class="p">'+esc(c.producto||'')+'</td><td class="a">'+esc(txt!==undefined?txt:(acc(c.accion)||c.resumen||c.ult_texto||''))+'</td><td class="h">'+extra+'</td></tr>'}
function pintarLista(){const d=datos;if(!d)return;let h='';
 if(lista==='sin')h=d.sinResponder.map(c=>fila(c,hace(c.ult_cliente_ts),acc(c.accion)||c.ult_texto)).join('');
 if(lista==='esc')h=d.escribiles.map(c=>fila(c,hora(c.ult_ts))).join('');
 if(lista==='cot')h=d.cotPend.map(c=>fila(c,hace(c.ult_cliente_ts||c.ult_ts))).join('');
 if(lista==='ven')h=d.ventasRec.map(v=>fila({conv:v.conv,nombre:v.nombre,producto:v.producto},hora(v.ts),v.dato)).join('');
 $('#tabla').innerHTML=h||'<tr><td class="vacio">Nada por acá</td></tr>'}
function pintar(){const d=datos;if(!d)return;const p=d[per];
 const k=[['Chats nuevos',p.nuevos,'#1FA855'],['Cotizaciones',p.cotizaciones,'#EA5B0C',p.chatsCotizados+' chats'],['Ventas',p.ventas,'#2563EB'],['Sin responder',p.sinResponder,'#DC2626','últimas 72 h'],['Respuesta',p.respuestaMin==null?'-':p.respuestaMin+' min','#6B7280','mediana'],['Conversión',p.conversion==null?'-':p.conversion+'%','#0B0B0B','cotizado a venta']];
 $('#kpis').innerHTML=k.map(x=>'<div class="kpi" style="--c:'+x[2]+'"><small>'+x[0]+'</small><div>'+x[1]+'</div>'+(x[3]?'<i>'+x[3]+'</i>':'')+'</div>').join('');
 $('#n-sin').textContent=d.sinResponder.length;$('#n-esc').textContent=d.escribiles.length;$('#n-cot').textContent=d.cotPend.length;$('#n-ven').textContent=d.ventasRec.length;pintarLista();
 const ser=Object.entries(d.nuevosPorDia||{}),mx=Math.max(1,...ser.map(x=>x[1]));$('#barras').innerHTML=ser.map(([k,v],i)=>'<div class="'+(i===ser.length-1?'hoy':'')+'" title="'+k+': '+v+'" style="height:'+(v/mx*100)+'%"><span>'+v+'</span></div>').join('');
 $('#lProd').innerHTML=(d.productos||[]).map(x=>'<span>'+esc(x.producto)+'<b>'+x.n+'</b></span>').join('')||'<span class="vacio">Sin datos todavía</span>';
 const e=d.estado,ult=d.ultimo,ok=ult&&silencioDia(ult,Date.now())<6&&!(e?.evento==='logged_out'&&(e.cuando||0)>ult);
 $('#estado').innerHTML=!d.configurado?'<span class="punto" style="background:#DC2626"></span>Lector sin configurar':'<span class="punto" style="background:'+(ok?'#1FA855':'#DC2626')+'"></span>'+(ult?(ok?'Conectado':'Sin datos recientes')+' · último mensaje hace '+hace(ult):'Esperando el primer mensaje');
 $('#confEstado').innerHTML=$('#estado').innerHTML+'<br>Telegram: '+(d.telegram?'conectado':'no conectado')}
document.querySelectorAll('#periodo button').forEach(b=>b.onclick=()=>{per=b.dataset.p;document.querySelectorAll('#periodo button').forEach(x=>x.classList.toggle('on',x===b));pintar()});
document.querySelectorAll('#st button').forEach(b=>b.onclick=()=>{lista=b.dataset.l;document.querySelectorAll('#st button').forEach(x=>x.classList.toggle('on',x===b));pintarLista()});
document.addEventListener('click',e=>{if(e.target.closest('a.wa'))return;const it=e.target.closest('[data-c]');if(it&&it.dataset.c&&it.dataset.c!=='undefined')abrir(it.dataset.c)});
let actual=null,empuje=false;
async function abrir(conv){actual=conv;vista('chats');if(decodeURIComponent(location.hash.slice(1))!==conv){location.hash=encodeURIComponent(conv);empuje=true}document.body.classList.add('abierto');const r=await api('chat?conv='+encodeURIComponent(conv));if(actual!==conv)return;const c=r.conv||{conv};
 $('#conv').innerHTML='<div class="cbar"><button class="cvolver" onclick="volver()" aria-label="Volver a los chats">&#8249;</button><div class="av">'+ini(c)+'</div><div class="cn"><b>'+nom(c)+'</b><small>'+esc(tel(conv))+'</small></div>'+sc(c)+wa(c)+'</div>'+
 '<details class="ficha"'+(movil()?'':' open')+'><summary>Ficha del cliente</summary>'+(c.producto?'<b>Busca:</b> '+esc(c.producto):'')+(c.resumen?'<br>'+esc(c.resumen):'')+(acc(c.accion)?'<br><b>Pendiente:</b> '+esc(acc(c.accion)):'')+'<br><a class="btn" style="padding:3px 8px;margin-top:6px;text-decoration:none;display:inline-block" href="/panel/busquedas?informe=1&producto='+encodeURIComponent(c.producto||'')+'&cliente='+encodeURIComponent(nom(c))+'&tel='+encodeURIComponent(conv)+'">📄 Encargar informe</a>'+'<br><span class="estado">'+(r.hitos||[]).map(h=>h.tipo+' '+hora(h.ts)).join(' · ')+'</span> <button class="btn" style="padding:3px 8px;margin-top:6px" onclick="archivar(\\''+esc(conv)+'\\','+(c.archivado?0:1)+')">'+(c.archivado?'Desarchivar':'Archivar (no es cliente)')+'</button></details>'+
 r.mensajes.map(m=>'<div class="m '+(m.yo?'yo':'')+'">'+(!m.yo&&m.autor_nombre&&c.grupo?'<b>'+esc(m.autor_nombre)+'</b>\\n':'')+esc(m.texto)+'<small>'+hora(m.ts)+'</small></div>').join('');$('#conv').scrollTop=1e9}
function volver(){if(empuje){empuje=false;history.back()}else cerrar()}
function cerrar(){actual=null;empuje=false;document.body.classList.remove('abierto');if(location.hash)history.replaceState(null,'',location.pathname+location.search)}
window.addEventListener('hashchange',()=>{const h=decodeURIComponent(location.hash.slice(1));if(!h)cerrar();else if(h!==actual)abrir(h)});
async function archivar(conv,si){await api('archivar',{conv,si});abrir(conv);listar();cargar()}
async function listar(){const l=await api('chats?f='+$('#f').value+'&q='+encodeURIComponent($('#q').value));$('#lista').innerHTML=l.map(c=>'<div class="it" data-c="'+esc(c.conv)+'"><div class="av">'+ini(c)+'</div><div class="cu"><div class="t"><span>'+nom(c)+' '+sc(c)+'</span><span class="estado">'+hora(c.ult_ts)+'</span></div><div class="s">'+esc(c.producto?c.producto+' · ':'')+esc(($('#f').value==='urgentes'&&c.accion?'Hacer: '+c.accion.split('|p')[0]:c.ult_texto)||'')+'</div></div></div>').join('')||'<div class="vacio">Sin chats</div>'}
async function reportes(){const l=await api('reportes');$('#reps').innerHTML=l.map((r,ix)=>{const d=r.datos||{},m=d.metricas||{},ia=d.ia||{};const titulo=(r.tipo==='805_semanal'?'Semanal':'Diario')+' · '+new Date(r.desde).toLocaleDateString('es-AR')+(r.tipo==='805_semanal'?' al '+new Date(r.hasta-1).toLocaleDateString('es-AR'):'');
 const dif=(ia.difusion||[]).map((x,k)=>'<div class="dif"><div class="dt"><b>'+esc(x.producto)+'</b><button class="btn" data-copiar="'+ix+'-'+k+'">Copiar mensaje</button></div><div class="estado">'+esc(x.por_que||'')+'</div><pre id="m-'+ix+'-'+k+'">'+esc(x.mensaje||'')+'</pre></div>').join('');
 return '<details class="rep"'+(ix===0?' open':'')+'><summary><span class="rt">'+titulo+'</span><span class="rk">'+(m.nuevos??0)+' nuevos · '+(m.cotizaciones??0)+' cotizaciones · '+(m.ventas??0)+' ventas</span><button class="btn borrar" data-borrar="'+esc(r.id)+'">Borrar</button></summary><div class="rb"><div class="estado">Generado '+new Date(r.creado).toLocaleString('es-AR')+'</div>'+(ia.titular?'<p><b>'+esc(ia.titular)+'</b></p>':'')+'<div class="kv"><div>Chats nuevos<b>'+(m.nuevos??0)+'</b></div><div>Cotizaciones<b>'+(m.cotizaciones??0)+'</b></div><div>Ventas<b>'+(m.ventas??0)+'</b></div><div>Sin responder<b>'+(m.sinResponder??0)+'</b></div><div>Respuesta<b>'+(m.respuestaMin??'-')+' min</b></div></div>'+
 (ia.claves?.length?'<h5>Claves</h5><ul>'+ia.claves.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+(ia.oportunidades?.length?'<h5>A quién escribir</h5><ul>'+ia.oportunidades.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+(ia.problemas?.length?'<h5>A mejorar</h5><ul>'+ia.problemas.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+(ia.grupos?'<h5>Grupos</h5><p>'+esc(ia.grupos)+'</p>':'')+(ia.recomendacion?'<h5>Recomendación</h5><p>'+esc(ia.recomendacion)+'</p>':'')+(dif?'<h5>Para mandar en los grupos</h5>'+dif:'')+'</div></details>'}).join('')||'<div class="vacio">Todavía no hay reportes</div>'}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-borrar]');if(b){e.preventDefault();if(!confirm('¿Borrar este reporte?'))return;await api('borrar-reporte',{id:b.dataset.borrar});reportes();return}
 const c=e.target.closest('[data-copiar]');if(c){const t=$('#m-'+c.dataset.copiar).textContent;try{await navigator.clipboard.writeText(t);c.textContent='Copiado'}catch(x){c.textContent='No se pudo copiar'}setTimeout(()=>c.textContent='Copiar mensaje',1500)}});
// Grupos: 4 mensajes por día
let gDia='';const gApi=(p,b)=>api('grupos/'+p,b);
const TIPOS={combo:'Combo',lista:'Lista de precios',producto:'Producto',tendencia:'Tendencia',comunidad:'Comunidad',urgencia:'Urgencia',estacional:'Estacional'};
function gCard(m){const env=m.estado==='enviado',des=m.estado==='descartado',txt=env&&m.final?m.final:m.texto,falta=/\\[(PRECIO|TOTAL)\\]/.test(txt);
 return '<div class="gm'+(env?' env':'')+(des?' desc':'')+'" data-g="'+esc(m.id)+'"><div class="gh"><span class="hr">'+esc(m.hora||'')+'</span><span class="tp">'+esc(TIPOS[m.tipo]||m.tipo||'Mensaje')+'</span><span class="pr">'+esc(m.producto||'')+'</span>'+(env?'<span class="ok">✓ Enviado</span>':des?'<span class="estado">Descartado</span>':'')+'</div>'+
 (m.por_que?'<div class="pq">'+esc(m.por_que)+'</div>':'')+(m.foto?'<div class="ft">📷 '+esc(m.foto)+'</div>':'')+
 '<textarea data-t>'+esc(txt)+'</textarea>'+(falta?'<div class="falta">Completá los [PRECIO] antes de mandarlo.</div>':'')+
 '<div class="ac"><button class="btn p" data-ga="copiar">Copiar</button>'+(env?'<button class="btn" data-ga="nuevo">Desmarcar</button>':'<button class="btn" data-ga="enviado">Marcar enviado</button>')+'<button class="btn" data-ga="otra">Otra versión</button>'+(des?'':'<button class="btn" data-ga="descartado">Descartar</button>')+'</div></div>'}
async function grupos(dia){gDia=dia||'';const d=await gApi(gDia?'?dia='+gDia:'');gDia=d.dia;const hoy=d.dia===d.hoy;
 $('#gTit').textContent='Mensajes para los grupos · '+(hoy?'hoy':d.dia.split('-').reverse().join('/'));$('#gHoy').hidden=hoy;$('#gGen').hidden=!hoy;
 $('#gLista').innerHTML=d.mensajes.length?d.mensajes.map(gCard).join(''):'<div class="vacio">'+(hoy?'Todavía no están los de hoy (se arman desde las 7:00). Tocá Generar de nuevo para hacerlos ya.':'Ese día no hubo mensajes.')+'</div>';
 $('#gHist').innerHTML=d.historial.length?'<span class="estado" style="align-self:center">Días anteriores:</span>'+d.historial.map(h=>'<button data-gd="'+h.dia+'">'+h.dia.slice(8)+'/'+h.dia.slice(5,7)+' · '+(h.env||0)+'/'+h.n+' enviados</button>').join(''):'';
 const e=d.estilo;$('#gEstilo').textContent='Ejemplos de estilo: '+e.exportados+' del chat exportado, '+e.del_lector+' vistos por el lector en grupos, '+e.del_panel+' marcados desde acá.'+(e.exportados?'':' Subí el chat exportado de un grupo para que copie mejor el estilo.');
 $('#gTg').checked=d.telegram}
$('#gGen').onclick=async e=>{if($('#gLista .gm')&&!confirm('¿Rehacer los mensajes de hoy? Los que ya marcaste enviados se quedan.'))return;e.target.disabled=true;e.target.textContent='Generando… (hasta 1 min)';const r=await gApi('generar',{dia:gDia}).catch(()=>({}));e.target.disabled=false;e.target.textContent='Generar de nuevo';if(!r.ok)alert(r.error||'No se pudo generar');grupos(gDia)};
$('#gHoy').onclick=()=>grupos('');
$('#gTg').onchange=e=>gApi('telegram',{si:e.target.checked});
document.addEventListener('click',async e=>{const h=e.target.closest('[data-gd]');if(h){grupos(h.dataset.gd);return}
 const b=e.target.closest('[data-ga]');if(!b)return;const card=b.closest('[data-g]'),id=card.dataset.g,ta=card.querySelector('[data-t]'),a=b.dataset.ga;
 if(a==='copiar'){try{await navigator.clipboard.writeText(ta.value);b.textContent='Copiado ✓'}catch(x){ta.select();document.execCommand('copy');b.textContent='Copiado ✓'}setTimeout(()=>b.textContent='Copiar',1600);return}
 if(a==='otra'){const p=prompt('¿Qué querés distinto? (opcional: otro producto, más corto, con urgencia…)','');if(p===null)return;b.disabled=true;b.textContent='Pensando…';const r=await gApi('otra',{id,pedido:p}).catch(()=>({}));if(!r.ok)alert(r.error||'No se pudo');grupos(gDia);return}
 b.disabled=true;await gApi('marcar',{id,estado:a,texto:a==='enviado'?ta.value:undefined});grupos(gDia)});
async function zipTxt(buf){const v=new DataView(buf),u=new Uint8Array(buf);let i=buf.byteLength-22;while(i>=0&&v.getUint32(i,true)!==0x06054b50)i--;if(i<0)throw new Error('zip');
 let p=v.getUint32(i+16,true),n=v.getUint16(i+10,true),cand=null;const dec=new TextDecoder();
 for(let k=0;k<n;k++){const met=v.getUint16(p+10,true),cs=v.getUint32(p+20,true),ln=v.getUint16(p+28,true),lx=v.getUint16(p+30,true),lc=v.getUint16(p+32,true),off=v.getUint32(p+42,true),nom=dec.decode(u.subarray(p+46,p+46+ln));
  if(/\\.txt$/i.test(nom)&&(!cand||/_chat\\.txt$/i.test(nom)))cand={met,cs,off};p+=46+ln+lx+lc}
 if(!cand)throw new Error('sin txt');const ini=cand.off+30+v.getUint16(cand.off+26,true)+v.getUint16(cand.off+28,true),datos=u.subarray(ini,ini+cand.cs);
 if(cand.met===0)return dec.decode(datos);const s=new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));return await new Response(s).text()}
$('#gFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('#gImp').textContent='Leyendo…';
 try{const t=/\\.zip$/i.test(f.name)?await zipTxt(await f.arrayBuffer()):await f.text();const r=await gApi('importar',{texto:t});$('#gImp').textContent=r.ok?'Listo: '+r.leidos+' mensajes de '+r.remitente+' ('+r.nuevos+' nuevos).':r.error;grupos(gDia)}
 catch(x){$('#gImp').textContent='No pude leer el archivo. Probá con el .txt de adentro del zip.'}e.target.value=''};
// Asistente
const hist=[];
function burbuja(t,quien){const d=document.createElement('div');d.className='b '+quien;d.innerHTML=quien==='a'?esc(t).replace(/\\+?(549\\d{8,11})/g,(m,n)=>'<a data-c="'+n+'">+'+n+'</a>'):esc(t);$('#msgs').appendChild(d);$('#msgs').scrollTop=1e9;return d}
async function preguntar(q){if(!q.trim())return;burbuja(q,'u');$('#pregunta').value='';const w=burbuja('Buscando en los chats…','a');w.style.color='#9CA3AF';
 try{const r=await api('preguntar',{pregunta:q,historial:hist});w.remove();burbuja(r.respuesta,'a');hist.push({r:'u',t:q},{r:'a',t:r.respuesta})}catch(e){w.textContent='No pude responder. Probá de nuevo.'}}
$('#fAsis').onsubmit=e=>{e.preventDefault();preguntar($('#pregunta').value)};
document.querySelectorAll('#sug button').forEach(b=>b.onclick=()=>preguntar(b.textContent));
function vista(v){document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.v===v));document.querySelectorAll('main>section').forEach(s=>s.hidden=s.id!=='v-'+v);if(v==='chats')listar();if(v==='reps')reportes();if(v==='grupos')grupos('')}
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>vista(t.dataset.v));
$('#f').onchange=listar;let tq;$('#q').oninput=()=>{clearTimeout(tq);tq=setTimeout(listar,300)};
$('#bAnalizar').onclick=async e=>{e.target.disabled=true;e.target.textContent='Analizando…';const r=await api('analizar',{});e.target.textContent='Analizados '+(r.analizados||0);e.target.disabled=false;cargar()};
$('#bDiario').onclick=async e=>{e.target.disabled=true;await api('reporte',{tipo:'805_diario'});e.target.disabled=false;reportes()};
$('#bSemanal').onclick=async e=>{e.target.disabled=true;await api('reporte',{tipo:'805_semanal'});e.target.disabled=false;reportes()};
$('#bTg').onclick=async()=>{const r=await api('telegram',{});$('#tgRes').textContent=r.ok?'Conectado '+(r.nombre||''):r.error;cargar()};
$('#bProbar').onclick=async()=>{const r=await api('probar-alertas',{});$('#tgRes').textContent='Alertas enviadas: '+r.alertas};
let qrUlt='';async function qrPoll(){if($('#v-conf').hidden)return;const q=await api('qr');const box=$('#qrBox');if(q.estado==='paired'){box.innerHTML='<b style="color:#1FA855">Vinculado</b>';return}if(!q.qr){box.textContent='Esperando QR (corré el comando en Termux)';qrUlt='';return}if(q.qr===qrUlt)return;qrUlt=q.qr;box.innerHTML='';if(typeof QRCode==='undefined'){box.textContent='No cargó el dibujador de QR: recargá la página';qrUlt='';return}new QRCode(box,{text:q.qr,width:260,height:260,correctLevel:QRCode.CorrectLevel.L})}
setInterval(qrPoll,3000);
cargar();if(new URLSearchParams(location.search).get('v')==='grupos')vista('grupos');else if(new URLSearchParams(location.search).get('v')==='conf')vista('conf');else if(!location.hash)vista('chats');if(location.hash)abrir(decodeURIComponent(location.hash.slice(1)));
</script></body></html>`;
