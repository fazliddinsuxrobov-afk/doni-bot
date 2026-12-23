"""🤔 Правда или миф: утверждение, два ответа, объяснение."""
from .base import Game, Question, load_json, pick_fresh

FACTS = load_json("truefalse.json")
OPTIONS = ["✅ Haqiqat", "❌ Afsona"]


def make(user_id: int, mode: str | None):
    questions = []
    for i in pick_fresh(user_id, "truefalse", len(FACTS)):
        item = FACTS[i]
        questions.append(Question(
            text=item["s"],
            options=OPTIONS,
            correct=0 if item["t"] else 1,
            fact=f"💡 {item['f']}",
            review=f"{item['s']} — {'haqiqat' if item['t'] else 'afsona'}",
        ))
    return questions


GAME = Game(
    key="truefalse",
    title="🤔 Haqiqatmi?",
    about=(
        f"{len(FACTS)} ta mashhur gap va qiziq fakt. Qaysi biri haqiqat, qaysi biri afsona? "
        "Ko'pchilik ishonadigan gaplarning ba'zilari yolg'on bo'lib chiqadi. Har javobdan keyin izoh beriladi."
    ),
    make=make,
)
