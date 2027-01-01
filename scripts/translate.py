"""Fills data/i18n/<language>.json with machine translations of the texts that are missing there. Runs on GitHub (.github/workflows/translate.yml).
python scripts/translate.py plan  LIST            prints the jobs as JSON
python scripts/translate.py work  LIST LANGS A B  translates what is missing from text A to text B of the list, writes part-<language>-<A>.json
python scripts/translate.py merge FOLDER          adds the parts to data/i18n, translations made by hand are never overwritten
python scripts/translate.py publish FOLDER        the same, and pushes the result to main
python scripts/translate.py hand                  reads the translations written by hand: scripts/i18n/*.cs.txt (English ⇒ Czech: ui interface, content, labels short texts, names on the map) and core.tsv (the other languages). They win over the machine
python scripts/translate.py open                  prints the English texts that have no Czech yet, one per line
LIST comes from  node scripts/i18n.mjs --write LIST.  The model runs behind a llama.cpp server on port 8080. Czech is not among the languages of the machine: small models turned the meaning of sentences around, so all of it is in scripts/i18n/*.cs.txt. The model is Gemma 4 26B (QAT). It gets up to 24 neighbouring texts at once with a hint what they are about, because a label such as Held or Front means nothing alone."""
import concurrent.futures as cf, glob, json, os, random, re, subprocess, sys, time, urllib.request
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); DIR = ROOT + '/data/i18n/'
LANG = {'cs': 'Czech', 'de': 'German', 'es': 'Spanish', 'fr': 'French', 'pt': 'Brazilian Portuguese', 'ru': 'Russian', 'zh': 'Chinese (Simplified)', 'ja': 'Japanese', 'ar': 'Arabic', 'hi': 'Hindi'}
LIMIT = 5.1 * 3600; T0 = time.time(); SLOTS = 3; ABOUT = {}
def have(l): p = DIR + l + '.json'; return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
KEPT = {}
USUAL = {'zh': .33, 'ja': .44, 'ar': .88, 'hi': 1.04}  # length of a translation compared with English
def cut_off(l, k, v): return len(k) >= 45 and len(v) < .3 * USUAL.get(l, 1.1) * len(k)
def stale(l, k, v):  # several numbers in a machine translation without their places (#1, #2): another word order would swap them. Or only the beginning is there
    if not KEPT: KEPT.update(by_hand()[0])
    return k not in KEPT[l] and (k.count('#') > 1 and '#1' not in v or cut_off(l, k, v))
def missing(texts, l): d = have(l); return [t for t in texts if not d.get(t) or stale(l, t, d[t])]
def plan(texts):
    """Jobs of about 20,000 letters. Each is a stretch of the list, so that neighbouring texts stay together and jobs that start later do not repeat anything."""
    size = {l: sum(len(t) + 12 for t in missing(texts, l)) for l in LANG if l != 'cs'}; todo = [l for l in size if size[l]]
    if not todo: return []
    if sum(size.values()) < 30000: return [{'langs': ','.join(todo), 'i': 0, 'n': len(texts), 'id': '-'.join(todo)}]
    out = []
    for l in todo:
        n = max(1, round(size[l] / 20000)); gap = set(missing(texts, l)); cut = [0]; s = 0
        for i, t in enumerate(texts):
            if t in gap: s += len(t) + 12
            if s >= size[l] / n * len(cut) and len(cut) < n: cut.append(i + 1)
        out += [{'langs': l, 'i': a, 'n': b, 'id': f'{l}-{k}', 'k': k} for k, (a, b) in enumerate(zip(cut, cut[1:] + [len(texts)]))]
    return sorted(out, key=lambda j: j['k'])
