'use strict';

/*
 * Bringdown site script, shared by all eight pages.
 *   1. Mobile navigation
 *   2. Scroll reveals
 *   3. Copy the pasteable prompt (Deal Bringdown page)
 *   4. Light: install steps after a download click, pointer spotlight
 *   5. Interactive sample brief, built from window.BRINGDOWN_DEMO
 *      (compact on the Deal Bringdown page, full on the Sample brief page)
 *   6. Skills catalogue: filters, deep links and the pick list
 *   7. Home: the interest fields compose an email; nothing is sent from the page
 *
 * Only `excerpt` in the demo data is treated as HTML (trusted local data).
 * Every other string is written with textContent.
 */

document.documentElement.classList.add('js', 'app-ready');

/* ---------- small helpers ---------- */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

/* ---------- 1. Mobile navigation ---------- */

(function initNav() {
  const toggle = document.getElementById('nav-toggle');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;

  function setOpen(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close' : 'Menu';
  }

  toggle.addEventListener('click', () => {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
})();

/* ---------- 2. Scroll reveals ---------- */

/*
 * Elements marked data-reveal start hidden (in CSS, only under the `js` class
 * and only when motion is allowed) and gain `is-in` when they scroll into view.
 * Safety: without IntersectionObserver everything is revealed at once, and a
 * timeout reveals anything already on screen that the observer missed.
 */
(function initReveals() {
  const targets = Array.from(document.querySelectorAll('[data-reveal]'));
  if (!targets.length) return;

  const reveal = (node) => node.classList.add('is-in');

  if (!('IntersectionObserver' in window)) {
    targets.forEach(reveal);
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      reveal(entry.target);
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.1 });

  targets.forEach((node) => observer.observe(node));

  const revealOnScreen = () => {
    targets.forEach((node) => {
      if (node.classList.contains('is-in')) return;
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) reveal(node);
    });
  };
  setTimeout(revealOnScreen, 2500);
  window.addEventListener('pageshow', () => setTimeout(revealOnScreen, 2500));
})();

/* ---------- 3. Copy the pasteable prompt ---------- */

(function initCopyPrompt() {
  const button = document.getElementById('copy-prompt');
  const text = document.getElementById('prompt-text');
  const status = document.getElementById('copy-status');
  if (!button || !text || !status) return;

  const label = button.querySelector('.copy-label');
  let resetTimer;

  function showCopied() {
    button.classList.add('is-copied');
    if (label) label.textContent = 'Copied';
    status.textContent = 'Prompt copied. Nothing was sent anywhere.';
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      button.classList.remove('is-copied');
      if (label) label.textContent = 'Copy prompt';
    }, 2600);
  }

  // Fallback: open the block and select the prompt so it can be copied by hand.
  function selectPrompt() {
    const box = text.closest('details');
    if (box) box.open = true;
    const range = document.createRange();
    range.selectNodeContents(text);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    text.focus();
    status.textContent = 'The prompt is selected. Press Ctrl+C or Cmd+C to copy it.';
  }

  button.addEventListener('click', () => {
    status.textContent = '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text.textContent).then(showCopied, selectPrompt);
    } else {
      selectPrompt();
    }
  });
})();

/* ---------- 4. Light: install steps and pointer spotlight ---------- */

/* After a click on the skill download, bring the five install steps into
   view and light them in order: the answer to "now what?". */
(function initInstallLight() {
  const steps = document.querySelector('.install');
  if (!steps) return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[download][href$=".zip"]');
    if (!link) return;
    const rect = steps.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      steps.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
    }
    steps.classList.add('is-in');
    steps.classList.remove('is-lit');
    void steps.offsetWidth;
    // Wait for a smooth scroll to arrive before the rows light.
    setTimeout(() => steps.classList.add('is-lit'), calm.matches ? 0 : 500);
  });
})();

/* A faint light follows the pointer across the doors and offers. The
   position is passed to CSS as custom properties through the CSSOM. */
(function initSpotlight() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.querySelectorAll('.spot').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--x', (event.clientX - rect.left) + 'px');
      card.style.setProperty('--y', (event.clientY - rect.top) + 'px');
    });
  });
})();

