
const $ = (s, root = document) => root.querySelector(s);
const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
const ymd = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const fmtDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = (t) => { const [hh, mm] = t.split(':'); const d = new Date(); d.setHours(+hh, +mm); return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
const STATUS = { pending: 'Pending', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No-show' };

// Icons (simple line icons, drawn with SVG)
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.12 15.88M14.47 14.48L20 20M8.12 8.12L12 12"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/>',
  sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  trend: '<path d="M23 6l-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/>',
  bars: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  x: '<circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/>',
};
const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = svg(el.dataset.icon))); // fixed icons from this file only

// Light / dark theme (remembered in this browser)
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('salon-theme', theme); } catch (e) { /* not saving is fine */ }
  $('#theme').innerHTML = svg(theme === 'dark' ? 'sun' : 'moon');
}
let savedTheme = 'light';
try { savedTheme = localStorage.getItem('salon-theme') || 'light'; } catch (e) { /* ignore */ }
setTheme(savedTheme);
$('#theme').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
$('#today').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

// Builds DOM safely: text is always added as text (never as HTML), so customer input can't run as code
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (['value', 'checked', 'disabled', 'selected'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}

// Table: heads = ['Name', ['Amount','num']], rows = [[cell, cell]] where a cell is text, a node, or {v, cls}
function table(heads, rows, emptyText = 'Nothing here yet.') {
  const head = h('tr', {}, heads.map((x) => (Array.isArray(x) ? h('th', { class: x[1] }, x[0]) : h('th', {}, x))));
  const body = rows.map((r) => h('tr', {}, r.map((c) => (c && c.cls !== undefined ? h('td', { class: c.cls }, c.v) : h('td', {}, c)))));
  return h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, head), h('tbody', {}, body)), rows.length ? null : h('p', { class: 'empty' }, emptyText));
}

const put = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));

let toastTimer;
function toast(msg, isError) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast' + (isError ? ' error' : ''); t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3500);
}

async function api(method, path, body) {
  const res = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/admin/login') { showLogin(); throw new Error('Please log in.'); }
  if (!res.ok) throw new Error(Object.values(json.errors || {})[0] || json.error || 'Request failed');
  return json;
}

/* ============ Pop-up form (used for every add / edit) ============ */
function openForm(title, fields, values, onSave, afterBuild, onDelete) {
  const dlg = $('#dlg');
  const err = h('p', { class: 'msg' });
  const saveBtn = h('button', { type: 'submit' }, 'Save');
  const inputs = {}, cells = [];

  fields.forEach((f) => {
    const v = values[f.name] ?? '';
    let input;
    if (f.type === 'select') input = h('select', { name: f.name }, f.options.map((o) => h('option', { value: o.value, selected: String(o.value) === String(v) }, o.label)));
    else if (f.type === 'textarea') input = h('textarea', { name: f.name, rows: 3, maxlength: 500 }, String(v));
    else if (f.type === 'checkbox') input = h('input', { type: 'checkbox', name: f.name, checked: !!values[f.name] });
    else input = h('input', { type: f.type || 'text', name: f.name, value: v, required: f.required, min: f.min, max: f.max, step: f.step, maxlength: f.maxlength });
    inputs[f.name] = input;
    cells.push({ half: f.half, el: f.type === 'checkbox' ? h('label', { class: 'check' }, input, h('span', {}, f.label)) : h('label', {}, h('span', {}, f.label), input) });
  });

  const body = []; let pair = [];
  const flush = () => { if (pair.length) body.push(h('div', { class: 'two' }, pair)); pair = []; };
  cells.forEach((c) => { if (c.half) { pair.push(c.el); if (pair.length === 2) flush(); } else { flush(); body.push(c.el); } });
  flush();

  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault(); err.textContent = ''; saveBtn.disabled = true;
      const data = {};
      fields.forEach((f) => (data[f.name] = f.type === 'checkbox' ? inputs[f.name].checked : inputs[f.name].value));
      try { await onSave(data); dlg.close(); toast('Saved'); await show(current); }
      catch (ex) { err.textContent = ex.message; saveBtn.disabled = false; }
    },
  }, h('h3', {}, title), body, err,
  h('div', { class: 'actions' },
    onDelete ? h('button', { type: 'button', class: 'ghost danger', onclick: async () => {
      if (!confirm('Delete this permanently?')) return;
      try { await onDelete(); dlg.close(); toast('Deleted'); await show(current); } catch (ex) { err.textContent = ex.message; }
    } }, 'Delete') : null,
    h('button', { type: 'button', class: 'ghost', onclick: () => dlg.close() }, 'Cancel'), saveBtn));

  dlg.replaceChildren(form);
  dlg.showModal();
  if (afterBuild) afterBuild(inputs);
}

