/* First-party Alkimi lead forms. A success state means the D1 write was confirmed. */
(function () {
  var programs = ['toddlers', 'kids', 'women', 'fundamentals', 'advanced', 'not-sure'];
  var attrKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid'];
  var url = new URL(window.location.href);
  var attribution = {};
  try { attribution = JSON.parse(sessionStorage.getItem('alkimi_attr') || '{}') || {}; } catch (e) { attribution = {}; }
  attrKeys.forEach(function (key) {
    var value = url.searchParams.get(key);
    if (value) attribution[key] = value.slice(0, 300);
  });
  attribution.landing_page = attribution.landing_page || window.location.href;
  attribution.referrer = attribution.referrer || document.referrer || '';
  try { sessionStorage.setItem('alkimi_attr', JSON.stringify(attribution)); } catch (e) {}

  function eventId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }

  function selectedProgram(form) {
    var field = form.elements.program;
    return field && programs.indexOf(field.value) !== -1 ? field.value : '';
  }

  function setProgram(form, program) {
    if (programs.indexOf(program) === -1) return;
    var field = form.elements.program;
    if (!field) return;
    field.value = program;
    if (field.length && field[0] && field[0].type === 'radio') {
      Array.prototype.forEach.call(field, function (radio) { radio.checked = radio.value === program; });
    }
    form.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function syncConditional(form) {
    var program = selectedProgram(form);
    var child = form.querySelector('[data-child-fields]');
    var experience = form.querySelector('[data-experience-field]');
    if (child) {
      var showChild = program === 'toddlers' || program === 'kids';
      child.hidden = !showChild;
      var age = child.querySelector('[name="child_age"]');
      if (age) {
        age.required = showChild;
        age.min = program === 'toddlers' ? '3' : '6';
        age.max = program === 'toddlers' ? '5' : '14';
        if (!showChild) age.value = '';
      }
      if (!showChild) {
        var childName = child.querySelector('[name="child_name"]');
        if (childName) childName.value = '';
      }
    }
    if (experience) {
      var showExperience = ['women', 'fundamentals', 'advanced'].indexOf(program) !== -1;
      experience.hidden = !showExperience;
      if (!showExperience) {
        var field = experience.querySelector('[name="experience"]');
        if (field) field.value = '';
      }
    }
  }

  function readCookie(name) {
    var match = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  }

  function trackLead(form, id, program, source) {
    var fullName = String(form.elements.name.value || '').trim().split(/\s+/);
    var digits = String(form.elements.phone.value || '').replace(/\D/g, '');
    var phone = digits.length === 10 ? '+1' + digits : (digits.length === 11 && digits[0] === '1' ? '+' + digits : String(form.elements.phone.value || '').trim());
    var email = String(form.elements.email.value || '').trim().toLowerCase();
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'generate_lead', event_id: id, lp: source, program: program,
      experiment: document.documentElement.dataset.experiment || '',
      variant: document.documentElement.dataset.variant || 'default',
      user_data: { email: email, phone_number: phone, first_name: (fullName[0] || '').toLowerCase(), last_name: fullName.slice(1).join(' ').toLowerCase() } });
    try {
      fetch('https://alkimi-site.pages.dev/tracker', {
        method: 'POST',
        credentials: 'same-origin',
        keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({
          event_name: 'Lead',
          event_id: id,
          event_time: Math.floor(Date.now() / 1000),
          event_source_url: window.location.href,
          user_data: { em: email, ph: phone, fn: fullName[0] || '', ln: fullName.slice(1).join(' '), fbp: readCookie('_fbp'), fbc: readCookie('_fbc') },
          custom_data: {
            lp: document.documentElement.dataset.experiment === 'holiday-themes-2026' ? 'holiday-2026' : source,
            experiment: document.documentElement.dataset.experiment || '',
            variant: document.documentElement.dataset.variant || 'default',
            qa: document.documentElement.dataset.abQa === '1',
            pixel_loaded: typeof window.fbq === 'function'
          }
        })
      }).catch(function () {});
    } catch (e) {}
  }

  function responseMessage(response, result) {
    if (response.status === 503) return 'We could not save your request right now. Please try again in a moment.';
    if (response.status === 429) return 'We have received several requests from this email. Please call our team for help.';
    if (response.status === 409) return 'This request is already in progress. Please contact our team if you need to change it.';
    if (result.error === 'verification_failed') return 'We could not verify this request. Please refresh the page and try again.';
    if (result.fields && typeof result.fields === 'object') {
      var keys = Object.keys(result.fields);
      if (keys.length) return String(result.fields[keys[0]]);
    }
    return 'Please check your details and try again.';
  }

  document.querySelectorAll('[data-lead-form]').forEach(function (form) {
    var source = form.getAttribute('data-source-page') || 'book';
    var preview = form.hasAttribute('data-preview-lead-form');
    var panel = form.closest('[data-form-wrap]') || form.parentElement;
    var success = panel.parentElement.querySelector('[data-form-success]');
    var message = form.querySelector('[data-form-message]');
    var submit = form.querySelector('[type="submit"]');
    var suggested = url.searchParams.get('program') || '';
    if (suggested) setProgram(form, suggested);
    form.addEventListener('change', function () { syncConditional(form); });
    syncConditional(form);

    if (!preview) form.addEventListener('focusin', function onFocus() {
      form.removeEventListener('focusin', onFocus);
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'form_start', lp: source });
    });

    function showSuccess() {
      var card = form.closest('.form-card');
      if (card) card.classList.add('is-done');
      if (panel) panel.hidden = true;
      if (success) {
        var firstName = success.querySelector('[data-first-name]');
        if (firstName) firstName.textContent = String(form.elements.name.value || '').trim().split(/\s+/)[0] || 'there';
        success.hidden = false;
        success.focus();
        success.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      }
    }

    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      syncConditional(form);
      if (!form.reportValidity()) return;
      var program = selectedProgram(form);
      if (!program) {
        if (message) message.textContent = 'Choose a class to continue.';
        return;
      }
      if (preview) {
        showSuccess();
        return;
      }
      if (message) message.textContent = '';
      var id = form.dataset.eventId || eventId();
      form.dataset.eventId = id;
      if (submit) {
        submit.disabled = true;
        submit.setAttribute('aria-busy', 'true');
      }
      var body = {
        event_id: id,
        source_page: source,
        program: program,
        name: String(form.elements.name.value || '').trim(),
        email: String(form.elements.email.value || '').trim(),
        phone: String(form.elements.phone.value || '').trim(),
        consent: !!form.elements.consent.checked,
        sms_opt_in: !!(form.elements.sms_opt_in && form.elements.sms_opt_in.checked),
        consent_version: form.getAttribute('data-consent-version') || 'site-2026-11',
        attribution: source === 'christmas' || source === 'new-year'
          ? Object.assign({}, attribution, { landing_page: window.location.href })
          : attribution,
        experiment: document.documentElement.dataset.experiment || '',
        variant: document.documentElement.dataset.variant || '',
        website: form.elements.website ? String(form.elements.website.value || '') : ''
      };
      if (form.elements.child_age && !form.querySelector('[data-child-fields]').hidden) {
        body.child_age = Number(form.elements.child_age.value);
        body.child_name = String(form.elements.child_name.value || '').trim();
      }
      if (form.elements.experience && form.querySelector('[data-experience-field]') && !form.querySelector('[data-experience-field]').hidden) {
        body.experience = String(form.elements.experience.value || '');
      }
      if (form.elements.offer_option) body.offer_option = form.elements.offer_option.value;

      var controller = 'AbortController' in window ? new AbortController() : null;
      var timeout = controller ? setTimeout(function () { controller.abort(); }, 15000) : null;
      try {
        var response = await fetch('https://alkimi-site.pages.dev/api/lead', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(body),
          signal: controller ? controller.signal : undefined
        });
        var result = await response.json().catch(function () { return {}; });
        if (!response.ok || !result.ok) {
          if (message) message.textContent = responseMessage(response, result);
          return;
        }
        trackLead(form, id, program, source);
        showSuccess();
      } catch (error) {
        if (message) message.textContent = 'We could not confirm your request. Please try again. Your details are still here.';
      } finally {
        if (timeout) clearTimeout(timeout);
        if (submit) {
          submit.disabled = false;
          submit.removeAttribute('aria-busy');
        }
      }
    });
  });
})();