/* ---------- 5. Interactive sample brief ---------- */

/*
 * Markup options on #demo:
 *   data-view="partner"   show one view only (no tabs needed)
 *   data-limit="3"        show only the first N findings (Home preview)
 * Tabs, the run note and the raw-output controls are optional in the markup.
 */
(function initDemo() {
  const data = window.BRINGDOWN_DEMO;
  const root = document.getElementById('demo');
  if (!root) return;

  if (!data || !data.views || Object.keys(data.views).length === 0) {
    // The static fallback remains available if the data script fails.
    return;
  }

  const sources = data.sources || {};
  const raw = data.raw || {};
  const onlyView = root.dataset.view && data.views[root.dataset.view] ? root.dataset.view : null;
  const viewKeys = onlyView ? [onlyView] : Object.keys(data.views);
  const limit = parseInt(root.dataset.limit, 10) || 0;

  const tabList = document.getElementById('demo-tabs');
  const panel = document.getElementById('demo-panel');
  const titleEl = document.getElementById('demo-title');
  const introEl = document.getElementById('demo-intro');
  const findingsEl = document.getElementById('demo-findings');
  const aside = document.getElementById('demo-aside');
  const evidence = document.getElementById('evidence');
  const stage = document.getElementById('evidence-stage');
  const evidenceContent = document.getElementById('evidence-content');
  const runEl = document.getElementById('demo-run');
  const rawToggle = document.getElementById('raw-toggle');
  const rawBox = document.getElementById('raw-output');
  const rawText = document.getElementById('raw-text');
  const fallback = document.getElementById('demo-fallback');

  // Below this width the source panel sits directly under the finding that cites it.
  const narrow = window.matchMedia('(max-width: 899px)');

  // Findings sit one heading level below the brief's title.
  const findingTag = 'h' + Math.min(6, parseInt(titleEl.tagName.slice(1), 10) + 1);

  let currentView = viewKeys[0];
  let activeButton = null;
  let ghostTimer;

  /* Run note: one line, built only from the fields that are present. */
  if (runEl) {
    const run = data.run || {};
    const runParts = [run.model, run.date, run.note].filter(Boolean);
    runEl.textContent = runParts.length ? 'Run note: ' + runParts.join(' · ') : '';
  }

  /* Tabs */
  let tabs = [];
  if (tabList && viewKeys.length > 1) {
    tabs = viewKeys.map((key) => {
      const tab = el('button', 'demo__tab', data.views[key].label || key);
      tab.type = 'button';
      tab.id = 'demo-tab-' + key;
      tab.dataset.view = key;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', 'demo-panel');
      tabList.appendChild(tab);
      return tab;
    });

    tabList.addEventListener('click', (event) => {
      const tab = event.target.closest('[role="tab"]');
      if (tab) showView(tab.dataset.view, false);
    });

    tabList.addEventListener('keydown', (event) => {
      const index = tabs.indexOf(document.activeElement);
      if (index < 0) return;
      let target;
      if (event.key === 'ArrowRight') target = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') target = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = tabs.length - 1;
      if (target === undefined) return;
      event.preventDefault();
      showView(tabs[target].dataset.view, true);
    });
  }

  /* Source reference buttons (delegated) */
  findingsEl.addEventListener('click', (event) => {
    const button = event.target.closest('.ref');
    if (button) showSource(button, true);
  });

  /* Raw output */
  if (rawToggle && rawBox) {
    rawToggle.addEventListener('click', () => {
      const open = rawToggle.getAttribute('aria-expanded') !== 'true';
      rawToggle.setAttribute('aria-expanded', String(open));
      rawToggle.textContent = open ? 'Hide raw output' : 'Show raw output';
      rawBox.hidden = !open;
    });
  }

  /* Keep the source panel in the right place when the viewport changes. */
  const onViewportChange = () => placeEvidence();
  if (narrow.addEventListener) narrow.addEventListener('change', onViewportChange);
  else if (narrow.addListener) narrow.addListener(onViewportChange);

  function buildFinding(finding) {
    const item = el('li', 'finding');

    // Three cells, matching the column labels: ID, finding and sources, status.
    item.appendChild(el('span', 'finding-id', finding.id || ''));

    const main = el('div', 'finding__main');
    main.appendChild(el(findingTag, 'finding__title', finding.title || ''));
    if (finding.text) main.appendChild(el('p', 'finding__text', finding.text));

    const refs = Array.isArray(finding.refs) ? finding.refs : [];
    if (refs.length) {
      const list = el('div', 'finding__refs');
      list.appendChild(el('span', 'finding__refs-label', refs.length === 1 ? 'Source' : 'Sources'));
      refs.forEach((ref) => {
        const sourceId = ref[0];
        const button = el('button', 'ref', ref[1] || sourceId);
        button.type = 'button';
        button.dataset.source = sourceId;
        button.setAttribute('aria-pressed', 'false');
        list.appendChild(button);
      });
      main.appendChild(list);
    }

    // Slot the source panel moves into on narrow screens.
    main.appendChild(el('div', 'finding__slot'));

    const status = el('div', 'finding__status');
    if (finding.status) status.appendChild(el('span', 'pill', finding.status));

    // Status follows the ID in reading order; the grid places it in column three.
    item.appendChild(status);
    item.appendChild(main);
    return item;
  }

  function showView(key, moveFocus) {
    const view = data.views[key];
    if (!view) return;
    currentView = key;

    tabs.forEach((tab) => {
      const selected = tab.dataset.view === key;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && moveFocus) tab.focus();
    });
    if (tabs.length) panel.setAttribute('aria-labelledby', 'demo-tab-' + key);

    titleEl.textContent = view.title || '';
    if (introEl) introEl.textContent = view.intro || '';

    // Park the panel in the aside before the findings are rebuilt.
    aside.appendChild(evidence);
    activeButton = null;

    let findings = Array.isArray(view.findings) ? view.findings : [];
    if (limit) findings = findings.slice(0, limit);
    findingsEl.replaceChildren(...findings.map(buildFinding));

    // Restart the stagger for the new set of findings.
    findingsEl.classList.remove('is-fresh');
    void findingsEl.offsetWidth;
    findingsEl.classList.add('is-fresh');

    if (rawText) rawText.textContent = raw[key] || 'No raw output was supplied for this view.';

    const first = findingsEl.querySelector('.ref');
    if (first) showSource(first, false);
    else showEmptyEvidence('This view cites no sources.');
  }

  function showEmptyEvidence(message) {
    evidenceContent.replaceChildren(el('p', 'evidence__empty', message));
    placeEvidence();
  }

  // Leave a fading copy of the outgoing source behind the incoming one.
  function leaveGhost() {
    if (!stage) return;
    const old = stage.querySelector('.evidence__ghost');
    if (old) old.remove();
    const ghost = evidenceContent.cloneNode(true);
    ghost.removeAttribute('id');
    ghost.removeAttribute('aria-live');
    ghost.removeAttribute('aria-atomic');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.className = 'evidence__ghost';
    stage.appendChild(ghost);
    clearTimeout(ghostTimer);
    ghostTimer = setTimeout(() => ghost.remove(), 260);
  }

  function showSource(button, animate) {
    const sourceId = button.dataset.source;
    const source = sources[sourceId];
    activeButton = button;

    findingsEl.querySelectorAll('.ref').forEach((other) => {
      other.setAttribute('aria-pressed', String(other === button));
      other.classList.toggle('is-same-source', other !== button && other.dataset.source === sourceId);
    });

    if (!source) {
      showEmptyEvidence('This source is not included in the sample data.');
      return;
    }

    const samePlace = evidence.parentNode === targetFor(button);
    if (animate && samePlace) leaveGhost();

    const file = el('p', 'evidence__file', source.file || 'Untitled source');
    const meta = el('p', 'evidence__meta', [source.date, source.locator].filter(Boolean).join(' · '));
    const quote = el('blockquote', 'evidence__quote');
    quote.innerHTML = source.excerpt || ''; // trusted local data, see demo-data.js
    const reading = el('p', 'evidence__note', 'Quoted verbatim from the sample matter file.');

    evidenceContent.replaceChildren(file, meta, quote, reading);
    placeEvidence();
    evidence.scrollTop = 0;

    // Restart the entrance and the edge flash so the change of source is noticeable.
    evidenceContent.classList.remove('is-entering');
    evidence.classList.remove('is-flash');
    if (animate) {
      void evidenceContent.offsetWidth;
      evidenceContent.classList.add('is-entering');
      evidence.classList.add('is-flash');
    }
  }

  function targetFor(button) {
    const finding = button ? button.closest('.finding') : null;
    const slot = finding ? finding.querySelector('.finding__slot') : null;
    return narrow.matches && slot ? slot : aside;
  }

  function placeEvidence() {
    const target = targetFor(activeButton);
    if (evidence.parentNode !== target) target.appendChild(evidence);
  }

  showView(currentView, false);
  root.classList.add('is-ready');
  if (fallback) fallback.hidden = true;
})();