const act = async (fn, okMsg) => { try { await fn(); toast(okMsg); await show(current); } catch (e) { toast(e.message, true); } };

/* ============ State + tabs ============ */
let cats = [], services = [], staff = [], current = 'dashboard';
const views = { dashboard: renderDashboard, bookings: renderBookings, services: renderServices, staff: renderStaff };

async function show(view) {
  current = view;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  Object.keys(views).forEach((v) => ($('#view-' + v).hidden = v !== view));
  try {
    [cats, services, staff] = await Promise.all([api('GET', '/api/admin/categories'), api('GET', '/api/admin/services'), api('GET', '/api/admin/staff')]);
    await views[view]();
  } catch (e) { if (e.message !== 'Please log in.') toast(e.message, true); }
}
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-view]'); if (b) show(b.dataset.view); });

/* ============ Dashboard (earnings + employee work) ============ */
const PRESETS = { today: 'Today', week: 'Last 7 days', month: 'This month', last30: 'Last 30 days', all: 'All time', custom: 'Custom dates' };
let dash = { preset: 'month', from: '', to: '' };

function rangeFor(p) {
  const now = new Date(), t = ymd(now), back = (n) => { const d = new Date(now); d.setDate(d.getDate() - n); return ymd(d); };
  if (p === 'today') return [t, t];
  if (p === 'week') return [back(6), t];
  if (p === 'last30') return [back(29), t];
  if (p === 'month') return [ymd(new Date(now.getFullYear(), now.getMonth(), 1)), ymd(new Date(now.getFullYear(), now.getMonth() + 1, 0))];
  return ['', ''];
}

function chartDays(daily, from, to) {
  if (from && to) {
    const span = (new Date(to) - new Date(from)) / 864e5 + 1;
    if (span <= 62) {
      const map = new Map(daily.map((d) => [d.date, d]));
      return Array.from({ length: span }, (_, i) => {
        const d = new Date(from + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + i);
        const k = d.toISOString().slice(0, 10);
        return map.get(k) || { date: k, jobs: 0, revenue: 0 };
      });
    }
  }
  return daily.slice(-62);
}

