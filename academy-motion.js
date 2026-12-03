(() => {
  const section = document.querySelector('[data-academy-scroll]');
  if (!section) return;

  const stage = section.querySelector('.academy__stage');
  const scene = section.querySelector('.academy__scene');
  const phrases = [...section.querySelectorAll('[data-academy-phrase]')];
  const summaryTitle = section.querySelector('.academy__summary-title');
  const copyBlock = section.querySelector('.academy__copy');
  const album = section.querySelector('.academy__album');
  const photoWorld = section.querySelector('.academy__photos');
  const emblem = section.querySelector('.academy__emblem');
  const snapshots = [...section.querySelectorAll('.academy__snapshot')];
  const markPieces = [...section.querySelectorAll('[data-mark-piece]')];
  const header = document.querySelector('.site-header');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const enoughHeight = matchMedia('(min-height: 600px)');
  const connection = navigator.connection;
  const clamp = (value) => Math.max(0, Math.min(1, value));
  const phase = (progress, start, end) => clamp((progress - start) / (end - start));
  const smooth = (value) => value * value * (3 - 2 * value);
  const easeOut = (value) => 1 - (1 - value) ** 3;
  const mix = (from, to, progress) => from + (to - from) * progress;
  const px = (value) => `${value.toFixed(2)}px`;
  let enabled = false;
  let frame = 0;
  let current = 0;
  let previous = -1;
  let lastTime = 0;
  let metrics;

  // Hidden lazy images should be decoded before their scroll entrance begins.
  const warmImages = () => section.querySelectorAll('img').forEach((image) => {
    if (image.dataset.academyDesktopSrc) {
      if (innerWidth <= 900) return;
      if (!image.hasAttribute('src')) image.src = image.dataset.academyDesktopSrc;
    }
    image.loading = 'eager';
    image.decode?.().catch(() => {});
  });
  if ('IntersectionObserver' in window) {
    const mediaObserver = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      if (!reduced.matches && !connection?.saveData) warmImages();
    }, { rootMargin: '100% 0px' });
    mediaObserver.observe(section);
  }

  function render(progress) {
    if (!metrics || Math.abs(previous - progress) < 0.00001) return;
    previous = progress;
    const firstIn = smooth(phase(progress, 0.005, metrics.mobile ? 0.025 : 0.045));
    const kidsIn = smooth(phase(progress, metrics.desktop ? 0.14 : 0.18, metrics.desktop ? 0.18 : 0.225));
    const kidsOut = smooth(phase(progress, 0.30, 0.34));
    const firstOut = kidsOut;
    // Both opening headlines use the dark surface. Restore white only after
    // Advanced fades out, before the closing headline and logo album enter.
    stage.style.setProperty('--academy-stage-background', progress < 0.62 ? '#10110f' : '#fff');
    const secondIn = smooth(phase(progress, 0.34, 0.385));
    const advancedIn = smooth(phase(progress, metrics.desktop ? 0.425 : 0.49, metrics.desktop ? 0.465 : 0.535));
    const advancedOut = smooth(phase(progress, 0.585, 0.62));
    const secondOut = advancedOut;
    const summary = smooth(phase(progress, 0.62, 0.645));
    // Let the large headline read first, then settle it before the mark begins.
    const summaryMove = smooth(phase(progress, 0.665, 0.695));
    const copy = smooth(phase(progress, 0.95, 0.99));
    const { width, height, phraseCenters, photoAnchors, summaryScale, summaryFinalScale, summaryCenter, finalY } = metrics;
    const kidsOpacity = kidsIn * (1 - kidsOut);
    const advancedOpacity = advancedIn * (1 - advancedOut);
    stage.style.setProperty('--academy-kids-opacity', kidsOpacity.toFixed(4));
    // Kids uses one landscape frame on desktop and the original portrait on mobile.
    stage.style.setProperty('--academy-advanced-opacity', advancedOpacity.toFixed(4));
    // Advanced also uses one landscape frame, with its original portrait on mobile.
    [['first', firstIn, firstOut], ['second', secondIn, secondOut]].forEach(([name, entry, exit], index) => {
      const center = phraseCenters[index];
      const photo = photoAnchors[index];
      const photoEntry = index === 0 ? kidsIn : advancedIn;
      const photoMove = easeOut(photoEntry);
      const photoOpacity = index === 0 ? kidsOpacity : advancedOpacity;
      const overPhoto = photoOpacity >= 0.6;
      scene.style.setProperty(`--academy-${name}-opacity`, (entry * (1 - exit)).toFixed(4));
      scene.style.setProperty(`--academy-${name}-transform`, `translate3d(${px(mix(center.x, photo.x, photoMove))},${px(mix(center.y, photo.y, photoMove) + 36 * (1 - entry) - 24 * exit)},0) scale(${mix(mix(0.97, 1, entry), photo.scale, photoMove).toFixed(4)})`);
      scene.style.setProperty(`--academy-${name}-color`, '#fff');
      scene.style.setProperty(`--academy-${name}-shadow`, overPhoto ? '0 2px 16px rgba(0,0,0,.55),0 1px 2px rgba(0,0,0,.65)' : 'none');
    });
    scene.style.setProperty('--academy-summary-top', px(finalY));
    scene.style.setProperty('--academy-summary-opacity', summary.toFixed(4));
    scene.style.setProperty('--academy-summary-transform', `translate3d(0,${px((summaryCenter.y - finalY) * (1 - summaryMove) + 24 * (1 - summary))},0) scale(${mix(summaryScale, summaryFinalScale, summaryMove).toFixed(4)})`);
    album.style.setProperty('--album-opacity', smooth(phase(progress, 0.70, 0.72)).toFixed(4));
    const starts = [[85,-75,15],[-85,45,-18],[75,55,18]];
    markPieces.forEach((piece, index) => {
      const entry = smooth(phase(progress, 0.705 + index * 0.02, 0.765 + index * 0.02));
      const move = easeOut(entry), [x,y,rotation] = starts[index];
      piece.style.opacity = entry.toFixed(4);
      piece.style.transform = `translate(${px(x * (1 - move))},${px(y * (1 - move))}) rotate(${(rotation * (1 - move)).toFixed(3)}deg)`;
    });
    album.style.setProperty('--mark-complete-opacity', smooth(phase(progress, 0.805, 0.82)).toFixed(4));
    album.style.setProperty('--mark-ghost-opacity', (0.14 * (1 - smooth(phase(progress, 0.79, 0.82)))).toFixed(4));
    renderRails(phase(progress, 0.835, 1));
    section.dataset.academyProgress = progress.toFixed(5);
    scene.style.setProperty('--academy-copy-opacity', copy.toFixed(4));
    scene.style.setProperty('--academy-copy-y', px(18 * (1 - copy)));
  }

  // Approved option 04: opposing rails, with complete proportional images.
  function renderRails(q) {
    const { width, height, mobile, photoTop, photoBottom, logoWidth, logoY } = metrics;
    const settle = smooth(phase(q, 0, 0.035));
    const logoSize = mobile ? mix(logoWidth, 84, settle) : logoWidth;
    const logoTop = mobile ? mix(logoY, photoTop + 84 * 122 / 220 / 2, settle) : logoY;
    emblem.style.width = px(logoSize);
    emblem.style.left = px(width / 2);
    emblem.style.top = px(logoTop);
    emblem.style.transform = 'translate(-50%,-50%)';
    const top = mobile ? photoTop + 84 * 122 / 220 + 24 : photoTop;
    const area = Math.max(80, photoBottom - top);
    const photoQ = mobile ? phase(q, 0.035, 1) : q;
    const gutter = mobile ? (innerWidth - width) / 2 : 0;
    const railWidth = width + 2 * gutter;
    const maxWidth = mobile ? railWidth * 0.47 : width * 0.32;
    const maxHeight = Math.min(area * (mobile ? 0.82 : 0.70), mobile ? 410 : 440);
    const unit = maxHeight + 28;
    const travel = unit * Math.max(0, Math.ceil(snapshots.length / 2) - 1);
    const railProgress = phase(photoQ, 0.10, 1);
    photoWorld.style.clipPath = `inset(${px(top)} ${px(-gutter)} ${px(Math.max(0, height - photoBottom))} ${px(-gutter)})`;
    snapshots.forEach((photo, index) => {
      const { ratio, padX, padTop, caption } = metrics.photos[index];
      const frameWidth = Math.max(18, Math.min(maxWidth, (maxHeight - padTop - caption) * ratio + 2 * padX));
      const frameHeight = (frameWidth - 2 * padX) / ratio + padTop + caption;
      const col = index % 2, row = Math.floor(index / 2);
      const y = col === 0 ? top + maxHeight / 2 + row * unit - railProgress * travel
        : photoBottom - maxHeight / 2 - row * unit + railProgress * travel;
      const fraction = clamp((photoBottom - (y - frameHeight / 2)) / frameHeight)
        * clamp(((y + frameHeight / 2) - top) / frameHeight);
      const opacity = smooth(fraction) * smooth(phase(photoQ, 0, 0.035));
      const x = mobile ? railWidth * (col === 0 ? 0.25 : 0.75) - gutter : width * (col === 0 ? 0.2 : 0.8);
      photo.style.width = px(frameWidth);
      photo.style.left = px(x - frameWidth / 2);
      photo.style.top = px(y - frameHeight / 2);
      photo.style.opacity = opacity.toFixed(4);
      photo.style.transform = 'translate3d(0,0,0)';
      photo.setAttribute('aria-hidden', String(opacity < 0.01));
    });
    section.dataset.photoProgress = q.toFixed(5);
  }

  function targetProgress() {
    const traveled = scrollY - metrics.start;
    if (traveled <= metrics.introDistance) return clamp(traveled / metrics.introDistance) * 0.62;
    const closingTravel = traveled - metrics.introDistance;
    if (closingTravel <= metrics.assemblyDistance) return 0.62 + clamp(closingTravel / metrics.assemblyDistance) * 0.17;
    const afterAssembly = closingTravel - metrics.assemblyDistance;
    if (afterAssembly <= metrics.photoLeadDistance) return 0.79 + clamp(afterAssembly / metrics.photoLeadDistance) * 0.045;
    return 0.835 + clamp((afterAssembly - metrics.photoLeadDistance) / metrics.photosDistance) * 0.165;
  }

  function tick(time) {
    frame = 0;
    if (!enabled || document.hidden || !metrics) return;
    const target = targetProgress();
    const delta = lastTime ? Math.min(64, time - lastTime) : 16;
    lastTime = time;
    const outside = scrollY < metrics.start - metrics.height || scrollY > metrics.start + metrics.distance + metrics.height;
    current = outside ? target : current + (target - current) * (1 - Math.exp(-delta / 65));
    if (Math.abs(target - current) < 0.0002) current = target;
    render(current);
    if (current !== target) frame = requestAnimationFrame(tick);
    else lastTime = 0;
  }

  function requestUpdate() {
    if (enabled && !frame && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function measure() {
    if (!enabled) return;
    const top = header?.offsetHeight || 0;
    section.style.setProperty('--academy-top', `${top}px`);
    const width = scene.clientWidth;
    const height = stage.clientHeight;
    const mobile = innerWidth <= 580;
    const desktop = innerWidth > 900;
    const viewport = innerHeight;
    const extraDistance = viewport * (desktop ? 1.2 : 0.8);
    const albumDistance = viewport * (mobile ? 1.2 : 1.6);
    const extraPhotoDistance = viewport * (mobile ? 0.9 : 0.55);
    const sectionTop = section.getBoundingClientRect().top + scrollY;
    const entryLead = Math.min(height * (desktop ? 0.6 : 0.85), Math.max(0, sectionTop - top));
    const headlineTop = Math.max(56, Math.min(104, height * 0.1));
    const finalY = mobile ? 22 : height < 650 ? 16 : 26;
    const summaryWidth = Math.max(...[...summaryTitle.children].map((line) => line.scrollWidth));
    const summaryScale = Math.min(1, (width - 8) / summaryWidth);
    const summaryFinalScale = summaryScale * (mobile ? 0.58 : desktop ? 0.52 : 0.60);
    // Keep all earlier beats and logo assembly at their approved physical distances.
    const baseDistance = Math.max(1, viewport * (desktop ? 3.2 : mobile ? 3 : 3.1) - height + entryLead);
    const closingBase = baseDistance * 0.38 + albumDistance;
    const introDistance = baseDistance * 0.62 + extraDistance;
    const assemblyDistance = closingBase * 0.17 / 0.38;
    const originalPhotosDistance = closingBase * 0.21 / 0.38 + extraPhotoDistance;
    const photoLeadDistance = originalPhotosDistance * 0.045 / 0.21;
    const photosDistance = viewport * (mobile ? 5.2 : 3.6) * (snapshots.length / 12);
    const distance = introDistance + assemblyDistance + photoLeadDistance + photosDistance;
    section.style.setProperty('--academy-rails-travel', px(distance - entryLead));
    const photoTop = finalY + summaryTitle.offsetHeight * summaryFinalScale + 24;
    const photoBottom = height - copyBlock.offsetHeight - (mobile ? 28 : 27) - 24;
    emblem.removeAttribute('style');
    const logoWidth = parseFloat(getComputedStyle(emblem).width);
    const photos = snapshots.map((photo) => {
      const image = photo.querySelector('img'), style = getComputedStyle(photo);
      return {
        ratio: Number(image.getAttribute('width')) / Number(image.getAttribute('height')),
        padX: parseFloat(style.paddingLeft), padTop: parseFloat(style.paddingTop),
        caption: photo.querySelector('figcaption').offsetHeight,
      };
    });
    // Geometry is exposed on the section for preview validation without global hooks.
    Object.assign(section.dataset, {
      introDistance: introDistance.toFixed(3), assemblyDistance: assemblyDistance.toFixed(3),
      photoLeadDistance: photoLeadDistance.toFixed(3), photosDistance: photosDistance.toFixed(3),
      entryLead: entryLead.toFixed(3),
    });
    const kidsTitleScale = mobile ? 0.84 : desktop ? 0.58 : 0.74;
    const advancedTitleScale = mobile ? 0.84 : desktop ? 0.58 : 0.72;
    metrics = {
      width, height, desktop, mobile,
      start: sectionTop - top - entryLead,
      distance, introDistance, assemblyDistance, photoLeadDistance, photosDistance,
      photoTop, photoBottom, logoWidth, logoY: height * (innerWidth <= 900 ? 0.49 : 0.54), photos,
      phraseCenters: phrases.map((phrase, index) => ({ x: (width - phrase.offsetWidth) / 2, y: desktop ? headlineTop : mobile && index === 0 ? Math.min(height * 0.20, (height - phrase.offsetHeight) / 2) : (height - phrase.offsetHeight) / 2 })),
      photoAnchors: [
        { x: 0, y: 32, scale: kidsTitleScale },
        { x: 0, y: 32, scale: advancedTitleScale },
      ],
      summaryScale,
      summaryFinalScale,
      summaryCenter: { x: (width - summaryWidth * summaryScale) / 2, y: (height - summaryTitle.offsetHeight * summaryScale) / 2 },
      finalY,
    };
    current = targetProgress();
    previous = -1;
    render(current);
    requestUpdate();
  }

  function configure() {
    const next = !reduced.matches && !connection?.saveData && enoughHeight.matches && CSS.supports('position', 'sticky');
    enabled = next;
    section.classList.toggle('is-scroll-scene', enabled);
    if (enabled) {
      measure();
      if (!('IntersectionObserver' in window) || section.getBoundingClientRect().top < innerHeight * 2) warmImages();
    }
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      metrics = undefined;
      lastTime = 0;
      previous = -1;
      scene.removeAttribute('style');
      album.removeAttribute('style');
      emblem.removeAttribute('style');
      photoWorld.removeAttribute('style');
      snapshots.forEach((photo) => photo.removeAttribute('aria-hidden'));
      delete section.dataset.academyProgress;
      delete section.dataset.photoProgress;
      [...markPieces, ...snapshots].forEach((element) => element.removeAttribute('style'));
      stage.style.removeProperty('--academy-kids-opacity');
      stage.style.removeProperty('--academy-stage-background');
      stage.style.removeProperty('--academy-advanced-opacity');
      section.style.removeProperty('--academy-top');
      section.style.removeProperty('--academy-extra-scroll');
      section.style.removeProperty('--academy-album-scroll');
      section.style.removeProperty('--academy-photo-scroll');
      section.style.removeProperty('--academy-rails-travel');
    }
  }

  addEventListener('scroll', requestUpdate, { passive: true });
  addEventListener('resize', configure, { passive: true });
  addEventListener('pageshow', configure);
  reduced.addEventListener?.('change', configure);
  enoughHeight.addEventListener?.('change', configure);
  connection?.addEventListener?.('change', configure);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
    } else requestUpdate();
  });
  configure();
  document.fonts?.ready.then(measure);
})();
