// src/components/TxResult.jsx

export default function TxResult({ result, onDismiss }) {
  if (!result) return null

  if (result.status === 'pending') {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-neon-500/40 bg-neon-500/10 px-4 py-3 backdrop-blur-sm">
        <span className="h-4 w-4 flex-shrink-0 animate-spin rounded-full border-2 border-neon-400 border-t-transparent" />
        <p className="text-sm text-neon-400">
          Submitting reward payment to Stellar testnet…
        </p>
      </div>
    )
  }

  if (result.status === 'error') {
    return (
      <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-red-400">
            ❌ Transaction failed
          </p>
          {onDismiss && (
            <button
              onClick={onDismiss}
              className="text-xs text-red-400/60 hover:text-red-400"
            >
              ✕
            </button>
          )}
        </div>
        <p className="mt-1 break-words font-mono text-xs text-red-300/90">
          {result.message}
        </p>
      </div>
    )
  }

  if (result.status === 'success') {
    return (
      <div className="rounded-xl border border-green-500/50 bg-green-500/10 px-4 py-3 backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-green-400">
            ✅ Reward sent successfully!
          </p>
          {onDismiss && (
            <button
              onClick={onDismiss}
              className="text-xs text-green-400/60 hover:text-green-400"
            >
              ✕
            </button>
          )}
        </div>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Transaction hash
        </p>
        <p className="mt-1 break-all font-mono text-xs text-white">
          {result.hash}
        </p>
        <a
          href={`https://stellar.expert/explorer/testnet/tx/${result.hash}`}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block text-xs font-semibold text-neon-400 hover:text-neon-300"
        >
          View on Stellar Expert →
        </a>
      </div>
    )
  }

  return null
}
