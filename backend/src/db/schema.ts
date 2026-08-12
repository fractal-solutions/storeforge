export const schemaSql = `
CREATE TABLE IF NOT EXISTS merchants (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'merchant',
  created_at    TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS stores (
  id               TEXT PRIMARY KEY,
  merchant_id      TEXT NOT NULL,
  name             TEXT NOT NULL,
  slug             TEXT NOT NULL UNIQUE,
  description      TEXT NOT NULL DEFAULT '',
  currency         TEXT NOT NULL DEFAULT 'USD',
  contact_email    TEXT NOT NULL DEFAULT '',
  logo_url         TEXT NOT NULL DEFAULT '',
  announcement_bar TEXT NOT NULL DEFAULT '',
  theme            TEXT NOT NULL DEFAULT '{}',
  status           TEXT NOT NULL DEFAULT 'live',
  default_payment_gateway TEXT NOT NULL DEFAULT 'mock',
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS products (
  id              TEXT PRIMARY KEY,
  store_id        TEXT NOT NULL,
  name            TEXT NOT NULL,
  slug            TEXT NOT NULL DEFAULT '',
  description     TEXT NOT NULL DEFAULT '',
  price           REAL NOT NULL DEFAULT 0,
  compare_at_price REAL NOT NULL DEFAULT 0,
  category        TEXT NOT NULL DEFAULT '',
  images          TEXT NOT NULL DEFAULT '[]',
  tags            TEXT NOT NULL DEFAULT '[]',
  stock           INTEGER NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'draft',
  featured        INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_products_store_status ON products(store_id, status);

CREATE TABLE IF NOT EXISTS customers (
  id         TEXT PRIMARY KEY,
  store_id   TEXT NOT NULL,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  phone      TEXT NOT NULL DEFAULT '',
  address    TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_store_email ON customers(store_id, email);

CREATE TABLE IF NOT EXISTS orders (
  id              TEXT PRIMARY KEY,
  store_id        TEXT NOT NULL,
  customer_id     TEXT,
  status          TEXT NOT NULL DEFAULT 'pending',
  subtotal        REAL NOT NULL DEFAULT 0,
  delivery_fee    REAL NOT NULL DEFAULT 0,
  total           REAL NOT NULL DEFAULT 0,
  delivery_type   TEXT NOT NULL DEFAULT 'standard',
  carrier_id      TEXT,
  courier_name    TEXT NOT NULL DEFAULT '',
  tracking_code   TEXT NOT NULL DEFAULT '',
  eta_minutes     INTEGER,
  progress_percent INTEGER NOT NULL DEFAULT 0,
  pickup_location TEXT NOT NULL DEFAULT 'Warehouse Hub',
  destination     TEXT NOT NULL DEFAULT '',
  payment_status  TEXT NOT NULL DEFAULT 'unpaid',
  payment_gateway TEXT NOT NULL DEFAULT '',
  payment_reference TEXT NOT NULL DEFAULT '',
  payment_transaction_id TEXT NOT NULL DEFAULT '',
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_store_created ON orders(store_id, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_store_status ON orders(store_id, status);

CREATE TABLE IF NOT EXISTS order_items (
  id         TEXT PRIMARY KEY,
  order_id   TEXT NOT NULL,
  product_id TEXT NOT NULL DEFAULT '',
  name       TEXT NOT NULL,
  price      REAL NOT NULL DEFAULT 0,
  quantity   INTEGER NOT NULL DEFAULT 1,
  image      TEXT NOT NULL DEFAULT '',
  line_total REAL NOT NULL DEFAULT 0,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS carriers (
  id           TEXT PRIMARY KEY,
  store_id     TEXT NOT NULL,
  name         TEXT NOT NULL,
  type         TEXT NOT NULL DEFAULT 'courier',
  active       INTEGER NOT NULL DEFAULT 1,
  service_area TEXT NOT NULL DEFAULT '',
  eta_minutes  INTEGER NOT NULL DEFAULT 30,
  fee          REAL NOT NULL DEFAULT 0,
  description  TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_carriers_store_name ON carriers(store_id, name);

CREATE TABLE IF NOT EXISTS tracking_events (
  id        TEXT PRIMARY KEY,
  order_id  TEXT NOT NULL,
  status    TEXT NOT NULL,
  message   TEXT NOT NULL DEFAULT '',
  timestamp TEXT NOT NULL,
  location  TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_tracking_events_order ON tracking_events(order_id);

CREATE TABLE IF NOT EXISTS sessions (
  token       TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payment_settings (
  store_id   TEXT NOT NULL,
  gateway    TEXT NOT NULL,
  enabled    INTEGER NOT NULL DEFAULT 0,
  config     TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (store_id, gateway),
  FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payments (
  id             TEXT PRIMARY KEY,
  store_id       TEXT NOT NULL,
  order_id       TEXT NOT NULL,
  gateway        TEXT NOT NULL,
  amount         REAL NOT NULL DEFAULT 0,
  currency       TEXT NOT NULL DEFAULT 'KES',
  phone          TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'pending',
  reference      TEXT NOT NULL DEFAULT '',
  transaction_id TEXT NOT NULL DEFAULT '',
  meta           TEXT NOT NULL DEFAULT '{}',
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
`;
