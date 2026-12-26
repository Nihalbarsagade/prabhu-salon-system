// Built-in SQLite (needs Node.js 22.13 or newer), so there is nothing extra to install or compile
const emit = process.emitWarning;
process.emitWarning = (w, ...rest) => (String(w).includes('SQLite') ? undefined : emit.call(process, w, ...rest)); // hide the "experimental" notice
let DatabaseSync;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch (err) {
  console.error('\nThis project needs Node.js 22.13 or newer (you have ' + process.version + ').\nDownload the LTS version from https://nodejs.org and try again.\n');
  process.exit(1);
}
const path = require('path');
const fs = require('fs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'salon.db'));
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

// ---------- Tables ----------
db.exec(`
CREATE TABLE IF NOT EXISTS categories (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  tagline    TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS services (
  id           INTEGER PRIMARY KEY,
  category_id  INTEGER NOT NULL REFERENCES categories(id),
  name         TEXT NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  price        INTEGER NOT NULL DEFAULT 0,
  duration_min INTEGER NOT NULL DEFAULT 45,
  active       INTEGER NOT NULL DEFAULT 1,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  UNIQUE (category_id, name)
);

CREATE TABLE IF NOT EXISTS staff (
  id             INTEGER PRIMARY KEY,
  name           TEXT NOT NULL,
  phone          TEXT NOT NULL DEFAULT '',
  role           TEXT NOT NULL DEFAULT '',
  commission_pct REAL NOT NULL DEFAULT 0,
  active         INTEGER NOT NULL DEFAULT 1
);

-- service_name is a copy of the name at booking time, so old reports stay correct
-- even if the owner later renames or deletes the service.
CREATE TABLE IF NOT EXISTS bookings (
  id             INTEGER PRIMARY KEY,
  ref            TEXT NOT NULL UNIQUE,
  customer_name  TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  service_id     INTEGER REFERENCES services(id) ON DELETE SET NULL,
  service_name   TEXT NOT NULL,
  staff_id       INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  date           TEXT NOT NULL,
  time           TEXT NOT NULL,
  notes          TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending','confirmed','completed','cancelled','no_show')),
  amount         INTEGER NOT NULL DEFAULT 0,
  source         TEXT NOT NULL DEFAULT 'online',
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  completed_at   TEXT
);
CREATE INDEX IF NOT EXISTS idx_bookings_date  ON bookings(date);
CREATE INDEX IF NOT EXISTS idx_bookings_staff ON bookings(staff_id);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY,
  message    TEXT NOT NULL,
  booking_id INTEGER,
  is_read    INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
`);

// Older databases: add the description column
if (!db.prepare('PRAGMA table_info(services)').all().some((c) => c.name === 'description')) {
  db.exec("ALTER TABLE services ADD COLUMN description TEXT NOT NULL DEFAULT ''");
}

// ---------- First-run data: the services shown on the website ----------
// Names, descriptions and prices come from the website. Durations are a guess (45 min), the owner can edit them.
const SEED = [
  { name: "Men's", tagline: 'Expert grooming for men', services: [
    [
        "Haircut & Styling",
        250,
        "Classic cuts, modern fades, and textured styles crafted to suit your face shape and personality."
    ],
    [
        "Beard Grooming",
        150,
        "Expert shaping, trimming, and defining — from clean shaves to full beard sculpting with hot towel finish."
    ],
    [
        "Hair Color for Men",
        600,
        "Natural black, highlights, or fashion shades — applied discreetly for a sharp, polished look."
    ],
    [
        "Men's Facial",
        400,
        "Deep cleansing, oil control, and skin brightening tailored for men's skin type and concerns."
    ],
    [
        "Head Massage",
        200,
        "Traditional champi and scalp massage to relieve stress, stimulate growth, and deeply relax."
    ],
    [
        "D-Tan & Clean Up",
        350,
        "Instant de-tanning and skin clean-up treatment for a refreshed, even, radiant complexion."
    ]
] },
  { name: "Women's", tagline: 'Expert care for women', services: [
    [
        "Haircut & Blowdry",
        450,
        "Precision cuts, layers, trims and a professional blowdry finish for volume and movement."
    ],
    [
        "Hair Color & Highlights",
        1200,
        "Global color, balayage, ombre, and fashion highlights using premium ammonia-free formulas."
    ],
    [
        "Facial & Skin Care",
        500,
        "Brightening, anti-ageing, and glow facials using professional skin care brands for visible results."
    ],
    [
        "Keratin Therapy",
        2500,
        "Long-lasting smoothing treatment to eliminate frizz, add natural shine, and restore softness for months."
    ],
    [
        "Bridal Package",
        5000,
        "Complete bridal makeover — hair, makeup, mehendi coordination, and pre-bridal skin ritual packages."
    ],
    [
        "Hair Spa & Conditioning",
        700,
        "Deep conditioning, scalp treatment, and protein therapy to restore strength, shine, and vitality."
    ]
] },
];

if (db.prepare('SELECT COUNT(*) n FROM categories').get().n === 0) {
  const addCat = db.prepare('INSERT INTO categories (name, tagline, sort_order) VALUES (?,?,?)');
  const addSvc = db.prepare('INSERT INTO services (category_id, name, description, price, sort_order) VALUES (?,?,?,?,?)');
  db.exec('BEGIN');
  try {
    SEED.forEach((cat, i) => {
      const id = addCat.run(cat.name, cat.tagline, i).lastInsertRowid;
      cat.services.forEach(([name, price, description], j) => addSvc.run(id, name, description, price, j));
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = db;