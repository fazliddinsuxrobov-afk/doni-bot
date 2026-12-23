"""Данные, которые прячутся в inline-кнопках."""
from aiogram.filters.callback_data import CallbackData


class MenuCb(CallbackData, prefix="m"):
    action: str   # home | top | profile | help
    new: int = 0  # 1: показать новым сообщением, а не редактировать старое


class GameCb(CallbackData, prefix="g"):
    key: str        # какая игра
    mode: str = ""  # режим/категория
    go: int = 0     # 0: показать описание игры, 1: сразу начать
    new: int = 0


class AnswerCb(CallbackData, prefix="a"):
    sid: int  # id игровой сессии: старые кнопки от прошлых игр не сработают
    n: int    # номер вопроса
    i: int    # номер выбранного варианта


class NextCb(CallbackData, prefix="nx"):
    sid: int
    n: int


class StopCb(CallbackData, prefix="st"):
    sid: int
