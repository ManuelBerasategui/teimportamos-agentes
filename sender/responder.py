from pathlib import Path
"""Contesta los mensajes de WhatsApp que esperan respuesta, escribiendo como una persona (WhatsApp Web, ventana propia).
Uso:  python responder.py --prueba   -> muestra respuestas y seguimientos, NO abre WhatsApp ni envía nada
      python responder.py --prueba --solo-seguimientos -> vista previa de hasta 10 seguimientos
      python responder.py            -> contesta y hace seguimientos en WhatsApp Web
      python responder.py --escritorio --seguir -> usa el WhatsApp que ya tenés abierto (app o tu Chrome), sin QR
      python responder.py --seguir   -> queda andando y revisa cada 2 minutos hasta que lo cortes
Para frenarlo: Ctrl+C, un archivo llamado STOP en esta carpeta, o escribirle al bot de Telegram "pausar respuestas"."""
import ssl_fix  # noqa: F401  (certificados en Windows)
import random, re, sys, time, urllib.parse
from datetime import datetime
import json, urllib.request
from enviar import api, parar, AQUI, H_DESDE, H_HASTA, URL, TOKEN, variar, os
from demora import Demora

# LOG=archivo: todo lo que se ve en la ventana negra también queda en ese archivo (para revisarlo de afuera)
if os.environ.get("LOG"):
    class _Tee:
        def __init__(self, a, f): self.a, self.f = a, f
        def write(self, t):
            try: self.a.write(t)
            except Exception: pass
            try: self.f.write(t); self.f.flush()
            except Exception: pass
        def flush(self):
            try: self.a.flush()
            except Exception: pass
    _logf = open(AQUI / os.environ["LOG"], "a", encoding="utf-8")
    sys.stdout = _Tee(sys.stdout, _logf); sys.stderr = _Tee(sys.stderr, _logf)
# Sin horario: si lo prendés, corre. Para volver a usar HORA_DESDE/HORA_HASTA del .env poné RESP_HORARIO=1
if os.environ.get("RESP_HORARIO", "0") != "1": H_DESDE, H_HASTA = 0, 24

EXTRA_SEG = int(os.environ.get("RESP_EXTRA_SEG", "2"))          # segundos de más "leyendo" antes de escribir
PAUSA_MIN = int(os.environ.get("RESP_PAUSA_MIN_SEG", "8"))      # pausa entre un chat y el siguiente
PAUSA_MAX = int(os.environ.get("RESP_PAUSA_MAX_SEG", "20"))
COT_DIRECTO = False
COTIZ_MODO = os.environ.get("COTIZ_MODO", "revisar")             # revisar (guarda el PDF para que lo mandes vos) | enviar (lo manda solo)
DIAS = int(os.environ.get("RESP_DIAS", "14"))                     # cuántos días para atrás mira chats sin responder (máx. 14)
SEGUIMIENTOS = os.environ.get("RESP_SEGUIMIENTOS", "1") == "1"   # sin chats para contestar, manda los seguimientos del panel
SEG_MAX = int(os.environ.get("RESP_SEG_MAX", "30"))              # tope de seguimientos por corrida
TECLEO = float(os.environ.get("RESP_TECLEO", "1"))                # velocidad de tipeo: 1 = normal, 0.6 = más rápido, 1.5 = más lento
VENTANA = os.environ.get("VENTANA", "oculta")                # minimizada | oculta | visible
# Espera antes de contestar, en minutos desde el último mensaje del cliente (al azar entre los dos). 0 y 0 = contesta enseguida
DEMORA = Demora(float(os.environ.get("RESP_DEMORA_MIN", "5")), float(os.environ.get("RESP_DEMORA_MAX", "10")))
ESPERAN, PROXIMO = 0, 0   # chats que todavía están en su espera y segundos hasta el próximo
ENVIOS = []   # cotizaciones que aprobaste por Telegram (✅ Mandala): se mandan como un mensaje con el link
CAJA = 'footer div[contenteditable="true"]'

def pausado():
    """Archivo PAUSA en esta carpeta = la ventana sigue abierta y conectada, pero no contesta ni manda nada."""
    return (AQUI / "PAUSA").exists()

def dormir(seg, motivo=""):
    fin, antes = time.time() + seg, pausado()
    while time.time() < fin:
        if parar(): return False
        if pausado() != antes: return True   # lo activaste o pausaste: reacciona enseguida, sin esperar
        time.sleep(min(1, max(0, fin - time.time())))
    return True

def esperar_si_pausado():
    """Si está en pausa, espera (con la ventana abierta) hasta que lo actives. Devuelve False si lo cortaste."""
    if not pausado(): return True
    print(f"\n{datetime.now():%H:%M} · ⏸  EN PAUSA: WhatsApp abierto, no contesto nada. Para activarlo: doble clic en activar.bat")
    while pausado():
        if not dormir(3600): return False
    print(f"{datetime.now():%H:%M} · ▶  ACTIVADO: vuelvo a contestar.")
    return True

def escribir(pg, caja, texto):
    """Tipea letra por letra con ritmo irregular (como una persona un poco lenta)."""
    caja.click()
    for ch in texto:
        if parar(): return False
        if ch == "\n":
            pg.keyboard.press("Shift+Enter")
        else:
            pg.keyboard.type(ch)
        d = random.uniform(0.05, 0.14) * TECLEO
        if ch in ".,?!": d += random.uniform(0.1, 0.3) * TECLEO
        if random.random() < 0.02: d += random.uniform(0.3, 0.9) * TECLEO
        time.sleep(d)
    return True

def anotar_para_vos(it, d):
    """Deja en para_vos.txt (y en el panel, pestaña 'Para vos') los chats que quedaron para contestar a mano."""
    with open(AQUI / "para_vos.txt", "a", encoding="utf-8") as f:
        f.write(f"{datetime.now():%d/%m %H:%M} | {it['nombre'] or '?'} | +{it['conv']} | {d.get('resumen') or d.get('motivo', '')}\n")

def desde_ms():
    """RESP_DESDE (en .env, ej. 2026-11-02 21:05): ignora los chats cuyo último mensaje del cliente es anterior a esa hora
    (sirve cuando el panel estuvo caído y no registró lo que pasó en ese rato)."""
    v = os.environ.get("RESP_DESDE", "").strip()
    if not v: return 0
    try: return int(datetime.fromisoformat(v).timestamp() * 1000)
    except ValueError: sys.exit("RESP_DESDE tiene que ser fecha y hora así: 2026-11-02 21:05")

