/* sidc.ai/resume: knowledge graph of the resume, drawn on canvas. No dependencies.
   Data: /resume/graph.json, every node traced to a line in tools/resume/resume.json.
   Two layouts: a constellation (capabilities inside, work, then roles ordered like a clock
   from 2010 at the top, then partners, teaching and writing) and a timeline (years across,
   one lane per kind, capabilities in a column on the right). */
(() => {
  const canvas = document.getElementById('graph-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const stage = canvas.parentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COLORS = {
    role: '#e5d7bb', work: '#8bb99b', capability: '#e2b067', org: '#88b0c4',
    teaching: '#de9580', writing: '#b8abd8', education: '#a9bcb1',
  };
  const LANES = ['role', 'work', 'teaching', 'writing', 'org', 'education'];
  const LANE_NAMES = { role: 'Roles', work: 'Work', teaching: 'Teaching', writing: 'Writing', org: 'Partners', education: 'Education' };
  const Y0 = 2010, Y1 = 2026;
  const INK = '#e5d7bb', VOID = '#08262d';

  let nodes = [], links = [], byId = new Map(), groups = [];
  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 100;
  let layout = 'orbit', alpha = 1, raf = 0, visible = false, ready = false;
  const view = { k: 1, x: 0, y: 0 };
  let hover = null, selected = null, lens = null, query = '';
  let lit = null, litLinks = null, flow = null;
  let drag = null, seeded = false;

  // ───────── data ─────────
  fetch('/resume/graph.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then(init)
    .catch((err) => {
      if (window.console && location.hostname === 'localhost') console.error(err);
      document.getElementById('card-summary').textContent = 'The graph data did not load. The index and the resume itself are unaffected.';
    });

  function init(data) {
    groups = data.groups;
    nodes = data.nodes.map((n) => ({ ...n, x: 0, y: 0, vx: 0, vy: 0, deg: 0, nb: [], phase: Math.random() * 6.283 }));
    nodes.forEach((n) => byId.set(n.id, n));
    links = data.edges
      .filter((e) => byId.has(e.source) && byId.has(e.target))
      .map((e) => ({ ...e, s: byId.get(e.source), t: byId.get(e.target) }));
    links.forEach((l, i) => {
      l.s.deg++; l.t.deg++;
      l.s.nb.push({ n: l.t, l, i }); l.t.nb.push({ n: l.s, l, i });
    });
    nodes.forEach((n) => {
      n.hub = n.id === 'sid';
      n.r = n.hub ? 10 : ({ capability: 5.2, role: 4.4, work: 3.6 }[n.group] || 3.1) + Math.sqrt(n.deg) * 0.75;
      n.year = n.start != null ? (n.start + (n.end ?? Y1)) / 2 : null;
    });
    for (let pass = 0; pass < 3; pass++) {             // undated nodes take the mean year of their dated neighbours
      nodes.forEach((n) => {
        if (n.start != null || n.hub) return;
        if (n.group === 'teaching' || n.group === 'writing') { n.year = Y1; return; }   // current work
        const ys = n.nb.filter((m) => !m.n.hub && m.n.group !== 'capability').map((m) => m.n.year).filter((y) => y != null);
        if (ys.length) n.year = ys.reduce((a, b) => a + b, 0) / ys.length;
      });
    }
    nodes.forEach((n) => { if (n.year == null) n.year = Y1; });
    buildChrome();
    ready = true;
    if (visible) start();
  }

  function start() {                                // seed only once the canvas has a real size
    resize();
    if (!seeded) {
      seed(); seeded = true;
      if (reduce) tick();
    }
    kick();
  }

  // ───────── geometry ─────────
  function resize() {
    const box = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = box.width; H = box.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const cardSide = W > 1100 ? 330 : 0;
    cx = (W - cardSide) / 2 + (cardSide ? 6 : 0);
    cy = H / 2;
    R = W < 600 ? Math.min(cx - 22, H / 2 - 22) : Math.max(110, Math.min(cx - 150, H / 2 - 30));
    setTargets();
  }

  function clockAngle(year) { return -Math.PI / 2 + ((year - Y0) / (Y1 - Y0 + 1.2)) * Math.PI * 2; }
  function mean(list) { return list.reduce((a, b) => a + b, 0) / (list.length || 1); }
  function angleOf(n) { return Math.atan2(n.y - cy, n.x - cx); }

  // Constellation rings: where (roles, education), what (work, teaching, writing), with (partners),
  // and on the outside what it proves (capabilities), so their labels have open space.
  const RINGS = { role: 0.3, education: 0.3, work: 0.6, teaching: 0.6, writing: 0.6, org: 0.76, capability: 0.9 };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const circMean = (as) => Math.atan2(as.reduce((s, a) => s + Math.sin(a), 0), as.reduce((s, a) => s + Math.cos(a), 0));
  const cardW = () => (W > 1100 ? 346 : 0);
  const capX = () => W - cardW() - 180;
  const TL = () => ({ left: 108, right: cardW() + 370, top: 46, bottom: 26 });
  let laneBands = [];

  function seed() {
    // Roles and education go round in order, evenly, starting at the top: the inner ring reads like a clock.
    const inner = nodes.filter((n) => !n.hub && (n.group === 'role' || n.group === 'education'))
      .sort((p, q) => (p.start ?? p.year) - (q.start ?? q.year));
    inner.forEach((n, i) => { n.clock = -Math.PI / 2 + (i / inner.length) * Math.PI * 2; });
    nodes.forEach((n) => {
      if (n.hub) { n.x = cx; n.y = cy; return; }
      if (n.clock == null) n.clock = clockAngle(n.year);
      n.ang = n.clock;
      const r = reduce ? R * (RINGS[n.group] || 0.8) : 4;
      n.x = cx + Math.cos(n.ang) * r; n.y = cy + Math.sin(n.ang) * r;
    });
    setTargets();
  }

  function orbitAngles() {
    const rings = new Map();
    nodes.forEach((n) => {
      if (n.hub) return;
      const k = RINGS[n.group] || 0.8;
      if (!rings.has(k)) rings.set(k, []);
      rings.get(k).push(n);
    });
    for (let it = 0; it < 600; it++) {
      for (const n of nodes) {
        if (n.hub) continue;
        const nb = n.nb.filter((m) => !m.n.hub).map((m) => m.n.ang);
        if (n.group === 'role' || n.group === 'education') {
          n.ang += wrap(n.clock - n.ang) * 0.25;           // roles keep their place on the clock
          if (nb.length) n.ang += wrap(circMean(nb) - n.ang) * 0.015;
        } else if (nb.length) n.ang += wrap(circMean(nb) - n.ang) * 0.06;
      }
      for (const [, list] of rings) for (let pass = 0; pass < 3; pass++) {   // spread each ring evenly, keeping its order
        const gap = (Math.PI * 2 / list.length) * 0.97;
        list.forEach((n) => { n.ang = wrap(n.ang); });
        list.sort((p, q) => p.ang - q.ang);
        for (let i = 0; i < list.length; i++) {
          const p = list[i], q = list[(i + 1) % list.length];
          const d = i === list.length - 1 ? q.ang + Math.PI * 2 - p.ang : q.ang - p.ang;
          if (d < gap) { const push = (gap - d) / 2; p.ang -= push; q.ang += push; }
        }
      }
    }
  }

  function timelineSlots() {
    const { left, right, top, bottom } = TL();
    const usable = W - left - right;
    const ROW = 16;
    ctx.font = '400 12px "Source Serif 4", Georgia, serif';
    const packed = LANES.map((g) => {                     // pack labels into rows, like a gantt chart
      const list = nodes.filter((n) => n.group === g && !n.hub).sort((p, q) => p.year - q.year);
      const ends = [];
      list.forEach((n) => {
        n.tx = left + ((Math.min(Math.max(n.year, Y0), Y1 + 0.5) - Y0) / (Y1 + 0.5 - Y0)) * usable;
        const w = ctx.measureText(n.label).width + n.r * 2 + 18;
        let row = ends.findIndex((e) => e < n.tx - n.r);
        if (row < 0) row = ends.length;
        ends[row] = n.tx + w;
        n.row = row;
      });
      return { list, rows: Math.max(1, ends.length) };
    });
    const need = packed.reduce((sum, p) => sum + p.rows + 1.4, 0);   // lanes get height by rows needed
    const scale = Math.min(1, (H - top - bottom) / (need * ROW));
    let y = top;
    laneBands = packed.map((p, i) => {
      const h = (p.rows + 1.4) * ROW * scale;
      p.list.forEach((n) => { n.ty = y + h / 2 + (n.row - (p.rows - 1) / 2) * ROW * scale; });
      const band = [LANES[i], y, h];
      y += h;
      return band;
    });
    const caps = nodes.filter((n) => n.group === 'capability');
    caps.forEach((n, i) => { n.tx = capX(); n.ty = top + ((i + 0.5) / caps.length) * (H - top - bottom); });
  }

  function setTargets() {
    if (!nodes.length) return;
    if (layout === 'orbit') {
      orbitAngles();
      nodes.forEach((n) => {
        if (n.hub) { n.tx = cx; n.ty = cy; return; }
        const r = R * (RINGS[n.group] || 0.8);
        n.tx = cx + Math.cos(n.ang) * r; n.ty = cy + Math.sin(n.ang) * r;
      });
    } else {
      timelineSlots();
      const hub = byId.get('sid');
      if (hub) { hub.tx = TL().left - 60; hub.ty = H / 2; }
    }
    alpha = 1;
  }

  // ───────── motion: ease every node to its slot ─────────
  function tick() {
    let moving = 0;
    const k = reduce ? 1 : 0.075;
    for (const n of nodes) {
      if (n === drag || n.tx == null) continue;
      const dx = n.tx - n.x, dy = n.ty - n.y;
      n.x += dx * k; n.y += dy * k;
      moving = Math.max(moving, Math.abs(dx) + Math.abs(dy));
    }
    alpha = moving > 0.3 ? 1 : 0;
  }

  // ───────── highlight state ─────────
  function computeLit() {
    flow = null;
    if (lens) {
      lit = new Set([lens.id]); litLinks = new Set(); flow = new Map();
      for (const m of lens.nb) {
        if (m.n.hub) continue;
        lit.add(m.n.id); litLinks.add(m.i); flow.set(m.i, m.l.s === lens ? -1 : 1);
        if (m.n.group !== 'work') continue;
        for (const k of m.n.nb) {
          if (k.n.hub || k.n.group === 'capability') continue;
          lit.add(k.n.id); litLinks.add(k.i); flow.set(k.i, k.l.t === m.n ? 1 : -1);
        }
      }
      return;
    }
    const focus = selected || hover;
    if (focus) {
      lit = new Set([focus.id]); litLinks = new Set();
      for (const m of focus.nb) {
        if (m.n.hub && !focus.hub && layout === 'time') continue;
        lit.add(m.n.id); litLinks.add(m.i);
      }
      return;
    }
    if (query) {
      const q = query.toLowerCase();
      lit = new Set(nodes.filter((n) => [n.label, n.summary, n.metric, n.start, n.end].join(' ').toLowerCase().includes(q)).map((n) => n.id));
      litLinks = new Set();
      links.forEach((l, i) => { if (lit.has(l.s.id) && lit.has(l.t.id)) litLinks.add(i); });
      return;
    }
    lit = litLinks = null;
  }

  // ───────── drawing ─────────
  function curve(l) {
    const x0 = l.s.x, y0 = l.s.y, x1 = l.t.x, y1 = l.t.y;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    if (layout === 'orbit') return [x0, y0, mx + (cx - mx) * 0.34, my + (cy - my) * 0.34, x1, y1];
    const dx = x1 - x0, dy = y1 - y0;
    return [x0, y0, mx - dy * 0.12, my + dx * 0.12, x1, y1];
  }
  function at(c, t) {
    const u = 1 - t;
    return [u * u * c[0] + 2 * u * t * c[2] + t * t * c[4], u * u * c[1] + 2 * u * t * c[3] + t * t * c[5]];
  }
  function rgba(hex, a) {
    const v = parseInt(hex.slice(1), 16);
    return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`;
  }
  function colorOf(n) { return n.hub ? INK : COLORS[n.group] || INK; }

  function guides() {
    ctx.save();
    ctx.font = '500 9.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = 'rgba(229,215,187,0.34)';
    if (layout === 'orbit') {
      ctx.strokeStyle = 'rgba(229,215,187,0.07)';
      ctx.lineWidth = 1 / view.k;
      const rings = [['role', 'ROLES · IN ORDER, CLOCKWISE'], ['work', 'WORK · TEACHING · WRITING'], ['org', 'PARTNERS'], ['capability', 'WHAT IT PROVES']];
      ctx.textAlign = 'center';
      for (const [g] of rings) {
        const r = R * RINGS[g];
        ctx.setLineDash(g === 'capability' ? [] : [2, 5]);
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.setLineDash([]);
    } else {
      const { left, right, top, bottom } = TL();
      const usable = W - left - right;
      ctx.strokeStyle = 'rgba(229,215,187,0.06)';
      ctx.lineWidth = 1 / view.k;
      ctx.textAlign = 'center';
      for (let y = Y0; y <= Y1; y++) {
        const x = left + ((y - Y0) / (Y1 + 0.5 - Y0)) * usable;
        ctx.beginPath(); ctx.moveTo(x, top - 8); ctx.lineTo(x, H - bottom); ctx.stroke();
        if (y % 2 === 0) ctx.fillText(String(y), x, top - 16);
      }
      ctx.textAlign = 'left';
      laneBands.forEach(([g, y, h], i) => {
        ctx.fillText(LANE_NAMES[g].toUpperCase(), 14, y + h / 2 + 3);
        if (i) { ctx.beginPath(); ctx.moveTo(14, y); ctx.lineTo(capX() - 30, y); ctx.stroke(); }
      });
      ctx.fillText('WHAT IT PROVES', capX() - 8, top - 16);
    }
    ctx.restore();
  }

  function label(n, emphasis) {
    const cap = n.group === 'capability';
    ctx.font = cap || n.hub ? '600 12.5px "Source Serif 4", Georgia, serif' : `${emphasis ? 600 : 400} 12px "Source Serif 4", Georgia, serif`;
    let x, y, align;
    if (layout === 'orbit' && !n.hub) {
      const a = angleOf(n);
      x = n.x + Math.cos(a) * (n.r + 7); y = n.y + Math.sin(a) * (n.r + 7);
      align = Math.cos(a) >= 0 ? 'left' : 'right';
    } else if (n.hub) { x = n.x; y = n.y + n.r + 16; align = 'center'; }
    else { x = n.x + n.r + 6; y = n.y; align = 'left'; }
    const w = ctx.measureText(n.label).width;               // keep labels inside the canvas
    const sx = x * view.k + view.x;
    if (align === 'right' && sx - w * view.k < 6) { align = 'left'; x = n.x + n.r + 6; }
    else if (align === 'left' && sx + w * view.k > W - 6) { align = 'right'; x = n.x - n.r - 6; }
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = VOID; ctx.lineJoin = 'round';
    ctx.strokeText(n.label, x, y);
    ctx.fillStyle = cap ? COLORS.capability : emphasis ? '#f6efe0' : 'rgba(229,215,187,0.82)';
    ctx.fillText(n.label, x, y);
  }

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(dpr * view.k, 0, 0, dpr * view.k, dpr * view.x, dpr * view.y);
    guides();
    const bob = reduce ? 0 : 1;
    const t = now / 1000;
    const pos = (n) => (n.hub || n === drag ? [n.x, n.y] : [n.x + Math.sin(t * 0.55 + n.phase) * 1.3 * bob, n.y + Math.cos(t * 0.47 + n.phase) * 1.3 * bob]);
    const P = new Map(nodes.map((n) => [n, pos(n)]));
    const showHub = layout === 'orbit';

    // edges
    links.forEach((l, i) => {
      if (!showHub && (l.s.hub || l.t.hub)) return;
      const on = litLinks && litLinks.has(i);
      if (litLinks && !on && lit) { ctx.strokeStyle = 'rgba(229,215,187,0.025)'; }
      else if (on) { ctx.strokeStyle = rgba(colorOf(l.s.hub ? l.t : l.s.group === 'role' ? l.t : l.s), 0.62); }
      else ctx.strokeStyle = l.s.hub || l.t.hub ? 'rgba(229,215,187,0.045)' : 'rgba(229,215,187,0.085)';
      ctx.lineWidth = (on ? 1.3 : 0.8) / Math.sqrt(view.k);
      const [a, b] = [P.get(l.s), P.get(l.t)];
      const c = curve({ s: { x: a[0], y: a[1] }, t: { x: b[0], y: b[1] } });
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.quadraticCurveTo(c[2], c[3], c[4], c[5]); ctx.stroke();
      if (on && flow && !reduce && flow.has(i)) {        // evidence travelling toward the capability
        const dir = flow.get(i);
        for (let k = 0; k < 2; k++) {
          let u = (t * 0.42 + k * 0.5 + (i * 0.137) % 1) % 1;
          if (dir < 0) u = 1 - u;
          const [px, py] = at(c, u);
          ctx.fillStyle = rgba(COLORS.capability, 0.9);
          ctx.beginPath(); ctx.arc(px, py, 1.7, 0, Math.PI * 2); ctx.fill();
        }
      }
    });

    // nodes
    const focus = selected || hover;
    for (const n of nodes) {
      if (n.hub && !showHub) continue;
      const [x, y] = P.get(n);
      const dim = lit && !lit.has(n.id);
      const col = colorOf(n);
      ctx.globalAlpha = dim ? 0.16 : 1;
      if (!dim && (n === focus || n === lens || (lit && lit.has(n.id) && (lens || query)))) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, n.r * 5);
        g.addColorStop(0, rgba(col, 0.32)); g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, n.r * 5, 0, Math.PI * 2); ctx.fill();
      }
      if (n.hub) {
        ctx.strokeStyle = rgba(INK, 0.5); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, n.r + 5, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, n.r * 0.55, 0, Math.PI * 2); ctx.fill();
      } else if (n.group === 'capability') {           // a ring with a core, like the thesis mark
        ctx.strokeStyle = col; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(x, y, n.r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, n.r * 0.42, 0, Math.PI * 2); ctx.fill();
      } else if (n.group === 'org') {
        ctx.fillStyle = col; const s = n.r * 1.5; ctx.fillRect(x - s / 2, y - s / 2, s, s);
      } else if (n.group === 'writing' || n.group === 'education') {
        ctx.strokeStyle = col; ctx.lineWidth = 1.3; const s = n.r * 1.6; ctx.strokeRect(x - s / 2, y - s / 2, s, s);
      } else {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, n.r, 0, Math.PI * 2); ctx.fill();
      }
      if (n === selected) {
        ctx.strokeStyle = '#f6efe0'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, n.r + 4.5, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // labels: capabilities and roles always; the rest when lit or hovered
    const zoomedIn = view.k > 1.6;
    for (const n of nodes) {
      if (n.hub && !showHub) continue;
      const isLit = lit && lit.has(n.id);
      const always = n.hub || (W >= 600 && (n.group === 'capability' || layout === 'time'));
      if (lit ? isLit || layout === 'time' : always || zoomedIn) {
        ctx.globalAlpha = lit && !isLit ? 0.2 : 1;
        const save = [n.x, n.y]; [n.x, n.y] = P.get(n);
        label(n, n === focus || n === lens);
        [n.x, n.y] = save;
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    raf = 0;
    if (!visible || !ready) return;
    if (alpha > 0.004 || drag) tick();
    draw(now);
    if (!reduce || alpha > 0.004 || drag) raf = requestAnimationFrame(frame);
  }
  function kick(heat) {
    if (heat) alpha = Math.max(alpha, heat);
    if (!raf && visible && ready) raf = requestAnimationFrame(frame);
  }

  // ───────── card ─────────
  const card = {
    group: document.getElementById('card-group'), title: document.getElementById('card-title'),
    years: document.getElementById('card-years'), metric: document.getElementById('card-metric'),
    summary: document.getElementById('card-summary'), links: document.getElementById('card-links'),
    source: document.getElementById('card-source'),
  };
  const groupName = (g) => (groups.find((x) => x.id === g) || { label: g }).label;
  function years(n) {
    if (n.start == null) return '';
    if (n.end === null || n.end === undefined) return n.start + ' - Present';
    return n.start === n.end ? String(n.start) : n.start + ' - ' + n.end;
  }
  function show(n) {
    card.links.replaceChildren();
    if (!n) {
      card.group.textContent = 'Start here';
      card.title.textContent = 'Siddhartha Chaturvedi';
      card.years.textContent = ''; card.metric.textContent = ''; card.source.textContent = '';
      card.summary.textContent = 'Hover or tap a node to see the fact behind it and what it connects to. Pick a capability above to trace the work that proves it.';
      return;
    }
    card.group.textContent = n.hub ? 'Centre' : groupName(n.group);
    card.title.textContent = n.label;
    card.years.textContent = years(n);
    card.metric.textContent = n.metric || '';
    card.summary.textContent = n.summary || '';
    if (n.url) {
      const a = document.createElement('a');
      a.href = n.url; a.textContent = ' Open'; a.rel = 'noopener';
      card.summary.append(a);
    }
    card.source.textContent = n.source ? 'Source: ' + n.source : '';
    const seen = new Set();
    n.nb.filter((m) => !m.n.hub || n.group === 'role')
      .sort((a, b) => (a.n.group > b.n.group ? 1 : -1))
      .forEach((m) => {
        if (seen.has(m.n.id)) return; seen.add(m.n.id);
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.style.borderLeft = '2px solid ' + colorOf(m.n);
        const verb = document.createElement('i');
        verb.textContent = (m.l.label || m.l.kind) + ' ';
        b.append(verb, document.createTextNode(m.n.label));
        b.addEventListener('click', () => select(m.n));
        li.append(b); card.links.append(li);
      });
  }

  function select(n) {
    selected = n; lens = n && n.group === 'capability' ? n : null;
    syncLenses(); computeLit(); show(n); kick();
  }

  // ───────── chrome: lenses, legend, index, tools ─────────
  function syncLenses() {
    document.querySelectorAll('#graph-lenses button').forEach((b) => b.setAttribute('aria-pressed', String(!!lens && b.dataset.id === lens.id)));
  }
  function buildChrome() {
    const lensBox = document.getElementById('graph-lenses');
    nodes.filter((n) => n.group === 'capability').forEach((n) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.id = n.id; b.textContent = n.label; b.setAttribute('aria-pressed', 'false');
      b.style.setProperty('--lens', COLORS.capability);
      b.addEventListener('click', () => select(lens === n ? null : n));
      lensBox.append(b);
    });
    const legend = document.getElementById('graph-legend');
    groups.forEach((g) => {
      const count = nodes.filter((n) => n.group === g.id && !n.hub).length;
      if (!count) return;
      const s = document.createElement('span');
      const i = document.createElement('i'); i.style.setProperty('--c', COLORS[g.id] || INK);
      s.append(i, document.createTextNode(`${g.label} ${count}`));
      legend.append(s);
    });
    const ix = document.getElementById('graph-index');
    groups.forEach((g) => {
      const list = nodes.filter((n) => n.group === g.id && !n.hub).sort((a, b) => a.label.localeCompare(b.label));
      if (!list.length) return;
      const col = document.createElement('div');
      const h = document.createElement('h3'); h.textContent = g.label; col.append(h);
      list.forEach((n) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = n.label;
        b.addEventListener('click', () => { select(n); stage.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); });
        col.append(b);
      });
      ix.append(col);
    });
    show(null);
  }

  document.querySelectorAll('[data-layout]').forEach((b) => b.addEventListener('click', () => {
    layout = b.dataset.layout;
    document.querySelectorAll('[data-layout]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    view.k = 1; view.x = 0; view.y = 0;
    setTargets(); computeLit();
    if (reduce) tick();
    kick(1);
  }));
  const find = document.getElementById('graph-find');
  find.addEventListener('input', () => { query = find.value.trim(); if (query) { selected = null; lens = null; syncLenses(); } computeLit(); kick(); });
  find.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && lit && lit.size) select(byId.get([...lit][0]));
    if (e.key === 'Escape') { find.value = ''; query = ''; computeLit(); kick(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.documentElement.dataset.view === 'graph' && document.activeElement !== find) { select(null); }
  });

  // ───────── pointer: hover, select, drag a node, pan, pinch-zoom ─────────
  function world(e) {
    const b = canvas.getBoundingClientRect();
    return [(e.clientX - b.left - view.x) / view.k, (e.clientY - b.top - view.y) / view.k];
  }
  function hit(x, y) {
    let best = null, bd = Infinity;
    for (const n of nodes) {
      if (n.hub && layout !== 'orbit') continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < n.r + 9 / view.k && d < bd) { best = n; bd = d; }
    }
    return best;
  }
  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = world(e);
    const n = hit(x, y);
    down = { x: e.clientX, y: e.clientY, n, vx: view.x, vy: view.y, moved: false, touch: e.pointerType === 'touch' };
    if (n && !n.hub) drag = n;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = world(e);
    if (down) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) down.moved = true;
      if (drag && down.moved) { drag.x = x; drag.y = y; kick(); }
      else if (!down.n && down.moved && !down.touch) { view.x = down.vx + dx; view.y = down.vy + dy; kick(); }
      return;
    }
    const n = hit(x, y);
    if (n !== hover) {
      hover = n;
      canvas.classList.toggle('is-hover', !!n);
      if (!selected && !lens) { computeLit(); show(n); }
      kick();
    }
  });
  canvas.addEventListener('pointerup', () => {
    if (down && !down.moved) select(down.n && down.n !== selected ? down.n : null);
    if (drag) { alpha = 1; kick(1); }
    drag = null; down = null;
  });
  canvas.addEventListener('pointerleave', () => {
    if (down) return;
    hover = null; canvas.classList.remove('is-hover');
    if (!selected && !lens) { computeLit(); show(null); }
    kick();
  });
  canvas.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;               // trackpad pinch sends ctrlKey; plain scrolling scrolls the page
    e.preventDefault();
    const b = canvas.getBoundingClientRect();
    const px = e.clientX - b.left, py = e.clientY - b.top;
    const k = Math.min(3, Math.max(0.6, view.k * Math.exp(-e.deltaY * 0.01)));
    view.x = px - ((px - view.x) / view.k) * k; view.y = py - ((py - view.y) / view.k) * k; view.k = k;
    kick();
  }, { passive: false });
  canvas.addEventListener('dblclick', () => { view.k = 1; view.x = 0; view.y = 0; kick(); });

  // ───────── visibility and size ─────────
  function updateVisible() {
    const on = document.documentElement.dataset.view === 'graph' && !document.hidden;
    const was = visible;
    visible = on;
    if (on && !was && ready) requestAnimationFrame(start);
  }
  document.addEventListener('resume:view', updateVisible);
  document.addEventListener('visibilitychange', updateVisible);
  new ResizeObserver(() => { if (visible && ready) { resize(); kick(1); } }).observe(stage);
  updateVisible();
})();
