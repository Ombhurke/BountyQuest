// src/components/BountyDetail.jsx
import { useState } from 'react'
import { getCategoryConfig } from '../lib/bountyDb'
import TxResult from './TxResult'

function truncateAddr(addr) {
  if (!addr) return ''
  return `${addr.slice(0, 6)}…${addr.slice(-6)}`
}

function formatDate(timestamp) {
  if (!timestamp) return '—'
  return new Date(timestamp).toLocaleString()
}

const statusConfig = {
  open: { label: 'Open', className: 'border-green-500/40 bg-green-500/15 text-green-400' },
  claimed: { label: 'Claimed', className: 'border-yellow-500/40 bg-yellow-500/15 text-yellow-400' },
  completed: { label: 'Awaiting Review', className: 'border-purple-500/40 bg-purple-500/15 text-purple-400' },
  paid: { label: 'Paid ✅', className: 'border-neon-500/40 bg-neon-500/15 text-neon-400' },
}

export default function BountyDetail({
  bounty,
  publicKey,
  onClose,
  onClaim,
  onSubmitProof,
  onApprove,
  onReject,
  onDelete,
  txResult,
  sending,
  selfTestMode,
}) {
  const [proofText, setProofText] = useState('')
  const [proofError, setProofError] = useState('')

  if (!bounty) return null

  const cat = getCategoryConfig(bounty.category)
  const status = statusConfig[bounty.status] || statusConfig.open
  const isPoster = publicKey && bounty.posterAddress === publicKey
  const isClaimer = publicKey && bounty.claimerAddress === publicKey
  const isPaid = bounty.status === 'paid'

  const handleSubmitProof = () => {
    if (!proofText.trim()) {
      setProofError('Please provide your submission/proof.')
      return
    }
    setProofError('')
    onSubmitProof(bounty.id, proofText)
  }

  const canClaim = publicKey && (selfTestMode || !isPoster)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto animate-fadeInScale rounded-2xl border border-void-600 bg-void-900 p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${cat.color}`}>
              {cat.label}
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${status.className}`}>
              {status.label}
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-slate-400 transition hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* Title */}
        <h2 className="mt-4 text-xl font-bold text-white">{bounty.title}</h2>

        {/* Description */}
        {bounty.description && (
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            {bounty.description}
          </p>
        )}

        {/* Reward */}
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3">
          <span className="text-xl">💰</span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-gold-400/70">
              Reward
            </p>
            <p className="font-mono text-lg font-bold text-gold-400">
              {parseFloat(bounty.reward).toFixed(2)} XLM
            </p>
          </div>
        </div>

        {/* Meta info */}
        <div className="mt-4 space-y-2 rounded-xl border border-void-600/50 bg-void-800/50 px-4 py-3">
          <div className="flex justify-between text-xs">
            <span className="text-slate-500">Posted by</span>
            <span className="font-mono text-white">
              {truncateAddr(bounty.posterAddress)}
              {isPoster && <span className="ml-1 text-cyber-400">(you)</span>}
            </span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-slate-500">Created</span>
            <span className="text-slate-400">{formatDate(bounty.createdAt)}</span>
          </div>
          {bounty.claimerAddress && (
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Claimed by</span>
              <span className="font-mono text-white">
                {truncateAddr(bounty.claimerAddress)}
                {isClaimer && <span className="ml-1 text-neon-400">(you)</span>}
              </span>
            </div>
          )}
          {bounty.claimedAt && (
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Claimed at</span>
              <span className="text-slate-400">{formatDate(bounty.claimedAt)}</span>
            </div>
          )}
          {bounty.txHash && (
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Tx Hash</span>
              <a
                href={`https://stellar.expert/explorer/testnet/tx/${bounty.txHash}`}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-neon-400 hover:text-neon-300"
              >
                {bounty.txHash.slice(0, 8)}…{bounty.txHash.slice(-8)} →
              </a>
            </div>
          )}
        </div>

        {/* Submission display */}
        {bounty.submission && (
          <div className="mt-4 rounded-xl border border-purple-500/30 bg-purple-500/10 px-4 py-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-purple-400/70">
              Submission / Proof
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-white">
              {bounty.submission}
            </p>
          </div>
        )}

        {/* Transaction result feedback */}
        {txResult && (
          <div className="mt-4">
            <TxResult result={txResult} />
          </div>
        )}

        {/* Action area */}
        <div className="mt-5 space-y-3">
          {/* PAID STATE: Show clear settlement banner and link */}
          {isPaid && (
            <div className="rounded-xl border border-neon-500/40 bg-neon-500/10 p-4 text-center">
              <p className="text-sm font-bold text-neon-400">
                🎉 Bounty Settled & Reward Paid On-Chain!
              </p>
              {bounty.txHash && (
                <a
                  href={`https://stellar.expert/explorer/testnet/tx/${bounty.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-xs font-semibold text-neon-300 hover:underline"
                >
                  View Transaction on Stellar Expert Explorer →
                </a>
              )}
            </div>
          )}

          {/* OPEN bounty — claim button */}
          {bounty.status === 'open' && canClaim && !isPaid && (
            <button
              onClick={() => onClaim(bounty.id)}
              className="w-full rounded-lg bg-gradient-to-r from-neon-500 to-cyber-500 py-2.5 text-sm font-bold text-white shadow-neon-glow transition-all hover:from-neon-400 hover:to-cyber-400"
            >
              🎯 Claim This Bounty {selfTestMode && isPoster ? '(Self-Test Mode)' : ''}
            </button>
          )}

          {/* OPEN bounty — poster can delete */}
          {bounty.status === 'open' && isPoster && !isPaid && (
            <button
              onClick={() => onDelete(bounty.id)}
              className="w-full rounded-lg border border-red-500/40 py-2 text-sm font-semibold text-red-400 transition hover:bg-red-500/10"
            >
              🗑️ Delete Bounty
            </button>
          )}

          {/* CLAIMED — claimer can submit proof */}
          {bounty.status === 'claimed' && (isClaimer || (selfTestMode && isPoster)) && !isPaid && (
            <div className="space-y-2">
              <label
                htmlFor="proof-input"
                className="block font-mono text-[10px] uppercase tracking-wider text-slate-400"
              >
                Submit Your Proof / Response
              </label>
              <textarea
                id="proof-input"
                value={proofText}
                onChange={(e) => setProofText(e.target.value)}
                placeholder="Paste a link, write your answer, describe what you did…"
                rows={3}
                maxLength={1000}
                className="w-full resize-none rounded-lg border border-void-600 bg-void-800 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyber-500/50 focus:outline-none focus:ring-2 focus:ring-cyber-500/30"
              />
              {proofError && (
                <p className="font-mono text-xs text-red-400">{proofError}</p>
              )}
              <button
                onClick={handleSubmitProof}
                className="w-full rounded-lg bg-gradient-to-r from-cyber-500 to-purple-600 py-2.5 text-sm font-bold text-white transition-all hover:from-cyber-400 hover:to-purple-500"
              >
                📤 Submit Proof
              </button>
            </div>
          )}

          {/* COMPLETED — poster can approve or reject (ONLY when status is NOT paid) */}
          {bounty.status === 'completed' && isPoster && !isPaid && (
            <div className="flex gap-3">
              <button
                onClick={() => onReject(bounty.id)}
                disabled={sending}
                className="flex-1 rounded-lg border border-red-500/40 py-2.5 text-sm font-semibold text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ✕ Reject
              </button>
              <button
                onClick={() => onApprove(bounty.id)}
                disabled={sending}
                className="flex-1 rounded-lg bg-gradient-to-r from-gold-500 to-gold-600 py-2.5 text-sm font-bold text-void-950 shadow-gold-glow transition-all hover:from-gold-400 hover:to-gold-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {sending ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-void-950 border-t-transparent" />
                    Sending…
                  </span>
                ) : (
                  `💰 Send ${parseFloat(bounty.reward).toFixed(2)} XLM`
                )}
              </button>
            </div>
          )}

          {/* Not connected */}
          {!publicKey && bounty.status === 'open' && !isPaid && (
            <p className="text-center font-mono text-xs text-slate-500">
              Connect your wallet to claim this bounty
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
