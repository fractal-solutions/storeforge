const { createElement: h, useState } = React;

import { money, genProductImage } from '../../store-data.js';
import { ProductCard } from './ProductCard.js';

export function Storefront({ config, theme, products, cart, cartOpen, setCartOpen, cartCount, cartTotal, addToCart, removeFromCart, updateCartQty, sfPage, setSfPage, sfSelectedProduct, setSfSelectedProduct, checkoutOpen, setCheckoutOpen, placeOrder, orderConfirmed, setOrderConfirmed, orders }) {
  const activeProducts = products.filter(p => p.status === 'active');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [priceRange, setPriceRange] = useState([0, 1000]);
  const categories = [...new Set(activeProducts.map(p => p.category).filter(Boolean))];

  let filtered = activeProducts.filter(p => {
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (categoryFilter && p.category !== categoryFilter) return false;
    if (p.price < priceRange[0] || p.price > priceRange[1]) return false;
    return true;
  });

  if (sortBy === 'price-asc') filtered.sort((a, b) => a.price - b.price);
  if (sortBy === 'price-desc') filtered.sort((a, b) => b.price - a.price);
  if (sortBy === 'newest') filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const gridCols = {
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
  };

  return h('div', { style: { background: theme.bgColor, color: theme.textColor, fontFamily: theme.fontFamily, minHeight: '100vh' } },
    config.announcementBar && h('div', { className: 'text-center py-2 px-4 text-sm font-medium', style: { background: theme.primaryColor, color: '#fff' } }, config.announcementBar),
    h('div', { className: 'border-b', style: { borderColor: theme.textColor + '15' } },
      h('div', { className: 'max-w-6xl mx-auto px-4 py-4 flex items-center justify-between' },
        h('div', { className: 'flex items-center gap-3 cursor-pointer', onClick: () => { setSfPage('home'); setSfSelectedProduct(null); } },
          config.storeLogo ? h('img', { src: config.storeLogo, className: 'h-8' }) : h('span', { className: 'text-2xl' }, '🏗️'),
          h('span', { className: 'font-bold text-xl', style: { fontFamily: 'Bricolage Grotesque' } }, config.storeName)
        ),
        h('div', { className: 'flex items-center gap-6' },
          h('span', { className: 'text-sm font-medium cursor-pointer hover:opacity-70 transition hidden sm:block', onClick: () => { setSfPage('home'); setSfSelectedProduct(null); } }, 'Home'),
          h('span', { className: 'text-sm font-medium cursor-pointer hover:opacity-70 transition', onClick: () => { setSfPage('shop'); setSfSelectedProduct(null); } }, 'Shop'),
          h('button', { className: 'relative', onClick: () => setCartOpen(true) },
            h('span', { className: 'text-xl' }, '🛒'),
            cartCount > 0 && h('span', { className: 'absolute -top-2 -right-2 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white', style: { background: theme.primaryColor } }, cartCount)
          )
        )
      )
    ),
    orderConfirmed && h(OrderConfirmedScreen, { order: orderConfirmed, onClose: () => { setOrderConfirmed(null); setSfPage('home'); }, theme, orders }),
    cartOpen && h(CartPanel, { cart, cartTotal, setCartOpen, updateCartQty, removeFromCart, theme, onCheckout: () => { setCartOpen(false); setCheckoutOpen(true); } }),
    checkoutOpen && h(CheckoutModal, { cart, cartTotal, theme, config, onClose: () => setCheckoutOpen(false), onPlaceOrder: placeOrder }),
    !orderConfirmed && h('div', null,
      sfSelectedProduct
        ? h(ProductDetailView, { product: sfSelectedProduct, theme, addToCart, onBack: () => setSfSelectedProduct(null), activeProducts })
        : sfPage === 'home'
          ? h(StorefrontHome, { config, theme, activeProducts, setSfPage, setSfSelectedProduct, addToCart, gridCols })
          : h(StorefrontShop, { activeProducts: filtered, theme, search, setSearch, categoryFilter, setCategoryFilter, categories, sortBy, setSortBy, setSfSelectedProduct, addToCart, gridCols, priceRange, setPriceRange })
    ),
    h('footer', { className: 'border-t py-8 mt-12', style: { borderColor: theme.textColor + '15' } },
      h('div', { className: 'max-w-6xl mx-auto px-4 text-center text-sm opacity-60' },
        h('p', null, config.storeName),
        h('p', { className: 'mt-1' }, 'Powered by StoreForge 🏗️'),
        h('p', { className: 'mt-2' }, h('a', { href: '/remix', className: 'underline hover:opacity-80' }, 'Remix on Berrry'))
      )
    )
  );
}

