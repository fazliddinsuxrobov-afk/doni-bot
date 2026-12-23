"""🌍 Столицы и 🚩 флаги: общая база стран."""
import random

from .base import Game, load_json, make_question, pick_fresh

COUNTRIES = load_json("countries.json")
# Страны, где столица называется так же, как страна (Сингапур, Кувейт...): для игры в столицы слишком просто
WITH_CAPITAL = [c for c in COUNTRIES if c.get("capital") and c["capital"] != c["name"]]
# Флаги, которые в emoji почти не отличить: не ставим их вариантами друг к другу
CONFUSABLE = {frozenset({"ID", "MC"})}


def flag(code: str) -> str:
    """Код страны (FR) -> emoji флага (🇫🇷)."""
    return "".join(chr(0x1F1E6 + ord(ch) - ord("A")) for ch in code.upper())


def _wrong(item: dict, pool: list[dict], field: str, k: int = 3) -> list[str]:
    """Неправильные варианты, по возможности из того же региона, так сложнее."""
    def ok(c: dict) -> bool:
        return (
            c is not item
            and c[field] != item[field]
            and frozenset({c["code"], item["code"]}) not in CONFUSABLE
        )
    same = [c for c in pool if ok(c) and c["region"] == item["region"]]
    if len(same) < k:
        same = [c for c in pool if ok(c)]
    return [c[field] for c in random.sample(same, k)]


def make_capitals(user_id: int, mode: str | None):
    questions = []
    for i in pick_fresh(user_id, "capitals", len(WITH_CAPITAL)):
        c = WITH_CAPITAL[i]
        review = f"{c['name']} — {c['capital']}"
        if random.random() < 0.6:
            q = make_question(
                f"{flag(c['code'])} {c['name']} poytaxti qaysi shahar?",
                c["capital"], _wrong(c, WITH_CAPITAL, "capital"), review=review,
            )
        else:
            q = make_question(
                f"{c['capital']} — qaysi davlatning poytaxti?",
                c["name"], _wrong(c, WITH_CAPITAL, "name"), review=review,
            )
        questions.append(q)
    return questions


def make_flags(user_id: int, mode: str | None):
    questions = []
    for i in pick_fresh(user_id, "flags", len(COUNTRIES)):
        c = COUNTRIES[i]
        questions.append(make_question(
            f"Bu qaysi davlatning bayrog'i?\n\n{flag(c['code'])}",
            c["name"], _wrong(c, COUNTRIES, "name"),
            review=f"{flag(c['code'])} — {c['name']}",
        ))
    return questions


CAPITALS = Game(
    key="capitals",
    title="🌍 Poytaxtlar",
    about=(
        f"{len(WITH_CAPITAL)} ta davlat va ularning poytaxtlari. Goh davlatga qarab poytaxtni, "
        "goh poytaxtga qarab davlatni topasiz. Variantlar bir qit'adan, shuning uchun oson emas!"
    ),
    make=make_capitals,
)

FLAGS = Game(
    key="flags",
    title="🚩 Bayroqlar",
    about=(
        f"{len(COUNTRIES)} ta davlat bayrog'i. Bayroqqa qarab davlatni toping. "
        "Variantlar bir qit'adan tanlanadi: o'xshash bayroqlardan adashmang!"
    ),
    make=make_flags,
)
