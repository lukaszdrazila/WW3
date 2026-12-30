"""Opens the site in a browser and plays every story to its end: the main prediction, every crisis and every combination.
python scripts/walk.py [port] [names]   With names, separated by commas, only those stories (main, a crisis id or a combination). All of them take about half an hour. Needs Playwright (pip install playwright) and Chrome or Chromium. Prints one line for each story and ends with an error when one of them stops or shows a broken value."""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765; ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else None; bad = []
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
Q = "(()=>{const s=document.querySelector('.scard');return s&&[s.querySelector('h2')?.textContent,s.querySelector('footer span').textContent,/undefined|NaN/.test(s.textContent)]})()"
def walk(p, name):
    p.wait_for_timeout(400); last = None; ok = False
    for _ in range(1500):
        r = p.evaluate(Q)
        if r:
            last = r; a, b = r[1].split(' / ')
            if r[2] and [name, r[0]] not in bad: bad.append([name, r[0]])
            if a == b: ok = True; break
        p.keyboard.press('ArrowRight'); p.wait_for_timeout(25)
    print(f'{name}: {last[1] if last else "did not start"}', flush=True)
    if not ok: bad.append([name, 'stopped at ' + (last[0] if last else 'the beginning')])
    p.keyboard.press('Escape'); p.wait_for_timeout(500)
with sync_playwright() as pw:
    exe = next((x for x in ('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser') if os.path.exists(x)), None)
    b = pw.chromium.launch(executable_path=exe, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox']); p = b.new_page(viewport={'width': 1440, 'height': 860})
    p.on('pageerror', lambda e: bad.append(['page error', str(e)[:300]])); p.goto(f'http://127.0.0.1:{PORT}/'); p.wait_for_selector('#loading', state='detached', timeout=90000); p.wait_for_function("!document.querySelector('#predict').disabled", timeout=90000)
    want = lambda n: not ONLY or n in ONLY
    if want('main'): p.evaluate("document.querySelector('#predict').click()"); walk(p, 'Main prediction')
    p.evaluate("document.querySelector('[data-tab=scenarios]').click()"); p.wait_for_timeout(1200)
    for i in p.evaluate("[...new Set([...document.querySelectorAll('.czs [data-sc]')]  .map(x=>x.dataset.sc))]"):
        if not want(i): continue
        p.evaluate("i=>document.querySelector('[data-sc='+i+']').click()", i); p.wait_for_timeout(700); p.evaluate("document.querySelector('[data-act=story]').click()"); walk(p, i); p.evaluate("document.querySelector('[data-act=scback]')?.click()"); p.wait_for_timeout(700)
    for n in p.evaluate("[...document.querySelectorAll('.cb [data-combo]')].map(x=>x.textContent)")[1:]:
        if not want(n): continue
        p.evaluate("n=>[...document.querySelectorAll('.cb [data-combo]')].find(x=>x.textContent===n).click()", n); p.wait_for_timeout(900); p.evaluate("document.querySelector('[data-act=story]').click()"); walk(p, n)
    b.close()
print('OK' if not bad else f'PROBLEMS: {bad[:12]}'); sys.exit(1 if bad else 0)
