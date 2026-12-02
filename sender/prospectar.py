from pathlib import Path
"""Prospección por WhatsApp: le escribe un primer mensaje distinto a cada negocio de la planilla prospectos.csv.
Uso:  python prospectar.py --prueba   -> arma los mensajes que falten (IA, según el rubro) y los guarda en la planilla para que los revises. NO abre WhatsApp.
      python prospectar.py            -> manda los mensajes de la planilla, como una persona, con tope por día y pausas largas.
La planilla (prospectos.csv, se abre con Excel) lleva estas columnas: telefono, negocio, rubro, ciudad, nota, mensaje, estado.
  - telefono con código de país, sin + ni espacios (ej. 5493411234567). No hace falta agendar el contacto.
  - mensaje: si está vacío lo escribe la IA en --prueba; si lo escribís o corregís vos, se manda tal cual.
  - estado: lo completa el programa (enviado DD/MM HH:MM, sin whatsapp, ya hablamos). Las filas con estado no se vuelven a mandar.
Antes de usarlo cerrá responder.py (usan la misma ventana de WhatsApp). Para frenarlo: Ctrl+C, o un archivo STOP o PAUSA en esta carpeta."""
import ssl_fix  # noqa: F401  (certificados en Windows)
import csv, random, re, sys, time
from datetime import datetime
from enviar import api, parar, AQUI, os
from responder import escribir, dormir, pausado, igual_a_lo_escrito, borrar_caja, debug_pantalla, CAJA, VENTANA

PLANILLA = AQUI / os.environ.get("PROSP_ARCHIVO", "prospectos.csv")
POR_DIA = int(os.environ.get("PROSP_POR_DIA", "30"))                 # tope por día (WhatsApp penaliza los envíos masivos a desconocidos)
PAUSA_MIN = int(os.environ.get("PROSP_PAUSA_MIN", "240"))            # segundos entre un mensaje y el siguiente (4 a 6 minutos, unos 5: 30 en 2 horas y media)
PAUSA_MAX = int(os.environ.get("PROSP_PAUSA_MAX", "360"))
H_DESDE, H_HASTA = int(os.environ.get("PROSP_HORA_DESDE", "10")), int(os.environ.get("PROSP_HORA_HASTA", "19"))   # horario comercial
PERFIL = AQUI / os.environ.get("PROSP_PERFIL", "perfil")             # otra carpeta = otra sesión de WhatsApp (otro número)
COLS = ["telefono", "negocio", "rubro", "ciudad", "nota", "mensaje", "estado", "respuesta", "temperatura", "recontacto", "proximo_mensaje", "revisado", "le_contestamos"]
AUTORESP = os.environ.get("PROSP_AUTORESP", "1") == "1"   # contestar solo a los que respondieron (0 = solo mostrar la respuesta sugerida)

def leer():
    if not PLANILLA.exists():
        with open(PLANILLA, "w", newline="", encoding="utf-8-sig") as f: csv.writer(f, delimiter=";").writerow(COLS)
        sys.exit(f"Creé la planilla vacía {PLANILLA.name}: completala (una fila por negocio) y volvé a correrlo.")
    texto = PLANILLA.read_text(encoding="utf-8-sig")
    sep = ";" if texto.split("\n", 1)[0].count(";") >= texto.split("\n", 1)[0].count(",") else ","
    filas = [{k.strip().lower(): (v or "").strip() for k, v in r.items() if k} for r in csv.DictReader(texto.splitlines(), delimiter=sep)]
    for r in filas:
        r["telefono"] = "".join(ch for ch in r.get("telefono", "") if ch.isdigit())
        for c in COLS: r.setdefault(c, "")
        if r["estado"] in ("ya hablamos", "sin whatsapp"): r["estado"] = ""   # marcas de la primera versión (fallaba al detectar el chat): se reintentan
    return filas

def guardar(filas):
    with open(PLANILLA, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=COLS, delimiter=";", extrasaction="ignore"); w.writeheader(); w.writerows(filas)

QUIEN = os.environ.get("PROSP_QUIEN") or os.environ.get("COMPUTERNAME", "pc")

