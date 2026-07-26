// src/lib/stellar.js
//
// All wallet + network logic for BountyQuest.
// Network: Stellar TESTNET only.

import {
  isConnected,
  setAllowed,
  getAddress,
  signTransaction,
} from '@stellar/freighter-api'
import {
  Horizon,
  TransactionBuilder,
  Networks,
  Operation,
  Asset,
  BASE_FEE,
} from '@stellar/stellar-sdk'

export const HORIZON_TESTNET_URL = 'https://horizon-testnet.stellar.org'
export const FRIENDBOT_URL = 'https://friendbot.stellar.org'

const server = new Horizon.Server(HORIZON_TESTNET_URL)

/**
 * Checks whether the Freighter browser extension is installed.
 */
export async function checkFreighterInstalled() {
  try {
    const result = await isConnected()
    return !result.error && result.isConnected !== undefined
  } catch {
    return false
  }
}

/**
 * Connects to Freighter: requests permission if not already granted,
 * then returns the active public key (address).
 */
export async function connectWallet() {
  const installed = await checkFreighterInstalled()
  if (!installed) {
    throw new Error(
      'Freighter wallet not found. Install the Freighter browser extension and refresh the page.'
    )
  }

  const access = await setAllowed()
  if (access.error) throw new Error(access.error)
  if (!access.isAllowed) {
    throw new Error('Permission to connect was denied in Freighter.')
  }

  const addressResult = await getAddress()
  if (addressResult.error) throw new Error(addressResult.error)

  return addressResult.address
}

/**
 * "Disconnect" — Freighter has no app-side disconnect API, so we just
 * clear local app state. The user must revoke access from inside Freighter.
 */
export function disconnectWallet() {
  return true
}

/**
 * Fetches the XLM balance for a given public key on testnet.
 * Returns "0" for unfunded accounts so the UI can prompt Friendbot funding.
 */
export async function fetchXlmBalance(publicKey) {
  try {
    const account = await server.loadAccount(publicKey)
    const native = account.balances.find((b) => b.asset_type === 'native')
    return native ? native.balance : '0'
  } catch (err) {
    if (err?.response?.status === 404) {
      // Account not yet funded on testnet
      return '0'
    }
    throw err
  }
}

/**
 * Funds a testnet account using Friendbot.
 * Only works on TESTNET for accounts that don't exist yet.
 */
export async function fundWithFriendbot(publicKey) {
  const res = await fetch(
    `${FRIENDBOT_URL}?addr=${encodeURIComponent(publicKey)}`
  )
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Friendbot funding failed: ${body || res.statusText}`)
  }
  return res.json()
}

/**
 * Builds, signs (via Freighter), and submits a single XLM payment
 * from sender to recipient — used to pay out bounty rewards.
 *
 * @param {string} senderPublicKey - The bounty poster's public key
 * @param {string} recipientAddress - The bounty claimer's public key
 * @param {string} amount - XLM amount as a string (e.g. "10")
 * @returns {Promise<{hash: string, ledger: number}>}
 */
export async function sendRewardPayment(senderPublicKey, recipientAddress, amount) {
  if (!recipientAddress) throw new Error('Recipient address is required.')
  if (!amount || parseFloat(amount) <= 0) throw new Error('Amount must be greater than 0.')

  const sourceAccount = await server.loadAccount(senderPublicKey)

  const transaction = new TransactionBuilder(sourceAccount, {
    fee: String(BASE_FEE),
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.payment({
        destination: recipientAddress,
        asset: Asset.native(),
        amount: String(amount),
      })
    )
    .setTimeout(60)
    .build()

  const xdr = transaction.toXDR()

  const signResult = await signTransaction(xdr, {
    networkPassphrase: Networks.TESTNET,
  })
  if (signResult.error) throw new Error(signResult.error)

  const signedTx = TransactionBuilder.fromXDR(
    signResult.signedTxXdr,
    Networks.TESTNET
  )
  const submitResult = await server.submitTransaction(signedTx)

  return { hash: submitResult.hash, ledger: submitResult.ledger }
}

/**
 * Quick validity check for a Stellar public key (G... address).
 */
export function isValidStellarAddress(address) {
  return typeof address === 'string' && /^G[A-Z0-9]{55}$/.test(address.trim())
}
