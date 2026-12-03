(() => {
  const data = window.AlkimiSchedule;
  const controls = [...document.querySelectorAll('[data-schedule-filter]')];
  if (!data || !controls.length) return;
  const slots = [...document.querySelectorAll('[data-slot]')];
  const status = document.querySelector('[data-schedule-status]');
  const cta = document.querySelector('[data-schedule-book]');
  function choose(program, updateURL = true) {
    if (!controls.some(button => button.dataset.scheduleFilter === program)) program = 'all';
    controls.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.scheduleFilter === program)));
    slots.forEach(slot => {
      slot.hidden = program !== 'all' && !slot.dataset.slotPrograms.split(',').includes(program);
      slot.querySelectorAll('[data-slot-program]').forEach(label => {
        label.hidden = program !== 'all' && label.dataset.slotProgram !== program;
      });
    });
    document.querySelectorAll('.schedule-day').forEach(day => {
      day.querySelector('[data-day-empty]').hidden = [...day.querySelectorAll('[data-slot]')].some(slot => !slot.hidden);
    });
    const count = slots.filter(slot => !slot.hidden).length;
    status.textContent = program === 'all' ? 'Showing all classes.' : `${data.programs[program].name} · ${count} weekly class ${count === 1 ? 'time' : 'times'}`;
    cta.href = '/book/' + (program === 'all' ? '' : `?program=${encodeURIComponent(program)}`);
    const label = program === 'all' ? 'Request a class' : `Try ${data.programs[program].name}`;
    cta.firstChild.textContent = label + ' ';
    if (updateURL) {
      const url = new URL(location.href);
      if (program === 'all') url.searchParams.delete('program');
      else url.searchParams.set('program', program);
      history.replaceState(null, '', url);
    }
  }
  controls.forEach(button => button.addEventListener('click', () => choose(button.dataset.scheduleFilter)));
  choose(new URL(location.href).searchParams.get('program') || 'all', false);
})();