NUM = re.compile(r'\d+(?:[.,:/]\d+)*')
COUNTRY = 'Most of these are short reasons or reactions in the profile of one country or group. A phrase without a subject (Holds the straits, Fears China more, Needs American weapons) says what that country does.'
PLACES = 'Titles, descriptions of steps of a war and labels of places on the map. Short words such as Held, Besieged, Captured, Hit, Closed, Front or Lost are the state of a town, base or road.'
HINT = {'ui': 'Interface of the web page.', 'alignment': COUNTRY, 'blocs': COUNTRY, 'disputed': COUNTRY, 'groups': 'Profiles of armed groups: what they want, their strength, who backs them.', 'places': 'Military bases, ports, straits and strategic places with a short note.', 'detail': 'Background of wars: the sides, what they want, how it came to this.', 'conflicts': 'Current wars, directions of attack and recent events.',
  'moments': PLACES, 'wars': PLACES, 'forces': PLACES + ' Also units and weapons.', 'story': PLACES, 'scenarios': PLACES, 'hybrid': 'Cyberattacks, sabotage, cut cables, disinformation. ' + PLACES, 'why': 'Reasons why a step of a war happens in a certain month.', 'windows': 'Reasons why the danger is higher in certain months.', 'elections': 'Elections: parties, candidates, polls and what a result would change. Keep names of persons.', 'votes': 'Elections: parties, candidates and what a result would change.',
  'projects': 'Pipelines, railways, corridors and mines that are planned or being built.', 'resources': 'Raw materials: what they are used for and who controls them.', 'territory': 'Disputed territories.', 'claims': 'Territorial and maritime claims of a country. A phrase without a subject says what that country does.', 'geography': 'Names of seas, mountains, plains and islands. Use the established name.', 'geology': 'Names of ore and oil basins.', 'sides': 'Names of the sides of a war.', 'pacts-info': 'Alliances and treaties.', 'mainline': 'A forecast of world politics.', 'estimates': 'What a forecast is based on.', 'outlook': 'A forecast of world politics.'}
HINT.update({f'crises-{r}': 'A possible future war, told step by step. ' + PLACES + ' ' + COUNTRY for r in ('mena', 'asia', 'africa', 'europe')})
NAMES = None
def names(batch, l):
    """Names in these texts whose translation is already fixed, so that they are written the same way everywhere."""
    global NAMES
    if NAMES is None: J = lambda p: json.load(open(ROOT + '/' + p, encoding='utf-8')); NAMES = {x[2] for x in J('data/cities.json') if x[3] <= 6} | {x[2] for x in J('data/geonames.json')} | {'Houthis', 'Houthi', 'Hezbollah', 'Hamas', 'Islamic State', 'Transnistria', 'Republika Srpska', 'Strait of Hormuz', 'Taiwan Strait', 'South China Sea', 'Rapid Support Forces (RSF)', 'Western Balkans', 'Suwałki Gap', 'Bab al-Mandab', 'Mecca Defence Alliance', 'Northern Limit Line', 'Yellow Line'}
    d = have(l); text = ' '.join(batch); found = [n for n in NAMES if n in text and d.get(n) and re.search(r'(?<!\w)' + re.escape(n) + r'(?!\w)', text)]
    return '; '.join(f'{n} = {d[n]}' for n in sorted(found, key=len, reverse=True)[:24])
def ask(batch, l, about):
    n = LANG[l]; g = names(batch, l)
    rules = (f'You are a professional translator and translate the texts of a web page, an interactive map of wars and world politics, from English into {n}. The map divides the world into a blue side (the West) and a red side (Russia, China and their partners).\n'
      f'Rules:\n- Write natural, concise {n} as in a good newspaper. Translate the meaning, not word by word.\n- Give exactly one translation for each text. Never add alternatives, explanations or notes.\n- Short texts are labels: keep them short and choose the meaning that fits the subject and the neighbouring texts. "Front" is a front line, "mine" at sea is a weapon and on land usually a place where ore is dug, "chief of staff" is a military commander.\n'
      f'- Keep #, #1, #2, {{1}}, {{2}} and all numbers exactly, each at the place where the sentence needs it. Do not convert units.\n- Keep names of ships, companies, media, pipelines and persons. Use the usual {n} names of countries, cities and organisations.\n- A text without a full stop at the end gets none.\n- No semicolons and no dashes between clauses. Use a comma or a new sentence.\n- Quotation marks inside a translation are “ ” or the ones usual in {n}, never the straight ".')
    msg = f'These texts belong together. {HINT.get(about[0], "")}' + (f' Topic: {about[1]}.' if about[1] and not about[1].isdigit() else '') + (f'\nFixed names: {g}.' if g else '') + '\n\n' + json.dumps({str(i): t for i, t in enumerate(batch, 1)}, ensure_ascii=False, indent=0) + f'\n\nAnswer with a JSON object that has the same keys and the {n} translations.'
    keys = [str(i) for i in range(1, len(batch) + 1)]
    body = {'messages': [{'role': 'system', 'content': rules}, {'role': 'user', 'content': msg}], 'temperature': 0, 'max_tokens': 300 + 2 * sum(map(len, batch)) + 20 * len(batch), 'cache_prompt': True, 'chat_template_kwargs': {'enable_thinking': False},
      'response_format': {'type': 'json_schema', 'json_schema': {'name': 'translations', 'strict': True, 'schema': {'type': 'object', 'properties': {k: {'type': 'string'} for k in keys}, 'required': keys, 'additionalProperties': False}}}}
    r = urllib.request.Request('http://127.0.0.1:8080/v1/chat/completions', json.dumps(body).encode(), {'Content-Type': 'application/json'})
    c = json.load(urllib.request.urlopen(r, timeout=1500))['choices'][0]['message']['content']; d = json.loads(c); return [d[k] for k in keys]
