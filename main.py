import asyncio
import logging
import os
import sys

from aiogram import Bot, Dispatcher, F, types
from aiogram.filters import Command
from dotenv import load_dotenv

load_dotenv()

TOKEN = os.getenv("BOT_TOKEN")
if not TOKEN:
    sys.exit("BOT_TOKEN не найден. Создай .env по примеру .env.example")


dp = Dispatcher()


@dp.message(Command('start'))
async def start(message: types.Message):
    text = f"""
    salom {message.from_user.first_name} bot!
"""
    await message.answer(text=text)








async def main() -> None:
    bot = Bot(token=TOKEN)
    await dp.start_polling(bot)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())