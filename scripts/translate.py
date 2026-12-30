"""Fills data/i18n/<language>.json with machine translations of the texts that are missing there. Runs on GitHub (.github/workflows/translate.yml).
python scripts/translate.py plan  LIST first|rest prints the jobs as JSON, first = Czech, rest = the other languages
python scripts/translate.py work  LIST LANGS I N  translates part I of N of the missing texts, writes part-<language>-<I>.json
python scripts/translate.py merge FOLDER          adds the parts to data/i18n, translations made by hand are never overwritten
python scripts/translate.py publish FOLDER        the same, and pushes the result to main
python scripts/translate.py hand                  reads the translations written by hand: scripts/i18n/*.cs.txt (English ⇒ Czech) and core.tsv (the other languages). They win over the machine
LIST comes from  node scripts/i18n.mjs --write LIST.  The model is TranslateGemma 12B behind a llama.cpp server on port 8080."""
import concurrent.futures as cf, glob, json, os, random, re, subprocess, sys, time, urllib.request
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); DIR = ROOT + '/data/i18n/'
LANG = {'cs': 'Czech', 'de': 'German', 'es': 'Spanish', 'fr': 'French', 'pt': 'Portuguese', 'ru': 'Russian', 'zh': 'Chinese (Simplified)', 'ja': 'Japanese', 'ar': 'Arabic', 'hi': 'Hindi'}
CODE = {'zh': 'zh-Hans'}; LIMIT = 5.1 * 3600; T0 = time.time()
def have(l): p = DIR + l + '.json'; return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
def missing(texts, l): d = have(l); return [t for t in texts if not d.get(t)]
def plan(texts, which):
    """Parts of about 35,000 letters for Czech, so that it is ready in an hour, and of about 100,000 for the others. Little work goes into one job."""
    size = {l: sum(len(t) + 12 for t in missing(texts, l)) for l in LANG if (l == 'cs') == (which == 'first')}; todo = [l for l in LANG if size.get(l)]
    if not todo: return []
    if sum(size.values()) < 90000: return [{'langs': ','.join(todo), 'i': 0, 'n': 1, 'id': '-'.join(todo)}]
    out = []
    for l in todo: n = max(1, min(10 if l == 'cs' else 4, round(size[l] / (35000 if l == 'cs' else 105000)))); out += [{'langs': l, 'i': i, 'n': n, 'id': f'{l}-{i}'} for i in range(n)]
    return sorted(out, key=lambda j: j['i'])