def sincronizar(filas):
    """Sube al panel (pestaña Prospección) las filas que ya tienen estado. Si falla, no frena nada."""
    l = [{**{k: r.get(k, "") for k in COLS}, "nota": r.get("_nota", "")} for r in filas if r.get("estado")]  # la nota de la planilla es info del negocio; al panel va la nota del análisis
    try:
        for i in range(0, len(l), 200): api("/enviar/prospectos-sync", {"filas": l[i:i + 200], "quien": QUIEN})
    except Exception as e: print(f"(No pude actualizar el panel: {str(e).splitlines()[0]}. Sigo igual.)")

def enviados_hoy(filas):
    hoy = datetime.now().strftime("%d/%m")
    return sum(1 for r in filas if r["estado"].startswith("enviado " + hoy))

def armar_mensajes(filas):
    faltan = [r for r in filas if r["telefono"] and not r["mensaje"] and not r["estado"]]
    for i in range(0, len(faltan), 10):
        parte = faltan[i:i + 10]
        try: res = api("/enviar/prospectos", {"negocios": parte}).get("mensajes", [])
        except Exception as e: print(f"No pude pedir los mensajes a la IA ({e})."); return
        for m in res:
            if 1 <= m["n"] <= len(parte): parte[m["n"] - 1]["mensaje"] = m["mensaje"]
        guardar(filas)
    sin = [r for r in faltan if not r["mensaje"]]
    if sin: print(f"\n{len(sin)} negocios quedaron sin mensaje (la IA no respondió, probablemente sin cupo). Escribilos vos en la planilla o probá más tarde.")

def chat_con_historia(pg):
    """True si ya hay mensajes en ese chat (es alguien con quien ya hablamos: no se le manda prospección)."""
    try: return pg.evaluate("() => document.querySelectorAll('#main .message-in, #main .message-out, #main [data-icon=tail-in], #main [data-icon=tail-out]').length") > 0
    except Exception: return False

JS_CHARLA = """() => [...document.querySelectorAll('#main .message-in, #main .message-out')].slice(-12).map(m => {
  const c = m.querySelector('.copyable-text'), t = m.querySelector('.selectable-text');
  return { yo: m.classList.contains('message-out'), cuando: (c && c.getAttribute('data-pre-plain-text') || '').replace(/\\].*$/, '').replace('[', ''), texto: t ? t.innerText : (m.querySelector('img') ? '(foto)' : '(audio o archivo)') };
})"""

def contestar(pg, r, texto, PWTimeout):
    """Le contesta a un negocio de la planilla (solo si su último mensaje sigue siendo de ellos)."""
    if parar() or pausado(): return False
    try:
        ir(pg, f"https://web.whatsapp.com/send?phone={r['telefono']}")
        pg.wait_for_selector(CAJA, timeout=45000)
        if not dormir(random.uniform(3, 5)): return False
        charla = pg.evaluate(JS_CHARLA)
        if not charla or charla[-1]["yo"]: return False
        caja = pg.locator(CAJA).first
        if caja.inner_text().strip(): borrar_caja(pg)
        if not escribir(pg, caja, texto): return False
        time.sleep(random.uniform(1, 2))
        if not igual_a_lo_escrito(pg, texto): borrar_caja(pg); return False
        caja.press("Enter"); time.sleep(3)
        dormir(random.uniform(20, 60))
        return not pg.locator(CAJA).first.inner_text().strip()
    except Exception as e:
        print(f"  No pude contestarle a {r['negocio']} ({str(e).splitlines()[0]})"); return False

def reciente(r, dias=10):
    m = re.match(r"enviado (\d{2})/(\d{2})", r["estado"])
    if not m: return False
    hoy = datetime.now()
    try: f = datetime(hoy.year, int(m.group(2)), int(m.group(1)))
    except ValueError: return False
    if f > hoy: f = f.replace(year=hoy.year - 1)
    return (hoy - f).days <= dias

