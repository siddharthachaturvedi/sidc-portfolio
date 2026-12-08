// Slide mode on wide screens; every slide stays readable in order without JavaScript or on phones.
const deck = document.querySelector('.deck');
const stage = deck.querySelector('.stage');
const slides = [...stage.querySelectorAll('.slide')];
const bar = deck.querySelector('.deck-bar');
const previous = bar.querySelector('[data-previous]');
const next = bar.querySelector('[data-next]');
const position = bar.querySelector('output');
const present = bar.querySelector('[data-present]');
const chapterLabel = stage.querySelector('[data-chapter-label]');
const progress = stage.querySelector('.stage-progress');
const contentsLinks = [...deck.querySelectorAll('.contents a')];
const wide = window.matchMedia('(min-width: 64rem)');
const still = window.matchMedia('(prefers-reduced-motion: reduce)');
const darkSlides = ['slide--cover', 'slide--divider', 'slide--evidence'];

let current = 0;

// Toggles: a radio group that shows one matching panel. Without JavaScript every panel shows.
deck.querySelectorAll('[data-toggle]').forEach(toggle => {
  const panels = [...toggle.querySelectorAll('[data-panel]')];
  const fieldset = toggle.querySelector('fieldset');
  const show = value => panels.forEach(panel => { panel.hidden = panel.dataset.panel !== value; });
  fieldset.hidden = false;
  fieldset.addEventListener('change', ({ target }) => show(target.value));
  show(fieldset.querySelector(':checked').value);
});

// Stagger indices for the entrance motion.
slides.forEach(slide => {
  [...slide.children].forEach((el, i) => el.style.setProperty('--i', i));
  slide.querySelectorAll('.stagger').forEach(group => {
    [...group.children].forEach((el, j) => el.style.setProperty('--j', j));
  });
  slide.querySelectorAll('.dot').forEach((dot, d) => dot.style.setProperty('--d', d));
});

function indexFromHash() {
  const i = slides.findIndex(slide => '#' + slide.id === window.location.hash);
  return i < 0 ? 0 : i;
}

function countUp(slide) {
  if (still.matches) return;
  slide.querySelectorAll('[data-count]').forEach(el => {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const suffix = el.dataset.suffix || '';
    const prefix = el.dataset.prefix || '';
    const final = el.textContent;
    const start = performance.now();
    const duration = 1100;
    const tick = now => {
      if (!slide.classList.contains('is-current')) { el.textContent = final; return; }
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = t < 1 ? prefix + (target * eased).toFixed(decimals) + suffix : final;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function render(index, dir) {
  current = index;
  if (!wide.matches && !document.fullscreenElement) {
    deck.classList.remove('is-slides');
    bar.hidden = true;
    slides.forEach(slide => { slide.hidden = false; slide.classList.remove('is-current'); });
    return;
  }
  deck.classList.add('is-slides');
  bar.hidden = false;
  deck.dataset.dir = dir || 'forward';
  const slide = slides[index];
  slides.forEach((s, i) => {
    const on = i === index;
    s.hidden = !on;
    s.classList.toggle('is-current', on);
  });
  deck.dataset.tone = darkSlides.some(c => slide.classList.contains(c)) || slide.classList.contains('slide--oath') ? 'dark' : 'light';
  chapterLabel.textContent = slide.dataset.chapter || '';
  position.textContent = `${index + 1} / ${slides.length}`;
  progress.style.setProperty('--p', (index + 1) / slides.length);
  previous.disabled = index === 0;
  next.disabled = index === slides.length - 1;
  contentsLinks.forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + slide.id));
  countUp(slide);
}

function goTo(index) {
  if (index < 0 || index >= slides.length || index === current) return;
  const dir = index < current ? 'back' : 'forward';
  history.replaceState(null, '', '#' + slides[index].id);
  render(index, dir);
}

previous.addEventListener('click', () => goTo(current - 1));
next.addEventListener('click', () => goTo(current + 1));

window.addEventListener('hashchange', () => {
  const index = indexFromHash();
  render(index, index < current ? 'back' : 'forward');
  if (deck.classList.contains('is-slides')) {
    slides[index].querySelector('h1, h2').focus({ preventScroll: true });
    requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  }
});

wide.addEventListener('change', () => render(current));

document.addEventListener('keydown', event => {
  if (!deck.classList.contains('is-slides')) return;
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const target = event.target;
  if (target.closest('input, textarea, select, [contenteditable], fieldset')) return;
  const onControl = target.closest('a, button, summary');
  const forward = ['ArrowRight', 'PageDown'].includes(event.key) || (event.key === ' ' && !onControl && !event.shiftKey);
  const back = ['ArrowLeft', 'PageUp'].includes(event.key) || (event.key === ' ' && !onControl && event.shiftKey);
  if (forward) { event.preventDefault(); goTo(current + 1); }
  else if (back) { event.preventDefault(); goTo(current - 1); }
  else if (event.key === 'Home') { event.preventDefault(); goTo(0); }
  else if (event.key === 'End') { event.preventDefault(); goTo(slides.length - 1); }
});

if (document.fullscreenEnabled && deck.requestFullscreen) {
  present.hidden = false;
  present.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === deck) await document.exitFullscreen();
      else await deck.requestFullscreen();
    } catch {
      present.focus();
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const active = document.fullscreenElement === deck;
    present.setAttribute('aria-pressed', String(active));
    present.textContent = active ? 'Exit full screen' : 'Present';
    render(current);
  });
}

render(indexFromHash());
if (deck.classList.contains('is-slides') && window.location.hash) {
  window.addEventListener('load', () => window.scrollTo({ top: 0 }), { once: true });
}
