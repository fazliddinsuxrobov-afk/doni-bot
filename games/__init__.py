"""Реестр всех игр. Порядок здесь = порядок кнопок в меню."""
from . import english, geo, math_game, quiz, timeline, truefalse
from .base import Game

GAMES: dict[str, Game] = {
    g.key: g
    for g in (
        quiz.GAME,
        geo.CAPITALS,
        geo.FLAGS,
        truefalse.GAME,
        timeline.GAME,
        english.GAME,
        math_game.GAME,
    )
}