function StorefrontHome({ config, theme, activeProducts, setSfPage, setSfSelectedProduct, addToCart, gridCols }) {
  const featured = activeProducts.slice(0, 4);

  return h('div', null,
    h('div', { className: 'sf-storefront-hero', style: { background: theme.heroImage ? 'url(' + theme.heroImage + ') center/cover' : 'linear-gradient(135deg, ' + theme.primaryColor + ', ' + theme.secondaryColor + ')' } },
      h('div', { className: 'relative z-10 text-center px-4' },
        h('h1', { className: 'text-4xl md:text-5xl font-extrabold text-white mb-4', style: { fontFamily: 'Bricolage Grotesque', textShadow: '0 2px 20px rgba(0,0,0,0.3)' } }, theme.heroHeadline),
        h('button', { className: 'sf-btn px-8 py-3 text-lg font-bold rounded-full text-white', style: { background: theme.primaryColor }, onClick: () => setSfPage('shop') }, theme.heroCTA)
      )
    ),
    h('div', { className: 'max-w-6xl mx-auto px-4 py-12' },
      h('h2', { className: 'text-2xl font-bold mb-6', style: { fontFamily: 'Bricolage Grotesque' } }, 'Featured Products'),
      featured.length > 0
        ? h('div', { className: 'grid gap-6 ' + (gridCols[Math.min(theme.gridColumns, 4)] || gridCols[3]) },
            featured.map(p => h(ProductCard, { key: p.id, product: p, theme, onClick: () => setSfSelectedProduct(p), addToCart }))
          )
        : h('div', { className: 'text-center py-12 opacity-50' },
            h('span', { className: 'text-4xl block mb-2' }, '🏪'),
            h('p', null, 'Products coming soon!')
          ),
      config.storeDescription && h('div', { className: 'mt-16 text-center max-w-2xl mx-auto' },
        h('h2', { className: 'text-2xl font-bold mb-4', style: { fontFamily: 'Bricolage Grotesque' } }, 'About Us'),
        h('p', { className: 'opacity-70 leading-relaxed' }, config.storeDescription)
      )
    )
  );
}

function StorefrontShop({ activeProducts, theme, search, setSearch, categoryFilter, setCategoryFilter, categories, sortBy, setSortBy, setSfSelectedProduct, addToCart, gridCols, priceRange, setPriceRange }) {
  return h('div', { className: 'max-w-6xl mx-auto px-4 py-8' },
    h('h1', { className: 'text-3xl font-bold mb-6', style: { fontFamily: 'Bricolage Grotesque' } }, 'Shop'),
    h('div', { className: 'flex flex-wrap gap-3 mb-6' },
      h('input', { className: 'sf-input max-w-xs', value: search, onChange: e => setSearch(e.target.value), placeholder: '🔍 Search products...', style: { borderColor: theme.textColor + '20' } }),
      h('select', { className: 'sf-input max-w-[160px]', value: categoryFilter, onChange: e => setCategoryFilter(e.target.value), style: { borderColor: theme.textColor + '20' } },
        h('option', { value: '' }, 'All Categories'),
        categories.map(c => h('option', { key: c, value: c }, c))
      ),
      h('select', { className: 'sf-input max-w-[160px]', value: sortBy, onChange: e => setSortBy(e.target.value), style: { borderColor: theme.textColor + '20' } },
        h('option', { value: '' }, 'Sort by'),
        h('option', { value: 'price-asc' }, 'Price: Low → High'),
        h('option', { value: 'price-desc' }, 'Price: High → Low'),
        h('option', { value: 'newest' }, 'Newest')
      )
    ),
    activeProducts.length > 0
      ? h('div', { className: 'grid gap-6 ' + (gridCols[Math.min(theme.gridColumns, 4)] || gridCols[3]) },
          activeProducts.map(p => h(ProductCard, { key: p.id, product: p, theme, onClick: () => setSfSelectedProduct(p), addToCart }))
        )
      : h('div', { className: 'text-center py-16 opacity-50' },
          h('span', { className: 'text-5xl block mb-3' }, '🔍'),
          h('p', { className: 'text-lg' }, 'No products match your search.')
        )
  );
}

