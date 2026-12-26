require('dotenv').config();

const express = require('express');
const rateLimit = require('express-rate-limit');
const path = require('path');
const crypto = require('crypto');
const db = require('./db');

const PORT = process.env.PORT || 3000;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'owner';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'];

if (ADMIN_PASSWORD.length < 8 || ADMIN_PASSWORD === 'change-this-password') {
  console.error('\nSet your own ADMIN_PASSWORD (at least 8 characters) in the .env file, then start again.\n');
  process.exit(1);
}

const app = express();
if (process.env.TRUST_PROXY) app.set('trust proxy', 1); // when hosted behind a proxy (Render, Railway...)
app.use(express.json({ limit: '20kb' }));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  if (req.path.startsWith('/api/admin')) res.set('Cache-Control', 'no-store');
  next();
});

/* =====================  Helpers  ===================== */

const text = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
const int = (v, d = 0) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.trunc(Number(v)) : d);
const flag = (v) => (v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);
const hasErr = (e) => Object.keys(e).length > 0;
const todayIST = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const validDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;

function normalizePhone(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? '+91' + d : null;
}

/* =====================  Owner login (cookie session)  ===================== */

const SECRET = crypto
  .createHash('sha256')
  .update(`salon|${ADMIN_USERNAME}|${ADMIN_PASSWORD}|${process.env.SESSION_SECRET || ''}`)
  .digest(); // changing the password logs everyone out
const COOKIE = 'salon_admin';
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const sign = (exp) => crypto.createHmac('sha256', SECRET).update(String(exp)).digest('hex');

function getCookie(req, name) {
  const part = (req.headers.cookie || '').split(';').map((s) => s.trim()).find((s) => s.startsWith(name + '='));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : '';
}

function auth(req, res, next) {
  const [exp, sig] = getCookie(req, COOKIE).split('.');
  if (exp && sig && Number(exp) > Date.now()) {
    const good = sign(exp);
    if (sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return next();
  }
  res.status(401).json({ error: 'Please log in.' });
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in a few minutes.' },
});
const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many requests. Please try again in a few minutes.' },
});

app.post('/api/admin/login', loginLimiter, (req, res) => {
  const { username, password } = req.body || {};
  if (!same(username, ADMIN_USERNAME) || !same(password, ADMIN_PASSWORD)) {
    return res.status(401).json({ error: 'Wrong username or password.' });
  }
  const exp = Date.now() + 7 * 24 * 3600 * 1000;
  res.cookie(COOKIE, `${exp}.${sign(exp)}`, { httpOnly: true, sameSite: 'strict', secure: req.secure, maxAge: 7 * 24 * 3600 * 1000 });
  res.json({ ok: true });
});
app.post('/api/admin/logout', (req, res) => { res.clearCookie(COOKIE); res.json({ ok: true }); });
app.get('/api/admin/me', auth, (req, res) => res.json({ ok: true }));

/* =====================  Notifications (live + email)  ===================== */

const clients = new Set();
app.get('/api/admin/events', auth, (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write('retry: 5000\n\n');
  clients.add(res);
  req.on('close', () => clients.delete(res));
});
setInterval(() => clients.forEach((r) => r.write(': ping\n\n')), 25000).unref();
const broadcast = (event, data) => clients.forEach((r) => r.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

let mailer = null;
if (process.env.SMTP_HOST && process.env.NOTIFY_EMAIL) {
  mailer = require('nodemailer').createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_PORT === '465',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}
function sendEmail(subject, body) {
  if (!mailer) return;
  mailer
    .sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to: process.env.NOTIFY_EMAIL, subject, text: body })
    .catch((err) => console.error('Email failed:', err.message));
}

function notifyNewBooking(b) {
  const message = `New booking: ${b.customer_name} · ${b.service_name} · ${b.date} ${b.time}`;
  const id = db.prepare('INSERT INTO notifications (message, booking_id) VALUES (?, ?)').run(message, b.id).lastInsertRowid;
  broadcast('notification', { id, message, booking_id: b.id, created_at: new Date().toISOString(), is_read: 0 });
  sendEmail(`New booking ${b.ref}: ${b.customer_name}`,
    `${message}\nPhone: ${b.customer_phone}\nAmount: Rs ${b.amount}\nNotes: ${b.notes || '-'}\n\nOpen the admin panel to confirm it.`);
}