async function renderDashboard() {
  const [from, to] = dash.preset === 'custom' ? [dash.from, dash.to] : rangeFor(dash.preset);
  const [rep, pending] = await Promise.all([
    api('GET', `/api/admin/reports?from=${from}&to=${to}`),
    api('GET', '/api/admin/bookings?status=pending'),
  ]);
  const t = rep.totals, lost = (t.counts.cancelled || 0) + (t.counts.no_show || 0);

  const presetSel = h('select', { onchange: (e) => { dash.preset = e.target.value; renderDashboard(); } },
    Object.entries(PRESETS).map(([k, v]) => h('option', { value: k, selected: k === dash.preset }, v)));
  const custom = dash.preset === 'custom' ? [
    h('input', { type: 'date', value: dash.from, onchange: (e) => { dash.from = e.target.value; renderDashboard(); } }),
    h('input', { type: 'date', value: dash.to, onchange: (e) => { dash.to = e.target.value; renderDashboard(); } }),
  ] : [];

  const card = (label, value, icon, tone, onclick) => {
    const ico = h('span', { class: 'ico-wrap' }); ico.innerHTML = svg(icon);
    return h('div', { class: 'card tone-' + tone + (onclick ? ' click' : ''), onclick },
      h('div', { class: 'card-top' }, h('span', { class: 'label' }, label), ico), h('div', { class: 'value' }, value));
  };

  const days = chartDays(rep.daily, from, to);
  const max = Math.max(...days.map((d) => d.revenue), 1);
  const chart = days.length && t.revenue
    ? [h('div', { class: 'chart' }, days.map((d) => h('div', { class: 'bar-col' + (d.revenue ? '' : ' zero'), style: `height:${Math.max((d.revenue / max) * 100, 1)}%`, title: `${fmtDate(d.date)}: ${inr(d.revenue)} (${d.jobs} jobs)` }))),
       h('div', { class: 'chart-axis' }, h('span', {}, fmtDate(days[0].date)), h('span', {}, fmtDate(days[days.length - 1].date)))]
    : [h('p', { class: 'muted' }, 'No completed bookings in this period yet. Earnings are counted when a booking is marked Completed.')];

  const staffRows = rep.staff.map((s) => [
    h('span', {}, s.name, s.role ? h('span', { class: 'tag' }, s.role) : null),
    { cls: 'num', v: s.jobs }, { cls: 'num', v: inr(s.revenue) }, { cls: 'num dim', v: s.commission_pct + '%' }, { cls: 'num', v: inr(s.commission) },
  ]);
  if (rep.unassigned.jobs) staffRows.push([{ cls: 'dim', v: 'Not assigned to anyone' }, { cls: 'num', v: rep.unassigned.jobs }, { cls: 'num', v: inr(rep.unassigned.revenue) }, '', '']);

  put($('#view-dashboard'), 
    h('div', { class: 'bar' }, h('h2', {}, 'Dashboard'), h('div', { class: 'filters' }, presetSel, custom)),
    h('div', { class: 'cards' },
      card('Total earnings', inr(t.revenue), 'trend', 'green'),
      card('Jobs completed', t.completed, 'check', 'blue'),
      card('Average per job', inr(t.avgTicket), 'bars', 'gold'),
      card('Pending requests', pending.length, 'clock', 'amber', () => { bf = { status: 'pending', from: '', to: '', q: '' }; show('bookings'); }),
      card('Cancelled / no-show', lost, 'x', 'red')),
    h('h3', {}, 'Earnings per day'), chart,
    h('div', { class: 'grid2' },
      h('div', {}, h('h3', {}, 'Employee performance'),
        table(['Employee', ['Jobs', 'num'], ['Earnings', 'num'], ['Commission', 'num'], ['Commission due', 'num']], staffRows, 'Add employees in the Employees tab.'),
        h('p', { class: 'muted' }, 'Counts completed bookings assigned to each employee.')),
      h('div', {}, h('h3', {}, 'Top services'),
        table(['Service', ['Jobs', 'num'], ['Earnings', 'num']], rep.services.map((s) => [s.name, { cls: 'num', v: s.jobs }, { cls: 'num', v: inr(s.revenue) }])))));
}

/* ============ Bookings ============ */
let bf = { status: '', from: '', to: '', q: '' };

function bookingForm(b) {
  const isNew = !b || !b.id;
  const now = new Date();
  const v = b || { status: 'confirmed', date: ymd(now), time: now.toTimeString().slice(0, 5), staff_id: '' };
  const svcOptions = services.filter((s) => s.active || s.id === v.service_id).map((s) => ({ value: s.id, label: `${cats.find((c) => c.id === s.category_id)?.name} · ${s.name} (${inr(s.price)})` }));
  if (!isNew && v.service_id === null) svcOptions.unshift({ value: '', label: `${v.service_name} (removed service)` });
  if (isNew) svcOptions.unshift({ value: '', label: 'Select a service' });
  const staffOptions = [{ value: '', label: 'Not assigned' }, ...staff.filter((s) => s.active || s.id === v.staff_id).map((s) => ({ value: s.id, label: s.name }))];

  openForm(isNew ? 'Add walk-in / phone booking' : `Booking ${v.ref}`, [
    { name: 'customer_name', label: 'Customer name', required: true, half: true, maxlength: 80 },
    { name: 'customer_phone', label: 'Mobile', type: 'tel', required: true, half: true },
    { name: 'service_id', label: 'Service', type: 'select', options: svcOptions },
    { name: 'staff_id', label: 'Done by (employee)', type: 'select', options: staffOptions },
    { name: 'date', label: 'Date', type: 'date', required: true, half: true },
    { name: 'time', label: 'Time', type: 'time', required: true, half: true },
    { name: 'amount', label: 'Amount charged (₹)', type: 'number', min: 0, step: 1, half: true },
    { name: 'status', label: 'Status', type: 'select', half: true, options: Object.entries(STATUS).map(([value, label]) => ({ value, label })) },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ], v, async (data) => {
    if (data.status === 'completed' && !data.staff_id && staff.some((s) => s.active)) {
      throw new Error('Choose the employee who did this job so their work is counted.');
    }
    if (isNew) return api('POST', '/api/admin/bookings', data);
    if (String(data.service_id) === String(v.service_id ?? '')) delete data.service_id; // unchanged
    return api('PATCH', '/api/admin/bookings/' + v.id, data);
  }, (inputs) => {
    // picking a service fills in its price (you can still change it, e.g. for a discount)
    inputs.service_id.addEventListener('change', () => {
      const s = services.find((x) => String(x.id) === inputs.service_id.value);
      if (s) inputs.amount.value = s.price;
    });
  }, isNew ? null : () => api('DELETE', '/api/admin/bookings/' + v.id));
}

