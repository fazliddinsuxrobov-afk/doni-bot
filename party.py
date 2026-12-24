"""Онлайн-комнаты для «Футбола 1 на 1» и «Рисуй и угадывай».

Живут в том же WebSocket, что и «Морской бой», но отдельно от его комнат: сообщения начинаются с p_ и d_.
Футбол сервер только пересылает (матч считает хозяин комнаты).
Рисование ведёт сам: ход, время, слова и очки. Загаданное слово угадывающим не отправляется.
"""
import asyncio
import hmac
import logging
import random
import re
import secrets
import time
from typing import Awaitable, Callable

log = logging.getLogger("party")

SEATS = {"soccer": 2, "drawduel": 6}  # игра → сколько мест в комнате
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # без похожих O/0, I/1
MAX_ROOMS = 1000
WAIT_TTL = 20 * 60  # сек жизни комнаты, где ещё не начали
OVER_TTL = 10 * 60
OFFLINE_DROP = 40  # сек без связи → место освобождается
RATE, BURST = 60, 120  # сообщений в секунду от одного игрока

CHOOSE, DRAW, SHOW = 16, 75, 6  # сек: выбор слова, рисование, показ ответа
WORD_RE = re.compile(r"^[а-яё][а-яё -]{0,22}[а-яё]$")
INK_RE = re.compile(r"^#[0-9a-f]{6}$")
MAX_INK = 40_000  # точек в одном рисунке


def fold(s: str) -> str:
    return re.sub(r"[^а-я]", "", s.lower().replace("ё", "е"))


def near(a: str, b: str) -> bool:
    """Одна опечатка: лишняя, пропущенная или не та буква."""
    if a == b or abs(len(a) - len(b)) > 1 or len(b) < 4:
        return False
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    return a[i + 1:] == b[i + 1:] or a[i + 1:] == b[i:] or a[i:] == b[i + 1:]


class Seat:
    def __init__(self, uid: int, name: str):
        self.uid = uid
        self.name = name
        self.token = secrets.token_hex(12)
        self.conn = None
        self.offline_since: float | None = None
        self.left = False
        self.score = 0

    @property
    def here(self) -> bool:
        return not self.left


class Room:
    def __init__(self, code: str, game: str, quick: bool = False):
        self.code = code
        self.game = game
        self.quick = quick
        self.seats: list[Seat] = []
        self.host = 0  # ведущий: начинает игру, в футболе считает матч
        self.again: set[int] = set()  # кто согласен на реванш
        self.phase = "wait"  # wait → play → over
        self.created = self.touched = time.time()
        self.timer: asyncio.Task | None = None
        # рисование
        self.queue: list[int] = []  # кто рисует дальше
        self.total = self.round = 0
        self.drawer = -1
        self.stage = ""  # choose → draw → show
        self.until = 0.0
        self.began = 0.0
        self.word = ""
        self.opened: set[int] = set()  # какие буквы подсказаны
        self.guessed: list[int] = []
        self.ink: list[dict] = []
        self.ink_size = 0

    def active(self) -> list[int]:
        return [i for i, s in enumerate(self.seats) if s.here]


