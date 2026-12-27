# время каждого слова в лучшей записи -> times.json
import json, re, glob, difflib, sys, ear
from mlx_audio.stt.utils import load_model
T, B = json.load(open('text.json')), json.load(open('best.json')); m = load_model(glob.glob('hf/hub/models--mlx-community--whisper-large-v3-turbo-asr-fp16/snapshots/*')[0]); out = {}
clean = lambda w: re.sub(r'[^а-я]', '', w.lower().replace('ё', 'е'))
for n, p in B.items():
    r = m.generate(p, language='ru', word_timestamps=True); W = [(clean(w['word']), w['start'], w['end']) for s in r.segments for w in s.get('words', [])]; W = [w for w in W if w[0]]
    want = [w for w in T[n].split() if clean(w)]; a, b = [clean(w) for w in want], [w[0] for w in W]; got = [None] * len(a)
    for tag, i0, i1, j0, j1 in difflib.SequenceMatcher(None, a, b, False).get_opcodes():
        if tag == 'equal' or (tag == 'replace' and i1 - i0 == j1 - j0):
            for k in range(i1 - i0): got[i0 + k] = [round(W[j0 + k][1], 2), round(W[j0 + k][2], 2)]
    miss = sum(g is None for g in got); out[n] = [want, got]; print(n, 'слов', len(want), 'без времени', miss, flush=True)
json.dump(out, open('times.json', 'w'), ensure_ascii=False)
