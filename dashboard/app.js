// Token Launch Radar's dashboard. It reads window.RADAR (written beside dashboard/ by main.ts)
// and renders the ranked board, a live-token view set apart from it, a filterable table, a model
// panel that states the pricing model in full, and a per-protocol detail view. No network: every
// byte it shows is in data.js. The page carries the model itself: it recomputes every row's
// implied value from the row's own figures and the category multiple, and regenerates every farm
// plan with the same derivation main.ts writes into board.json, so what the screenshots show and
// what the board carries are the same arithmetic and the same words.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var M = DATA.model;
  var state = { q: '', category: 'all', chain: 'all', minTvl: 0, tab: 'board', sort: 'implied', dir: -1, selected: null };

  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }

  // The model, restated in the page: implied = tvl x category multiple x growth x maturity x
  // breadth, each factor from the snapshot's own figures and the constants in data.js.
  function impliedOf(row) {
    var raw = row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d;
    var growthPct = Math.min(M.growth_cap, Math.max(M.growth_floor, raw));
    var growthMult = 1 + (growthPct / 100) * M.growth_weight;
    var age = row.age_days === null || row.age_days === undefined ? M.unknown_age_days : row.age_days;
    var maturity = M.maturity_floor + (Math.min(Math.max(age, 0), M.maturity_days) / M.maturity_days) * M.maturity_range;
    var breadth = 1 + M.breadth_per_chain * Math.min(Math.max((row.chains ? row.chains.length : 1) - 1, 0), M.breadth_max_extra_chains);
    return Math.max(1, Math.round(row.tvl_usd * row.category_multiple * growthMult * maturity * breadth));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // The farm plan derivation, the same one main.ts writes to board.json: category, chains, TVL,
  // seven-day change and age decide the action, the capital, the hold and every cost and time.
  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function capitalFor(p) {
    if (p.tvl_usd >= 1e9) return 250;
    if (p.tvl_usd >= 250e6) return 150;
    if (p.tvl_usd >= 50e6) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 45;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Deposit $' + capital + ' of USDC into a ' + name + ' vault on ' + chain + ' and keep the vault shares in the wallet.';
    if (c.indexOf('uncollateralized') >= 0 || c.indexOf('lend') >= 0) return 'Supply $' + capital + ' of USDC to a ' + name + ' lending market on ' + chain + ' and leave the supply open; borrow nothing against it in the first week.';
    if (c.indexOf('cdp') >= 0) return 'Deposit $' + capital + ' of collateral into ' + name + ' on ' + chain + ", mint a small amount of its stablecoin against it and keep the position's health factor above 2.";
    if (c.indexOf('dex') >= 0) return 'Swap $' + capital + ' of USDC through ' + name + ' on ' + chain + ', then provide the proceeds as liquidity to its main pool and keep the position open.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and hold one small hedged position (long and short of near-equal size) rather than a directional bet.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' on ' + name + ' and take small positions in at least three unrelated markets, so the activity is participation, not one bet.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and put the bridged funds to work in one app on the far side.';
    if (c.indexOf('restak') >= 0 || c.indexOf('staking') >= 0) return 'Stake $' + capital + " of the chain's staking asset through " + name + ' on ' + chain + ' and keep the receipt token unsold.';
    if (c.indexOf('yield') >= 0 || c.indexOf('farm') >= 0 || c.indexOf('liquidity') >= 0) return 'Deposit $' + capital + ' of USDC into ' + name + "'s main vault on " + chain + ' and keep the shares for the full hold period.';
    if (c.indexOf('basis') >= 0) return 'Deposit $' + capital + ' of USDC into ' + name + "'s basis vault on " + chain + ' and keep the shares; the strategy, not the deposit size, is what a snapshot sees.';
    if (c.indexOf('rwa') >= 0) return 'Subscribe $' + capital + ' to ' + name + "'s yield asset on " + chain + ' through its own onboarding and hold the asset to term.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ', or underwrite the same amount in its capital pool, and keep the policy to expiry.';
    if (c.indexOf('payment') >= 0 || c.indexOf('card') >= 0) return 'Open a ' + name + ' account, complete its verification, and route one real payment of about $' + capital + ' through it on ' + chain + '.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + ' and hold it rather than swapping out the same day.';
    if (c.indexOf('chain') >= 0) return 'Bridge $' + capital + ' of USDC to ' + name + "'s chain, keep a small gas balance there, and use two of its native apps so the wallet reads as a chain user, not a passer-by.";
    if (c.indexOf('index') >= 0) return 'Buy $' + capital + ' of ' + name + "'s index product on " + chain + ' and hold it for the full period.';
    if (c.indexOf('otc') >= 0 || c.indexOf('marketplace') >= 0) return 'Register on ' + name + ', complete its checks, and finish one small trade of about $' + capital + ' on ' + chain + '.';
    if (c.indexOf('governance') >= 0) return 'Acquire $' + capital + ' of voting weight through ' + name + ' on ' + chain + ' where it offers it, and vote in at least one real proposal.';
    if (c.indexOf('collateral') >= 0) return 'Deposit $' + capital + ' of collateral into a ' + name + ' market on ' + chain + ' and keep the position open and healthy.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function stepText(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    if (s.length < 20) s = s + " Hold the position and check the protocol's own page.";
    return s;
  }
  function farmSteps(p) {
    var chain = chainOf(p);
    var capital = capitalFor(p);
    var hold = holdDaysFor(p.age_days);
    var secondChain = p.chains && p.chains.length > 1 ? p.chains[1] : null;
    var growth = p.change_7d;
    var momentum;
    if (growth !== null && growth !== undefined && growth >= 5) {
      momentum = { text: 'Momentum check: ' + p.name + "'s TVL grew " + growth.toFixed(1) + "% in the snapshot's last seven days, so keep the position while growth holds and re-check the protocol's own page weekly; a launch campaign usually rides a growth stretch, not a flat one.", cost: 'no fee to check', time: '10 minutes a week' };
    } else if (growth !== null && growth !== undefined && growth <= -10) {
      momentum = { text: 'Caution check: ' + p.name + "'s TVL fell " + Math.abs(growth).toFixed(1) + "% in the snapshot's last seven days, so keep this farm at the starter size, skip any lock-up longer than the hold period, and re-check the protocol's own page weekly before adding funds.", cost: 'no fee to check', time: '10 minutes a week' };
    } else {
      momentum = { text: "Make one qualifying action each week (a deposit, a swap, a vote or a claim check) so the wallet's activity spans several snapshots instead of a single day.", cost: 'about $2 of gas a week', time: '10 minutes a week' };
    }
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm ' + p.name + ' with, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(p, capital, chain), cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas', time: '15 minutes to set up' },
      secondChain !== null
        ? { text: "Repeat the core action with a smaller position (about half the capital) on " + secondChain + ", the protocol's second chain, so the farm is not riding on one deployment.", cost: 'about $' + Math.round(capital / 2) + ' of capital and $4 of gas', time: '15 minutes' }
        : { text: 'Add a second, smaller position (about half the capital) in a different market or vault of ' + p.name + ' on ' + chain + ', so one market\'s pause does not idle the whole farm.', cost: 'about $' + Math.round(capital / 2) + ' of capital and $3 of gas', time: '15 minutes' },
      momentum,
      { text: 'Hold every position for at least ' + hold + ' days, so the activity is counted in more than one snapshot window.', cost: 'the $' + capital + ' stays in the positions', time: hold + ' days' },
      { text: "Before you withdraw, open " + p.name + "'s own points or rewards page and claim only from the link it publishes; then write the wallet, the dates and every transaction into a farm log, and unwind only after any announced snapshot date has passed.", cost: 'no fee to check, and never pay to claim', time: '15 minutes' }
    ].map(stepText);
  }

  // Signals and cautions, each read off the row's own figures in the detail view.
  function signalsOf(r) {
    var out = [];
    if (r.on_watchlist) out.push('On the house watchlist: TVL at or above the ' + fmtUsd(DATA.floor_usd) + ' floor, with no token on record.');
    if (r.age_days !== null && r.age_days >= 730) out.push('Has run ' + (r.age_days / 365).toFixed(1) + ' years with no token recorded — the long wait is itself the signal.');
    if (r.change_7d !== null && r.change_7d >= 5) out.push('TVL grew ' + fmtPct(r.change_7d) + ' in the last seven days of the snapshot.');
    if (r.chains.length >= 4) out.push('Deployed on ' + r.chains.length + ' chains — a broad, mature footprint.');
    if (r.tvl_usd >= 1e8) out.push('TVL of ' + fmtUsd(r.tvl_usd) + ' puts it in the board\'s top tier by size.');
    if (!r.multiple_fallback && r.category_multiple >= 0.3) out.push('Live ' + (r.category || 'peers') + ' peers trade at a median ' + r.category_multiple.toFixed(2) + 'x TVL — the market pays for this category.');
    if (out.length === 0) out.push('A mid-size, steady record: no single loud signal, ranked on its figures alone.');
    return out;
  }
  function cautionsOf(r) {
    var out = [];
    if (r.change_7d !== null && r.change_7d <= -10) out.push('TVL fell ' + fmtPct(r.change_7d) + ' in seven days — momentum is against it.');
    if (r.age_days !== null && r.age_days < 90) out.push('Only ' + r.age_days + ' days on record — a short, unproven run.');
    var c = (r.category || '').toLowerCase();
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) out.push('Curators and allocators manage other protocols\' capital; if a token comes, it may be a parent platform\'s, not this line\'s.');
    if (r.chains.length <= 1) out.push('Single-chain deployment — no breadth premium in its multiple.');
    if (r.multiple_fallback) out.push('Fewer than ' + M.min_category_peers + ' live peers in its category carry a market cap, so it is priced on the global median multiple of ' + DATA.global_multiple.toFixed(2) + 'x.');
    if (out.length === 0) out.push('No standing caution on its record.');
    return out;
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('tab')) state.tab = params.get('tab');
    if (params.get('p')) state.selected = params.get('p');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.tab !== 'board') params.set('tab', state.tab);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Uncategorised') !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (state.minTvl > 0 && r.tvl_usd < state.minTvl) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category || '', (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { class: 'brand-name', text: 'Token Launch Radar' })),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: 'DefiLlama protocol index' }),
        el('span', { text: 'Model ' + DATA.model_version })
      )
    );
  }

  function lede() {
    var totalImplied = DATA.rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', null, DATA.board_size + ' protocols with no token on record, ranked by ', el('span', { class: 'hl', text: 'implied value' })),
        el('p', { text: 'The house watchlist is the floor: every protocol at or above ' + fmtUsd(DATA.floor_usd) + ' of TVL that records no token. The radar adds ' + DATA.early_size + ' early protocols below that floor, prices each one off the live-token peers in its own category, and writes the farm plan for every row. Implied value is a model, not a promise.' })
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        el('div', { class: 'fact' }, el('span', { text: 'Pre-token rows scored' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Early rows below the floor' }), el('b', { text: String(DATA.early_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Combined implied value' }), el('b', { text: fmtUsd(totalImplied) }))
      )
    );
  }

  function selectField(id, label, options, value, onchange) {
    var select = el('select', { id: id, 'aria-label': label },
      options.map(function (o) { return el('option', { value: o[0], text: o[1], selected: String(value) === o[0] ? 'selected' : null }); })
    );
    select.addEventListener('change', function () { onchange(select.value); writeHash(); render(); });
    return el('div', { class: 'field' }, el('label', { for: id, text: label }), select);
  }

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Uncategorised'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.reduce(function (acc, r) { return acc.concat(r.chains || []); }, []))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var boardBtn = el('button', { type: 'button', 'aria-pressed': state.tab === 'board' ? 'true' : 'false', text: 'Pre-token board', onclick: function () { state.tab = 'board'; writeHash(); render(); } });
    var liveBtn = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live tokens', onclick: function () { state.tab = 'live'; writeHash(); render(); } });
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      selectField('category', 'Category', [['all', 'All categories']].concat(categories.map(function (c) { return [c, c]; })), state.category, function (v) { state.category = v; }),
      selectField('chain', 'Chain', [['all', 'All chains']].concat(chains.map(function (c) { return [c, c]; })), state.chain, function (v) { state.chain = v; }),
      selectField('mintvl', 'Min TVL', [['0', 'Any TVL'], ['50000000', '$50M and up'], ['100000000', '$100M and up'], ['250000000', '$250M and up'], ['1000000000', '$1B and up']], String(state.minTvl), function (v) { state.minTvl = Number(v); }),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'View' }), el('div', { class: 'tabs' }, boardBtn, liveBtn)),
      el('span', { class: 'count', text: state.tab === 'board' ? rows().length + ' of ' + DATA.board_size + ' rows shown' : 'Top ' + DATA.live.length + ' live-token protocols by market cap' })
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = key === 'name' ? 1 : -1; } render(); } },
        label,
        state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null
      )
    );
  }

  function boardTable() {
    var list = sortedRows(rows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or widen the filters to see the board again.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.minTvl = 0; writeHash(); render(); } })
      ));
    }
    var max = Math.max.apply(null, list.map(function (r) { return r.implied_value_usd; })) || 1;
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var tr = el('tr', {
        class: r.rank <= 3 ? 'top3' : '',
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num rank', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Uncategorised') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 3).join(', ') : 'an unnamed chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) })
        )),
        el('td', { class: 'num', text: (r.implied_value_usd / r.tvl_usd).toFixed(2) + 'x' }),
        el('td', null, el('span', { class: 'tag ' + (r.on_watchlist ? 'watch' : 'early'), text: r.on_watchlist ? 'watchlist' : 'early' }))
      );
      tbody.appendChild(tr);
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols ranked by implied value. Select a row for its model breakdown, signals and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('implied', 'Implied value'),
            el('th', { scope: 'col', text: 'x TVL' }),
            el('th', { scope: 'col', text: 'Board' })
          )),
          tbody
        )
      )
    );
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Uncategorised') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 3).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: r.symbol || '—' }),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: r.mcap_usd && r.tvl_usd ? (r.mcap_usd / r.tvl_usd).toFixed(2) + 'x' : 'n/a' }),
        el('td', null, el('span', { class: 'tag live', text: 'already trades' }))
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', { class: 'mult-table' },
          el('caption', { class: 'sub', text: 'Already trading: these protocols have a token, so their market cap is a fact, not a model. They are set aside from the ranking — and they are the peers the model prices the board from.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'Symbol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'x TVL' }), el('th', { scope: 'col', text: 'Token' }))),
          tbody
        )
      )
    );
  }

  function modelPanel() {
    var multRows = DATA.multiples.map(function (m) {
      return el('tr', null,
        el('td', { text: m.category }),
        el('td', { class: 'num', text: m.multiple.toFixed(2) + 'x' }),
        el('td', { class: 'num', text: m.peers + ' peers' })
      );
    });
    var half = Math.ceil(multRows.length / 2);
    function multTable(rowsSlice) {
      return el('table', { class: 'mult-table' }, el('tbody', null, rowsSlice));
    }
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How implied value is computed' }),
      el('p', { class: 'sub', text: 'One function prices every row, from the snapshot\'s own figures only. The category multiple is the market\'s own price: the median market-cap / TVL of the live-token protocols in the same category in this snapshot (' + DATA.global_peers + ' live peers in all; the global median is ' + DATA.global_multiple.toFixed(2) + 'x, used where a category has fewer than ' + M.min_category_peers + ' live peers). No protocol name is special-cased and no row is hand-picked.' }),
      el('div', { class: 'formula', text: 'implied = round( tvl x category_multiple x (1 + clamp(change_7d, ' + M.growth_floor + ', ' + M.growth_cap + ') / 100 x ' + M.growth_weight + ') x (' + M.maturity_floor + ' + min(age_days, ' + M.maturity_days + ') / ' + M.maturity_days + ' x ' + M.maturity_range + ') x (1 + ' + M.breadth_per_chain + ' x min(chains - 1, ' + M.breadth_max_extra_chains + ')) )' }),
      el('div', { class: 'mult-grid' }, multTable(multRows.slice(0, half)), multTable(multRows.slice(half))),
      el('p', { class: 'sub', text: 'Age is the time since DefiLlama first tracked the protocol — how long it has run with no token on record; an unknown age counts as ' + M.unknown_age_days + ' days. Open any row: the page recomputes its implied value from these figures and shows whether it matches the board.' })
    );
  }

  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); render(); });

  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';
    var check = impliedOf(row);
    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'sub', text: 'Rank ' + row.rank + ' of ' + DATA.board_size + ' · ' + (row.on_watchlist ? 'house watchlist' : 'early radar') + ' · DefiLlama slug ' + row.slug }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Uncategorised') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') + (row.listed_at ? ' · tracked since ' + row.listed_at : '') })
      ),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); } })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Implied value — the model, step by step' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'TVL' }), el('b', { class: 'num', text: fmtUsd(row.tvl_usd) })),
        el('div', null, el('span', { text: 'Category multiple' }), el('b', { class: 'num', text: row.category_multiple.toFixed(2) + 'x' }), el('span', { text: row.multiple_fallback ? 'global median (few live peers)' : 'median of ' + row.multiple_peers + ' live peers' })),
        el('div', null, el('span', { text: '7d growth factor' }), el('b', { class: 'num', text: 'x' + row.growth_multiplier.toFixed(2) }), el('span', { text: 'TVL change ' + fmtPct(row.change_7d) })),
        el('div', null, el('span', { text: 'Maturity factor' }), el('b', { class: 'num', text: 'x' + row.maturity_multiplier.toFixed(2) }), el('span', { text: 'Age with no token: ' + fmtAge(row.age_days) })),
        el('div', null, el('span', { text: 'Breadth factor' }), el('b', { class: 'num', text: 'x' + row.breadth_multiplier.toFixed(2) }), el('span', { text: row.chains.length + (row.chains.length === 1 ? ' chain' : ' chains') })),
        el('div', { class: 'total' }, el('span', { text: 'Implied value' }), el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) }), el('span', { text: (row.implied_value_usd / row.tvl_usd).toFixed(2) + 'x its TVL' }))
      ),
      el('p', { class: 'sub', text: 'Model ' + DATA.model_version + ': this page recomputes the row as ' + fmtUsd(check) + (check === row.implied_value_usd ? ' — the same number board.json carries.' : ' — which differs from the board, so the data would be stale.') + ' An estimate of what a token would be worth if the record stayed as it is, not a price and not a prediction that a token will come.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Why it is on the radar' }),
      el('ul', { class: 'notes' }, signalsOf(row).map(function (s) { return el('li', { text: s }); })),
      el('h3', { text: 'Cautions' }),
      el('ul', { class: 'notes' }, cautionsOf(row).map(function (s) { return el('li', { text: s }); }))
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm plan' }),
      el('ol', { class: 'steps' }, farmSteps(row).map(function (s) {
        var at = s.indexOf(' Cost: ');
        var action = at >= 0 ? s.slice(0, at) : s;
        var tail = at >= 0 ? s.slice(at + 1) : '';
        return el('li', null, el('b', { text: action }), el('span', { class: 'cost', text: tail }));
      }))
    ));
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(lede());
    shell.appendChild(controls());
    shell.appendChild(state.tab === 'board' ? boardTable() : liveTable());
    if (state.tab === 'board') shell.appendChild(modelPanel());
    shell.appendChild(el('p', { class: 'foot', text: 'Source: ' + DATA.source + '. A protocol is listed as recording no token when the snapshot carries no market cap, CoinGecko id or symbol for it; that is DefiLlama\'s record, not proof none exists. Implied values are this entry\'s model (' + DATA.model_version + '), not make.fun\'s.' }));
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
  }

  readHash();
  render();
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
