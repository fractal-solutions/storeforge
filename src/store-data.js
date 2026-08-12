export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const money = (n, cur = 'USD') => {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }).format(n);
  } catch {
    return '$' + Number(n).toFixed(2);
  }
};

export function ls(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

export function lsSave(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

export const defaultConfig = {
  storeName: 'My Store',
  storeDescription: 'A beautiful online store built with StoreForge.',
  storeLogo: '',
  currency: 'USD',
  contactEmail: '',
  storeSlug: 'my-store',
  announcementBar: ''
};

export const defaultTheme = {
  primaryColor: '#6366f1',
  secondaryColor: '#ec4899',
  bgColor: '#ffffff',
  textColor: '#1a1a2e',
  fontFamily: 'IBM Plex Sans',
  gridColumns: 3,
  heroImage: '',
  heroHeadline: 'Discover Something Amazing',
  heroCTA: 'Shop Now'
};

export const DEFAULT_CARRIERS = [
  { id: 'uber', name: 'Uber', type: 'courier', active: true, serviceArea: 'Downtown', etaMinutes: 22, fee: 7.5, description: 'Fast city courier' },
  { id: 'bolt', name: 'Bolt', type: 'courier', active: true, serviceArea: 'West End', etaMinutes: 28, fee: 6.5, description: 'Quick neighborhood delivery' },
  { id: 'little-cab', name: 'Little Cab', type: 'taxi', active: true, serviceArea: 'Metro', etaMinutes: 35, fee: 8.2, description: 'Reliable local taxi delivery' },
  { id: 'local-express', name: 'Local Express', type: 'van', active: false, serviceArea: 'Citywide', etaMinutes: 50, fee: 12, description: 'Bulk or larger orders' }
];

export const DEMO_PRODUCTS = [
  { id: uid(), name: 'Vintage Leather Jacket', description: 'Premium hand-crafted leather jacket with a timeless design.', price: 189.99, comparePrice: 249.99, category: 'Clothing', stock: 12, images: [], tags: ['leather','vintage','fashion'], status: 'active', createdAt: new Date().toISOString() },
  { id: uid(), name: 'Wireless Noise-Cancelling Headphones', description: 'Immersive sound with active noise cancellation and 30-hour battery.', price: 79.99, comparePrice: 129.99, category: 'Electronics', stock: 45, images: [], tags: ['audio','wireless','tech'], status: 'active', createdAt: new Date().toISOString() },
  { id: uid(), name: 'Organic Matcha Powder', description: 'Ceremonial grade matcha sourced from Uji, Japan. 100g tin.', price: 34.99, comparePrice: 0, category: 'Food & Drink', stock: 88, images: [], tags: ['organic','tea','japanese'], status: 'active', createdAt: new Date().toISOString() },
  { id: uid(), name: 'Minimalist Desk Lamp', description: 'Sleek LED desk lamp with touch dimmer and USB charging port.', price: 49.99, comparePrice: 69.99, category: 'Home', stock: 33, images: [], tags: ['lamp','desk','minimal'], status: 'active', createdAt: new Date().toISOString() },
  { id: uid(), name: 'Running Sneakers Pro', description: 'Ultra-lightweight running shoes with responsive cushioning.', price: 119.99, comparePrice: 159.99, category: 'Clothing', stock: 27, images: [], tags: ['shoes','running','sport'], status: 'active', createdAt: new Date().toISOString() },
  { id: uid(), name: 'Artisan Coffee Beans', description: 'Single-origin Ethiopian Yirgacheffe. Medium roast, 500g bag.', price: 22.99, comparePrice: 0, category: 'Food & Drink', stock: 150, images: [], tags: ['coffee','artisan','beans'], status: 'active', createdAt: new Date().toISOString() },
  { id: uid(), name: 'Smart Fitness Watch', description: 'Track heart rate, steps, sleep, and more with a vibrant AMOLED display.', price: 149.99, comparePrice: 199.99, category: 'Electronics', stock: 4, images: [], tags: ['fitness','smartwatch','health'], status: 'active', createdAt: new Date().toISOString() },
  { id: uid(), name: 'Ceramic Plant Pot Set', description: 'Set of 3 handmade ceramic pots in earthy tones. Drainage holes included.', price: 39.99, comparePrice: 54.99, category: 'Home', stock: 60, images: [], tags: ['plants','ceramic','decor'], status: 'active', createdAt: new Date().toISOString() },
  { id: uid(), name: 'Bluetooth Portable Speaker', description: 'Waterproof speaker with 360° sound and 12-hour battery life.', price: 59.99, comparePrice: 0, category: 'Electronics', stock: 0, images: [], tags: ['speaker','bluetooth','portable'], status: 'active', createdAt: new Date().toISOString() },
  { id: uid(), name: 'Handmade Soy Candle', description: 'Lavender & vanilla scented soy candle. Burns for 50+ hours.', price: 18.99, comparePrice: 24.99, category: 'Home', stock: 72, images: [], tags: ['candle','soy','aromatherapy'], status: 'active', createdAt: new Date().toISOString() }
];

export function genProductImage(name) {
  const prompt = encodeURIComponent(name + ' product photo on white background studio lighting professional ecommerce');
  return '/api/nanobanana/image/512/512?prompt=' + prompt;
}

export async function apiGet(key) {
  try {
    const r = await fetch('/api/data/' + key);
    if (r.ok) return await r.json();
  } catch {}
  return null;
}

export async function apiSave(key, data) {
  try {
    await fetch('/api/data/' + key, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  } catch {}
}

export async function getUser() {
  try {
    const r = await fetch('/api/auth/user');
    if (r.ok) return await r.json();
  } catch {}
  return null;
}
