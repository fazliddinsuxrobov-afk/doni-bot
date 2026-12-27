// Всё, что зависит от Telegram. Вне Telegram просто нет вибрации и имени.
import { tg, tgv, haptic } from '../../core/core.js';
import { MORE } from './config.js';

export const playerName = () => { try { return [...String(tg?.initDataUnsafe?.user?.first_name || '').trim()].slice(0, MORE.nameLen).join(''); } catch (e) { return ''; } };
export const buzz = (kind, on) => { if (on) haptic.impact(kind); };
// уходим в игротеку: возвращаем свайпы, которые выключили на входе
export function leave() { try { if (tgv('7.7')) tg.enableVerticalSwipes?.(); } catch (e) { /* старый клиент */ } location.href = new URL('../../', location.href).pathname; }
