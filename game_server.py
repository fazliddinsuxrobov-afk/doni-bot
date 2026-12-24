"""Онлайн-часть «Морского боя»: аккаунты с никами, друзья, вызовы, поиск соперника и сами бои.
Комнаты остальных онлайн-игр лежат рядом, в party.py.

Один процесс с ботом: aiohttp отдаёт мини-апп (папка webapp) и держит WebSocket /ws.
Корабли соперника клиенту не отправляются, пока они не потоплены, — подсмотреть нельзя.
"""
import asyncio
import gzip
import hashlib
import hmac
import json
import logging
import random
import re
import secrets
import sqlite3
import time
from html import escape
from pathlib import Path
from typing import Awaitable, Callable
from urllib.parse import parse_qsl

from aiohttp import WSMsgType, web

from admin import Admin
from party import Party
from ratings import BOARDS, GAMES, LIMIT, Ratings

log = logging.getLogger("game")

N = 10
FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1]
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # без похожих O/0, I/1
MAX_ASKS = 50  # заявок в друзья без ответа от одного игрока
NICK_RE = re.compile(r"^[A-Za-zА-Яа-яЁё0-9_]{3,16}$")
EMOTES = {"😂", "🔥", "😱", "👏", "😎", "🎄", "💪", "😭", "🤝", "🎯"}
OFFLINE_FORFEIT = 90  # сек без связи во время игры → соперник побеждает
WAIT_TTL = 15 * 60  # сек жизни комнаты «по коду», в которую никто не зашёл
CHALLENGE_TTL = 5 * 60  # сек жизни вызова другу
OVER_TTL = 10 * 60  # сек жизни комнаты после конца игры
MAX_ROOMS = 2000
WEBAPP = Path(__file__).parent / "webapp"
TEXT = {".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml"}

Notify = Callable[[int, str, str | None, dict | None], Awaitable[None]]


# ---------- подпись Telegram ----------

def check_init_data(init_data: str, token: str) -> dict | None:
    """Проверяет initData мини-аппа. Возвращает пользователя Telegram или None."""
    if not init_data:
        return None
    try:
        pairs = dict(parse_qsl(init_data, strict_parsing=True))
    except ValueError:
        return None
    received = pairs.pop("hash", "")
    check_string = "\n".join(f"{k}={v}" for k, v in sorted(pairs.items()))
    secret = hmac.new(b"WebAppData", token.encode(), hashlib.sha256).digest()
    expected = hmac.new(secret, check_string.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, received):
        return None
    if time.time() - int(pairs.get("auth_date", "0") or 0) > 86400:
        return None
    try:
        user = json.loads(pairs.get("user", ""))
    except ValueError:
        return None
    return user if isinstance(user, dict) and "id" in user else None


# ---------- поле ----------

def cells_of(x: int, y: int, length: int, v: bool) -> list[int] | None:
    out = []
    for k in range(length):
        cx, cy = (x, y + k) if v else (x + k, y)
        if not (0 <= cx < N and 0 <= cy < N):
            return None
        out.append(cy * N + cx)
    return out


def around(i: int) -> list[int]:
    x, y = i % N, i // N
    return [
        ny * N + nx
        for dy in (-1, 0, 1) for dx in (-1, 0, 1)
        if (dx or dy) and 0 <= (nx := x + dx) < N and 0 <= (ny := y + dy) < N
    ]


class Board:
    def __init__(self, layout: list[dict]):
        self.ships = []
        self.owner = [-1] * (N * N)
        self.shot = [0] * (N * N)  # 0 — нет, 1 — мимо, 2 — попал, 3 — мимо (вокруг потопленного)
        for sid, s in enumerate(layout):
            ship = {**s, "cells": cells_of(s["x"], s["y"], s["len"], s["v"]), "hits": 0, "sunk": False}
            for c in ship["cells"]:
                self.owner[c] = sid
            self.ships.append(ship)

    def fire(self, i: int) -> str | None:
        if self.shot[i]:
            return None
        sid = self.owner[i]
        if sid == -1:
            self.shot[i] = 1
            return "miss"
        self.shot[i] = 2
        ship = self.ships[sid]
        ship["hits"] += 1
        if ship["hits"] < ship["len"]:
            return "hit"
        ship["sunk"] = True
        for c in ship["cells"]:
            for n in around(c):
                if not self.shot[n] and self.owner[n] == -1:
                    self.shot[n] = 3
        return "sunk"

    def all_sunk(self) -> bool:
        return all(s["sunk"] for s in self.ships)

    def public(self, reveal_all: bool = False) -> list[dict]:
        return [
            {"x": s["x"], "y": s["y"], "len": s["len"], "v": s["v"], "sunk": s["sunk"]}
            for s in self.ships if reveal_all or s["sunk"]
        ]


def parse_fleet(raw) -> list[dict] | None:
    """Проверяет расстановку: 10 кораблей нужных размеров, в поле, не касаются друг друга."""
    if not isinstance(raw, list) or len(raw) != len(FLEET):
        return None
    try:
        layout = [{"x": int(s["x"]), "y": int(s["y"]), "len": int(s["len"]), "v": bool(s["v"])} for s in raw]
    except (TypeError, KeyError, ValueError):
        return None
    if sorted((s["len"] for s in layout), reverse=True) != FLEET:
        return None
    layout.sort(key=lambda s: -s["len"])
    owner = [-1] * (N * N)
    for sid, s in enumerate(layout):
        cells = cells_of(s["x"], s["y"], s["len"], s["v"])
        if cells is None:
            return None
        for c in cells:
            if any(owner[n] not in (-1, sid) for n in [c, *around(c)]):
                return None
            owner[c] = sid
    return layout


