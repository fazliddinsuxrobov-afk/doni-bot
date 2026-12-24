"""Бот «Игротека»: новогодний сборник игр в мини-аппе и онлайн-игры с друзьями."""
import asyncio
import logging
import os
import sys
from html import escape
from pathlib import Path
from urllib.parse import urlencode, urlsplit, urlunsplit

from aiogram import Bot, Dispatcher, F
from aiogram.exceptions import TelegramAPIError
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.types import (
    BotCommand,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    MenuButtonWebApp,
    Message,
    WebAppInfo,
)
from dotenv import load_dotenv

from game_server import GameServer

load_dotenv()

TOKEN = os.getenv("BOT_TOKEN")
WEBAPP_URL = os.getenv("WEBAPP_URL", "").strip()
GAME_HOST = os.getenv("GAME_HOST", "127.0.0.1")
GAME_PORT = int(os.getenv("GAME_PORT", "8080"))
if not TOKEN:
    sys.exit("BOT_TOKEN не найден. Создай .env по примеру .env.example")
if not WEBAPP_URL.startswith("https://"):
    sys.exit("WEBAPP_URL не задан или не https://. Телеграм открывает мини-аппы только по https.")

dp = Dispatcher()
game = GameServer(TOKEN, Path(__file__).parent / "game.db")


def app_url(page: str = "", **params: str) -> str:
    """WEBAPP_URL с параметрами, например ?room=ABC123. page — страница внутри, например top/."""
    if not params and not page:
        return WEBAPP_URL
    parts = urlsplit(WEBAPP_URL)
    if page:
        parts = parts._replace(path=parts.path.rstrip("/") + "/" + page)
    query = "&".join(filter(None, [parts.query, urlencode(params)]))
    return urlunsplit(parts._replace(query=query))


def play_kb(text: str = "🎄 Играть", **params: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=text, web_app=WebAppInfo(url=app_url(**params)))],
    ])


@dp.message(CommandStart(deep_link=True, magic=F.args.regexp(r"^r_[A-Za-z0-9]{6}$")))
async def cmd_start_invite(message: Message, command: CommandObject) -> None:
    """Друг перешёл по ссылке-приглашению t.me/<бот>?start=r_КОД."""
    code = command.args[2:].upper()
    owner = game.room_owner_name(code)
    if owner is None:
        await message.answer(
            "😕 Эта игра уже началась или закончилась.\n"
            "Попроси друга прислать новое приглашение — или сыграй с ботом 👇",
            reply_markup=play_kb(),
        )
        return
    await message.answer(
        f"⚓️ <b>{escape(owner)}</b> зовёт тебя сыграть в новогодний <b>Морской бой</b>!\n\n"
        "Жми на кнопку — и сразу попадёшь в игру 👇",
        reply_markup=play_kb("⚔️ Принять вызов", room=code),
    )


@dp.message(CommandStart(deep_link=True, magic=F.args.regexp(r"^f_[A-Za-z0-9]{10}$")))
async def cmd_start_friend(message: Message, command: CommandObject) -> None:
    """Личная ссылка «добавить в друзья»: t.me/<бот>?start=f_КОД."""
    me = message.from_user
    status, owner = await game.join_friend(command.args[2:].upper(), {"id": me.id, "first_name": me.first_name, "username": me.username})
    text = {
        "ok": f"🤝 Вы с <b>{escape(owner)}</b> теперь друзья!\n\nСравнивайте рекорды в рейтинге и зовите друг друга в игры 👇",
        "already": f"Вы с <b>{escape(owner)}</b> уже друзья 🤝",
        "self": "Это твоя собственная ссылка. Отправь её другу: он откроет, и вы сразу окажетесь в друзьях.",
        "gone": "Эта ссылка больше не работает. Попроси друга прислать новую 👇",
    }[status]
    rows = play_kb().inline_keyboard
    if status != "gone":
        rows = play_kb("🏆 Открыть рейтинг", page="top/", friends="1").inline_keyboard + rows
    await message.answer(text, reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))