JUNK = re.compile(r'^[\s;:,.。、，•>\]})<?/|*=$-]+')  # ;// or ]} before a translation: rests of the answer of the model
def clean(k, v): return JUNK.sub('', v).replace('$', '') if re.match(r'[A-Za-z0-9“]', k) and '$' not in k and JUNK.match(v) else v
SCRIPTS = {'ru': '[\u0400-\u04ff]', 'zh': '[\u4e00-\u9fff]', 'ja': '[\u3040-\u30ff]', 'ar': '[\u0600-\u06ff]', 'hi': '[\u0900-\u097f]'}  # letters of another language are a slip of the model
def good(t, src, x, l):
    x = clean(t, re.sub(r'\s+', ' ', x).strip())
    if x[:1] in '"“„' and x[-1:] in '"“”' and not t.startswith(('"', '“')): x = x[1:-1]
    for a, b in ('«»', '„“'): x += b * (x.count(a) == x.count(b) + 1 and not x.endswith('"') and not (a == '„' and '”' in x))  # a closing quotation mark got lost
    if not src.endswith('.') and x.endswith('.') and not x.endswith('...'): x = x[:-1]
    if not src.endswith('.') and x.endswith('。'): x = x[:-1]
    joined = re.sub(r'(?<=\d)(?:[\s.,:/\u00a0\u202f]| ?h ?)(?=\d)', '', x); digits = [re.sub(r'\D', '', q) for q in NUM.findall(re.sub(r'#\d+|\{\d\}', ' ', src))]  # 3,000 may become 3 000 or 3 thousand
    lost = [q for q in digits if q not in joined and q.rstrip('0') not in joined and not (len(q) == 4 and q + 's' in src and q[2:] in joined)]
    bad = not x or len(x) > 4 * len(t) + 40 or sorted(re.findall(r'\{\d\}', x)) != sorted(re.findall(r'\{\d\}', src)) or sorted(re.findall(r'#\d*', x)) != sorted(re.findall(r'#\d*', src)) or (l not in ('ar', 'hi', 'zh', 'ja') and lost)
    bad = bad or any(re.search(r, x) for q, r in SCRIPTS.items() if q != l and not (q == 'zh' and l == 'ja')) or bool(re.search('[\u0590-\u05ff\u0980-\u0dff\u0e00-\u0eff\u1100-\u11ff\uac00-\ud7af]', x))
    if bad: print('rejected', l, '|', t[:80], '|', x[:80], flush=True)
    return None if bad else x
def numbered(t):
    i = iter(range(1, 20)); t = re.sub(r'\{\}', lambda m: '{%d}' % next(i), t)
    if t.count('#') > 1: j = iter(range(1, 20)); t = re.sub('#', lambda m: '#%d' % next(j), t)
    return t
def group(batch, l, about):
    if time.time() - T0 > LIMIT: return {}
    src = [numbered(t) for t in batch]
    try: r = ask(src, l, about)
    except Exception as e:
        print('failed', len(batch), repr(e)[:100], batch[0][:60], flush=True)
        if len(batch) == 1: return {}
        h = len(batch) // 2; return {**group(batch[:h], l, about), **group(batch[h:], l, about)}
    if any(cut_off(l, t, x) for t, x in zip(batch, r)):  # a quotation mark ended a text too early and the ones after it are shifted by one: none of them counts
        print('cut off', l, len(batch), batch[0][:60], flush=True)
        if len(batch) == 1: return {}
        h = len(batch) // 2; return {**group(batch[:h], l, about), **group(batch[h:], l, about)}
    return {t: y for t, s, x in zip(batch, src, r) if (y := good(t, s, x, l))}
