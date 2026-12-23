"""Мелкие помощники для хэндлеров."""
import html

from aiogram.exceptions import TelegramBadRequest
from aiogram.types import CallbackQuery, InlineKeyboardMarkup, Message


def esc(text: str) -> str:
    """Экранирует текст для parse_mode=HTML."""
    return html.escape(text, quote=False)


async def show(
    cb: CallbackQuery,
    text: str,
    kb: InlineKeyboardMarkup | None = None,
    new: bool = False,
) -> None:
    """Показывает экран: редактирует сообщение с нажатой кнопкой.

    Если new=True или отредактировать не вышло, шлёт новое сообщение.
    """
    msg = cb.message
    if not new and isinstance(msg, Message):
        try:
            await msg.edit_text(text, reply_markup=kb)
            return
        except TelegramBadRequest as e:
            if "message is not modified" in str(e):
                return
    chat_id = msg.chat.id if msg else cb.from_user.id
    await cb.bot.send_message(chat_id, text, reply_markup=kb)
