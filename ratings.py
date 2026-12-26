"""Рейтинги: лучшие результаты по играм и общий зачёт.

Рекорды одиночных игр присылает телефон игрока (подпись Telegram проверена, но сам результат посчитан у него),
поэтому сервер отсекает только невозможные числа. Победы онлайн сервер считает сам.
"""
import sqlite3
import time
from dataclasses import dataclass

SCHEMA = """
CREATE TABLE IF NOT EXISTS scores (
    board TEXT NOT NULL,        -- таблица: merge, sudoku:h, on:chess …
    uid   INTEGER NOT NULL,
    value INTEGER NOT NULL,
    at    INTEGER NOT NULL,     -- когда поставлен; при равенстве выше тот, кто раньше
    PRIMARY KEY (board, uid)
) WITHOUT ROWID;
"""
POINTS = (25, 18, 15, 12, 10, 8, 6, 4, 2, 1)  # общий зачёт: очки за места в каждой игре
LIMIT = 50  # строк в одной таблице


@dataclass(frozen=True)
class Board:
    game: str
    lo: int = 1  # возможные значения
    hi: int = 100_000
    low: bool = False  # меньше — лучше (время, ходы)
    online: bool = False


BOARDS = {
    "on:battleship": Board("battleship", online=True),
    "on:soccer": Board("soccer", online=True),
    "on:drawduel": Board("drawduel", online=True),
    "on:chess": Board("chess", online=True),
    "on:rps": Board("rps", online=True),
    "rps": Board("rps", hi=300),  # серия побед против Деда Мороза
    "memory:e": Board("memory", 6, 500, low=True),
    "memory:m": Board("memory", 8, 500, low=True),
    "memory:h": Board("memory", 10, 500, low=True),
    "merge": Board("merge", 4, 3_900_000),
    "flyer": Board("flyer", hi=5_000),
    "sudoku:e": Board("sudoku", 40, 86_400, low=True),
    "sudoku:m": Board("sudoku", 40, 86_400, low=True),
    "sudoku:h": Board("sudoku", 40, 86_400, low=True),
    "bubbles": Board("bubbles", hi=500),
    "rope": Board("rope", hi=1_500),
    "jigsaw": Board("jigsaw", hi=150),
    "defense": Board("defense", hi=20),
    "shop": Board("shop", 61, 5_000_000),  # начинают с 60 монет
    "life": Board("life", hi=2_000),
    "words": Board("words", hi=2_000),
}
GAMES: dict[str, list[str]] = {}
for _key, _b in BOARDS.items():
    GAMES.setdefault(_b.game, []).append(_key)

Row = tuple[int, int]  # (игрок, результат)


class Ratings:
    def __init__(self, c: sqlite3.Connection):
        self.c = c
        c.executescript(SCHEMA)
        # победы в «Морском бое» считались и раньше
        c.execute("INSERT OR IGNORE INTO scores SELECT 'on:battleship', id, wins, seen FROM users WHERE wins > 0")
        c.commit()
        self.cache: dict[str, list[Row]] = {}

    def table(self, key: str) -> list[Row]:
        if key not in self.cache:
            order = "ASC" if BOARDS[key].low else "DESC"
            rows = self.c.execute(f"SELECT uid, value FROM scores WHERE board = ? ORDER BY value {order}, at, uid", (key,))
            self.cache[key] = [(r[0], r[1]) for r in rows]
        return self.cache[key]

    def place(self, key: str, uid: int) -> int | None:
        return next((i for i, r in enumerate(self.table(key), 1) if r[0] == uid), None)

    def submit(self, uid: int, bests: dict) -> dict[str, dict]:
        """Рекорды с телефона. Возвращает только улучшенные: место стало и было."""
        better = {}
        for key, v in bests.items():
            b = BOARDS.get(key)
            if not b or b.online or type(v) is not int or not b.lo <= v <= b.hi:
                continue
            old = next((r[1] for r in self.table(key) if r[0] == uid), None)
            if old is not None and (v >= old if b.low else v <= old):
                continue
            was = self.place(key, uid)
            self.c.execute("INSERT OR REPLACE INTO scores VALUES (?, ?, ?, ?)", (key, uid, v, int(time.time())))
            self.cache.pop(key, None)
            better[key] = {"rank": self.place(key, uid), "was": was}
        if better:
            self.c.commit()
        return better

    def win(self, game: str, uid: int) -> None:
        """Победа онлайн."""
        key = f"on:{game}"
        if key not in BOARDS:
            return
        self.c.execute(
            "INSERT INTO scores VALUES (?, ?, 1, ?) ON CONFLICT(board, uid) DO UPDATE SET value = value + 1, at = excluded.at",
            (key, uid, int(time.time())),
        )
        self.c.commit()
        self.cache.pop(key, None)

    def rows(self, key: str, circle: set[int] | None = None) -> list[Row]:
        """circle — только эти игроки (друзья и я)."""
        t = self.table(key)
        return t if circle is None else [r for r in t if r[0] in circle]

    def overall(self, circle: set[int] | None = None) -> list[Row]:
        """Общий зачёт. Если в игре несколько таблиц (уровни), берём лучшее место."""
        total: dict[int, int] = {}
        firsts: dict[int, int] = {}
        for keys in GAMES.values():
            game: dict[int, int] = {}
            for key in keys:
                for (uid, _), pts in zip(self.rows(key, circle), POINTS):
                    game[uid] = max(game.get(uid, 0), pts)
            for uid, pts in game.items():
                total[uid] = total.get(uid, 0) + pts
                firsts[uid] = firsts.get(uid, 0) + (pts == POINTS[0])
        return sorted(total.items(), key=lambda r: (-r[1], -firsts[r[0]], r[0]))
