import type { SQL } from "bun";
import { config } from "../config.ts";
import { now, uid, orderNumber, trackingCode, clamp } from "../lib/utils.ts";
import { defaultConfig, defaultTheme } from "../lib/defaults.ts";
import { ORDER_STATUSES, STATUS_PROGRESS, STATUS_EVENT_MESSAGES } from "../lib/constants.ts";

interface SeedProduct {
  name: string;
  description: string;
  price: number;
  comparePrice: number;
  category: string;
  stock: number;
  tags: string[];
}

const DEMO_PRODUCTS: SeedProduct[] = [
  { name: "Vintage Leather Jacket", description: "Premium hand-crafted leather jacket with a timeless design.", price: 189.99, comparePrice: 249.99, category: "Clothing", stock: 12, tags: ["leather", "vintage", "fashion"] },
  { name: "Wireless Noise-Cancelling Headphones", description: "Immersive sound with active noise cancellation and 30-hour battery.", price: 79.99, comparePrice: 129.99, category: "Electronics", stock: 45, tags: ["audio", "wireless", "tech"] },
  { name: "Organic Matcha Powder", description: "Ceremonial grade matcha sourced from Uji, Japan. 100g tin.", price: 34.99, comparePrice: 0, category: "Food & Drink", stock: 88, tags: ["organic", "tea", "japanese"] },
  { name: "Minimalist Desk Lamp", description: "Sleek LED desk lamp with touch dimmer and USB charging port.", price: 49.99, comparePrice: 69.99, category: "Home", stock: 33, tags: ["lamp", "desk", "minimal"] },
  { name: "Running Sneakers Pro", description: "Ultra-lightweight running shoes with responsive cushioning.", price: 119.99, comparePrice: 159.99, category: "Clothing", stock: 27, tags: ["shoes", "running", "sport"] },
  { name: "Artisan Coffee Beans", description: "Single-origin Ethiopian Yirgacheffe. Medium roast, 500g bag.", price: 22.99, comparePrice: 0, category: "Food & Drink", stock: 150, tags: ["coffee", "artisan", "beans"] },
  { name: "Smart Fitness Watch", description: "Track heart rate, steps, sleep, and more with a vibrant AMOLED display.", price: 149.99, comparePrice: 199.99, category: "Electronics", stock: 4, tags: ["fitness", "smartwatch", "health"] },
  { name: "Ceramic Plant Pot Set", description: "Set of 3 handmade ceramic pots in earthy tones. Drainage holes included.", price: 39.99, comparePrice: 54.99, category: "Home", stock: 60, tags: ["plants", "ceramic", "decor"] },
  { name: "Bluetooth Portable Speaker", description: "Waterproof speaker with 360° sound and 12-hour battery life.", price: 59.99, comparePrice: 0, category: "Electronics", stock: 0, tags: ["speaker", "bluetooth", "portable"] },
  { name: "Handmade Soy Candle", description: "Lavender & vanilla scented soy candle. Burns for 50+ hours.", price: 18.99, comparePrice: 24.99, category: "Home", stock: 72, tags: ["candle", "soy", "aromatherapy"] },
];

const DEMO_CARRIERS = [
  { id: "car_uber", name: "Uber", type: "courier", active: 1, serviceArea: "Downtown", etaMinutes: 22, fee: 7.5, description: "Fast city courier" },
  { id: "car_bolt", name: "Bolt", type: "courier", active: 1, serviceArea: "West End", etaMinutes: 28, fee: 6.5, description: "Quick neighborhood delivery" },
  { id: "car_littlecab", name: "Little Cab", type: "taxi", active: 1, serviceArea: "Metro", etaMinutes: 35, fee: 8.2, description: "Reliable local taxi delivery" },
  { id: "car_localexpress", name: "Local Express", type: "van", active: 0, serviceArea: "Citywide", etaMinutes: 50, fee: 12, description: "Bulk or larger orders" },
];

const DEMO_CUSTOMERS = [
  { name: "Jane Doe", email: "jane@example.com", address: "123 Market St" },
  { name: "John Smith", email: "john@example.com", address: "456 Oak Ave" },
  { name: "Aisha Khan", email: "aisha@example.com", address: "789 Pine Rd" },
];

