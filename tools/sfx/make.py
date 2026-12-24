"""Звуки Игротеки: всё синтезируется здесь, чужих записей нет.

Запуск: python3 tools/sfx/make.py [папка] (по умолчанию webapp/sfx, нужен macOS afconvert).
Характер: мягкое дерево и калимба, плавная атака, верх срезан, чтобы звук не щёлкал в ухо.
Ниже 300 Гц динамик телефона почти не играет, поэтому у стуков и взрывов есть середина.
После замены поднять версию SFX_V в webapp/core/audio.js и webapp/games/battleship/js/audio.js.
"""
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

SR = 44100
rng = np.random.default_rng(7)
NOTE = {"G3": 196.0, "A3": 220.0, "C4": 261.6, "D4": 293.7, "E4": 329.6, "G4": 392.0, "A4": 440.0,
        "C5": 523.3, "D5": 587.3, "E5": 659.3, "G5": 784.0, "A5": 880.0, "C6": 1046.5}


def t(sec):
    return np.arange(int(SR * sec)) / SR


def soft(x, attack=0.006, release=0.03):
    """Плавные края: без них любой короткий звук щёлкает."""
    a, r = int(SR * attack), int(SR * release)
    x = x.copy()
    x[:a] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, a))
    x[-r:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, r))
    return x


def low(x, hz, order=2):
    """Срез верхних частот через спектр; hz — где громкость падает вдвое."""
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) / (1 + (f / hz) ** (2 * order)), len(x))


def high(x, hz):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) * (f ** 2 / (f ** 2 + hz ** 2)), len(x))


def glide(f0, f1, sec, decay, curve=3.0):
    """Тон, который чуть сползает по высоте и быстро затухает: мягкий стук."""
    x = t(sec)
    f = f1 + (f0 - f1) * np.exp(-x * curve / sec)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / decay)


def kalimba(f, sec=0.9, decay=0.28):
    x = t(sec)
    y = np.sin(2 * np.pi * f * x) * np.exp(-x / decay)
    y += 0.22 * np.sin(2 * np.pi * f * 2.0 * x) * np.exp(-x / (decay * 0.45))
    y += 0.07 * np.sin(2 * np.pi * f * 5.4 * x) * np.exp(-x / 0.025)  # касание язычка
    return y


def noise(sec, decay, hz):
    return low(rng.standard_normal(int(SR * sec)), hz) * np.exp(-t(sec) / decay)


def mix(sec, *parts):
    """parts: (когда, громкость, звук)"""
    out = np.zeros(int(SR * sec))
    for at, vol, y in parts:
        i = int(SR * at)
        y = y[: len(out) - i]
        out[i:i + len(y)] += vol * y
    return out


def room(x, wet=0.16, size=0.09):
    """Чуть-чуть комнаты, чтобы звук не был сухим."""
    out = x.copy()
    for k, d in enumerate((0.31, 0.53, 0.79, 1.0)):
        i = int(SR * size * d)
        out[i:] += wet * 0.7 ** k * low(x, 1800)[:-i]
    return out


def bubbles(sec, n, f0, f1, start=0.0):
    out = np.zeros(int(SR * sec))
    for _ in range(n):
        at = rng.uniform(start, sec - 0.12)
        f = rng.uniform(f0, f1)
        y = soft(glide(f, f * 1.5, 0.07, 0.022), 0.006, 0.02)
        i = int(SR * at)
        out[i:i + len(y)] += rng.uniform(0.3, 1.0) * y
    return out


def boom(sec, f0, f1, decay, air, air_decay):
    return mix(sec, (0, 1.0, soft(glide(f0, f1, sec, decay, 9), 0.008)), (0, 1.0, soft(noise(sec, air_decay, air), 0.01)), (0, 1.3, high(soft(noise(sec, air_decay * 0.6, air * 1.6), 0.008), 380)), (0, 0.45, soft(glide(f0 * 3.2, f0 * 1.9, 0.4, 0.07), 0.006)))


def firework(sec, f0, hz):
    pops = np.zeros(int(SR * sec))
    for _ in range(26):
        i = int(SR * rng.uniform(0.12, sec - 0.15))
        y = soft(noise(0.03, 0.007, 3000), 0.002, 0.01)
        pops[i:i + len(y)] += rng.uniform(0.2, 0.9) * (1 - i / len(pops)) * y
    return mix(sec, (0, 1.0, soft(glide(f0 * 1.9, f0, 0.5, 0.08), 0.006)), (0, 1.3, soft(noise(0.6, 0.12, hz), 0.006)), (0, 1.3, pops))


