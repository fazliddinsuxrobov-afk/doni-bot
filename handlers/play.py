"""Игровой движок: показывает вопросы, принимает ответы, считает очки.

Вся игра живёт в одном сообщении: оно редактируется от вопроса к вопросу.
Сессии хранятся в памяти: после перезапуска бота незаконченные игры пропадут,
а очки (они пишутся в базу в конце игры) останутся.
"""
import random
import time
from dataclasses import dataclass, field

from aiogram import Router
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup
from aiogram.utils.keyboard import InlineKeyboardBuilder

import db
from callbacks import AnswerCb, NextCb, StopCb
from games.base import Game, Question
from keyboards import finish_kb, main_menu
from utils import esc, show

router = Router(name="play")


@dataclass
class Session:
    sid: int
    game: Game
    mode: str | None
    questions: list[Question]
    n: int = 0               # номер текущего вопроса
    score: int = 0
    streak: int = 0          # правильных подряд сейчас
    best_streak: int = 0
    answered: bool = False   # на текущий вопрос уже ответили
    mistakes: list[Question] = field(default_factory=list)
    started: float = field(default_factory=time.monotonic)

    @property
    def title(self) -> str:
        if self.mode and self.mode in self.game.modes:
            return f"{self.game.title} · {self.game.modes[self.mode]}"
        return self.game.title


sessions: dict[int, Session] = {}  # user_id -> текущая игра


# ---------- отрисовка ----------

def render_question(s: Session, note: str = "") -> str:
    q = s.questions[s.n]
    status = f"Savol {s.n + 1}/{len(s.questions)}  ·  ⭐ {s.score}"
    if s.streak >= 2:
        status += f"  ·  🔥 {s.streak}"
    parts = [note, ""] if note else []  # note: итог прошлого вопроса
    parts += [f"<b>{esc(s.title)}</b>", status, "", f"<b>{esc(q.text)}</b>"]
    return "\n".join(parts)


def options_kb(s: Session) -> InlineKeyboardMarkup:
    q = s.questions[s.n]
    b = InlineKeyboardBuilder()
    for i, option in enumerate(q.options):
        b.button(text=option, callback_data=AnswerCb(sid=s.sid, n=s.n, i=i))
    # короткие варианты по два в ряд, длинные по одному, чтобы текст не обрезался
    b.adjust(2 if max(map(len, q.options)) <= 16 else 1)
    b.row(InlineKeyboardButton(text="⏹ Tugatish", callback_data=StopCb(sid=s.sid).pack()))
    return b.as_markup()


def comment(pct: int) -> str:
    if pct == 100:
        return "Mukammal! Siz haqiqiy bilimdonsiz! 🏆"
    if pct >= 80:
        return "Ajoyib natija! 👏"
    if pct >= 60:
        return "Yaxshi! Yana ozgina harakat 💪"
    if pct >= 40:
        return "Yomon emas, lekin bundan yaxshiroq qila olasiz 🙂"
    return "Hechqisi yo'q: har bir xato — yangi bilim! 📚"


def fmt_time(seconds: float) -> str:
    m, s = divmod(round(seconds), 60)
    return f"{m} daqiqa {s} soniya" if m else f"{s} soniya"


def trim(text: str, limit: int = 160) -> str:
    return text if len(text) <= limit else text[: limit - 1] + "…"


# ---------- ход игры ----------

async def start_game(cb: CallbackQuery, game: Game, mode: str | None, new: bool = False) -> None:
    s = Session(
        sid=random.randint(1, 999_999),
        game=game,
        mode=mode,
        questions=game.make(cb.from_user.id, mode),
    )
    sessions[cb.from_user.id] = s
    await show(cb, render_question(s), options_kb(s), new=new)


def step(s: Session) -> bool:
    """Переходит к следующему вопросу. True, если вопросы кончились."""
    s.n += 1
    s.answered = False
    return s.n >= len(s.questions)


