'use strict';
const KEY = 'homebudget-v1';
const CATS = {
  income: ['Salary', 'Freelance', 'Investments', 'Rental', 'Other income'],
  expense: ['Housing', 'Groceries', 'Dining', 'Transport', 'Utilities', 'Healthcare', 'Entertainment', 'Shopping', 'Education', 'Savings', 'Other']
};
const ICONS = { Salary: '💼', Freelance: '🧑‍💻', Investments: '📈', Rental: '🏠', 'Other income': '💰', Housing: '🏡', Groceries: '🛒', Dining: '🍽️', Transport: '🚌', Utilities: '💡', Healthcare: '🩺', Entertainment: '🎬', Shopping: '🛍️', Education: '🎓', Savings: '🐷', Other: '📦' };
const COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d', '#ea580c', '#475569', '#0d9488'];
const MEMBERS = ['Alex', 'Sam', 'Kids', 'Shared'];
let state = load();
let currentMonth = new Date().toISOString().slice(0, 7);
let editingId = null;

function defaults() { return { txs: [], budgets: {}, bills: [], goals: [], accounts: ['Main bank', 'Cash', 'Credit card'], opening: {}, theme: 'light' }; }
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.txs)) return Object.assign(defaults(), s);
  } catch (e) {}
  return defaults();
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
function fmt(n) { const v = Number(n); return (v < 0 ? '-$' : '$') + Math.abs(v).toFixed(2); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
const $ = id => document.getElementById(id);
function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
function icon(cat) { return ICONS[cat] || '•'; }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function daysInMonth(ym) { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); }
function shiftYM(ym, n) { const d = new Date(ym + '-01T00:00:00'); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 7); }
function todayStr() { return new Date().toISOString().slice(0, 10); }

function monthTxs(ym) { return state.txs.filter(t => t.date.startsWith(ym || currentMonth)); }
function sums(txs) {
  return {
    inc: txs.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0),
    exp: txs.filter(t => t.type === 'expense').reduce((a, t) => a + t.amount, 0)
  };
}

function render() {
  document.documentElement.dataset.theme = state.theme || 'light';
  $('themeToggle').textContent = state.theme === 'dark' ? '☀️ Light' : '🌙 Dark';
  $('monthPicker').value = currentMonth;
  const txs = monthTxs();
  const { inc, exp } = sums(txs);
  const prev = sums(monthTxs(shiftYM(currentMonth, -1)));
  $('sumIncome').textContent = fmt(inc);
  $('sumExpense').textContent = fmt(exp);
  $('sumBalance').textContent = fmt(inc - exp);
  $('sumBalance').style.color = inc - exp >= 0 ? 'var(--in)' : 'var(--out)';
  $('sumRate').textContent = inc > 0 ? Math.round((inc - exp) / inc * 100) + '%' : '—';
  setDelta('deltaIncome', inc, prev.inc, 'vs last month', true);
  setDelta('deltaExpense', exp, prev.exp, 'vs last month', false);
  setDelta('deltaBalance', inc - exp, prev.inc - prev.exp, 'vs last month', true);
  $('deltaRate').textContent = prev.inc > 0 ? 'last month: ' + Math.round((prev.inc - prev.exp) / prev.inc * 100) + '%' : '';
  renderAccounts(); renderInsights(txs, inc, exp); renderBudgets(txs); renderDonut(txs); renderCatBars(txs);
  renderTrend(); renderBars(); renderBills(); renderGoals(); renderTable(txs); renderAlerts(txs);
}
function setDelta(id, cur, prev, label, goodWhenUp) {
  const el = $(id);
  if (!prev) { el.textContent = ''; return; }
  const d = cur - prev, pct = Math.round(Math.abs(d) / Math.abs(prev) * 100);
  const up = d >= 0, good = up === goodWhenUp;
  el.innerHTML = `<b class="${good ? 'up' : 'down'}">${up ? '▲' : '▼'} ${fmt(Math.abs(d))} (${pct}%)</b> ${label}`;
}

function renderAccounts() {
  $('accountChips').innerHTML = state.accounts.map(a => {
    const bal = (state.opening[a] || 0) + state.txs.filter(t => (t.account || state.accounts[0]) === a).reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
    return `<div class="chip"><div class="k">🏦 ${esc(a)}</div><div class="v ${bal < 0 ? 'neg' : ''}">${fmt(bal)}</div></div>`;
  }).join('') || '<p class="muted">No accounts yet.</p>';
  $('txAccount').innerHTML = state.accounts.map(a => `<option>${esc(a)}</option>`).join('');
  const f = $('txAccountFilter');
  const cur = f.value;
  f.innerHTML = '<option value="all">All accounts</option>' + state.accounts.map(a => `<option>${esc(a)}</option>`).join('');
  f.value = [...f.options].some(o => o.value === cur) ? cur : 'all';
}

