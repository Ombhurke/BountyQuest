// src/components/CategoryFilter.jsx
import { CATEGORIES } from '../lib/bountyStore'

export default function CategoryFilter({ activeCategory, onChange }) {
  const allOption = { id: 'all', label: '🌐 All' }

  return (
    <div className="flex flex-wrap gap-2">
      {[allOption, ...CATEGORIES].map((cat) => {
        const isActive = activeCategory === cat.id
        return (
          <button
            key={cat.id}
            onClick={() => onChange(cat.id)}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all ${
              isActive
                ? 'border-cyber-500/60 bg-cyber-500/20 text-cyber-300 shadow-cyber-glow'
                : 'border-void-600 bg-void-800 text-slate-400 hover:border-void-500 hover:text-white'
            }`}
          >
            {cat.label}
          </button>
        )
      })}
    </div>
  )
}