function ProductDetailView({ product, theme, addToCart, onBack, activeProducts }) {
  const [qty, setQty] = useState(1);
  const [currentImg, setCurrentImg] = useState(0);
  const images = product.images && product.images.length > 0 ? product.images : [genProductImage(product.name)];
  const hasDiscount = product.comparePrice && product.comparePrice > product.price;
  const related = activeProducts.filter(p => p.id !== product.id && p.category === product.category).slice(0, 4);

  return h('div', { className: 'max-w-6xl mx-auto px-4 py-8' },
    h('button', { className: 'text-sm mb-6 opacity-60 hover:opacity-100 cursor-pointer', onClick: onBack }, '← Back to shop'),
    h('div', { className: 'grid md:grid-cols-2 gap-8' },
      h('div', null,
        h('div', { className: 'aspect-square rounded-xl overflow-hidden bg-gray-100 mb-3' },
          h('img', { src: images[currentImg], className: 'w-full h-full object-cover' })
        ),
        images.length > 1 && h('div', { className: 'flex gap-2' },
          images.map((img, i) =>
            h('div', { key: i, className: 'w-16 h-16 rounded-lg overflow-hidden cursor-pointer border-2', style: { borderColor: i === currentImg ? theme.primaryColor : 'transparent' }, onClick: () => setCurrentImg(i) },
              h('img', { src: img, className: 'w-full h-full object-cover' })
            )
          )
        )
      ),
      h('div', null,
        h('h1', { className: 'text-3xl font-bold mb-4', style: { fontFamily: 'Bricolage Grotesque' } }, product.name),
        h('div', { className: 'flex items-center gap-3 mb-4' },
          h('span', { className: 'text-3xl font-extrabold', style: { color: theme.primaryColor } }, money(product.price, 'USD')),
          hasDiscount && h('span', { className: 'text-xl line-through opacity-40' }, money(product.comparePrice, 'USD'))
        ),
        product.category && h('span', { className: 'sf-badge mb-4', style: { background: theme.primaryColor + '15', color: theme.primaryColor } }, product.category),
        h('p', { className: 'opacity-70 leading-relaxed mb-6' }, product.description),
        product.stock > 0 ? h('div', null,
          h('div', { className: 'flex items-center gap-3 mb-4' },
            h('span', { className: 'text-sm font-semibold' }, 'Quantity:'),
            h('div', { className: 'flex items-center border rounded-lg overflow-hidden', style: { borderColor: theme.textColor + '20' } },
              h('button', { className: 'px-3 py-2 hover:bg-gray-100', onClick: () => setQty(q => Math.max(1, q - 1)) }, '−'),
              h('span', { className: 'px-4 py-2 font-semibold min-w-[40px] text-center' }, qty),
              h('button', { className: 'px-3 py-2 hover:bg-gray-100', onClick: () => setQty(q => Math.min(product.stock, q + 1)) }, '+')
            ),
            h('span', { className: 'text-xs opacity-50' }, product.stock + ' in stock')
          ),
          h('button', { className: 'sf-btn w-full py-3 text-lg font-bold rounded-xl text-white', style: { background: theme.primaryColor }, onClick: () => addToCart(product, qty) }, 'Add to Cart')
        ) : h('div', { className: 'sf-btn w-full py-3 text-lg font-bold rounded-xl text-center bg-gray-200 text-gray-500' }, 'Out of Stock'),
        product.tags && product.tags.length > 0 && h('div', { className: 'flex gap-1 flex-wrap mt-4' },
          product.tags.map(t => h('span', { key: t, className: 'text-xs px-2 py-1 rounded-full opacity-50', style: { background: theme.textColor + '10' } }, t))
        )
      )
    ),
    related.length > 0 && h('div', { className: 'mt-12' },
      h('h2', { className: 'text-xl font-bold mb-4', style: { fontFamily: 'Bricolage Grotesque' } }, 'You might also like'),
      h('div', { className: 'grid grid-cols-2 md:grid-cols-4 gap-4' },
        related.map(p => h(ProductCard, { key: p.id, product: p, theme, onClick: () => { setSfSelectedProduct && setSfSelectedProduct(p); window.scrollTo(0, 0); }, addToCart }))
      )
    )
  );
}

