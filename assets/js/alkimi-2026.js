/* Small shared motion and navigation helpers for Alkimi's 2026 pages. */
(function () {
  var root = document.documentElement;
  root.classList.add('has-js');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Stagger the Classes cards as they enter the viewport.
  if (!reduce) {
    document.querySelectorAll('.classes > .cls-card.reveal').forEach(function (card, index) {
      card.style.setProperty('--d', (index * 120) + 'ms');
    });
  }

  // Duplicate the ticker once so the phrase strip loops without a gap.
  document.querySelectorAll('.ticker__track').forEach(function (track) {
    var group = track.querySelector('.ticker__group');
    if (!group || track.dataset.loopReady) return;
    var clone = group.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    track.appendChild(clone);
    track.dataset.loopReady = 'true';
  });

  // Stagger small groups of cards while leaving page content visible if an observer is unavailable.
  document.querySelectorAll('.quotes, .faq, .program-grid, .coaches-grid, .principles').forEach(function (group) {
    Array.prototype.forEach.call(group.querySelectorAll(':scope > .reveal, :scope > figure.reveal, :scope > .program-card.reveal, :scope > .coach-card.reveal'), function (el, i) {
      el.style.setProperty('--d', (i * 90) + 'ms');
    });
  });

  // The first-class meter follows the step nearest the center of the screen.
  document.querySelectorAll('.steps').forEach(function (wrap) {
    var items = Array.prototype.slice.call(wrap.querySelectorAll('.step'));
    var count = wrap.querySelector('.steps__count');
    var meter = wrap.querySelector('.steps__meter');
    if (!items.length || !count || !meter) return;
    var total = items.length;
    count.textContent = '01';
    meter.style.setProperty('--p', (1 / total).toFixed(4));
    if (reduce || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var index = items.indexOf(entry.target);
        if (index < 0) return;
        items.forEach(function (item, i) {
          item.classList.toggle('is-active', i === index);
          item.classList.toggle('is-past', i < index);
        });
        count.textContent = String(index + 1).padStart(2, '0');
        meter.style.setProperty('--p', ((index + 1) / total).toFixed(4));
      });
    }, { threshold: 0.36, rootMargin: '-22% 0px -30% 0px' });
    items.forEach(function (item) { io.observe(item); });
  });

  // The home page menu is compact on phones and closes after navigation or Escape.
  var nav = document.querySelector('.nav');
  var toggle = document.querySelector('[data-menu-toggle]');
  if (nav && toggle) {
    var closeMenu = function () {
      nav.classList.remove('is-menu-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open menu');
    };
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') !== 'true';
      nav.classList.toggle('is-menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    nav.querySelectorAll('.nav__links a').forEach(function (link) { link.addEventListener('click', closeMenu); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeMenu(); });
  }
})();
