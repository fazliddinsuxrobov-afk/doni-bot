"""Общие типы и помощники для всех игр."""
import json
import random
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
ROUND = 10  # вопросов в одной игре


def load_json(name: str):
    with open(DATA_DIR / name, encoding="utf-8") as f:
        return json.load(f)


@dataclass
class Question:
    text: str           # текст вопроса (обычный текст, HTML экранируется в движке)
    options: list[str]  # варианты ответа
    correct: int        # индекс правильного варианта
    fact: str = ""      # пояснение после ответа; если пусто, сразу следующий вопрос
    review: str = ""    # короткая строка для разбора ошибок в конце игры


@dataclass
class Game:
    key: str
    title: str
    about: str
    make: Callable[[int, str | None], list[Question]]  # (user_id, режим) -> вопросы
    modes: dict[str, str] = field(default_factory=dict)  # ключ режима -> название кнопки
    timed: bool = False  # показывать затраченное время


def make_question(text: str, right: str, wrong: list[str], **kwargs) -> Question:
    """Собирает вопрос и перемешивает варианты."""
    options = [right, *wrong]
    random.shuffle(options)
    return Question(text, options, options.index(right), **kwargs)


_seen: dict[tuple[int, str], set[int]] = {}


def pick_fresh(user_id: int, key: str, size: int, n: int = ROUND) -> list[int]:
    """Выбирает n индексов из range(size), не повторяя то, что игрок уже видел.

    Когда новые вопросы кончаются, круг начинается заново.
    """
    seen = _seen.setdefault((user_id, key), set())
    fresh = [i for i in range(size) if i not in seen]
    if len(fresh) < n:
        seen.clear()
        fresh = list(range(size))
    picked = random.sample(fresh, min(n, len(fresh)))
    seen.update(picked)
    return picked
