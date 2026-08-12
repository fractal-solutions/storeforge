const { createElement: h, useState } = React;

import { uid, money } from '../../store-data.js';
import { StatusBadge } from './StatusBadge.js';

export function AdminProducts({ products, setProducts, toast, syncToBackend }) {
  const [editingProduct, setEditingProduct] = useState(null);
  const [viewMode, setViewMode] = useState('grid');

  const saveProduct = product => {
    if (product._isNew) {
      const { _isNew, ...p } = product;
      setProducts(prods => [...prods, p]);
      toast('Product created!');
    } else {
      setProducts(prods => prods.map(p => p.id === product.id ? product : p));
      toast('Product updated!');
    }
    setEditingProduct(null);
    syncToBackend();
  };

  const deleteProduct = id => {
    setProducts(prods => prods.filter(p => p.id !== id));
    toast('Product deleted', 'error');
    syncToBackend();
  };

  const exportCSV = () => {
    const headers = ['Name','Price','Category','Stock','Status'];
    const rows = products.map(p => [p.name, p.price, p.category, p.stock, p.status]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'products.csv'; a.click();
    toast('CSV exported!');
  };

  return h('div', null,
    h('div', { className: 'flex items-center justify-between mb-6 flex-wrap gap-3' },
      h('h1', { className: 'text-2xl font-bold', style: { fontFamily: 'Bricolage Grotesque' } }, 'Products'),
      h('div', { className: 'flex items-center gap-2' },
        h('button', { className: 'sf-btn px-3 py-2 text-sm border border-gray-200 hover:bg-gray-50', onClick: exportCSV }, '📥 Export CSV'),
        h('button', { className: 'sf-btn px-3 py-2 text-sm border border-gray-200 hover:bg-gray-50', onClick: () => setViewMode(v => v === 'grid' ? 'list' : 'grid') }, viewMode === 'grid' ? '☰ List' : '⊞ Grid'),
        h('button', { className: 'sf-btn sf-btn-primary px-4 py-2 text-sm', onClick: () => setEditingProduct({ _isNew: true, id: uid(), name: '', description: '', price: 0, comparePrice: 0, category: '', stock: 0, images: [], tags: [], status: 'active', createdAt: new Date().toISOString() }) }, '+ Add Product')
      )
    ),
    products.length === 0
      ? h('div', { className: 'sf-card p-12 text-center' },
          h('div', { className: 'text-5xl mb-4' }, '📦'),
          h('h3', { className: 'text-lg font-semibold mb-2' }, 'No products yet'),
          h('p', { className: 'text-gray-500 mb-4' }, 'Add your first product or populate with demo data.'),
          h('button', { className: 'sf-btn sf-btn-primary px-6 py-2', onClick: () => setEditingProduct({ _isNew: true, id: uid(), name: '', description: '', price: 0, comparePrice: 0, category: '', stock: 0, images: [], tags: [], status: 'active', createdAt: new Date().toISOString() }) }, '+ Add Product')
        )
      : viewMode === 'grid'
        ? h('div', { className: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4' },
            products.map(p =>
              h('div', { key: p.id, className: 'sf-card overflow-hidden cursor-pointer', onClick: () => setEditingProduct({ ...p }) },
                h('div', { className: 'h-40 bg-gray-100 flex items-center justify-center overflow-hidden' },
                  p.images && p.images[0]
                    ? h('img', { src: p.images[0], className: 'w-full h-full object-cover', onError: e => { e.target.style.display = 'none'; } })
                    : h('span', { className: 'text-4xl' }, '📷')
                ),
                h('div', { className: 'p-4' },
                  h('div', { className: 'flex items-start justify-between gap-2' },
                    h('h3', { className: 'font-semibold text-sm line-clamp-1' }, p.name),
                    p.stock === 0 ? h('span', { className: 'sf-badge bg-red-100 text-red-600 text-[10px]' }, 'Out') : p.stock < 5 ? h('span', { className: 'sf-badge bg-yellow-100 text-yellow-600 text-[10px]' }, 'Low') : null
                  ),
                  h('div', { className: 'flex items-center justify-between mt-2' },
                    h('span', { className: 'font-bold text-indigo-600' }, money(p.price)),
                    h('span', { className: 'text-xs px-2 py-0.5 rounded-full ' + (p.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500') }, p.status)
                  ),
                  h('div', { className: 'text-xs text-gray-400 mt-1' }, 'Stock: ' + p.stock)
                )
              )
            )
          )
        : h('div', { className: 'sf-card overflow-hidden' },
            h('table', { className: 'w-full text-sm' },
              h('thead', null, h('tr', { className: 'border-b bg-gray-50' },
                h('th', { className: 'text-left p-3 font-semibold' }, 'Product'),
                h('th', { className: 'text-left p-3 font-semibold' }, 'Price'),
                h('th', { className: 'text-left p-3 font-semibold hidden sm:table-cell' }, 'Stock'),
                h('th', { className: 'text-left p-3 font-semibold' }, 'Status'),
                h('th', { className: 'text-right p-3 font-semibold' }, 'Actions')
              )),
              h('tbody', null, products.map(p =>
                h('tr', { key: p.id, className: 'border-b hover:bg-gray-50 cursor-pointer', onClick: () => setEditingProduct({ ...p }) },
                  h('td', { className: 'p-3 font-medium' }, p.name),
                  h('td', { className: 'p-3' }, money(p.price)),
                  h('td', { className: 'p-3 hidden sm:table-cell' },
                    h('span', { className: p.stock === 0 ? 'text-red-500 font-semibold' : p.stock < 5 ? 'text-yellow-500 font-semibold' : '' }, p.stock)
                  ),
                  h('td', { className: 'p-3' }, h(StatusBadge, { status: p.status === 'active' ? 'delivered' : 'pending' })),
                  h('td', { className: 'p-3 text-right' },
                    h('button', { className: 'text-red-400 hover:text-red-600 text-xs', onClick: e => { e.stopPropagation(); deleteProduct(p.id); } }, 'Delete')
                  )
                )
              ))
            )
          ),
    editingProduct && h(ProductEditor, { product: editingProduct, onSave: saveProduct, onClose: () => setEditingProduct(null), onDelete: deleteProduct, toast })
  );
}

function ProductEditor({ product, onSave, onClose, onDelete, toast }) {
  const [p, setP] = useState({ ...product });
  const [tagInput, setTagInput] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const update = (field, val) => setP(prev => ({ ...prev, [field]: val }));

  const addTag = () => {
    if (tagInput.trim() && !p.tags.includes(tagInput.trim())) {
      setP(prev => ({ ...prev, tags: [...prev.tags, tagInput.trim()] }));
      setTagInput('');
    }
  };

  const addImageUrl = () => {
    if (imageUrl.trim()) {
      setP(prev => ({ ...prev, images: [...prev.images, imageUrl.trim()] }));
      setImageUrl('');
    }
  };

  const generateAiImage = async () => {
    setAiLoading(true);
    const prompt = aiPrompt || p.name;
    const url = '/api/nanobanana/image/512/512?prompt=' + encodeURIComponent(prompt + ' product photo on white background studio lighting professional ecommerce');
    setP(prev => ({ ...prev, images: [...prev.images, url] }));
    setAiLoading(false);
    toast('AI image generated!');
  };

  const categories = ['Clothing', 'Electronics', 'Food & Drink', 'Home', 'Accessories', 'Sports', 'Books', 'Art'];

  return h('div', { className: 'sf-modal-overlay fixed inset-0 z-50 flex items-start justify-center pt-20 overflow-y-auto' },
    h('div', { className: 'sf-modal-content sf-card w-full max-w-2xl mx-4 mb-8 overflow-hidden' },
      h('div', { className: 'flex items-center justify-between p-5 border-b' },
        h('h2', { className: 'text-lg font-bold', style: { fontFamily: 'Bricolage Grotesque' } }, p._isNew ? 'New Product' : 'Edit Product'),
        h('button', { className: 'text-gray-400 hover:text-gray-600 text-xl', onClick: onClose }, '✕')
      ),
      h('div', { className: 'p-5 space-y-4 max-h-[70vh] overflow-y-auto' },
        h('div', null,
          h('label', { className: 'block text-sm font-semibold mb-1' }, 'Product Name'),
          h('input', { className: 'sf-input', value: p.name, onChange: e => update('name', e.target.value), placeholder: 'Enter product name' })
        ),
        h('div', null,
          h('label', { className: 'block text-sm font-semibold mb-1' }, 'Description'),
          h('textarea', { className: 'sf-input min-h-[80px] resize-y', value: p.description, onChange: e => update('description', e.target.value), placeholder: 'Describe your product...' })
        ),
        h('div', { className: 'grid grid-cols-2 gap-4' },
          h('div', null,
            h('label', { className: 'block text-sm font-semibold mb-1' }, 'Price ($)'),
            h('input', { className: 'sf-input', type: 'number', step: '0.01', min: '0', value: p.price, onChange: e => update('price', parseFloat(e.target.value) || 0) })
          ),
          h('div', null,
            h('label', { className: 'block text-sm font-semibold mb-1' }, 'Compare-at Price'),
            h('input', { className: 'sf-input', type: 'number', step: '0.01', min: '0', value: p.comparePrice, onChange: e => update('comparePrice', parseFloat(e.target.value) || 0) })
          )
        ),
        h('div', { className: 'grid grid-cols-2 gap-4' },
        h('div', null,
          h('label', { className: 'block text-sm font-semibold mb-1' }, 'Category'),
          h('select', { className: 'sf-input', value: p.category, onChange: e => update('category', e.target.value) },
            h('option', { value: '' }, 'Select category'),
            categories.map(c => h('option', { key: c, value: c }, c))
          )
        ),
        h('div', null,
          h('label', { className: 'block text-sm font-semibold mb-1' }, 'Stock'),
          h('input', { className: 'sf-input', type: 'number', min: '0', value: p.stock, onChange: e => update('stock', parseInt(e.target.value) || 0) })
        )
      ),
        h('div', null,
          h('label', { className: 'block text-sm font-semibold mb-2' }, 'Images'),
          p.images.length > 0 && h('div', { className: 'flex gap-2 mb-3 flex-wrap' },
            p.images.map((img, i) =>
              h('div', { key: i, className: 'relative w-20 h-20 rounded-lg overflow-hidden bg-gray-100 group' },
                h('img', { src: img, className: 'w-full h-full object-cover', onError: e => { e.target.src = ''; } }),
                h('button', { className: 'absolute top-0 right-0 w-5 h-5 bg-red-500 text-white text-xs rounded-bl opacity-0 group-hover:opacity-100 transition', onClick: () => setP(prev => ({ ...prev, images: prev.images.filter((_, j) => j !== i) })) }, '✕')
              )
            )
          ),
          h('div', { className: 'flex gap-2 mb-2' },
            h('input', { className: 'sf-input flex-1', value: imageUrl, onChange: e => setImageUrl(e.target.value), placeholder: 'Paste image URL...' }),
            h('button', { className: 'sf-btn sf-btn-primary px-3 py-2 text-sm whitespace-nowrap', onClick: addImageUrl }, 'Add')
          ),
          h('div', { className: 'flex gap-2' },
            h('input', { className: 'sf-input flex-1', value: aiPrompt, onChange: e => setAiPrompt(e.target.value), placeholder: 'Or describe for AI generation...' }),
            h('button', { className: 'sf-btn px-3 py-2 text-sm whitespace-nowrap bg-gradient-to-r from-violet-500 to-pink-500 text-white', onClick: generateAiImage, disabled: aiLoading }, aiLoading ? '⏳ ...' : '✨ AI Gen')
          )
        ),
        h('div', null,
          h('label', { className: 'block text-sm font-semibold mb-1' }, 'Tags'),
          h('div', { className: 'flex gap-1 flex-wrap mb-2' },
            p.tags.map(tag =>
              h('span', { key: tag, className: 'inline-flex items-center gap-1 px-2 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-medium' },
                tag,
                h('button', { className: 'hover:text-red-500', onClick: () => setP(prev => ({ ...prev, tags: prev.tags.filter(t => t !== tag) })) }, '×')
              )
            )
          ),
          h('div', { className: 'flex gap-2' },
            h('input', { className: 'sf-input flex-1', value: tagInput, onChange: e => setTagInput(e.target.value), placeholder: 'Add tag...', onKeyDown: e => e.key === 'Enter' && addTag() }),
            h('button', { className: 'sf-btn border border-gray-200 px-3 py-2 text-sm', onClick: addTag }, 'Add')
          )
        ),
        h('div', { className: 'flex items-center gap-3' },
          h('label', { className: 'text-sm font-semibold' }, 'Status:'),
          h('button', { className: 'sf-btn px-4 py-1.5 text-sm ' + (p.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'), onClick: () => update('status', p.status === 'active' ? 'draft' : 'active') }, p.status === 'active' ? '🟢 Active' : '⚪ Draft')
        )
      ),
      h('div', { className: 'flex items-center justify-between p-5 border-t bg-gray-50' },
        !p._isNew ? h('button', { className: 'text-red-500 hover:text-red-700 text-sm font-medium', onClick: () => { onDelete(p.id); onClose(); } }, 'Delete Product') : h('div'),
        h('div', { className: 'flex gap-2' },
          h('button', { className: 'sf-btn px-5 py-2 text-sm border border-gray-200', onClick: onClose }, 'Cancel'),
          h('button', { className: 'sf-btn sf-btn-primary px-5 py-2 text-sm', onClick: () => onSave(p) }, 'Save Product')
        )
      )
    )
  );
}
