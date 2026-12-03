(() => {
  'use strict';
  const doc = document.documentElement;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const getPreference = () => { try { return localStorage.getItem('walnut-motion'); } catch (_) { return null; } };
  let override = getPreference();
  const toggles = [...document.querySelectorAll('[data-motion-toggle]')];
  const syncMotion = () => {
    doc.dataset.motion = (mq.matches || override === 'off') ? 'off' : 'on';
    for (const toggle of toggles) {
      toggle.hidden = false;
      toggle.disabled = mq.matches;
      toggle.setAttribute('aria-pressed', String(doc.dataset.motion === 'off'));
      toggle.textContent = mq.matches ? '已按系统设置减少动效' : doc.dataset.motion === 'off' ? '恢复动效' : '暂停动效';
    }
    doc.dispatchEvent(new Event('walnut:motion'));
  };
  const changeMotion = () => {
    override = doc.dataset.motion === 'off' ? 'on' : 'off';
    try { localStorage.setItem('walnut-motion', override); } catch (_) { /* optional preference */ }
    syncMotion();
  };
  toggles.forEach(toggle => toggle.addEventListener('click',changeMotion));
  mq.addEventListener('change', syncMotion);
  syncMotion();

  const menu = document.querySelector('[data-menu-toggle]');
  const nav = document.querySelector('.main-nav');
  if (!menu || !nav) return;
  const showMenu = (show) => {
    nav.classList.toggle('is-open', show);
    menu.setAttribute('aria-expanded', String(show));
  };
  menu.addEventListener('click', () => showMenu(menu.getAttribute('aria-expanded') === 'false'));
  nav.addEventListener('click', (event) => { if (event.target.closest('a')) showMenu(false); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { showMenu(false); menu.focus(); }
  });
  doc.dataset.enhanced = 'true';
})();
