# Reads akwap's JS object literals as text (never executes them) and writes compact JSON per district.
import re, json, os, sys, glob
SRC = sys.argv[1]; OUT = sys.argv[2]
TOK = re.compile(r"\s*(?:(\{)|(\})|(\[)|(\])|(,)|(:)|'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"|(-?\d+)|([A-Za-z_][A-Za-z0-9_]*))")
def parse(text):
    i = text.index('exports.default =') + len('exports.default =')
    pos = i; toks = []
    while True:
        m = TOK.match(text, pos)
        if not m: break
        pos = m.end()
        if m.group(1): toks.append('{')
        elif m.group(2): toks.append('}')
        elif m.group(3): toks.append('[')
        elif m.group(4): toks.append(']')
        elif m.group(5): toks.append(',')
        elif m.group(6): toks.append(':')
        elif m.group(7) is not None: toks.append(('s', m.group(7).replace("\\'", "'")))
        elif m.group(8) is not None: toks.append(('s', m.group(8)))
        elif m.group(9): toks.append(('n', int(m.group(9))))
        elif m.group(10): toks.append(('k', m.group(10)))
        if toks and toks[-1] == '}' and depth(toks) == 0: break
    it = iter(toks)
    def val(t):
        if t == '{':
            o = {}
            for t2 in it:
                if t2 == '}': return o
                if t2 == ',': continue
                key = t2[1]; assert next(it) == ':'; o[key] = val(next(it))
        if t == '[':
            a = []
            for t2 in it:
                if t2 == ']': return a
                if t2 == ',': continue
                a.append(val(t2))
        return t[1]
    return val(next(it))
def depth(toks):
    d = 0
    for t in toks:
        if t in ('{', '['): d += 1
        elif t in ('}', ']'): d -= 1
    return d
SMALL = {'and', 'of'}
def tc(s):
    s = re.sub(r'\s*-\s*', '-', re.sub(r'\s+', ' ', s.strip()))
    def w(word, first):
        parts = re.split(r'([-/(])', word.lower())
        return ''.join(p if p in '-/(' else (p if (not first and p in SMALL) else p[:1].upper() + p[1:]) for p in parts)
    ws = s.split(' ')
    out = ' '.join(w(x, i == 0) for i, x in enumerate(ws))
    out = re.sub(r'\bTc\b', 'TC', out)
    out = re.sub(r'\b(Ii|Iii|Iv|Vi)\b', lambda m: m.group(1).upper(), out)
    return out
os.makedirs(OUT + '/d', exist_ok=True)
districts = []; tot = dict(c=0, s=0, p=0, v=0)
for f in sorted(x for x in glob.glob(SRC + '/*.js') if not x.endswith('/districts.js')):
    d = parse(open(f, encoding='utf-8').read())
    # compact: [name, [[county, [[subcounty, [[parish, [[villageId, village], ...]], ...]], ...]], ...]]
    counties = []
    for c in sorted(d['counties'], key=lambda c: c['name']):
        scs = []
        for sc in sorted(c['sub_counties'], key=lambda x: x['name']):
            ps = []
            for p in sorted(sc['parishes'], key=lambda x: x['name']):
                vs = sorted([[v['id'], tc(v['name'])] for v in p['villages']], key=lambda x: x[1])
                ps.append([tc(p['name']), vs]); tot['v'] += len(vs)
            scs.append([tc(sc['name']), ps]); tot['p'] += len(ps)
        counties.append([tc(c['name']), scs]); tot['s'] += len(scs)
    tot['c'] += len(counties)
    districts.append({'id': d['id'], 'name': tc(d['name'])})
    json.dump({'id': d['id'], 'name': tc(d['name']), 'c': counties}, open(f"{OUT}/d/{d['id']}.json", 'w'), ensure_ascii=False, separators=(',', ':'))
districts.sort(key=lambda x: x['name'])
json.dump(districts, open(OUT + '/districts.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(districts), tot)
