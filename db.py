"""Очки и рекорды игроков в SQLite (файл bot.db рядом с ботом).

sqlite3 — синхронный, поэтому каждый запрос уходит в отдельный поток
через asyncio.to_thread, чтобы не тормозить бота.
"""
import asyncio
import sqlite3
from contextlib import closing
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "bot.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY,
    name    TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stats (
    user_id  INTEGER NOT NULL,
    game     TEXT    NOT NULL,
    played   INTEGER NOT NULL DEFAULT 0,  -- сколько раз сыграл
    correct  INTEGER NOT NULL DEFAULT 0,  -- всего правильных ответов
    answered INTEGER NOT NULL DEFAULT 0,  -- всего отвеченных вопросов
    best     INTEGER NOT NULL DEFAULT 0,  -- рекорд за одну игру
    PRIMARY KEY (user_id, game)
);
"""


def _connect() -> sqlite3.Connection:
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con


def init() -> None:
    with closing(_connect()) as con:
        con.executescript(SCHEMA)


def _save_result(user_id: int, name: str, game: str, correct: int, answered: int) -> int:
    with closing(_connect()) as con, con:
        con.execute(
            "INSERT INTO users (user_id, name) VALUES (?, ?) "
            "ON CONFLICT(user_id) DO UPDATE SET name = excluded.name",
            (user_id, name),
        )
        row = con.execute(
            "SELECT best FROM stats WHERE user_id = ? AND game = ?", (user_id, game)
        ).fetchone()
        best_before = row["best"] if row else 0
        con.execute(
            "INSERT INTO stats (user_id, game, played, correct, answered, best) "
            "VALUES (?, ?, 1, ?, ?, ?) "
            "ON CONFLICT(user_id, game) DO UPDATE SET "
            "played = played + 1, correct = correct + excluded.correct, "
            "answered = answered + excluded.answered, best = MAX(best, excluded.best)",
            (user_id, game, correct, answered, correct),
        )
    return best_before


def _top(limit: int) -> list[tuple[int, str, int]]:
    with closing(_connect()) as con:
        rows = con.execute(
            "SELECT s.user_id, u.name, SUM(s.correct) AS points "
            "FROM stats s JOIN users u ON u.user_id = s.user_id "
            "GROUP BY s.user_id ORDER BY points DESC, s.user_id LIMIT ?",
            (limit,),
        ).fetchall()
    return [(r["user_id"], r["name"], r["points"]) for r in rows]


def _rank(user_id: int) -> tuple[int | None, int]:
    with closing(_connect()) as con:
        points = con.execute(
            "SELECT SUM(correct) FROM stats WHERE user_id = ?", (user_id,)
        ).fetchone()[0]
        if points is None:
            return None, 0
        higher = con.execute(
            "SELECT COUNT(*) FROM (SELECT user_id FROM stats GROUP BY user_id "
            "HAVING SUM(correct) > ?)",
            (points,),
        ).fetchone()[0]
    return higher + 1, points


def _profile(user_id: int) -> dict[str, sqlite3.Row]:
    with closing(_connect()) as con:
        rows = con.execute("SELECT * FROM stats WHERE user_id = ?", (user_id,)).fetchall()
    return {r["game"]: r for r in rows}


async def save_result(user_id: int, name: str, game: str, correct: int, answered: int) -> int:
    """Сохраняет итог игры. Возвращает рекорд, который был ДО этой игры."""
    return await asyncio.to_thread(_save_result, user_id, name, game, correct, answered)


async def top(limit: int = 10) -> list[tuple[int, str, int]]:
    return await asyncio.to_thread(_top, limit)


async def rank(user_id: int) -> tuple[int | None, int]:
    """Место игрока в общем рейтинге и его очки (None, 0 — если ещё не играл)."""
    return await asyncio.to_thread(_rank, user_id)


async def profile(user_id: int) -> dict[str, sqlite3.Row]:
    return await asyncio.to_thread(_profile, user_id)
