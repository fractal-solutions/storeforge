const { createElement: h, useState, useEffect, useRef } = React;

import { money, uid } from '../../store-data.js';
import { AdminDashboard } from './AdminDashboard.js';
import { AdminProducts } from './AdminProducts.js';
import { StatusBadge } from './StatusBadge.js';

export function AdminPanel({ adminPage, setAdminPage, config, setConfig, theme, setTheme, products, setProducts, orders, setOrders, customers, setCustomers, carriers, setCarriers, toast, syncToBackend, setMode, populateDemo, user, mobileMenuOpen, setMobileMenuOpen }) {
  const navItems = [
    { key: 'dashboard', icon: '📊', label: 'Dashboard' },
    { key: 'products', icon: '📦', label: 'Products' },
    { key: 'orders', icon: '🛒', label: 'Orders' },
    { key: 'customers', icon: '👥', label: 'Customers' },
    { key: 'carriers', icon: '🚚', label: 'Carriers' },
    { key: 'settings', icon: '⚙️', label: 'Settings' },
    { key: 'theme', icon: '🎨', label: 'Theme' },
  ];

  return h('div', { className: 'flex' },
    h('aside', { className: 'sf-sidebar w-56 flex-shrink-0 py-4 hidden md:block fixed left-0 top-[59px] bottom-0 overflow-y-auto' },
      navItems.map(item =>
        h('div', { key: item.key, className: 'sf-sidebar-item flex items-center gap-3 px-5 py-3 cursor-pointer ' + (adminPage === item.key ? 'active' : ''), onClick: () => setAdminPage(item.key) },
          h('span', { className: 'text-lg' }, item.icon),
          h('span', { className: 'text-sm font-medium ' + (adminPage === item.key ? 'text-indigo-300' : 'text-gray-400') }, item.label)
        )
      )
    ),
    h('div', { className: 'sf-mobile-nav fixed bottom-0 left-0 right-0 bg-[#13132b] border-t border-gray-800 z-50 justify-around py-1.5' },
      navItems.slice(0,5).map(item =>
        h('div', { key: item.key, className: 'flex flex-col items-center gap-0.5 px-2 py-1 cursor-pointer', onClick: () => setAdminPage(item.key) },
          h('span', { className: 'text-lg' }, item.icon),
          h('span', { className: 'text-[10px] ' + (adminPage === item.key ? 'text-indigo-400' : 'text-gray-500') }, item.label)
        )
      )
    ),
    h('main', { className: 'flex-1 md:ml-56 p-4 md:p-8 pb-20 md:pb-8 min-h-screen', style: { background: '#f0f1f5' } },
      adminPage === 'dashboard' && h(AdminDashboard, { products, orders, customers, config, setMode, populateDemo, setAdminPage, toast }),
      adminPage === 'products' && h(AdminProducts, { products, setProducts, toast, syncToBackend }),
      adminPage === 'orders' && h(AdminOrders, { orders, setOrders, toast, syncToBackend }),
      adminPage === 'customers' && h(AdminCustomers, { customers }),
      adminPage === 'carriers' && h(AdminCarriers, { carriers, setCarriers, toast, syncToBackend }),
      adminPage === 'settings' && h(AdminSettings, { config, setConfig, toast, syncToBackend }),
      adminPage === 'theme' && h(AdminTheme, { theme, setTheme, config, toast, syncToBackend })
    )
  );
}

