"""🇬🇧 Английские слова: перевод в обе стороны."""
import random

from .base import Game, load_json, make_question, pick_fresh

WORDS: dict[str, list[list[str]]] = load_json("words.json")  # часть речи -> [[en, uz], ...]
FLAT = [(pos, en, uz) for pos, items in WORDS.items() for en, uz in items]


def make(user_id: int, mode: str | None):
    questions = []
    for i in pick_fresh(user_id, "english", len(FLAT)):
        pos, en, uz = FLAT[i]
        # неправильные варианты — та же часть речи, иначе угадывается по форме слова
        wrong = random.sample([w for w in WORDS[pos] if w[0] != en], 3)
        review = f"{en} — {uz}"
        if random.random() < 0.65:
            q = make_question(f"«{en}» — tarjimasi qaysi?", uz, [w[1] for w in wrong], review=review)
        else:
            q = make_question(f"«{uz}» — inglizcha qanday bo'ladi?", en, [w[0] for w in wrong], review=review)
        questions.append(q)
    return questions


GAME = Game(
    key="english",
    title="🇬🇧 Inglizcha",
    about=(
        f"{len(FLAT)} ta foydali inglizcha so'z (o'rta daraja): fe'llar, otlar, sifatlar. "
        "Goh tarjimani, goh inglizcha so'zni topasiz. O'yin oxirida xato qilgan so'zlaringiz ro'yxati chiqadi."
    ),
    make=make,
)
