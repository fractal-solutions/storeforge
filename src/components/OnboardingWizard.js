const { createElement: h, useState } = React;

export function OnboardingWizard({ config, setConfig, theme, setTheme, onComplete, toast }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(config.storeName);

  const steps = [
    h('div', { className: 'text-center' },
      h('div', { className: 'text-6xl mb-6' }, '🏗️'),
      h('h2', { className: 'text-2xl font-bold mb-2', style: { fontFamily: 'Bricolage Grotesque' } }, 'Welcome to StoreForge'),
      h('p', { className: 'text-gray-500 mb-8' }, "Let's set up your store in 30 seconds."),
      h('div', { className: 'max-w-xs mx-auto' },
        h('label', { className: 'block text-sm font-semibold mb-2 text-left' }, 'What should we call your store?'),
        h('input', { className: 'sf-input text-lg text-center', value: name, onChange: e => setName(e.target.value), placeholder: 'My Awesome Shop' })
      )
    ),
    h('div', { className: 'text-center' },
      h('h2', { className: 'text-2xl font-bold mb-2', style: { fontFamily: 'Bricolage Grotesque' } }, 'Pick your vibe'),
      h('p', { className: 'text-gray-500 mb-6' }, 'Choose a primary color for your store.'),
      h('div', { className: 'flex gap-3 justify-center flex-wrap' },
        ['#6366f1','#ec4899','#22c55e','#f59e0b','#ef4444','#06b6d4','#8b5cf6','#0f172a'].map(c =>
          h('div', { key: c, onClick: () => setTheme(t => ({...t, primaryColor: c})), className: 'w-12 h-12 rounded-xl cursor-pointer transition-transform hover:scale-110 border-4', style: { background: c, borderColor: theme.primaryColor === c ? '#000' : 'transparent' } })
        )
      )
    ),
    h('div', { className: 'text-center' },
      h('div', { className: 'text-6xl mb-4' }, '🎉'),
      h('h2', { className: 'text-2xl font-bold mb-2', style: { fontFamily: 'Bricolage Grotesque' } }, "You're all set!"),
      h('p', { className: 'text-gray-500 mb-2' }, "We'll populate your store with demo products so you can explore."),
      h('p', { className: 'text-gray-400 text-sm' }, 'You can customize everything from the admin dashboard.')
    )
  ];

  return h('div', { className: 'sf-modal-overlay fixed inset-0 z-[100] flex items-center justify-center' },
    h('div', { className: 'sf-modal-content sf-card p-8 max-w-md w-full mx-4' },
      h('div', { className: 'flex gap-2 mb-8 justify-center' },
        [0,1,2].map(i => h('div', { key: i, className: 'h-1.5 rounded-full transition-all', style: { width: i <= step ? 40 : 24, background: i <= step ? '#6366f1' : '#e2e4ea' } }))
      ),
      steps[step],
      h('div', { className: 'flex justify-between mt-8' },
        step > 0 ? h('button', { className: 'sf-btn px-6 py-2 text-gray-500 hover:text-gray-700', onClick: () => setStep(s => s-1) }, '← Back') : h('div'),
        step < 2
          ? h('button', { className: 'sf-btn sf-btn-primary px-6 py-2', onClick: () => { if (step === 0) setConfig(c => ({...c, storeName: name || 'My Store'})); setStep(s => s+1); } }, 'Next →')
          : h('button', { className: 'sf-btn sf-btn-primary px-8 py-2', onClick: onComplete }, "Let's Go! 🚀")
      )
    )
  );
}
