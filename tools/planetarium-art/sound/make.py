# Озвучка Веры. Один придуманный голос, дальше все реплики им же; лучшую из нескольких попыток выбирают «уши».
import sys, glob, json, time, re, numpy as np, soundfile as sf, mlx.core as mx, os
sys.path.insert(0, '.'); import ear
from mlx_audio.tts.utils import load_model
VD = glob.glob('hf/hub/models--mlx-community--Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit/snapshots/*')[0]; os.makedirs('raw', exist_ok=True)
BASE = 'Mature Russian woman, 45, velvety deep alto, close microphone, natural soft breathing, 1980s Soviet planetarium lecturer. '
MOOD = {
 'tape_1': 'Welcoming and tender, as if tucking a child into bed; a faint smile; long pauses; the last words sink almost to a whisper, quietly ominous.',
 'tape_2': 'Proud and loving at first, telling a secret; then suddenly cautious, lowering her voice, almost whispering the warning at the end. Slow.',
 'tape_3': 'Puzzled, trying to sound calm; the wonder slowly turns into fear; the last sentence is slow, hushed and chilling.',
 'tape_4': 'Tired, guilty, voice slightly trembling, confessing something frightening; long silences; the final question is intimate and dreadful, almost a whisper.',
 'tape_5': 'A farewell. Exhausted, very quiet, holding back tears, resigned and tender; every phrase separated by a heavy pause; the last sentence is a gentle promise.',
 'read_1': 'Hypnotic planetarium lecture, warm, dreamy and slow, full of wonder, as if speaking under the stars; long pauses.',
 'read_2': 'Hypnotic planetarium lecture, tender and sad, slow, deep emotion under a calm voice; long pauses.',
 'read_3': 'Hypnotic planetarium lecture, soothing, very soft, comforting someone afraid of the dark; the last sentence is slow and strange.',
 'final': 'Barely above a whisper, infinitely tender, consoling, with a warm smile through tears. Very slow.',
 'follow': 'Bright polite tour guide, sing-song and sweet, but slightly too slow and empty, unnerving.', 'here_please': 'Sweet polite tour guide inviting a visitor, sing-song, warm, slightly echoing.',
 'move_over': 'An intimate cold whisper right into the ear, breathy, slow, no voice, only whisper. Terrifying and gentle.', 'morning': 'Soft, warm, very close, just woken up, gentle half-whisper with a smile.',
 'echo_1': 'Flat, lifeless, repeating overheard words without understanding them, wrong intonation.', 'echo_2': 'Flat whispering voice, repeating overheard words with a wrong rising intonation.', 'echo_3': 'Childlike, curious, wrong intonation, like a parrot repeating overheard words.',
 'count': 'Counting slowly in the dark like a hide-and-seek game, soft, playful and menacing, half-whisper, long pause after each number.',
}
T = json.load(open('text.json')); want = sys.argv[1].split(','); tries = int(sys.argv[2]); m = load_model(VD); best = json.load(open('best.json')) if os.path.exists('best.json') else {}
for n in want:
    k = 'count' if n.startswith('count') else n; t = T[n]; C = []
    for i in range(tries):
        mx.random.seed(100 + i * 17 + sum(map(ord, n))); r = list(m.generate_voice_design(text=t, instruct=BASE + MOOD[k], language='russian', temperature=.85)); a = np.concatenate([np.array(x.audio) for x in r]); p = f'raw/{n}_{i}.wav'; sf.write(p, a, r[0].sample_rate); mx.clear_cache()
        q, h = ear.score(p, t); f, live, pz, fl = ear.pitch(ear.load(p)); C.append((round(q, 3), round(float(live), 1), round(float(f)), round(len(a) / r[0].sample_rate, 1), p, h))
    print(n, *C, sep='\n   ', flush=True); C.sort(key=lambda c: (-(c[0] >= .97), -c[0] if c[0] < .97 else 0, abs(c[2] - 195) / 25 - c[1] * .5)); best[n] = C[0][4]; json.dump(best, open('best.json', 'w'), ensure_ascii=False, indent=1)
print('ГОТОВО')
