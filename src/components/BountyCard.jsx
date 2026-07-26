// src/components/BountyCard.jsx
import { getCategoryConfig } from '../lib/bountyStore'

function timeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function truncateAddr(addr) {
  if (!addr) return ''
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`
}

const statusConfig = {
  open: {
    label: 'Open',
    className: 'border-green-500/40 bg-green-500/15 text-green-400',
  },
  claimed: {
    label: 'Claimed',
    className: 'border-yellow-500/40 bg-yellow-500/15 text-yellow-400',
  },
  completed: {
    label: 'Review',
    className: 'border-purple-500/40 bg-purple-500/15 text-purple-400',
  },
  paid: {
    label: 'Paid',
    className: 'border-neon-500/40 bg-neon-500/15 text-neon-400',
  },
}

export default function BountyCard({ bounty, publicKey, onOpen }) {
  const cat = getCategoryConfig(bounty.category)
  const status = statusConfig[bounty.status] || statusConfig.open

  const isPoster = publicKey && bounty.posterAddress === publicKey
  const isClaimer = publicKey && bounty.claimerAddress === publicKey

  return (
    <button
      onClick={() => onOpen(bounty)}
      className="group w-full animate-fadeIn rounded-2xl border border-void-600/50 bg-void-800/60 p-5 text-left backdrop-blur-sm transition-all hover:border-cyber-500/30 hover:bg-void-800/80 hover:shadow-card focus:outline-none focus:ring-2 focus:ring-cyber-500/40"
    >
      {/* Top row: category + status + time */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${cat.color}`}
          >
            {cat.label}
          </span>
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${status.className}`}
          >
            {status.label}
          </span>
        </div>
        <span className="font-mono text-[10px] text-slate-500">
          {timeAgo(bounty.createdAt)}
        </span>
      </div>

      {/* Title */}
      <h3 className="mt-3 text-base font-bold text-white group-hover:text-cyber-300 transition-colors line-clamp-2">
        {bounty.title}
      </h3>

      {/* Description snippet */}
      {bounty.description && (
        <p className="mt-1.5 text-sm text-slate-400 line-clamp-2">
          {bounty.description}
        </p>
      )}

      {/* Bottom row: reward + poster info */}
      <div className="mt-4 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-base">💰</span>
          <span className="font-mono text-sm font-bold text-gold-400">
            {parseFloat(bounty.reward).toFixed(2)} XLM
          </span>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-slate-500">
          {isPoster && (
            <span className="rounded border border-cyber-500/30 bg-cyber-500/10 px-1.5 py-0.5 text-cyber-400">
              Your Bounty
            </span>
          )}
          {isClaimer && (
            <span className="rounded border border-neon-500/30 bg-neon-500/10 px-1.5 py-0.5 text-neon-400">
              Your Claim
            </span>
          )}
          <span className="font-mono">
            by {truncateAddr(bounty.posterAddress)}
          </span>
        </div>
      </div>
    </button>
  )
}
