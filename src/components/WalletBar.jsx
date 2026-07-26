// src/components/WalletBar.jsx
import { useState } from 'react'

function truncateAddress(address) {
  if (!address) return ''
  return `${address.slice(0, 6)}…${address.slice(-6)}`
}

export default function WalletBar({
  publicKey,
  balance,
  balanceLoading,
  onConnect,
  onDisconnect,
  onFund,
  funding,
  connecting,
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (!publicKey) return
    await navigator.clipboard.writeText(publicKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <nav className="sticky top-0 z-50 border-b border-void-600/50 bg-void-950/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyber-500 to-neon-500 text-lg font-bold text-white shadow-cyber-glow">
            ⚡
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-white">
              BountyQuest
            </h1>
            <p className="font-mono text-[10px] uppercase tracking-widest text-neon-400">
              Stellar · Testnet
            </p>
          </div>
        </div>

        {/* Wallet section */}
        {!publicKey ? (
          <button
            id="connect-wallet-btn"
            onClick={onConnect}
            disabled={connecting}
            className="rounded-lg bg-gradient-to-r from-cyber-500 to-cyber-600 px-5 py-2 text-sm font-semibold text-white shadow-cyber-glow transition-all hover:from-cyber-400 hover:to-cyber-500 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
          >
            {connecting ? (
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Connecting…
              </span>
            ) : (
              'Connect Freighter'
            )}
          </button>
        ) : (
          <div className="flex items-center gap-3">
            {/* Balance */}
            <div className="hidden text-right sm:block">
              <p className="font-mono text-xs text-slate-400">Balance</p>
              <p className="font-mono text-sm font-semibold text-gold-400">
                {balanceLoading
                  ? '···'
                  : `${Number(balance).toLocaleString(undefined, { maximumFractionDigits: 2 })} XLM`}
              </p>
            </div>

            {/* Address pill */}
            <button
              onClick={handleCopy}
              title="Copy full address"
              className="flex items-center gap-2 rounded-lg border border-void-600 bg-void-800 px-3 py-2 font-mono text-xs text-white transition hover:border-cyber-500/50 hover:text-cyber-300"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-pulseSlow rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-green-400" />
              </span>
              {truncateAddress(publicKey)}
              {copied && (
                <span className="text-[10px] text-gold-400">copied!</span>
              )}
            </button>

            {/* Fund button */}
            {Number(balance) === 0 && !balanceLoading && (
              <button
                id="fund-btn"
                onClick={onFund}
                disabled={funding}
                className="rounded-lg border border-gold-500/50 px-3 py-1.5 text-xs font-semibold text-gold-400 transition hover:bg-gold-500/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {funding ? 'Funding…' : 'Fund via Friendbot'}
              </button>
            )}

            {/* Disconnect */}
            <button
              id="disconnect-btn"
              onClick={onDisconnect}
              className="rounded-lg border border-void-600 px-3 py-1.5 text-xs font-semibold text-slate-400 transition hover:border-red-500/50 hover:text-red-400"
            >
              Disconnect
            </button>
          </div>
        )}
      </div>
    </nav>
  )
}