async function renderBookings() {
  const qs = new URLSearchParams(Object.entries(bf).filter(([, x]) => x)).toString();
  const rows = await api('GET', '/api/admin/bookings?' + qs);
  const setF = (k) => (e) => { bf[k] = e.target.value; renderBookings(); };

  const btn = (label, fn, cls = 'ghost small') => h('button', { class: cls, onclick: fn }, label);
  const setStatus = (b, status) => act(() => api('PATCH', '/api/admin/bookings/' + b.id, { status }), 'Updated');

  put($('#view-bookings'), 
    h('div', { class: 'bar' }, h('h2', {}, 'Bookings'), h('button', { onclick: () => bookingForm(null) }, '+ Add walk-in booking')),
    h('div', { class: 'bar' }, h('div', { class: 'filters' },
      h('select', { onchange: setF('status') }, h('option', { value: '' }, 'All statuses'), Object.entries(STATUS).map(([k, l]) => h('option', { value: k, selected: k === bf.status }, l))),
      h('input', { type: 'date', value: bf.from, onchange: setF('from'), 'aria-label': 'From date' }),
      h('input', { type: 'date', value: bf.to, onchange: setF('to'), 'aria-label': 'To date' }),
      h('input', { type: 'search', placeholder: 'Search name, phone, ref', value: bf.q, onchange: setF('q') }))),
    table(['Ref', 'Date & time', 'Customer', 'Service', 'Employee', ['Amount', 'num'], 'Status', ''], rows.map((b) => [
      { cls: 'ref', v: h('span', {}, b.ref, b.source === 'walk-in' ? h('span', { class: 'tag' }, 'walk-in') : null) },
      h('span', { class: 'nowrap' }, fmtDate(b.date), h('br'), h('span', { class: 'muted' }, fmtTime(b.time))),
      h('span', {}, b.customer_name, h('br'), h('span', { class: 'muted' }, b.customer_phone), b.notes ? h('span', { class: 'tag block', title: b.notes }, 'has note') : null),
      b.service_name,
      { cls: b.staff_name ? '' : 'dim', v: b.staff_name || '-' },
      { cls: 'num', v: inr(b.amount) },
      h('span', { class: 'badge-s s-' + b.status }, STATUS[b.status]),
      h('div', { class: 'row-actions' },
        b.status === 'pending' ? btn('Confirm', () => setStatus(b, 'confirmed')) : null,
        ['pending', 'confirmed'].includes(b.status) ? btn('Complete', () => bookingForm({ ...b, status: 'completed' })) : null,
        ['pending', 'confirmed'].includes(b.status) ? btn('Cancel', () => confirm(`Cancel booking ${b.ref}?`) && setStatus(b, 'cancelled'), 'ghost small danger') : null,
        btn('Edit', () => bookingForm(b))),
    ]), 'No bookings match these filters.'));
}

/* ============ Services ============ */
function categoryForm(c) {
  openForm(c ? 'Edit category' : 'Add category', [
    { name: 'name', label: 'Category name', required: true },
    { name: 'tagline', label: 'Short note (optional)', maxlength: 100 },
    { name: 'sort_order', label: 'Display order (small number shows first)', type: 'number', step: 1 },
  ], c || { sort_order: cats.length }, (d) => (c ? api('PUT', '/api/admin/categories/' + c.id, d) : api('POST', '/api/admin/categories', d)));
}