def batches(texts, about):
    out = []
    for t in texts:
        if out and about.get(t) == about.get(out[-1][0]) or out and about.get(t, ['x'])[0] == about.get(out[-1][0], ['y'])[0] and len(out[-1]) < 8:
            if len(out[-1]) < 24 and sum(map(len, out[-1])) + len(t) < 2200: out[-1].append(t); continue
        out.append([t])
    return out
def work(texts, langs, i, n):
    sent = [time.time()]
    def share(every): # publishes what this job has so far, so that nothing is lost when it stops
        if time.time() - sent[0] > every: sent[0] = time.time(); publish('.', last=not every)
    for l in langs.split(','):
        todo = missing(texts[i:n], l); B = batches(todo, ABOUT); out = {}; print(l, len(todo), 'texts in', len(B), 'groups', flush=True); put = lambda: json.dump(out, open(f'part-{l}-{i}.json', 'w', encoding='utf-8'), ensure_ascii=False)
        with cf.ThreadPoolExecutor(SLOTS) as ex:
            for k in range(0, len(B), 9):
                for r in ex.map(lambda b: group(b, l, ABOUT.get(b[0], ('ui', ''))), B[k:k + 9]): out.update(r)
                put(); print(l, len(out), 'of', len(todo), f'{(time.time() - T0) / 60:.0f} min', flush=True); share(1500)
        put()
    share(0)
HAND = ROOT + '/scripts/i18n/'
# the same spelling of names everywhere
SAME = {'ru': [('\u0301', ''), ('Тай?из', 'Таиз'), ('Тайз', 'Таиз'), (r'\bTaiz\b', 'Таиз'), (r'«?\bPower of Siberia»?(?: 2\b|\b.{0,3}2»)', '«Сила Сибири — 2»'), (r'«Сила Сибири» 2\b', '«Сила Сибири — 2»'), (r'\bPower of Siberia\b', '«Сила Сибири»')], 'hi': [('ताज़(?!ा)|ताएज़', 'ताइज़'), ('मक्का डिफेंस एलायंस', 'मक्का रक्षा गठबंधन'), (r'\bPower of Siberia\b', 'पावर ऑफ साइबेरिया'), (r'\bRepublican Turkish Party\b', 'रिपब्लिकन तुर्किश पार्टी'), (r'\bRussian\b', 'रूसी'), (r'\bIsraeli\b', 'इज़राइली'), (r'\bChinese\b', 'चीनी'), (r'\bIranian\b', 'ईरानी'), (r'\bSyrian\b', 'सीरियाई'), (r'\bTurkish\b', 'तुर्की'), (r'^Chad–Cameroon$', 'चाड–कैमरून')],
  # one name for one thing in the whole site
  'de': [(r'\bHouthi', 'Huthi'), (r'\bPower of Siberia\b', 'Kraft Sibiriens')], 'fr': [(r'\bTaïz\b', 'Taiz'), (r'\bPower of Siberia\b', 'Force de Sibérie')],
  'es': [(r'^Houthis\b', 'Hutíes'), (r'\b[Hh]outhis\b', 'hutíes'), (r'\b[Hh]outhi\b', 'hutí'), (r'\bPower of Siberia\b', 'Fuerza de Siberia')],
  'ja': [('ターイズ', 'タイズ'), ('Power of Siberia', 'シベリアの力')], 'zh': [('泰兹|台兹|塔兹', '塔伊兹'), ('Power of Siberia', '西伯利亚力量')], 'ar': [('Power of Siberia', 'قوة سيبيريا')], 'cs': [(r'He[zs]bol+[aá]h', 'Hizballáh'), (r'([Hh])ú(?:tí|thí|sit)(?=(?:ov|ů|jsk|sk|e\b))', r'\1úsí'), (r'([Hh])úsísk', r'\1úsíjsk'), (r'\bTaiz\b', 'Taizz'), (r'\bSan[au]\b(?= *$|[ ,.])', 'Saná'), (r'\bKongo – Brazzaville\b', 'Kongo')],
  'pt': [(r'\bPower of Siberia\b', 'Força da Sibéria'), (r'\bMoscovo', 'Moscou'), (r'\bPolónia', 'Polônia'), (r'\bRoménia', 'Romênia'), (r'\bEstónia', 'Estônia'), (r'\bLetónia', 'Letônia'), (r'\bArménia', 'Armênia'), (r'\bMacedónia', 'Macedônia'), (r'\bColónia', 'Colônia'), (r'\bIrão', 'Irã'), (r'\bTeerão', 'Teerã'), (r'\bIémen', 'Iêmen'), (r'\bQuénia', 'Quênia'), (r'\bMónaco', 'Mônaco'), (r'\bVietname', 'Vietnã'), (r'\bGronelândia', 'Groenlândia'), (r'\bNova Iorque', 'Nova York'), (r'\bMédio Oriente', 'Oriente Médio'), (r'\bNATO', 'OTAN'), (r'\barméni', 'armêni'), (r'\beconómic', 'econômic'), (r'\bquilómetr', 'quilômetr'), (r'\batómic', 'atômic'), (r'\bautónom', 'autônom'), (r'\bcontrolo', 'controle'), (r'\bcontact(?=os?)', 'contat'), (r'\bfacto', 'fato'), (r'\bmil milhões', 'bilhões'), (r'\bregisto(?=s?\b)', 'registro')]}
