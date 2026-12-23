"""⏳ Что было раньше: два исторических события, выбрать более раннее."""
import random

from .base import ROUND, Game, Question, load_json

EVENTS = sorted(load_json("events.json"), key=lambda e: e["y"])
MIN_GAP = 5    # события ближе 5 лет друг к другу в пару не ставим
NEIGHBORS = 6  # пары берём из соседних по времени событий, чтобы было не слишком очевидно
LABELS = ("1️⃣", "2️⃣")


def fmt_year(event: dict) -> str:
    y = event["y"]
    text = f"mil. avv. {-y}-yil" if y < 0 else f"{y}-yil"
    return f"taxminan {text}" if event.get("approx") else text


def make(user_id: int, mode: str | None):
    questions: list[Question] = []
    used: set[int] = set()
    for _ in range(1000):
        if len(questions) == ROUND:
            break
        i = random.randrange(len(EVENTS))
        j = i + random.choice((-1, 1)) * random.randint(1, NEIGHBORS)
        if not 0 <= j < len(EVENTS) or i in used or j in used:
            continue
        a, b = EVENTS[i], EVENTS[j]
        if abs(a["y"] - b["y"]) < MIN_GAP:
            continue
        used |= {i, j}
        pair = [a, b]
        random.shuffle(pair)
        earlier = min(pair, key=lambda e: e["y"])
        by_time = sorted(pair, key=lambda e: e["y"])
        # названия длинные и на кнопке могут обрезаться, поэтому полностью дублируем их в тексте
        options = [f"{label} {e['e']}" for label, e in zip(LABELS, pair)]
        questions.append(Question(
            text="Qaysi voqea oldinroq sodir bo'lgan?\n\n" + "\n".join(options),
            options=options,
            correct=pair.index(earlier),
            fact="\n".join(f"📅 {e['e']} — {fmt_year(e)}" for e in by_time),
            review=" → ".join(f"{e['e']} ({fmt_year(e)})" for e in by_time),
        ))
    return questions


GAME = Game(
    key="timeline",
    title="⏳ Qaysi oldin?",
    about=(
        f"{len(EVENTS)} ta tarixiy voqea: qadimgi Misrdan Telegramgacha. Ikki voqeadan qaysi biri "
        "oldinroq bo'lganini toping. Javobdan keyin aniq yillarni ko'rasiz: tarix xronologiyasini o'rganishning eng qiziq usuli."
    ),
    make=make,
)