function CartPanel({ cart, cartTotal, setCartOpen, updateCartQty, removeFromCart, theme, onCheckout }) {
  return h('div', { className: 'fixed inset-0 z-50 flex justify-end' },
    h('div', { className: 'absolute inset-0 bg-black bg-opacity-40', onClick: () => setCartOpen(false) }),
    h('div', { className: 'sf-slide-panel relative w-full max-w-md h-full flex flex-col', style: { background: theme.bgColor } },
      h('div', { className: 'flex items-center justify-between p-5 border-b', style: { borderColor: theme.textColor + '15' } },
        h('h2', { className: 'text-lg font-bold', style: { fontFamily: 'Bricolage Grotesque' } }, 'Your Cart'),
        h('button', { className: 'text-xl opacity-50 hover:opacity-100', onClick: () => setCartOpen(false) }, '✕')
      ),
      cart.length === 0
        ? h('div', { className: 'flex-1 flex flex-col items-center justify-center p-8' },
            h('span', { className: 'text-5xl mb-4' }, '🛒'),
            h('p', { className: 'font-semibold mb-1' }, 'Your cart is empty'),
            h('button', { className: 'text-sm mt-2', style: { color: theme.primaryColor }, onClick: () => setCartOpen(false) }, 'Start Shopping →')
          )
        : h(React.Fragment, null,
            h('div', { className: 'flex-1 overflow-y-auto p-5 space-y-4' },
              cart.map(item =>
                h('div', { key: item.productId, className: 'flex gap-3' },
                  h('div', { className: 'w-16 h-16 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0' },
                    item.image && h('img', { src: item.image, className: 'w-full h-full object-cover' })
                  ),
                  h('div', { className: 'flex-1 min-w-0' },
                    h('h4', { className: 'font-semibold text-sm truncate' }, item.name),
                    h('p', { className: 'text-sm opacity-60' }, money(item.price, 'USD')),
                    h('div', { className: 'flex items-center gap-2 mt-1' },
                      h('button', { className: 'w-6 h-6 rounded border text-xs flex items-center justify-center', style: { borderColor: theme.textColor + '20' }, onClick: () => updateCartQty(item.productId, item.quantity - 1) }, '−'),
                      h('span', { className: 'text-sm font-semibold w-6 text-center' }, item.quantity),
                      h('button', { className: 'w-6 h-6 rounded border text-xs flex items-center justify-center', style: { borderColor: theme.textColor + '20' }, onClick: () => updateCartQty(item.productId, item.quantity + 1) }, '+'),
                      h('button', { className: 'text-xs ml-auto opacity-40 hover:opacity-100 hover:text-red-500', onClick: () => removeFromCart(item.productId) }, 'Remove')
                    )
                  ),
                  h('span', { className: 'font-bold text-sm' }, money(item.price * item.quantity, 'USD'))
                )
              )
            ),
            h('div', { className: 'p-5 border-t', style: { borderColor: theme.textColor + '15' } },
              h('div', { className: 'flex justify-between mb-4' },
                h('span', { className: 'font-semibold' }, 'Subtotal'),
                h('span', { className: 'text-xl font-extrabold', style: { fontFamily: 'Bricolage Grotesque' } }, money(cartTotal, 'USD'))
              ),
              h('button', { className: 'sf-btn w-full py-3 text-white font-bold rounded-xl', style: { background: theme.primaryColor }, onClick: onCheckout }, 'Checkout')
            )
          )
    )
  );
}