def revisar(filas, pg, PWTimeout, solo_recientes=False):
    """Entra SOLO a los chats de los negocios de la planilla a los que ya les mandamos, lee la charla y (si hay IA) arma estado, fecha de recontacto y próximo mensaje."""
    lista = [r for r in filas if r["estado"].startswith("enviado") and r["temperatura"] != "frio" and (not solo_recientes or reciente(r) or r["temperatura"] in ("caliente", "neutro"))]
    print(f"Reviso {len(lista)} chats de la planilla (no entro a ningún otro chat).")
    cambios = []
    for r in lista:
        if parar(): break
        try:
            ir(pg, f"https://web.whatsapp.com/send?phone={r['telefono']}")
            pg.wait_for_selector(CAJA, timeout=45000)
            if not dormir(random.uniform(3, 5)): return
            charla = pg.evaluate(JS_CHARLA)
        except PWTimeout: continue
        except Exception as e: print(f"  {r['negocio']}: no pude leer ({str(e).splitlines()[0]})"); continue
        resp = [m for m in charla if not m["yo"]]
        if not resp: continue
        ult = " | ".join(m["texto"] for m in resp[-3:])[:400]
        if ult == r["respuesta"]: continue
        r["respuesta"], r["revisado"] = ult, datetime.now().strftime("%d/%m %H:%M")
        print(f"\n{r['negocio']} (+{r['telefono']}) respondió: {ult}")
        cambios.append((r, charla, not charla[-1]["yo"])); guardar(filas)
    for i in range(0, len(cambios), 8):
        parte = cambios[i:i + 8]
        try: res = api("/enviar/prospecto-respuesta", {"hoy": datetime.now().strftime("%Y-%m-%d"), "chats": [{"negocio": r["negocio"], "rubro": r["rubro"], "charla": c} for r, c, _ in parte]}).get("chats", [])
        except Exception as e: print(f"\nNo pude pedirle a la IA el estado y el próximo mensaje ({e}). Las respuestas quedaron guardadas igual."); break
        for x in res:
            if 1 <= x.get("n", 0) <= len(parte):
                r, _, espera = parte[x["n"] - 1]
                r["temperatura"], r["recontacto"], r["proximo_mensaje"], r["_nota"] = x.get("temperatura", ""), x.get("recontacto", ""), x.get("proximo_mensaje", ""), x.get("nota", "") or r.get("_nota", "")
                print(f"  {r['negocio']}: {r['temperatura']} · recontacto {r['recontacto'] or '-'}\n    {r['proximo_mensaje']}")
                txt = x.get("responder", "").strip()
                if espera and txt:
                    if not AUTORESP: print(f"    Respuesta sugerida (no la mando, PROSP_AUTORESP=0): {txt}"); continue
                    if contestar(pg, r, txt, PWTimeout): r["le_contestamos"] = f"{datetime.now():%d/%m %H:%M}: {txt}"[:500]; print(f"    Le contesté: {txt}")
        guardar(filas)
    sincronizar(filas)
    hoy = datetime.now().strftime("%Y-%m-%d")
    toca = [r for r in filas if r["recontacto"] and r["recontacto"] <= hoy]
    print(f"\nListo. {len(cambios)} respuestas nuevas. Para recontactar hoy o atrasados: {len(toca)}")
    for r in toca: print(f"  - {r['negocio']} (+{r['telefono']}) [{r['temperatura']}]: {r['proximo_mensaje']}")
    print(f"\nTodo quedó en {PLANILLA.name} (columnas respuesta, temperatura, recontacto y proximo_mensaje).")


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
    filas = leer()
    if "--prueba" in sys.argv:
        armar_mensajes(filas)
        pend = [r for r in filas if r["telefono"] and not r["estado"]]
        print(f"\nPlanilla: {len(filas)} negocios · {len(pend)} pendientes · tope {POR_DIA} por día. NO se abrió WhatsApp ni se mandó nada.")
        for r in pend[:30]: print(f"\n- {r['negocio'] or '?'} ({r['rubro'] or '?'}) +{r['telefono']}\n  {r['mensaje'] or '(sin mensaje)'}")
        print(f"\nLos mensajes quedaron guardados en {PLANILLA.name}: abrila con Excel, corregí lo que quieras y después corré prospectar.bat sin --prueba.")
        return
    modo_revisar = "--revisar" in sys.argv
    pend = [r for r in filas if r["telefono"] and r["mensaje"] and not r["estado"]]
    if not pend and not modo_revisar and "--todo" not in sys.argv: sys.exit("No hay negocios pendientes con mensaje. Corré primero: prospectar.bat --prueba")
    from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout
    args = {"minimizada": ["--start-minimized", "--window-size=1280,800"], "oculta": ["--window-position=-32000,-32000", "--window-size=1280,800"]}.get(VENTANA, ["--start-maximized"])
    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(str(PERFIL), headless=False, no_viewport=True, args=args)
        pg = ctx.pages[0] if ctx.pages else ctx.new_page()
        ir(pg, "https://web.whatsapp.com")
        print("Esperando WhatsApp Web (si pide QR, escanealo con el celular)...")
        esperar_whatsapp(pg)
        sincronizar(filas)
        if modo_revisar: revisar(filas, pg, PWTimeout); sincronizar(filas); ctx.close(); return
        if "--todo" in sys.argv: bucle(filas, pg, PWTimeout); ctx.close(); return
        for r in pend:
            if parar() or pausado(): print("Frenado (STOP o PAUSA)."); break
            if enviados_hoy(filas) >= POR_DIA: print(f"Llegué al tope de {POR_DIA} por hoy. Mañana sigo con los que quedan."); break
            if not esperar_horario(): return
            mandar_uno(pg, r, filas, PWTimeout)
            espera = random.uniform(PAUSA_MIN, PAUSA_MAX)
            print(f"  Próximo en {espera / 60:.0f} minutos.")
            if not dormir(espera): break
        ctx.close()