function AdminOrders({ orders, setOrders, toast, syncToBackend }) {
  const [expanded, setExpanded] = useState(null);
  const statuses = ['pending', 'processing', 'packed', 'dispatched', 'in_transit', 'out_for_delivery', 'delivered', 'cancelled'];

  const updateStatus = (orderId, status) => {
    setOrders(os => os.map(o => o.id === orderId ? {
      ...o,
      status,
      progressPercent: status === 'pending' ? 15 : status === 'processing' ? 30 : status === 'packed' ? 45 : status === 'dispatched' ? 60 : status === 'in_transit' ? 75 : status === 'out_for_delivery' ? 90 : status === 'delivered' ? 100 : 0
    } : o));
    toast('Order status updated');
    syncToBackend();
  };

  const genDemoOrders = () => {
    const names = ['Alice Johnson', 'Bob Smith', 'Carol White', 'Dave Brown', 'Eva Green'];
    const newOrders = names.map((name, i) => {
      const status = ['processing', 'packed', 'dispatched', 'in_transit', 'out_for_delivery'][i % 5];
      const total = 29.99 + i * 10;
      return {
        id: 'ORD-' + (2000 + i),
        customer: { name, email: name.toLowerCase().replace(' ', '') + '@email.com', address: '123 Demo St' },
        items: [
          { productId: uid(), name: 'Demo Item', price: total, quantity: 1 + (i % 3), image: '' },
          { productId: uid(), name: 'Delivery Add-On', price: 9.99, quantity: 1, image: '' }
        ],
        total: total * (1 + (i % 3)) + 9.99,
        status,
        progressPercent: status === 'processing' ? 30 : status === 'packed' ? 45 : status === 'dispatched' ? 60 : status === 'in_transit' ? 75 : 90,
        deliveryType: 'standard',
        carrierName: ['Uber', 'Bolt', 'Little Cab', 'Local Express', 'Uber'][i],
        trackingCode: 'TRK-' + (1000 + i),
        etaMinutes: 18 + i * 6,
        pickupLocation: 'Warehouse Hub',
        destination: '456 Market Ave',
        createdAt: new Date(Date.now() - i * 86400000).toISOString()
      };
    });
    setOrders(o => [...newOrders, ...o]);
    toast('Demo orders generated!');
    syncToBackend();
  };

  return h('div', null,
    h('div', { className: 'flex items-center justify-between mb-6 flex-wrap gap-3' },
      h('h1', { className: 'text-2xl font-bold', style: { fontFamily: 'Bricolage Grotesque' } }, 'Orders'),
      h('button', { className: 'sf-btn px-4 py-2 text-sm border border-gray-200 hover:bg-gray-50', onClick: genDemoOrders }, '🎲 Generate Demo Orders')
    ),
    orders.length === 0
      ? h('div', { className: 'sf-card p-12 text-center' },
          h('div', { className: 'text-5xl mb-4' }, '🛒'),
          h('h3', { className: 'text-lg font-semibold mb-2' }, 'No orders yet'),
          h('p', { className: 'text-gray-500' }, 'Orders from your storefront will appear here.')
        )
      : h('div', { className: 'space-y-4' },
          h('div', { className: 'grid md:grid-cols-3 gap-4' },
            h('div', { className: 'sf-card p-4' },
              h('div', { className: 'text-xs uppercase text-gray-500' }, 'Total orders'),
              h('div', { className: 'text-2xl font-bold mt-2' }, orders.length)
            ),
            h('div', { className: 'sf-card p-4' },
              h('div', { className: 'text-xs uppercase text-gray-500' }, 'In transit'),
              h('div', { className: 'text-2xl font-bold mt-2' }, orders.filter(o => ['dispatched', 'in_transit', 'out_for_delivery'].includes(o.status)).length)
            ),
            h('div', { className: 'sf-card p-4' },
              h('div', { className: 'text-xs uppercase text-gray-500' }, 'Avg order'),
              h('div', { className: 'text-2xl font-bold mt-2' }, money(orders.reduce((sum, o) => sum + Number(o.total || 0), 0) / Math.max(orders.length, 1)))
            )
          ),
          h('div', { className: 'sf-card overflow-hidden' },
            h('table', { className: 'w-full text-sm' },
              h('thead', null, h('tr', { className: 'border-b bg-gray-50' },
                h('th', { className: 'text-left p-3 font-semibold' }, 'Order'),
                h('th', { className: 'text-left p-3 font-semibold hidden sm:table-cell' }, 'Date'),
                h('th', { className: 'text-left p-3 font-semibold' }, 'Customer'),
                h('th', { className: 'text-left p-3 font-semibold' }, 'Courier'),
                h('th', { className: 'text-left p-3 font-semibold' }, 'Total'),
                h('th', { className: 'text-left p-3 font-semibold' }, 'Status')
              )),
              h('tbody', null, orders.map(o =>
                h(React.Fragment, { key: o.id },
                  h('tr', { className: 'border-b hover:bg-gray-50 cursor-pointer align-top', onClick: () => setExpanded(expanded === o.id ? null : o.id) },
                    h('td', { className: 'p-3 font-semibold' },
                      h('div', null, o.id),
                      h('div', { className: 'text-[11px] text-gray-400 mt-1' }, o.trackingCode || 'No tracking')
                    ),
                    h('td', { className: 'p-3 text-gray-500 hidden sm:table-cell' }, new Date(o.createdAt).toLocaleDateString()),
                    h('td', { className: 'p-3' },
                      h('div', { className: 'font-medium' }, o.customer.name),
                      h('div', { className: 'text-[11px] text-gray-500' }, o.customer.email)
                    ),
                    h('td', { className: 'p-3' }, o.carrierName || 'Local courier'),
                    h('td', { className: 'p-3 font-semibold' }, money(o.total)),
                    h('td', { className: 'p-3' },
                      h('select', { className: 'sf-badge cursor-pointer border-0 outline-none text-xs', value: o.status || 'pending', onClick: e => e.stopPropagation(), onChange: e => updateStatus(o.id, e.target.value) },
                        statuses.map(s => h('option', { key: s, value: s }, s))
                      )
                    )
                  ),
                  expanded === o.id && h('tr', null,
                    h('td', { colSpan: 6, className: 'p-0 bg-gray-50' },
                      h('div', { className: 'p-5 border-t border-gray-200' },
                        h('div', { className: 'grid xl:grid-cols-[1.2fr_0.8fr] gap-5' },
                          h('div', { className: 'space-y-4' },
                            h('div', { className: 'grid md:grid-cols-2 gap-4' },
                              h('div', { className: 'bg-white rounded-xl p-4 border' },
                                h('div', { className: 'text-xs uppercase tracking-wide text-gray-500 mb-3' }, 'Customer details'),
                                h('div', { className: 'space-y-2 text-sm' },
                                  h('div', null, h('strong', null, 'Name: '), o.customer.name),
                                  h('div', null, h('strong', null, 'Email: '), o.customer.email),
                                  h('div', null, h('strong', null, 'Address: '), o.customer.address || 'Not provided')
                                )
                              ),
                              h('div', { className: 'bg-white rounded-xl p-4 border' },
                                h('div', { className: 'text-xs uppercase tracking-wide text-gray-500 mb-3' }, 'Delivery info'),
                                h('div', { className: 'space-y-2 text-sm' },
                                  h('div', null, h('strong', null, 'Courier: '), o.carrierName || 'Local courier'),
                                  h('div', null, h('strong', null, 'Tracking: '), o.trackingCode || 'N/A'),
                                  h('div', null, h('strong', null, 'ETA: '), (o.etaMinutes || 30), ' min'),
                                  h('div', null, h('strong', null, 'Type: '), o.deliveryType || 'Standard'),
                                  h('div', null, h('strong', null, 'From: '), o.pickupLocation || 'Warehouse Hub')
                                )
                              )
                            ),
                            h('div', { className: 'bg-white rounded-xl p-4 border' },
                              h('div', { className: 'flex items-center justify-between mb-3' },
                                h('div', { className: 'text-xs uppercase tracking-wide text-gray-500' }, 'Order progress'),
                                h('span', { className: 'sf-badge bg-indigo-100 text-indigo-700' }, (o.progressPercent || 0) + '%')
                              ),
                              h('div', { className: 'h-2 rounded-full bg-gray-200 overflow-hidden' },
                                h('div', { className: 'h-full rounded-full bg-gradient-to-r from-indigo-500 to-pink-500', style: { width: (o.progressPercent || 0) + '%' } })
                              ),
                              h('div', { className: 'grid grid-cols-2 gap-3 mt-4 text-xs' },
                                ['pending','processing','packed','dispatched','in_transit','out_for_delivery','delivered'].map(step =>
                                  h('div', { key: step, className: 'flex items-center gap-2 p-2 rounded-lg ' + ((o.status === step || (step === 'delivered' && o.status === 'delivered')) ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600') },
                                    h('span', { className: 'w-2 h-2 rounded-full', style: { background: (o.status === step || (step === 'delivered' && o.status === 'delivered')) ? '#16a34a' : '#9ca3af' } }),
                                    step.replace('_', ' ')
                                  )
                                )
                              )
                            )
                          ),
                          h('div', { className: 'bg-white rounded-xl p-4 border' },
                            h('div', { className: 'text-xs uppercase tracking-wide text-gray-500 mb-3' }, 'Items'),
                            h('div', { className: 'space-y-3' },
                              o.items.map((item, i) =>
                                h('div', { key: i, className: 'flex items-center justify-between gap-3 border-b pb-2 last:border-b-0 last:pb-0' },
                                  h('div', null,
                                    h('div', { className: 'font-medium' }, item.name),
                                    h('div', { className: 'text-xs text-gray-500' }, 'Qty: ', item.quantity)
                                  ),
                                  h('div', { className: 'font-semibold' }, money((Number(item.price || 0) * Number(item.quantity || 1))))
                                )
                              )
                            ),
                            h('div', { className: 'mt-4 pt-3 border-t space-y-2 text-sm' },
                              h('div', { className: 'flex justify-between' }, h('span', { className: 'text-gray-500' }, 'Subtotal'), h('span', null, money(o.total || 0))),
                              h('div', { className: 'flex justify-between' }, h('span', { className: 'text-gray-500' }, 'Delivery'), h('span', null, money(o.deliveryFee || 0))),
                              h('div', { className: 'flex justify-between font-bold' }, h('span', null, 'Total'), h('span', null, money(o.total || 0)))
                            )
                          )
                        )
                      )
                    )
                  )
                )
              ))
            )
          )
        )
  );
}

function AdminCarriers({ carriers, setCarriers, toast, syncToBackend }) {
  const [form, setForm] = useState({
    id: '', name: '', type: 'courier', active: true, serviceArea: '', etaMinutes: 30, fee: 0, description: ''
  });

  const saveCarrier = () => {
    if (!form.name.trim()) return toast('Carrier name is required', 'error');
    const item = {
      id: form.id || uid(),
      name: form.name.trim(),
      type: form.type,
      active: form.active,
      serviceArea: form.serviceArea || 'Citywide',
      etaMinutes: Number(form.etaMinutes) || 30,
      fee: Number(form.fee) || 0,
      description: form.description || 'Delivery service'
    };

    setCarriers(cs => {
      const exists = cs.some(c => c.id === item.id);
      return exists ? cs.map(c => c.id === item.id ? item : c) : [item, ...cs];
    });
    setForm({ id: '', name: '', type: 'courier', active: true, serviceArea: '', etaMinutes: 30, fee: 0, description: '' });
    toast('Carrier saved');
    syncToBackend();
  };

  const toggleCarrier = (id) => {
    setCarriers(cs => cs.map(c => c.id === id ? { ...c, active: !c.active } : c));
    toast('Carrier updated');
    syncToBackend();
  };

  return h('div', { className: 'max-w-5xl' },
    h('div', { className: 'flex items-center justify-between mb-6 flex-wrap gap-3' },
      h('h1', { className: 'text-2xl font-bold', style: { fontFamily: 'Bricolage Grotesque' } }, 'Courier & Carrier Management'),
      h('button', { className: 'sf-btn sf-btn-primary px-4 py-2 text-sm', onClick: saveCarrier }, 'Save Carrier')
    ),
    h('div', { className: 'grid lg:grid-cols-[1.2fr_0.8fr] gap-6' },
      h('div', { className: 'sf-card p-5' },
        h('div', { className: 'space-y-4' },
          h('div', null,
            h('label', { className: 'block text-sm font-semibold mb-1' }, 'Carrier Name'),
            h('input', { className: 'sf-input', value: form.name, onChange: e => setForm(f => ({ ...f, name: e.target.value })) })
          ),
          h('div', { className: 'grid md:grid-cols-2 gap-4' },
            h('div', null,
              h('label', { className: 'block text-sm font-semibold mb-1' }, 'Type'),
              h('select', { className: 'sf-input', value: form.type, onChange: e => setForm(f => ({ ...f, type: e.target.value })) },
                ['courier', 'taxi', 'van', 'bike'].map(v => h('option', { key: v, value: v }, v))
              )
            ),
            h('div', null,
              h('label', { className: 'block text-sm font-semibold mb-1' }, 'Service Area'),
              h('input', { className: 'sf-input', value: form.serviceArea, onChange: e => setForm(f => ({ ...f, serviceArea: e.target.value })) })
            )
          ),
          h('div', { className: 'grid md:grid-cols-3 gap-4' },
            h('div', null,
              h('label', { className: 'block text-sm font-semibold mb-1' }, 'ETA (mins)'),
              h('input', { type: 'number', className: 'sf-input', value: form.etaMinutes, onChange: e => setForm(f => ({ ...f, etaMinutes: e.target.value })) })
            ),
            h('div', null,
              h('label', { className: 'block text-sm font-semibold mb-1' }, 'Fee'),
              h('input', { type: 'number', step: '0.01', className: 'sf-input', value: form.fee, onChange: e => setForm(f => ({ ...f, fee: e.target.value })) })
            ),
            h('div', null,
              h('label', { className: 'block text-sm font-semibold mb-1' }, 'Status'),
              h('button', { className: 'sf-btn w-full ' + (form.active ? 'sf-btn-primary' : 'border border-gray-200'), onClick: () => setForm(f => ({ ...f, active: !f.active })) }, form.active ? 'Active' : 'Inactive')
            )
          ),
          h('div', null,
            h('label', { className: 'block text-sm font-semibold mb-1' }, 'Description'),
            h('textarea', { className: 'sf-input min-h-[90px]', value: form.description, onChange: e => setForm(f => ({ ...f, description: e.target.value })) })
          )
        )
      ),
      h('div', { className: 'space-y-4' },
        carriers.length === 0
          ? h('div', { className: 'sf-card p-6 text-center' }, h('p', { className: 'text-gray-500' }, 'No carriers configured yet'))
          : carriers.map(carrier =>
              h('div', { key: carrier.id, className: 'sf-card p-4' },
                h('div', { className: 'flex items-start justify-between gap-3 mb-2' },
                  h('div', null,
                    h('h3', { className: 'font-bold' }, carrier.name),
                    h('p', { className: 'text-xs text-gray-500 uppercase' }, carrier.type)
                  ),
                  h('button', { className: 'sf-btn px-3 py-1 text-xs ' + (carrier.active ? 'sf-btn-primary' : 'border border-gray-200'), onClick: () => toggleCarrier(carrier.id) }, carrier.active ? 'Active' : 'Inactive')
                ),
                h('div', { className: 'text-sm text-gray-600 space-y-1' },
                  h('p', null, 'Service area: ', carrier.serviceArea),
                  h('p', null, 'ETA: ', carrier.etaMinutes, ' mins'),
                  h('p', null, 'Fee: ', money(carrier.fee, 'USD'))
                ),
                carrier.description && h('p', { className: 'text-xs text-gray-500 mt-2' }, carrier.description)
              )
            )
      )
    )
  );
}

function AdminCustomers({ customers }) {
  return h('div', null,
    h('h1', { className: 'text-2xl font-bold mb-6', style: { fontFamily: 'Bricolage Grotesque' } }, 'Customers'),
    customers.length === 0
      ? h('div', { className: 'sf-card p-12 text-center' },
          h('div', { className: 'text-5xl mb-4' }, '👥'),
          h('h3', { className: 'text-lg font-semibold mb-2' }, 'No customers yet'),
          h('p', { className: 'text-gray-500' }, 'Customer data will appear when orders are placed.')
        )
      : h('div', { className: 'sf-card overflow-hidden' },
          h('table', { className: 'w-full text-sm' },
            h('thead', null, h('tr', { className: 'border-b bg-gray-50' },
              h('th', { className: 'text-left p-3 font-semibold' }, 'Name'),
              h('th', { className: 'text-left p-3 font-semibold hidden sm:table-cell' }, 'Email'),
              h('th', { className: 'text-left p-3 font-semibold' }, 'Orders'),
              h('th', { className: 'text-left p-3 font-semibold' }, 'Spent'),
              h('th', { className: 'text-left p-3 font-semibold hidden sm:table-cell' }, 'Joined')
            )),
            h('tbody', null, customers.map(c =>
              h('tr', { key: c.id, className: 'border-b hover:bg-gray-50' },
                h('td', { className: 'p-3 font-medium' }, c.name),
                h('td', { className: 'p-3 text-gray-500 hidden sm:table-cell' }, c.email),
                h('td', { className: 'p-3' }, c.ordersCount),
                h('td', { className: 'p-3 font-semibold' }, money(c.totalSpent)),
                h('td', { className: 'p-3 text-gray-400 hidden sm:table-cell' }, new Date(c.joinedAt).toLocaleDateString())
              )
            ))
          )
        )
  );
}

function AdminSettings({ config, setConfig, toast, syncToBackend }) {
  const [local, setLocal] = useState({ ...config });

  const save = () => {
    setConfig(local);
    toast('Settings saved!');
    syncToBackend();
  };

  return h('div', { className: 'max-w-2xl' },
    h('h1', { className: 'text-2xl font-bold mb-6', style: { fontFamily: 'Bricolage Grotesque' } }, 'Store Settings'),
    h('div', { className: 'sf-card p-6 space-y-5' },
      h('div', null,
        h('label', { className: 'block text-sm font-semibold mb-1' }, 'Store Name'),
        h('input', { className: 'sf-input', value: local.storeName, onChange: e => setLocal(l => ({ ...l, storeName: e.target.value })) })
      ),
      h('div', null,
        h('label', { className: 'block text-sm font-semibold mb-1' }, 'Store Description'),
        h('textarea', { className: 'sf-input min-h-[80px]', value: local.storeDescription, onChange: e => setLocal(l => ({ ...l, storeDescription: e.target.value })) })
      ),
      h('div', { className: 'grid grid-cols-2 gap-4' },
        h('div', null,
          h('label', { className: 'block text-sm font-semibold mb-1' }, 'Currency'),
          h('select', { className: 'sf-input', value: local.currency, onChange: e => setLocal(l => ({ ...l, currency: e.target.value })) },
            ['USD','EUR','GBP','JPY','CAD','AUD','KES'].map(c => h('option', { key: c, value: c }, c))
          )
        ),
        h('div', null,
          h('label', { className: 'block text-sm font-semibold mb-1' }, 'Contact Email'),
          h('input', { className: 'sf-input', type: 'email', value: local.contactEmail, onChange: e => setLocal(l => ({ ...l, contactEmail: e.target.value })) })
        )
      ),
      h('div', null,
        h('label', { className: 'block text-sm font-semibold mb-1' }, 'Store URL Slug'),
        h('div', { className: 'flex items-center gap-0' },
          h('input', { className: 'sf-input rounded-r-none', value: local.storeSlug, onChange: e => setLocal(l => ({ ...l, storeSlug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })) }),
          h('span', { className: 'bg-gray-100 border border-l-0 border-gray-200 px-3 py-2.5 text-sm text-gray-500 rounded-r-lg whitespace-nowrap' }, '.berrry.app')
        )
      ),
      h('div', null,
        h('label', { className: 'block text-sm font-semibold mb-1' }, 'Announcement Bar'),
        h('input', { className: 'sf-input', value: local.announcementBar, onChange: e => setLocal(l => ({ ...l, announcementBar: e.target.value })), placeholder: '🎉 Free shipping on orders over $50!' })
      ),
      h('button', { className: 'sf-btn sf-btn-primary px-6 py-2.5', onClick: save }, 'Save Settings')
    )
  );
}

function AdminTheme({ theme, setTheme, config, toast, syncToBackend }) {
  const [local, setLocal] = useState({ ...theme });
  const fonts = ['IBM Plex Sans', 'Playfair Display', 'Space Grotesk', 'Lora', 'Poppins', 'Bricolage Grotesque'];
  const [aiHeroPrompt, setAiHeroPrompt] = useState('');

  const save = () => {
    setTheme(local);
    toast('Theme saved!');
    syncToBackend();
  };

  const genHero = () => {
    const prompt = aiHeroPrompt || config.storeName + ' online store hero banner modern ecommerce';
    const url = '/api/nanobanana/image/1024/512?prompt=' + encodeURIComponent(prompt);
    setLocal(l => ({ ...l, heroImage: url }));
    toast('Hero image generated!');
  };

  return h('div', { className: 'max-w-3xl' },
    h('h1', { className: 'text-2xl font-bold mb-6', style: { fontFamily: 'Bricolage Grotesque' } }, 'Theme & Appearance'),
    h('div', { className: 'grid lg:grid-cols-3 gap-6' },
      h('div', { className: 'lg:col-span-2 space-y-6' },
        h('div', { className: 'sf-card p-5' },
          h('h3', { className: 'font-bold mb-4' }, 'Colors'),
          h('div', { className: 'grid grid-cols-2 gap-4' },
            ['primaryColor', 'secondaryColor', 'bgColor', 'textColor'].map(key =>
              h('div', { key },
                h('label', { className: 'block text-xs font-semibold mb-1 capitalize' }, key.replace('Color', ' Color')),
                h('div', { className: 'flex items-center gap-2' },
                  h('input', { type: 'color', value: local[key], onChange: e => setLocal(l => ({ ...l, [key]: e.target.value })), className: 'w-10 h-10 rounded-lg border cursor-pointer' }),
                  h('input', { className: 'sf-input text-xs', value: local[key], onChange: e => setLocal(l => ({ ...l, [key]: e.target.value })) })
                )
              )
            )
          )
        ),
        h('div', { className: 'sf-card p-5' },
          h('h3', { className: 'font-bold mb-4' }, 'Typography & Layout'),
          h('div', { className: 'grid grid-cols-2 gap-4' },
            h('div', null,
              h('label', { className: 'block text-xs font-semibold mb-1' }, 'Font Family'),
              h('select', { className: 'sf-input', value: local.fontFamily, onChange: e => setLocal(l => ({ ...l, fontFamily: e.target.value })) },
                fonts.map(f => h('option', { key: f, value: f, style: { fontFamily: f } }, f))
              )
            ),
            h('div', null,
              h('label', { className: 'block text-xs font-semibold mb-1' }, 'Product Grid Columns'),
              h('div', { className: 'flex gap-2' },
                [2,3,4].map(n =>
                  h('button', { key: n, className: 'sf-btn px-4 py-2 text-sm ' + (local.gridColumns === n ? 'sf-btn-primary' : 'border border-gray-200'), onClick: () => setLocal(l => ({ ...l, gridColumns: n })) }, n)
                )
              )
            )
          )
        ),
        h('div', { className: 'sf-card p-5' },
          h('h3', { className: 'font-bold mb-4' }, 'Hero Banner'),
          local.heroImage && h('div', { className: 'mb-3 rounded-lg overflow-hidden h-32 bg-gray-100' },
            h('img', { src: local.heroImage, className: 'w-full h-full object-cover' })
          ),
          h('div', { className: 'space-y-3' },
            h('input', { className: 'sf-input', value: local.heroHeadline, onChange: e => setLocal(l => ({ ...l, heroHeadline: e.target.value })), placeholder: 'Hero headline...' }),
            h('input', { className: 'sf-input', value: local.heroCTA, onChange: e => setLocal(l => ({ ...l, heroCTA: e.target.value })), placeholder: 'CTA button text...' }),
            h('div', { className: 'flex gap-2' },
              h('input', { className: 'sf-input flex-1', value: aiHeroPrompt, onChange: e => setAiHeroPrompt(e.target.value), placeholder: 'Describe hero image for AI...' }),
              h('button', { className: 'sf-btn px-3 py-2 text-sm bg-gradient-to-r from-violet-500 to-pink-500 text-white whitespace-nowrap', onClick: genHero }, '✨ Generate')
            )
          )
        )
      ),
      h('div', { className: 'sf-card p-4 sticky top-20' },
        h('h3', { className: 'font-bold mb-3 text-sm' }, 'Live Preview'),
        h('div', { className: 'rounded-lg overflow-hidden border', style: { background: local.bgColor, fontFamily: local.fontFamily } },
          local.heroImage && h('div', { className: 'h-20 bg-gray-200', style: { backgroundImage: 'url(' + local.heroImage + ')', backgroundSize: 'cover', backgroundPosition: 'center' } }),
          h('div', { className: 'p-3' },
            h('h4', { className: 'font-bold text-sm mb-2', style: { color: local.textColor } }, local.heroHeadline),
            h('div', { className: 'grid gap-2', style: { gridTemplateColumns: 'repeat(' + Math.min(local.gridColumns, 2) + ', 1fr)' } },
              [1,2,3,4].map(i =>
                h('div', { key: i, className: 'rounded-lg border p-2' },
                  h('div', { className: 'h-8 rounded bg-gray-100 mb-1' }),
                  h('div', { className: 'h-2 rounded bg-gray-200 w-3/4 mb-1' }),
                  h('div', { className: 'h-4 rounded text-[8px] text-center text-white py-0.5', style: { background: local.primaryColor } }, local.heroCTA)
                )
              )
            )
          )
        )
      )
    ),
    h('div', { className: 'mt-6' },
      h('button', { className: 'sf-btn sf-btn-primary px-6 py-2.5', onClick: save }, 'Save Theme')
    )
  );
}
