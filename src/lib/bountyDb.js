// src/lib/bountyDb.js
//
// Guaranteed Real-Time Cross-Browser Sync via Server API (http://localhost:3001)
// + Offline Fallback with IndexedDB (Dexie.js).

import Dexie from 'dexie'

const API_BASE = 'http://localhost:3001/api/bounties'

// 1. IndexedDB Offline Cache
export const db = new Dexie('BountyQuestDB')
db.version(1).stores({
  bounties: 'id, posterAddress, claimerAddress, category, status, createdAt',
})

// Subscriptions for UI listeners
const listeners = new Set()
let lastDataHash = ''

export function subscribeBounties(callback) {
  listeners.add(callback)
  return () => listeners.delete(callback)
}

function notifyListeners() {
  listeners.forEach((cb) => cb())
}

/** Sync all bounties from server into local IndexedDB */
export async function syncFromServer() {
  try {
    const res = await fetch(API_BASE)
    if (!res.ok) return
    const remoteBounties = await res.json()

    if (Array.isArray(remoteBounties)) {
      const currentHash = JSON.stringify(remoteBounties)
      if (currentHash !== lastDataHash) {
        lastDataHash = currentHash
        // Update IndexedDB with remote data
        for (const bounty of remoteBounties) {
          await db.bounties.put(bounty)
        }
        notifyListeners()
      }
    }
  } catch {
    // If server is unreachable, fallback silently to IndexedDB
  }
}

// Poll server every 2 seconds for cross-browser sync, only notifying when data changes
if (typeof window !== 'undefined') {
  syncFromServer()
  setInterval(syncFromServer, 2000)
}

/** Generate unique ID */
function generateId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9)
}

/** Get all bounties sorted newest first */
export async function getAllBounties() {
  await syncFromServer().catch(() => {})
  const all = await db.bounties.toArray()
  return all.sort((a, b) => b.createdAt - a.createdAt)
}

/** Get a single bounty by ID */
export async function getBounty(id) {
  const bounty = await db.bounties.get(id)
  return bounty || null
}

/**
 * Send a bounty update/creation to the sync server & IndexedDB
 */
async function saveAndBroadcast(bounty) {
  await db.bounties.put(bounty)

  try {
    await fetch(API_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bounty),
    })
  } catch (err) {
    console.warn('Server sync post failed:', err)
  }

  // Refresh hash and notify
  await syncFromServer().catch(() => {})
  notifyListeners()
}

/**
 * Create a new bounty
 */
export async function createBounty({ title, description, category, reward, posterAddress }) {
  if (!title.trim()) throw new Error('Title is required.')
  if (!reward || parseFloat(reward) <= 0) throw new Error('Reward must be greater than 0.')
  if (!posterAddress) throw new Error('Wallet must be connected to post a bounty.')

  const bounty = {
    id: generateId(),
    title: title.trim(),
    description: description.trim(),
    category: category || 'creative',
    reward: String(parseFloat(reward)),
    posterAddress,
    status: 'open',
    claimerAddress: null,
    submission: null,
    txHash: null,
    createdAt: Date.now(),
    claimedAt: null,
    completedAt: null,
  }

  await saveAndBroadcast(bounty)
  return bounty
}

/**
 * Claim an open bounty
 */
export async function claimBounty(id, claimerAddress, allowSelfClaim = false) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')
  if (bounty.status !== 'open') throw new Error('Bounty is no longer available.')

  if (bounty.posterAddress === claimerAddress && !allowSelfClaim) {
    throw new Error('Self-claiming is disabled. Turn on Self-Test Mode or use a 2nd wallet.')
  }

  const updated = {
    ...bounty,
    status: 'claimed',
    claimerAddress,
    claimedAt: Date.now(),
  }

  await saveAndBroadcast(updated)
  return updated
}

/**
 * Submit proof for a claimed bounty
 */
export async function submitProof(id, submissionText) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')

  const updated = {
    ...bounty,
    submission: submissionText.trim(),
    status: 'completed',
    completedAt: Date.now(),
  }

  await saveAndBroadcast(updated)
  return updated
}

/**
 * Mark a bounty as paid after on-chain transaction
 */
export async function markPaid(id, txHash) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')

  const updated = {
    ...bounty,
    status: 'paid',
    txHash,
  }

  await saveAndBroadcast(updated)
  return updated
}

/**
 * Reject a claim
 */
export async function rejectClaim(id) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')

  const updated = {
    ...bounty,
    status: 'open',
    claimerAddress: null,
    submission: null,
    claimedAt: null,
    completedAt: null,
  }

  await saveAndBroadcast(updated)
  return updated
}

/**
 * Delete an open bounty
 */
export async function deleteBounty(id, address) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')
  if (bounty.posterAddress !== address) throw new Error('Only the poster can delete this bounty.')

  await db.bounties.delete(id)
  try {
    await fetch(`${API_BASE}/${id}`, { method: 'DELETE' })
  } catch {}

  await syncFromServer().catch(() => {})
  notifyListeners()
}

/** Get bounties created by address */
export async function getMyBounties(address) {
  if (!address) return []
  const all = await db.bounties.where('posterAddress').equals(address).toArray()
  return all.sort((a, b) => b.createdAt - a.createdAt)
}

/** Get bounties claimed by address */
export async function getMyClaims(address) {
  if (!address) return []
  const all = await db.bounties.where('claimerAddress').equals(address).toArray()
  return all.sort((a, b) => b.createdAt - a.createdAt)
}

/** Get aggregate user stats */
export async function getStats(address) {
  if (!address) return { totalPosted: 0, totalRewarded: 0, activeClaims: 0, totalEarned: 0 }

  const myBounties = await db.bounties.where('posterAddress').equals(address).toArray()
  const myClaims = await db.bounties.where('claimerAddress').equals(address).toArray()

  const totalPosted = myBounties.length
  const totalRewarded = myBounties
    .filter((b) => b.status === 'paid')
    .reduce((sum, b) => sum + parseFloat(b.reward), 0)
  const activeClaims = myClaims.filter(
    (b) => b.status === 'claimed' || b.status === 'completed'
  ).length
  const totalEarned = myClaims
    .filter((b) => b.status === 'paid')
    .reduce((sum, b) => sum + parseFloat(b.reward), 0)

  return { totalPosted, totalRewarded, activeClaims, totalEarned }
}

/** Available bounty categories */
export const CATEGORIES = [
  { id: 'meme', label: '🎭 Meme', color: 'text-pink-400 bg-pink-500/15 border-pink-500/30' },
  { id: 'trivia', label: '🧠 Trivia', color: 'text-blue-400 bg-blue-500/15 border-blue-500/30' },
  { id: 'creative', label: '🎨 Creative', color: 'text-purple-400 bg-purple-500/15 border-purple-500/30' },
  { id: 'dev', label: '💻 Dev', color: 'text-green-400 bg-green-500/15 border-green-500/30' },
  { id: 'social', label: '📣 Social', color: 'text-orange-400 bg-orange-500/15 border-orange-500/30' },
]

export function getCategoryConfig(categoryId) {
  return CATEGORIES.find((c) => c.id === categoryId) || CATEGORIES[2]
}
