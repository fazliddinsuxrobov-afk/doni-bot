// Сохранение: тем же способом, что и у других игр, но под своим ключом.
import { store } from '../../core/core.js';

const KEY = 'planetarium_save';
export const fresh = () => ({ version: 1, unlockedNight: 1, completedNights: [], launches: 0, tapes: [], documents: [], photo: false, endings: [], lastEnding: null, fakeMorningShown: false, hintsShown: [], seenScenes: [], lastVariants: {}, warningAccepted: false, settings: { volume: 80, headphones: true, haptics: true, reduceFlashes: false, soundCaptions: false } });
const int = (v, a, b, d) => (Number.isFinite(v) ? Math.max(a, Math.min(b, Math.floor(v))) : d), list = (v, ok) => (Array.isArray(v) ? [...new Set(v.filter(ok))] : []), night = n => Number.isInteger(n) && n >= 1 && n <= 5, str = s => typeof s === 'string' && s.length < 40;
// битые данные не роняют игру: берём из них только то, что похоже на правду
export function clean(raw) {
  const d = fresh(); if (!raw || typeof raw !== 'object' || raw.version !== 1) return d; const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {}, b = (v, x) => (typeof v === 'boolean' ? v : x);
  return { ...d, unlockedNight: int(raw.unlockedNight, 1, 5, 1), completedNights: list(raw.completedNights, night), launches: int(raw.launches, 0, 1e6, 0), tapes: list(raw.tapes, night), documents: list(raw.documents, night), photo: raw.photo === true, endings: list(raw.endings, n => [1, 2, 3].includes(n)), lastEnding: [1, 2, 3].includes(raw.lastEnding) ? raw.lastEnding : null, fakeMorningShown: raw.fakeMorningShown === true, hintsShown: list(raw.hintsShown, str), seenScenes: list(raw.seenScenes, str), lastVariants: raw.lastVariants && typeof raw.lastVariants === 'object' && !Array.isArray(raw.lastVariants) ? raw.lastVariants : {}, warningAccepted: raw.warningAccepted === true,
    settings: { volume: int(s.volume, 0, 100, 80), headphones: b(s.headphones, true), haptics: b(s.haptics, true), reduceFlashes: b(s.reduceFlashes, false), soundCaptions: b(s.soundCaptions, false) } };
}
export async function load() { try { return clean(JSON.parse((await store.get(KEY)) || 'null')); } catch (e) { return fresh(); } }
export const keep = data => store.set(KEY, JSON.stringify(data));