def hay_pendientes(sin_demora=False):
    """Devuelve (chats a contestar, cotizaciones para mandar) o None si está pausado. sin_demora: todos, aunque no hayan cumplido su espera (vista previa)."""
    global ENVIOS; ENVIOS = []   # nunca reusar la lista de una vuelta anterior (una ya mandada se mandaría de nuevo)
    r = api(f"/enviar/responder?limite=30&desde={desde_ms()}&dias={DIAS}")
    if r.get("pausado"): print("⏸  Pausado desde el bot de Telegram. Escribí 'reanudar respuestas' para seguir."); return None
    global QUEDAN
    if r.get("tope"): print("Llegué al tope de respuestas por hora. Espero."); QUEDAN = 1; return [], []
    QUEDAN = r.get("quedan", len(r["lista"]))
    global COT_DIRECTO; COT_DIRECTO = bool(r.get("cot_directo"))   # el servidor lo activa cuando confirmaste 7 cotizaciones bien seguidas
    global ESPERAN, PROXIMO
    ENVIOS = r.get("envios", [])
    lista, ESPERAN, PROXIMO = (r["lista"], 0, 0) if sin_demora else DEMORA.separar(r["lista"], time.time() * 1000)   # los que todavía no cumplieron su espera quedan para la próxima vuelta
    QUEDAN = max(0, QUEDAN - ESPERAN)   # los que esperan no frenan los seguimientos: se hacen mientras tanto
    return lista[:10], r.get("cotizaciones", [])

QUEDAN = 0   # chats sin contestar que quedan en total (si hay, no se hacen seguimientos)

