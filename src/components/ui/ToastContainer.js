const { createElement: h } = React;

export function ToastContainer({ toasts }) {
  return h(
    'div',
    { className: 'fixed top-16 right-4 z-[9999] flex flex-col gap-2', style: { maxWidth: 360 } },
    toasts.map(t =>
      h(
        'div',
        {
          key: t.id,
          className: 'sf-toast sf-card px-4 py-3 flex items-center gap-3 border-l-4',
          style: { borderColor: t.type === 'success' ? '#22c55e' : t.type === 'error' ? '#ef4444' : '#6366f1' }
        },
        h('span', null, t.type === 'success' ? '✓' : t.type === 'error' ? '✕' : 'ℹ'),
        h('span', { className: 'text-sm font-medium' }, t.msg)
      )
    )
  );
}
