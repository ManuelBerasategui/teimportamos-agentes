"""Contesta comentarios en Buffer (Community > Comments, vista List), en segundo plano y escribiendo como una persona.

- A los que piden ("quiero", "info", "precio", "whatsapp", "me pasás el número"...) les contesta variando:
  "mandame un msj", "escribime al privado", "escribime por dm", "mandame un wsp"...  y manda con Ctrl+Enter.
- Los demás los marca como resueltos (el botón del tilde "Resolve"). Si no encuentra el botón, los deja y sigue.

Uso:
  buffer_comentarios.bat                → contesta (ventana fuera de pantalla)
  python buffer_comentarios.py --abrir  → abre Buffer visible para iniciar sesión (solo la primera vez)
  python buffer_comentarios.py --prueba → muestra qué haría con cada comentario, sin escribir nada
Frenar: cerrar la ventana negra o crear un archivo PAUSA_BUFFER en esta carpeta (el PAUSA común es del agente de WhatsApp).
"""
import ssl_fix  # noqa: F401
import json, os, random, re, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

AQUI = Path(__file__).parent
URL = "https://publish.buffer.com/community"
PRUEBA = "--prueba" in sys.argv
MIXTO = "--mixto" in sys.argv          # los primeros 10 de verdad, los 10 siguientes solo simulados
ABRIR = "--abrir" in sys.argv
MAX = int(next((a.split("=")[1] for a in sys.argv if a.startswith("--max=")), "20" if "--mixto" in sys.argv else "10" if "--prueba" in sys.argv else "60"))

for _l in (AQUI / ".env").read_text(encoding="utf-8").splitlines() if (AQUI / ".env").exists() else []:
    if "=" in _l and not _l.strip().startswith("#"): _k, _v = _l.split("=", 1); os.environ.setdefault(_k.strip(), _v.strip())

def ia_decide(textos):
    """Le pregunta al panel (IA) cuáles comentarios son pedidos de contacto/info. None si no hay IA."""
    try:
        req = urllib.request.Request(os.environ["PANEL_URL"].rstrip("/") + "/lector/enviar/clasificar-comentarios", data=json.dumps({"comentarios": textos}).encode(), method="POST",
                                     headers={"Authorization": f"Bearer {os.environ['LECTOR_TOKEN']}", "Content-Type": "application/json", "User-Agent": "Mozilla/5.0 TeImportamos-Sender/1.0"})
        d = json.loads(urllib.request.urlopen(req, timeout=60).read().decode("utf-8"))
        return d.get("contestar") if d.get("ia") else None
    except Exception: return None

def regla_corta(texto):
    """Respaldo sin IA: solo comentarios cortos (hasta 6 palabras) que piden contacto o info."""
    t = texto.strip()
    return len(t.split()) <= 6 and len(t) <= 45 and bool(QUIERE.search(t))

_cache = {}
def quiere_contacto(texto):
    if texto in _cache: return _cache[texto]
    r = ia_decide([texto])
    v = r[0] if r and r[0] is not None else regla_corta(texto)
    _cache[texto] = v; return v

QUIERE = re.compile(r"\b(quiero|quero|kiero|info|informaci[oó]n|precio|precios|cu[aá]nto|whats?app|wpp|wsp|n[uú]mero|me pas[aá]s|pasame|interesa|c[oó]mo hago|como compro|me sumo)\b", re.I)
VERBOS = ["mandame", "escribime", "mandanos", "escribinos"]
CANAL = {"mandame": ["un msj", "un mensaje", "un dm", "un wsp", "un privado"], "mandanos": ["un msj", "un dm", "un wsp"],
         "escribime": ["al privado", "por dm", "por msj", "al wsp", "por privado"], "escribinos": ["al privado", "por dm", "al wsp"]}
CIERRE = ["", "", " 🙌", " y te paso todo", " que te paso la info", " y te cuento", " 👌"]

def respuesta(ultimas):
    for _ in range(20):
        v = random.choice(VERBOS)
        t = f"{v} {random.choice(CANAL[v])}{random.choice(CIERRE)}"
        if random.random() < 0.3: t = t[0].upper() + t[1:]
        if t not in ultimas: return t
    return t

def tipear(pg, texto):
    for ch in texto:
        pg.keyboard.type(ch)
        time.sleep(random.uniform(0.05, 0.16))
        if random.random() < 0.04: time.sleep(random.uniform(0.3, 0.8))

def pausa():
    while (AQUI / "PAUSA_BUFFER").exists():
        print("  ⏸ En pausa (borrá el archivo PAUSA_BUFFER para seguir)…"); time.sleep(20)

