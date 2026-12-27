# «уши»: распознаёт текст, меряет высоту голоса, её подвижность, темп, паузы, шум
import sys, glob, re, difflib, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from math import gcd
def load(p, sr=16000): a, r = sf.read(p); a = a.mean(1) if a.ndim > 1 else a; g = gcd(r, sr); return resample_poly(a, sr // g, r // g).astype(np.float32)
def pitch(a, sr=16000):
    n, h = 1024, 160; f = []; e = []
    for i in range(0, len(a) - n, h):
        w = a[i:i + n] * np.hanning(n); E = np.sqrt((w ** 2).mean()); e.append(E); c = np.fft.irfft(np.abs(np.fft.rfft(w, 2 * n)) ** 2)[:n]; lo, hi = sr // 400, sr // 90; k = lo + int(np.argmax(c[lo:hi])); f.append(sr / k if E > .01 and c[k] > .45 * c[0] else 0)
    f = np.array(f); v = f[f > 0]; e = np.array(e); return (np.median(v), 12 * np.std(np.log2(v / np.median(v))), (e < .006).mean(), np.percentile(20 * np.log10(e + 1e-6), 5)) if len(v) else (0, 0, 1, 0)
norm = lambda s: re.sub(r'[^а-я ]', '', s.lower().replace('ё', 'е').replace('—', ' ')).split()
_m = None
def hear(p):
    global _m
    if _m is None:
        from mlx_audio.stt.utils import load_model; _m = load_model(glob.glob('hf/hub/models--mlx-community--whisper-large-v3-turbo-asr-fp16/snapshots/*')[0])
    r = _m.generate(p, language='ru'); return r.text.strip()
def score(p, text): t = hear(p); return difflib.SequenceMatcher(None, norm(text), norm(t)).ratio(), t
if __name__ == '__main__':
    T = 'Добрый вечер. Если ты это слышишь, значит, смена началась. Экспонаты ночью ходят, это нормально. Береги энергию: когда она кончается, здесь становится очень тихо.'
    for p in sorted(glob.glob('cast/*.wav')):
        a = load(p); f, s, pz, fl = pitch(a); q, t = score(p, T); print(f'{p}: {len(a) / 16000:.1f} с, голос {f:.0f} Гц, живость {s:.1f} полутонов, паузы {pz:.0%}, шум {fl:.0f} дБ, совпало {q:.0%} | {t if q < 1 else ""}', flush=True)