PARTY = {"soccer": ("футбол 1 на 1", "Выйти на поле"), "drawduel": ("«Рисуй и угадывай»", "Рисовать"),
         "chess": ("шахматы", "Сесть за доску"), "rps": ("«Камень, ножницы, бумага»", "Принять вызов")}


@dp.message(CommandStart(deep_link=True, magic=F.args.regexp(r"^p_[A-Za-z0-9]{6}$")))
async def cmd_start_party(message: Message, command: CommandObject) -> None:
    """Приглашение в онлайн-игру из party.py: t.me/<бот>?start=p_КОД."""
    code = command.args[2:].upper()
    found = game.party.invite(code)
    if found is None:
        await message.answer(
            "Эта игра уже началась или закончилась. Попроси друга прислать новое приглашение 👇",
            reply_markup=play_kb(),
        )
        return
    owner, game_id = found
    what, button = PARTY[game_id]
    await message.answer(
        f"🎄 <b>{escape(owner)}</b> зовёт тебя сыграть в {what}!",
        reply_markup=play_kb(button, party=code, game=game_id),
    )


@dp.message(CommandStart())
async def cmd_start(message: Message) -> None:
    await message.answer(
        f"Привет, <b>{escape(message.from_user.full_name)}</b>! 🎄\n\n"
        "Это <b>Игротека</b> — новогодний сборник игр 🎮\n\n"
        "👥 С друзьями онлайн: 🚢 <b>Морской бой</b>, ⚽ <b>Футбол 1 на 1</b>, "
        "♟ <b>Шахматы</b>, 🎨 <b>Рисуй и угадывай</b>, ✊ <b>Камень, ножницы, бумага</b>\n"
        "🧩 Для себя: ёлочные шары, защита ёлки, пазлы, судоку и другие\n"
        "🎉 Для компании: «Объясни слово», «Кто я?», «Нарисуй за 30 секунд»\n"
        "🏆 Рекорды и победы онлайн идут в общий рейтинг\n\n"
        "Жми на кнопку, чтобы начать 👇",
        reply_markup=play_kb(),
    )


@dp.message(Command("help"))
async def cmd_help(message: Message) -> None:
    await message.answer(
        "ℹ️ Открой <b>Игротеку</b> кнопкой ниже и выбери игру. Правила — внутри каждой игры.\n\n"
        "🚢 <b>Морской бой</b>\n"
        "• Поле 10×10, у каждого 10 кораблей: один 4-палубный, два 3-палубных, три 2-палубных, четыре 1-палубных.\n"
        "• Корабли не касаются друг друга — даже углами.\n"
        "• Ходы по очереди. Попал — стреляешь ещё раз.\n"
        "• Побеждает тот, кто первым потопит весь флот соперника!\n\n"
        "👥 <b>Онлайн:</b> «Играть онлайн» → придумай ник → добавь друзей по нику и вызывай на бой. "
        "Можно и со случайным соперником.",
        reply_markup=play_kb(),
    )


@dp.message(F.chat.type == "private")
async def fallback(message: Message) -> None:
    await message.answer("Чтобы играть, жми на кнопку 👇", reply_markup=play_kb())


async def main() -> None:
    bot = Bot(token=TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    game.bot_username = (await bot.get_me()).username

    async def notify(user_id: int, text: str, button: str | None, params: dict | None) -> None:
        """Сообщение игроку от бота (заявка в друзья, вызов на бой), когда он не в игре."""
        kb = play_kb(button, **(params or {})) if button else None
        try:
            await bot.send_message(user_id, text, reply_markup=kb)
        except TelegramAPIError as e:  # игрок не запускал бота или заблокировал его
            logging.info("Не удалось написать %s: %s", user_id, e)

    game.notify = notify
    runner = await game.start(GAME_HOST, GAME_PORT)

    await bot.set_my_commands([
        BotCommand(command="start", description="Начать игру"),
        BotCommand(command="help", description="Правила"),
    ])
    # кнопка «Играть» слева от поля ввода — сразу открывает мини-апп
    await bot.set_chat_menu_button(
        menu_button=MenuButtonWebApp(text="Играть", web_app=WebAppInfo(url=WEBAPP_URL)),
    )
    try:
        await dp.start_polling(bot)
    finally:
        await runner.cleanup()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())
