"""Inline-клавиатуры меню."""
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup
from aiogram.utils.keyboard import InlineKeyboardBuilder

from callbacks import GameCb, MenuCb
from games import GAMES
from games.base import Game


def main_menu() -> InlineKeyboardMarkup:
    b = InlineKeyboardBuilder()
    for game in GAMES.values():
        b.button(text=game.title, callback_data=GameCb(key=game.key))
    b.button(text="🏆 Reyting", callback_data=MenuCb(action="top"))
    b.button(text="👤 Profil", callback_data=MenuCb(action="profile"))
    b.button(text="ℹ️ Yordam", callback_data=MenuCb(action="help"))
    b.adjust(1, 2, 2, 2, 2, 1)  # викторина отдельно, остальные игры по две
    return b.as_markup()


def back_kb() -> InlineKeyboardMarkup:
    b = InlineKeyboardBuilder()
    b.button(text="⬅️ Menyu", callback_data=MenuCb(action="home"))
    return b.as_markup()


def intro_kb(game: Game) -> InlineKeyboardMarkup:
    b = InlineKeyboardBuilder()
    if game.modes:
        for mode, title in game.modes.items():
            b.button(text=title, callback_data=GameCb(key=game.key, mode=mode, go=1))
        b.adjust(3 if len(game.modes) <= 3 else 2)
    else:
        b.button(text="▶️ Boshlash", callback_data=GameCb(key=game.key, go=1))
    b.row(InlineKeyboardButton(text="⬅️ Orqaga", callback_data=MenuCb(action="home").pack()))
    return b.as_markup()


def finish_kb(game: Game, mode: str | None) -> InlineKeyboardMarkup:
    b = InlineKeyboardBuilder()
    b.button(text="🔄 Yana o'ynash", callback_data=GameCb(key=game.key, mode=mode or "", go=1, new=1))
    b.button(text="🏠 Menyu", callback_data=MenuCb(action="home", new=1))
    b.adjust(2)
    return b.as_markup()