# traditional characters, mostly in names of Natural Earth, and the simplified ones
SIMPLE = str.maketrans(dict(re.findall('(.)(.)', '亞亚來来倫伦傑杰儂侬兒儿內内凱凯別别劍剑勞劳區区喬乔國国圓圆圖图夢梦奧奥孫孙實实寧宁寬宽將将岡冈島岛峽峡崑昆幾几庫库廣广彥彦徹彻恆恒愛爱懷怀戶户揚扬擔担東东極极樂乐樓楼橋桥檳槟欽钦歐欧歷历沖冲溫温漢汉澤泽濕湿濟济濱滨灘滩灣湾烏乌爾尔瑪玛瓊琼當当盧卢碼码磯矶節节約约紅红納纳紐纽級级細细紹绍組组結结絕绝給给統统經经綠绿維维網网緊紧線线縣县總总繩绳繼继續续罰罚罷罢羅罗義义習习聖圣聞闻聯联聲声職职聽听脅胁脈脉腦脑臉脸興兴艙舱艦舰茲兹華华萊莱萬万葉叶蓋盖薩萨蘇苏蘭兰處处虛虚號号裏里補补裝装裡里複复見见規规視视親亲覺觉覽览觀观訊讯討讨記记訥讷許许訴诉診诊評评詞词試试話话該该詳详誇夸語语誤误說说調调談谈請请論论諫谏諾诺謀谋謝谢證证識识譯译議议護护譽誉讀读變变讓让豐丰貝贝負负財财貢贡貨货責责費费貿贸賈贾賓宾賣卖質质賴赖賽赛贊赞趕赶趙赵趨趋跡迹蹤踪車车軌轨軍军軟软較较載载輕轻輛辆輪轮輸输轉转辦办農农連连進进運运過过達达遜逊遞递遠远適适遲迟遷迁選选邁迈還还邊边郵邮鄉乡鄧邓鄭郑鄰邻釋释針针鈦钛鈮铌鈳钶鈷钴鈾铀鉑铂鉛铅銀银銅铜銻锑鋅锌鋰锂鋼钢錢钱錫锡錳锰鍺锗鎂镁鎖锁鎢钨鎮镇鎳镍鎵镓鏈链鐵铁長长門门開开間间關关陰阴陸陆陽阳隊队際际險险雙双離离難难雲云電电韋韦頁页頂顶順顺頓顿頭头顛颠風风飛飞馬马魚鱼魯鲁鮑鲍鮭鲑鮮鲜鳥鸟鷹鹰鹽盐麗丽麥麦麼么齊齐龍龙龐庞')))
# languages in which a name of a place that stayed in Latin letters is replaced by the local form, no endings are needed there
LOCAL = ('zh', 'ja', 'hi', 'ar'); NOT_PLACES = {'Praia', 'Santos', 'Palma', 'Frontera', 'Popular Forces', 'Cobalt'}
SEPARATE = {'de': '.,', 'es': '.,', 'pt': '.,', 'fr': '\u202f,', 'ru': '\u00a0,', 'cs': '\u00a0,'}; QUOTE = {'de': '„“', 'fr': '«»', 'ru': '«»', 'ja': '「」', 'es': '«»', 'ar': '«»'}
def typography(l, k, v):  # numbers, quotation marks and the full stop at the end as the language writes them, the same in every text
    if l in SEPARATE:
        for n in set(re.findall(r'(?<![\d.,/:])(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+)(?![\d/:]|[.,]\d)', k)): v = re.sub(r'(?<![\d.,/:])' + re.escape(n) + r'(?![\d/:]|[.,]\d)', n.translate(str.maketrans(',.', SEPARATE[l])), v)
    if v.count('"') % 2 == 0 and '"' in v: q = QUOTE.get(l, '“”'); g = '\u00a0' if l == 'fr' else ''; v = re.sub(r'"([^"]*)"', lambda m: q[0] + g + m[1].strip() + g + q[1], v)
    if l in ('fr', 'pt', 'es', 'de'): v = re.sub(r"(?<=[A-Za-zÀ-ž])'(?=[A-Za-zÀ-ž0-9])", '’', v)
    dot = {'zh': '。', 'ja': '。', 'hi': '।'}.get(l, '.')
    if len(k) > 40 and k.endswith('.') and re.search(r'[\w%)]$', v): v += dot
    elif not re.search(r'[.!?:…”)]$', k) and not re.search(r'[.?!] ', k): v = re.sub(r'[。।]$' if dot != '.' else r'(?<=[a-zà-žа-яё\u0620-\u064a]{5})\.$', '', v)
    return v