# ---------- база: игроки и друзья ----------

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id      INTEGER PRIMARY KEY,          -- id в Telegram
    name    TEXT NOT NULL DEFAULT '',     -- имя из Telegram
    nick    TEXT,                         -- уникальный ник
    nick_lc TEXT UNIQUE,                  -- ник в нижнем регистре (для уникальности и поиска)
    wins    INTEGER NOT NULL DEFAULT 0,
    losses  INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL DEFAULT 0,
    seen    INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS friends (
    a       INTEGER NOT NULL,             -- кто отправил заявку
    b       INTEGER NOT NULL,             -- кому
    status  TEXT NOT NULL,                -- pending | ok
    created INTEGER NOT NULL,
    PRIMARY KEY (a, b)
);
CREATE INDEX IF NOT EXISTS friends_b ON friends(b);
CREATE TABLE IF NOT EXISTS friend_links ( -- личная ссылка «добавить в друзья»: t.me/<бот>?start=f_КОД
    uid     INTEGER PRIMARY KEY,
    code    TEXT NOT NULL UNIQUE
);
"""


class DB:
    def __init__(self, path: Path):
        self.c = sqlite3.connect(path)
        self.c.row_factory = sqlite3.Row
        self.c.executescript(SCHEMA)
        self.c.commit()

    def touch(self, uid: int, name: str) -> sqlite3.Row:
        now = int(time.time())
        self.c.execute(
            "INSERT INTO users (id, name, created, seen) VALUES (?, ?, ?, ?) "
            "ON CONFLICT(id) DO UPDATE SET name = excluded.name, seen = excluded.seen",
            (uid, name, now, now),
        )
        self.c.commit()
        return self.user(uid)

    def user(self, uid: int) -> sqlite3.Row | None:
        return self.c.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()

    def set_nick(self, uid: int, nick: str) -> bool:
        try:
            self.c.execute("UPDATE users SET nick = ?, nick_lc = ? WHERE id = ?", (nick, nick.lower(), uid))
            self.c.commit()
            return True
        except sqlite3.IntegrityError:
            return False

    def nick_owner(self, nick: str) -> int | None:
        row = self.c.execute("SELECT id FROM users WHERE nick_lc = ?", (nick.lower(),)).fetchone()
        return row["id"] if row else None

    def search(self, q: str, me: int, limit: int = 20) -> list[sqlite3.Row]:
        q = q.lower()
        like = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        return self.c.execute(
            "SELECT * FROM users WHERE nick_lc LIKE ? ESCAPE '\\' AND id != ? "
            "ORDER BY nick_lc = ? DESC, wins DESC, nick_lc LIMIT ?",
            (like, me, q, limit),
        ).fetchall()

    def link(self, x: int, y: int) -> sqlite3.Row | None:
        return self.c.execute(
            "SELECT * FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)", (x, y, y, x)
        ).fetchone()

    def relation(self, me: int, other: int) -> str:
        row = self.link(me, other)
        if not row:
            return "none"
        if row["status"] == "ok":
            return "friend"
        return "out" if row["a"] == me else "in"

    def friend_ids(self, me: int) -> list[int]:
        rows = self.c.execute(
            "SELECT CASE WHEN a = ? THEN b ELSE a END AS id FROM friends WHERE status = 'ok' AND (a = ? OR b = ?)",
            (me, me, me),
        ).fetchall()
        return [r["id"] for r in rows]

    def users(self, ids: list[int]) -> list[sqlite3.Row]:
        if not ids:
            return []
        marks = ",".join("?" * len(ids))
        return self.c.execute(f"SELECT * FROM users WHERE id IN ({marks}) AND nick IS NOT NULL", ids).fetchall()

    def incoming(self, me: int) -> list[sqlite3.Row]:
        return self.c.execute(
            "SELECT u.* FROM friends f JOIN users u ON u.id = f.a "
            "WHERE f.b = ? AND f.status = 'pending' AND u.nick IS NOT NULL ORDER BY f.created DESC",
            (me,),
        ).fetchall()

    def outgoing(self, me: int) -> list[sqlite3.Row]:
        return self.c.execute(
            "SELECT u.* FROM friends f JOIN users u ON u.id = f.b "
            "WHERE f.a = ? AND f.status = 'pending' AND u.nick IS NOT NULL ORDER BY f.created DESC",
            (me,),
        ).fetchall()

    def request(self, me: int, other: int) -> str:
        """Заявка в друзья. Если встречная уже есть — сразу дружба."""
        rel = self.relation(me, other)
        if rel == "friend":
            return "friends"
        if rel == "out":
            return "already"
        if rel == "in":
            self.c.execute("UPDATE friends SET status = 'ok' WHERE a = ? AND b = ?", (other, me))
            self.c.commit()
            return "accepted"
        self.c.execute("INSERT INTO friends (a, b, status, created) VALUES (?, ?, 'pending', ?)", (me, other, int(time.time())))
        self.c.commit()
        return "sent"

    def accept(self, me: int, other: int) -> bool:
        cur = self.c.execute("UPDATE friends SET status = 'ok' WHERE a = ? AND b = ? AND status = 'pending'", (other, me))
        self.c.commit()
        return cur.rowcount > 0

    def drop(self, me: int, other: int) -> None:
        """Отклонить / отменить заявку или удалить из друзей."""
        self.c.execute("DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)", (me, other, other, me))
        self.c.commit()

    def befriend(self, me: int, other: int) -> bool:
        """Дружба сразу, без заявки. False — уже были друзьями."""
        if self.relation(me, other) == "friend":
            return False
        self.c.execute("DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)", (me, other, other, me))
        self.c.execute("INSERT INTO friends (a, b, status, created) VALUES (?, ?, 'ok', ?)", (me, other, int(time.time())))
        self.c.commit()
        return True

    def friend_code(self, uid: int) -> str:
        row = self.c.execute("SELECT code FROM friend_links WHERE uid = ?", (uid,)).fetchone()
        if row:
            return row["code"]
        code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(10))
        self.c.execute("INSERT INTO friend_links VALUES (?, ?)", (uid, code))
        self.c.commit()
        return code

    def code_owner(self, code: str) -> int | None:
        row = self.c.execute("SELECT uid FROM friend_links WHERE code = ?", (code,)).fetchone()
        return row["uid"] if row else None

    def unfriend(self, me: int, other: int) -> None:
        """Убрать друга или заявку. После друга старая ссылка гаснет, чтобы он не вернулся по ней сам."""
        if self.relation(me, other) == "friend":
            self.c.execute("DELETE FROM friend_links WHERE uid = ?", (me,))
        self.drop(me, other)

    def record(self, winner: int, loser: int) -> None:
        self.c.execute("UPDATE users SET wins = wins + 1 WHERE id = ?", (winner,))
        self.c.execute("UPDATE users SET losses = losses + 1 WHERE id = ?", (loser,))
        self.c.commit()

    def top(self, limit: int = 20) -> list[sqlite3.Row]:
        return self.c.execute(
            "SELECT * FROM users WHERE nick IS NOT NULL AND wins + losses > 0 "
            "ORDER BY wins DESC, losses ASC, nick_lc LIMIT ?",
            (limit,),
        ).fetchall()

    def rank(self, uid: int) -> int | None:
        me = self.user(uid)
        if not me or not me["nick"] or me["wins"] + me["losses"] == 0:
            return None
        row = self.c.execute(
            "SELECT COUNT(*) AS n FROM users WHERE nick IS NOT NULL AND wins + losses > 0 "
            "AND (wins > ? OR (wins = ? AND losses < ?))",
            (me["wins"], me["wins"], me["losses"]),
        ).fetchone()
        return row["n"] + 1


def profile(row: sqlite3.Row) -> dict:
    return {"id": row["id"], "nick": row["nick"], "name": row["name"], "wins": row["wins"], "losses": row["losses"]}


FRIENDS_PAGE = {"page": "top/", "friends": "1"}  # куда ведёт кнопка в сообщении бота


def brief(row: sqlite3.Row) -> dict:
    return {"id": row["id"], "name": row["nick"]}


def tg_name(user: dict) -> str:
    return " ".join(str(user.get("first_name") or user.get("username") or "").split())[:32]


def place_of(rows: list[tuple[int, int]], uid: int) -> tuple[int | None, int]:
    """Место игрока в таблице и его результат."""
    return next(((i, v) for i, (u, v) in enumerate(rows, 1) if u == uid), (None, 0))


# ---------- соединения и комнаты ----------

class Conn:
    def __init__(self, ws: web.WebSocketResponse):
        self.ws = ws
        self.uid: int | None = None
        self.room: "Room | None" = None
        self.idx = 0
        self.last_emote = 0.0
        self.name = ""  # имя из Telegram: комнаты party.py пускают и без ника
        self.party = None
        self.seat = 0
        self.budget, self.budget_at = 60.0, 0.0

    async def send(self, data: dict) -> None:
        if not self.ws.closed:
            try:
                await self.ws.send_json(data)
            except (ConnectionError, RuntimeError):
                pass


class Seat:
    def __init__(self, uid: int, nick: str):
        self.uid = uid
        self.nick = nick
        self.token = secrets.token_hex(12)
        self.conn: Conn | None = None
        self.offline_since: float | None = None
        self.left = False
        self.board: Board | None = None
        self.rematch = False
        self.shots = 0
        self.hits = 0

    def reset(self) -> None:
        self.board = None
        self.rematch = False
        self.shots = self.hits = 0


class Room:
    def __init__(self, code: str, kind: str):
        self.code = code
        self.kind = kind  # code | friend | quick
        self.invited: int | None = None  # кого вызвали (для kind == friend)
        self.seats: list[Seat | None] = [None, None]
        self.phase = "wait"  # wait → place → battle → over
        self.turn: int | None = None
        self.winner: int | None = None
        self.reason: str | None = None  # win | left
        self.last: dict | None = None
        self.n = 0
        self.started = 0.0
        self.ended = 0.0
        self.created = self.touched = time.time()

    def touch(self) -> None:
        self.touched = time.time()


class GameServer:
    def __init__(self, token: str, db_path: Path, admins: set[int] = frozenset()):
        self.token = token
        self.db = DB(db_path)
        self.ratings = Ratings(self.db.c)
        self.bot_username: str | None = None
        self.notify: Notify | None = None  # бот: написать игроку в Telegram
        self.rooms: dict[str, Room] = {}
        self.online: dict[int, set[Conn]] = {}
        self.queue: list[Conn] = []  # быстрый поиск соперника
        self.party = Party(self.nick, self.party_link, self.ratings.win)
        self.admin = Admin(self, admins)
        self.packed: dict[Path, tuple[str, bytes]] = {}  # сжатые страницы и скрипты

    # ===== HTTP =====

    def app(self) -> web.Application:
        app = web.Application()
        app.router.add_get("/ws", self.ws_handler)
        app.router.add_get("/health", lambda r: web.Response(text="ok"))
        app.router.add_post("/api/{name}", self.api)
        app.router.add_post("/api/admin/{name}", self.admin.api)
        app.router.add_get("/{path:.*}", self.static)
        app.on_response_prepare.append(self._cache_headers)
        return app

    @staticmethod
    async def _cache_headers(request: web.Request, response: web.StreamResponse) -> None:
        if request.path.startswith(("/sfx/", "/vendor/", "/art/", "/fonts/")) and response.status in (200, 304):
            response.headers["Cache-Control"] = "public, max-age=604800"
        elif request.path != "/ws":
            response.headers["Cache-Control"] = "no-cache"

    async def static(self, request: web.Request) -> web.StreamResponse:
        """Файлы мини-аппа: каталог игр и сами игры (games/<id>/). Папка → её index.html."""
        root = WEBAPP.resolve()
        rel = request.match_info["path"]
        try:
            path = (root / rel).resolve()
            path.relative_to(root)
        except (ValueError, OSError):
            raise web.HTTPNotFound()
        if path.is_dir():
            if rel and not rel.endswith("/"):
                raise web.HTTPFound(f"/{rel}/" + (f"?{request.query_string}" if request.query_string else ""))
            path = path / "index.html"
        if not path.is_file() or any(part.startswith(".") for part in path.relative_to(root).parts):
            raise web.HTTPNotFound()
        if path.suffix in TEXT and "gzip" in request.headers.get("Accept-Encoding", ""):
            return self.pack(request, path)
        return web.FileResponse(path)

    def pack(self, request: web.Request, path: Path) -> web.Response:
        """Текстовый файл в сжатом виде: втрое-вчетверо меньше. Держим в памяти, пока файл не поменяется."""
        st = path.stat()
        tag = f"{st.st_mtime_ns:x}-{st.st_size:x}-gz"
        hit = self.packed.get(path)
        if not hit or hit[0] != tag:
            hit = self.packed[path] = (tag, gzip.compress(path.read_bytes(), 9))
        head = {"ETag": f'"{tag}"', "Vary": "Accept-Encoding"}
        if any(e.value == tag for e in request.if_none_match or ()):
            return web.Response(status=304, headers=head)
        return web.Response(body=hit[1], content_type=TEXT[path.suffix], charset="utf-8", headers={**head, "Content-Encoding": "gzip"})

    # ----- рейтинг -----

    async def signed(self, request: web.Request) -> tuple[dict, dict]:
        """Тело запроса и кто его прислал. В каждом запросе есть init — подпись Telegram."""
        if (request.content_length or 0) > 16 * 1024:
            raise web.HTTPRequestEntityTooLarge(max_size=16 * 1024, actual_size=request.content_length)
        try:
            m = await request.json()
        except ValueError:
            m = None
        if not isinstance(m, dict):
            raise web.HTTPBadRequest()
        user = check_init_data(str(m.get("init") or ""), self.token)
        if not user:
            raise web.HTTPUnauthorized(text='{"error": "auth"}', content_type="application/json")
        return user, m

    async def api(self, request: web.Request) -> web.Response:
        """POST /api/scores, /api/top, /api/me, /api/nick, /api/search, /api/friend, /api/seen."""
        user, m = await self.signed(request)
        uid = int(user["id"])
        self.db.touch(uid, tg_name(user))
        if request.match_info["name"] == "me":
            return web.json_response({"nick": self.nick(uid), "suggest": self.suggest(user)})
        fn = {"scores": self.api_scores, "top": self.api_top, "nick": self.api_nick, "search": self.api_search, "friend": self.api_friend, "seen": self.api_seen}.get(request.match_info["name"])
        if not fn:
            raise web.HTTPNotFound()
        return web.json_response(await fn(uid, m))

    async def api_seen(self, uid: int, m: dict) -> dict:
        self.admin.seen(uid, m)
        return {}

    async def api_scores(self, uid: int, m: dict) -> dict:
        bests = m.get("bests")
        better = self.ratings.submit(uid, bests) if isinstance(bests, dict) and len(bests) <= 200 else {}
        rank, points = place_of(self.ratings.overall(), uid)
        return {"better": better, "rank": rank, "points": points, "requests": len(self.db.incoming(uid))}

    async def api_top(self, uid: int, m: dict) -> dict:
        circle = {uid, *self.db.friend_ids(uid)} if m.get("friends") else None
        r, game = self.ratings, m.get("game")
        if isinstance(game, str) and game in GAMES:
            return {"boards": [self.board_msg(key, r.rows(key, circle), uid) for key in GAMES[game]]}
        games = []
        for gid, keys in GAMES.items():
            # на строке игры — та таблица, где ты выше всех; если нигде не играл, первая непустая
            tables = [(key, r.rows(key, circle)) for key in keys]
            key, rows = min(tables, key=lambda t: (place_of(t[1], uid)[0] or 10**9, not t[1]))
            lead = {"name": self.names([rows[0][0]])[rows[0][0]], "value": rows[0][1], "me": rows[0][0] == uid} if rows else None
            games.append({"id": gid, "key": key, "rank": place_of(rows, uid)[0], "lead": lead})
        me = self.db.user(uid)
        return {"top": self.board_msg("all", r.overall(circle), uid), "games": games, "nick": me["nick"], "name": me["name"],
                "friends": self.circle(uid) if circle else None, "link": self.friend_link(uid),
                "incoming": [brief(r) for r in self.db.incoming(uid)], "outgoing": [brief(r) for r in self.db.outgoing(uid)]}

    def circle(self, uid: int) -> list[dict]:
        ids = self.db.friend_ids(uid)
        names = self.names(ids)
        return sorted(({"id": i, "name": names[i]} for i in ids), key=lambda f: f["name"].lower())

    def suggest(self, user: dict) -> str:
        """Свободный ник для начала: логин или имя из Telegram."""
        for v in (user.get("username"), re.sub(r"\W", "", str(user.get("first_name") or ""))):
            v = str(v or "")[:16]
            if NICK_RE.match(v) and self.db.nick_owner(v) is None:
                return v
        return ""

    async def api_search(self, uid: int, m: dict) -> dict:
        q = str(m.get("q") or "").strip().lstrip("@")
        rows = self.db.search(q, uid) if 1 <= len(q) <= 16 else []
        return {"items": [{**brief(r), "rel": self.db.relation(uid, r["id"])} for r in rows]}

    async def api_friend(self, uid: int, m: dict) -> dict:
        """act: add — заявка, accept — принять, drop — отклонить, отменить или убрать из друзей."""
        other = self.db.user(m["id"]) if type(m.get("id")) is int else None
        if not other or other["id"] == uid or not self.nick(uid):
            return {"result": "error"}
        act = m.get("act")
        if act == "add":
            return {"result": await self.ask_friend(uid, other["id"])}
        if act == "accept":
            return {"result": "accepted" if await self.accept_friend(uid, other["id"]) else "error"}
        if act == "drop":
            await self.drop_friend(uid, other["id"])
            return {"result": "dropped"}
        return {"result": "error"}

    def friend_link(self, uid: int) -> str | None:
        return f"https://t.me/{self.bot_username}?start=f_{self.db.friend_code(uid)}" if self.bot_username else None

    async def join_friend(self, code: str, user: dict) -> tuple[str, str]:
        """Для бота: человек открыл ссылку друга. Возвращает (ok | already | self | gone, имя друга)."""
        uid, owner = int(user["id"]), self.db.code_owner(code)
        self.db.touch(uid, tg_name(user))
        if owner is None:
            return "gone", ""
        if owner == uid:
            return "self", ""
        names = self.names([owner, uid])
        if not self.db.befriend(owner, uid):
            return "already", names[owner]
        await self.new_friend(owner, uid)
        return "ok", names[owner]

    def board_msg(self, key: str, rows: list[tuple[int, int]], uid: int) -> dict:
        rank, value = place_of(rows, uid)
        names = self.names([r[0] for r in rows[:LIMIT]])
        return {"key": key, "of": len(rows), "me": {"rank": rank, "value": value} if rank else None,
                "items": [{"name": names[u], "value": v, "me": u == uid} for u, v in rows[:LIMIT]]}

    def names(self, ids: list[int]) -> dict[int, str]:
        rows = self.db.c.execute(f"SELECT id, nick, name FROM users WHERE id IN ({','.join('?' * len(ids))})", ids).fetchall()
        known = {r["id"]: r["nick"] or r["name"] for r in rows}
        return {i: known.get(i) or "Игрок" for i in ids}

    async def api_nick(self, uid: int, m: dict) -> dict:
        err = await self.take_nick(uid, str(m.get("nick") or "").strip())
        return {"error": err} if err else {"nick": self.nick(uid)}

    async def start(self, host: str, port: int) -> web.AppRunner:
        runner = web.AppRunner(self.app(), access_log=None)
        await runner.setup()
        await web.TCPSite(runner, host, port).start()
        asyncio.get_running_loop().create_task(self.janitor())
        log.info("Игровой сервер: http://%s:%s", host, port)
        return runner

    def invite_link(self, code: str) -> str | None:
        return f"https://t.me/{self.bot_username}?start=r_{code}" if self.bot_username else None

    def party_link(self, code: str) -> str | None:
        return f"https://t.me/{self.bot_username}?start=p_{code}" if self.bot_username else None

    def room_owner_name(self, code: str) -> str | None:
        """Для бота: ник создателя комнаты, если в неё ещё можно зайти."""
        room = self.rooms.get(code.upper())
        if room and room.phase == "wait" and room.seats[0]:
            return room.seats[0].nick
        return None

    # ===== WebSocket =====

    async def ws_handler(self, request: web.Request) -> web.WebSocketResponse:
        ws = web.WebSocketResponse(heartbeat=25, max_msg_size=16 * 1024)
        await ws.prepare(request)
        conn = Conn(ws)
        try:
            async for msg in ws:
                if msg.type != WSMsgType.TEXT:
                    continue
                try:
                    data = json.loads(msg.data)
                except ValueError:
                    continue
                if isinstance(data, dict):
                    try:
                        await self.handle(conn, data)
                    except Exception:
                        log.exception("Ошибка обработки %s", data.get("t"))
        finally:
            await self.disconnected(conn)
        return ws

    async def handle(self, conn: Conn, m: dict) -> None:
        kind = m.get("t")
        if kind == "hello":
            await self.on_hello(conn, m)
            return
        if conn.uid is None:
            return
        if isinstance(kind, str) and kind.startswith(("p_", "d_", "c_", "r_")):
            await self.party.handle(conn, m)
            return
        if kind == "set_nick":
            await self.on_set_nick(conn, str(m.get("nick", "")).strip())
            return
        if not self.nick(conn.uid):
            await conn.send({"t": "error", "code": "nonick"})
            return
        handlers = {
            "search": lambda: self.on_search(conn, str(m.get("q", "")).strip()),
            "friends": lambda: self.push_friends(conn.uid, only=conn),
            "friend_add": lambda: self.on_friend_add(conn, m.get("id")),
            "friend_accept": lambda: self.on_friend_accept(conn, m.get("id")),
            "friend_decline": lambda: self.on_friend_drop(conn, m.get("id")),
            "friend_remove": lambda: self.on_friend_drop(conn, m.get("id")),
            "top": lambda: self.on_top(conn),
            "challenge": lambda: self.on_challenge(conn, m.get("id")),
            "challenge_decline": lambda: self.on_challenge_decline(conn, str(m.get("code", "")).upper()),
            "quick": lambda: self.on_quick(conn),
            "quick_cancel": lambda: self.on_quick_cancel(conn),
            "create": lambda: self.on_create(conn),
            "join": lambda: self.on_join(conn, str(m.get("code", "")).strip().upper()),
            "ready": lambda: self.on_ready(conn, m.get("ships")),
            "shot": lambda: self.on_shot(conn, m.get("i")),
            "rematch": lambda: self.on_rematch(conn),
            "emote": lambda: self.on_emote(conn, m.get("e")),
            "leave": lambda: self.leave(conn.room, conn.idx) if conn.room else asyncio.sleep(0),
        }
        handler = handlers.get(kind)
        if handler:
            await handler()

    # ----- вход и профиль -----

    def nick(self, uid: int) -> str | None:
        row = self.db.user(uid)
        return row["nick"] if row else None

    async def on_hello(self, conn: Conn, m: dict) -> None:
        user = check_init_data(str(m.get("init") or ""), self.token)
        if not user:
            await conn.send({"t": "hello", "me": None, "resumed": False})
            return
        if conn.uid is None:
            conn.uid = int(user["id"])
            name = tg_name(user)
            self.db.touch(conn.uid, name)
            conn.name = name
            first = not self.online.get(conn.uid)
            self.online.setdefault(conn.uid, set()).add(conn)
        else:
            first = False
        resumed = False
        resume = m.get("resume")
        if isinstance(resume, dict):
            room = self.rooms.get(str(resume.get("code", "")).upper())
            token = str(resume.get("token", ""))
            if room:
                for idx, seat in enumerate(room.seats):
                    if seat and not seat.left and seat.uid == conn.uid and hmac.compare_digest(seat.token, token):
                        self.attach(conn, room, idx)
                        resumed = True
                        break
        row = self.db.user(conn.uid)
        await conn.send({"t": "hello", "me": profile(row), "resumed": resumed, "suggest": user.get("username")})
        if row["nick"]:
            await self.push_friends(conn.uid, only=conn)
            for room in self.rooms.values():  # вызовы, пришедшие, пока его не было
                if room.kind == "friend" and room.invited == conn.uid and room.phase == "wait" and room.seats[0]:
                    await conn.send(self.challenge_msg(room))
        if resumed:
            await self.broadcast(conn.room)
        if first:
            await self.presence_changed(conn.uid)

    async def on_set_nick(self, conn: Conn, nick: str) -> None:
        err = await self.take_nick(conn.uid, nick)
        if err:
            await conn.send({"t": "nick_err", "code": err})

    async def take_nick(self, uid: int, nick: str) -> str | None:
        """Меняет ник. Возвращает код ошибки или None."""
        if not NICK_RE.match(nick):
            return "invalid"
        owner = self.db.nick_owner(nick)
        if (owner is not None and owner != uid) or not self.db.set_nick(uid, nick):
            return "taken"
        await self.send_user(uid, {"t": "profile", "me": profile(self.db.user(uid))})
        await self.push_friends(uid)
        await self.presence_changed(uid)
        return None

    # ----- друзья -----

    def status(self, uid: int) -> str:
        conns = self.online.get(uid)
        if not conns:
            return "offline"
        if any(c.room and c.room.phase in ("place", "battle") for c in conns):
            return "game"
        return "online"

    def friend_item(self, row: sqlite3.Row) -> dict:
        return {**profile(row), "status": self.status(row["id"])}

    async def push_friends(self, uid: int, only: Conn | None = None) -> None:
        if not self.online.get(uid):
            return
        order = {"game": 0, "online": 0, "offline": 1}
        friends = sorted((self.friend_item(r) for r in self.db.users(self.db.friend_ids(uid))),
                         key=lambda f: (order[f["status"]], f["nick"].lower()))
        msg = {
            "t": "friends",
            "friends": friends,
            "incoming": [profile(r) for r in self.db.incoming(uid)],
            "outgoing": [profile(r) for r in self.db.outgoing(uid)],
        }
        if only:
            await only.send(msg)
        else:
            await self.send_user(uid, msg)

    async def presence_changed(self, uid: int) -> None:
        for fid in self.db.friend_ids(uid):
            await self.push_friends(fid)

    async def on_search(self, conn: Conn, q: str) -> None:
        q = q.lstrip("@")
        items = []
        if 1 <= len(q) <= 16:
            for row in self.db.search(q, conn.uid):
                items.append({**profile(row), "status": self.status(row["id"]), "rel": self.db.relation(conn.uid, row["id"])})
        await conn.send({"t": "search", "q": q, "items": items})

    def target(self, raw) -> sqlite3.Row | None:
        try:
            row = self.db.user(int(raw))
        except (TypeError, ValueError):
            return None
        return row if row and row["nick"] else None

    async def on_friend_add(self, conn: Conn, raw) -> None:
        other = self.target(raw)
        if not other or other["id"] == conn.uid:
            return
        result = await self.ask_friend(conn.uid, other["id"])
        if result != "limit":
            await conn.send({"t": "toast", "kind": f"add_{result}", "nick": other["nick"]})

    async def on_friend_accept(self, conn: Conn, raw) -> None:
        other = self.target(raw)
        if other:
            await self.accept_friend(conn.uid, other["id"])

    async def on_friend_drop(self, conn: Conn, raw) -> None:
        other = self.target(raw)
        if other:
            await self.drop_friend(conn.uid, other["id"])

    async def ask_friend(self, uid: int, other: int) -> str:
        """Заявка в друзья: sent | already | accepted (была встречная) | friends | limit."""
        if self.db.relation(uid, other) == "none" and len(self.db.outgoing(uid)) >= MAX_ASKS:
            return "limit"
        result = self.db.request(uid, other)
        if result == "accepted":
            await self.new_friend(other, uid)
        elif result == "sent":
            me = self.names([uid])[uid]
            await self.send_user(other, {"t": "toast", "kind": "friend_request", "nick": me})
            if not self.online.get(other):
                await self.tg_notify(other, f"🤝 <b>{escape(me)}</b> хочет добавить тебя в друзья!", "👥 Ответить", FRIENDS_PAGE)
            await self.push_friends(uid)
            await self.push_friends(other)
        return result

    async def accept_friend(self, uid: int, other: int) -> bool:
        ok = self.db.accept(uid, other)
        if ok:
            await self.new_friend(other, uid)
        return ok

    async def drop_friend(self, uid: int, other: int) -> None:
        self.db.unfriend(uid, other)
        await self.push_friends(uid)
        await self.push_friends(other)

    async def new_friend(self, uid: int, who: int) -> None:
        """who теперь в друзьях у uid: говорим об этом uid и обновляем списки у обоих."""
        name = self.names([who])[who]
        await self.send_user(uid, {"t": "toast", "kind": "friend_accepted", "nick": name})
        if not self.online.get(uid):
            await self.tg_notify(uid, f"🤝 <b>{escape(name)}</b> теперь у тебя в друзьях!", "🏆 Открыть рейтинг", FRIENDS_PAGE)
        await self.push_friends(uid)
        await self.push_friends(who)

    async def on_top(self, conn: Conn) -> None:
        await conn.send({
            "t": "top",
            "items": [profile(r) for r in self.db.top()],
            "rank": self.db.rank(conn.uid),
        })

    # ----- вызов друга -----

    def challenge_msg(self, room: Room) -> dict:
        return {"t": "challenge", "code": room.code, "from": {"id": room.seats[0].uid, "nick": room.seats[0].nick}}

    async def on_challenge(self, conn: Conn, raw) -> None:
        other = self.target(raw)
        if not other or other["id"] == conn.uid or self.db.relation(conn.uid, other["id"]) != "friend":
            await conn.send({"t": "error", "code": "notfriend"})
            return
        room = await self.new_room(conn, "friend")
        if not room:
            return
        room.invited = other["id"]
        await self.broadcast(room)
        if self.online.get(other["id"]):
            await self.send_user(other["id"], self.challenge_msg(room))
        else:
            await self.tg_notify(
                other["id"],
                f"⚔️ <b>{room.seats[0].nick}</b> вызывает тебя на новогодний <b>Морской бой</b>!",
                "⚔️ Принять вызов",
                {"room": room.code},
            )

    async def on_challenge_decline(self, conn: Conn, code: str) -> None:
        room = self.rooms.get(code)
        if not room or room.kind != "friend" or room.invited != conn.uid or room.phase != "wait":
            return
        self.rooms.pop(code, None)
        host = room.seats[0]
        if host and host.conn:
            host.conn.room = None
            await host.conn.send({"t": "closed", "reason": "declined", "nick": self.nick(conn.uid)})
        await self.send_user(conn.uid, {"t": "challenge_gone", "code": code})

    # ----- быстрый поиск -----

    async def on_quick(self, conn: Conn) -> None:
        self.queue = [c for c in self.queue if not c.ws.closed and c.uid is not None]
        if conn in self.queue:
            return
        rival = next((c for c in self.queue if c.uid != conn.uid), None)
        if not rival:
            if conn.room:
                await self.leave(conn.room, conn.idx)
            self.queue.append(conn)
            await conn.send({"t": "queue", "on": True})
            return
        self.queue.remove(rival)
        for c in (rival, conn):
            if c.room:
                await self.leave(c.room, c.idx)
        room = Room(self.new_code(), "quick")
        self.rooms[room.code] = room
        room.seats = [Seat(rival.uid, self.nick(rival.uid)), Seat(conn.uid, self.nick(conn.uid))]
        self.attach(rival, room, 0)
        self.attach(conn, room, 1)
        room.phase = "place"
        await rival.send({"t": "queue", "on": False})
        await conn.send({"t": "queue", "on": False})
        await self.broadcast(room)
        await self.presence_changed(rival.uid)
        await self.presence_changed(conn.uid)

    async def on_quick_cancel(self, conn: Conn) -> None:
        if conn in self.queue:
            self.queue.remove(conn)
        await conn.send({"t": "queue", "on": False})

    # ----- комнаты -----

    def new_code(self) -> str:
        code = "".join(random.choices(CODE_ALPHABET, k=6))
        while code in self.rooms:
            code = "".join(random.choices(CODE_ALPHABET, k=6))
        return code

    async def new_room(self, conn: Conn, kind: str) -> Room | None:
        if conn.room:
            await self.leave(conn.room, conn.idx)
        if conn in self.queue:
            self.queue.remove(conn)
        if len(self.rooms) >= MAX_ROOMS:
            await conn.send({"t": "error", "code": "busy"})
            return None
        room = Room(self.new_code(), kind)
        room.seats[0] = Seat(conn.uid, self.nick(conn.uid))
        self.rooms[room.code] = room
        self.attach(conn, room, 0)
        return room

    async def on_create(self, conn: Conn) -> None:
        room = await self.new_room(conn, "code")
        if room:
            await self.broadcast(room)

    async def on_join(self, conn: Conn, code: str) -> None:
        room = self.rooms.get(code)
        if not room:
            await conn.send({"t": "error", "code": "notfound"})
            return
        # тот же человек снова открыл ссылку — возвращаем на его место
        for idx, seat in enumerate(room.seats):
            if seat and not seat.left and seat.uid == conn.uid:
                self.attach(conn, room, idx)
                await self.broadcast(room)
                return
        if room.phase != "wait" or room.seats[1]:
            await conn.send({"t": "error", "code": "full"})
            return
        if room.kind == "friend" and room.invited != conn.uid:
            await conn.send({"t": "error", "code": "private"})
            return
        if conn.room:
            await self.leave(conn.room, conn.idx)
        if conn in self.queue:
            self.queue.remove(conn)
        room.seats[1] = Seat(conn.uid, self.nick(conn.uid))
        host = room.seats[0]
        if not host.conn:  # даём хозяину время вернуться
            host.offline_since = time.time()
        room.phase = "place"
        self.attach(conn, room, 1)
        if room.kind == "friend":
            await self.send_user(conn.uid, {"t": "challenge_gone", "code": room.code})
        await self.broadcast(room)
        await self.presence_changed(host.uid)
        await self.presence_changed(conn.uid)

    async def on_ready(self, conn: Conn, ships) -> None:
        room = conn.room
        if not room or room.phase != "place":
            return
        seat = room.seats[conn.idx]
        if seat.board:
            return
        layout = parse_fleet(ships)
        if layout is None:
            await conn.send({"t": "error", "code": "badfleet"})
            return
        seat.board = Board(layout)
        if all(s and s.board for s in room.seats):
            room.phase = "battle"
            room.turn = random.randint(0, 1)
            room.started = time.time()
        room.touch()
        await self.broadcast(room)

    async def on_shot(self, conn: Conn, i) -> None:
        room = conn.room
        if not room or room.phase != "battle" or room.turn != conn.idx:
            return
        if not isinstance(i, int) or not 0 <= i < N * N:
            return
        me, opp = room.seats[conn.idx], room.seats[1 - conn.idx]
        res = opp.board.fire(i)
        if res is None:
            return
        me.shots += 1
        if res != "miss":
            me.hits += 1
        room.n += 1
        room.last = {"by": conn.idx, "i": i, "res": res, "n": room.n}
        if res == "miss":
            room.turn = 1 - conn.idx
        room.touch()
        if opp.board.all_sunk():
            await self.finish(room, winner=conn.idx, reason="win")
        await self.broadcast(room)

    async def on_rematch(self, conn: Conn) -> None:
        room = conn.room
        if not room or room.phase != "over" or not all(s and not s.left for s in room.seats):
            return
        room.seats[conn.idx].rematch = True
        if all(s.rematch for s in room.seats):
            for s in room.seats:
                s.reset()
            room.phase = "place"
            room.turn = room.winner = room.reason = room.last = None
            room.n = 0
            room.started = room.ended = 0.0
            for s in room.seats:
                await self.presence_changed(s.uid)
        room.touch()
        await self.broadcast(room)

    async def on_emote(self, conn: Conn, e) -> None:
        room = conn.room
        now = time.time()
        if not room or e not in EMOTES or now - conn.last_emote < 1.2:
            return
        conn.last_emote = now
        for seat in room.seats:
            if seat and seat.conn:
                await seat.conn.send({"t": "emote", "e": e, "by": conn.idx})

    # ----- служебное -----

    def attach(self, conn: Conn, room: Room, idx: int) -> None:
        seat = room.seats[idx]
        old = seat.conn
        if old and old is not conn:
            old.room = None
            asyncio.get_running_loop().create_task(old.send({"t": "closed", "reason": "elsewhere"}))
        seat.conn = conn
        seat.offline_since = None
        conn.room, conn.idx = room, idx
        room.touch()

    async def finish(self, room: Room, winner: int | None, reason: str) -> None:
        room.phase = "over"
        room.winner = winner
        room.reason = reason
        room.turn = None
        room.ended = time.time()
        if winner is not None and all(room.seats):
            w, l = room.seats[winner], room.seats[1 - winner]
            self.db.record(w.uid, l.uid)
            self.ratings.win("battleship", w.uid)
            for s in (w, l):
                await self.send_user(s.uid, {"t": "profile", "me": profile(self.db.user(s.uid))})
        for s in room.seats:
            if s:
                await self.presence_changed(s.uid)

    async def leave(self, room: Room, idx: int) -> None:
        seat = room.seats[idx]
        if seat.conn:
            seat.conn.room = None
            seat.conn = None
        seat.left = True
        other = room.seats[1 - idx]
        if room.phase == "wait" and room.kind == "friend" and room.invited:
            await self.send_user(room.invited, {"t": "challenge_gone", "code": room.code})
        if room.phase in ("place", "battle"):
            await self.finish(room, winner=(1 - idx) if room.phase == "battle" else None, reason="left")
        await self.presence_changed(seat.uid)
        if not other or other.left:
            self.rooms.pop(room.code, None)
            return
        await self.broadcast(room)

    async def disconnected(self, conn: Conn) -> None:
        await self.party.disconnected(conn)
        if conn in self.queue:
            self.queue.remove(conn)
        room = conn.room
        if room:
            seat = room.seats[conn.idx]
            if seat.conn is conn:
                seat.conn = None
                seat.offline_since = time.time()
                await self.broadcast(room)
        if conn.uid is not None:
            conns = self.online.get(conn.uid)
            if conns:
                conns.discard(conn)
                if not conns:
                    del self.online[conn.uid]
                    self.db.c.execute("UPDATE users SET seen = ? WHERE id = ?", (int(time.time()), conn.uid))
                    self.db.c.commit()
                    await self.presence_changed(conn.uid)

    async def janitor(self) -> None:
        """Раз в 10 секунд: засчитывает поражение пропавшим и чистит старые комнаты."""
        while True:
            await asyncio.sleep(10)
            now = time.time()
            try:
                await self.party.sweep()
            except Exception:
                log.exception("janitor: party")
            for room in list(self.rooms.values()):
                try:
                    if room.phase == "wait":
                        ttl = CHALLENGE_TTL if room.kind == "friend" else WAIT_TTL
                        host = room.seats[0]
                        gone = host and not host.conn and host.offline_since and now - host.offline_since > 300
                        if now - room.created > ttl or gone:
                            self.rooms.pop(room.code, None)
                            if host and host.conn:
                                host.conn.room = None
                                await host.conn.send({"t": "closed", "reason": "expired"})
                            if room.invited:
                                await self.send_user(room.invited, {"t": "challenge_gone", "code": room.code})
                        continue
                    if room.phase == "over":
                        offline = all(not s or s.left or not s.conn for s in room.seats)
                        if now - room.touched > OVER_TTL or (offline and now - room.touched > 120):
                            self.rooms.pop(room.code, None)
                        continue
                    for idx, seat in enumerate(room.seats):
                        if seat and not seat.conn and seat.offline_since and now - seat.offline_since > OFFLINE_FORFEIT:
                            await self.leave(room, idx)
                            break
                except Exception:  # одна сломанная комната не должна ронять уборку
                    log.exception("janitor: комната %s", room.code)

    async def send_user(self, uid: int, data: dict) -> None:
        for c in list(self.online.get(uid, ())):
            await c.send(data)

    async def tg_notify(self, uid: int, text: str, button: str | None, params: dict | None = None) -> None:
        if self.notify:
            asyncio.get_running_loop().create_task(self.notify(uid, text, button, params))

    def state_for(self, room: Room, idx: int) -> dict:
        me, opp = room.seats[idx], room.seats[1 - idx]
        over = room.phase == "over"
        if room.phase == "battle":
            elapsed = time.time() - room.started
        elif over and room.started:
            elapsed = room.ended - room.started
        else:
            elapsed = 0
        empty = [0] * (N * N)
        invited = None
        if room.kind == "friend" and room.invited and room.phase == "wait":
            row = self.db.user(room.invited)
            invited = row["nick"] if row else None
        opp_row = self.db.user(opp.uid) if opp else None
        return {
            "t": "state",
            "code": room.code,
            "kind": room.kind,
            "invited": invited,
            "phase": room.phase,
            "you": idx,
            "turn": room.turn,
            "winner": room.winner,
            "reason": room.reason,
            "last": room.last,
            "elapsed": round(elapsed),
            "invite": self.invite_link(room.code),
            "me": {
                "nick": me.nick,
                "token": me.token,
                "ready": me.board is not None,
                "ships": me.board.public(reveal_all=True) if me.board else [],
                "shots": me.board.shot if me.board else empty,  # выстрелы соперника по мне
                "rematch": me.rematch,
                "stats": {"shots": me.shots, "hits": me.hits},
            },
            "opp": None if not opp else {
                "id": opp.uid,
                "nick": opp.nick,
                "wins": opp_row["wins"] if opp_row else 0,
                "losses": opp_row["losses"] if opp_row else 0,
                "online": opp.conn is not None,
                "left": opp.left,
                "ready": opp.board is not None,
                "ships": opp.board.public(reveal_all=over) if opp.board else [],
                "shots": opp.board.shot if opp.board else empty,  # мои выстрелы по нему
                "rematch": opp.rematch,
                "friend": self.db.relation(me.uid, opp.uid),
            },
        }

    async def broadcast(self, room: Room | None) -> None:
        if not room:
            return
        for idx, seat in enumerate(room.seats):
            if seat and seat.conn:
                await seat.conn.send(self.state_for(room, idx))