app.get('/api/admin/notifications', auth, (req, res) => {
  res.json({
    unread: db.prepare('SELECT COUNT(*) n FROM notifications WHERE is_read = 0').get().n,
    items: db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 30').all(),
  });
});
app.post('/api/admin/notifications/read', auth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE is_read = 0').run();
  res.json({ ok: true });
});

/* =====================  Bookings  ===================== */

const BOOKING_SELECT = 'SELECT b.*, st.name AS staff_name FROM bookings b LEFT JOIN staff st ON st.id = b.staff_id';
const getBooking = (id) => db.prepare(BOOKING_SELECT + ' WHERE b.id = ?').get(id);

const genRef = () => {
  for (;;) {
    const ref = crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
    if (!db.prepare('SELECT 1 FROM bookings WHERE ref = ?').get(ref)) return ref;
  }
};

// m = raw fields. opts: allowPast, requireActive (public form), keepService (editing without changing service)
function validateBooking(m, opts = {}) {
  const errors = {};
  const customer_name = text(m.customer_name, 80);
  if (customer_name.length < 2) errors.name = 'Please enter your full name.';

  const customer_phone = normalizePhone(m.customer_phone);
  if (!customer_phone) errors.phone = 'Please enter a valid 10-digit mobile number.';

  let service_id = m.service_id, service_name = m.service_name, price = null;
  if (!opts.keepService) {
    const svc = db.prepare('SELECT * FROM services WHERE id = ?').get(int(m.service_id, -1));
    if (!svc || (opts.requireActive && !svc.active)) errors.service = 'Please choose a service.';
    else { service_id = svc.id; service_name = svc.name; price = svc.price; }
  }

  const date = String(m.date || '');
  if (!validDate(date)) errors.date = 'Please pick a date.';
  else if (!opts.allowPast && date < todayIST()) errors.date = 'The date cannot be in the past.';

  const time = String(m.time || '');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) errors.time = 'Please pick a time.';

  const notes = String(m.notes || '').trim().slice(0, 500);

  let staff_id = null;
  if (m.staff_id !== null && m.staff_id !== undefined && m.staff_id !== '') {
    staff_id = int(m.staff_id, -1);
    if (!db.prepare('SELECT 1 FROM staff WHERE id = ?').get(staff_id)) errors.staff = 'Unknown employee.';
  }

  const status = m.status || 'pending';
  if (!STATUSES.includes(status)) errors.status = 'Unknown status.';

  const noAmount = m.amount === undefined || m.amount === null || m.amount === '';
  const amount = noAmount ? price ?? 0 : Number(m.amount);
  if (!Number.isInteger(amount) || amount < 0 || amount > 10000000) errors.amount = 'Amount must be a whole number (rupees).';

  return {
    errors,
    data: { customer_name, customer_phone, service_id, service_name, staff_id, date, time, notes, status, amount },
  };
}

const INSERT_BOOKING = db.prepare(`
  INSERT INTO bookings (ref, customer_name, customer_phone, service_id, service_name, staff_id, date, time, notes, status, amount, source, completed_at)
  VALUES (@ref, @customer_name, @customer_phone, @service_id, @service_name, @staff_id, @date, @time, @notes, @status, @amount, @source, @completed_at)`);

const insertBooking = (data, source) =>
  getBooking(INSERT_BOOKING.run({
    ...data, ref: genRef(), source,
    completed_at: data.status === 'completed' ? new Date().toISOString() : null,
  }).lastInsertRowid);

// Public: customer books from the website
app.post('/api/bookings', bookingLimiter, (req, res) => {
  const b = req.body || {};
  const { errors, data } = validateBooking(
    { customer_name: b.name, customer_phone: b.phone, service_id: b.service_id, date: b.date, time: b.time, notes: b.notes, status: 'pending' },
    { requireActive: true }
  );
  if (hasErr(errors)) return res.status(400).json({ errors });
  const booking = insertBooking(data, 'online');
  notifyNewBooking(booking);
  res.status(201).json({ booking: { ref: booking.ref, date: booking.date, time: booking.time } });
});

// Public: services for the website (only active ones)
app.get('/api/catalog', (req, res) => {
  const cats = db.prepare('SELECT id, name, tagline FROM categories ORDER BY sort_order, id').all();
  const svcs = db.prepare('SELECT id, category_id, name, description, price, duration_min FROM services WHERE active = 1 ORDER BY sort_order, id').all();
  res.json({ categories: cats.map((c) => ({ ...c, services: svcs.filter((s) => s.category_id === c.id) })).filter((c) => c.services.length) });
});

