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
        [InlineKeyboardButton(text="🎄 O'ynash", web_app=WebAppInfo(url=WEBAPP_URL))],
    ])


@dp.message(CommandStart())
async def cmd_start(message: Message) -> None:
    await message.answer(
        f"Salom, <b>{escape(message.from_user.full_name)}</b>! 🎄\n\n"
        "Yangi yil arafasida — <b>Dengiz jangi</b> ⚓️\n"
        "Qor odam, Qorbobo yoki Qor malikasiga qarshi jang qiling: "
        "flotingizni joylashtiring va raqib kemalarini birinchi bo'lib cho'ktiring!\n\n"
        "Boshlash uchun tugmani bosing 👇",
        reply_markup=play_kb(),
    )


@dp.message(Command("help"))
async def cmd_help(message: Message) -> None:
    await message.answer(
        "ℹ️ <b>Qanday o'ynaladi?</b>\n\n"
        "• Maydon 10×10, har tomonda 10 ta kema: 1 ta to'rtlik, 2 ta uchlik, 3 ta ikkilik, 4 ta birlik.\n"
        "• Kemalar bir-biriga tegib turmaydi — hatto burchagi bilan ham.\n"
        "• Navbat bilan o'q uzasiz. Tekkizsangiz — yana otasiz.\n"
        "• Raqib flotini birinchi bo'lib cho'ktirgan g'olib!",
        reply_markup=play_kb(),
    )


@dp.message(F.chat.type == "private")
async def fallback(message: Message) -> None:
    await message.answer("O'ynash uchun tugmani bosing 👇", reply_markup=play_kb())


async def main() -> None:
    bot = Bot(token=TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    await bot.set_my_commands([
        BotCommand(command="start", description="O'yinni boshlash"),
        BotCommand(command="help", description="Qoidalar"),
    ])
    # кнопка «O'ynash» слева от поля ввода — сразу открывает мини-апп
    await bot.set_chat_menu_button(
        menu_button=MenuButtonWebApp(text="O'ynash", web_app=WebAppInfo(url=WEBAPP_URL)),
    )
    await dp.start_polling(bot)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())
