/* Tracks navigation from permanent program pages to the shared booking flow. */
(function () {
  var program = document.body.getAttribute('data-program') || '';
  document.querySelectorAll('[data-program-cta]').forEach(function (link) {
    link.addEventListener('click', function () {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: 'cta_click',
        lp: program,
        cta_location: link.getAttribute('data-program-cta') || 'section',
        cta_text: (link.textContent || '').trim(),
        program: program
      });
    });
  });
})();