/* ---------- 6. Skills catalogue ---------- */

/*
 * The catalogue rows are static HTML (scripts/build-catalogue.py). This adds:
 * a filter by practice area, kind and status, a text filter, a live count,
 * deep links (#litigation-legal selects that area), and a tick box on each
 * coming-soon row that composes the "Email my list" link.
 */
(function initCatalogue() {
  const list = document.getElementById('catalogue');
  const tools = document.getElementById('catalogue-tools');
  if (!list || !tools) return;

  const areasBox = document.getElementById('filter-areas');
  const kindSelect = document.getElementById('filter-kind');
  const kindField = document.getElementById('filter-kind-field');
  const statusSelect = document.getElementById('filter-status');
  const textInput = document.getElementById('filter-text');
  const countEl = document.getElementById('filter-count');
  const emptyEl = document.getElementById('catalogue-empty');
  const pickCount = document.getElementById('pick-count');
  const emailLink = document.getElementById('email-list');

  const sections = Array.from(list.querySelectorAll('.area'));
  const groups = Array.from(list.querySelectorAll('.group'));
  const bodies = Array.from(list.querySelectorAll('.area__body'));
  /* On a phone each theme folds to its heading until it is asked for. */
  const narrow = window.matchMedia('(max-width: 719px)');
  const rows = Array.from(list.querySelectorAll('.skill'));
  const total = rows.length;
  const state = { area: '', kind: '', status: '', text: '' };

  /* Practice-area chips, with counts */
  function addChip(key, label, count) {
    const chip = el('button', 'chip');
    chip.type = 'button';
    chip.dataset.area = key;
    chip.setAttribute('aria-pressed', 'false');
    chip.append(label, el('span', 'chip__n', count));
    areasBox.appendChild(chip);
  }
  addChip('', 'All themes', total);
  sections.forEach((section) => {
    const heading = section.querySelector('h2');
    addChip(section.id, heading ? heading.textContent : section.id,
      section.querySelectorAll('.skill').length);
  });
  const chips = Array.from(areasBox.querySelectorAll('.chip'));

  /* Kinds present in the data. With none, the control is left out. */
  const kinds = Array.from(new Set(rows.map((row) => row.dataset.kind).filter(Boolean))).sort();
  if (kinds.length > 1) {
    kinds.forEach((kind) => {
      const option = el('option', '', kind);
      option.value = kind;
      kindSelect.appendChild(option);
    });
  } else if (kindField) {
    kindField.hidden = true;
  }

  function apply() {
    const needle = state.text.trim().toLowerCase();
    let shown = 0;
    rows.forEach((row) => {
      const match =
        (!state.area || row.dataset.area === state.area) &&
        (!state.kind || row.dataset.kind === state.kind) &&
        (!state.status || row.dataset.status === state.status) &&
        (!needle || row.textContent.toLowerCase().includes(needle));
      row.hidden = !match;
      if (match) shown += 1;
    });
    groups.forEach((group) => {
      group.hidden = !group.querySelector('.skill:not([hidden])');
    });
    sections.forEach((section) => {
      section.hidden = !section.querySelector('.skill:not([hidden])');
    });
    chips.forEach((chip) => {
      chip.setAttribute('aria-pressed', String(chip.dataset.area === state.area));
    });
    if (!narrow.matches || state.area || state.kind || state.status || needle) {
      bodies.forEach((body) => { body.open = true; });
    }
    countEl.textContent = shown === total
      ? 'Showing all ' + total + ' skills'
      : 'Showing ' + shown + ' of ' + total + ' skills';
    emptyEl.hidden = shown !== 0;
  }

  function setArea(key, updateHash) {
    state.area = sections.some((section) => section.id === key) ? key : '';
    if (updateHash && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', state.area ? '#' + state.area : window.location.pathname);
    }
    apply();
  }

  areasBox.addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (chip) setArea(chip.dataset.area, true);
  });
  kindSelect.addEventListener('change', () => { state.kind = kindSelect.value; apply(); });
  statusSelect.addEventListener('change', () => { state.status = statusSelect.value; apply(); });
  textInput.addEventListener('input', () => { state.text = textInput.value; apply(); });
  window.addEventListener('hashchange', () => setArea(window.location.hash.slice(1), false));

  /* Pick the drafts you want tested first */
  const baseHref = emailLink.getAttribute('href');
  const picks = [];

  rows.forEach((row) => {
    if (row.dataset.status === 'available') return;
    const label = el('label', 'skill__pick');
    const box = document.createElement('input');
    box.type = 'checkbox';
    label.append(box, el('span', 'sr-only', 'Test this first: ' + row.dataset.title));
    row.prepend(label);
    picks.push({ box: box, title: row.dataset.title, area: row.dataset.area });
  });
  list.classList.add('has-picks');

  function updatePicks() {
    const chosen = picks.filter((pick) => pick.box.checked);
    if (!chosen.length) {
      pickCount.textContent = 'Tick the drafts you want tested first.';
      emailLink.setAttribute('href', baseHref);
      return;
    }
    pickCount.textContent = chosen.length === 1
      ? '1 draft picked.'
      : chosen.length + ' drafts picked.';
    const body = 'These are the Bringdown drafts we would like tested first:\r\n\r\n' +
      chosen.map((pick) => '- ' + pick.title).join('\r\n') +
      '\r\n\r\nFirm name: \r\n';
    emailLink.setAttribute('href', baseHref + '&body=' + encodeURIComponent(body));
  }
  list.addEventListener('change', (event) => {
    if (event.target.matches('.skill__pick input')) updatePicks();
  });

  if (narrow.matches) bodies.forEach((body) => { body.open = false; });
  narrow.addEventListener('change', apply);

  tools.hidden = false;
  updatePicks();
  setArea(window.location.hash.slice(1), false);
})();

