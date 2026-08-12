const { createElement: h, useState, useEffect, useCallback, Fragment } = React;

import {
  uid,
  money,
  ls,
  lsSave,
  defaultConfig,
  defaultTheme,
  DEFAULT_CARRIERS,
  DEMO_PRODUCTS,
  genProductImage,
  apiGet,
  apiSave,
  getUser,
} from './store-data.js';
import { ToastContainer } from './components/ui/ToastContainer.js';
import { OnboardingWizard } from './components/OnboardingWizard.js';
import { AdminPanel } from './components/admin/AdminPanel.js';
import { Storefront } from './components/storefront/Storefront.js';

let toastId = 0;

export function App() {
  const [mode, setMode] = useState('admin');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [adminPage, setAdminPage] = useState('dashboard');
  const [config, setConfig] = useState(ls('sf-config', defaultConfig));
  const [theme, setTheme] = useState(ls('sf-theme', defaultTheme));
  const [products, setProducts] = useState(ls('sf-products', []));
  const [orders, setOrders] = useState(ls('sf-orders', []));
  const [customers, setCustomers] = useState(ls('sf-customers', []));
  const [carriers, setCarriers] = useState(ls('sf-carriers', DEFAULT_CARRIERS));
  const [cart, setCart] = useState(ls('sf-cart', []));
  const [toasts, setToasts] = useState([]);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [sfPage, setSfPage] = useState('home');
  const [sfSelectedProduct, setSfSelectedProduct] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderConfirmed, setOrderConfirmed] = useState(null);

  const toast = useCallback((msg, type = 'success') => {
    const id = ++toastId;
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3000);
  }, []);

  useEffect(() => { lsSave('sf-config', config); }, [config]);
  useEffect(() => { lsSave('sf-theme', theme); }, [theme]);
  useEffect(() => { lsSave('sf-products', products); }, [products]);
  useEffect(() => { lsSave('sf-orders', orders); }, [orders]);
  useEffect(() => { lsSave('sf-customers', customers); }, [customers]);
  useEffect(() => { lsSave('sf-carriers', carriers); }, [carriers]);
  useEffect(() => { lsSave('sf-cart', cart); }, [cart]);

  useEffect(() => {
    (async () => {
      const u = await getUser();
      setUser(u);
      if (u) {
        const [c, t, p, o, cu] = await Promise.all([
          apiGet('storeforge-config'),
          apiGet('storeforge-theme'),
          apiGet('storeforge-products'),
          apiGet('storeforge-orders'),
          apiGet('storeforge-customers')
        ]);
        if (c) setConfig(c);
        if (t) setTheme(t);
        if (p && p.products) setProducts(p.products);
        else if (!ls('sf-products', null)) setShowOnboarding(true);
        if (o && o.orders) setOrders(o.orders);
        if (cu && cu.customers) setCustomers(cu.customers);
        if (!c && !ls('sf-config', null)) setShowOnboarding(true);
      }
      if (!ls('sf-products', null) || (ls('sf-products', []).length === 0 && !user)) {
        setShowOnboarding(true);
      }
      setLoading(false);
    })();
  }, []);

  const syncToBackend = useCallback(async () => {
    if (!user) return;
    await Promise.all([
      apiSave('storeforge-config', config),
      apiSave('storeforge-theme', theme),
      apiSave('storeforge-products', { products }),
      apiSave('storeforge-orders', { orders }),
      apiSave('storeforge-customers', { customers })
    ]);
  }, [user, config, theme, products, orders, customers]);

  const addToCart = (product, qty = 1) => {
    setCart(c => {
      const existing = c.find(i => i.productId === product.id);
      if (existing) return c.map(i => i.productId === product.id ? { ...i, quantity: i.quantity + qty } : i);
      return [...c, { productId: product.id, name: product.name, price: product.price, image: product.images[0] || genProductImage(product.name), quantity: qty }];
    });
    toast(product.name + ' added to cart');
    setCartOpen(true);
  };

  const removeFromCart = productId => setCart(c => c.filter(i => i.productId !== productId));

  const updateCartQty = (productId, qty) => {
    if (qty <= 0) return removeFromCart(productId);
    setCart(c => c.map(i => i.productId === productId ? { ...i, quantity: qty } : i));
  };

  const cartTotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  const placeOrder = customerInfo => {
    const selectedCarrier = carriers.find(c => c.active) || DEFAULT_CARRIERS[0] || { name: 'Local Courier', etaMinutes: 30 };
    const orderId = 'ORD-' + (1000 + orders.length + 1);
    const trackingCode = 'TRK-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    const order = {
      id: orderId,
      customer: customerInfo,
      items: cart.map(i => ({ ...i })),
      total: cartTotal,
      status: 'processing',
      deliveryType: 'standard',
      carrierId: selectedCarrier.id,
      courierName: selectedCarrier.name,
      trackingCode,
      etaMinutes: selectedCarrier.etaMinutes || 30,
      progressPercent: 12,
      createdAt: new Date().toISOString(),
      pickupLocation: 'Warehouse Hub',
      destination: customerInfo.address || 'Customer address'
    };

    setOrders(o => [order, ...o]);

    const existingCust = customers.find(c => c.email === customerInfo.email);
    if (existingCust) {
      setCustomers(cs => cs.map(c => c.email === customerInfo.email ? { ...c, ordersCount: c.ordersCount + 1, totalSpent: c.totalSpent + cartTotal } : c));
    } else {
      setCustomers(cs => [...cs, { id: uid(), name: customerInfo.name, email: customerInfo.email, ordersCount: 1, totalSpent: cartTotal, joinedAt: new Date().toISOString() }]);
    }

    setCart([]);
    setOrderConfirmed(order);
    setCheckoutOpen(false);
    setCartOpen(false);
    toast('Order ' + orderId + ' placed!', 'success');
    syncToBackend();
  };

  const populateDemo = () => {
    const prods = DEMO_PRODUCTS.map(p => ({ ...p, id: uid(), images: [genProductImage(p.name)], createdAt: new Date().toISOString() }));
    setProducts(prods);
    toast('Demo store populated with ' + prods.length + ' products!');
    syncToBackend();
  };

  if (loading) {
    return h('div', { className: 'h-screen flex items-center justify-center bg-[#0f0f1a]' },
      h('div', { className: 'text-center' },
        h('div', { className: 'text-5xl mb-4 animate-bounce' }, '🏗️'),
        h('div', { className: 'text-white text-lg font-semibold tracking-wide' }, 'Loading StoreForge...')
      )
    );
  }

  return h(Fragment, null,
    h(ToastContainer, { toasts }),
    showOnboarding && h(OnboardingWizard, { config, setConfig, theme, setTheme, onComplete: () => { setShowOnboarding(false); populateDemo(); }, toast }),
    h('nav', { className: 'sf-nav fixed top-0 left-0 right-0 z-50' },
      h('div', { className: 'flex items-center justify-between px-4 h-14' },
        h('div', { className: 'flex items-center gap-2' },
          h('span', { className: 'text-2xl' }, '🏗️'),
          h('span', { className: 'text-white font-bold text-lg tracking-tight', style: { fontFamily: 'Bricolage Grotesque' } }, 'StoreForge')
        ),
        h('div', { className: 'sf-toggle-track flex items-center', onClick: () => { setMode(m => m === 'admin' ? 'storefront' : 'admin'); } },
          h('div', { className: 'sf-toggle-thumb', style: { left: mode === 'admin' ? 3 : 121 } }),
          h('span', { className: 'sf-toggle-label left-5', style: { color: mode === 'admin' ? '#fff' : '#888' } }, 'Admin'),
          h('span', { className: 'sf-toggle-label right-4', style: { color: mode === 'storefront' ? '#fff' : '#888' } }, 'Storefront')
        ),
        h('div', { className: 'flex items-center gap-3' },
          user
            ? h('div', { className: 'flex items-center gap-2' },
                h('div', { className: 'w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-pink-500 flex items-center justify-center text-white text-sm font-bold' }, (user.display_name || user.username || 'U')[0].toUpperCase()),
                h('span', { className: 'text-white text-sm hidden sm:block' }, user.display_name || user.username)
              )
            : h('a', { href: '/api/auth/login', className: 'text-indigo-300 text-sm hover:text-white transition' }, 'Sign in')
        )
      ),
      h('div', { className: 'sf-gradient-line' })
    ),
    h('div', { className: 'pt-[59px]', style: { minHeight: '100vh' } },
      mode === 'admin'
        ? h(AdminPanel, { adminPage, setAdminPage, config, setConfig, theme, setTheme, products, setProducts, orders, setOrders, customers, setCustomers, carriers, setCarriers, toast, syncToBackend, setMode, populateDemo, user, mobileMenuOpen, setMobileMenuOpen })
        : h(Storefront, { config, theme, products, cart, cartOpen, setCartOpen, cartCount, cartTotal, addToCart, removeFromCart, updateCartQty, sfPage, setSfPage, sfSelectedProduct, setSfSelectedProduct, checkoutOpen, setCheckoutOpen, placeOrder, orderConfirmed, setOrderConfirmed, orders })
    )
  );
}
