const { createElement: h } = React;

import { money, genProductImage } from '../../store-data.js';

export function ProductCard({ product, theme, onClick, addToCart }) {
  const img = product.images && product.images[0] ? product.images[0] : genProductImage(product.name);
  const hasDiscount = product.comparePrice && product.comparePrice > product.price;

  return h(
    'div',
    {
      className: 'sf-product-card-store rounded-xl overflow-hidden cursor-pointer',
      style: { background: theme.bgColor, border: '1px solid ' + theme.textColor + '10' },
      onClick
    },
    h('div', { className: 'aspect-square bg-gray-100 overflow-hidden relative' },
      h('img', { src: img, className: 'w-full h-full object-cover', loading: 'lazy', onError: e => { e.target.style.display = 'none'; } }),
      hasDiscount && h('div', { className: 'absolute top-2 left-2 px-2 py-0.5 rounded-full text-xs font-bold text-white', style: { background: theme.secondaryColor } }, '-' + Math.round((1 - product.price / product.comparePrice) * 100) + '%'),
      product.stock === 0 && h('div', { className: 'absolute inset-0 bg-black bg-opacity-40 flex items-center justify-center' },
        h('span', { className: 'bg-white text-black px-3 py-1 rounded-full text-sm font-bold' }, 'Sold Out')
      )
    ),
    h('div', { className: 'p-4' },
      h('h3', { className: 'font-semibold text-sm mb-2 line-clamp-1' }, product.name),
      h('div', { className: 'flex items-center justify-between' },
        h('div', { className: 'flex items-center gap-2' },
          h('span', { className: 'font-bold', style: { color: theme.primaryColor } }, money(product.price, 'USD')),
          hasDiscount && h('span', { className: 'text-sm line-through opacity-40' }, money(product.comparePrice, 'USD'))
        ),
        product.stock > 0 && h('button', {
          className: 'sf-btn px-3 py-1.5 text-xs font-bold rounded-full text-white',
          style: { background: theme.primaryColor },
          onClick: e => { e.stopPropagation(); addToCart(product); }
        }, 'Add')
      )
    )
  );
}
