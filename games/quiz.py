"""🧠 Викторина: вопросы по категориям с интересным фактом после ответа."""
from .base import Game, load_json, make_question, pick_fresh

DATA = load_json("quiz.json")
ALL = [q for cat in DATA.values() for q in cat["questions"]]


def make(user_id: int, mode: str | None):
    pool = DATA[mode]["questions"] if mode in DATA else ALL
    return [
        make_question(
            q["q"], q["a"], q["w"],
            fact=f"💡 {q['f']}",
            review=f"{q['q']} — {q['a']}",
        )
        for q in (pool[i] for i in pick_fresh(user_id, f"quiz:{mode}", len(pool)))
    ]


GAME = Game(
    key="quiz",
    title="🧠 Viktorina",
    about=(
        f"Tarix, geografiya, O'zbekiston, san'at, sport, tabiat va ixtirolar bo'yicha "
        f"{len(ALL)} ta qiziqarli savol. Har bir javobdan keyin — qisqa qiziq fakt."
    ),
    make=make,
    modes={"mix": "🎲 Aralash", **{key: cat["title"] for key, cat in DATA.items()}},
)
