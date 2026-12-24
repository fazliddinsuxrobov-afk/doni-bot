// картинки — рендеры своих 3D-моделей (tools/art), при замене поднять версию
export const art = name => new URL(`../art/${name}.webp?v=1`, import.meta.url).href;
export const img = (name, cls = '') => `<img class="${cls}" src="${art(name)}" alt="" draggable="false">`;

export const ICON = {
  back: '<path d="M15 5l-7 7 7 7"/>', clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  tap: '<path d="M9 11V5.5a1.8 1.8 0 013.6 0V11l5 1.2a2 2 0 011.5 2.3L18.3 19a3 3 0 01-3 2.5h-3.5a3 3 0 01-2.3-1L5.5 15.8a1.7 1.7 0 012.5-2.2L9 14.5z"/>',
  undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h10a6 6 0 010 12H9"/>', erase: '<path d="M8.5 5H20v14H8.5L3 12z"/><path d="M11 9.5l5 5M16 9.5l-5 5"/>',
  pencil: '<path d="M4 20l1-4.5L16.5 4a2 2 0 013 0l.5.5a2 2 0 010 3L8.5 19z"/><path d="M14.5 6l3.5 3.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>', eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>', smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 007 0M9 9.5v.5M15 9.5v.5"/>', help: '<path d="M8.5 9a3.5 3.5 0 117 0c0 2.5-3.5 2.7-3.5 5.5M12 18.5v.1"/>', mix: '<path d="M3 7h3.5L16 17h5M3 17h3.5l2.5-2.7M13 9.7L16 7h5M18.5 4.5L21 7l-2.5 2.5M18.5 14.5L21 17l-2.5 2.5"/>', bolt: '<path d="M13 3L5 13.5h6L10 21l8.5-11h-6z"/>', key: '<circle cx="8" cy="15.5" r="4"/><path d="M11 12.5L19.5 4M16 7.5l3 3"/>', target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/>',
  bulb: '<path d="M9 17c0-2.5-3-3.5-3-7.5a6 6 0 0112 0c0 4-3 5-3 7.5z"/><path d="M9.5 21h5"/>',
  sound: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path d="M15.5 9a4.5 4.5 0 010 6M18.3 6.5a8.5 8.5 0 010 11"/>', mute: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>', cup: '<path d="M7 4h10v5a5 5 0 01-10 0zM7 5.5H4c0 3 1 4.5 3 5M17 5.5h3c0 3-1 4.5-3 5M12 14v4M8.5 20.5h7"/>',
};
export const icon = n => `<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24">${ICON[n]}</svg></span>`;
// <i data-icon="back"></i> в разметке → svg
export const hydrateIcons = () => document.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon); });
