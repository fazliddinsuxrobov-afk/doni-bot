# Второй голос: инженер по рации (записки-подсказки, журнал, бумаги), диктор (газета), Вера (письмо).
import sys, glob, json, re, os, numpy as np, soundfile as sf, mlx.core as mx
sys.path.insert(0, '.'); import ear
from mlx_audio.tts.utils import load_model
VD = glob.glob('hf/hub/models--mlx-community--Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit/snapshots/*')[0]
MAN = 'Russian man, 58, low gravelly tired voice, heavy smoker, old Soviet engineer speaking quietly into a radio handset at night, close microphone. '; VERA = 'Mature Russian woman, 45, velvety deep alto, close microphone, natural soft breathing, 1980s Soviet planetarium lecturer. '
H = dict(re.findall(r"^  (\w+): '(.*)',$", re.search(r'HINTS = \{(.*?)\n\};', open(os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/story.js').read(), re.S)[1], re.M))
MOOD = {'look': 'Calm, warm, helpful.', 'watch': 'Warning a friend, hushed.', 'heels': 'Urgent whisper, tense, afraid for the listener.', 'blink': 'Low, confident, a sad half-smile.', 'energy': 'Matter of fact, tired.', 'doc': 'Curious, lowering his voice.', 'routes': 'Serious warning, slow.', 'comet': 'Hushed, tense, careful.', 'wait': 'Whispering very quietly, holding breath, soothing.', 'jam': 'Annoyed at the old equipment, quick.', 'lock': 'Dark, meaningful pause between the two sentences.', 'shade': 'Frightened, slow, barely audible, almost superstitious.', 'how': 'Calm, friendly, explaining the desk to a newcomer.'}
L = {f'hint_{k}': (t, MAN + MOOD[k], 112) for k, t in H.items()}
L['hint_how'] = ('Кнопки дверей на стене. Камеры на экране перед тобой. Лампа гаснет от касания.', MAN + MOOD['how'], 112)
L['doc_1'] = ('Четырнадцатое ноября тысяча девятьсот восемьдесят третьего года. Принять ночным дежурным... Срок: до окончания сеанса.', MAN + 'Reading an official order aloud, dry, puzzled by the missing name, long pause after the word дежурным.', 112)
L['doc_2'] = ('Запуск номер двести двенадцать. Опять спросил, который час. Тень с ним не воюет, она ищет своё место. Впустил бы. Глеб Сомов.', MAN + 'Reading his own diary, exhausted, guilty, with long pauses.', 112)
L['doc_3'] = ('Автолектор, одна штука. Голос: Вера Лугова. Питание автономное, хватает примерно до шести утра.', MAN + 'Reading a delivery note aloud, dry, slowing down and growing uneasy at the end.', 112)
L['doc_4'] = ('Январь тысяча девятьсот восемьдесят четвёртого. Планетарий «Горизонт» закрыт и обесточен. Жители жалуются: ночью в окне под куполом горит свет.', 'Soviet radio news announcer, man, 40, formal clear baritone, 1984 broadcast, slightly ominous. ', 125)
L['doc_5'] = ('Тысяча девятьсот девяносто шестой. Глеб, мне снова снилось, что он дежурит. Ты ведь выключил его?', VERA + 'Older now, reading her own letter, anxious, tender, the last question trembling.', 190)
json.dump({k: v[0] for k, v in L.items()}, open('text2.json', 'w'), ensure_ascii=False, indent=1)
want = [n for n in (sys.argv[1].split(',') if len(sys.argv) > 1 and sys.argv[1] != 'all' else L)]; tries = int(sys.argv[2]) if len(sys.argv) > 2 else 3; m = load_model(VD); best = json.load(open('best2.json')) if os.path.exists('best2.json') else {}
for n in want:
    t, ins, hz = L[n]; C = []
    for i in range(tries):
        mx.random.seed(300 + i * 13 + sum(map(ord, n))); r = list(m.generate_voice_design(text=t, instruct=ins, language='russian', temperature=.8)); a = np.concatenate([np.array(x.audio) for x in r]); p = f'raw/{n}_{i}.wav'; sf.write(p, a, r[0].sample_rate); q, h = ear.score(p, t); f, live, pz, fl = ear.pitch(ear.load(p)); C.append((round(q, 3), round(float(live), 1), round(float(f)), round(len(a) / r[0].sample_rate, 1), p, h))
        if q >= .97 and abs(f - hz) < 16 and i >= 1: break
    C.sort(key=lambda c: (-(c[0] >= .95), -c[0] if c[0] < .95 else 0, abs(c[2] - hz) / 12 - c[1] * .5)); best[n] = C[0][4]; json.dump(best, open('best2.json', 'w'), ensure_ascii=False, indent=1); print(n, C[0], flush=True)
print('ВТОРОЙ_ГОЛОС_ГОТОВ')
