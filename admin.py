"""Админка: сколько игроков, кто сейчас в игре, во что играют, и рассылка от бота.

Открывается командой /admin. Данные получают только те, чей Telegram-id есть в ADMIN_IDS (.env);
остальным сервер отвечает 404, как будто страницы нет.
"""
import asyncio
import logging
import time
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path
from typing import Awaitable, Callable

from aiohttp import web

log = logging.getLogger("admin")

SCHEMA = """
CREATE TABLE IF NOT EXISTS activity ( -- кто, когда и сколько играл
    day   TEXT NOT NULL,              -- 2026-12-24
    uid   INTEGER NOT NULL,
    place TEXT NOT NULL,              -- игра (папка в webapp/games), hub — меню, top — рейтинг
    opens INTEGER NOT NULL DEFAULT 0,
    mins  INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, uid, place)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS chats (    -- кому бот может написать: нажали «Старт» и не заблокировали
    uid INTEGER PRIMARY KEY,
    ok  INTEGER NOT NULL,
    at  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS casts (    -- рассылки
    id      INTEGER PRIMARY KEY,
    at      INTEGER NOT NULL,
    text    TEXT NOT NULL,
    total   INTEGER NOT NULL,
    sent    INTEGER NOT NULL DEFAULT 0,
    blocked INTEGER NOT NULL DEFAULT 0,
    failed  INTEGER NOT NULL DEFAULT 0,
    state   TEXT NOT NULL             -- run | done | stopped
);
"""
GAMES = {p.name for p in (Path(__file__).parent / "webapp" / "games").iterdir() if p.is_dir()}
PLACES = GAMES | {"hub", "top"}
GAP = 100  # сек без вестей от страницы → игрок ушёл (страница пишет раз в минуту)
PAGE = 40  # игроков в одной порции списка
MAX_TEXT = 3500
PACE = 0.05  # сек между сообщениями: Telegram разрешает около 30 в секунду

Deliver = Callable[[int, str, bool], Awaitable[str]]  # (кому, текст, с кнопкой «Играть») → ok | blocked | fail


@dataclass
class Live:
    place: str
    since: float
    at: float
    counted: float  # до какого момента время уже записано


