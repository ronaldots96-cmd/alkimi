(() => {
  const section = document.querySelector('[data-visit-scroll]');
  if (!section) return;
  const stage = section.querySelector('.visit__stage');
  const content = section.querySelector('.visit__content');
  const header = document.querySelector('.site-header');
  const note = section.querySelector('#preview-note');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const enoughHeight = matchMedia('(min-height: 600px)');
  const connection = navigator.connection;
  const steps = [
    ['headline',.08,.22],['eyebrow',.24,.32],['description',.30,.42],
    ['address',.44,.54],['duration',.52,.62],
    ['cta',.64,.76],['directions',.74,.84],['note',.84,.94],
  ].map(([name,start,end]) => ({ element:section.querySelector(`[data-visit-step="${name}"]`),start,end }))
    .filter(step => step.element); // the production build removes the preview note
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => value * value * (3 - 2 * value);
  const phase = (p,a,b) => smooth(clamp((p-a)/(b-a)));
  let enabled = false, frame = 0, current = 0, previous = -1, lastTime = 0;
  let metrics, initialHashHandled = false, pendingFocus = false;

  function render(progress) {
    if (previous === progress) return;
    previous = progress;
    steps.forEach(({element,start,end}) => {
      const entry = phase(progress,start,end);
      element.style.setProperty('--visit-opacity',entry.toFixed(4));
      element.style.setProperty('--visit-y',`${(28 * (1-entry)).toFixed(2)}px`);
      element.style.visibility = entry > .001 ? 'visible' : 'hidden';
    });
    section.style.setProperty('--visit-shade',(.28 + .72 * phase(progress,.04,.30)).toFixed(4));
    section.style.setProperty('--visit-rule',`rgba(255,255,255,${(.25 * phase(progress,.42,.50)).toFixed(4)})`);
  }
  function tick(time) {
    frame = 0;
    if (!enabled || document.hidden || !metrics) return;
    const target = clamp((scrollY-metrics.start)/metrics.distance);
    const delta = lastTime ? Math.min(64,time-lastTime) : 16;
    lastTime = time;
    current += (target-current) * (1-Math.exp(-delta/65));
    if (Math.abs(target-current)<.0002) current = target;
    render(current);
    if (current !== target) frame = requestAnimationFrame(tick);
    else {
      lastTime = 0;
      // Native scroll positions round to pixels; the calculated end can be fractional.
      if (pendingFocus && current >= .999) { pendingFocus = false; note?.focus({preventScroll:true}); }
    }
  }
  function requestUpdate() {
    if (enabled && !frame && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function revealNote(animate) {
    if (!enabled || !metrics) return;
    pendingFocus = true;
    scrollTo({top:metrics.start+metrics.distance,behavior:animate?'smooth':'instant'});
    requestUpdate();
  }
  function disable() {
    enabled = false;
    cancelAnimationFrame(frame); frame = 0; metrics = undefined; previous = -1; lastTime = 0; pendingFocus = false;
    section.classList.remove('is-visit-scroll','is-visit-compact');
    section.removeAttribute('style');
    steps.forEach(({element}) => element.removeAttribute('style'));
  }
  function configure() {
    if (reduced.matches || connection?.saveData || !enoughHeight.matches || !CSS.supports('position','sticky')) { disable(); return; }
    enabled = true;
    section.classList.add('is-visit-scroll');
    section.classList.remove('is-visit-compact');
    const top = header?.offsetHeight || 0;
    section.style.setProperty('--visit-top',`${top}px`);
    if (content.offsetHeight > stage.clientHeight-64) section.classList.add('is-visit-compact');
    // A short landscape screen keeps the complete, readable static layout.
    if (content.offsetHeight > stage.clientHeight-32) { disable(); return; }
    const sectionTop = section.getBoundingClientRect().top+scrollY;
    const lead = stage.clientHeight*.35;
    metrics = {start:sectionTop-top-lead,distance:section.offsetHeight-stage.clientHeight+lead};
    current = clamp((scrollY-metrics.start)/metrics.distance); previous = -1; render(current);
    if (!initialHashHandled) {
      initialHashHandled = true;
      if (location.hash === '#preview-note') revealNote(false);
    }
    requestUpdate();
  }
  document.querySelectorAll('a[href="#preview-note"]').forEach(link => link.addEventListener('click', event => {
    if (!enabled || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== '#preview-note') history.pushState(null,'','#preview-note');
    revealNote(true);
  }));
  addEventListener('hashchange',() => { if (location.hash === '#preview-note') revealNote(false); });
  addEventListener('scroll',requestUpdate,{passive:true});
  addEventListener('resize',configure,{passive:true});
  addEventListener('pageshow',configure);
  reduced.addEventListener?.('change',configure);
  enoughHeight.addEventListener?.('change',configure);
  connection?.addEventListener?.('change',configure);
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; lastTime = 0; }
    else requestUpdate();
  });
  configure();
  document.fonts?.ready.then(configure);
})();