NUM = re.compile(r'\d+(?:[.,:/]\d+)*')
def ask(text, l):
    c = CODE.get(l, l); n = LANG[l]
    p = (f'<start_of_turn>user\nYou are a professional English (en) to {n} ({c}) translator. Your goal is to accurately convey the meaning and nuances of the original English text while adhering to {n} grammar, vocabulary, and cultural sensitivities.\n'
         f'Produce only the {n} translation, without any additional explanations or commentary. Please translate the following English text into {n}:\n\n\n{text}<end_of_turn>\n<start_of_turn>model\n')
    r = urllib.request.Request('http://127.0.0.1:8080/completion', json.dumps({'prompt': p, 'temperature': 0, 'n_predict': 60 + len(text), 'stop': ['<end_of_turn>'], 'cache_prompt': True}).encode(), {'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(r, timeout=900))['content'].strip()
def one(t, l):
    if time.time() - T0 > LIMIT: return t, None
    i = iter(range(1, 20)); src = re.sub(r'\{\}', lambda m: '{%d}' % next(i), t)
    try: x = ask(src, l)
    except Exception as e: print('failed', repr(e)[:100], t[:60], flush=True); return t, None
    x = re.sub(r'\s+', ' ', x).strip()
    if not t.startswith(('"', '“')): x = x.strip('"“”„')
    if src.endswith('.') is False and x.endswith('.') and l not in ('zh', 'ja'): x = x[:-1]
    joined = re.sub(r'(?<=\d)[\s.,\u00a0\u202f](?=\d)', '', x); digits = [re.sub(r'\D', '', q) for q in NUM.findall(src.replace('{', ' {'))]  # 3,000 may become 3 000 or 3 thousand
    lost = [q for q in digits if q not in joined and q.rstrip('0') not in joined and not (len(q) == 4 and q + 's' in src and q[2:] in joined)]
    bad = not x or len(x) > 4 * len(t) + 40 or sorted(re.findall(r'\{\d\}', x)) != sorted(re.findall(r'\{\d\}', src)) or x.count('#') != t.count('#') or (l not in ('ar', 'hi', 'zh', 'ja') and lost)
    if bad: print('rejected', l, '|', t[:80], '|', x[:80], flush=True); return t, None
    return t, x
def work(texts, langs, i, n):
    sent = [time.time()]
    def share(every): # publishes what this job has so far, so that nothing is lost when it stops
        if time.time() - sent[0] > every: sent[0] = time.time(); publish('.', last=not every)
    for l in langs.split(','):
        todo = missing(texts, l)[i::n]; out = {}; print(l, len(todo), 'texts', flush=True); put = lambda: json.dump(out, open(f'part-{l}-{i}.json', 'w', encoding='utf-8'), ensure_ascii=False)
        with cf.ThreadPoolExecutor(6) as ex:
            for k in range(0, len(todo), 48):
                for t, x in ex.map(lambda t: one(t, l), todo[k:k + 48]):
                    if x: out[t] = x
                put(); print(l, k + 48, 'of', len(todo), f'{(time.time() - T0) / 60:.0f} min', flush=True); share(1500 if l == 'cs' else 4500)
        put()
    share(0)
HAND = ROOT + '/scripts/i18n/'
# the same spelling of names everywhere
SAME = {'cs': [(r'He[zs]bol+[aá]h', 'Hizballáh'), (r'([Hh])ú(?:tí|thí|sit)(?=(?:ov|ů|jsk|sk|e\b))', r'\1úsí'), (r'([Hh])úsísk', r'\1úsíjsk'), (r'\bTaiz\b', 'Taizz'), (r'\bSan[au]\b(?= *$|[ ,.])', 'Saná'), (r'\bKongo – Brazzaville\b', 'Kongo')]}
def save(l, d):
    for a, b in SAME.get(l, []): d = {k: re.sub(a, b, v) for k, v in d.items()}
    os.makedirs(DIR, exist_ok=True); json.dump(dict(sorted(d.items())), open(DIR + l + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
def by_hand():
    out = {l: {} for l in LANG}; ui = []
    for f in ('ui', 'content', 'names'):
        for i, line in enumerate(open(f'{HAND}{f}.cs.txt', encoding='utf-8'), 1):
            if not line.strip(): continue
            if '⇒' not in line: sys.exit(f'{f}.cs.txt line {i}: ⇒ missing')
            a, b = [x.strip() for x in line.split('⇒', 1)]; out['cs'][a] = b
            if f == 'ui' and a not in ui: ui.append(a)
            if '{}' in a and max([0, *map(int, re.findall(r'\{(\d)g?\}', b))]) > a.count('{}'): sys.exit(f'{f}.cs.txt line {i}: more parts than in English')
    rows = [r.rstrip('\n').split('\t') for r in open(HAND + 'core.tsv', encoding='utf-8') if r.strip()]
    for r in rows[1:]:
        for l, t in zip(rows[0][1:], r[1:]): out[l][r[0]] = t
    return out, ui
def hand():
    out, ui = by_hand(); json.dump(ui, open(HAND + 'ui.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    for l in LANG: d = {**have(l), **out[l]}; save(l, d); print(l, len(out[l]), 'by hand,', len(d), 'in all')
def merge(folder):
    new = {}; kept, _ = by_hand()
    for p in glob.glob(folder + '/**/part-*.json', recursive=True): new.setdefault(os.path.basename(p).split('-')[1], {}).update(json.load(open(p, encoding='utf-8')))
    subprocess.run(['node', ROOT + '/scripts/i18n.mjs', '--write', '/tmp/now.json'], check=True, stdout=subprocess.DEVNULL); now = set(json.load(open('/tmp/now.json', encoding='utf-8')))
    for l, d in new.items():
        old = have(l); m = {**d, **{k: v for k, v in old.items() if v}, **kept[l]}
        m = {k: v for k, v in m.items() if len(k) < 40 or k in now or k in kept[l]}  # long texts that the site no longer has
        save(l, m); print(l, len(old), '->', len(m))
def publish(folder, last=True):
    git = lambda *a: subprocess.run(['git', *a]).returncode == 0
    git('config', 'user.name', 'github-actions[bot]'); git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com')
    for i in range(12 if last else 3): # several jobs publish at the same time
        git('fetch', '-q', 'origin', 'main'); git('reset', '-q', '--hard', 'origin/main'); merge(folder); git('add', 'data/i18n')
        if git('diff', '--cached', '--quiet'): print('nothing new'); return
        if git('commit', '-qm', 'Update translations') and git('push', '-q', 'origin', 'HEAD:main'): return
        time.sleep(5 + 20 * random.random())
    if last: sys.exit('could not push')
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'hand': hand()
    elif a[0] == 'merge': merge(a[1])
    elif a[0] == 'publish': publish(a[1])
    else:
        T = json.load(open(a[1], encoding='utf-8'))
        if a[0] == 'plan': print(json.dumps(plan(T, a[2])))
        else: work(T, a[2], int(a[3]), int(a[4]))