TIDY = {'ru': [(a, b) for a, b in re.findall(r'(.+?)=(.+?);', 'администрации Трамп\\b=администрации Трампа;просит «Хезболла»=просит «Хезболлу»;для «Хезболла»=для «Хезболлы»;оператор «Аль-Джазира»=оператор «Аль-Джазиры»;срока Жуан Лоренсу=срока Жуана Лоренсу;Партия Милойко Спаич\\b=Партия Милойко Спаича;Партия Гжегож Браун\\b=Партия Гжегожа Брауна;Убийство президента Жовенель Моиз\\b=Убийство президента Жовенеля Моиза;правлению Орбан\\b=правлению Орбана;Правительство Бабиш\\b=Правительство Бабиша;захватили Николас =захватили Николаса ;на Армия Аракана=на Армию Аракана;\\bTaipei\\b=Тайбэй;Student List=Студенческий список;')],
  'zh': [('([岛省州])\\1+', r'\1'), ('海峡海峡', '海峡')], 'ja': [('([島州])\\1+', r'\1'), ('デルガード州州', 'デルガード州')]}  # after the names are put in
def latin(l):  # names of people, places and groups that the model leaves in Latin letters: scripts/i18n/latin.tsv
    c = {'ru': 1, 'ar': 2, 'hi': 3, 'ja': 4, 'zh': 5}.get(l); return {} if not c else {r[0]: r[c] for r in (x.rstrip('\n').split('\t') for x in open(HAND + 'latin.tsv', encoding='utf-8')) if len(r) == 6}