class Party:
    def __init__(self, nick: Callable[[int], str | None], link: Callable[[str], str | None]):
        self.nick = nick
        self.link = link
        self.rooms: dict[str, Room] = {}

    # ===== вход =====

    async def handle(self, conn, m: dict) -> None:
        if not self.allowed(conn):
            return
        kind, room, me = m.get("t"), conn.party, conn.seat
        if kind == "p_resume":
            await self.on_resume(conn, str(m.get("code", "")).upper(), str(m.get("token", "")))
        elif kind == "p_create":
            await self.on_create(conn, m.get("game"))
        elif kind == "p_quick":
            await self.on_quick(conn, m.get("game"))
        elif kind == "p_join":
            await self.on_join(conn, str(m.get("code", "")).strip().upper(), m.get("game"))
        elif not room:
            return
        elif kind == "p_leave":
            await self.leave(room, me)
        elif kind == "p_start":
            await self.on_start(room, me)
        elif kind == "p_again" and room.phase == "over":
            room.again.add(me)
            if len(room.active()) >= 2 and room.again.issuperset(room.active()):
                await self.start(room)
            else:
                await self.state(room)
        elif kind == "p_send" and room.game == "soccer" and room.phase == "play":
            await self.cast(room, {"t": "p_msg", "by": me, "d": m.get("d")}, skip=me)
        elif kind == "p_over" and room.game == "soccer" and room.phase == "play" and me == room.host:
            room.phase, room.touched = "over", time.time()
            await self.state(room)
        elif room.game == "drawduel" and room.phase == "play":
            if kind == "d_word":
                await self.on_word(room, me, str(m.get("word", "")))
            elif kind == "d_ink":
                await self.on_ink(room, me, m.get("d"))
            elif kind == "d_guess":
                await self.on_guess(room, me, str(m.get("text", "")))

    @staticmethod
    def allowed(conn) -> bool:
        now = time.monotonic()
        conn.budget = min(BURST, conn.budget + (now - conn.budget_at) * RATE)
        conn.budget_at = now
        if conn.budget < 1:
            return False
        conn.budget -= 1
        return True

    def name(self, conn) -> str:
        return self.nick(conn.uid) or conn.name or "Игрок"

    async def new_room(self, conn, game, quick: bool = False) -> Room | None:
        if game not in SEATS:
            return None
        await self.quit(conn)
        if len(self.rooms) >= MAX_ROOMS:
            await conn.send({"t": "p_error", "code": "busy"})
            return None
        code = "".join(random.choices(CODE_ALPHABET, k=6))
        while code in self.rooms:
            code = "".join(random.choices(CODE_ALPHABET, k=6))
        room = self.rooms[code] = Room(code, game, quick)
        self.sit(conn, room)
        return room

    def sit(self, conn, room: Room) -> None:
        seat = Seat(conn.uid, self.name(conn))
        idx = next((i for i, s in enumerate(room.seats) if s.left), len(room.seats))  # сначала освободившиеся места
        room.seats[idx:idx + 1] = [seat]
        self.attach(conn, room, idx)

    def attach(self, conn, room: Room, idx: int) -> None:
        seat = room.seats[idx]
        old = seat.conn
        if old and old is not conn:
            old.party = None
            asyncio.get_running_loop().create_task(old.send({"t": "p_closed", "reason": "elsewhere"}))
        seat.conn, seat.offline_since = conn, None
        conn.party, conn.seat = room, idx
        room.touched = time.time()

    async def on_create(self, conn, game) -> None:
        room = await self.new_room(conn, game)
        if room:
            await self.state(room)

    async def on_quick(self, conn, game) -> None:
        for room in self.rooms.values():
            if room.quick and room.game == game and room.phase == "wait" and room is not conn.party \
                    and any(s.here and s.conn for s in room.seats) and all(s.uid != conn.uid for s in room.seats if s.here):
                await self.quit(conn)
                self.sit(conn, room)
                await self.start(room)
                return
        if conn.party and conn.party.quick and conn.party.phase == "wait" and conn.party.game == game:
            return
        room = await self.new_room(conn, game, quick=True)
        if room:
            await self.state(room)

    async def on_join(self, conn, code: str, game) -> None:
        room = self.rooms.get(code)
        if not room or (game and room.game != game):
            await conn.send({"t": "p_error", "code": "notfound"})
            return
        for idx, seat in enumerate(room.seats):  # снова открыл ту же ссылку
            if seat.here and seat.uid == conn.uid:
                if conn.party is not room:
                    await self.quit(conn)
                self.attach(conn, room, idx)
                await self.state(room)
                await self.catch_up(room, idx)
                return
        if room.phase == "play" or len(room.active()) >= SEATS[room.game]:
            await conn.send({"t": "p_error", "code": "started" if room.phase == "play" else "full"})
            return
        await self.quit(conn)
        self.sit(conn, room)
        if room.game == "soccer" and len(room.active()) == 2:
            await self.start(room)
        else:
            await self.state(room)

    async def on_resume(self, conn, code: str, token: str) -> None:
        room = self.rooms.get(code)
        for idx, seat in enumerate(room.seats if room else []):
            if seat.here and seat.uid == conn.uid and hmac.compare_digest(seat.token.encode(), token.encode()):
                self.attach(conn, room, idx)
                await self.state(room)
                await self.catch_up(room, idx)
                return
        await conn.send({"t": "p_closed", "reason": "gone"})

    async def on_start(self, room: Room, me: int) -> None:
        if room.phase != "play" and me == room.host and len(room.active()) >= 2:
            await self.start(room)

    async def start(self, room: Room) -> None:
        room.phase = "play"
        room.touched = time.time()
        room.again.clear()
        for s in room.seats:
            s.score = 0
        if room.game == "drawduel":
            who = room.active()
            laps = 3 if len(who) == 2 else 2 if len(who) <= 4 else 1
            room.queue = who * laps
            room.total, room.round = len(room.queue), 0
        await self.state(room)
        if room.game == "drawduel":
            await self.next_round(room)

    # ===== выход и потеря связи =====

    async def quit(self, conn) -> None:
        if conn.party:
            await self.leave(conn.party, conn.seat)

    async def leave(self, room: Room, idx: int) -> None:
        seat = room.seats[idx]
        if seat.conn:
            seat.conn.party = None
            seat.conn = None
        seat.left = True
        room.again.discard(idx)
        who = room.active()
        if not who:
            self.drop(room)
            return
        if room.host == idx:
            room.host = who[0]
        if room.phase == "play" and len(who) < 2:
            self.stop_timer(room)
            room.phase, room.stage, room.touched = "over", "", time.time()
        await self.state(room, gone=idx)
        if room.phase == "play" and room.game == "drawduel":
            if idx == room.drawer and room.stage in ("choose", "draw"):
                await self.end_round(room, "left")
            else:
                await self.check_all(room)

    async def disconnected(self, conn) -> None:
        room = conn.party
        if room and room.seats[conn.seat].conn is conn:
            seat = room.seats[conn.seat]
            seat.conn, seat.offline_since = None, time.time()
            await self.state(room)

    def drop(self, room: Room) -> None:
        self.stop_timer(room)
        self.rooms.pop(room.code, None)

    async def sweep(self) -> None:
        """Вызывается сервером раз в 10 секунд."""
        now = time.time()
        for room in list(self.rooms.values()):
            for idx, s in enumerate(list(room.seats)):
                if s.here and not s.conn and s.offline_since and now - s.offline_since > (300 if room.phase == "wait" else OFFLINE_DROP):
                    await self.leave(room, idx)
            ttl = {"wait": WAIT_TTL, "over": OVER_TTL}.get(room.phase)
            if ttl and now - room.touched > ttl and room.code in self.rooms:
                await self.cast(room, {"t": "p_closed", "reason": "expired"})
                for s in room.seats:
                    if s.conn:
                        s.conn.party = None
                self.drop(room)

    # ===== рассылка =====

    async def tell(self, room: Room, idx: int, data: dict) -> None:
        conn = room.seats[idx].conn
        if conn:
            await conn.send(data)

    async def cast(self, room: Room, data: dict, skip: int = -1) -> None:
        for i, s in enumerate(list(room.seats)):
            if i != skip and s.conn:
                await s.conn.send(data)

    async def state(self, room: Room, gone: int | None = None) -> None:
        base = {
            "t": "p_room", "code": room.code, "game": room.game, "phase": room.phase, "quick": room.quick,
            "host": room.host, "max": SEATS[room.game], "link": self.link(room.code), "gone": gone, "again": sorted(room.again),
            "players": [{"i": i, "name": s.name, "on": s.conn is not None, "left": s.left, "score": s.score} for i, s in enumerate(room.seats)],
        }
        for i, s in enumerate(list(room.seats)):
            if s.conn:
                await s.conn.send({**base, "you": i, "token": s.token})

    # ===== рисование =====

    def stop_timer(self, room: Room) -> None:
        if room.timer and room.timer is not asyncio.current_task():
            room.timer.cancel()
        room.timer = None

    def after(self, room: Room, sec: float, fn: Callable[[], Awaitable[None]]) -> None:
        self.stop_timer(room)

        async def run() -> None:
            await asyncio.sleep(sec)
            try:
                await fn()
            except Exception:
                log.exception("комната %s", room.code)

        room.timer = asyncio.get_running_loop().create_task(run())

    async def next_round(self, room: Room) -> None:
        while room.queue and room.seats[room.queue[0]].left:
            room.queue.pop(0)
            room.total -= 1
        if not room.queue or len(room.active()) < 2:
            self.stop_timer(room)
            room.phase, room.stage, room.touched = "over", "", time.time()
            await self.state(room)
            return
        room.drawer = room.queue.pop(0)
        room.round += 1
        room.stage, room.word, room.guessed, room.ink, room.ink_size, room.opened = "choose", "", [], [], 0, set()
        room.until = time.time() + CHOOSE
        await self.cast(room, self.turn_msg(room))
        self.after(room, CHOOSE, lambda: self.end_round(room, "skip"))

    def turn_msg(self, room: Room) -> dict:
        return {"t": "d_turn", "drawer": room.drawer, "n": room.round, "total": room.total, "left": round(room.until - time.time(), 1)}

    def mask(self, room: Room) -> str:
        return "".join(c if i in room.opened or not c.isalpha() else "_" for i, c in enumerate(room.word))

    def draw_msg(self, room: Room, idx: int) -> dict:
        knows = idx == room.drawer or idx in room.guessed
        return {"t": "d_draw", "drawer": room.drawer, "word": room.word if knows else self.mask(room), "knows": knows,
                "left": round(room.until - time.time(), 1), "time": DRAW, "n": room.round, "total": room.total}

    async def on_word(self, room: Room, me: int, word: str) -> None:
        word = word.strip().lower()
        if room.stage != "choose" or me != room.drawer or not WORD_RE.match(word):
            return
        room.word, room.stage, room.began, room.until = word, "draw", time.time(), time.time() + DRAW
        for i in room.active():
            await self.tell(room, i, self.draw_msg(room, i))
        self.after(room, DRAW * 0.45, lambda: self.hint(room, 1))

    async def hint(self, room: Room, step: int) -> None:
        if room.stage != "draw":
            return
        letters = [i for i, c in enumerate(room.word) if c.isalpha() and i not in room.opened]
        if len(letters) > 2:
            room.opened.add(random.choice(letters))
            for i in room.active():
                if i != room.drawer and i not in room.guessed:
                    await self.tell(room, i, {"t": "d_mask", "word": self.mask(room)})
        rest = room.until - time.time()
        if step == 1 and len(room.word) > 4:
            self.after(room, rest * 0.5, lambda: self.hint(room, 2))
        else:
            self.after(room, rest, lambda: self.end_round(room, "time"))

    async def on_ink(self, room: Room, me: int, d) -> None:
        if room.stage != "draw" or me != room.drawer or not isinstance(d, dict):
            return
        kind = d.get("k")
        if kind == "line":
            p = d.get("p")
            if not (isinstance(p, list) and 2 <= len(p) <= 1200 and len(p) % 2 == 0 and all(isinstance(v, (int, float)) and -1 <= v <= 2 for v in p)):
                return
            if not (isinstance(d.get("n"), int) and 0 <= d["n"] < 2000 and isinstance(d.get("w"), (int, float)) and 0 < d["w"] < 0.2 and INK_RE.match(str(d.get("c")))):
                return
            room.ink_size += len(p)
            if room.ink_size > MAX_INK:
                return
            d = {"k": "line", "n": d["n"], "c": d["c"], "w": d["w"], "p": p}
            room.ink.append(d)
        elif kind == "undo":
            d = {"k": "undo"}
            room.ink.append(d)
        elif kind == "clear":
            d = {"k": "clear"}
            room.ink = []
        else:
            return
        await self.cast(room, {"t": "d_ink", "d": d}, skip=me)

    async def on_guess(self, room: Room, me: int, text: str) -> None:
        text = " ".join(text.split())[:28]
        if room.stage != "draw" or me == room.drawer or me in room.guessed or not text:
            return
        said, word = fold(text), fold(room.word)
        if said != word:
            await self.cast(room, {"t": "d_chat", "i": me, "text": text})
            if near(said, word):
                await self.tell(room, me, {"t": "d_near", "text": text})
            return
        rest = max(0.0, room.until - time.time()) / DRAW
        pts = 5 + round(rest * 10) + (2 if not room.guessed else 0)  # первому и быстрому больше
        room.guessed.append(me)
        room.seats[me].score += pts
        room.seats[room.drawer].score += 4
        await self.cast(room, {"t": "d_ok", "i": me, "pts": pts, "scores": [s.score for s in room.seats]})
        await self.tell(room, me, {"t": "d_mask", "word": room.word, "knows": True})
        await self.check_all(room)

    async def check_all(self, room: Room) -> None:
        if room.stage == "draw" and all(i == room.drawer or i in room.guessed for i in room.active()):
            await self.end_round(room, "all")

    async def end_round(self, room: Room, why: str) -> None:
        if room.stage not in ("choose", "draw"):
            return
        room.stage, room.until = "show", time.time() + SHOW
        await self.cast(room, {"t": "d_end", "why": why, "word": room.word, "drawer": room.drawer, "guessed": room.guessed,
                               "scores": [s.score for s in room.seats], "last": not room.queue})
        self.after(room, SHOW if room.word else 3, lambda: self.next_round(room))

    async def catch_up(self, room: Room, idx: int) -> None:
        """Вернувшемуся игроку: на чём сейчас игра и что уже нарисовано."""
        if room.game != "drawduel" or room.phase != "play":
            return
        if room.stage == "choose":
            await self.tell(room, idx, self.turn_msg(room))
        elif room.stage == "draw":
            await self.tell(room, idx, self.draw_msg(room, idx))
            await self.tell(room, idx, {"t": "d_all", "list": list(room.ink)})

    def invite(self, code: str) -> tuple[str, str] | None:
        """Для бота: кто зовёт и в какую игру, если в комнату ещё можно войти."""
        room = self.rooms.get(code.upper())
        if not room or room.phase == "play" or not room.active() or len(room.active()) >= SEATS[room.game]:
            return None
        return room.seats[room.host].name, room.game