def esperar_horario():
    while not (H_DESDE <= datetime.now().hour < H_HASTA):
        print(f"{datetime.now():%H:%M} · fuera del horario comercial ({H_DESDE} a {H_HASTA} h): espero.")
        if not dormir(600): return False
    return True

def mandar_uno(pg, r, filas, PWTimeout):
    print(f"\n{datetime.now():%H:%M} · {r['negocio'] or '?'} (+{r['telefono']})\n  {r['mensaje']}")
    try:
        ir(pg, f"https://web.whatsapp.com/send?phone={r['telefono']}")
        try: pg.wait_for_selector(CAJA, timeout=45000)
        except PWTimeout:
            r["estado"] = "sin whatsapp (v2)"; guardar(filas); print("  Ese número no tiene WhatsApp. Lo marco y sigo."); return
        if not dormir(random.uniform(3, 6)): return
        if chat_con_historia(pg):
            r["estado"] = "ya hablamos (v2)"; guardar(filas); print("  Ya hay mensajes con este número: no le mando prospección."); return
        caja = pg.locator(CAJA).first
        if caja.inner_text().strip(): borrar_caja(pg)
        if not escribir(pg, caja, r["mensaje"]): return
        time.sleep(random.uniform(1, 2.5))
        if not igual_a_lo_escrito(pg, r["mensaje"]): borrar_caja(pg); print("  Alguien tocó la ventana mientras escribía: no lo mando."); return
        caja.press("Enter"); time.sleep(3)
        if pg.locator(CAJA).first.inner_text().strip(): print("  No se envió (la caja sigue con texto)."); return
        r["estado"] = f"enviado {datetime.now():%d/%m %H:%M}"; guardar(filas)
        print(f"  Enviado ✅  ({enviados_hoy(filas)}/{POR_DIA} hoy)")
        sincronizar([r])
    except Exception as e:
        debug_pantalla(pg, f"prospecto {r['telefono']}: {e}"); print(f"  Falló ({str(e).splitlines()[0]}). Sigo con el próximo.")

REVISAR_CADA = int(os.environ.get("PROSP_REVISAR_MIN", "40")) * 60   # cada cuánto mira (y contesta) las respuestas

def bucle(filas, pg, PWTimeout):
    """Modo todo-en-uno: corre hasta que lo frenes. Cada 40 min mira quién contestó y le responde; entre medio manda prospección nueva (tope por día)."""
    ult = 0
    print(f"Modo automático: prospecta (hasta {POR_DIA} por día) y contesta a los que responden, de {H_DESDE} a {H_HASTA} h. Para frenarlo: cerrá esta ventana o pausar.bat.")
    while True:
        if parar() or pausado(): print("Frenado (STOP o PAUSA)."); return
        if not esperar_horario(): return
        if time.time() - ult > REVISAR_CADA:
            revisar(filas, pg, PWTimeout, solo_recientes=True); sincronizar(filas); ult = time.time()
        pend = [r for r in filas if r["telefono"] and r["mensaje"] and not r["estado"]]
        if pend and enviados_hoy(filas) < POR_DIA:
            mandar_uno(pg, pend[0], filas, PWTimeout)
            espera = random.uniform(PAUSA_MIN, PAUSA_MAX)
        else:
            espera = 600
            print(f"{datetime.now():%H:%M} · " + ("Tope de hoy cumplido" if pend else "No quedan negocios nuevos en la planilla") + ": sigo atento a las respuestas.")
        if not dormir(espera): return

if __name__ == "__main__":
    main()