async def finish(cb: CallbackQuery, s: Session, note: str = "") -> None:
    sessions.pop(cb.from_user.id, None)
    total = min(len(s.questions), s.n + int(s.answered))  # при досрочном выходе считаем только отвеченные
    if total == 0:
        await show(cb, "⏹ O'yin to'xtatildi.\n\n🎮 <b>O'yinni tanlang</b>", main_menu())
        return

    elapsed = time.monotonic() - s.started
    best_before = await db.save_result(cb.from_user.id, cb.from_user.full_name, s.game.key, s.score, total)
    pct = round(100 * s.score / total)

    lines = [note, ""] if note else []
    lines += [
        "🏁 <b>O'yin tugadi!</b>",
        esc(s.title),
        "",
        f"Natija: <b>{s.score}/{total}</b> ({pct}%)",
        comment(pct),
    ]
    if s.best_streak >= 3:
        lines.append(f"🔥 Eng uzun seriya: {s.best_streak} ta ketma-ket")
    if s.game.timed:
        lines.append(f"⏱ Vaqt: {fmt_time(elapsed)} (o'rtacha {elapsed / total:.1f} soniya)")
    if s.score > best_before:
        lines.append("🏆 <b>Yangi rekord!</b>")
    else:
        lines.append(f"🏆 Rekordingiz: {best_before}")
    if s.mistakes:
        lines += ["", "📚 <b>Eslab qoling:</b>"]
        lines += [f"• {esc(trim(q.review or q.options[q.correct]))}" for q in s.mistakes[:10]]

    await show(cb, "\n".join(lines), finish_kb(s.game, s.mode))


# ---------- кнопки ----------

@router.callback_query(AnswerCb.filter())
async def on_answer(cb: CallbackQuery, callback_data: AnswerCb) -> None:
    s = sessions.get(cb.from_user.id)
    if not s or s.sid != callback_data.sid or s.n != callback_data.n or s.answered:
        await cb.answer("Bu tugma eskirgan 🙂")
        return

    # состояние меняем до первого await, чтобы двойное нажатие не засчиталось дважды
    s.answered = True
    q = s.questions[s.n]
    ok = callback_data.i == q.correct
    if ok:
        s.score += 1
        s.streak += 1
        s.best_streak = max(s.best_streak, s.streak)
    else:
        s.streak = 0
        s.mistakes.append(q)

    right = esc(q.options[q.correct])
    verdict = "✅ <b>To'g'ri!</b>" if ok else f"❌ <b>Noto'g'ri.</b> To'g'ri javob: <b>{right}</b>"

    if q.fact:
        # показываем пояснение и ждём кнопку «дальше»
        await cb.answer("✅ To'g'ri!" if ok else "❌ Noto'g'ri")
        last = s.n + 1 == len(s.questions)
        b = InlineKeyboardBuilder()
        b.button(
            text="Natijani ko'rish 🏁" if last else "Keyingi savol ➡️",
            callback_data=NextCb(sid=s.sid, n=s.n),
        )
        await show(cb, f"{render_question(s)}\n\n{verdict}\n\n{esc(q.fact)}", b.as_markup())
        return

    # без пояснения сразу следующий вопрос, итог прошлого пишем сверху
    done = step(s)
    await cb.answer("✅ To'g'ri!" if ok else "❌ Noto'g'ri")
    if done:
        await finish(cb, s, note=verdict)
    else:
        await show(cb, render_question(s, note=verdict), options_kb(s))


@router.callback_query(NextCb.filter())
async def on_next(cb: CallbackQuery, callback_data: NextCb) -> None:
    s = sessions.get(cb.from_user.id)
    if not s or s.sid != callback_data.sid or s.n != callback_data.n or not s.answered:
        await cb.answer()
        return
    done = step(s)
    await cb.answer()
    if done:
        await finish(cb, s)
    else:
        await show(cb, render_question(s), options_kb(s))


@router.callback_query(StopCb.filter())
async def on_stop(cb: CallbackQuery, callback_data: StopCb) -> None:
    s = sessions.get(cb.from_user.id)
    if not s or s.sid != callback_data.sid:
        await cb.answer("Bu tugma eskirgan 🙂")
        return
    sessions.pop(cb.from_user.id, None)
    await cb.answer("O'yin to'xtatildi")
    await finish(cb, s)
