// ===== Prabhu Salon And Academy: website script =====
// Services, prices and bookings are connected to the owner panel / database.

const ICONS = ["<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <path d=\"M12 8 C12 8, 10 16, 14 22 C18 28, 26 30, 28 36\"/> <path d=\"M20 8 C20 8, 22 16, 20 24\"/> <path d=\"M28 8 C30 14, 28 20, 24 26 C21 30, 20 34, 20 36\"/> <line x1=\"10\" y1=\"18\" x2=\"30\" y2=\"18\"/> </svg>", "<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <path d=\"M14 10 C14 10 10 14 10 20 C10 26 14 30 20 30 C26 30 30 26 30 20 C30 14 26 10 26 10\"/> <path d=\"M14 22 C16 26 24 26 26 22\"/> <circle cx=\"16\" cy=\"17\" r=\"1.5\" fill=\"currentColor\"/> <circle cx=\"24\" cy=\"17\" r=\"1.5\" fill=\"currentColor\"/> </svg>", "<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <path d=\"M10 30 L20 10 L30 30\"/> <path d=\"M14 24 L26 24\"/> <circle cx=\"20\" cy=\"34\" r=\"2.5\" fill=\"none\"/> </svg>", "<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <rect x=\"10\" y=\"10\" width=\"20\" height=\"22\" rx=\"3\"/> <path d=\"M15 10 L15 7 M25 10 L25 7\"/> <path d=\"M13 20 C15 23 25 23 27 20\"/> </svg>", "<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <path d=\"M20 6 C20 6, 10 10, 10 20 C10 30, 20 34, 20 34 C20 34, 30 30, 30 20 C30 10, 20 6, 20 6Z\"/> <path d=\"M15 18 C15 18, 18 22, 25 18\"/> </svg>", "<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <path d=\"M10 14 L20 8 L30 14 L30 28 L20 34 L10 28 Z\"/> <path d=\"M14 20 C14 20, 18 24, 20 20 C22 16, 26 20, 26 20\"/> </svg>", "<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <path d=\"M8 36 C10 24, 14 16, 20 8 C26 16, 30 24, 32 36\"/> <path d=\"M12 22 C14 20, 20 24, 28 22\"/> <path d=\"M10 30 C14 27, 26 27, 30 30\"/> </svg>", "<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <circle cx=\"20\" cy=\"16\" r=\"9\"/> <path d=\"M14 14 C16 10 24 10 26 14\"/> <path d=\"M12 32 C12 24 28 24 28 32\"/> <path d=\"M16 22 L14 34 M24 22 L26 34\"/> </svg>", "<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <path d=\"M10 20 C10 12, 30 12, 30 20 C30 28, 10 28, 10 20 Z\"/> <path d=\"M14 16 C14 16, 18 20, 22 16\"/> <path d=\"M18 20 L18 28\"/> <circle cx=\"20\" cy=\"10\" r=\"3\"/> </svg>", "<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <rect x=\"8\" y=\"10\" width=\"24\" height=\"20\" rx=\"4\"/> <path d=\"M14 10 L14 6 M26 10 L26 6\"/> <path d=\"M12 18 C12 18, 16 22, 20 18 C24 14, 28 18, 28 18\"/> </svg>", "<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <path d=\"M14 8 C10 14 8 22 10 30 L18 34 L22 34 L30 30 C32 22 30 14 26 8 C22 4 18 4 14 8Z\"/> <path d=\"M14 18 C16 16 24 16 26 18\"/> <path d=\"M12 24 C14 28 26 28 28 24\"/> </svg>", "<svg class=\"service-icon\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"> <path d=\"M20 6 C20 6, 10 10, 10 20 C10 30, 20 34, 20 34 C20 34, 30 30, 30 20 C30 10, 20 6, 20 6Z\"/> <path d=\"M15 18 C15 18, 18 22, 25 18\"/> </svg>"];          // card icons (SVG drawn in this file)
const TAB_ICONS = {"male": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><circle cx=\"10\" cy=\"10\" r=\"7\"/><line x1=\"15.5\" y1=\"4.5\" x2=\"21\" y2=\"3\"/><line x1=\"18\" y1=\"3\" x2=\"21\" y2=\"3\"/><line x1=\"21\" y1=\"3\" x2=\"21\" y2=\"6\"/></svg>", "female": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"9\" r=\"7\"/><line x1=\"12\" y1=\"16\" x2=\"12\" y2=\"22\"/><line x1=\"9\" y1=\"20\" x2=\"15\" y2=\"20\"/></svg>"};  // little men / women icons on the tabs