// Admin: list with filters
app.get('/api/admin/bookings', auth, (req, res) => {
  const q = req.query, where = [], params = [];
  if (q.status) { where.push('b.status = ?'); params.push(q.status); }
  if (q.from) { where.push('b.date >= ?'); params.push(q.from); }
  if (q.to) { where.push('b.date <= ?'); params.push(q.to); }
  if (q.staff_id) { where.push('b.staff_id = ?'); params.push(q.staff_id); }
  if (q.q) {
    where.push('(b.customer_name LIKE ? OR b.customer_phone LIKE ? OR b.ref LIKE ?)');
    params.push(...Array(3).fill(`%${q.q}%`));
  }
  const sql = BOOKING_SELECT + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY b.date DESC, b.time DESC, b.id DESC LIMIT 500';
  res.json(db.prepare(sql).all(...params));
});

// Admin: add a walk-in / phone booking
app.post('/api/admin/bookings', auth, (req, res) => {
  const { errors, data } = validateBooking(req.body || {}, { allowPast: true });
  if (hasErr(errors)) return res.status(400).json({ errors });
  res.status(201).json(insertBooking(data, 'walk-in'));
});

// Admin: edit (status, employee, amount, date, ...)
app.patch('/api/admin/bookings/:id', auth, (req, res) => {
  const old = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!old) return res.status(404).json({ error: 'Booking not found.' });
  const body = req.body || {};
  const merged = { ...old, ...body };
  const serviceChanged = body.service_id !== undefined && int(body.service_id, -1) !== old.service_id;
  if (serviceChanged && body.amount === undefined) merged.amount = null; // use the new service's price
  const { errors, data } = validateBooking(merged, { allowPast: true, keepService: !serviceChanged });
  if (hasErr(errors)) return res.status(400).json({ errors });
  const completed_at = data.status === 'completed' ? old.completed_at || new Date().toISOString() : null;
  const cols = Object.keys(data);
  db.prepare(`UPDATE bookings SET ${cols.map((c) => `${c} = @${c}`).join(', ')}, completed_at = @completed_at WHERE id = @id`)
    .run({ ...data, completed_at, id: old.id });
  res.json(getBooking(old.id));
});

app.delete('/api/admin/bookings/:id', auth, (req, res) => {
  const r = db.prepare('DELETE FROM bookings WHERE id = ?').run(req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'Booking not found.' });
  res.json({ ok: true });
});

/* =====================  Categories / Services / Staff (owner edits)  ===================== */

function parseCategory(m) {
  const errors = {}, name = text(m.name, 60);
  if (!name) errors.name = 'Category name is required.';
  return { errors, data: { name, tagline: text(m.tagline, 100), sort_order: int(m.sort_order) } };
}

function parseService(m) {
  const errors = {}, name = text(m.name, 80), price = int(m.price, -1), duration_min = int(m.duration_min, -1);
  if (!name) errors.name = 'Service name is required.';
  if (!db.prepare('SELECT 1 FROM categories WHERE id = ?').get(int(m.category_id, -1))) errors.category = 'Choose a category.';
  if (price < 0 || price > 1000000) errors.price = 'Price must be 0 or more (rupees).';
  if (duration_min < 5 || duration_min > 600) errors.duration = 'Duration must be 5 to 600 minutes.';
  return { errors, data: { category_id: int(m.category_id), name, description: text(m.description, 200), price, duration_min, active: flag(m.active), sort_order: int(m.sort_order) } };
}

function parseStaff(m) {
  const errors = {}, name = text(m.name, 60), pct = Number(m.commission_pct);
  if (!name) errors.name = 'Name is required.';
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) errors.commission = 'Commission must be between 0 and 100.';
  return { errors, data: { name, phone: text(m.phone, 20), role: text(m.role, 40), commission_pct: pct, active: flag(m.active) } };
}

