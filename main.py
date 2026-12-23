import asyncio
import logging
import os
import sys

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.types import BotCommand
from dotenv import load_dotenv

import db
from handlers import menu, play

load_dotenv()

TOKEN = os.getenv("BOT_TOKEN")
if not TOKEN:
    sys.exit("BOT_TOKEN не найден. Создай .env по примеру .env.example")


async def main() -> None:
    db.init()

    bot = Bot(token=TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    dp = Dispatcher()
    dp.include_routers(menu.router, play.router)

    await bot.set_my_commands([
        BotCommand(command="start", description="Botni ishga tushirish"),
        BotCommand(command="menu", description="O'yinlar menyusi"),
        BotCommand(command="top", description="Eng bilimdonlar reytingi"),
        BotCommand(command="profil", description="Mening natijalarim"),
        BotCommand(command="help", description="Yordam"),
    ])
    await dp.start_polling(bot)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())
