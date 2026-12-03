(() => {
  'use strict';
  const section = document.querySelector('[data-trinity]');
  if (!section) return;
  const controls = section.querySelector('[data-trinity-controls]');
  const dialog = section.querySelector('[data-art-dialog]');
  const spiritCredit = section.querySelector('[data-spirit-photo-credit]');
  const dialogPhotoCredit = dialog.querySelector('[data-art-photo-credit]');
  let animations = [];
  let state = 'portraits';
  let activeLink;
  const clearAnimations = () => { animations.forEach(a => a.cancel()); animations = []; };
  const change = (view) => {
    if (state === view) return;
    state = view;
    spiritCredit.hidden = view !== 'portraits';
    clearAnimations();
    for (const button of controls.querySelectorAll('[data-trinity-view]')) button.setAttribute('aria-pressed',String(button.dataset.trinityView === view));
    for (const [i,piece] of [...section.querySelectorAll('.trinity-piece')].entries()) {
      const shown = piece.querySelector(`[data-art="${view}"]`);
      for (const item of piece.querySelectorAll('[data-art]')) item.hidden = item !== shown;
      piece.querySelector('[data-source-link]').href = shown.dataset.artSource;
      if (document.documentElement.dataset.motion !== 'off' && shown.animate) {
        animations.push(shown.animate([
          {opacity:.30,transform:'perspective(1300px) rotateY(-7deg) scale(1.022)'},
          {opacity:1,transform:'perspective(1300px) rotateY(0deg) scale(1)'}
        ],{duration:550,delay:i*57,easing:'cubic-bezier(.21,.67,.26,1)',fill:'backwards'}));
      }
    }
  };
  controls.hidden = false;
  controls.addEventListener('click', event => {
    const selected = event.target.closest('[data-trinity-view]');
    if (selected) change(selected.dataset.trinityView);
  });
  section.addEventListener('click', (event) => {
    const item = event.target.closest('[data-art]');
    if (!item || !dialog.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    activeLink = item;
    const picture = dialog.querySelector('[data-art-detail]');
    picture.src = item.href;
    picture.alt = item.querySelector('img').alt;
    dialog.querySelector('[data-art-title]').textContent = item.dataset.artLabel;
    dialog.querySelector('[data-art-credit]').href = item.dataset.artSource;
    dialogPhotoCredit.hidden = !item.hasAttribute('data-beck-photo');
    dialog.showModal();
  });
  dialog.querySelector('[data-art-close]').addEventListener('click',() => dialog.close());
  dialog.addEventListener('click',(event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close',() => activeLink?.focus({preventScroll:true}));
  document.documentElement.addEventListener('walnut:motion',() => { if (document.documentElement.dataset.motion === 'off') clearAnimations(); });
})();
