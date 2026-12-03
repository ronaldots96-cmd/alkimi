(() => {
  const schedule = document.querySelector('#class-schedule');
  const filters = Array.from(document.querySelectorAll('[data-schedule-filter]'));
  const status = document.querySelector('#schedule-filter-status');
  if (!schedule || !filters.length) return;

  const days = Array.from(schedule.querySelectorAll('.sched__day'));

  filters.forEach(button => button.addEventListener('click', () => {
    const selected = button.dataset.scheduleFilter;
    filters.forEach(filter => {
      const active = filter === button;
      filter.classList.toggle('is-active', active);
      filter.setAttribute('aria-pressed', String(active));
    });

    let visibleDays = 0;
    days.forEach(day => {
      let visibleRows = 0;
      day.querySelectorAll('li').forEach(row => {
        let visibleSlots = 0;
        row.querySelectorAll('.slot').forEach(slot => {
          const match = selected === 'all' || slot.textContent.trim().toLowerCase().includes(selected);
          slot.hidden = !match;
          if (match) visibleSlots++;
        });
        row.hidden = visibleSlots === 0;
        if (visibleSlots) visibleRows++;
      });
      day.hidden = visibleRows === 0;
      if (visibleRows) visibleDays++;
    });
    schedule.classList.toggle('is-filtered', selected !== 'all');
    schedule.style.setProperty('--visible-days', String(visibleDays));

    if (status) status.textContent = selected === 'all'
      ? 'Showing all classes.'
      : 'Showing ' + button.textContent.trim() + ' classes.';
  }));
})();

(() => {
  const rail = document.querySelector('[data-review-rail]');
  const slides = rail ? Array.from(rail.querySelectorAll('[data-review-slide]')) : [];
  const previous = document.querySelector('[data-review-prev]');
  const next = document.querySelector('[data-review-next]');
  const count = document.querySelector('[data-review-count]');
  if (!rail || slides.length < 2 || !previous || !next || !count) return;

  const section = rail.closest('.home-stories');
  let active = 0;
  let frame = 0;
  let timer = 0;
  let inView = !('IntersectionObserver' in window);
  let manualPauseUntil = 0;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function position(index) {
    return slides[index].offsetLeft - slides[0].offsetLeft;
  }
  function update() {
    const stride = position(1) || slides[0].getBoundingClientRect().width;
    active = Math.max(0, Math.min(slides.length - 1, Math.round(rail.scrollLeft / stride)));
    count.textContent = String(active + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
  }
  function stop() {
    if (timer) clearTimeout(timer);
    timer = 0;
  }
  function schedule() {
    stop();
    if (!inView || document.hidden || prefersReducedMotion.matches ||
        (section && (section.matches(':hover') || section.contains(document.activeElement)))) return;
    timer = setTimeout(() => go(1, true), Math.max(5500, manualPauseUntil - Date.now()));
  }
  function go(delta, automatic = false) {
    const target = (active + delta + slides.length) % slides.length;
    const wraps = (delta > 0 && target === 0) || (delta < 0 && target === slides.length - 1);
    if (!automatic) manualPauseUntil = Date.now() + 9000;
    rail.scrollTo({ left: position(target), behavior: wraps || prefersReducedMotion.matches ? 'auto' : 'smooth' });
    active = target;
    count.textContent = String(active + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
    schedule();
  }
  previous.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  rail.addEventListener('scroll', () => {
    if (frame) cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => { frame = 0; update(); schedule(); });
  }, { passive: true });
  rail.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    go(event.key === 'ArrowRight' ? 1 : -1);
  });
  if (section) {
    section.addEventListener('mouseenter', stop);
    section.addEventListener('mouseleave', schedule);
    section.addEventListener('focusin', stop);
    section.addEventListener('focusout', () => setTimeout(schedule, 0));
  }
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('resize', () => { update(); schedule(); });
  prefersReducedMotion.addEventListener('change', schedule);
  if ('IntersectionObserver' in window && section) {
    new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      schedule();
    }, { threshold: 0.35 }).observe(section);
  }
  update();
  schedule();
})();