function crud(route, table, parse, orderBy, blockDelete) {
  const base = '/api/admin/' + route;
  const one = (id) => db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);

  app.get(base, auth, (req, res) => res.json(db.prepare(`SELECT * FROM ${table} ORDER BY ${orderBy}`).all()));

  app.post(base, auth, (req, res) => {
    const { errors, data } = parse(req.body || {});
    if (hasErr(errors)) return res.status(400).json({ errors });
    const cols = Object.keys(data);
    const id = db.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map((c) => '@' + c).join(',')})`).run(data).lastInsertRowid;
    res.status(201).json(one(id));
  });

  app.put(base + '/:id', auth, (req, res) => {
    const row = one(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found.' });
    const { errors, data } = parse({ ...row, ...req.body }); // partial updates are fine
    if (hasErr(errors)) return res.status(400).json({ errors });
    db.prepare(`UPDATE ${table} SET ${Object.keys(data).map((c) => `${c} = @${c}`).join(', ')} WHERE id = @id`).run({ ...data, id: row.id });
    res.json(one(row.id));
  });

  app.delete(base + '/:id', auth, (req, res) => {
    const reason = blockDelete && blockDelete(req.params.id);
    if (reason) return res.status(409).json({ error: reason });
    const r = db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(req.params.id);
    if (!r.changes) return res.status(404).json({ error: 'Not found.' });
    res.json({ ok: true });
  });
}

crud('categories', 'categories', parseCategory, 'sort_order, id'); // blocked by the database while it still has services
crud('services', 'services', parseService, 'category_id, sort_order, id'); // old bookings keep the service name
crud('staff', 'staff', parseStaff, 'active DESC, name', (id) =>
  db.prepare('SELECT COUNT(*) n FROM bookings WHERE staff_id = ?').get(id).n
    ? 'This employee has booking history. Deactivate them instead of deleting.' : null);

/* =====================  Reports (earnings, per employee)  ===================== */

app.get('/api/admin/reports', auth, (req, res) => {
  const from = req.query.from || '0000-01-01', to = req.query.to || '9999-12-31';
  const range = [from, to];

  const counts = {};
  let revenue = 0;
  db.prepare('SELECT status, COUNT(*) n, COALESCE(SUM(amount), 0) rev FROM bookings WHERE date BETWEEN ? AND ? GROUP BY status')
    .all(...range).forEach((r) => { counts[r.status] = r.n; if (r.status === 'completed') revenue = r.rev; });
  const completed = counts.completed || 0;

  const staff = db.prepare(`
    SELECT s.id, s.name, s.role, s.active, s.commission_pct,
           COUNT(b.id) AS jobs, COALESCE(SUM(b.amount), 0) AS revenue
    FROM staff s
    LEFT JOIN bookings b ON b.staff_id = s.id AND b.status = 'completed' AND b.date BETWEEN ? AND ?
    GROUP BY s.id ORDER BY revenue DESC, s.name`).all(...range)
    .filter((s) => s.active || s.jobs)
    .map((s) => ({ ...s, commission: Math.round((s.revenue * s.commission_pct) / 100) }));

  const unassigned = db.prepare(`SELECT COUNT(*) AS jobs, COALESCE(SUM(amount), 0) AS revenue FROM bookings
    WHERE status = 'completed' AND staff_id IS NULL AND date BETWEEN ? AND ?`).get(...range);

  const services = db.prepare(`SELECT service_name AS name, COUNT(*) AS jobs, SUM(amount) AS revenue FROM bookings
    WHERE status = 'completed' AND date BETWEEN ? AND ? GROUP BY service_name ORDER BY revenue DESC LIMIT 10`).all(...range);

  const daily = db.prepare(`SELECT date, COUNT(*) AS jobs, SUM(amount) AS revenue FROM bookings
    WHERE status = 'completed' AND date BETWEEN ? AND ? GROUP BY date ORDER BY date`).all(...range);

  res.json({
    totals: { revenue, completed, avgTicket: completed ? Math.round(revenue / completed) : 0, counts },
    staff, unassigned, services, daily,
  });
});

/* =====================  Website + errors  ===================== */

app.get('/admin', (req, res) => res.redirect('/admin.html'));
app.use(express.static(path.join(__dirname, 'public')));

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  if (/UNIQUE constraint/i.test(err.message)) return res.status(409).json({ error: 'That name already exists.' });
  if (/FOREIGN KEY constraint/i.test(err.message)) {
    return res.status(409).json({ error: "It's still in use. Remove or move what depends on it first (for a category: delete or move its services)." });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log(`Website: http://localhost:${PORT}`);
  console.log(`Owner panel: http://localhost:${PORT}/admin.html  (user: ${ADMIN_USERNAME})`);
  console.log(mailer ? `Email alerts go to ${process.env.NOTIFY_EMAIL}` : 'Email alerts are off (optional, see .env.example).');
});