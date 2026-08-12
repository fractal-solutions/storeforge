const { createElement: h, useRef, useEffect } = React;

import { money } from '../../store-data.js';
import { StatusBadge } from './StatusBadge.js';

export function AdminDashboard({ products, orders, customers, config, setMode, populateDemo, setAdminPage, toast }) {
  const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
  const chartRef = useRef(null);
  const chartInstance = useRef(null);

  useEffect(() => {
    if (!chartRef.current || !orders.length) return;
    if (chartInstance.current) chartInstance.current.destroy();
    const last7 = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      const dayOrders = orders.filter(o => o.createdAt && o.createdAt.startsWith(key));
      last7.push({ label: d.toLocaleDateString('en', { weekday: 'short' }), value: dayOrders.reduce((s, o) => s + o.total, 0) });
    }
    chartInstance.current = new Chart(chartRef.current, {
      type: 'bar',
      data: { labels: last7.map(d => d.label), datasets: [{ label: 'Revenue', data: last7.map(d => d.value), backgroundColor: '#6366f1', borderRadius: 6, barThickness: 28 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: '#eee' } }, x: { grid: { display: false } } } }
    });
    return () => { if (chartInstance.current) chartInstance.current.destroy(); };
  }, [orders]);

  const stats = [
    { label: 'Products', value: products.length, icon: '📦', color: '#6366f1' },
    { label: 'Orders', value: orders.length, icon: '🛒', color: '#22c55e' },
    { label: 'Revenue', value: money(totalRevenue), icon: '💰', color: '#f59e0b' },
    { label: 'Customers', value: customers.length, icon: '👥', color: '#ec4899' },
  ];

  return h('div', null,
    h('div', { className: 'sf-card p-6 mb-6 flex items-center justify-between flex-wrap gap-4' },
      h('div', null,
        h('h1', { className: 'text-2xl font-bold', style: { fontFamily: 'Bricolage Grotesque' } }, 'Welcome back! ', h('span', { className: 'text-gray-400 font-normal text-lg' }, config.storeName)),
        h('p', { className: 'text-gray-500 text-sm mt-1' }, 'Your store is live 🟢')
      ),
      h('div', { className: 'flex gap-2 flex-wrap' },
        h('button', { className: 'sf-btn sf-btn-primary px-4 py-2 text-sm', onClick: () => setAdminPage('products') }, '+ Add Product'),
        h('button', { className: 'sf-btn px-4 py-2 text-sm border border-gray-200 hover:bg-gray-50', onClick: () => setMode('storefront') }, '👁 View Store'),
        h('button', { className: 'sf-btn px-4 py-2 text-sm border border-gray-200 hover:bg-gray-50', onClick: () => { navigator.clipboard.writeText(window.location.origin); toast('Store link copied!'); } }, '🔗 Share')
      )
    ),
    h('div', { className: 'grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6' },
      stats.map(s =>
        h('div', { key: s.label, className: 'sf-card sf-stat-card p-5', style: { borderTopColor: s.color } },
          h('div', { className: 'flex items-center justify-between mb-3' },
            h('span', { className: 'text-2xl' }, s.icon)
          ),
          h('div', { className: 'text-2xl font-extrabold', style: { fontFamily: 'Bricolage Grotesque' } }, s.value),
          h('div', { className: 'text-xs text-gray-500 mt-1 uppercase tracking-wider' }, s.label)
        )
      )
    ),
    h('div', { className: 'grid lg:grid-cols-2 gap-6' },
      h('div', { className: 'sf-card p-5' },
        h('h3', { className: 'font-bold mb-4' }, 'Revenue (Last 7 Days)'),
        orders.length > 0 ? h('div', { style: { height: 200 } }, h('canvas', { ref: chartRef })) : h('div', { className: 'h-48 flex items-center justify-center text-gray-400' }, 'No order data yet')
      ),
      h('div', { className: 'sf-card p-5' },
        h('div', { className: 'flex items-center justify-between mb-4' },
          h('h3', { className: 'font-bold' }, 'Recent Orders'),
          orders.length === 0 && h('button', { className: 'text-xs text-indigo-500 hover:underline', onClick: populateDemo }, 'Populate demo data')
        ),
        orders.length > 0
          ? h('div', { className: 'space-y-2 max-h-52 overflow-y-auto' },
              orders.slice(0, 5).map(o =>
                h('div', { key: o.id, className: 'flex items-center justify-between py-2 border-b border-gray-100 last:border-0' },
                  h('div', null,
                    h('span', { className: 'font-semibold text-sm' }, o.id),
                    h('span', { className: 'text-xs text-gray-400 ml-2' }, o.customer.name)
                  ),
                  h('div', { className: 'flex items-center gap-3' },
                    h('span', { className: 'text-sm font-semibold' }, money(o.total)),
                    h(StatusBadge, { status: o.status })
                  )
                )
              )
            )
          : h('div', { className: 'h-40 flex flex-col items-center justify-center text-gray-400' },
              h('span', { className: 'text-3xl mb-2' }, '📋'),
              h('span', { className: 'text-sm' }, 'No orders yet. Visit your storefront!')
            )
      )
    )
  );
}
