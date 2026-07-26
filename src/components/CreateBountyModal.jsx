// src/components/CreateBountyModal.jsx
import { useState } from 'react'
import { CATEGORIES } from '../lib/bountyDb'

export default function CreateBountyModal({ balance, onSubmit, onClose }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('creative')
  const [reward, setReward] = useState('')
  const [error, setError] = useState('')

  const rewardNum = parseFloat(reward) || 0
  const balanceNum = Number(balance)
  const exceedsBalance = rewardNum > balanceNum

  const canSubmit =
    title.trim().length > 0 && rewardNum > 0 && !exceedsBalance

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await onSubmit({ title, description, category, reward: String(rewardNum) })
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-lg animate-fadeInScale rounded-2xl border border-void-600 bg-void-900 p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">⚡ Post a Bounty</h2>
          <button
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-slate-400 transition hover:text-white"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Title */}
          <div>
            <label
              htmlFor="bounty-title"
              className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-slate-400"
            >
              Bounty Title *
            </label>
            <input
              id="bounty-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder='e.g. "Send me a cool meme"'
              maxLength={100}
              className="w-full rounded-lg border border-void-600 bg-void-800 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyber-500/50 focus:outline-none focus:ring-2 focus:ring-cyber-500/30"
            />
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="bounty-desc"
              className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-slate-400"
            >
              Description
            </label>
            <textarea
              id="bounty-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what needs to be done to earn the reward…"
              rows={3}
              maxLength={500}
              className="w-full resize-none rounded-lg border border-void-600 bg-void-800 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyber-500/50 focus:outline-none focus:ring-2 focus:ring-cyber-500/30"
            />
          </div>

          {/* Category */}
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Category
            </p>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                    category === cat.id
                      ? 'border-cyber-500/60 bg-cyber-500/20 text-cyber-300'
                      : 'border-void-600 bg-void-800 text-slate-400 hover:border-void-500 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Reward */}
          <div>
            <label
              htmlFor="bounty-reward"
              className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-slate-400"
            >
              Reward Amount (XLM) *
            </label>
            <div className="relative">
              <input
                id="bounty-reward"
                type="number"
                step="0.01"
                min="0.01"
                value={reward}
                onChange={(e) => setReward(e.target.value)}
                placeholder="10.00"
                className={`w-full rounded-lg border bg-void-800 px-4 py-2.5 pr-14 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
                  exceedsBalance
                    ? 'border-red-500/60 focus:ring-red-500/30'
                    : 'border-void-600 focus:border-cyber-500/50 focus:ring-cyber-500/30'
                }`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-gold-400">
                XLM
              </span>
            </div>
            {exceedsBalance && (
              <p className="mt-1 font-mono text-xs text-red-400">
                Exceeds your balance ({balanceNum.toFixed(2)} XLM)
              </p>
            )}
            <p className="mt-1 font-mono text-[10px] text-slate-500">
              Available: {balanceNum.toFixed(2)} XLM
            </p>
          </div>

          {error && (
            <p className="font-mono text-xs text-red-400">{error}</p>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-void-600 px-4 py-2 text-sm font-semibold text-slate-400 transition hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="rounded-lg bg-gradient-to-r from-cyber-500 to-neon-500 px-5 py-2 text-sm font-bold text-white shadow-cyber-glow transition-all hover:from-cyber-400 hover:to-neon-400 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              Post Bounty · {rewardNum > 0 ? `${rewardNum.toFixed(2)} XLM` : '0 XLM'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