function CheckoutModal({ cart, cartTotal, theme, config, onClose, onPlaceOrder }) {
  const [form, setForm] = useState({ name: '', email: '', address: '' });

  return h('div', { className: 'sf-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4' },
    h('div', { className: 'sf-modal-content rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto', style: { background: theme.bgColor } },
      h('div', { className: 'flex items-center justify-between p-5 border-b', style: { borderColor: theme.textColor + '15' } },
        h('h2', { className: 'text-xl font-bold', style: { fontFamily: 'Bricolage Grotesque' } }, 'Checkout'),
        h('button', { className: 'text-xl opacity-50 hover:opacity-100', onClick: onClose }, '✕')
      ),
      h('div', { className: 'p-5 space-y-4' },
        h('div', null,
          h('label', { className: 'block text-sm font-semibold mb-1' }, 'Full Name'),
          h('input', { className: 'sf-input', value: form.name, onChange: e => setForm(f => ({ ...f, name: e.target.value })), placeholder: 'John Doe', style: { borderColor: theme.textColor + '20' } })
        ),
        h('div', null,
          h('label', { className: 'block text-sm font-semibold mb-1' }, 'Email'),
          h('input', { className: 'sf-input', type: 'email', value: form.email, onChange: e => setForm(f => ({ ...f, email: e.target.value })), placeholder: 'john@example.com', style: { borderColor: theme.textColor + '20' } })
        ),
        h('div', null,
          h('label', { className: 'block text-sm font-semibold mb-1' }, 'Shipping Address'),
          h('textarea', { className: 'sf-input min-h-[60px]', value: form.address, onChange: e => setForm(f => ({ ...f, address: e.target.value })), placeholder: '123 Main St, City, Country', style: { borderColor: theme.textColor + '20' } })
        ),
        h('div', { className: 'rounded-lg p-4', style: { background: theme.textColor + '05' } },
          h('h4', { className: 'font-semibold text-sm mb-3' }, 'Order Summary'),
          cart.map(item =>
            h('div', { key: item.productId, className: 'flex justify-between text-sm py-1' },
              h('span', { className: 'opacity-70' }, item.name, ' × ', item.quantity),
              h('span', { className: 'font-semibold' }, money(item.price * item.quantity, 'USD'))
            )
          ),
          h('div', { className: 'flex justify-between font-bold mt-3 pt-3 border-t', style: { borderColor: theme.textColor + '15' } },
            h('span', null, 'Total'),
            h('span', { className: 'text-lg', style: { color: theme.primaryColor } }, money(cartTotal, 'USD'))
          )
        ),
        h('button', {
          className: 'sf-btn w-full py-3 text-white font-bold rounded-xl text-lg',
          style: { background: theme.primaryColor, opacity: form.name && form.email ? 1 : 0.5 },
          disabled: !form.name || !form.email,
          onClick: () => onPlaceOrder(form)
        }, 'Place Order 🎉')
      )
    )
  );
}

