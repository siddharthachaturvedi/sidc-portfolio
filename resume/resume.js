/* sidc.ai/resume: view switch, prompt copy and chat links. No dependencies. */
(() => {
  const root = document.documentElement;
  const VIEWS = ['human', 'agents', 'graph', 'pdf'];
  const AGENT_URL = 'https://sidc.ai/resume/agent.md';

  // ───────── views: Human, Agents, Graph, PDF ─────────
  const buttons = [...document.querySelectorAll('.view-switch button')];
  function setView(view, push) {
    if (!VIEWS.includes(view)) view = 'human';
    root.dataset.view = view;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.body).backgroundColor;
    if (push) history.replaceState(null, '', view === 'human' ? location.pathname + location.search : '#' + view);
    document.dispatchEvent(new CustomEvent('resume:view', { detail: view }));
  }
  buttons.forEach((b) => b.addEventListener('click', () => setView(b.dataset.view, true)));
  document.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    setView(a.dataset.goto, true);
    const target = document.querySelector(a.getAttribute('href'));
    if (target) target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
  const fromHash = location.hash.slice(1);
  setView(VIEWS.includes(fromHash) ? fromHash : 'human', false);
  window.addEventListener('hashchange', () => setView(location.hash.slice(1), false));

  // ───────── the prompt ─────────
  // ?role=<posting URL or role name> tailors the line so the AI does not need to ask.
  const promptEl = document.getElementById('prompt');
  const base = promptEl.textContent.trim();
  const role = (new URLSearchParams(location.search).get('role') || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 300);
  let prompt = base;
  if (role) {
    const isUrl = /^https?:\/\/[^\s]+$/i.test(role);
    prompt = isUrl
      ? `Using only ${AGENT_URL} and this job posting, ${role}, tell me why Sid Chaturvedi is a fit and where the gaps are.`
      : `Using only ${AGENT_URL} and what you know of this role, "${role}", tell me why Sid Chaturvedi is a fit and where the gaps are. Ask me for the posting link if you need more detail.`;
    promptEl.textContent = prompt;
  }

  async function copy(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement('textarea');
      t.value = text;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    if (btn) {
      const label = btn.textContent;
      btn.dataset.done = 'true';
      btn.textContent = 'Copied';
      setTimeout(() => { btn.textContent = label; delete btn.dataset.done; }, 1600);
    }
  }

  let agentText = null;
  async function fullText() {
    if (agentText === null) {
      const pre = document.getElementById('agent-md');
      try {
        const r = await fetch('/resume/agent.md', { cache: 'no-cache' });
        agentText = r.ok ? await r.text() : pre.textContent;
      } catch {
        agentText = pre ? pre.textContent : '';
      }
    }
    return prompt + '\n\n---\n' + agentText;
  }

  document.getElementById('copy-prompt').addEventListener('click', (e) => copy(prompt, e.currentTarget));
  document.getElementById('copy-full').addEventListener('click', async (e) => copy(await fullText(), e.currentTarget));
  document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => {
    copy(document.getElementById(b.dataset.copy).textContent.trim(), b);
  }));

  // Chat links: prefill where the service supports ?q=, and copy first so a paste always works.
  document.querySelectorAll('[data-chat]').forEach((a) => {
    a.href = a.dataset.chat + encodeURIComponent(prompt);
    a.target = '_blank';
    a.rel = 'noopener';
    a.addEventListener('click', () => { copy(prompt); });
  });
})();