# Tarjetas de comentario: el bloque que tiene el autor, "ago" y el texto. Se buscan por estructura, no por clases (cambian seguido).
JS_TARJETAS = r"""() => {
  // Cada comentario tiene una etiqueta de tiempo ("26 days ago", "hace 3 días"). Desde cada una se sube hasta el bloque
  // más grande que contiene UNA sola etiqueta: esa es la tarjeta. No depende de clases ni de etiquetas HTML.
  const RE = /^(\d+|an?|un|una)\s+(seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s+ago$|^hace\s+\d+|^(just now|ahora)$/i;
  const tiempos = [...document.querySelectorAll('span, time, div, p, small')].filter(e => e.children.length === 0 && RE.test((e.innerText || '').trim()));
  const out = [];
  for (const t of tiempos) {
    let n = t, card = null;
    while (n && n !== document.body) {
      const cuantos = [...n.querySelectorAll('span, time, div, p, small')].filter(e => e.children.length === 0 && RE.test((e.innerText || '').trim())).length;
      if (cuantos > 1) break;
      card = n; n = n.parentElement;
    }
    if (!card || card.getAttribute('data-ti-hecho') === '1') continue;
    const r = card.getBoundingClientRect(); if (r.height < 30) continue;
    const lineas = (card.innerText || '').split('\n').map(s => s.trim()).filter(Boolean);
    const i = lineas.findIndex(l => RE.test(l));
    const texto = lineas.slice(i + 1).filter(l => !/^(reply|responder|resolve|like|open in new tab|copy link|abrir en una pesta.a nueva|copiar enlace|\d+)$/i.test(l)).join(' ');
    card.setAttribute('data-ti-card', String(out.length));
    out.push({ idx: out.length, cuenta: lineas[0] || '', autor: lineas[i - 1] || '', texto, y: r.top });
  }
  return out;
}"""

def caja_respuesta(pg, card):
    sel = 'textarea, [contenteditable="true"], input[type="text"]'
    c = card.query_selector(sel)
    if c: return c
    for b in card.query_selector_all('button'):
        lab = ((b.get_attribute("aria-label") or "") + " " + (b.inner_text() or "")).lower()
        if "repl" in lab or "respond" in lab: b.click(); time.sleep(1); break
    else:
        card.click(); time.sleep(1.2)
    return card.query_selector(sel) or pg.query_selector(sel)

def boton_resolver(card):
    try: card.hover(); time.sleep(0.6)      # el tilde aparece al pasar el mouse
    except Exception: pass
    for b in card.query_selector_all('button, [role="button"]'):
        lab = " ".join(filter(None, [b.get_attribute("aria-label"), b.get_attribute("title"), b.get_attribute("data-tooltip"), b.get_attribute("data-tip")])).lower()
        if "resolv" in lab: return b
    return None

