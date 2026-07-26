// src/lib/bountyDb.js
//
// Offline IndexedDB Database using Dexie.js.
// Stores all bounties persistently in the browser's IndexedDB database engine.

import Dexie from 'dexie'

export const db = new Dexie('BountyQuestDB')

// Define IndexedDB tables and indexes
db.version(1).stores({
  bounties: 'id, posterAddress, claimerAddress, category, status, createdAt',
})

/** Generate unique ID */
function generateId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9)
}

/** Get all bounties from IndexedDB, sorted newest first */
export async function getAllBounties() {
  const all = await db.bounties.toArray()
  return all.sort((a, b) => b.createdAt - a.createdAt)
}

/** Get a single bounty by ID */
export async function getBounty(id) {
  return (await db.bounties.get(id)) || null
}

/**
 * Create a new bounty in IndexedDB.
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

  await db.bounties.put(bounty)
  return bounty
}

/**
 * Claim an open bounty.
 * @param {string} id - Bounty ID
 * @param {string} claimerAddress - Claimer's Stellar public key
 * @param {boolean} allowSelfClaim - Whether self-claiming for testing is allowed
 */
export async function claimBounty(id, claimerAddress, allowSelfClaim = false) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')
  if (bounty.status !== 'open') throw new Error('Bounty is no longer available.')
  
  if (bounty.posterAddress === claimerAddress && !allowSelfClaim) {
    throw new Error('Self-claiming is disabled. Turn on Self-Test Mode or use a 2nd wallet.')
  }

  await db.bounties.update(id, {
    status: 'claimed',
    claimerAddress,
    claimedAt: Date.now(),
  })

  return await db.bounties.get(id)
}

/**
 * Submit proof for a claimed bounty.
 */
export async function submitProof(id, submissionText) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')
  if (bounty.status !== 'claimed') throw new Error('Bounty is not in claimed state.')

  await db.bounties.update(id, {
    submission: submissionText.trim(),
    status: 'completed',
    completedAt: Date.now(),
  })

  return await db.bounties.get(id)
}

/**
 * Mark a bounty as paid after transaction confirmation.
 */
export async function markPaid(id, txHash) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')

  await db.bounties.update(id, {
    status: 'paid',
    txHash,
  })

  return await db.bounties.get(id)
}

/**
 * Reject a claim — resets status back to open.
 */
export async function rejectClaim(id) {
  const bounty = await db.bounties.get(id)
  if (!bounty) throw new Error('Bounty not found.')

  await db.bounties.update(id, {
    status: 'open',
    claimerAddress: null,
    submission: null,
    claimedAt: null,
    completedAt: null,
  })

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