function productImage(name: string): string {
  return `/api/nanobanana/image/512/512?prompt=${encodeURIComponent(name + " product photo on white background studio lighting professional ecommerce")}`;
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString();
}

function minutesAgo(min: number): string {
  return new Date(Date.now() - min * 60000).toISOString();
}

export async function seedIfEmpty(db: SQL): Promise<boolean> {
  const rows = await db`SELECT COUNT(*) AS count FROM merchants`;
  if (Number(rows[0]?.count ?? 0) > 0) return false;
  await seed(db);
  return true;
}

export async function seed(db: SQL): Promise<void> {
  const t0 = now();

  const merchantId = uid("mer");
  const storeId = uid("st");
  const storeSlug = defaultConfig.storeSlug;

  const passwordHash = await Bun.password.hash(config.demo.merchantPassword, { algorithm: "bcrypt" });

  const orderTemplates = [
    { id: orderNumber(), customerEmail: "jane@example.com", status: "processing", carrier: "Uber", ageMin: 3, items: [{ name: "Wireless Noise-Cancelling Headphones", qty: 1 }] },
    { id: orderNumber(), customerEmail: "john@example.com", status: "packed", carrier: "Bolt", ageMin: 12, items: [{ name: "Organic Matcha Powder", qty: 2 }, { name: "Artisan Coffee Beans", qty: 1 }] },
    { id: orderNumber(), customerEmail: "aisha@example.com", status: "dispatched", carrier: "Little Cab", ageMin: 25, items: [{ name: "Running Sneakers Pro", qty: 1 }] },
    { id: orderNumber(), customerEmail: "jane@example.com", status: "in_transit", carrier: "Uber", ageMin: 15, items: [{ name: "Smart Fitness Watch", qty: 1 }, { name: "Bluetooth Portable Speaker", qty: 1 }] },
    { id: orderNumber(), customerEmail: "john@example.com", status: "out_for_delivery", carrier: "Bolt", ageMin: 10, items: [{ name: "Vintage Leather Jacket", qty: 1 }, { name: "Handmade Soy Candle", qty: 2 }] },
    { id: orderNumber(), customerEmail: "aisha@example.com", status: "delivered", carrier: "Little Cab", ageMin: 7200, items: [{ name: "Minimalist Desk Lamp", qty: 1 }, { name: "Ceramic Plant Pot Set", qty: 1 }] },
  ];

  await db.begin(async tx => {
    await tx`
      INSERT INTO merchants (id, name, email, password_hash, role, created_at, last_login_at)
      VALUES (${merchantId}, ${"Demo Merchant"}, ${config.demo.merchantEmail}, ${passwordHash}, ${"merchant"}, ${t0}, ${t0})
    `;

    await tx`
      INSERT INTO stores (id, merchant_id, name, slug, description, currency, contact_email, logo_url, announcement_bar, theme, status, default_payment_gateway, created_at, updated_at)
      VALUES (
        ${storeId}, ${merchantId}, ${"StoreForge Demo"}, ${storeSlug},
        ${defaultConfig.storeDescription}, ${defaultConfig.currency},
        ${config.demo.merchantEmail}, ${""}, ${"🎉 Free delivery on all demo orders!"},
        ${JSON.stringify(defaultTheme)}, ${"live"}, ${"mock"}, ${t0}, ${t0}
      )
    `;

    await tx`
      INSERT INTO payment_settings (store_id, gateway, enabled, config, updated_at)
      VALUES (${storeId}, ${"mock"}, ${1}, ${"{}"}, ${t0})
    `;
    await tx`
      INSERT INTO payment_settings (store_id, gateway, enabled, config, updated_at)
      VALUES (${storeId}, ${"daraja"}, ${1}, ${"{}"}, ${t0})
    `;

    const productRows = DEMO_PRODUCTS.map((p, i) => ({
      id: uid("prod"),
      name: p.name,
      slug: `${storeSlug}-${i + 1}`,
      description: p.description,
      price: p.price,
      compareAtPrice: p.comparePrice,
      category: p.category,
      images: JSON.stringify([productImage(p.name)]),
      tags: JSON.stringify(p.tags),
      stock: p.stock,
      status: "active",
      featured: i < 4 ? 1 : 0,
      createdAt: daysAgo(10 - i),
      updatedAt: daysAgo(10 - i),
    }));
    for (const p of productRows) {
      await tx`
        INSERT INTO products (id, store_id, name, slug, description, price, compare_at_price, category, images, tags, stock, status, featured, created_at, updated_at)
        VALUES (
          ${p.id}, ${storeId}, ${p.name}, ${p.slug}, ${p.description}, ${p.price}, ${p.compareAtPrice},
          ${p.category}, ${p.images}, ${p.tags}, ${p.stock}, ${p.status}, ${p.featured}, ${p.createdAt}, ${p.updatedAt}
        )
      `;
    }

    for (const c of DEMO_CARRIERS) {
      await tx`
        INSERT INTO carriers (id, store_id, name, type, active, service_area, eta_minutes, fee, description, created_at, updated_at)
        VALUES (${c.id}, ${storeId}, ${c.name}, ${c.type}, ${c.active}, ${c.serviceArea}, ${c.etaMinutes}, ${c.fee}, ${c.description}, ${t0}, ${t0})
      `;
    }

    const customers: { id: string; email: string }[] = [];
    for (const c of DEMO_CUSTOMERS) {
      const id = uid("cust");
      customers.push({ id, email: c.email });
      await tx`
        INSERT INTO customers (id, store_id, name, email, phone, address, created_at)
        VALUES (${id}, ${storeId}, ${c.name}, ${c.email}, ${""}, ${c.address}, ${daysAgo(6)})
      `;
    }

    const carrierByName = (name: string) => DEMO_CARRIERS.find(c => c.name === name)!;
    const productByName = (name: string) => productRows.find(p => p.name === name)!;

    for (const tpl of orderTemplates) {
      const carrier = carrierByName(tpl.carrier);
      const customer = customers.find(c => c.email === tpl.customerEmail)!;
      const createdAt = minutesAgo(tpl.ageMin);
      const items = tpl.items.map(it => {
        const prod = productByName(it.name);
        return { productId: prod.id, name: it.name, price: prod.price, quantity: it.qty, image: productImage(it.name), lineTotal: prod.price * it.qty };
      });
      const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
      const total = subtotal + carrier.fee;
      const status = tpl.status;
      const progress = STATUS_PROGRESS[status] ?? 0;

      const orderId = tpl.id;
      await tx`
        INSERT INTO orders (id, store_id, customer_id, status, subtotal, delivery_fee, total, delivery_type, carrier_id, courier_name, tracking_code, eta_minutes, progress_percent, pickup_location, destination, created_at, updated_at)
        VALUES (
          ${orderId}, ${storeId}, ${customer.id}, ${status}, ${subtotal}, ${carrier.fee}, ${total},
          ${"standard"}, ${carrier.id}, ${carrier.name}, ${trackingCode()}, ${carrier.etaMinutes}, ${progress},
          ${"Warehouse Hub"}, ${"123 Demo Street"}, ${createdAt}, ${createdAt}
        )
      `;

      for (const item of items) {
        await tx`
          INSERT INTO order_items (id, order_id, product_id, name, price, quantity, image, line_total)
          VALUES (${uid("oitem")}, ${orderId}, ${item.productId}, ${item.name}, ${item.price}, ${item.quantity}, ${item.image}, ${item.lineTotal})
        `;
      }

      const statusIdx = ORDER_STATUSES.indexOf(status as (typeof ORDER_STATUSES)[number]);
      for (let i = 0; i <= statusIdx; i++) {
        const s = ORDER_STATUSES[i]!;
        const elapsed = tpl.ageMin + i * 10;
        await tx`
          INSERT INTO tracking_events (id, order_id, status, message, timestamp, location)
          VALUES (${uid("te")}, ${orderId}, ${s}, ${STATUS_EVENT_MESSAGES[s]}, ${minutesAgo(Math.max(5, elapsed))}, ${"Warehouse Hub"})
        `;
      }
    }
  });

  console.log(`[seed] seeded demo merchant, store, ${DEMO_PRODUCTS.length} products, ${DEMO_CARRIERS.length} carriers, ${orderTemplates.length} orders`);
}

if (import.meta.main) {
  const { getDb } = await import("./index.ts");
  const db = await getDb();
  const seeded = await seedIfEmpty(db);
  console.log(seeded ? "[seed] demo data ready" : "[seed] merchants already exist, skipping");
  await db.close();
}
