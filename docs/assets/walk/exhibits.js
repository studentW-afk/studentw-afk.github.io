(() => {
  'use strict';
  const body = document.getElementById('walk-exhibit-body');
  if (!body) return;
  const pages = Array.from(body.querySelectorAll('.we-page'));
  let active = null;

  function show(room, kind, focus = false) {
    const next = pages.find(page => page.dataset.zone === room && page.dataset.kind === kind);
    if (!next) return '';
    if (active) active.hidden = true;
    active = next;
    active.hidden = false;
    const heading = active.querySelector('h2');
    const dialog = body.closest('dialog,[role="dialog"]');
    if (dialog) dialog.setAttribute('aria-labelledby', heading.id);
    if (focus) {
      heading.focus({preventScroll: true});
      heading.scrollIntoView({block: 'nearest'});
    }
    return heading.textContent;
  }

  body.addEventListener('click', event => {
    const control = event.target.closest('button[data-read-kind]');
    if (control) { show(control.dataset.readRoom, control.dataset.readKind, true); }
  });
  window.DanubeExhibits = {show};
})();
