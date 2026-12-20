(() => {
  'use strict';
  const root = document.documentElement;
  const section = document.querySelector('[data-faith]');
  const scene = section.querySelector('[data-window]');
  const panels = [...section.querySelectorAll('[data-faith-leaf]')];
  const controls = [...section.querySelectorAll('[data-faith-choice]')];
  const label = scene.querySelector('[data-faith-caption]');
  const latin = scene.querySelector('[data-faith-latin]');
  const glass = scene.querySelector('.rose-glass');
  const status = section.querySelector('[data-faith-status]');
  const photoCredit = scene.querySelector('[data-faith-photo-credit]');
  let transitions = [];
  const cancel = () => { transitions.forEach(item => item.cancel()); transitions = []; };
  const set = (index, animate) => {
    const current = panels[index];
    for (const [i,panel] of panels.entries()) {
      panel.hidden = i !== index;
      controls[i].setAttribute('aria-pressed', String(i === index));
    }
    scene.dataset.panel = String(index);
    glass.src = scene.dataset.imageBase + current.dataset.visual;
    label.textContent = current.dataset.caption;
    latin.textContent = current.dataset.latin;
    photoCredit.hidden = current.dataset.visual !== 'faith-grace.webp';
    if (animate && status && status.textContent !== current.dataset.documentTitle) {
      status.textContent = current.dataset.documentTitle;
    }
    cancel();
    if (animate && root.dataset.motion !== 'off' && glass.animate) {
      transitions = [glass.animate([{ opacity:.35, transform:'scale(.97) rotate(-2deg)' },{opacity:1,transform:'scale(1) rotate(0)'}],{duration:610,easing:'cubic-bezier(.2,.75,.25,1)'}),
                     current.animate([{ opacity:.48, translate:'0 8px' },{opacity:1,translate:'0 0'}],{duration:320,easing:'ease-out'})];
    }
  };
  set(0,false);
  section.querySelector('[data-faith-switches]').hidden = false;
  controls.forEach((button,i) => button.addEventListener('click', () => set(i,true)));
  root.addEventListener('walnut:motion', () => { if (root.dataset.motion === 'off') cancel(); });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const item of entries) item.target.classList.toggle('scene-visible',item.isIntersecting);
    }, { rootMargin:'90px 0px' });
    document.querySelectorAll('[data-atmosphere]').forEach(item => observer.observe(item));
  } else document.querySelectorAll('[data-atmosphere]').forEach(item => item.classList.add('scene-visible'));

  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  for (const decor of document.querySelectorAll('[data-sacred]')) {
    const stage = decor.closest('[data-sacred-stage]');
    if (!stage) continue;
    let frame = 0;
    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      for (const prop of ['--drift-x', '--drift-y', '--lean-x', '--lean-y']) decor.style.removeProperty(prop);
    };
    stage.addEventListener('pointerleave', reset);
    root.addEventListener('walnut:motion', reset);
    stage.addEventListener('pointermove', (event) => {
      if (!finePointer.matches || event.pointerType === 'touch' || root.dataset.motion !== 'on' || !decor.classList.contains('scene-visible')) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = stage.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = Math.min(1, Math.max(-1, 2 * (event.clientX - rect.left) / rect.width - 1));
        const y = Math.min(1, Math.max(-1, 2 * (event.clientY - rect.top) / rect.height - 1));
        decor.style.setProperty('--drift-x', `${(6*x).toFixed(2)}px`);
        decor.style.setProperty('--drift-y', `${(4*y).toFixed(2)}px`);
        decor.style.setProperty('--lean-x', `${(-5*y).toFixed(2)}deg`);
        decor.style.setProperty('--lean-y', `${(8*x).toFixed(2)}deg`);
      });
    }, { passive:true });
  }
})();