def save(l, d):
    d = {k: y for k, v in d.items() if (y := clean(k, v))}
    for a, b in SAME.get(l, []): d = {k: re.sub(a, b, v) for k, v in d.items()}
    if l == 'zh': d = {k: v.translate(SIMPLE) for k, v in d.items()}
    people = latin(l)
    for a in [a for a in people if re.search(r' [a-z]', a) or '-' in a]: d = {k: re.sub(r'(?<![A-Za-z])' + re.escape(a) + r'(?![A-Za-z])', people[a], v) for k, v in d.items()}
    if l in LOCAL:
        name = people | json.load(open(HAND + 'countries.json', encoding='utf-8'))[l] | {k: v for k, v in d.items() if len(k) > 4 and k not in NOT_PLACES and re.fullmatch(r"[A-Z][\w'’-]+(?: [A-Z][\w'’-]+){0,2}", k) and not re.search('[A-Za-z]', v)}
    else: name = people
    if name:
        d = {k: v if v == k and k not in people else re.sub(r"(?<![A-Za-zÀ-ž.])[A-Z][A-Za-zÀ-ž'’-]*(?: [A-Z][A-Za-zÀ-ž'’-]*)*(?![A-Za-zÀ-ž])", lambda m: name.get(m[0], m[0]), v) for k, v in d.items()}
    for r in (x.rstrip('\n').split('\t') for x in open(HAND + 'variants.tsv', encoding='utf-8') if x.startswith(l + '\t')):  # other spellings of a name, only where the English text has the name
        for k in [k for k in d if r[1] in k]: d[k] = re.sub(r[2], r[3], d[k])
    if l == 'ja':  # 北京市 is the name of the administration, a map and a sentence say 北京
        cities = {v: re.sub('(?:特別|広域)?市$', '', v) for k, v in d.items() if re.fullmatch(r"[A-Z][\w'’-]+(?: [A-Z][\w'’-]+)?", k) and 'City' not in k and re.search('(?<!都)市$', v) and len(re.sub('(?:特別|広域)?市$', '', v)) > 1}
        long = re.compile('|'.join(map(re.escape, sorted(cities, key=len, reverse=True))) or '$^'); d = {k: long.sub(lambda m: cities[m[0]], v) if 'City' not in k else v for k, v in d.items()}
    for a, b in TIDY.get(l, []): d = {k: re.sub(a, b, v) for k, v in d.items()}
    if l in ('zh', 'ja'): d = {k: re.sub(r'(?<=[\u3040-\u30ff\u4e00-\u9fff]) (?=[\u3040-\u30ff\u4e00-\u9fff])', '', v) for k, v in d.items()}
    d = {k: typography(l, k, v) for k, v in d.items()}
    os.makedirs(DIR, exist_ok=True); json.dump(dict(sorted(d.items())), open(DIR + l + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
def by_hand():
    out = {l: {} for l in LANG}; ui = []
    for f in ('labels', 'names', 'content', 'ui'):  # the later one wins
        for i, line in enumerate(open(f'{HAND}{f}.cs.txt', encoding='utf-8'), 1):
            if not line.strip(): continue
            if '⇒' not in line: sys.exit(f'{f}.cs.txt line {i}: ⇒ missing')
            a, b = [x.strip() for x in line.split('⇒', 1)]; out['cs'][a] = b
            if f == 'ui' and a not in ui: ui.append(a)
            if '{}' in a and max([0, *map(int, re.findall(r'\{(\d)g?\}', b))]) > a.count('{}'): sys.exit(f'{f}.cs.txt line {i}: more parts than in English')
    rows = [r.rstrip('\n').split('\t') for r in open(HAND + 'core.tsv', encoding='utf-8') if r.strip()]
    for r in rows[1:]:
        for l, t in zip(rows[0][1:], r[1:]): out[l][r[0]] = t
    for r in open(HAND + 'fixes.tsv', encoding='utf-8'):  # corrections of single texts: language, English, translation
        if r.strip(): l, a, b = r.rstrip('\n').split('\t'); out[l][a] = b
    return out, ui
def hand():
    out, ui = by_hand(); json.dump(ui, open(HAND + 'ui.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    for l in LANG: d = {**have(l), **out[l]}; save(l, d); print(l, len(out[l]), 'by hand,', len(d), 'in all')
def merge(folder):
    new = {}; kept, _ = by_hand()
    for p in glob.glob(folder + '/**/part-*.json', recursive=True): new.setdefault(os.path.basename(p).split('-')[1], {}).update(json.load(open(p, encoding='utf-8')))
    subprocess.run(['node', ROOT + '/scripts/i18n.mjs', '--write', '/tmp/now.json'], check=True, stdout=subprocess.DEVNULL); now = {x[0] for x in json.load(open('/tmp/now.json', encoding='utf-8'))}
    for l, d in new.items():
        old = have(l); m = {**d, **{k: v for k, v in old.items() if v and not (d.get(k) and stale(l, k, v))}, **kept[l]}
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
    elif a[0] == 'open':
        subprocess.run(['node', ROOT + '/scripts/i18n.mjs', '--write', '/tmp/now.json'], check=True, stdout=subprocess.DEVNULL); print('\n'.join(missing([x[0] for x in json.load(open('/tmp/now.json', encoding='utf-8'))], 'cs')) or 'Czech is complete')
    elif a[0] == 'merge': merge(a[1])
    elif a[0] == 'publish': publish(a[1])
    else:
        L = json.load(open(a[1], encoding='utf-8')); T = [x[0] for x in L]; ABOUT.update({x[0]: (x[1], x[2]) for x in L})
        if a[0] == 'plan': print(json.dumps(plan(T)))
        else: work(T, a[2], int(a[3]), int(a[4]))
