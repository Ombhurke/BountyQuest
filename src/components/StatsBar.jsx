// src/components/StatsBar.jsx

export default function StatsBar({ stats }) {
  const items = [
    { label: 'Bounties Posted', value: stats.totalPosted, icon: '📋' },
    {
      label: 'XLM Rewarded',
      value: stats.totalRewarded.toFixed(2),
      icon: '💰',
      suffix: ' XLM',
    },
    { label: 'Active Claims', value: stats.activeClaims, icon: '🎯' },
    {
      label: 'XLM Earned',
      value: stats.totalEarned.toFixed(2),
      icon: '⭐',
      suffix: ' XLM',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-void-600/50 bg-void-800/50 px-4 py-3 backdrop-blur-sm"
        >
          <div className="flex items-center gap-2">
            <span className="text-lg">{item.icon}</span>
            <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              {item.label}
            </p>
          </div>
          <p className="mt-1 font-mono text-xl font-bold text-white">
            {item.value}
            {item.suffix && (
              <span className="text-xs font-normal text-gold-400">
                {item.suffix}
              </span>
            )}
          </p>
        </div>
      ))}
    </div>
  )
}
