(() => {
  const header = document.querySelector('.site-header--unified');
  if (!header) return;
  const classes = header.querySelector('.nav-classes');
  const mobile = header.querySelector('.mobile-menu');
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  const desktop = matchMedia('(min-width:901px)');
  let openTimer, closeTimer;
  const cancelTimers = () => { clearTimeout(openTimer); clearTimeout(closeTimer); };
  function syncMobile() {
    document.documentElement.classList.toggle('navigation-open', mobile.open && !desktop.matches);
    mobile.querySelector('summary').setAttribute('aria-label', mobile.open ? 'Close navigation' : 'Open navigation');
  }
  function close(menu, restoreFocus = false) {
    if (!menu) return;
    cancelTimers();
    menu.open = false;
    if (menu === mobile) syncMobile();
    if (restoreFocus) menu.querySelector('summary').focus();
  }
  function measure() {
    header.style.setProperty('--site-nav-height', `${header.offsetHeight}px`);
    if (desktop.matches) close(mobile);
    else close(classes);
  }
  classes.addEventListener('pointerenter', event => {
    cancelTimers();
    if (event.pointerType === 'mouse' && hover.matches && desktop.matches) openTimer = setTimeout(() => { classes.open = true; }, 100);
  });
  classes.addEventListener('pointerleave', () => {
    cancelTimers();
    if (!classes.contains(document.activeElement)) closeTimer = setTimeout(() => close(classes), 180);
  });
  classes.addEventListener('focusout', () => {
    setTimeout(() => { if (!classes.contains(document.activeElement)) close(classes); }, 0);
  });
  classes.querySelector('summary').addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault(); cancelTimers(); classes.open = true;
    const links = [...classes.querySelectorAll('a')];
    (event.key === 'ArrowDown' ? links[0] : links.at(-1)).focus();
  });
  classes.querySelector('summary').addEventListener('click', cancelTimers);
  mobile.addEventListener('toggle', syncMobile);
  mobile.querySelectorAll('a').forEach(link => link.addEventListener('click', () => close(mobile)));
  mobile.addEventListener('focusout', () => {
    setTimeout(() => { if (mobile.open && !mobile.contains(document.activeElement)) close(mobile); }, 0);
  });
  document.addEventListener('pointerdown', event => {
    if (classes.open && !classes.contains(event.target)) close(classes);
    if (mobile.open && !mobile.contains(event.target)) close(mobile);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (mobile.open) { event.preventDefault(); close(mobile, true); }
    else if (classes.open) { event.preventDefault(); close(classes, true); }
  });
  addEventListener('resize', measure, { passive: true });
  addEventListener('pageshow', () => { close(mobile); close(classes); measure(); });
  document.fonts?.ready.then(measure);
  measure();
})();