function renderInsights(txs, inc, exp) {
  const now = todayStr();
  const isCurrent = currentMonth === now.slice(0, 7);
  const elapsed = isCurrent ? Number(now.slice(8, 10)) : daysInMonth(currentMonth);
  const dim = daysInMonth(currentMonth);
  const projected = elapsed > 0 ? exp / elapsed * dim : 0;
  const byCat = {};
  txs.filter(t => t.type === 'expense').forEach(t => { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  const biggest = txs.filter(t => t.type === 'expense').sort((a, b) => b.amount - a.amount)[0];
  const byMember = {};
  txs.filter(t => t.type === 'expense').forEach(t => { const m = t.member || 'Shared'; byMember[m] = (byMember[m] || 0) + t.amount; });
  const topMember = Object.entries(byMember).sort((a, b) => b[1] - a[1])[0];
  const cards = [
    { k: 'Projected month-end spend', v: fmt(projected), s: `at the current pace (${fmt(exp / Math.max(1, elapsed))}/day over ${elapsed} days)` },
    { k: 'Daily average spend', v: fmt(exp / Math.max(1, elapsed)), s: `${txs.length} transactions this month` },
    { k: 'Top category', v: top ? `${icon(top[0])} ${top[0]}` : '—', s: top ? `${fmt(top[1])} · ${Math.round(top[1] / exp * 100)}% of spending` : 'no expenses yet' },
    { k: 'Biggest expense', v: biggest ? fmt(biggest.amount) : '—', s: biggest ? `${esc(biggest.note || biggest.category)} · ${biggest.date}` : '' },
    { k: 'Top spender', v: topMember ? topMember[0] : '—', s: topMember ? `${fmt(topMember[1])} of household spending` : '' },
    { k: 'Free to spend', v: fmt(Math.max(0, inc - exp)), s: inc > 0 ? `after ${fmt(exp)} of expenses on ${fmt(inc)} income` : 'add income to see this' }
  ];
  $('insights').innerHTML = cards.map(c => `<div class="insight"><div class="k">${c.k}</div><div class="v">${c.v}</div><div class="s">${c.s}</div></div>`).join('');
}

function renderAlerts(txs) {
  const over = [], warn = [];
  for (const [cat, limit] of Object.entries(state.budgets)) {
    if (!limit) continue;
    const spent = txs.filter(t => t.type === 'expense' && t.category === cat).reduce((a, t) => a + t.amount, 0);
    if (spent > limit) over.push(`${cat} is over budget by ${fmt(spent - limit)}`);
    else if (spent >= limit * 0.8) warn.push(`${cat} has used ${Math.round(spent / limit * 100)}% of its budget`);
  }
  const due = state.bills.map(billStatus).filter(s => s.days <= 3);
  const billTxt = due.map(s => s.days < 0 ? `${s.bill.name} bill (${fmt(s.bill.amount)}) is ${-s.days}d overdue` : `${s.bill.name} bill (${fmt(s.bill.amount)}) is due ${s.days === 0 ? 'today' : 'in ' + s.days + 'd'}`).join('; ');
  const b = $('alertBanner');
  const parts = [];
  if (over.length) parts.push('⚠ Over budget: ' + over.join('; '));
  if (warn.length) parts.push('Heads up: ' + warn.join('; '));
  if (billTxt) parts.push('🧾 Bills: ' + billTxt);
  if (parts.length) { b.className = 'alert' + (over.length || due.some(s => s.days < 0) ? '' : ' warn'); b.textContent = parts.join(' · '); }
  else { b.className = 'alert hidden'; b.textContent = ''; }
}

function renderBudgets(txs) {
  const el = $('budgetList');
  const entries = Object.entries(state.budgets);
  if (!entries.length) { el.innerHTML = '<p class="muted">No budget goals yet — set one above, e.g. Groceries $600.</p>'; return; }
  const now = todayStr();
  const pacePct = currentMonth === now.slice(0, 7) ? Number(now.slice(8, 10)) / daysInMonth(currentMonth) * 100 : 100;
  el.innerHTML = entries.map(([cat, limit]) => {
    const spent = txs.filter(t => t.type === 'expense' && t.category === cat).reduce((a, t) => a + t.amount, 0);
    const pct = limit ? Math.min(100, spent / limit * 100) : 0;
    const cls = spent > limit ? 'over' : pct >= 80 ? 'warn' : '';
    const sub = spent > limit ? `<span class="down">over by ${fmt(spent - limit)}</span>` : `${fmt(limit - spent)} left · ${spent / (limit || 1) * 100 > pacePct ? '<span class="down">spending faster than the calendar</span>' : '<span class="up">on pace</span>'}`;
    return `<div class="budget-row"><button class="del" data-del-budget="${esc(cat)}" title="Remove">×</button>
      <div class="head"><span>${icon(cat)} ${esc(cat)}</span><span>${fmt(spent)} / ${fmt(limit)} (${Math.round(spent / (limit || 1) * 100)}%)</span></div>
      <div class="bar"><i class="${cls}" style="width:${pct}%"></i><span class="pace" style="left:${pacePct}%"></span></div>
      <div class="sub muted">${sub}</div></div>`;
  }).join('');
  el.querySelectorAll('[data-del-budget]').forEach(btn => btn.addEventListener('click', () => { delete state.budgets[btn.dataset.delBudget]; save(); render(); }));
}

function expenseByCat(txs) {
  const byCat = {};
  txs.filter(t => t.type === 'expense').forEach(t => { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
  return Object.entries(byCat).sort((a, b) => b[1] - a[1]);
}
function catColor(cat) { const i = CATS.expense.indexOf(cat); return COLORS[(i < 0 ? 0 : i) % COLORS.length]; }

function renderDonut(txs) {
  const entries = expenseByCat(txs);
  const total = entries.reduce((a, e) => a + e[1], 0);
  const svg = $('donut'), legend = $('legend');
  if (!total) { svg.innerHTML = '<circle cx="110" cy="110" r="80" fill="none" class="donut-track" stroke-width="26"/><text x="110" y="115" text-anchor="middle" fill="#64748b" font-size="13">No expenses</text>'; legend.innerHTML = ''; return; }
  let angle = -90, parts = '';
  entries.forEach(([cat, amt]) => {
    const frac = amt / total, a2 = angle + frac * 360;
    const r = 80, cx = 110, cy = 110;
    const p = a => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
    const [x1, y1] = p(angle), [x2, y2] = p(a2);
    parts += `<path d="M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${frac > 0.5 ? 1 : 0},1 ${x2},${y2} Z" fill="${catColor(cat)}"><title>${esc(cat)}: ${fmt(amt)}</title></path>`;
    angle = a2;
  });
  svg.innerHTML = parts + `<circle cx="110" cy="110" r="46" class="donut-center"/><text x="110" y="106" text-anchor="middle" font-size="12" fill="${cssVar('--muted')}">Total</text><text x="110" y="126" text-anchor="middle" font-size="15" font-weight="700" fill="${cssVar('--ink')}">${fmt(total)}</text>`;
  legend.innerHTML = entries.map(([cat, amt]) => `<div><span class="sw" style="background:${catColor(cat)}"></span>${icon(cat)} ${esc(cat)} — ${fmt(amt)} (${Math.round(amt / total * 100)}%)</div>`).join('');
}

function renderCatBars(txs) {
  const entries = expenseByCat(txs).slice(0, 6);
  const max = Math.max(1, ...entries.map(e => e[1]));
  $('catBars').innerHTML = entries.length ? entries.map(([cat, amt]) => `<div class="catbar"><div class="head"><span>${icon(cat)} ${esc(cat)}</span><span>${fmt(amt)}</span></div><div class="bar"><i style="width:${amt / max * 100}%;background:${catColor(cat)}"></i></div></div>`).join('') : '<p class="muted">No expenses this month.</p>';
}

function lastMonths(n) { const out = []; for (let i = n - 1; i >= 0; i--) out.push(shiftYM(currentMonth, -i)); return out; }

function renderBars() {
  const cv = $('barChart'); if (!cv.getContext) return;
  const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height);
  const months = lastMonths(6);
  const data = months.map(m => { const s = sums(monthTxs(m)); return { m, inc: s.inc, exp: s.exp }; });
  const max = Math.max(1, ...data.map(d => Math.max(d.inc, d.exp)));
  const base = 238, top = 34, bw = 30, gap = (cv.width - 50) / data.length;
  const line = cssVar('--line'), muted = cssVar('--muted');
  ctx.font = '11px system-ui'; ctx.textAlign = 'right';
  for (let g = 0; g <= 4; g++) {
    const y = base - (base - top) * g / 4;
    ctx.strokeStyle = line; ctx.beginPath(); ctx.moveTo(48, y); ctx.lineTo(cv.width - 8, y); ctx.stroke();
    ctx.fillStyle = muted; ctx.fillText(g === 0 ? '$0' : '$' + Math.round(max * g / 4), 44, y + 4);
  }
  ctx.textAlign = 'center';
  data.forEach((d, i) => {
    const x = 58 + i * gap;
    ctx.fillStyle = cssVar('--in'); ctx.fillRect(x, base - d.inc / max * (base - top), bw, d.inc / max * (base - top));
    ctx.fillStyle = cssVar('--out'); ctx.fillRect(x + bw + 5, base - d.exp / max * (base - top), bw, d.exp / max * (base - top));
    ctx.fillStyle = muted; ctx.fillText(d.m.slice(5) + '/' + d.m.slice(2, 4), x + bw, base + 16);
  });
  ctx.fillStyle = cssVar('--in'); ctx.fillText('■ Income', 96, 16);
  ctx.fillStyle = cssVar('--out'); ctx.fillText('■ Expenses', 168, 16);
  ctx.fillStyle = muted; ctx.fillText('Monthly income vs expenses', cv.width / 2, cv.height - 2);
}

function renderTrend() {
  const cv = $('trendChart'); if (!cv.getContext) return;
  const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height);
  const months = lastMonths(6);
  const data = months.map(m => { const s = sums(monthTxs(m)); return { m, inc: s.inc, exp: s.exp, net: s.inc - s.exp }; });
  let run = 0; data.forEach(d => { run += d.net; d.cum = run; });
  const maxV = Math.max(1, ...data.map(d => Math.max(d.inc, d.exp)));
  const minC = Math.min(0, ...data.map(d => d.cum)), maxC = Math.max(1, ...data.map(d => d.cum));
  const W = cv.width, H = cv.height, L = 48, R = 10, T = 26, B = 26;
  const X = i => L + i * (W - L - R) / (data.length - 1);
  const Yv = v => T + (1 - v / maxV) * (H - T - B) * 0.62;
  const Yc = v => T + (1 - (v - minC) / (maxC - minC)) * (H - T - B);
  const line = cssVar('--line'), muted = cssVar('--muted');
  ctx.font = '11px system-ui';
  for (let g = 0; g <= 3; g++) {
    const y = T + (H - T - B) * g / 3;
    ctx.strokeStyle = line; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(W - R, y); ctx.stroke();
  }
  // cumulative balance area
  ctx.beginPath();
  data.forEach((d, i) => { const x = X(i), y = Yc(d.cum); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.lineTo(X(data.length - 1), H - B); ctx.lineTo(X(0), H - B); ctx.closePath();
  ctx.fillStyle = cssVar('--accent') + '2e'; ctx.fill();
  const drawLine = (get, color, label, lx) => {
    ctx.beginPath();
    data.forEach((d, i) => { const x = X(i), y = get(d); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.stroke(); ctx.lineWidth = 1;
    data.forEach((d, i) => { ctx.beginPath(); ctx.arc(X(i), get(d), 3.5, 0, 7); ctx.fillStyle = color; ctx.fill(); });
    ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.fillText('— ' + label, lx, 14);
  };
  drawLine(d => Yv(d.inc), cssVar('--in'), 'Income', L);
  drawLine(d => Yv(d.exp), cssVar('--out'), 'Expenses', L + 78);
  drawLine(d => Yc(d.cum), cssVar('--accent'), 'Cumulative balance', L + 168);
  ctx.fillStyle = muted;
  data.forEach((d, i) => { ctx.textAlign = i === 0 ? 'left' : i === data.length - 1 ? 'right' : 'center'; ctx.fillText(d.m.slice(5) + '/' + d.m.slice(2, 4), X(i), H - 8); });
  ctx.textAlign = 'right'; ctx.fillText('$' + Math.round(maxC), L - 5, Yc(maxC) + 4); ctx.fillText('cum.', L - 5, Yc(maxC) + 17);
}

// ---- Recurring bills ----
function billStatus(bill) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const mk = (yy, mm) => yy + '-' + String(mm + 1).padStart(2, '0');
  let dueY = y, dueM = m;
  if (bill.lastPaid === mk(y, m)) { const d = new Date(y, m + 1, 1); dueY = d.getFullYear(); dueM = d.getMonth(); }
  const day = Math.min(bill.day, new Date(dueY, dueM + 1, 0).getDate());
  const due = new Date(dueY, dueM, day);
  const today = new Date(y, m, now.getDate());
  return { bill, dueDate: due.toISOString().slice(0, 10), days: Math.round((due - today) / 86400000) };
}
function renderBills() {
  const list = state.bills.map(billStatus).sort((a, b) => a.days - b.days);
  const dueCount = list.filter(s => s.days <= 3).length;
  const badge = $('billsDue');
  badge.className = 'badge' + (list.some(s => s.days < 0) ? '' : ' soon') + (dueCount ? '' : ' hidden');
  badge.textContent = dueCount ? dueCount + ' due soon' : '';
  $('billList').innerHTML = list.length ? list.map(({ bill, dueDate, days }) => {
    const due = days < 0 ? `<span class="due overdue">${-days}d overdue</span>` : days === 0 ? '<span class="due overdue">due today</span>' : days <= 7 ? `<span class="due soon">in ${days}d</span>` : `<span class="due">in ${days}d</span>`;
    return `<div class="bill-row"><button class="del" data-del-bill="${bill.id}" title="Remove">×</button>
      <div class="head"><span>${icon(bill.category)} <b>${esc(bill.name)}</b> · ${fmt(bill.amount)}</span><span>${due}</span></div>
      <div class="sub muted small">${esc(bill.category)} · due day ${bill.day} · next ${dueDate} <button class="pay" data-pay-bill="${bill.id}">Mark paid</button></div></div>`;
  }).join('') : '<p class="muted">No recurring bills yet — add rent, utilities, subscriptions…</p>';
  $('billList').querySelectorAll('[data-del-bill]').forEach(b => b.addEventListener('click', () => { state.bills = state.bills.filter(x => x.id !== b.dataset.delBill); save(); render(); }));
  $('billList').querySelectorAll('[data-pay-bill]').forEach(b => b.addEventListener('click', () => {
    const bill = state.bills.find(x => x.id === b.dataset.payBill); if (!bill) return;
    const st = billStatus(bill);
    state.txs.push({ id: uid(), date: todayStr(), type: 'expense', category: bill.category, note: 'Bill: ' + bill.name, amount: bill.amount, account: state.accounts[0], member: 'Shared' });
    bill.lastPaid = st.dueDate.slice(0, 7);
    save(); render();
  }));
}

// ---- Savings goals ----
function renderGoals() {
  $('goalList').innerHTML = state.goals.length ? state.goals.map(g => {
    const pct = Math.min(100, g.target ? g.saved / g.target * 100 : 0);
    const left = Math.max(0, g.target - g.saved);
    let eta = '';
    if (g.deadline && left > 0) {
      const months = Math.max(1, Math.round((new Date(g.deadline) - new Date()) / 2629800000));
      eta = ` · save ${fmt(left / months)}/mo to hit ${g.deadline}`;
    }
    return `<div class="goal-row"><button class="del" data-del-goal="${g.id}" title="Remove">×</button>
      <div class="head"><span>🎯 <b>${esc(g.name)}</b></span><span>${fmt(g.saved)} / ${fmt(g.target)} (${Math.round(pct)}%)</span></div>
      <div class="bar"><i style="width:${pct}%;background:var(--accent2)"></i></div>
      <div class="sub muted small">${left > 0 ? fmt(left) + ' to go' + eta : '🎉 Goal reached!'}</div>
      ${left > 0 ? `<div class="add-saved"><input type="number" min="0.01" step="0.01" placeholder="Add savings $" data-goal-amt="${g.id}"><button data-add-goal="${g.id}">Add</button></div>` : ''}
    </div>`;
  }).join('') : '<p class="muted">No savings goals yet — a vacation, an emergency fund, a new car…</p>';
  $('goalList').querySelectorAll('[data-del-goal]').forEach(b => b.addEventListener('click', () => { state.goals = state.goals.filter(x => x.id !== b.dataset.delGoal); save(); render(); }));
  $('goalList').querySelectorAll('[data-add-goal]').forEach(b => b.addEventListener('click', () => {
    const input = $('goalList').querySelector(`[data-goal-amt="${b.dataset.addGoal}"]`);
    const v = parseFloat(input.value); if (!(v > 0)) return;
    const g = state.goals.find(x => x.id === b.dataset.addGoal); if (!g) return;
    g.saved += v;
    state.txs.push({ id: uid(), date: todayStr(), type: 'expense', category: 'Savings', note: 'Goal: ' + g.name, amount: v, account: state.accounts[0], member: 'Shared' });
    save(); render();
  }));
}

// ---- Transactions table ----
function renderTable(txs) {
  const q = $('txSearch').value.toLowerCase(), f = $('txFilter').value, af = $('txAccountFilter').value;
  const rows = txs.filter(t => (f === 'all' || t.type === f) && (af === 'all' || (t.account || state.accounts[0]) === af) && (t.category.toLowerCase().includes(q) || (t.note || '').toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  $('txCount').textContent = `(${rows.length} shown)`;
  $('emptyMsg').classList.toggle('hidden', txs.length > 0);
  $('txBody').innerHTML = rows.map(t => `<tr><td>${t.date}</td><td><span class="tag ${t.type}">${t.type}</span></td><td>${icon(t.category)} ${esc(t.category)}</td><td>${esc(t.note || '')}</td><td class="hide-sm">${esc(t.account || state.accounts[0] || '')}</td><td class="hide-sm">${esc(t.member || 'Shared')}</td><td class="r">${t.type === 'income' ? '+' : '−'}${fmt(t.amount)}</td><td><button class="row-edit" data-edit="${t.id}" title="Edit">✎</button><button class="row-del" data-del="${t.id}" title="Delete">×</button></td></tr>`).join('');
  $('txBody').querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { state.txs = state.txs.filter(t => t.id !== b.dataset.del); save(); render(); }));
  $('txBody').querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => startEdit(b.dataset.edit)));
}
function startEdit(id) {
  const t = state.txs.find(x => x.id === id); if (!t) return;
  editingId = id;
  $('txFormTitle').textContent = 'Edit transaction';
  $('txSubmit').textContent = 'Save changes';
  $('txCancelEdit').classList.remove('hidden');
  $('txType').value = t.type; fillCategories();
  $('txCategory').value = t.category; $('txAmount').value = t.amount; $('txDate').value = t.date;
  $('txNote').value = t.note || ''; $('txAccount').value = t.account || state.accounts[0]; $('txMember').value = t.member || 'Shared';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function endEdit() { editingId = null; $('txFormTitle').textContent = 'Add transaction'; $('txSubmit').textContent = 'Add transaction'; $('txCancelEdit').classList.add('hidden'); $('txForm').reset(); $('txDate').value = todayStr(); fillCategories(); }

// ---- Import / export ----
function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
function toCsv() {
  const rows = [['date', 'type', 'category', 'note', 'amount', 'account', 'member'], ...state.txs.slice().sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, t.type, t.category, '"' + (t.note || '').replace(/"/g, '""') + '"', t.amount.toFixed(2), t.account || '', t.member || ''])];
  download('homebudget-export.csv', rows.map(r => r.join(',')).join('\n'), 'text/csv');
}
function parseCsv(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells = []; let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inQ) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += c; }
      else if (c === '"') inQ = true;
      else if (c === ',') { cells.push(cur); cur = ''; }
      else cur += c;
    }
    cells.push(cur);
    const [date, type, category, note, amount, account, member] = cells.map(s => (s || '').trim());
    const amt = parseFloat(amount);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && (type === 'income' || type === 'expense') && amt > 0) {
      out.push({ id: uid() + out.length, date, type, category: category || 'Other', note: note || '', amount: amt, account: account || state.accounts[0], member: member || 'Shared' });
    }
  }
  return out;
}

// ---- Sample data: six months of household history ----
function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function sampleData() {
  const rnd = mulberry(20261129);
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  const money = (lo, hi) => Math.round((lo + rnd() * (hi - lo)) * 100) / 100;
  const push = (ym, day, type, category, note, amount, account, member) => state.txs.push({ id: uid() + state.txs.length, date: ym + '-' + String(Math.min(day, daysInMonth(ym))).padStart(2, '0'), type, category, note, amount, account: account || 'Main bank', member: member || 'Shared' });
  for (let back = 5; back >= 0; back--) {
    const ym = shiftYM(currentMonth, -back);
    push(ym, 1, 'income', 'Salary', 'Monthly salary — Alex', 4200, 'Main bank', 'Alex');
    push(ym, 15, 'income', 'Salary', 'Monthly salary — Sam', 2650, 'Main bank', 'Sam');
    if (rnd() > 0.35) push(ym, 8 + Math.floor(rnd() * 14), 'income', 'Freelance', pick(['Design project', 'Consulting gig', 'Weekend shoot']), money(220, 640), 'Main bank', pick(['Alex', 'Sam']));
    push(ym, 2, 'expense', 'Housing', 'Rent', 1450, 'Main bank');
    push(ym, 12, 'expense', 'Utilities', 'Electricity + water', money(118, 168), 'Main bank');
    push(ym, 18, 'expense', 'Utilities', 'Internet + phones', 89.99, 'Credit card');
    push(ym, 8, 'expense', 'Other', 'Home insurance', 112, 'Main bank');
    const shops = 4 + Math.floor(rnd() * 3);
    for (let i = 0; i < shops; i++) push(ym, 3 + Math.floor(rnd() * 25), 'expense', 'Groceries', pick(['Supermarket', 'Farmers market', 'Bakery & dairy', 'Asian grocery', 'Butcher']), money(38, 128), pick(['Main bank', 'Main bank', 'Credit card', 'Cash']), pick(['Alex', 'Sam']));
    for (let i = 0; i < 2 + Math.floor(rnd() * 3); i++) push(ym, 4 + Math.floor(rnd() * 24), 'expense', 'Dining', pick(['Family dinner out', 'Sushi night', 'Pizza with friends', 'Brunch', 'Takeaway noodles']), money(24, 96), pick(['Credit card', 'Main bank']), pick(['Alex', 'Sam', 'Shared']));
    push(ym, 6 + Math.floor(rnd() * 10), 'expense', 'Transport', pick(['Fuel & transit pass', 'Train tickets', 'Car service']), money(72, 148), 'Credit card', 'Alex');
    push(ym, 20, 'expense', 'Entertainment', pick(['Cinema + streaming', 'Concert tickets', 'Board game night']), money(28, 88), 'Credit card', 'Shared');
    if (rnd() > 0.45) push(ym, 9 + Math.floor(rnd() * 16), 'expense', 'Healthcare', pick(['Pharmacy', 'Dentist checkup', 'Kids checkup']), money(24, 130), 'Main bank', pick(['Sam', 'Kids']));
    if (rnd() > 0.4) push(ym, 10 + Math.floor(rnd() * 16), 'expense', 'Shopping', pick(['Winter clothes', 'School supplies', 'Home goods', 'Books & toys']), money(36, 210), pick(['Credit card', 'Main bank']), pick(['Alex', 'Sam', 'Kids']));
    if (rnd() > 0.55) push(ym, 14, 'expense', 'Education', pick(['Online course', 'Kids music lessons']), money(45, 160), 'Main bank', pick(['Kids', 'Alex']));
    push(ym, 25, 'expense', 'Savings', 'Goal: Emergency fund', 200, 'Main bank');
    if (back <= 2) push(ym, 25, 'expense', 'Savings', 'Goal: Vacation in Kyoto', 150, 'Main bank');
  }
  Object.assign(state.budgets, { Housing: 1500, Groceries: 550, Dining: 260, Transport: 200, Utilities: 290, Entertainment: 120, Shopping: 220, Healthcare: 150 });
  Object.assign(state.opening, { 'Main bank': 1240, 'Cash': 700, 'Credit card': -620 });
  if (!state.bills.length) {
    const cm = currentMonth;
    state.bills.push(
      { id: uid() + 'b1', name: 'Rent', amount: 1450, day: 2, category: 'Housing', lastPaid: cm },
      { id: uid() + 'b2', name: 'Electricity + water', amount: 141.60, day: 12, category: 'Utilities', lastPaid: shiftYM(cm, -1) },
      { id: uid() + 'b3', name: 'Internet + phones', amount: 89.99, day: 18, category: 'Utilities', lastPaid: cm },
      { id: uid() + 'b4', name: 'Home insurance', amount: 112, day: 8, category: 'Other', lastPaid: cm },
      { id: uid() + 'b5', name: 'Gym membership', amount: 39, day: 25, category: 'Healthcare', lastPaid: shiftYM(cm, -1) }
    );
  }
  if (!state.goals.length) {
    state.goals.push(
      { id: uid() + 'g1', name: 'Emergency fund', target: 6000, saved: 200 * 6, deadline: '' },
      { id: uid() + 'g2', name: 'Vacation in Kyoto', target: 2400, saved: 150 * 3, deadline: shiftYM(currentMonth, 4) + '-01' }
    );
  }
  save(); render();
}

// ---- Wiring ----
function fillCategories() { $('txCategory').innerHTML = CATS[$('txType').value].map(c => `<option>${c}</option>`).join(''); }
function fillStaticSelects() {
  $('budgetCategory').innerHTML = CATS.expense.map(c => `<option>${c}</option>`).join('');
  $('billCategory').innerHTML = CATS.expense.map(c => `<option>${c}</option>`).join('');
  $('txMember').innerHTML = MEMBERS.map(m => `<option>${m}</option>`).join('');
}
$('txType').addEventListener('change', fillCategories);
$('txForm').addEventListener('submit', e => {
  e.preventDefault();
  const amount = parseFloat($('txAmount').value);
  if (!(amount > 0)) return;
  const tx = { date: $('txDate').value, type: $('txType').value, category: $('txCategory').value, note: $('txNote').value.trim(), amount, account: $('txAccount').value, member: $('txMember').value };
  if (editingId) { Object.assign(state.txs.find(t => t.id === editingId), tx); }
  else state.txs.push(Object.assign({ id: uid() }, tx));
  if (!tx.date.startsWith(currentMonth)) currentMonth = tx.date.slice(0, 7);
  save(); endEdit(); render();
});
$('txCancelEdit').addEventListener('click', endEdit);
$('budgetForm').addEventListener('submit', e => { e.preventDefault(); const v = parseFloat($('budgetAmount').value); if (v >= 0) { state.budgets[$('budgetCategory').value] = v; save(); render(); } e.target.reset(); });
$('accountForm').addEventListener('submit', e => { e.preventDefault(); const n = $('accountName').value.trim(); if (n && !state.accounts.includes(n)) { state.accounts.push(n); const ob = parseFloat($('accountOpening').value); state.opening[n] = isNaN(ob) ? 0 : ob; save(); render(); } e.target.reset(); });
$('billForm').addEventListener('submit', e => {
  e.preventDefault();
  const amount = parseFloat($('billAmount').value), day = parseInt($('billDay').value, 10);
  if (!($('billName').value.trim() && amount > 0 && day >= 1 && day <= 31)) return;
  state.bills.push({ id: uid(), name: $('billName').value.trim(), amount, day, category: $('billCategory').value, lastPaid: null });
  save(); e.target.reset(); render();
});
$('goalForm').addEventListener('submit', e => {
  e.preventDefault();
  const target = parseFloat($('goalTarget').value);
  if (!($('goalName').value.trim() && target > 0)) return;
  state.goals.push({ id: uid(), name: $('goalName').value.trim(), target, saved: 0, deadline: $('goalDeadline').value || '' });
  save(); e.target.reset(); render();
});
$('monthPicker').addEventListener('change', e => { if (e.target.value) { currentMonth = e.target.value; render(); } });
$('prevMonth').addEventListener('click', () => { currentMonth = shiftYM(currentMonth, -1); render(); });
$('nextMonth').addEventListener('click', () => { currentMonth = shiftYM(currentMonth, 1); render(); });
$('txSearch').addEventListener('input', () => renderTable(monthTxs()));
$('txFilter').addEventListener('change', () => renderTable(monthTxs()));
$('txAccountFilter').addEventListener('change', () => renderTable(monthTxs()));
$('exportCsv').addEventListener('click', toCsv);
$('backupBtn').addEventListener('click', () => download('homebudget-backup.json', JSON.stringify(state, null, 2), 'application/json'));
$('importCsvBtn').addEventListener('click', () => $('importCsvFile').click());
$('importCsvFile').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(text => { const rows = parseCsv(text); if (rows.length) { state.txs.push(...rows); save(); render(); alert(`Imported ${rows.length} transactions.`); } else alert('No valid rows found in that CSV.'); });
  e.target.value = '';
});
$('restoreBtn').addEventListener('click', () => $('restoreFile').click());
$('restoreFile').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(text => {
    try {
      const s = JSON.parse(text);
      if (!s || !Array.isArray(s.txs)) throw new Error('bad backup');
      state = Object.assign(defaults(), s); save(); endEdit(); render();
      alert('Backup restored.');
    } catch (err) { alert('That file is not a HomeBudget backup.'); }
  });
  e.target.value = '';
});
$('loadSample').addEventListener('click', () => { if (state.txs.length && !confirm('Add six months of sample data to your existing data?')) return; sampleData(); });
$('themeToggle').addEventListener('click', () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; save(); render(); });
$('clearAll').addEventListener('click', () => { if (confirm('Delete ALL transactions, budgets, bills and goals?')) { state = defaults(); save(); endEdit(); render(); } });

// Init
$('txDate').value = todayStr();
fillCategories(); fillStaticSelects(); render();
