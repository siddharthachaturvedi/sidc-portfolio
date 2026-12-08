const options = document.querySelector('.atlas-options');
const actions = [...document.querySelectorAll('.atlas-action')];

function showAction(value) {
  for (const action of actions) action.hidden = action.dataset.action !== value;
}

options.addEventListener('change', ({ target }) => showAction(target.value));
showAction(options.querySelector(':checked').value);
options.hidden = false;

function revealArchive() {
  const target = document.getElementById(window.location.hash.slice(1));
  const archive = target?.closest('.atlas-archive');
  if (archive && !archive.open) {
    archive.open = true;
    target.scrollIntoView();
  }
}

window.addEventListener('hashchange', revealArchive);
revealArchive();

if ('IntersectionObserver' in window) {
  const chart = document.querySelector('.atlas-chart');
  chart.classList.add('waiting');
  const chartObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    chart.classList.remove('waiting');
    chartObserver.disconnect();
  }, { threshold: 0.15 });
  chartObserver.observe(chart);

  const chapters = document.querySelectorAll('.atlas-chapter');
  const links = document.querySelectorAll('.atlas-index a');
  const chapterObserver = new IntersectionObserver(entries => {
    const active = entries.find(entry => entry.isIntersecting);
    if (!active) return;
    for (const link of links) {
      if (link.hash === '#' + active.target.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }, { rootMargin: '-18% 0px -67% 0px' });
  for (const chapter of chapters) chapterObserver.observe(chapter);
}
