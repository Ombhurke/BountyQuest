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
  checkFreighterInstalled,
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
  getStats,
  subscribeBounties,
} from './lib/bountyDb'

const CONNECTED_WALLET_KEY = 'bountyquest_connected_key'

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
  const [selfTestMode, setSelfTestMode] = useState(true)

  // Bounty data (refreshed from IndexedDB + P2P Sync)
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

  /** Refresh bounties and stats */
  const refreshData = useCallback(async () => {
    const list = await getAllBounties()
    setBounties(list)
    if (publicKey) {
      const userStats = await getStats(publicKey)
      setStats(userStats)
    }

    // Keep selected bounty object updated if open in modal
    if (selectedBounty) {
      const fresh = list.find((b) => b.id === selectedBounty.id)
      if (fresh) setSelectedBounty(fresh)
    }
  }, [publicKey, selectedBounty?.id])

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

  // Auto-reconnect wallet on page refresh if previously connected
  useEffect(() => {
    const savedKey = localStorage.getItem(CONNECTED_WALLET_KEY)
    if (savedKey) {
      checkFreighterInstalled().then((installed) => {
        if (installed) {
          setPublicKey(savedKey)
          refreshBalance(savedKey)
        } else {
          localStorage.removeItem(CONNECTED_WALLET_KEY)
        }
      })
    }
  }, [refreshBalance])

  // Initial data load + Subscribe to Real-Time Cross-Browser Sync
  useEffect(() => {
    refreshData()
    const unsubscribe = subscribeBounties(() => {
      refreshData()
    })
    return () => unsubscribe()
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
      localStorage.setItem(CONNECTED_WALLET_KEY, address)
    } catch (err) {
      setConnectError(err.message || 'Failed to connect wallet.')
    } finally {
      setConnecting(false)
    }
  }

  const handleDisconnect = () => {
    disconnectWallet()
    localStorage.removeItem(CONNECTED_WALLET_KEY)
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

  const handleCreateBounty = async ({ title, description, category, reward }) => {
    try {
      await createBounty({ title, description, category, reward, posterAddress: publicKey })
      setShowCreateModal(false)
      await refreshData()
    } catch (err) {
      throw err
    }
  }

  const handleClaim = async (bountyId) => {
    try {
      await claimBounty(bountyId, publicKey, selfTestMode)
      const updated = await getBounty(bountyId)
      setSelectedBounty(updated)
      await refreshData()
    } catch (err) {
      alert(err.message)
    }
  }

  const handleSubmitProof = async (bountyId, proofText) => {
    try {
      await submitProof(bountyId, proofText)
      const updated = await getBounty(bountyId)
      setSelectedBounty(updated)
      await refreshData()
    } catch (err) {
      alert(err.message)
    }
  }

  const handleApprove = async (bountyId) => {
    const bounty = await getBounty(bountyId)
    if (!bounty || !bounty.claimerAddress) return
    if (bounty.status === 'paid') {
      alert('This bounty has already been paid!')
      return
    }

    setTxResult({ status: 'pending' })
    setSending(true)
    try {
      const { hash } = await sendRewardPayment(
        publicKey,
        bounty.claimerAddress,
        bounty.reward
      )
      const paidBounty = await markPaid(bountyId, hash)
      setTxResult({ status: 'success', hash })
      setSelectedBounty(paidBounty)
      await refreshData()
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

  const handleReject = async (bountyId) => {
    try {
      await rejectClaim(bountyId)
      const updated = await getBounty(bountyId)
      setSelectedBounty(updated)
      await refreshData()
    } catch (err) {
      alert(err.message)
    }
  }

  const handleDelete = async (bountyId) => {
    try {
      await deleteBounty(bountyId, publicKey)
      setSelectedBounty(null)
      await refreshData()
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
    let list = bounties
    if (activeTab === 'my-bounties' && publicKey) {
      list = bounties.filter((b) => b.posterAddress === publicKey)
    } else if (activeTab === 'my-claims' && publicKey) {
      list = bounties.filter((b) => b.claimerAddress === publicKey)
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
        <section className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              <span className="bg-gradient-to-r from-cyber-400 to-neon-400 bg-clip-text text-transparent">
                Micro-Task Bounties
              </span>
            </h2>
            <p className="mt-2 max-w-lg text-sm text-slate-400">
              Post a task, set an XLM reward, and pay the person who completes it —
              synced live in real time across browsers.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-full border border-green-500/30 bg-green-500/10 px-3 py-1 text-[10px] text-green-400 font-mono">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-400" />
              Real-Time Cross-Browser Sync Active
            </div>

            {/* Self-Test Toggle */}
            <div className="flex items-center gap-2 rounded-xl border border-cyber-500/30 bg-cyber-500/10 px-3 py-2 text-xs">
              <span className="text-cyber-300 font-semibold">🧪 Self-Test</span>
              <button
                onClick={() => setSelfTestMode(!selfTestMode)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  selfTestMode ? 'bg-cyber-500' : 'bg-void-600'
                }`}
                title="Allows claiming and testing with 1 wallet account"
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    selfTestMode ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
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
          Built on Stellar Testnet · Real-time Server Sync · Requires{' '}
          <a
            href="https://www.freighter.app/"
            target="_blank"
            rel="noreferrer"
            className="text-neon-400 hover:text-neon-300"
          >
            Freighter
          </a>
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
          selfTestMode={selfTestMode}
        />
      )}
    </div>
  )
}
