const { createElement: h } = React;

export function StatusBadge({ status }) {
  const key = String(status || 'pending').replace(/ /g, '_');
  const colors = {
    pending: 'bg-yellow-100 text-yellow-700',
    processing: 'bg-amber-100 text-amber-700',
    packed: 'bg-indigo-100 text-indigo-700',
    dispatched: 'bg-sky-100 text-sky-700',
    in_transit: 'bg-blue-100 text-blue-700',
    out_for_delivery: 'bg-violet-100 text-violet-700',
    delivered: 'bg-green-100 text-green-700',
    cancelled: 'bg-red-100 text-red-700',
    shipped: 'bg-blue-100 text-blue-700'
  };

  return h('span', { className: 'sf-badge ' + (colors[key] || 'bg-gray-100 text-gray-600') }, status || 'pending');
}
