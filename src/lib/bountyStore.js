// src/lib/bountyStore.js
//
// localStorage-based bounty data store.
// Each bounty has a full lifecycle: open → claimed → completed → paid.

const STORAGE_KEY = 'bountyquest_bounties'

/** Generate a simple unique ID */
function generateId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9)
}

/** Read all bounties from localStorage */
export function getAllBounties() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    // Sort by newest first
    return parsed.sort((a, b) => b.createdAt - a.createdAt)
  } catch {
    return []
  }
}

/** Save all bounties to localStorage */
function saveBounties(bounties) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bounties))
}

/** Get a single bounty by ID */
export function getBounty(id) {
  const all = getAllBounties()
  return all.find((b) => b.id === id) || null
}

/**
 * Create a new bounty.
 * @param {{ title: string, description: string, category: string, reward: string, posterAddress: string }} data
 * @returns {object} The created bounty
 */
export function createBounty({ title, description, category, reward, posterAddress }) {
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

  const all = getAllBounties()
  all.push(bounty)
  saveBounties(all)
  return bounty
}

/**
 * Claim an open bounty.
 * @param {string} id - Bounty ID
 * @param {string} claimerAddress - Claimer's Stellar public key
 */
export function claimBounty(id, claimerAddress) {
  const all = getAllBounties()
  const bounty = all.find((b) => b.id === id)
  if (!bounty) throw new Error('Bounty not found.')
  if (bounty.status !== 'open') throw new Error('Bounty is no longer available.')
  if (bounty.posterAddress === claimerAddress) {
    throw new Error('You cannot claim your own bounty.')
  }

  bounty.status = 'claimed'
  bounty.claimerAddress = claimerAddress
  bounty.claimedAt = Date.now()
  saveBounties(all)
  return bounty
}

/**
 * Submit proof/response for a claimed bounty.
 * @param {string} id - Bounty ID
 * @param {string} submissionText - The proof text
 */
export function submitProof(id, submissionText) {
  const all = getAllBounties()
  const bounty = all.find((b) => b.id === id)
  if (!bounty) throw new Error('Bounty not found.')
  if (bounty.status !== 'claimed') throw new Error('Bounty is not in claimed state.')

  bounty.submission = submissionText.trim()
  bounty.status = 'completed'
  bounty.completedAt = Date.now()
  saveBounties(all)
  return bounty
}

/**
 * Mark a bounty as paid after successful transaction.
 * @param {string} id - Bounty ID
 * @param {string} txHash - The Stellar transaction hash
 */
export function markPaid(id, txHash) {
  const all = getAllBounties()
  const bounty = all.find((b) => b.id === id)
  if (!bounty) throw new Error('Bounty not found.')

  bounty.status = 'paid'
  bounty.txHash = txHash
  saveBounties(all)
  return bounty
}

/**
 * Reject a claim — reset bounty back to open.
 * @param {string} id - Bounty ID
 */
export function rejectClaim(id) {
  const all = getAllBounties()
  const bounty = all.find((b) => b.id === id)
  if (!bounty) throw new Error('Bounty not found.')

  bounty.status = 'open'
  bounty.claimerAddress = null
  bounty.submission = null
  bounty.claimedAt = null
  bounty.completedAt = null
  saveBounties(all)
  return bounty
}

/**
 * Delete a bounty (only if open and by the poster).
 * @param {string} id - Bounty ID
 * @param {string} address - Requesting user's address
 */
export function deleteBounty(id, address) {
  const all = getAllBounties()
  const bounty = all.find((b) => b.id === id)
  if (!bounty) throw new Error('Bounty not found.')
  if (bounty.posterAddress !== address) throw new Error('Only the poster can delete this bounty.')
  if (bounty.status !== 'open') throw new Error('Can only delete open bounties.')

  const filtered = all.filter((b) => b.id !== id)
  saveBounties(filtered)
}

/** Get bounties posted by a specific address */
export function getMyBounties(address) {
  return getAllBounties().filter((b) => b.posterAddress === address)
}

/** Get bounties claimed by a specific address */
export function getMyClaims(address) {
  return getAllBounties().filter((b) => b.claimerAddress === address)
}

/**
 * Get aggregate stats for a user.
 * @param {string} address - User's Stellar public key
 */
export function getStats(address) {
  const all = getAllBounties()
  const myBounties = all.filter((b) => b.posterAddress === address)
  const myClaims = all.filter((b) => b.claimerAddress === address)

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

/** Get category config by ID */
export function getCategoryConfig(categoryId) {
  return CATEGORIES.find((c) => c.id === categoryId) || CATEGORIES[2]
}