const rupees = (n) => '₹' + n.toLocaleString('en-IN');

function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// "Men's" -> male, "Women's" -> female, anything else the owner adds -> other
const genderOf = (name) => (/^women/i.test(name) ? 'female' : /^men/i.test(name) ? 'male' : 'other');

const tabsEl = document.getElementById('serviceTabs');
const panelsEl = document.getElementById('servicePanels');
const serviceSelect = document.getElementById('book-service');

function showPanel(id) {
  tabsEl.querySelectorAll('.gender-tab').forEach((t) => {
    const on = t.dataset.panel === id;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', String(on));
  });
  panelsEl.querySelectorAll('.services-panel').forEach((p) => p.classList.toggle('active', p.id === id));
}

function renderCatalog(categories) {
  tabsEl.replaceChildren();
  panelsEl.replaceChildren();
  let iconNo = 0;

  categories.forEach((cat, i) => {
    const g = genderOf(cat.name);
    const panelId = 'panel-' + cat.id;

    // tab button
    const tab = h('button', 'gender-tab' + (i === 0 ? ' active' : ''));
    tab.type = 'button';
    tab.dataset.panel = panelId;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(i === 0));
    tab.setAttribute('aria-controls', panelId);
    if (TAB_ICONS[g]) tab.insertAdjacentHTML('beforeend', TAB_ICONS[g]); // fixed icons from this file
    tab.append(cat.name);
    tab.addEventListener('click', () => showPanel(panelId));
    tabsEl.append(tab);

    // service cards
    const grid = h('div', 'services-grid');
    cat.services.forEach((s) => {
      const card = h('div', 'service-card');
      card.append(h('span', 'gender-badge ' + g, g === 'male' ? '♂ Men' : g === 'female' ? '♀ Women' : cat.name));
      card.insertAdjacentHTML('beforeend', ICONS[iconNo++ % ICONS.length]); // fixed icons from this file
      card.append(h('div', 'service-name', s.name));
      if (s.description) card.append(h('p', 'service-desc', s.description));
      card.append(h('div', 'service-price', s.price ? 'Starting ' + rupees(s.price) : 'Free'));
      grid.append(card);
    });
    const panel = h('div', 'services-panel' + (i === 0 ? ' active' : ''));
    panel.id = panelId;
    panel.setAttribute('role', 'tabpanel');
    panel.append(grid);
    panelsEl.append(panel);
  });
  tabsEl.hidden = categories.length < 2; // no tabs needed for a single menu

  // booking dropdown, grouped like the tabs
  const first = new Option('— Select a Service —', '', true, true);
  first.disabled = true;
  serviceSelect.replaceChildren(first);
  categories.forEach((cat) => {
    const g = genderOf(cat.name);
    const group = document.createElement('optgroup');
    group.label = (g === 'male' ? '♂  ' : g === 'female' ? '♀  ' : '') + cat.name;
    cat.services.forEach((s) => group.append(new Option(s.price ? `${s.name} — ${rupees(s.price)}` : `${s.name} — Free`, s.id)));
    serviceSelect.append(group);
  });
}

fetch('/api/catalog')
  .then((r) => r.json())
  .then((data) => {
    if (!data.categories || !data.categories.length) throw new Error('empty');
    renderCatalog(data.categories);
  })
  .catch(() => {
    panelsEl.replaceChildren(h('p', 'services-msg', "We couldn't load our services right now. Please refresh the page."));
    serviceSelect.replaceChildren(new Option('Services unavailable, please call us', ''));
  });

// ===== Booking form =====
const bookingForm = document.getElementById('bookingForm');
const formStatus = document.getElementById('formStatus');
const setStatus = (text, type = '') => { formStatus.textContent = text; formStatus.className = 'form-status ' + type; };

// can't pick a past date
bookingForm.elements.date.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

bookingForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = bookingForm.querySelector('button[type="submit"]');
  btn.disabled = true;
  setStatus('Sending your request...');
  try {
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(bookingForm))),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setStatus(`Thank you! Your request is received (reference ${json.booking.ref}). We'll confirm your slot shortly.`, 'success');
      bookingForm.reset();
    } else {
      setStatus(Object.values(json.errors || {})[0] || json.error || 'Something went wrong. Please try again.', 'error');
    }
  } catch (err) {
    setStatus("We couldn't reach the server. Please check your connection and try again.", 'error');
  }
  btn.disabled = false;
});