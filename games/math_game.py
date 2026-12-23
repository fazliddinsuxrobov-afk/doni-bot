"""🔢 Быстрый счёт в уме: три уровня, засекается время."""
import random
from math import gcd

from .base import ROUND, Game, Question

LEVELS = {"easy": "🟢 Oson", "mid": "🟡 O'rta", "hard": "🔴 Qiyin"}
R = random.randint


def _easy() -> tuple[str, int]:
    kind = random.choice("+-*")
    if kind == "+":
        a, b = R(10, 60), R(10, 40)
        return f"{a} + {b}", a + b
    if kind == "-":
        a = R(20, 90)
        b = R(5, a - 5)
        return f"{a} − {b}", a - b
    a, b = R(2, 9), R(2, 9)
    return f"{a} × {b}", a * b


def _mid() -> tuple[str, int]:
    kind = random.choice("+-*/")
    if kind == "+":
        a, b = R(25, 99), R(25, 99)
        return f"{a} + {b}", a + b
    if kind == "-":
        a = R(60, 150)
        b = R(15, a - 10)
        return f"{a} − {b}", a - b
    if kind == "*":
        a, b = R(3, 12), R(6, 12)
        return f"{a} × {b}", a * b
    b, q = R(3, 12), R(3, 12)
    return f"{b * q} ÷ {b}", q


def _hard() -> tuple[str, int]:
    kind = random.choice(["mul", "mul2", "sq", "pct", "eq"])
    if kind == "mul":
        a, b = R(12, 39), R(3, 9)
        return f"{a} × {b}", a * b
    if kind == "mul2":
        a, b = R(11, 19), R(11, 19)
        return f"{a} × {b}", a * b
    if kind == "sq":
        n = R(11, 25)
        return f"{n}²", n * n
    if kind == "pct":
        p = random.choice([5, 10, 15, 20, 25, 30, 40, 50, 75])
        step = 100 // gcd(p, 100)  # чтобы ответ получился целым
        n = step * R(max(1, 20 // step), 400 // step)
        return f"{n} ning {p} foizi", n * p // 100
    a, x, b = R(2, 9), R(2, 15), R(1, 40)
    return f"{a}x + {b} = {a * x + b}\nx", x


def _wrong(ans: int) -> set[int]:
    """Правдоподобные неправильные ответы: рядом с правильным."""
    deltas = [1, 2, 3, 4, 5] if ans < 20 else [1, 2, 5, 9, 10, 11, 20]
    out: set[int] = set()
    while len(out) < 3:
        v = ans + random.choice(deltas) * random.choice((-1, 1))
        if v > 0 and v != ans:
            out.add(v)
    return out


def make(user_id: int, mode: str | None):
    gen = {"easy": _easy, "mid": _mid, "hard": _hard}.get(mode or "", _mid)
    questions: list[Question] = []
    seen: set[str] = set()
    while len(questions) < ROUND:
        expr, ans = gen()
        if expr in seen:
            continue
        seen.add(expr)
        options = sorted({ans, *_wrong(ans)})
        questions.append(Question(
            text=f"{expr} = ?",
            options=[str(o) for o in options],
            correct=options.index(ans),
            review=f"{expr.replace(chr(10), ', ')} = {ans}",
        ))
    return questions


GAME = Game(
    key="math",
    title="🔢 Tez hisob",
    about=(
        "Og'zaki hisob: 10 ta misol, vaqt hisoblanadi. Qiyin darajada: ikki xonali sonlarni "
        "ko'paytirish, kvadratlar, foizlar va tenglamalar. Miya uchun eng yaxshi mashq!"
    ),
    make=make,
    modes=LEVELS,
    timed=True,
)
