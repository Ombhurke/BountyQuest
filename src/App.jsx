// src/App.jsx
import { useEffect, useState, useCallback } from 'react'
import WalletBar from './components/WalletBar'
import BountyCard from './components/BountyCard'
import BountyDetail from './components/BountyDetail'
import CreateBountyModal from './components/CreateBountyModal'
import CategoryFilter from './components/CategoryFilter'
import StatsBar from './components/StatsBar'
import EmptyState from './components/EmptyState'
import {
  connectWallet,
  disconnectWallet,
  fetchXlmBalance,
  fundWithFriendbot,
  sendRewardPayment,
} from './lib/stellar'
import {
  getAllBounties,
  getBounty,
  createBounty,
  claimBounty,
  submitProof,
  markPaid,
  rejectClaim,
  deleteBounty,
  getMyBounties,
  getMyClaims,
  getStats,
} from './lib/bountyStore'

const TABS = [
  { id: 'board', label: '🌐 Bounty Board' },
  { id: 'my-bounties', label: '📋 My Bounties' },
  { id: 'my-claims', label: '🎯 My Claims' },
]

export default function App() {
  // Wallet state
  const [publicKey, setPublicKey] = useState(null)
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState('')
  const [balance, setBalance] = useState('0')
  const [balanceLoading, setBalanceLoading] = useState(false)
  const [funding, setFunding] = useState(false)

  // View state
  const [activeTab, setActiveTab] = useState('board')
  const [activeCategory, setActiveCategory] = useState('all')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedBounty, setSelectedBounty] = useState(null)

  // Bounty data (refreshed from localStorage)
  const [bounties, setBounties] = useState([])
  const [stats, setStats] = useState({
    totalPosted: 0,
    totalRewarded: 0,
    activeClaims: 0,
    totalEarned: 0,
  })

  // Transaction state
  const [sending, setSending] = useState(false)
  const [txResult, setTxResult] = useState(null)

  /** Refresh bounties and stats from localStorage */
  const refreshData = useCallback(() => {
    setBounties(getAllBounties())
    if (publicKey) {
      setStats(getStats(publicKey))
    }
  }, [publicKey])

  /** Refresh XLM balance */
  const refreshBalance = useCallback(async (key) => {
    if (!key) return
    setBalanceLoading(true)
    try {
      const bal = await fetchXlmBalance(key)
      setBalance(bal)
    } catch (err) {
      console.error('Balance fetch failed:', err)
    } finally {
      setBalanceLoading(false)
    }
  }, [])

  // Initial data load
  useEffect(() => {
    refreshData()
  }, [refreshData])

  // Refresh balance on connect
  useEffect(() => {
    if (publicKey) refreshBalance(publicKey)
  }, [publicKey, refreshBalance])

  // --- Wallet handlers ---

  const handleConnect = async () => {
    setConnecting(true)
    setConnectError('')
    try {
      const address = await connectWallet()
      setPublicKey(address)
    } catch (err) {
      setConnectError(err.message || 'Failed to connect wallet.')
    } finally {
      setConnecting(false)
    }
  }

  const handleDisconnect = () => {
    disconnectWallet()
    setPublicKey(null)
    setBalance('0')
    setTxResult(null)
    setSelectedBounty(null)
    setStats({ totalPosted: 0, totalRewarded: 0, activeClaims: 0, totalEarned: 0 })
  }

  const handleFund = async () => {
    setFunding(true)
    try {
      await fundWithFriendbot(publicKey)
      await refreshBalance(publicKey)
    } catch (err) {
      setConnectError(err.message || 'Friendbot funding failed.')
    } finally {
      setFunding(false)
    }
  }

  // --- Bounty handlers ---

  const handleCreateBounty = ({ title, description, category, reward }) => {
    try {
      createBounty({ title, description, category, reward, posterAddress: publicKey })
      setShowCreateModal(false)
      refreshData()
    } catch (err) {
      throw err // Let modal handle error display
    }
  }

  const handleClaim = (bountyId) => {
    try {
      claimBounty(bountyId, publicKey)
      // Refresh selected bounty view
      const updated = getBounty(bountyId)
      setSelectedBounty(updated)
      refreshData()
    } catch (err) {
      alert(err.message)
    }
  }

  const handleSubmitProof = (bountyId, proofText) => {
    try {
      submitProof(bountyId, proofText)
      const updated = getBounty(bountyId)
      setSelectedBounty(updated)
      refreshData()
    } catch (err) {
      alert(err.message)
    }
  }

  const handleApprove = async (bountyId) => {
    const bounty = getBounty(bountyId)
    if (!bounty || !bounty.claimerAddress) return

    setTxResult({ status: 'pending' })
    setSending(true)
    try {
      const { hash } = await sendRewardPayment(
        publicKey,
        bounty.claimerAddress,
        bounty.reward
      )
      markPaid(bountyId, hash)
      setTxResult({ status: 'success', hash })
      const updated = getBounty(bountyId)
      setSelectedBounty(updated)
      refreshData()
      await refreshBalance(publicKey)
    } catch (err) {
      const message =
        err?.response?.data?.extras?.result_codes?.operations?.join(', ') ||
        err.message ||
        'Unknown error while sending reward.'
      setTxResult({ status: 'error', message })
    } finally {
      setSending(false)
    }
  }

  const handleReject = (bountyId) => {
    try {
      rejectClaim(bountyId)
      const updated = getBounty(bountyId)
      setSelectedBounty(updated)
      refreshData()
    } catch (err) {
      alert(err.message)
    }
  }

  const handleDelete = (bountyId) => {
    try {
      deleteBounty(bountyId, publicKey)
      setSelectedBounty(null)
      refreshData()
    } catch (err) {
      alert(err.message)
    }
  }

  const handleOpenBounty = (bounty) => {
    setTxResult(null)
    setSelectedBounty(bounty)
  }

  // --- Filtered bounties ---

  const getDisplayBounties = () => {
    let list
    switch (activeTab) {
      case 'my-bounties':
        list = publicKey ? getMyBounties(publicKey) : []
        break
      case 'my-claims':
        list = publicKey ? getMyClaims(publicKey) : []
        break
      default:
        list = bounties
    }

    if (activeCategory !== 'all') {
      list = list.filter((b) => b.category === activeCategory)
    }

    return list
  }

  const displayBounties = getDisplayBounties()

  return (
    <div className="min-h-screen bg-void-950 text-white">
      {/* Wallet navigation bar */}
      <WalletBar
        publicKey={publicKey}
        balance={balance}
        balanceLoading={balanceLoading}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        onFund={handleFund}
        funding={funding}
        connecting={connecting}
      />

      {/* Connect error */}
      {connectError && (
        <div className="mx-auto max-w-5xl px-4 pt-3 sm:px-6">
          <p className="font-mono text-xs text-red-400">{connectError}</p>
        </div>
      )}

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Hero section */}
        <section className="mb-8">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            <span className="bg-gradient-to-r from-cyber-400 to-neon-400 bg-clip-text text-transparent">
              Micro-Task Bounties
            </span>
          </h2>
          <p className="mt-2 max-w-lg text-sm text-slate-400">
            Post a task, set an XLM reward, and pay the person who completes it —
            all on-chain in a single Stellar testnet transaction.
          </p>
        </section>

        {/* Stats bar (only when connected) */}
        {publicKey && (
          <section className="mb-6 animate-fadeIn">
            <StatsBar stats={stats} />
          </section>
        )}

        {/* Tab navigation + Create button */}
        <section className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1 rounded-xl border border-void-600/50 bg-void-800/50 p-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
                  activeTab === tab.id
                    ? 'bg-cyber-500/20 text-cyber-300 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {publicKey && (
            <button
              id="create-bounty-btn"
              onClick={() => setShowCreateModal(true)}
              className="rounded-lg bg-gradient-to-r from-cyber-500 to-neon-500 px-5 py-2.5 text-sm font-bold text-white shadow-cyber-glow transition-all hover:from-cyber-400 hover:to-neon-400 hover:shadow-lg"
            >
              ⚡ Post a Bounty
            </button>
          )}
        </section>

        {/* Category filter */}
        <section className="mb-6">
          <CategoryFilter
            activeCategory={activeCategory}
            onChange={setActiveCategory}
          />
        </section>

        {/* Bounty grid */}
        {displayBounties.length > 0 ? (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {displayBounties.map((bounty) => (
              <BountyCard
                key={bounty.id}
                bounty={bounty}
                publicKey={publicKey}
                onOpen={handleOpenBounty}
              />
            ))}
          </section>
        ) : (
          <EmptyState
            publicKey={publicKey}
            onCreateClick={() => setShowCreateModal(true)}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-void-600/30 py-6 text-center">
        <p className="font-mono text-xs text-slate-500">
          Built on Stellar Testnet · Requires the{' '}
          <a
            href="https://www.freighter.app/"
            target="_blank"
            rel="noreferrer"
            className="text-neon-400 hover:text-neon-300"
          >
            Freighter
          </a>{' '}
          wallet extension
        </p>
      </footer>

      {/* Create bounty modal */}
      {showCreateModal && (
        <CreateBountyModal
          balance={balance}
          onSubmit={handleCreateBounty}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {/* Bounty detail modal */}
      {selectedBounty && (
        <BountyDetail
          bounty={selectedBounty}
          publicKey={publicKey}
          onClose={() => {
            setSelectedBounty(null)
            setTxResult(null)
          }}
          onClaim={handleClaim}
          onSubmitProof={handleSubmitProof}
          onApprove={handleApprove}
          onReject={handleReject}
          onDelete={handleDelete}
          txResult={txResult}
          sending={sending}
        />
      )}
    </div>
  )
}
