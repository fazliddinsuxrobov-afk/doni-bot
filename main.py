"""Бот открывает мини-приложение «Морской бой» (новогодняя версия)."""
import asyncio
import logging
import os
import sys
from html import escape

from aiogram import Bot, Dispatcher, F
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import Command, CommandStart
from aiogram.types import (
    BotCommand,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    MenuButtonWebApp,
    Message,
    WebAppInfo,
)
from dotenv import load_dotenv

load_dotenv()

TOKEN = os.getenv("BOT_TOKEN")
WEBAPP_URL = os.getenv("WEBAPP_URL", "").strip()
if not TOKEN:
    sys.exit("BOT_TOKEN не найден. Создай .env по примеру .env.example")
if not WEBAPP_URL.startswith("https://"):
    sys.exit("WEBAPP_URL не задан или не https://. Телеграм открывает мини-аппы только по https.")

dp = Dispatcher()


def play_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="🎄 Играть", web_app=WebAppInfo(url=WEBAPP_URL))],
    ])


@dp.message(CommandStart())
async def cmd_start(message: Message) -> None:
    await message.answer(
        f"Привет, <b>{escape(message.from_user.full_name)}</b>! 🎄\n\n"
        "Новогодний <b>Морской бой</b> ⚓️\n"
        "Сразись со Снеговиком, Дедом Морозом или Снежной королевой: "
        "расставь флот и первым потопи корабли соперника!\n\n"
        "Жми на кнопку, чтобы начать 👇",
        reply_markup=play_kb(),
    )


@dp.message(Command("help"))
async def cmd_help(message: Message) -> None:
    await message.answer(
        "ℹ️ <b>Как играть?</b>\n\n"
        "• Поле 10×10, у каждого 10 кораблей: один 4-палубный, два 3-палубных, три 2-палубных, четыре 1-палубных.\n"
        "• Корабли не касаются друг друга — даже углами.\n"
        "• Ходы по очереди. Попал — стреляешь ещё раз.\n"
        "• Побеждает тот, кто первым потопит весь флот соперника!",
        reply_markup=play_kb(),
    )


@dp.message(F.chat.type == "private")
async def fallback(message: Message) -> None:
    await message.answer("Чтобы играть, жми на кнопку 👇", reply_markup=play_kb())


async def main() -> None:
    bot = Bot(token=TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    await bot.set_my_commands([
        BotCommand(command="start", description="Начать игру"),
        BotCommand(command="help", description="Правила"),
    ])
    # кнопка «Играть» слева от поля ввода — сразу открывает мини-апп
    await bot.set_chat_menu_button(
        menu_button=MenuButtonWebApp(text="Играть", web_app=WebAppInfo(url=WEBAPP_URL)),
    )
    await dp.start_polling(bot)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())