def api_texto(path, body):
    req = urllib.request.Request(f"{URL}/lector{path}", data=json.dumps(body).encode(), method="POST", headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json", "User-Agent": "Mozilla/5.0 TeImportamos-Sender/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r: return r.read().decode("utf-8")

CAPS = ["Te paso la cotización 👆 con el detalle de cada producto y el total puesto. Cualquier duda me decís.",
        "Acá tenés la cotización en PDF, con el detalle y el total. Si querés avanzamos o ajustamos cantidades.",
        "Listo, te dejo la cotización armada. Fijate el detalle y me contás."]

def hacer_pdf(p, it):
    """Convierte la cotización (página del panel) en PDF con un Chrome sin ventana (el PDF solo sale en modo sin ventana)."""
    html = api_texto("/enviar/cotizacion-html", {"id": it["id"]})
    b = p.chromium.launch(); pg2 = b.new_page()
    pg2.set_content(html, wait_until="load")
    ruta = AQUI / f"Cotizacion_{it['num']}.pdf"
    pg2.pdf(path=str(ruta), format="A4", print_background=True); b.close()
    return ruta

ENVIAR = '[data-icon*="send"], [aria-label="Enviar"], button[aria-label="Enviar"]'

# Mira en WhatsApp Web (no en el panel) de quién es el último mensaje del chat abierto: True = del cliente,
# False = nuestro, None = no se pudo saber. El lector a veces no registra mensajes (por ejemplo si D1 estuvo caído).
JS_ULTIMO = """() => {
  const main = document.querySelector('#main'); if (!main) return null;
  // 1) La "colita" de la burbuja: cada tanda de mensajes de un mismo lado empieza con tail-in (cliente) o tail-out (nuestra)
  const t = [...main.querySelectorAll('[data-icon="tail-in"], [data-icon="tail-out"]')];
  if (t.length) return t[t.length - 1].getAttribute('data-icon') === 'tail-in';
  // 2) Versiones viejas: data-id true_/false_ o clases message-in / message-out
  const ids = [...main.querySelectorAll('[data-id]')].map(e => e.getAttribute('data-id')).filter(i => /^(true|false)_/.test(i));
  if (ids.length) return ids[ids.length - 1].startsWith('false_');
  const m = [...main.querySelectorAll('.message-in, .message-out')];
  return m.length ? m[m.length - 1].classList.contains('message-in') : null;
}"""

JS_ULTIMO_TEXTO = """() => {
  const main = document.querySelector('#main'); if (!main) return '';
  const f = [...main.querySelectorAll('[data-id]')].filter(e => /^(true|false)_/.test(e.getAttribute('data-id')));
  return f.length ? (f[f.length - 1].innerText || '') : '';
}"""
RE_BOT_DERIVA = re.compile(r"derivar con alguien del equipo|le avis[eé] a (nuestro|el) equipo", re.I)

def ultimo_es_aviso_bot(pg):
    # el último mensaje del chat es el aviso automatico de la IA de WhatsApp Business ("Te voy a derivar..."), no algo que escribiste vos
    try: return bool(RE_BOT_DERIVA.search(pg.evaluate(JS_ULTIMO_TEXTO) or ""))
    except Exception: return False

def ultimo_del_cliente(pg):
    for _ in range(8):   # los mensajes tardan un poco en dibujarse
        try:
            r = pg.evaluate(JS_ULTIMO)
            if r is not None: return r
        except Exception: pass
        time.sleep(1)
    return None

def _norm(t): return re.sub(r"\s+", " ", str(t or "")).strip()

JS_ULT_FILA = """() => {
  const main = document.querySelector('#main'); if (!main) return '';
  const filas = [...main.querySelectorAll('[role="row"]')].filter(e => (e.innerText || '').trim());
  if (filas.length) return filas[filas.length - 1].innerText || '';
  const m = [...main.querySelectorAll('.message-in')]; return m.length ? (m[m.length - 1].innerText || '') : '';
}"""

def ultimo_texto_cliente(pg):
    """Texto de la última burbuja del chat abierto (cuando la última es del cliente)."""
    for js in (JS_ULT_FILA, JS_ULTIMO_TEXTO):
        try:
            t = pg.evaluate(js) or ""
            if t.strip(): return t
        except Exception: pass
    return ""

def _plano(t): return re.sub(r"[^a-z0-9ñ ]", "", re.sub(r"\s+", " ", str(t or "").lower().translate(str.maketrans("áéíóúü", "aeiouu")))).strip()

def mismo_mensaje(visto, del_panel):
    """La última burbuja que se ve es el mismo mensaje que evaluó el panel (la burbuja trae además la hora)."""
    a, b = _plano(visto), _plano(del_panel)
    if not a or not b: return False
    return b[:40] in a or (len(a) > 6 and re.sub(r"\s*\d{1,2} ?\d{2}( ?[ap] ?m)?$", "", a)[:40] in b)

def igual_a_lo_escrito(pg, texto):
    """La caja del chat abierto tiene exactamente lo que el agente escribió (si no, alguien tocó la ventana)."""
    try: return _norm(pg.locator(CAJA).first.inner_text()) == _norm(texto)
    except Exception: return False

def borrar_caja(pg):
    try: c = pg.locator(CAJA).first; c.click(); pg.keyboard.press("Control+A"); pg.keyboard.press("Delete")
    except Exception: pass

def debug_pantalla(pg, motivo):
    """Deja en debug_whatsapp.txt y debug.png cómo está la pantalla, para poder ajustar los botones si WhatsApp cambia."""
    try:
        iconos = pg.evaluate("() => [...new Set([...document.querySelectorAll('[data-icon]')].map(e => e.dataset.icon))]")
        labels = pg.evaluate("() => [...new Set([...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')))].slice(0, 80)")
        (AQUI / "debug_whatsapp.txt").write_text(f"{motivo}\n\nICONOS: {iconos}\n\nETIQUETAS: {labels}\n", encoding="utf-8")
        pg.screenshot(path=str(AQUI / "debug.png"))
    except Exception: pass

def mandar_pdf(pg, ruta, texto):
    """Adjunta el PDF como documento, le pone el texto y lo envía. Si algo falla deja todo lo que pudo hecho (en borrador) y avisa."""
    pg.locator('[data-icon*="plus"], [data-icon="attach-menu-plus"], [aria-label="Adjuntar"]').first.click(timeout=15000)
    try:
        with pg.expect_file_chooser(timeout=8000) as fc:
            pg.get_by_text(re.compile("Documento", re.I)).first.click()
        fc.value.set_files(str(ruta))
    except Exception:
        pg.set_input_files('input[type="file"]:not([accept*="image"])', str(ruta))
    pg.wait_for_selector(ENVIAR, timeout=30000)
    cap = pg.locator('div[contenteditable="true"]').last
    if not escribir(pg, cap, texto): raise RuntimeError("cortado")
    time.sleep(random.uniform(1.0, 2.5))
    pg.locator(ENVIAR).last.click()
    time.sleep(5)
    if pg.locator(ENVIAR).count(): raise RuntimeError("el PDF no se envió")

def guardar_cotizacion(p, c):
    """Modo revisión: deja el PDF en la carpeta cotizaciones y lo anota en para_vos.txt."""
    ruta = hacer_pdf(p, c); (AQUI / "cotizaciones").mkdir(exist_ok=True)
    nombre_pdf = re.sub(r"[^\w.-]+", "_", f"Cotizacion_{c['num']}_{c['nombre']}") + ".pdf"
    ruta.replace(AQUI / "cotizaciones" / nombre_pdf)
    with open(AQUI / "para_vos.txt", "a", encoding="utf-8") as f: f.write(f"{datetime.now():%d/%m %H:%M} | {c['nombre']} | +{c['conv']} | cotización N° {c['num']} (USD {c['total']}) lista para revisar y mandar: cotizaciones\\{nombre_pdf}\n")
    api("/enviar/cotizacion-guardada", {"id": c["id"]}); print(f"  Cotización N° {c['num']} guardada para revisar: cotizaciones\\{nombre_pdf}")

def mandar_envio(pg, e, fallidos):
    """Manda una cotización aprobada por Telegram: un mensaje con el link a la cotización (no adjunta archivos).
    No espera la demora ni mira quién escribió último: el cliente pidió la cotización y vos la aprobaste."""
    from playwright.sync_api import TimeoutError as PWTimeout
    print(f"\nCotización aprobada · {e.get('nombre') or 'sin nombre'} ({e['conv']}):\n  {e['texto']}")
    def fallo(motivo):
        fallidos.add(e["id"]); print(f"  No la pude mandar ({motivo}). Te llega por Telegram para que la mandes vos.")
        try: api("/enviar/envio-fallo", {"id": e["id"], "motivo": motivo})
        except Exception: pass
        return False
    try:
        ir(pg, f"https://web.whatsapp.com/send?phone={e['conv']}")
        try: pg.wait_for_selector(CAJA, timeout=45000)
        except PWTimeout: return fallo("no abrió el chat")
        if not dormir(random.uniform(4, 8) + EXTRA_SEG): return False
        caja = pg.locator(CAJA).first
        if caja.inner_text().strip(): return fallo("la caja del chat ya tenía texto")
        if not escribir(pg, caja, e["texto"]): return False
        time.sleep(random.uniform(1.0, 2.5))
        if not igual_a_lo_escrito(pg, e["texto"]): borrar_caja(pg); return fallo("alguien usó la ventana mientras escribía")
        caja.press("Enter"); time.sleep(3)
        if pg.locator(CAJA).first.inner_text().strip(): debug_pantalla(pg, f"cotización {e['conv']} no salió"); return fallo("no se envió")
    except Exception as ex:
        debug_pantalla(pg, f"cotización {e['conv']}: {ex}"); return fallo(str(ex).splitlines()[0][:80])
    for _ in range(3):   # que quede marcada aunque el panel tarde (si no, se mandaría de nuevo)
        try: api("/enviar/envio-hecho", {"id": e["id"]}); break
        except Exception: time.sleep(5)
    print("  Cotización enviada ✅"); return True

_ULT_REFRESCO = 0

# Números a los que NUNCA se les manda nada automático (pedido del dueño)
NO_TOCAR = {"5491127313568"}
_VACIAS = [0]

def abrir_chat(pg, conv):
    """Abre el chat por número. Si WhatsApp tarda o muestra un cartel, cierra el cartel y reintenta una vez (antes salteaba chats que sí existen)."""
    from playwright.sync_api import TimeoutError as PWTimeout
    for intento in range(2):
        try:
            pg.wait_for_selector(CAJA, timeout=45000 if intento == 0 else 60000); return True
        except PWTimeout:
            try:
                txt = pg.inner_text("body")[:4000].lower()
                if "inválido" in txt or "invalid" in txt or "no está en whatsapp" in txt or "isn't on whatsapp" in txt: return False
                pg.keyboard.press("Escape")
            except Exception: pass
            if intento == 0:
                print("  El chat tarda en abrir: reintento…")
                ir(pg, f"https://web.whatsapp.com/send?phone={conv}")
    return False

def mandar_seguimiento(pg, saltados):
    """Manda un seguimiento revisado del Worker, usando su borrador personalizado."""
    from playwright.sync_api import TimeoutError as PWTimeout
    try:
        # Los salteados se mandan al Worker para que traiga los siguientes (antes volvían siempre los mismos 20 y quedaba "nada para contestar")
        excl = ",".join(sorted(saltados))[-3000:]
        d = api(f"/seguimientos?limite=20&listos=1&excluir={excl}")
        if d.get("aviso"): print(f"  {d['aviso']}")
        lista = [x for x in d.get("lista", []) if x.get("conv") not in saltados and x.get("revisado") and x.get("borrador") and not x.get("dueno")]
        global _ULT_REFRESCO
        if not lista and d.get("sin_revisar", 0) and time.time() - _ULT_REFRESCO > 600:
            # Quedan seguimientos que la IA todavía no revisó: le pido que revise otra tanda (como mucho cada 10 minutos)
            _ULT_REFRESCO = time.time()
            print(f"  Quedan {d['sin_revisar']} seguimientos sin revisar por la IA: pido otra tanda…")
            d = api(f"/seguimientos?refrescar=1&limite=20&listos=1&excluir={excl}")
            lista = [x for x in d.get("lista", []) if x.get("conv") not in saltados and x.get("revisado") and x.get("borrador") and not x.get("dueno")]
    except Exception as e:
        print(f"  No pude traer los seguimientos ({e})."); return False
    lista = [x for x in lista if re.sub(r"\D", "", str(x.get("conv", ""))) not in NO_TOCAR]
    for s in lista:
        if parar() or pausado(): return False
        texto = str(s.get("borrador") or "").strip()
        if not texto: continue
        print(f"\nSeguimiento · {s.get('nombre', 'sin nombre')} ({s['conv']}): {texto}")
        try:
            ir(pg, f"https://web.whatsapp.com/send?phone={s['conv']}")
            if not abrir_chat(pg, s["conv"]): print("  No abrió el chat (¿número sin WhatsApp?). Lo salteo."); saltados.add(s["conv"]); continue
            if not dormir(random.uniform(2, 4)): return False
            ult = ultimo_del_cliente(pg)
            if ult is None:   # la charla todavía no cargó (WhatsApp Web recién vinculado no trae el historial): espero un poco y vuelvo a mirar
                dormir(4); ult = ultimo_del_cliente(pg)
            if ult is True:
                # Que el cliente haya escrito último no frena solo: el panel ya leyó la charla y decidió que no hace falta contestarle
                # ("dale, mañana te aviso", "gracias", "lo veo"). Se manda solo si lo último que se ve es ESE mismo mensaje (no algo nuevo).
                visto = ultimo_texto_cliente(pg)
                if s.get("cli_ultimo") and s.get("ult_cli_txt") and mismo_mensaje(visto, s["ult_cli_txt"]):
                    print(f"  El cliente escribió último (\"{_norm(s['ult_cli_txt'])[:60]}\"), pero por la charla no hace falta contestarle: mando el seguimiento.")
                else:
                    print("  El cliente escribió algo nuevo después de nuestro último mensaje: no mando seguimiento (hay que contestarle)."); saltados.add(s["conv"]); continue
            if ult is False and s.get("ult_yo_txt"):
                # Lo último es nuestro pero NO es lo último que vio el panel: alguien ya le escribió a mano hace poco → eso es el seguimiento
                visto = ultimo_texto_cliente(pg)
                if visto.strip() and not mismo_mensaje(visto, s["ult_yo_txt"]):
                    print("  Ya le escribieron algo nuevo que el panel todavía no vio: cuenta como seguimiento, no mando otro.")
                    try: api("/enviar/seg-registrar", {"convs": [s["conv"]], "nota": "a mano (visto por la PC)"})
                    except Exception: pass
                    saltados.add(s["conv"]); continue
            if ult is None: print("  No se ve la charla en WhatsApp Web (no sincronizó el historial). Según el panel el último mensaje es nuestro: mando igual.")
            caja = pg.locator(CAJA).first
            if caja.inner_text().strip(): print("  La caja ya tenía texto. Lo salteo."); saltados.add(s["conv"]); continue
            if not escribir(pg, caja, texto): return False
            time.sleep(random.uniform(0.8, 2.0))
            if not igual_a_lo_escrito(pg, texto): borrar_caja(pg); print("  Alguien usó esta ventana mientras escribía: no lo mando."); saltados.add(s["conv"]); continue
            caja.press("Enter"); time.sleep(3)
            if pg.locator(CAJA).first.inner_text().strip(): print("  No se envió (la caja sigue con texto)."); saltados.add(s["conv"]); continue
        except Exception as e:
            debug_pantalla(pg, f"seguimiento {s['conv']}: {e}"); print(f"  Falló ({str(e).splitlines()[0]})."); saltados.add(s["conv"]); continue
        api("/enviar/hecho", {"conv": s["conv"]}); print("  Seguimiento enviado ✅"); return True
    return False

ESCRITORIO = os.environ.get("ESCRITORIO", "app")   # app = WhatsApp de escritorio | chrome = tu WhatsApp Web ya abierto en Chrome

def main_escritorio(seguir):
    """Usa el WhatsApp que ya tenés abierto con sesión (app de escritorio o WhatsApp Web en tu Chrome): abre el chat con el
    mensaje ya escrito, espera el tiempo que tardaría una persona y aprieta Enter. Mientras corre, no uses el teclado ni el mouse."""
    from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout
    import webbrowser, pyautogui, pygetwindow as gw
    def al_frente():
        w = gw.getActiveWindow()
        return w is not None and "whatsapp" in (w.title or "").lower()
    def traer():
        for w in gw.getAllWindows():
            if "whatsapp" in (w.title or "").lower() and w.title.strip():
                try: w.activate()
                except Exception: pass
                time.sleep(1); return al_frente()
        return False
    enviados, saltados, seg_saltados, seg_enviados = 0, set(), set(), 0
    print(f"Modo escritorio ({'app de WhatsApp' if ESCRITORIO == 'app' else 'WhatsApp Web en tu Chrome'}). Mientras está ACTIVO no uses el teclado ni el mouse (aprieta Enter en WhatsApp). Para usar la PC: pausar.bat. Para cerrarlo: Ctrl+C.")

    def abrir_y_enviar(conv, mensaje, espera):
        """Abre el chat con el mensaje puesto, espera y aprieta Enter. True = salió, False = no se mandó (queda para después)."""
        texto = urllib.parse.quote(mensaje)
        if ESCRITORIO == "chrome": webbrowser.open(f"https://web.whatsapp.com/send?phone={conv}&text={texto}")
        else: os.startfile(f"whatsapp://send?phone={conv}&text={texto}")
        print(f"  esperando {espera:.0f}s (lo que tardaría en leer y escribir)...")
        if not dormir(espera): return False
        if pausado() or parar():   # lo pausaste justo: no se manda y se borra lo que quedó escrito
            if al_frente(): pyautogui.hotkey("ctrl", "a"); pyautogui.press("delete")
            print("  Pausado justo antes de mandar: no lo mandé (se reintenta al activar)."); return False
        if not al_frente() and not traer():
            print("  WhatsApp no quedó al frente: no aprieto Enter (podría ir a otra ventana). Se reintenta después."); return False
        pyautogui.press("enter"); time.sleep(2)
        if ESCRITORIO == "chrome": time.sleep(2); pyautogui.hotkey("ctrl", "w")   # cierra la pestaña que abrió
        return True

    try:
        while not parar():
            if not esperar_si_pausado(): break
            if not (H_DESDE <= datetime.now().hour < H_HASTA):
                if not seguir: print("Fuera de horario, termino."); break
                print(f"{datetime.now():%H:%M} · fuera de horario: sigo a las {H_DESDE}:00.")
                if not dormir(300): break
                continue
            try: pend = hay_pendientes()
            except Exception as e:
                print(f"{datetime.now():%H:%M} · no pude hablar con el panel ({str(e).splitlines()[0][:80]}). Reintento en 1 minuto.")
                if not dormir(60): break
                continue
            if pend is None:   # pausado desde Telegram
                if not seguir: break
                if not dormir(120): break
                continue
            lista, cots = pend
            if cots:
                with sync_playwright() as p:
                    for c in cots:
                        try: guardar_cotizacion(p, c)
                        except Exception as e: print(f"  No pude guardar la cotización N° {c['num']} ({str(e).splitlines()[0]}).")
            lista = [x for x in lista if x["conv"] not in saltados]
            quedan = 0 if QUEDAN <= len(saltados) else QUEDAN
            if not lista:
                # Los seguimientos solo salen desde WhatsApp Web con borrador personalizado.
                if ESPERAN:
                    print(f"{datetime.now():%H:%M} · {ESPERAN} chat(s) esperando para contestar como una persona; el próximo en {max(1, round(PROXIMO / 60))} min.")
                    if not dormir(min(120, max(15, PROXIMO + 2))): break
                    continue
                if not seguir: print("No quedan chats para contestar."); break
                print(f"{datetime.now():%H:%M} · " + (f"quedan {quedan} sin contestar (otra PC o tope por hora)." if quedan else "no hay chats esperando respuesta.") + " Vuelvo a mirar en 2 minutos.")
                if not dormir(120): break
                continue
            print(f"\n{datetime.now():%H:%M} · quedan {QUEDAN} chat(s) sin contestar.")
            for it in lista:
                if parar() or pausado(): break
                try: d = api("/enviar/redactar", {"conv": it["conv"]})
                except Exception as e: print(f"  No pude pedir la respuesta de {it['conv']} ({str(e).splitlines()[0][:80]})."); saltados.add(it["conv"]); continue
                print(f"\n{it['nombre']} ({it['conv']}): {it['ultimo']}\n  → {d['accion']}: {d.get('mensaje') or d.get('motivo', '')}")
                if d["accion"] == "humano": anotar_para_vos(it, d)
                if d["accion"] != "responder": continue
                espera = random.uniform(2, 5) + len(it["ultimo"]) * 0.02 + EXTRA_SEG + len(d["mensaje"]) * random.uniform(0.07, 0.12)
                if not abrir_y_enviar(it["conv"], d["mensaje"], espera):
                    try: api("/enviar/reintentar", {"conv": it["conv"]})
                    except Exception: pass
                    saltados.add(it["conv"]); continue
                for _ in range(3):
                    try: api("/enviar/respondido", {"conv": it["conv"]}); break
                    except Exception: time.sleep(5)
                enviados += 1; print("  Enter apretado ✅ (revisá de vez en cuando que salgan bien)")
                if not dormir(random.randint(PAUSA_MIN, PAUSA_MAX)): break
    except KeyboardInterrupt:
        print("\nCortado.")
    print(f"\nListo. Contestados: {enviados}")


# WhatsApp Web cargado: la lista de chats cambió de nombre en versiones nuevas, así que se acepta cualquiera de estas señales.

def ir(pg, url, intentos=3):
    """Abre una URL sin cortarse si la conexión está lenta: espera solo a que empiece a cargar (hasta 90 s) y reintenta."""
    for i in range(intentos):
        try:
            pg.goto(url, wait_until="commit", timeout=90000); return
        except Exception as e:
            if i == intentos - 1: raise
            print(f"  La página tarda en abrir (conexión lenta). Reintento {i + 2}/{intentos}…"); time.sleep(10)

LISTO_WA = '#pane-side, #side, [aria-label="Lista de chats"], [aria-label="Chat list"], div[role="grid"][aria-rowcount], [data-icon="new-chat-outline"], [data-icon="chat"]'

def esperar_whatsapp(pg, minutos=10):
    """Espera a que cargue WhatsApp Web (o a que escanees el QR). Avisa cada tanto en vez de cortarse a los 3 minutos."""
    import time as _t
    fin, aviso_qr = _t.time() + minutos * 60, False
    while _t.time() < fin:
        try:
            pg.wait_for_selector(LISTO_WA, timeout=20000); return True
        except Exception:
            try: qr = pg.query_selector('canvas')
            except Exception: qr = None
            if qr and not aviso_qr: print("  WhatsApp Web pide escanear el QR: abrí WhatsApp en el celular > Dispositivos vinculados > Vincular dispositivo."); aviso_qr = True
            elif not qr: print("  WhatsApp Web sigue cargando (puede ser la conexión). Sigo esperando…")
    try: pg.screenshot(path=str(Path(__file__).with_name("debug.png")))
    except Exception: pass
    raise RuntimeError("WhatsApp Web no terminó de cargar en 10 minutos. Dejé una foto de cómo se veía en debug.png (carpeta sender). Revisá la conexión o si pide escanear el QR.")

def main():
    global QUEDAN
    prueba, seguir = "--prueba" in sys.argv, "--seguir" in sys.argv
    solo_seguimientos = "--solo-seguimientos" in sys.argv
    if "--pausado" in sys.argv: (AQUI / "PAUSA").touch()   # abrir.bat: abre WhatsApp sin contestar
    if not prueba and not (H_DESDE <= datetime.now().hour < H_HASTA):
        if not seguir: sys.exit(f"Fuera de horario ({H_DESDE}:00 a {H_HASTA}:00). Cambialo en .env si querés.")
        print(f"Fuera de horario: arranco solo a las {H_DESDE}:00 (dejalo abierto).")
        while not (H_DESDE <= datetime.now().hour < H_HASTA):
            if not dormir(300): return
    if prueba:
        if solo_seguimientos:
            try: segs = api("/seguimientos?refrescar=1&limite=10").get("lista", [])
            except Exception as e: sys.exit(f"No pude cargar la vista previa de seguimientos: {e}")
            print(f"Vista previa de seguimientos ({len(segs)} borradores). No se abrió WhatsApp ni se envió o marcó ningún chat.")
            for s in segs: print(f"\n- {s.get('nombre') or 'sin nombre'} (+{s['conv']}) · toque {s.get('toque', '?')} · {'revisado por IA' if s.get('revisado') else 'borrador de respaldo, sin revisión IA'}\n  {s.get('borrador', '')}")
            return
        pend = hay_pendientes(sin_demora=True) or ([], [])
        lista, cots = pend
        for c in cots: print(f"\n- COTIZACIÓN N° {c['num']} lista para {c['nombre']} ({c['conv']}): total USD {c['total']} → se enviaría el PDF con un texto corto.")
        for e in ENVIOS: print(f"\n- COTIZACIÓN APROBADA por Telegram para {e.get('nombre') or 'sin nombre'} ({e['conv']}) → se mandaría:\n  {e['texto']}")
        print(f"\n{QUEDAN} chats sin contestar en total; acá van los primeros {len(lista)} (vista previa, no se envía nada).")
        for it in lista:
            try: d = api("/enviar/redactar", {"conv": it["conv"], "prueba": True})
            except Exception as e: print(f"\n- {it['nombre']} ({it['conv']}): el servidor no respondió a tiempo ({type(e).__name__}). Lo salto."); continue
            print(f"\n- {it['nombre']} ({it['conv']}) dijo: {it['ultimo']}\n  → {d['accion'].upper()}: {d.get('mensaje') or d.get('motivo', '')}")
        try: segs = api("/seguimientos?refrescar=1&limite=20").get("lista", [])
        except Exception as e: print(f"\nNo pude cargar los borradores de seguimiento ({e})."); segs = []
        print(f"\nBorradores de seguimiento ({len(segs)}). Vista previa: no se abrió WhatsApp ni se envió o marcó ningún chat.")
        for s in segs: print(f"\n- {s.get('nombre') or 'sin nombre'} (+{s['conv']}) · toque {s.get('toque', '?')} · {'revisado por IA' if s.get('revisado') else 'borrador de respaldo, sin revisión IA'}\n  {s.get('borrador', '')}")
        return
    if "--escritorio" in sys.argv:
        if solo_seguimientos: sys.exit("--solo-seguimientos requiere WhatsApp Web para verificar el último mensaje y tipear letra por letra.")
        return main_escritorio(seguir)
    from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout
    # La página ocupa la ventana real (antes era un tamaño fijo de 1200x800 y en pantallas chicas quedaba cortada la barra de escribir)
    args = {"minimizada": ["--start-minimized", "--window-size=1280,800"], "oculta": ["--window-position=-32000,-32000", "--window-size=1280,800"]}.get(VENTANA, ["--start-maximized"])
    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(str(AQUI / "perfil"), headless=False, no_viewport=True, args=args)
        pg = ctx.pages[0] if ctx.pages else ctx.new_page()
        ir(pg, "https://web.whatsapp.com")
        print("Si pide QR, escanealo con el celular (solo la primera vez). Esperando WhatsApp Web...")
        if VENTANA != "visible": print("La ventana del agente queda fuera de la pantalla: para usar WhatsApp vos, usá la app de escritorio o el celular.")
        esperar_whatsapp(pg)
        enviados = 0; fallidas = set(); seg_enviados = 0; seg_saltados = set(); chats_saltados = set(); envios_fallidos = set()   # los que fallaron se reintentan en la próxima corrida
        SEG_TOPE = SEG_MAX
        if solo_seguimientos:   # seguimientos.bat: manda hasta llegar al objetivo del día del panel (ej. 50) y se cierra
            try:
                info = api("/seguimientos?limite=1&listos=1"); SEG_TOPE = max(0, int(info.get("objetivo", 50)) - int(info.get("hechos_hoy", 0)))
                print(f"Seguimientos de hoy: {info.get('hechos_hoy', 0)} de {info.get('objetivo', 50)}. Mando hasta {SEG_TOPE} y me cierro.")
            except Exception as e: print(f"No pude ver cuántos van hoy ({e}). Mando hasta {SEG_TOPE}.")
        try:
            while not parar():
                if not esperar_si_pausado(): break
                if not (H_DESDE <= datetime.now().hour < H_HASTA):
                    if not seguir: print("Fuera de horario, termino."); break
                    print(f"{datetime.now():%H:%M} · fuera de horario: sigo a las {H_DESDE}:00.")
                    if not dormir(300): break
                    continue
                if solo_seguimientos:
                    try:
                        estado = api(f"/enviar/responder?limite=1&desde={desde_ms()}&dias={DIAS}")
                        if estado.get("pausado"): pend = None
                        else:
                            QUEDAN = estado.get("quedan", len(estado.get("lista", [])))
                            pend = ([], [])
                    except Exception as e:
                        print(f"{datetime.now():%H:%M} · no pude comprobar el estado del agente ({str(e).splitlines()[0][:80]}). Reintento en 1 minuto.")
                        if not dormir(60): break
                        continue
                else:
                    try: pend = hay_pendientes()
                    except Exception as e:
                        print(f"{datetime.now():%H:%M} · no pude hablar con el panel ({str(e).splitlines()[0][:80]}). Reintento en 1 minuto.")
                        if not dormir(60): break
                        continue
                if pend is None:   # pausado desde Telegram: espera en vez de cerrarse
                    if not seguir: break
                    if not dormir(120): break
                    continue
                lista, cots = pend
                if solo_seguimientos: lista, cots = [], []   # seguimientos.bat solo hace seguimientos: no contesta chats ni manda cotizaciones (eso queda para vos o para responder.bat)
                for c in cots:
                    if parar(): break
                    if c["id"] in fallidas: continue
                    print(f"\nCotización N° {c['num']} para {c['nombre']} ({c['conv']}) · total USD {c['total']}")
                    if COTIZ_MODO == "revisar_siempre" or not (COTIZ_MODO == "enviar" or COT_DIRECTO):   # modo revisión: deja el PDF en la carpeta "cotizaciones" y no manda nada
                        try:
                            ruta = hacer_pdf(p, c); (AQUI / "cotizaciones").mkdir(exist_ok=True)
                            nombre_pdf = re.sub(r"[^\w.-]+", "_", f"Cotizacion_{c['num']}_{c['nombre']}") + ".pdf"
                            destino = AQUI / "cotizaciones" / nombre_pdf; ruta.replace(destino)
                            with open(AQUI / "para_vos.txt", "a", encoding="utf-8") as f: f.write(f"{datetime.now():%d/%m %H:%M} | {c['nombre']} | +{c['conv']} | cotización N° {c['num']} (USD {c['total']}) lista para revisar y mandar: cotizaciones\\{nombre_pdf}\n")
                            api("/enviar/cotizacion-guardada", {"id": c["id"]}); print(f"  Guardada para revisar: cotizaciones\\{nombre_pdf}")
                        except Exception as e: print(f"  No pude guardar el PDF ({str(e).splitlines()[0]})."); fallidas.add(c["id"])
                        continue
                    try:
                        ruta = hacer_pdf(p, c)
                        ir(pg, f"https://web.whatsapp.com/send?phone={c['conv']}")
                        pg.wait_for_selector(CAJA, timeout=45000)
                        if not dormir(random.uniform(8, 16) + EXTRA_SEG): break
                        mandar_pdf(pg, ruta, variar({"nombre": c["nombre"], "borrador": random.choice(CAPS)}))
                    except Exception as e:
                        debug_pantalla(pg, f"cotización N° {c['num']}: {e}")
                        print(f"  No pude terminar de mandar la cotización ({str(e).splitlines()[0]}).")
                        print(f"  Dejé el chat de {c['nombre']} como quedó (con el PDF en borrador si llegó a adjuntarse). Enviala vos si está lista.")
                        fallidas.add(c["id"])
                        with open(AQUI / "para_vos.txt", "a", encoding="utf-8") as f: f.write(f"{datetime.now():%d/%m %H:%M} | {c['nombre']} | +{c['conv']} | cotización N° {c['num']}: mandala vos (PDF Cotizacion_{c['num']}.pdf en la carpeta sender)\n")
                        input("  Cuando la hayas enviado (o si no querés), apretá Enter para seguir: ")
                        api("/enviar/cotizacion-enviada", {"id": c["id"]})
                        continue
                    api("/enviar/cotizacion-enviada", {"id": c["id"]}); enviados += 1; print("  Cotización enviada ✅")
                    if not dormir(random.randint(PAUSA_MIN, PAUSA_MAX)): break
                for e in ENVIOS:   # cotizaciones que aprobaste por Telegram: van primero (el cliente está esperando)
                    if parar() or pausado() or e["id"] in envios_fallidos: continue
                    if mandar_envio(pg, e, envios_fallidos): enviados += 1; envios_fallidos.add(e["id"])   # en esta corrida no se toca más
                    if not dormir(random.randint(PAUSA_MIN, PAUSA_MAX)): break
                lista = [x for x in lista if x["conv"] not in chats_saltados]
                if not lista and QUEDAN <= len(chats_saltados): QUEDAN = 0   # solo quedan los que fallaron en esta corrida
                if not lista:
                    if solo_seguimientos: QUEDAN = 0   # modo solo seguimientos (seguimientos.bat): no espera a que se contesten los chats, eso lo hacés vos
                    if QUEDAN: print(f"{datetime.now():%H:%M} · quedan {QUEDAN} chat(s) sin contestar (los está atendiendo otra PC o es el tope por hora). Espero antes de los seguimientos.")
                    if (SEGUIMIENTOS or solo_seguimientos) and not QUEDAN and seg_enviados < SEG_TOPE and mandar_seguimiento(pg, seg_saltados):
                        seg_enviados += 1
                        if not dormir(random.randint(PAUSA_MIN, PAUSA_MAX)): break
                        continue
                    if solo_seguimientos and seg_enviados < SEG_TOPE and _VACIAS[0] < 20:
                        # No corta: el panel va sumando candidatos (campaña + seguimientos personalizados). Espera y vuelve a pedir.
                        _VACIAS[0] += 1
                        print(f"{datetime.now():%H:%M} · llevo {seg_enviados} de {SEG_TOPE}. No hay más listos ahora: pido otra tanda en 3 minutos ({_VACIAS[0]}/20).")
                        globals()["_ULT_REFRESCO"] = 0
                        if not dormir(180): break
                        continue
                    if solo_seguimientos: print(f"\nListo: mandé {seg_enviados} seguimientos" + (" (llegué al objetivo del día)." if seg_enviados >= SEG_TOPE else ". No quedan más listos en el panel por ahora (los que dicen 'llamalo vos' los hacés vos).")); break
                    if ESPERAN:   # hay chats esperando su demora: se queda hasta contestarlos aunque no esté en modo --seguir
                        print(f"{datetime.now():%H:%M} · {ESPERAN} chat(s) esperando para contestar como una persona; el próximo en {max(1, round(PROXIMO / 60))} min.")
                        if not dormir(min(120, max(15, PROXIMO + 2))): break
                        continue
                    if not seguir: print("No quedan chats para contestar."); break
                    print(f"{datetime.now():%H:%M} · nada para contestar" + (" ni seguimientos" if SEGUIMIENTOS else "") + ". Vuelvo a mirar en 2 minutos.")
                    if not dormir(120): break
                    continue
                print(f"\n{datetime.now():%H:%M} · quedan {QUEDAN} chat(s) sin contestar.")
                for it in lista:
                    if parar() or pausado(): break   # pausa: termina el mensaje que estaba escribiendo y frena antes del próximo
                    try: d = api("/enviar/redactar", {"conv": it["conv"]})
                    except Exception as e: print(f"  No pude pedir la respuesta de {it['conv']} ({str(e).splitlines()[0][:80]}). Sigo con otro."); chats_saltados.add(it["conv"]); continue
                    print(f"\n{it['nombre']} ({it['conv']}): {it['ultimo']}\n  → {d['accion']}: {d.get('mensaje') or d.get('motivo', '')}")
                    if d["accion"] == "humano": anotar_para_vos(it, d)
                    if d["accion"] != "responder": continue
                    try:
                        ir(pg, f"https://web.whatsapp.com/send?phone={it['conv']}")
                        try: pg.wait_for_selector(CAJA, timeout=45000)
                        except PWTimeout: print("  No abrió el chat (¿número sin WhatsApp?). Salto."); chats_saltados.add(it["conv"]); api("/enviar/reintentar", {"conv": it["conv"]}); continue
                        lee = random.uniform(2, 5) + len(it["ultimo"]) * 0.02 + EXTRA_SEG
                        print(f"  leyendo {lee:.0f}s...")
                        if not dormir(lee): break
                        cli = ultimo_del_cliente(pg)
                        if cli is False and it.get("bot") and ultimo_es_aviso_bot(pg): cli = True   # chat derivado por la IA de WhatsApp: nadie le contestó
                        if cli is False:
                            print("  En WhatsApp lo último ya es nuestro (el panel no lo tenía). No contesto.")
                            api("/enviar/atendido", {"conv": it["conv"]}); continue
                        if cli is None:
                            debug_pantalla(pg, f"no pude leer el último mensaje de {it['conv']}")
                            print("  No pude ver de quién es el último mensaje. Por seguridad no contesto; se reintenta más tarde.")
                            api("/enviar/reintentar", {"conv": it["conv"]}); chats_saltados.add(it["conv"]); continue
                        caja = pg.locator(CAJA).first   # se vuelve a buscar: WhatsApp redibuja la caja mientras "lee"
                        if caja.inner_text().strip(): print("  La caja ya tenía texto (¿lo estás escribiendo vos?). Salto."); api("/enviar/reintentar", {"conv": it["conv"]}); chats_saltados.add(it["conv"]); continue
                        if not escribir(pg, caja, d["mensaje"]): break
                        time.sleep(random.uniform(1.0, 3.0))
                        if not igual_a_lo_escrito(pg, d["mensaje"]):   # alguien tocó esta ventana mientras tipeaba (cambió de chat o escribió)
                            borrar_caja(pg); print("  Alguien usó esta ventana mientras escribía: borro lo mío, no lo mando y lo reintento después.")
                            api("/enviar/reintentar", {"conv": it["conv"]}); chats_saltados.add(it["conv"]); continue
                        if ultimo_del_cliente(pg) is False and not (it.get("bot") and ultimo_es_aviso_bot(pg)):   # mientras tipeaba le escribiste vos (por ejemplo le mandaste un PDF)
                            caja.click(); pg.keyboard.press("Control+A"); pg.keyboard.press("Delete")
                            print("  Mientras escribía le contestaste vos: borro lo mío y no lo mando."); api("/enviar/atendido", {"conv": it["conv"]}); continue
                        caja.press("Enter"); time.sleep(3)
                        if pg.locator(CAJA).first.inner_text().strip():
                            print("  No se envió (la caja sigue con texto). Lo salteo y sigo con el resto.")
                            debug_pantalla(pg, f"no se envió {it['conv']}"); api("/enviar/reintentar", {"conv": it["conv"]}); chats_saltados.add(it["conv"]); continue
                    except Exception as e:
                        debug_pantalla(pg, f"chat {it['conv']}: {e}")
                        print(f"  Falló este chat ({str(e).splitlines()[0]}). Lo salto; queda en 'Responder ya' y se reintenta más tarde.")
                        chats_saltados.add(it["conv"])
                        try: api("/enviar/reintentar", {"conv": it["conv"]})
                        except Exception: pass
                        continue
                    for _ in range(3):   # que quede marcado aunque el panel tarde (si no, la próxima vez igual ve que lo último es nuestro)
                        try: api("/enviar/respondido", {"conv": it["conv"]}); break
                        except Exception: time.sleep(5)
                    enviados += 1; print("  Enviado ✅")
                    if not dormir(random.randint(PAUSA_MIN, PAUSA_MAX)): break
        except KeyboardInterrupt:
            print("\nCortado.")
        print(f"\nListo. Contestados: {enviados}")
        try: ctx.close()
        except Exception: pass   # al cortar con Ctrl+C Windows ya cerró Chrome: no es un error

if __name__ == "__main__":
    while True:
        try:
            main(); break
        except KeyboardInterrupt:
            print("\nCortado."); break
        except Exception as e:
            if "--seguir" not in sys.argv or parar(): raise
            print(f"\n{datetime.now():%H:%M} · se cortó por un error ({str(e).splitlines()[0][:100]}). Reinicio solo en 30 s (Ctrl+C para salir)...")
            try: time.sleep(30)
            except KeyboardInterrupt: break