function serviceForm(s, categoryId) {
  openForm(s ? 'Edit service' : 'Add service', [
    { name: 'category_id', label: 'Category', type: 'select', options: cats.map((c) => ({ value: c.id, label: c.name })) },
    { name: 'name', label: 'Service name', required: true },
    { name: 'description', label: 'Short description (shown on the website)', maxlength: 200 },
    { name: 'price', label: 'Price (₹, 0 = free)', type: 'number', min: 0, step: 1, required: true, half: true },
    { name: 'duration_min', label: 'Duration (minutes)', type: 'number', min: 5, step: 5, required: true, half: true },
    { name: 'sort_order', label: 'Display order', type: 'number', step: 1 },
    { name: 'active', label: 'Show on website and allow booking', type: 'checkbox' },
  ], s || { category_id: categoryId ?? cats[0]?.id, description: '', price: '', duration_min: 45, sort_order: 0, active: 1 },
  (d) => (s ? api('PUT', '/api/admin/services/' + s.id, d) : api('POST', '/api/admin/services', d)));
}

function renderServices() {
  const btn = (label, fn, cls = 'ghost small') => h('button', { class: cls, onclick: fn }, label);
  put($('#view-services'), 
    h('div', { class: 'bar' },
      h('div', {}, h('h2', {}, 'Services'), h('p', { class: 'muted' }, 'Changes appear on your website and booking form straight away.')),
      h('div', { class: 'row-actions' }, btn('+ Add category', () => categoryForm(null)), h('button', { onclick: () => serviceForm(null) }, '+ Add service'))),
    cats.length ? null : h('p', { class: 'empty' }, 'Add a category first (for example "Hair"), then add services inside it.'),
    cats.map((c) => h('div', {},
      h('div', { class: 'bar' },
        h('div', {}, h('h3', {}, c.name), h('span', { class: 'muted' }, c.tagline)),
        h('div', { class: 'row-actions' },
          btn('+ Service', () => serviceForm(null, c.id)), btn('Edit category', () => categoryForm(c)),
          btn('Delete category', () => confirm(`Delete category "${c.name}"?`) && act(() => api('DELETE', '/api/admin/categories/' + c.id), 'Deleted'), 'ghost small danger'))),
      table(['Service', ['Price', 'num'], ['Minutes', 'num'], 'On website', ''], services.filter((s) => s.category_id === c.id).map((s) => [
        s.name, { cls: 'num', v: inr(s.price) }, { cls: 'num', v: s.duration_min },
        h('input', { type: 'checkbox', checked: !!s.active, title: 'Show on website', onchange: (e) => act(() => api('PUT', '/api/admin/services/' + s.id, { active: e.target.checked }), 'Updated') }),
        h('div', { class: 'row-actions' }, btn('Edit', () => serviceForm(s)),
          btn('Delete', () => confirm(`Delete "${s.name}"? Past bookings keep its name.`) && act(() => api('DELETE', '/api/admin/services/' + s.id), 'Deleted'), 'ghost small danger')),
      ]), 'No services in this category yet.'))));
}

/* ============ Employees ============ */
function staffForm(s) {
  openForm(s ? 'Edit employee' : 'Add employee', [
    { name: 'name', label: 'Name', required: true },
    { name: 'role', label: 'Role (Stylist, Barber, Beautician...)' },
    { name: 'phone', label: 'Phone', type: 'tel' },
    { name: 'commission_pct', label: 'Commission (% of the amount they earn for the salon)', type: 'number', min: 0, max: 100, step: 0.5 },
    { name: 'active', label: 'Currently working here', type: 'checkbox' },
  ], s || { commission_pct: 0, active: 1 }, (d) => (s ? api('PUT', '/api/admin/staff/' + s.id, d) : api('POST', '/api/admin/staff', d)));
}

