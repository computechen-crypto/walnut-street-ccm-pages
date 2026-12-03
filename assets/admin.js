(() => {
  'use strict';
  const select = document.querySelector('[data-entry-kind]');
  const fields = document.querySelector('[data-event-fields]');
  if (!select || !fields) return;
  const sync = () => { fields.hidden = fields.disabled = select.value !== 'event'; };
  select.addEventListener('change', sync);
  sync();
})();
