/* Booking form. data-booking-mode="preview" keeps everything on the page (design preview);
   data-booking-mode="live" (production build) saves the request through /api/lead, which writes to D1
   and forwards to GoHighLevel. Success is shown only after the server confirms the write. */
(() => {
  const form = document.querySelector('[data-booking-form]');
  const data = window.AlkimiSchedule;
  if (!form || !data) return;
  const steps = [...form.querySelectorAll('[data-booking-step]')];
  const progress = [...document.querySelectorAll('[data-progress-step]')];
  const panel = document.querySelector('.booking-panel');
  const back = form.querySelector('[data-booking-back]');
  const next = form.querySelector('[data-booking-next]');
  const submit = form.querySelector('[data-booking-submit]');
  const status = form.querySelector('[data-booking-status]');
  const childFields = form.querySelector('[data-child-fields]');
  const dateFields = form.querySelector('[data-date-fields]');
  const date = form.elements.preferred_date, time = form.elements.preferred_time;
  const dateError = form.querySelector('#date-error');
  const nextDateButton = form.querySelector('[data-next-date]');
  const nextDateWrap = form.querySelector('[data-next-date-wrap]');
  const review = document.querySelector('[data-booking-review]');
  const summary = document.querySelector('[data-booking-summary]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let step = 0;
  const field = name => form.elements.namedItem(name);
  const value = name => field(name)?.value || '';
  const isChild = () => ['kids', 'toddlers'].includes(value('program'));
  const fmtTime = raw => {
    const [hours, minutes] = raw.split(':').map(Number);
    return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
  };
  const dateLabel = raw => new Intl.DateTimeFormat('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: data.timezone,
  }).format(new Date(raw + 'T18:00:00Z'));
  function nowInAustin() {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone: data.timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map(part => [part.type, part.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
  }
  function validDate(raw) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
    const parsed = new Date(raw + 'T12:00:00Z');
    return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === raw;
  }
  function slotsFor(raw) {
    if (!validDate(raw)) return [];
    const now = nowInAustin();
    if (raw < now.date) return [];
    const day = new Date(raw + 'T12:00:00Z').getUTCDay();
    return data.slots.filter(slot => slot.day === day
      && (!value('program') || value('program') === 'not-sure' || slot.programs.includes(value('program')))
      && (raw !== now.date || slot.time > now.time));
  }
  function findNextDate() {
    const start = nowInAustin().date;
    for (let n = 0; n < 14; n++) {
      const candidate = new Date(start + 'T12:00:00Z');
      candidate.setUTCDate(candidate.getUTCDate() + n);
      const raw = candidate.toISOString().slice(0, 10);
      if (slotsFor(raw).length) return raw;
    }
    return '';
  }
  function syncTimes() {
    const flexible = value('trial_preference') === 'flexible';
    dateFields.hidden = flexible;
    date.disabled = flexible;
    date.required = !flexible;
    date.min = nowInAustin().date;
    date.setCustomValidity('');
    date.removeAttribute('aria-invalid');
    dateError.textContent = '';
    const previousTime = time.value;
    time.replaceChildren(new Option(flexible ? 'Time to be arranged' : 'Choose a date first', ''));
    time.disabled = true;
    time.required = !flexible;
    const upcoming = findNextDate();
    nextDateWrap.hidden = flexible || !upcoming;
    nextDateButton.dataset.date = upcoming;
    if (upcoming) nextDateButton.textContent = `Next class: ${dateLabel(upcoming)}`;
    if (flexible || !date.value) return;
    let error = '';
    if (!validDate(date.value) || date.value < date.min) error = 'Choose today or a future date.';
    const slots = error ? [] : slotsFor(date.value);
    if (!error && !slots.length) error = 'No regular class at an upcoming time on this date. Choose another date or select “I’m flexible.”';
    if (error) {
      date.setCustomValidity(error);
      date.setAttribute('aria-invalid', 'true');
      dateError.textContent = error;
      return;
    }
    time.replaceChildren(new Option('Choose a class time', ''));
    slots.forEach(slot => {
      const names = value('program') === 'not-sure' ? ` · ${slot.programs.map(key => data.programs[key].name).join(' / ')}` : '';
      time.add(new Option(`${fmtTime(slot.time)}${slot.format ? ` · ${slot.format}` : ''}${names}`, slot.time));
    });
    time.disabled = false;
    if (slots.some(slot => slot.time === previousTime)) time.value = previousTime;
    else if (slots.length === 1) time.value = slots[0].time;
  }
  function syncConditional() {
    const child = isChild();
    childFields.hidden = !child;
    childFields.querySelectorAll('input').forEach(input => { input.disabled = !child; });
    field('child_age').required = child;
    field('child_age').min = value('program') === 'toddlers' ? '3' : '6';
    field('child_age').max = value('program') === 'toddlers' ? '5' : '14';
    form.querySelector('[data-experience-label]').textContent = child ? 'Has your child trained Jiu-Jitsu before?' : 'Have you trained Jiu-Jitsu before?';
    form.querySelector('[name=experience][value=none] + .booking-choice__body strong').textContent = child ? 'This is their first time' : 'This is my first time';
    form.querySelector('[name=experience][value=some] + .booking-choice__body strong').textContent = child ? 'They have trained before' : 'I have trained before';
    form.querySelector('[data-name-label]').textContent = child ? 'Parent or guardian’s full name' : 'Full name';
    form.querySelector('[data-contact-lede]').textContent = child ? 'Parent or guardian contact details, so our team can help plan your child’s first visit.' : 'Share your details so our team can help you get started.';
    form.querySelector('[data-advanced-guidance]').hidden = !(value('program') === 'advanced' && value('experience') === 'none');
    const sms = value('contact_method') === 'sms';
    form.querySelector('[data-sms-consent]').hidden = !sms;
    field('sms_opt_in').disabled = !sms;
    field('sms_opt_in').required = sms;
    if (!sms) field('sms_opt_in').checked = false;
  }
  function showStep(number, moveFocus = true) {
    step = Math.max(0, Math.min(steps.length - 1, number));
    steps.forEach((fieldset, index) => { fieldset.hidden = index !== step; });
    progress.forEach((item, index) => {
      if (index === step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
      item.classList.toggle('is-complete', index < step);
    });
    back.hidden = step === 0;
    next.hidden = step === steps.length - 1;
    submit.hidden = step !== steps.length - 1;
    next.disabled = false;
    submit.disabled = step !== steps.length - 1;
    status.textContent = '';
    if (moveFocus) {
      steps[step].querySelector('legend').focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
    }
  }
  function syncContactValidity() {
    const digits = value('phone').replace(/\D/g, '');
    const error = value('phone') && (digits.length < 10 || digits.length > 15) ? 'Enter a phone number with 10 to 15 digits, including your country code if needed.' : '';
    field('phone').setCustomValidity(error);
    form.querySelector('#phone-error').textContent = error;
    if (error) field('phone').setAttribute('aria-invalid', 'true');
    else field('phone').removeAttribute('aria-invalid');
    field('name').setCustomValidity(value('name') && !value('name').trim() ? 'Enter your full name.' : '');
  }
  function validateStep(number) {
    syncConditional();
    if (number === 1) syncTimes();
    if (number === 2) syncContactValidity();
    const invalid = [...steps[number].querySelectorAll('input,select')].find(input => !input.disabled && !input.checkValidity());
    if (!invalid) return true;
    showStep(number, false);
    invalid.focus();
    invalid.reportValidity();
    return false;
  }
  function advance() { if (validateStep(step)) showStep(step + 1); }
  next.addEventListener('click', advance);
  back.addEventListener('click', () => showStep(step - 1));
  form.addEventListener('change', event => {
    syncConditional();
    if (['program', 'trial_preference', 'preferred_date'].includes(event.target.name)) syncTimes();
  });
  date.addEventListener('input', syncTimes);
  field('phone').addEventListener('input', () => {
    field('phone').setCustomValidity('');
    field('phone').removeAttribute('aria-invalid');
    form.querySelector('#phone-error').textContent = '';
  });
  field('name').addEventListener('input', () => field('name').setCustomValidity(''));
  nextDateButton.addEventListener('click', () => { date.value = nextDateButton.dataset.date; syncTimes(); });
  form.querySelector('[data-choose-fundamentals]').addEventListener('click', () => {
    form.querySelector('[name=program][value=fundamentals]').checked = true;
    syncConditional(); syncTimes();
    form.querySelector('[data-advanced-guidance]').hidden = true;
    status.textContent = 'Fundamentals selected. Choose your preferred date.';
  });
  form.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('input:not([type=radio]):not([type=checkbox])') && step < 2) {
      event.preventDefault(); advance();
    }
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (step < 2) { advance(); return; }
    for (let index = 0; index < steps.length; index++) if (!validateStep(index)) return;
    const live = form.dataset.bookingMode === 'live';
    const visit = value('trial_preference') === 'flexible' ? 'Flexible · team to arrange'
      : `${dateLabel(date.value)} · ${fmtTime(time.value)} · Central Time`;
    const rows = [
      ['Class', data.programs[value('program')].name],
      ...(isChild() ? [['Student', `${value('child_name').trim() || 'Child'} · age ${value('child_age')}`]] : []),
      ['Experience', value('experience') === 'none' ? 'First time' : 'Trained before'],
      ['Visit', visit], ['Contact', value('name').trim()], ['Email', value('email').trim()], ['Phone', value('phone').trim()],
      ['Reach me by', value('contact_method') === 'sms' ? 'Text message / SMS' : 'Phone call'],
      ['Best time', { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', any: 'Any time' }[value('contact_time')] + ' · Central Time'],
    ];
    const showReview = () => {
      summary.replaceChildren();
    rows.forEach(([label, content]) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = content; row.append(dt, dd); summary.append(row);
    });
    form.hidden = true;
    review.hidden = false;
    progress.forEach(item => item.classList.add('is-complete'));
    review.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
    };
    if (!live) { showReview(); return; }
    sendRequest(rows, visit).then(ok => { if (ok) showReview(); });
  });
  const visitShort = () => value('trial_preference') === 'flexible' ? 'Visit: flexible'
    : `Visit: ${dateLabel(date.value).replace(/, \d{4}$/, '')} ${fmtTime(time.value)}`;
  const eventId = () => (crypto.randomUUID ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  let pendingId = '';
  async function sendRequest() {
    if (submit.disabled && submit.getAttribute('aria-busy') === 'true') return false;
    let attribution = {};
    try { attribution = JSON.parse(sessionStorage.getItem('alkimi_attr') || '{}') || {}; } catch (e) { attribution = {}; }
    attribution.landing_page = attribution.landing_page || location.href;
    try { if (new URL(attribution.landing_page).origin !== location.origin) attribution.landing_page = location.href; } catch (e) { attribution.landing_page = location.href; }
    attribution.referrer = attribution.referrer || document.referrer || '';
    const details = [
      value('experience') === 'none' ? 'First time' : 'Trained before',
      visitShort(),
      value('contact_method') === 'sms' ? 'Reach by text' : 'Reach by call',
      'Best time: ' + ({ morning: 'morning', afternoon: 'afternoon', evening: 'evening', any: 'any' }[value('contact_time')] || '-'),
    ].join(' | ').slice(0, 120);
    pendingId = pendingId || eventId();
    const body = {
      event_id: pendingId, source_page: 'book', program: value('program'),
      name: value('name').trim(), email: value('email').trim(), phone: value('phone').trim(),
      consent: !!field('consent').checked, sms_opt_in: value('contact_method') === 'sms' && !!field('sms_opt_in').checked,
      consent_version: 'book-2026-11', experience: details, attribution,
    };
    if (isChild()) { body.child_age = Number(value('child_age')); body.child_name = value('child_name').trim(); }
    submit.disabled = true;
    submit.setAttribute('aria-busy', 'true');
    status.textContent = 'Sending your request…';
    const controller = 'AbortController' in window ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
    try {
      const response = await fetch('https://alkimi-site.pages.dev/api/lead', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body), signal: controller ? controller.signal : undefined,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) {
        const fields = result.fields || {};
        const first = Object.values(fields)[0];
        status.textContent = response.status === 429 ? 'Too many attempts. Please wait a minute and try again, or call us at (512) 781-2923.'
          : first ? first : 'We could not send your request. Please try again or call us at (512) 781-2923.';
        return false;
      }
      status.textContent = '';
      window.dataLayer = window.dataLayer || [];
      const parts = body.name.split(/\s+/);
      window.dataLayer.push({ event: 'generate_lead', event_id: body.event_id, lp: 'book', program: body.program,
        user_data: { email: body.email.toLowerCase(), phone_number: body.phone, first_name: (parts[0] || '').toLowerCase(), last_name: parts.slice(1).join(' ').toLowerCase() } });
      pendingId = '';
      return true;
    } catch (error) {
      status.textContent = 'We could not confirm your request. Please try again. Your details are still here.';
      return false;
    } finally {
      if (timer) clearTimeout(timer);
      submit.disabled = false;
      submit.removeAttribute('aria-busy');
    }
  }
  document.querySelector('[data-booking-edit]').addEventListener('click', () => {
    review.hidden = true; form.hidden = false; showStep(0);
  });
  const suggested = new URL(location.href).searchParams.get('program');
  if (Object.hasOwn(data.programs, suggested)) {
    [...form.querySelectorAll('[name=program]')].find(input => input.value === suggested).checked = true;
  }
  form.noValidate = true;
  form.dataset.ready = 'true';
  syncConditional(); syncTimes(); showStep(0, false);
})();