function renderStaff() {
  const btn = (label, fn, cls = 'ghost small') => h('button', { class: cls, onclick: fn }, label);
  put($('#view-staff'), 
    h('div', { class: 'bar' },
      h('div', {}, h('h2', {}, 'Employees'), h('p', { class: 'muted' }, "Assign an employee when you complete a booking, and the Dashboard shows each person's work and earnings.")),
      h('button', { onclick: () => staffForm(null) }, '+ Add employee')),
    table(['Name', 'Role', 'Phone', ['Commission', 'num'], 'Active', ''], staff.map((s) => [
      s.name, s.role || '-', s.phone || '-', { cls: 'num', v: s.commission_pct + '%' },
      h('input', { type: 'checkbox', checked: !!s.active, onchange: (e) => act(() => api('PUT', '/api/admin/staff/' + s.id, { active: e.target.checked }), 'Updated') }),
      h('div', { class: 'row-actions' }, btn('Edit', () => staffForm(s)),
        btn('Delete', () => confirm(`Delete ${s.name}?`) && act(() => api('DELETE', '/api/admin/staff/' + s.id), 'Deleted'), 'ghost small danger')),
    ]), 'No employees yet.'));
}

/* ============ Notifications (live) ============ */
let notes = [], unread = 0, es = null;

function paintBell() {
  const badge = $('#badge');
  badge.hidden = !unread; badge.textContent = unread;
  document.title = (unread ? `(${unread}) ` : '') + 'Prabhu Salon: Owner Panel';
  if (!$('#bellPanel').hidden) paintBellPanel();
}

function paintBellPanel() {
  const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  put($('#bellPanel'), 
    h('div', { class: 'head' }, h('strong', {}, 'Notifications'),
      h('div', { class: 'row-actions' },
        'Notification' in window && Notification.permission === 'default'
          ? h('button', { class: 'ghost small', onclick: () => Notification.requestPermission().then(paintBellPanel) }, 'Enable pop-up alerts') : null,
        h('button', { class: 'ghost small', onclick: async () => { await api('POST', '/api/admin/notifications/read'); await loadNotes(); } }, 'Mark all read'))),
    notes.length ? notes.map((n) => h('div', { class: 'note' + (n.is_read ? '' : ' unread'), onclick: () => { $('#bellPanel').hidden = true; bf = { status: 'pending', from: '', to: '', q: '' }; show('bookings'); } },
      n.message, h('small', {}, when(n.created_at)))) : h('p', { class: 'empty' }, 'No notifications yet.'));
}

async function loadNotes() { const r = await api('GET', '/api/admin/notifications'); notes = r.items; unread = r.unread; paintBell(); }

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    o.start(); o.stop(ctx.currentTime + 0.6);
  } catch (e) { /* sound is optional */ }
}

function startEvents() {
  if (es) es.close();
  es = new EventSource('/api/admin/events');
  es.addEventListener('notification', (ev) => {
    const n = JSON.parse(ev.data);
    notes.unshift(n); unread++; paintBell(); beep();
    toast('🔔 ' + n.message);
    if ('Notification' in window && Notification.permission === 'granted') new Notification('New booking', { body: n.message });
    if (current === 'bookings' || current === 'dashboard') views[current]();
  });
  es.onopen = () => loadNotes().catch(() => {});
  es.onerror = () => api('GET', '/api/admin/me').catch(() => {}); // if the session ended, this shows the login screen
}

$('#bell').addEventListener('click', () => { const p = $('#bellPanel'); p.hidden = !p.hidden; if (!p.hidden) paintBellPanel(); });
document.addEventListener('click', (e) => { if (!e.target.closest('.bell-wrap')) $('#bellPanel').hidden = true; });

/* ============ Login / logout ============ */
function showLogin() {
  if (es) es.close();
  $('#app').hidden = true; $('#login').hidden = false;
}

async function enterApp() {
  $('#login').hidden = true; $('#app').hidden = false;
  await loadNotes().catch(() => {});
  startEvents();
  show('dashboard');
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#loginMsg').textContent = '';
  try {
    await api('POST', '/api/admin/login', { username: $('#loginUser').value, password: $('#loginPass').value });
    $('#loginPass').value = '';
    enterApp();
  } catch (err) { $('#loginMsg').textContent = err.message; }
});

$('#logout').addEventListener('click', async () => { await api('POST', '/api/admin/logout').catch(() => {}); showLogin(); });

api('GET', '/api/admin/me').then(enterApp).catch(showLogin);