/* ---------- 7. Home: express interest ---------- */

(function initInterest() {
  const fields = document.getElementById('interest-fields');
  const link = document.getElementById('interest-email');
  if (!fields || !link) return;

  const address = link.getAttribute('href').split('?')[0];

  function value(id) {
    const node = document.getElementById(id);
    return node ? node.value.trim() : '';
  }

  function update() {
    const picked = Array.from(fields.querySelectorAll('#interest-areas input:checked'))
      .map((box) => box.value);
    const firm = value('interest-firm');
    const lines = [
      'We are interested in Bringdown.',
      '',
      'Name: ' + value('interest-name'),
      'Firm or organization: ' + firm,
      'Role: ' + value('interest-role'),
      'Lawyers at the firm: ' + value('interest-size'),
      'Microsoft 365 Copilot today: ' + value('interest-copilot'),
      'What we would use: ' + picked.join(', '),
      'How we would want to get it: ' + value('interest-model'),
      '',
      'Anything else: ',
      ''
    ];
    const subject = 'Bringdown: interest' + (firm ? ' from ' + firm : '');
    link.setAttribute('href', address + '?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(lines.join('\r\n')));
  }

  fields.addEventListener('input', update);
  fields.addEventListener('change', update);
  fields.hidden = false;
  update();
})();
