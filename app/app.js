'use strict';
const KEY = 'homebudget-v1';
const CATS = {
  income: ['Salary', 'Freelance', 'Investments', 'Rental', 'Other income'],
  expense: ['Housing', 'Groceries', 'Dining', 'Transport', 'Utilities', 'Healthcare', 'Entertainment', 'Shopping', 'Education', 'Other']
};
const COLORS = ['#2563eb','#16a34a','#d97706','#dc2626','#7c3aed','#0891b2','#db2777','#65a30d','#ea580c','#475569'];
let state = load();
let currentMonth = new Date().toISOString().slice(0, 7);

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.txs)) return s; } catch (e) {}
  return { txs: [], budgets: {} };
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
function fmt(n) { return '$' + Number(n).toFixed(2); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
const $ = id => document.getElementById(id);

function fillCategories() {
  const type = $('txType').value;
  $('txCategory').innerHTML = CATS[type].map(c => `<option>${c}</option>`).join('');
}
function fillBudgetCats() {
  $('budgetCategory').innerHTML = CATS.expense.map(c => `<option>${c}</option>`).join('');
}
function monthTxs() { return state.txs.filter(t => t.date.startsWith(currentMonth)); }

function render() {
  $('monthPicker').value = currentMonth;
  const txs = monthTxs();
  const inc = txs.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const exp = txs.filter(t => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
  $('sumIncome').textContent = fmt(inc);
  $('sumExpense').textContent = fmt(exp);
  $('sumBalance').textContent = fmt(inc - exp);
  $('sumBalance').style.color = inc - exp >= 0 ? 'var(--in)' : 'var(--out)';
  $('sumRate').textContent = inc > 0 ? Math.round((inc - exp) / inc * 100) + '%' : '—';
  renderBudgets(txs); renderDonut(txs); renderBars(); renderTable(txs); renderAlerts(txs);
}

function renderAlerts(txs) {
  const over = [], warn = [];
  for (const [cat, limit] of Object.entries(state.budgets)) {
    if (!limit) continue;
    const spent = txs.filter(t => t.type === 'expense' && t.category === cat).reduce((a, t) => a + t.amount, 0);
    if (spent > limit) over.push(`${cat} is over budget by ${fmt(spent - limit)}`);
    else if (spent >= limit * 0.8) warn.push(`${cat} has used ${Math.round(spent / limit * 100)}% of its budget`);
  }
  const b = $('alertBanner');
  if (over.length) { b.className = 'alert'; b.textContent = '⚠ Over budget: ' + over.join('; ') + (warn.length ? ' · Near limit: ' + warn.join('; ') : ''); }
  else if (warn.length) { b.className = 'alert warn'; b.textContent = 'Heads up: ' + warn.join('; '); }
  else { b.className = 'alert hidden'; b.textContent = ''; }
}

function renderBudgets(txs) {
  const el = $('budgetList');
  const entries = Object.entries(state.budgets);
  if (!entries.length) { el.innerHTML = '<p class="muted">No budget goals yet — set one above, e.g. Groceries $600.</p>'; return; }
  el.innerHTML = entries.map(([cat, limit]) => {
    const spent = txs.filter(t => t.type === 'expense' && t.category === cat).reduce((a, t) => a + t.amount, 0);
    const pct = limit ? Math.min(100, spent / limit * 100) : 0;
    const cls = spent > limit ? 'over' : pct >= 80 ? 'warn' : '';
    return `<div class="budget-row"><button class="del" data-del-budget="${cat}" title="Remove">×</button>
      <div class="head"><span>${cat}</span><span>${fmt(spent)} / ${fmt(limit)} (${Math.round(spent / (limit || 1) * 100)}%)</span></div>
      <div class="bar"><i class="${cls}" style="width:${pct}%"></i></div></div>`;
  }).join('');
  el.querySelectorAll('[data-del-budget]').forEach(btn => btn.addEventListener('click', () => { delete state.budgets[btn.dataset.delBudget]; save(); render(); }));
}

function renderDonut(txs) {
  const byCat = {};
  txs.filter(t => t.type === 'expense').forEach(t => { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((a, e) => a + e[1], 0);
  const svg = $('donut'), legend = $('legend');
  if (!total) { svg.innerHTML = '<circle cx="110" cy="110" r="80" fill="none" stroke="#e2e8f0" stroke-width="26"/><text x="110" y="115" text-anchor="middle" fill="#64748b" font-size="13">No expenses</text>'; legend.innerHTML = ''; return; }
  let angle = -90, parts = '';
  entries.forEach(([cat, amt], i) => {
    const frac = amt / total, a2 = angle + frac * 360;
    const r = 80, cx = 110, cy = 110;
    const p = a => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
    const [x1, y1] = p(angle), [x2, y2] = p(a2);
    parts += `<path d="M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${frac > 0.5 ? 1 : 0},1 ${x2},${y2} Z" fill="${COLORS[i % COLORS.length]}"><title>${cat}: ${fmt(amt)}</title></path>`;
    angle = a2;
  });
  svg.innerHTML = parts + '<circle cx="110" cy="110" r="46" fill="#fff"/><text x="110" y="106" text-anchor="middle" font-size="12" fill="#64748b">Total</text><text x="110" y="126" text-anchor="middle" font-size="15" font-weight="700">' + fmt(total) + '</text>';
  legend.innerHTML = entries.map(([cat, amt], i) => `<div><span class="sw" style="background:${COLORS[i % COLORS.length]}"></span>${cat} — ${fmt(amt)} (${Math.round(amt / total * 100)}%)</div>`).join('');
}

function renderBars() {
  const cv = $('barChart'); if (!cv.getContext) return;
  const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height);
  const months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(currentMonth + '-01T00:00:00'); d.setMonth(d.getMonth() - i); months.push(d.toISOString().slice(0, 7)); }
  const data = months.map(m => {
    const t = state.txs.filter(x => x.date.startsWith(m));
    return { m, inc: t.filter(x => x.type === 'income').reduce((a, x) => a + x.amount, 0), exp: t.filter(x => x.type === 'expense').reduce((a, x) => a + x.amount, 0) };
  });
  const max = Math.max(1, ...data.map(d => Math.max(d.inc, d.exp)));
  const base = 220, bw = 28, gap = (cv.width - 40) / data.length;
  ctx.strokeStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(30, base); ctx.lineTo(cv.width - 10, base); ctx.stroke();
  ctx.font = '11px system-ui'; ctx.textAlign = 'center';
  data.forEach((d, i) => {
    const x = 40 + i * gap;
    ctx.fillStyle = '#16a34a'; ctx.fillRect(x, base - d.inc / max * 180, bw, d.inc / max * 180);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(x + bw + 4, base - d.exp / max * 180, bw, d.exp / max * 180);
    ctx.fillStyle = '#64748b'; ctx.fillText(d.m.slice(5) + '/' + d.m.slice(2, 4), x + bw, base + 16);
  });
  ctx.fillStyle = '#16a34a'; ctx.fillText('■ Income', 70, 16);
  ctx.fillStyle = '#dc2626'; ctx.fillText('■ Expenses', 140, 16);
}

function renderTable(txs) {
  const q = $('txSearch').value.toLowerCase(), f = $('txFilter').value;
  const rows = txs.filter(t => (f === 'all' || t.type === f) && (t.category.toLowerCase().includes(q) || (t.note || '').toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date));
  $('txCount').textContent = `(${rows.length} shown)`;
  $('emptyMsg').classList.toggle('hidden', txs.length > 0);
  $('txBody').innerHTML = rows.map(t => `<tr><td>${t.date}</td><td><span class="tag ${t.type}">${t.type}</span></td><td>${t.category}</td><td>${escapeHtml(t.note || '')}</td><td class="r">${t.type === 'income' ? '+' : '−'}${fmt(t.amount)}</td><td><button class="row-del" data-del="${t.id}" title="Delete">×</button></td></tr>`).join('');
  $('txBody').querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { state.txs = state.txs.filter(t => t.id !== b.dataset.del); save(); render(); }));
}
function escapeHtml(s) { return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function toCsv() {
  const rows = [['date', 'type', 'category', 'note', 'amount'], ...state.txs.slice().sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, t.type, t.category, '"' + (t.note || '').replace(/"/g, '""') + '"', t.amount.toFixed(2)])];
  const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'homebudget-export.csv'; a.click(); URL.revokeObjectURL(a.href);
}

function sampleData() {
  const m = currentMonth, d = day => m + '-' + String(day).padStart(2, '0');
  state.txs.push(
    { id: uid(), date: d(1), type: 'income', category: 'Salary', note: 'Monthly salary', amount: 4200 },
    { id: uid(), date: d(3), type: 'income', category: 'Freelance', note: 'Design project', amount: 350 },
    { id: uid(), date: d(2), type: 'expense', category: 'Housing', note: 'Rent', amount: 1450 },
    { id: uid(), date: d(5), type: 'expense', category: 'Groceries', note: 'Supermarket', amount: 186.40 },
    { id: uid(), date: d(9), type: 'expense', category: 'Groceries', note: 'Farmers market', amount: 74.20 },
    { id: uid(), date: d(7), type: 'expense', category: 'Utilities', note: 'Electricity + water', amount: 132.90 },
    { id: uid(), date: d(11), type: 'expense', category: 'Transport', note: 'Fuel & transit pass', amount: 118 },
    { id: uid(), date: d(13), type: 'expense', category: 'Dining', note: 'Family dinner out', amount: 86.50 },
    { id: uid(), date: d(16), type: 'expense', category: 'Entertainment', note: 'Cinema + streaming', amount: 42.99 },
    { id: uid(), date: d(19), type: 'expense', category: 'Healthcare', note: 'Pharmacy', amount: 58.30 },
    { id: uid(), date: d(21), type: 'expense', category: 'Shopping', note: 'Winter clothes', amount: 149.99 }
  );
  Object.assign(state.budgets, { Housing: 1500, Groceries: 500, Dining: 200, Transport: 200, Utilities: 180, Entertainment: 100 });
  save(); render();
}

// Events
$('txType').addEventListener('change', fillCategories);
$('txForm').addEventListener('submit', e => {
  e.preventDefault();
  const amount = parseFloat($('txAmount').value);
  if (!(amount > 0)) return;
  state.txs.push({ id: uid(), date: $('txDate').value, type: $('txType').value, category: $('txCategory').value, note: $('txNote').value.trim(), amount });
  if (!$('txDate').value.startsWith(currentMonth)) currentMonth = $('txDate').value.slice(0, 7);
  save(); e.target.reset(); $('txDate').value = new Date().toISOString().slice(0, 10); fillCategories(); render();
});
$('budgetForm').addEventListener('submit', e => { e.preventDefault(); const v = parseFloat($('budgetAmount').value); if (v >= 0) { state.budgets[$('budgetCategory').value] = v; save(); render(); } e.target.reset(); });
$('monthPicker').addEventListener('change', e => { if (e.target.value) { currentMonth = e.target.value; render(); } });
$('prevMonth').addEventListener('click', () => shiftMonth(-1));
$('nextMonth').addEventListener('click', () => shiftMonth(1));
function shiftMonth(n) { const d = new Date(currentMonth + '-01T00:00:00'); d.setMonth(d.getMonth() + n); currentMonth = d.toISOString().slice(0, 7); render(); }
$('txSearch').addEventListener('input', () => renderTable(monthTxs()));
$('txFilter').addEventListener('change', () => renderTable(monthTxs()));
$('exportCsv').addEventListener('click', toCsv);
$('loadSample').addEventListener('click', sampleData);
$('clearAll').addEventListener('click', () => { if (confirm('Delete ALL transactions and budget goals?')) { state = { txs: [], budgets: {} }; save(); render(); } });

// Init
$('txDate').value = new Date().toISOString().slice(0, 10);
fillCategories(); fillBudgetCats(); render();
