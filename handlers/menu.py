"""Команды и меню: /start, выбор игры, рейтинг, профиль, помощь."""
from aiogram import F, Router
from aiogram.filters import Command, CommandStart
from aiogram.types import CallbackQuery, Message, User

import db
from callbacks import GameCb, MenuCb
from games import GAMES
from games.base import Game
from handlers.play import start_game
from keyboards import back_kb, intro_kb, main_menu
from utils import esc, show

router = Router(name="menu")

MENU_TEXT = (
    "🎮 <b>O'yinni tanlang</b>\n\n"
    "Har bir o'yin — 10 ta savol. To'g'ri javoblar umumiy reytingdagi ballingizga qo'shiladi."
)


def welcome_text(name: str) -> str:
    return (
        f"Salom, <b>{esc(name)}</b>! 👋\n\n"
        "Bu — <b>Bilimdon</b> bot: o'ynab turib yangi narsalarni o'rganasiz. "
        "Sizni tarix, geografiya, ingliz tili, og'zaki hisob va qiziqarli faktlar kutmoqda.\n\n"
        "O'yinni tanlang 👇"
    )


def intro_text(game: Game) -> str:
    action = "Rejimni tanlang 👇" if game.modes else "Tayyormisiz? 👇"
    return f"<b>{esc(game.title)}</b>\n\n{esc(game.about)}\n\n{action}"


def help_text() -> str:
    lines = [
        "ℹ️ <b>Qanday o'ynaladi?</b>",
        "",
        "O'yinni tanlang va javob tugmasini bosing. Har bir o'yin 10 ta savoldan iborat. "
        "Ko'p o'yinlarda javobdan keyin qisqa izoh chiqadi, oxirida esa xatolaringiz ro'yxati "
        "ko'rsatiladi: ularni eslab qoling!",
        "",
    ]
    lines += [f"<b>{esc(g.title)}</b> — {esc(g.about)}\n" for g in GAMES.values()]
    lines += [
        "<b>Buyruqlar:</b>",
        "/menu — o'yinlar menyusi",
        "/top — eng bilimdonlar reytingi",
        "/profil — mening natijalarim",
        "/help — yordam",
    ]
    return "\n".join(lines)


async def top_text(user_id: int) -> str:
    rows = await db.top(10)
    if not rows:
        return "🏆 <b>Reyting</b>\n\nHali hech kim o'ynamadi. Birinchi bo'ling! 🚀"
    medals = ["🥇", "🥈", "🥉"]
    lines = ["🏆 <b>Eng bilimdonlar</b>", "<i>jami to'g'ri javoblar bo'yicha</i>", ""]
    for i, (uid, name, points) in enumerate(rows):
        place = medals[i] if i < 3 else f"{i + 1}."
        me = "  ← siz" if uid == user_id else ""
        lines.append(f"{place} {esc(name)} — <b>{points}</b>{me}")
    rank, points = await db.rank(user_id)
    if rank and rank > len(rows):
        lines += ["", f"Sizning o'rningiz: {rank} ({points} ball)"]
    return "\n".join(lines)


async def profile_text(user: User) -> str:
    stats = await db.profile(user.id)
    if not stats:
        return f"👤 <b>{esc(user.full_name)}</b>\n\nHali birorta ham o'yin o'ynamadingiz. Boshlaymizmi? 🙂"
    rank, points = await db.rank(user.id)
    lines = [
        f"👤 <b>{esc(user.full_name)}</b>",
        "",
        f"⭐ Jami ball: <b>{points}</b>",
        f"🎮 O'yinlar soni: {sum(r['played'] for r in stats.values())}",
        f"🏆 Reytingdagi o'rin: {rank}",
        "",
    ]
    for key, game in GAMES.items():
        r = stats.get(key)
        if r is None:
            continue
        accuracy = round(100 * r["correct"] / r["answered"]) if r["answered"] else 0
        lines.append(f"{game.title}: {r['played']} marta · rekord {r['best']} · aniqlik {accuracy}%")
    return "\n".join(lines)


# ---------- команды ----------

@router.message(CommandStart())
async def cmd_start(message: Message) -> None:
    await message.answer(welcome_text(message.from_user.full_name), reply_markup=main_menu())


@router.message(Command("menu"))
async def cmd_menu(message: Message) -> None:
    await message.answer(MENU_TEXT, reply_markup=main_menu())


@router.message(Command("top"))
async def cmd_top(message: Message) -> None:
    await message.answer(await top_text(message.from_user.id), reply_markup=back_kb())


@router.message(Command("profil", "profile"))
async def cmd_profile(message: Message) -> None:
    await message.answer(await profile_text(message.from_user), reply_markup=back_kb())


@router.message(Command("help", "yordam"))
async def cmd_help(message: Message) -> None:
    await message.answer(help_text(), reply_markup=back_kb())


# ---------- кнопки меню ----------

@router.callback_query(MenuCb.filter())
async def on_menu(cb: CallbackQuery, callback_data: MenuCb) -> None:
    await cb.answer()
    match callback_data.action:
        case "top":
            text, kb = await top_text(cb.from_user.id), back_kb()
        case "profile":
            text, kb = await profile_text(cb.from_user), back_kb()
        case "help":
            text, kb = help_text(), back_kb()
        case _:
            text, kb = MENU_TEXT, main_menu()
    await show(cb, text, kb, new=bool(callback_data.new))


@router.callback_query(GameCb.filter())
async def on_game(cb: CallbackQuery, callback_data: GameCb) -> None:
    await cb.answer()
    game = GAMES.get(callback_data.key)
    if game is None:
        return
    mode = callback_data.mode or None
    mode_ok = mode in game.modes if game.modes else True
    if callback_data.go and mode_ok:
        await start_game(cb, game, mode, new=bool(callback_data.new))
    else:
        await show(cb, intro_text(game), intro_kb(game))


# ---------- всё остальное в личке ----------

@router.message(F.chat.type == "private")
async def fallback(message: Message) -> None:
    await message.answer("O'ynash uchun o'yinni tanlang 👇", reply_markup=main_menu())