class Admin:
    def __init__(self, game, ids: set[int] = frozenset()):
        self.game = game
        self.ids = set(ids)
        self.c = game.db.c
        self.c.executescript(SCHEMA)
        self.c.execute("UPDATE casts SET state = 'stopped' WHERE state = 'run'")  # бот перезапустился посреди рассылки
        self.c.commit()
        self.live: dict[int, Live] = {}
        self.opened: dict[int, float] = {}
        self.deliver: Deliver | None = None
        self.task: asyncio.Task | None = None
        self.halt = False

    # ===== кто где играет =====

    def note(self, uid: int, place: str, opens: int = 0, mins: int = 0) -> None:
        self.c.execute(
            "INSERT INTO activity (day, uid, place, opens, mins) VALUES (?, ?, ?, ?, ?) "
            "ON CONFLICT(day, uid, place) DO UPDATE SET opens = opens + excluded.opens, mins = mins + excluded.mins",
            (date.today().isoformat(), uid, place, opens, mins),
        )
        self.c.commit()

    def seen(self, uid: int, m: dict) -> None:
        """Страница пишет при открытии (open), раз в минуту и при уходе (bye)."""
        place, now, cur = m.get("place"), time.time(), self.live.get(uid)
        if not isinstance(place, str) or place not in PLACES:
            return
        if m.get("bye"):
            if cur and cur.place == place:
                del self.live[uid]
                if now - cur.counted >= 30:
                    self.note(uid, place, mins=1)
            return
        if not cur or cur.place != place or now - cur.at > GAP:
            self.live[uid] = Live(place, now, now, now)
            fresh = bool(m.get("open")) and now - self.opened.get(uid, 0) > 3
            if fresh:
                self.opened[uid] = now
            self.note(uid, place, opens=int(fresh))
            return
        cur.at = now
        if now - cur.counted >= 50:
            cur.counted = now
            self.note(uid, place, mins=1)

    def online(self) -> dict[int, Live]:
        edge = time.time() - GAP
        for uid in [u for u, l in self.live.items() if l.at < edge]:
            del self.live[uid]
        return self.live

    # ===== кому можно написать =====

    def chat(self, uid: int, ok: bool) -> None:
        self.c.execute(
            "INSERT INTO chats (uid, ok, at) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET ok = excluded.ok, at = excluded.at WHERE ok != excluded.ok",
            (uid, int(ok), int(time.time())),
        )
        self.c.commit()

    def strangers(self) -> list[int]:
        """Игроки, про которых ещё неизвестно, запускали ли они этого бота."""
        return [r[0] for r in self.c.execute("SELECT id FROM users WHERE id NOT IN (SELECT uid FROM chats)")]

    def audience(self) -> list[int]:
        return [r[0] for r in self.c.execute("SELECT uid FROM chats WHERE ok = 1 ORDER BY uid")]

    # ===== HTTP =====

    async def api(self, request: web.Request) -> web.Response:
        user, m = await self.game.signed(request)
        if int(user["id"]) not in self.ids:
            raise web.HTTPNotFound()
        fn = {"stats": self.stats, "players": self.players, "player": self.player, "casts": self.casts, "cast": self.cast, "stop": self.stop}.get(request.match_info["name"])
        if not fn:
            raise web.HTTPNotFound()
        got = fn(int(user["id"]), m)
        return web.json_response(await got if asyncio.iscoroutine(got) else got)

    def one(self, sql: str, *args) -> int:
        return self.c.execute(sql, args).fetchone()[0] or 0

    def stats(self, uid: int, m: dict) -> dict:
        span = m.get("days") if m.get("days") in (1, 7, 30) else 7
        today = date.today()
        first = (today - timedelta(days=span - 1)).isoformat()
        active = {r["day"]: r for r in self.c.execute(
            "SELECT day, COUNT(DISTINCT uid) AS n, SUM(mins) AS mins FROM activity WHERE day >= ? GROUP BY day", (first,))}
        fresh = dict(self.c.execute(
            "SELECT date(created, 'unixepoch', 'localtime') AS d, COUNT(*) FROM users WHERE d >= ? GROUP BY d", (first,)).fetchall())
        days = []
        for k in range(span):
            d = (today - timedelta(days=span - 1 - k)).isoformat()
            days.append({"d": d, "n": active[d]["n"] if d in active else 0, "mins": active[d]["mins"] if d in active else 0, "new": fresh.get(d, 0)})
        games = [dict(r) for r in self.c.execute(
            "SELECT place AS id, COUNT(DISTINCT uid) AS players, SUM(opens) AS opens, SUM(mins) AS mins FROM activity "
            "WHERE day >= ? AND place NOT IN ('hub', 'top') GROUP BY place ORDER BY mins DESC, opens DESC, place", (first,))]
        now, live = time.time(), self.online()
        names = self.game.names(list(live))
        return {
            "players": self.one("SELECT COUNT(*) FROM users"),
            "since": self.c.execute("SELECT MIN(day) FROM activity").fetchone()[0],
            "online": [{"id": u, "name": names.get(u) or "Игрок", "place": l.place, "mins": int((now - l.since) / 60)}
                       for u, l in sorted(live.items(), key=lambda x: x[1].since)],
            "active": self.one("SELECT COUNT(DISTINCT uid) FROM activity WHERE day >= ?", first),
            "new": sum(d["new"] for d in days),
            "mins": sum(g["mins"] for g in games),
            "days": days,
            "games": games,
        }

    def players(self, uid: int, m: dict) -> dict:
        q = str(m.get("q") or "").strip().lstrip("@").lower()[:32]
        skip = m.get("skip") if isinstance(m.get("skip"), int) and 0 <= m["skip"] < 10**6 else 0
        live = self.online()
        # имя из Telegram бывает кириллицей, а LOWER в SQLite её не понимает: ищем сами
        rows = self.c.execute("SELECT id, name, nick, created, seen FROM users ORDER BY seen DESC, id").fetchall()
        if q:
            rows = [r for r in rows if q in (r["nick"] or "").lower() or q in r["name"].lower() or q == str(r["id"])]
        rows.sort(key=lambda r: r["id"] not in live)
        part = rows[skip:skip + PAGE]
        return {"total": len(rows), "items": [
            {"id": r["id"], "name": r["nick"] or r["name"] or "Игрок", "tg": r["name"], "seen": r["seen"], "created": r["created"],
             "place": live[r["id"]].place if r["id"] in live else None} for r in part]}

    def player(self, uid: int, m: dict) -> dict:
        who = m.get("id")
        r = self.game.db.user(who) if isinstance(who, int) and not isinstance(who, bool) else None
        if not r:
            return {"error": "none"}
        live, chat = self.online().get(who), self.c.execute("SELECT ok FROM chats WHERE uid = ?", (who,)).fetchone()
        rank = next(((i, p) for i, (u, p) in enumerate(self.game.ratings.overall(), 1) if u == who), (None, 0))
        return {
            "id": who, "name": r["nick"] or r["name"] or "Игрок", "tg": r["name"], "nick": r["nick"], "created": r["created"], "seen": r["seen"],
            "place": live.place if live else None, "bot": None if chat is None else bool(chat["ok"]),
            "friends": len(self.game.db.friend_ids(who)), "rank": rank[0], "points": rank[1],
            "wins": self.one("SELECT SUM(value) FROM scores WHERE uid = ? AND board LIKE 'on:%'", who),
            "mins": self.one("SELECT SUM(mins) FROM activity WHERE uid = ? AND place NOT IN ('hub', 'top')", who),
            "days": self.one("SELECT COUNT(DISTINCT day) FROM activity WHERE uid = ?", who),
            "games": [dict(g) for g in self.c.execute(
                "SELECT place AS id, SUM(opens) AS opens, SUM(mins) AS mins FROM activity WHERE uid = ? AND place NOT IN ('hub', 'top') "
                "GROUP BY place ORDER BY mins DESC, opens DESC, place LIMIT 5", (who,))],
        }

    # ===== рассылка =====

    def casts(self, uid: int, m: dict) -> dict:
        return {"audience": len(self.audience()), "blocked": self.one("SELECT COUNT(*) FROM chats WHERE ok = 0"),
                "items": [dict(r) for r in self.c.execute("SELECT * FROM casts ORDER BY id DESC LIMIT 10")]}

    async def cast(self, uid: int, m: dict) -> dict:
        text = str(m.get("text") or "").strip()
        button = bool(m.get("button"))
        if not text or len(text) > MAX_TEXT:
            return {"error": "text"}
        if not self.deliver:
            return {"error": "bot"}
        if m.get("test"):  # сначала показать самому себе
            return {"test": await self.deliver(uid, text, button)}
        if self.task and not self.task.done():
            return {"error": "busy"}
        people = self.audience()
        if not people:
            return {"error": "empty"}
        cid = self.c.execute("INSERT INTO casts (at, text, total, state) VALUES (?, ?, ?, 'run')", (int(time.time()), text, len(people))).lastrowid
        self.c.commit()
        self.halt = False
        self.task = asyncio.get_running_loop().create_task(self.run(cid, people, text, button))
        return self.casts(uid, m)

    async def run(self, cid: int, people: list[int], text: str, button: bool) -> None:
        state = "stopped"
        try:
            for who in people:
                if self.halt:
                    break
                got = await self.deliver(who, text, button)
                if got == "blocked":
                    self.chat(who, False)
                key = {"ok": "sent", "blocked": "blocked"}.get(got, "failed")
                self.c.execute(f"UPDATE casts SET {key} = {key} + 1 WHERE id = ?", (cid,))
                self.c.commit()
                await asyncio.sleep(PACE)
            else:
                state = "done"
        except Exception:
            log.exception("Рассылка %s", cid)
        finally:
            self.c.execute("UPDATE casts SET state = ? WHERE id = ?", (state, cid))
            self.c.commit()

    def stop(self, uid: int, m: dict) -> dict:
        self.halt = True
        return self.casts(uid, m)
