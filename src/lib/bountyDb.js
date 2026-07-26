// src/lib/bountyDb.js
//
// Real-time Cross-Browser Sync (Gun.js P2P) + Persistent Offline IndexedDB Storage (Dexie.js).

import Dexie from 'dexie'
import Gun from 'gun/gun'

// 1. IndexedDB Setup
export const db = new Dexie('BountyQuestDB')
db.version(1).stores({
  bounties: 'id, posterAddress, claimerAddress, category, status, createdAt',
})

// 2. Gun.js Real-Time Peer-to-Peer Relay Network (Cross-Browser Sync)
const gun = Gun({
  peers: [
    'https://gun-manhattan.herokuapp.com/gun',
    'https://gun-matrix.herokuapp.com/gun',
  ],
})

const bountyNode = gun.get('bountyquest_global_bounties_v2')

// Callback listeners for UI re-renders
const listeners = new Set()

export function subscribeBounties(callback) {
  listeners.add(callback)
  return () => listeners.delete(callback)
}

function notifyListeners() {
  listeners.forEach((cb) => cb())
}

// 3. Listen for live updates from other browsers/tabs via Gun.js P2P
bountyNode.map().on(async (data, key) => {
  if (!data || !data.id || data.deleted) {
    if (key) {
      await db.bounties.delete(key).catch(() => {})
      notifyListeners()
    }
    return
  }

  try {
    const bountyObj = {
      id: data.id,
      title: data.title || '',
      description: data.description || '',
      category: data.category || 'creative',
      reward: String(data.reward || '0'),
      posterAddress: data.posterAddress || '',
      status: data.status || 'open',
      claimerAddress: data.claimerAddress || null,
      submission: data.submission || null,
      txHash: data.txHash || null,
      createdAt: Number(data.createdAt) || Date.now(),
      claimedAt: data.claimedAt ? Number(data.claimedAt) : null,
      completedAt: data.completedAt ? Number(data.completedAt) : null,
    }

    await db.bounties.put(bountyObj)
    notifyListeners()
  } catch (err) {
    console.error('Error syncing bounty from P2P network:', err)
  }
})

/** Generate unique ID */
function generateId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9)
}

/** Get all bounties sorted newest first */
export async function getAllBounties() {
  const all = await db.bounties.toArray()
  return all.sort((a, b) => b.createdAt - a.createdAt)
}

/** Get a single bounty by ID */
export async function getBounty(id) {
  return (await db.bounties.get(id)) || null
}

/**
 * Create a new bounty — saves to local IndexedDB and broadcasts to Gun P2P network.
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

  // Save to local IndexedDB
  await db.bounties.put(bounty)

  // Broadcast to P2P network for cross-browser sync
  bountyNode.get(bounty.id).put(bounty)

  notifyListeners()
  return bounty
}

/**
 * Claim an open bounty.
 */
export async function claimBounty(id, claimerAddress, allowSelfClaim = false) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')
  if (bounty.status !== 'open') throw new Error('Bounty is no longer available.')

  if (bounty.posterAddress === claimerAddress && !allowSelfClaim) {
    throw new Error('Self-claiming is disabled. Turn on Self-Test Mode or use a 2nd wallet.')
  }

  const updates = {
    status: 'claimed',
    claimerAddress,
    claimedAt: Date.now(),
  }

  await db.bounties.update(id, updates)
  bountyNode.get(id).put(updates)

  notifyListeners()
  return await db.bounties.get(id)
}

/**
 * Submit proof for a claimed bounty.
 */
export async function submitProof(id, submissionText) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')
  if (bounty.status !== 'claimed') throw new Error('Bounty is not in claimed state.')

  const updates = {
    submission: submissionText.trim(),
    status: 'completed',
    completedAt: Date.now(),
  }

  await db.bounties.update(id, updates)
  bountyNode.get(id).put(updates)

  notifyListeners()
  return await db.bounties.get(id)
}

/**
 * Mark a bounty as paid after on-chain transaction.
 */
export async function markPaid(id, txHash) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')

  const updates = {
    status: 'paid',
    txHash,
  }

  await db.bounties.update(id, updates)
  bountyNode.get(id).put(updates)

  notifyListeners()
  return await db.bounties.get(id)
}

/**
 * Reject a claim — reset status back to open.
 */
export async function rejectClaim(id) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')

  const updates = {
    status: 'open',
    claimerAddress: null,
    submission: null,
    claimedAt: null,
    completedAt: null,
  }

  await db.bounties.update(id, updates)
  bountyNode.get(id).put(updates)

  notifyListeners()
  return await db.bounties.get(id)
}

/**
 * Delete an open bounty.
 */
export async function deleteBounty(id, address) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')
  if (bounty.posterAddress !== address) throw new Error('Only the poster can delete this bounty.')
  if (bounty.status !== 'open') throw new Error('Can only delete open bounties.')

  await db.bounties.delete(id)
  bountyNode.get(id).put({ deleted: true })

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