function OrderConfirmedScreen({ order, onClose, theme, orders }) {
  const [confetti, setConfetti] = useState([]);
  const [liveMinute, setLiveMinute] = useState(order.etaMinutes || 30);
  const [statusIndex, setStatusIndex] = useState(1);

  React.useEffect(() => {
    const pieces = [];
    const colors = [theme.primaryColor, theme.secondaryColor, '#22c55e', '#f59e0b', '#ec4899', '#6366f1'];
    for (let i = 0; i < 60; i++) {
      pieces.push({
        id: i,
        left: Math.random() * 100 + '%',
        delay: Math.random() * 1 + 's',
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 6 + Math.random() * 8,
        shape: Math.random() > 0.5 ? 'circle' : 'rect'
      });
    }
    setConfetti(pieces);
  }, []);

  React.useEffect(() => {
    const timer = setInterval(() => {
      setLiveMinute(prev => Math.max(0, prev - 1));
      setStatusIndex(prev => (prev >= 4 ? 4 : prev + 1));
    }, 12000);
    return () => clearInterval(timer);
  }, []);

  const timeline = [
    { label: 'Processing', done: true },
    { label: 'Packed', done: true },
    { label: 'Dispatched', done: statusIndex >= 2 },
    { label: 'In Transit', done: statusIndex >= 3 },
    { label: 'Delivered', done: statusIndex >= 4 }
  ];

  return h('div', { className: 'fixed inset-0 z-50 overflow-y-auto', style: { background: theme.bgColor } },
    confetti.map(c =>
      h('div', { key: c.id, className: 'confetti-piece', style: { left: c.left, animationDelay: c.delay, width: c.size, height: c.size, background: c.color, borderRadius: c.shape === 'circle' ? '50%' : '2px' } })
    ),
    h('div', { className: 'max-w-6xl mx-auto px-4 py-10' },
      h('div', { className: 'grid lg:grid-cols-[1.1fr_0.9fr] gap-6' },
        h('div', { className: 'sf-card p-6' },
          h('div', { className: 'text-center mb-6' },
            h('div', { className: 'text-6xl mb-4' }, '🎉'),
            h('h1', { className: 'text-3xl font-extrabold', style: { fontFamily: 'Bricolage Grotesque' } }, 'Order Confirmed!'),
            h('p', { className: 'text-xl font-semibold mt-2', style: { color: theme.primaryColor } }, order.id)
          ),
          h('div', { className: 'flex items-center justify-between rounded-xl p-4 mb-4', style: { background: theme.primaryColor + '10' } },
            h('div', null,
              h('div', { className: 'text-xs uppercase tracking-wider opacity-60' }, 'Courier'),
              h('div', { className: 'font-bold' }, order.courierName || 'Local Courier')
            ),
            h('div', { className: 'text-right' },
              h('div', { className: 'text-xs uppercase tracking-wider opacity-60' }, 'ETA'),
              h('div', { className: 'font-bold text-lg', style: { color: theme.primaryColor } }, liveMinute, ' min')
            )
          ),
          h('div', { className: 'mb-5' },
            h('div', { className: 'flex justify-between text-sm mb-2' },
              h('span', { className: 'font-semibold' }, 'Tracking progress'),
              h('span', { className: 'opacity-70' }, (statusIndex / 4 * 100).toFixed(0) + '%')
            ),
            h('div', { className: 'h-2 rounded-full overflow-hidden', style: { background: '#e5e7eb' } },
              h('div', { className: 'h-full rounded-full', style: { width: (statusIndex / 4 * 100) + '%', background: theme.primaryColor } })
            )
          ),
          h('div', { className: 'grid grid-cols-5 gap-2' },
            timeline.map((step, i) =>
              h('div', { key: step.label, className: 'text-center' },
                h('div', { className: 'h-2 w-full rounded-full mb-2', style: { background: i <= statusIndex ? theme.primaryColor : '#e5e7eb' } }),
                h('div', { className: 'text-[10px] uppercase tracking-wide opacity-70' }, step.label)
              )
            )
          )
        ),
        h('div', { className: 'sf-card p-5' },
          h('div', { className: 'flex items-center justify-between mb-4' },
            h('h3', { className: 'text-lg font-bold' }, 'Live Map Tracking'),
            h('span', { className: 'sf-badge', style: { background: '#ecfeff', color: '#0f766e' } }, 'Live')
          ),
          h('div', { className: 'relative rounded-xl overflow-hidden border', style: { borderColor: theme.textColor + '20', height: 260, background: 'linear-gradient(135deg, #e0f2fe, #ecfeff)' } },
            h('div', { className: 'absolute inset-0 opacity-60', style: { backgroundImage: 'linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)', backgroundSize: '22px 22px' } }),
            h('div', { className: 'absolute left-[12%] top-[28%] w-3 h-3 rounded-full bg-slate-700' }),
            h('div', { className: 'absolute left-[58%] top-[52%] w-3 h-3 rounded-full bg-slate-700' }),
            h('div', { className: 'absolute left-[67%] top-[36%] w-5 h-5 rounded-full border-4 border-white shadow-lg', style: { background: theme.primaryColor } }),
            h('div', { className: 'absolute bottom-4 left-4 right-4 p-3 rounded-lg backdrop-blur-md text-sm', style: { background: 'rgba(15,23,42,0.72)', color: '#fff' } },
              h('div', { className: 'font-semibold' }, 'Warehouse → Customer route'),
              h('div', { className: 'opacity-80 mt-1' }, 'Current stop: ', order.destination || 'Customer address')
            )
          ),
          h('div', { className: 'mt-4 space-y-2 text-sm text-gray-600' },
            h('div', { className: 'flex justify-between' }, h('span', null, 'Tracking code'), h('strong', null, order.trackingCode || 'TRK-001')),
            h('div', { className: 'flex justify-between' }, h('span', null, 'Pickup'), h('strong', null, order.pickupLocation || 'Warehouse Hub')),
            h('div', { className: 'flex justify-between' }, h('span', null, 'Delivery type'), h('strong', null, order.deliveryType || 'Standard'))
          )
        )
      ),
      h('div', { className: 'text-center mt-8' },
        h('button', { className: 'sf-btn px-8 py-3 text-white font-bold rounded-full', style: { background: theme.primaryColor }, onClick: onClose }, 'Continue Shopping')
      )
    )
  );
}