def main():
    with sync_playwright() as p:
        args = [] if (ABRIR or PRUEBA or MIXTO) else ["--window-position=-2400,0"]
        ctx = p.chromium.launch_persistent_context(str(AQUI / "perfil_buffer"), headless=False, no_viewport=True, args=args)
        pg = ctx.pages[0] if ctx.pages else ctx.new_page()
        pg.goto(URL)
        if ABRIR:
            print("Iniciá sesión en Buffer en la ventana que se abrió (solo la primera vez). Cuando veas los comentarios, cerrá esta ventana negra.")
            input("Enter para cerrar…"); return
        print("Abriendo Buffer… (si nunca iniciaste sesión, corré primero: python buffer_comentarios.py --abrir)")
        try: pg.wait_for_selector('text=/ago|Comments/i', timeout=90000)
        except Exception: sys.exit("No cargó la sección de comentarios. ¿Iniciaste sesión con --abrir?")
        time.sleep(4)
        # Vista "List" (todos los comentarios seguidos, sin agrupar por post) y pestaña "Comments"
        for etiqueta in ["Comments", "Comentarios"]:
            try: pg.get_by_role("tab", name=re.compile(etiqueta, re.I)).first.click(timeout=3000); break
            except Exception: pass
        for etiqueta in ["List", "Lista"]:
            try:
                pg.get_by_role("button", name=re.compile(rf"^\s*{etiqueta}\s*$", re.I)).first.click(timeout=4000); print("Vista: lista de todos los comentarios."); break
            except Exception:
                try: pg.locator(f"text=/^\\s*{etiqueta}\\s*$/").first.click(timeout=3000); print("Vista: lista de todos los comentarios."); break
                except Exception: pass
        time.sleep(4)
        hechos, ultimas, vacio, contestados = 0, [], 0, 0
        while hechos < MAX:
            pausa()
            pg.evaluate("() => document.querySelectorAll('[data-ti-card]').forEach(n => n.removeAttribute('data-ti-card'))")
            tarjetas = pg.evaluate(JS_TARJETAS)
            if not tarjetas:
                if vacio == 0 and hechos < 3:
                    try: (AQUI / "buffer_debug.html").write_text(pg.content(), encoding="utf-8"); pg.screenshot(path=str(AQUI / "buffer_debug.png"), full_page=False)
                    except Exception: pass
                vacio += 1
                if vacio >= 5: print("No quedan comentarios para procesar. Listo."); break
                vp = pg.viewport_size or {"width": 1400, "height": 900}
                pg.mouse.move(vp["width"] // 2, vp["height"] // 2); pg.mouse.wheel(0, 1500); time.sleep(3); continue
            vacio = 0
            t = tarjetas[0]
            card = pg.query_selector(f'[data-ti-card="{t["idx"]}"]')
            if not card: pg.mouse.wheel(0, 600); time.sleep(2); continue
            card.scroll_into_view_if_needed()
            t["texto"] = re.sub(r"^(Open in new tab|Copy link|Abrir en una pestaña nueva|Copiar enlace)\s*", "", re.sub(r"^(Open in new tab|Copy link)\s*", "", t["texto"])).strip()
            t["texto"] = re.sub(r"\s*(Like|Me gusta|Unlike) comment from .*$", "", t["texto"], flags=re.I).strip()
            # si quedó abierta la caja de respuesta, su texto ("Replying to @…", "Unlock Reply Suggestions"…) no es parte del comentario
            t["texto"] = re.sub(r"\s*(Replying to @|Respondiendo a @|Unlock Reply Suggestions|Resolve this comment|Select emoji|Open saved replies|Start a Post).*$", "", t["texto"], flags=re.I).strip()   # texto del botón de like, no es parte del comentario
            quiere = quiere_contacto(t["texto"])
            if re.search(r"te\.?\s?importamos", t["autor"], re.I) or t["texto"].lower().startswith("like comment from"):
                try: card.evaluate("n => n.setAttribute('data-ti-hecho','1')")
                except Exception: pass
                pg.add_style_tag(content='[data-ti-hecho="1"]{display:none !important}'); continue   # comentario nuestro: no se toca
            print(f"\n{t['autor']} ({t['cuenta']}): {t['texto'][:120]}")
            if MIXTO and hechos == 10: print("\n——— Los 10 primeros ya se hicieron de verdad. Los siguientes son SIMULADOS (no escribe nada) ———")
            if PRUEBA or (MIXTO and hechos >= 10):
                if quiere: r = respuesta(ultimas); ultimas = (ultimas + [r])[-4:]; print(f"  → contestaría: \"{r}\"")
                elif re.search(r"@te\.?importamos", t["texto"], re.I) or (t["texto"].rstrip().endswith("?") and not t["texto"].startswith("@")): print("  → pregunta para nosotros: la dejaría para que la contestes vos")
                else: print("  → lo marcaría como resuelto (no contesta)")
                hechos += 1
                card.evaluate("n => n.setAttribute('data-ti-hecho','1')"); pg.add_style_tag(content='[data-ti-hecho="1"]{display:none !important}'); continue
            if quiere:
                caja = caja_respuesta(pg, card)
                if not caja: print("  No encontré dónde escribir. Lo salteo."); pg.evaluate("(i) => document.querySelector(`[data-ti-card='${i}']`)?.remove()", t["idx"]); continue
                r = respuesta(ultimas); ultimas = (ultimas + [r])[-4:]
                caja.click(); time.sleep(random.uniform(0.6, 1.4)); tipear(pg, r); time.sleep(random.uniform(0.5, 1.2))
                pg.keyboard.press("Control+Enter"); print(f"  → respondí: {r} ✅"); hechos += 1; contestados += 1
                time.sleep(random.uniform(3, 6))
                b = boton_resolver(card)
                if b:
                    try: b.click()
                    except Exception: pass
            elif re.search(r"@te\.?importamos", t["texto"], re.I) or (t["texto"].rstrip().endswith("?") and not t["texto"].startswith("@")):
                print("  → es una pregunta para nosotros: la dejo sin resolver para que la contestes vos"); hechos += 1
            else:
                b = boton_resolver(card)
                if b:
                    try: b.click(); print("  → marcado como resuelto ✔"); hechos += 1
                    except Exception: print("  → no pude marcarlo, lo dejo")
                else: print("  → no encontré el botón de resolver, lo dejo"); hechos += 1
            try: card.evaluate("n => n.setAttribute('data-ti-hecho','1')")
            except Exception: pass
            pg.add_style_tag(content='[data-ti-hecho="1"]{display:none !important}')
            time.sleep(random.uniform(2, 5))
        print(f"\nTerminé: {hechos} comentarios procesados, {contestados} respuestas enviadas.")
        ctx.close()

if __name__ == "__main__":
    main()
