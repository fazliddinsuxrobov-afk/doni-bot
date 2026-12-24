// Где игрок сейчас: пишем серверу при открытии страницы, раз в минуту и при уходе. По этому считается админка.
// Подключается после загрузки страницы, чтобы не задерживать игру.
const tg = window.Telegram?.WebApp;
const place = location.pathname.match(/\/games\/([a-z0-9]+)\//)?.[1] || (/\/top\//.test(location.pathname) ? 'top' : 'hub');
const say = extra => fetch(new URL('../api/seen', import.meta.url), {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ init: tg.initData, place, ...extra }), keepalive: true,
}).catch(() => { /* нет связи — не страшно */ });

let timer = 0;
function here(open) {
  clearInterval(timer);
  if (document.hidden) return;
  say({ open });
  timer = setInterval(() => say(), 60000);
}
if (tg?.initData) {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearInterval(timer); say({ bye: true }); } else here(false);
  });
  here(true);
}