K = lambda name, *a: kalimba(NOTE[name], *a)
# имя → (пиковая громкость, срез верха в Гц, звук)
SOUNDS = {
    "click": (0.17, 1500, lambda: mix(0.09, (0, 1.0, soft(glide(560, 430, 0.09, 0.018))), (0, 0.25, soft(noise(0.03, 0.006, 900), 0.003, 0.01)))),
    "back": (0.17, 1400, lambda: mix(0.16, (0, 0.8, soft(glide(540, 470, 0.09, 0.02))), (0.055, 1.0, soft(glide(430, 350, 0.10, 0.024))))),
    "toggle": (0.17, 1600, lambda: mix(0.16, (0, 0.8, soft(glide(430, 390, 0.09, 0.02))), (0.055, 1.0, soft(glide(590, 520, 0.10, 0.024))))),
    "open": (0.24, 2200, lambda: room(mix(0.6, (0, 0.7, K("C5", 0.5, 0.14)), (0.07, 0.8, K("G5", 0.5, 0.15))))),
    "confirm": (0.22, 2200, lambda: room(mix(0.75, (0, 0.8, K("G4", 0.6, 0.16)), (0.09, 1.0, K("C5", 0.6, 0.2))))),
    "select": (0.26, 2600, lambda: room(mix(0.5, (0, 1.0, K("E5", 0.45, 0.13))))),
    "error": (0.24, 900, lambda: mix(0.34, (0, 0.9, soft(glide(370, 349, 0.16, 0.05), 0.01)), (0.12, 1.0, soft(glide(311, 285, 0.2, 0.06), 0.01)))),
    "drop": (0.34, 1200, lambda: mix(0.22, (0, 1.0, soft(glide(390, 250, 0.22, 0.034), 0.004)), (0, 0.8, soft(noise(0.08, 0.014, 900), 0.003, 0.02)))),
    "rotate": (0.20, 2400, lambda: mix(0.45, (0, 1.0, high(noise(0.45, 0.4, 1500), 500) * np.sin(np.linspace(0, np.pi, int(SR * 0.45))) ** 2), (0.14, 0.45, K("A5", 0.3, 0.07)))),
    "notify": (0.30, 2600, lambda: room(mix(1.1, (0, 0.8, K("E5", 0.9, 0.24)), (0.15, 1.0, K("A5", 0.9, 0.28))), 0.2)),
    "win": (0.42, 2800, lambda: room(mix(2.2, *[(i * 0.115, 0.75, K(n, 1.1, 0.32)) for i, n in enumerate(("C5", "E5", "G5", "A5", "G5"))], (0.62, 0.9, K("C6", 1.5, 0.45)), (0.62, 0.6, K("E5", 1.5, 0.5)), (0.62, 0.7, K("C4", 1.5, 0.55))), 0.22, 0.12)),
    "lose": (0.34, 1600, lambda: room(mix(1.9, (0, 0.9, K("C5", 1.0, 0.3)), (0.22, 0.9, K("A4", 1.0, 0.3)), (0.46, 1.0, K("E4", 1.4, 0.42)), (0.46, 0.4, K("A3", 1.4, 0.45))), 0.2, 0.12)),
    "fire": (0.62, 1300, lambda: boom(1.1, 120, 46, 0.2, 420, 0.18)),
    "hit": (0.62, 1600, lambda: mix(1.2, (0, 1.0, boom(1.2, 105, 40, 0.24, 600, 0.22)), (0.05, 0.5, soft(noise(0.7, 0.16, 1300), 0.02)))),
    "splash": (0.44, 1900, lambda: mix(1.1, (0, 1.0, high(soft(noise(1.1, 0.2, 1500), 0.03), 250)), (0, 0.5, soft(glide(170, 90, 0.3, 0.07))), (0.15, 0.35, bubbles(0.9, 16, 300, 800)))),
    "sunk": (0.62, 1500, lambda: mix(2.6, (0, 1.0, boom(1.6, 110, 36, 0.34, 520, 0.36)), (0.25, 0.7, boom(1.2, 80, 34, 0.3, 420, 0.3)), (0.7, 0.4, bubbles(1.8, 30, 190, 520)))),
    "fw1": (0.46, 2200, lambda: firework(1.0, 190, 900)),
    "fw2": (0.46, 2200, lambda: firework(1.1, 160, 800)),
    "fw3": (0.46, 2200, lambda: firework(1.0, 220, 1000)),
}


def save(name, out):
    peak, cut, make = SOUNDS[name]
    x = low(make(), cut)
    x = soft(np.concatenate([x, np.zeros(int(SR * 0.02))]), 0.002, 0.03)
    x *= peak / np.abs(x).max()
    with tempfile.TemporaryDirectory() as d:
        wav = Path(d) / "x.wav"
        with wave.open(str(wav), "wb") as w:
            w.setnchannels(1), w.setsampwidth(2), w.setframerate(SR)
            w.writeframes((x * 32767).astype("<i2").tobytes())
        subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "80000", str(wav), str(out / f"{name}.m4a")], check=True)


if __name__ == "__main__":
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[2] / "webapp" / "sfx"
    folder.mkdir(parents=True, exist_ok=True)
    for key in SOUNDS:
        save(key, folder)
    print(len(SOUNDS), "звуков →", folder)
