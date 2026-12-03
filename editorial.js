const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const saveData = Boolean(navigator.connection?.saveData);
const allowAutoMotion = !motionQuery.matches && !saveData;

const header = document.querySelector('.site-header');
if (header) {
  const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
}

document.querySelectorAll('.mobile-menu').forEach((menu) => {
  menu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => { menu.open = false; });
  });
});

if (allowAutoMotion && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('motion-ready');
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  document.querySelectorAll('[data-reveal]').forEach((element) => revealObserver.observe(element));
}

const film = document.querySelector('[data-hero-film]');
if (film) {
  const video = film.querySelector('video');
  const toggle = film.querySelector('[data-hero-motion-toggle]');
  let pausedByUser = false;
  let visible = false;
  const mobileQuery = window.matchMedia('(max-width: 700px)');

  const setToggle = () => {
    if (!toggle) return;
    toggle.textContent = pausedByUser ? 'Play film' : 'Pause film';
    toggle.setAttribute('aria-label', pausedByUser ? 'Play the hero film' : 'Pause the hero film');
  };

  const start = async () => {
    if (!allowAutoMotion || !visible || pausedByUser || !video) return;
    const selected = mobileQuery.matches ? video.dataset.mobileSrc : video.dataset.desktopSrc;
    if (video.getAttribute('src') !== selected) {
      video.src = selected;
      video.load();
    }
    try {
      await video.play();
      film.classList.add('is-playing');
    } catch (_) {
      film.classList.remove('is-playing');
    }
  };

  if (toggle) {
    toggle.hidden = !allowAutoMotion;
    setToggle();
    toggle.addEventListener('click', () => {
      pausedByUser = !pausedByUser;
      if (pausedByUser) video.pause();
      else start();
      setToggle();
    });
  }

  if (allowAutoMotion && video) {
    const filmObserver = new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) start();
      else video.pause();
    }, { threshold: 0.16 });
    filmObserver.observe(film);
    mobileQuery.addEventListener?.('change', () => {
      video.pause();
      film.classList.remove('is-playing');
      start();
    });
  }
}

const preview = document.querySelector('[data-program-preview]');
if (preview) {
  const video = preview.querySelector('video');
  const title = preview.querySelector('[data-preview-title]');
  const audience = preview.querySelector('[data-preview-audience]');
  const toggle = preview.querySelector('[data-preview-motion-toggle]');
  const explore = preview.querySelector('[data-program-explore]');
  const exploreLabel = preview.querySelector('[data-program-explore-label]');
  const triggers = [...document.querySelectorAll('[data-program-trigger]')];
  const hoverQuery = matchMedia('(hover: hover) and (pointer: fine)');
  let visible = false;
  let current = null;
  let pausedByUser = false;
  let userPlayback = false;
  let hoverTimer;
  let pointerX, pointerY;
  const clearHover = () => clearTimeout(hoverTimer);
  document.addEventListener('pointermove', event => { pointerX = event.clientX; pointerY = event.clientY; }, { passive: true });

  const syncToggle = () => {
    if (!toggle) return;
    toggle.textContent = video.paused ? 'Play preview' : 'Pause preview';
    toggle.setAttribute('aria-label', `${video.paused ? 'Play' : 'Pause'} the ${current?.dataset.previewTitle || 'class'} preview`);
  };
  const play = () => {
    // Keep this call in the tap/click handler for Safari's user-gesture playback.
    video.play().then(syncToggle).catch(syncToggle);
  };

  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      if (!video.paused) { pausedByUser = true; video.pause(); }
      else if (current) activate(current, true);
    });
  }

  const activate = (trigger, userInitiated = false) => {
    if (!trigger || !video) return;
    if (current?.dataset.previewTitle !== trigger.dataset.previewTitle) userPlayback = false;
    current = trigger;
    if (userInitiated) { pausedByUser = false; userPlayback = true; }
    triggers.forEach((item) => {
      const selected = item.dataset.previewTitle === trigger.dataset.previewTitle;
      item.classList.toggle('is-active', selected);
      if (item.matches('button')) item.setAttribute('aria-pressed', String(selected));
    });
    const source = trigger.dataset.previewSrc;
    if (video.getAttribute('src') !== source || video.poster !== new URL(trigger.dataset.previewPoster, location.href).href) {
      video.pause();
      video.poster = trigger.dataset.previewPoster;
      if (allowAutoMotion || userPlayback) {
        video.src = source;
        video.load();
      } else {
        video.removeAttribute('src');
      }
    }
    if (title) title.textContent = trigger.dataset.previewTitle;
    if (audience) audience.textContent = trigger.dataset.previewAudience;
    preview.dataset.selectedProgram = trigger.dataset.previewTitle;
    if (explore) {
      const href = trigger.dataset.previewHref;
      explore.hidden = !href;
      if (href) {
        explore.setAttribute('href', href);
        explore.setAttribute('aria-label', `Explore the ${trigger.dataset.previewTitle} program`);
        if (exploreLabel) exploreLabel.textContent = `Explore ${trigger.dataset.previewTitle}`;
      } else explore.removeAttribute('href');
    }
    if ((userInitiated || visible && (allowAutoMotion || userPlayback)) && !pausedByUser) play();
    syncToggle();
  };

  triggers.forEach((trigger) => {
    trigger.setAttribute('aria-controls', video.id);
    trigger.addEventListener('pointerenter', event => {
      clearHover();
      // Layout scrolling beneath a stationary mouse is not a new hover choice.
      if (event.pointerType === 'mouse' && hoverQuery.matches && (event.clientX !== pointerX || event.clientY !== pointerY)) hoverTimer = setTimeout(() => activate(trigger), 120);
    });
    trigger.addEventListener('pointerleave', clearHover);
    trigger.addEventListener('focus', () => { clearHover(); activate(trigger); });
    trigger.addEventListener('click', () => {
      clearHover();
      // Desktop rows are native links, preserving keyboard and new-tab actions.
      // Touch rows remain buttons: selection plays the preview without navigation.
      if (!trigger.matches('a[href]')) activate(trigger, true);
    });
  });
  preview.addEventListener('pointerenter', clearHover);
  activate(triggers[0]);

  const previewObserver = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (!visible) video.pause();
    else if ((allowAutoMotion || userPlayback) && current && !pausedByUser) play();
  }, { threshold: 0.16 });
  previewObserver.observe(preview);
  video.addEventListener('play', syncToggle);
  video.addEventListener('pause', syncToggle);
  const positionPreview = () => preview.style.setProperty('--program-preview-top', `${header?.offsetHeight || 67}px`);
  positionPreview();
  addEventListener('resize', positionPreview, { passive: true });
  document.fonts?.ready.then(positionPreview);
}

if ('IntersectionObserver' in window) {
  const clipObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting && !entry.target.paused) entry.target.pause();
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('video[data-preview-video]').forEach((video) => clipObserver.observe(video));
}
