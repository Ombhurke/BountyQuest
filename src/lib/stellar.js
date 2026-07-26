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
 * "Disconnect" — Freighter app-side disconnect logic.
 */
export function disconnectWallet() {
  return true
}

/**
 * Fetches the XLM balance for a given public key on testnet.
 */
export async function fetchXlmBalance(publicKey) {
  try {
    const account = await server.loadAccount(publicKey)
    const native = account.balances.find((b) => b.asset_type === 'native')
    return native ? native.balance : '0'
  } catch (err) {
    if (err?.response?.status === 404) {
      return '0'
    }
    throw err
  }
}

/**
 * Funds a testnet account using Friendbot.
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
 * Builds, signs (via Freighter), and submits an XLM payment from sender to recipient.
 * Handles both existing accounts (via Operation.payment) and new unfunded testnet accounts (via Operation.createAccount).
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

  // Check if destination account exists on ledger
  let recipientExists = true
  try {
    await server.loadAccount(recipientAddress)
  } catch (err) {
    if (err?.response?.status === 404) {
      recipientExists = false
    }
  }

  // If destination account does not exist on-chain, create and fund it
  const paymentOp = recipientExists
    ? Operation.payment({
        destination: recipientAddress,
        asset: Asset.native(),
        amount: String(amount),
      })
    : Operation.createAccount({
        destination: recipientAddress,
        startingBalance: String(amount),
      })

  const transaction = new TransactionBuilder(sourceAccount, {
    fee: String(BASE_FEE),
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(paymentOp)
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

  try {
    const submitResult = await server.submitTransaction(signedTx)
    return { hash: submitResult.hash, ledger: submitResult.ledger }
  } catch (err) {
    // Human-readable Stellar Horizon error parsing
    const opCodes = err?.response?.data?.extras?.result_codes?.operations || []
    const txCode = err?.response?.data?.extras?.result_codes?.transaction

    if (opCodes.includes('op_no_destination')) {
      throw new Error('Recipient account is not activated on Stellar testnet. Try funding the recipient account first via Friendbot.')
    }
    if (opCodes.includes('op_underfunded') || txCode === 'tx_insufficient_balance') {
      throw new Error('Insufficient XLM balance. Remember Stellar requires keeping a minimum reserve balance (1-2 XLM).')
    }
    if (opCodes.includes('op_low_reserve')) {
      throw new Error('Sending this amount would drop your wallet balance below the required Stellar minimum reserve.')
    }
    if (opCodes.includes('op_already_exists')) {
      throw new Error('Recipient account already exists.')
    }

    const detailMsg = opCodes.length ? opCodes.join(', ') : (txCode || err.message || 'Transaction failed (400).')
    throw new Error(`Stellar Transaction Failed: ${detailMsg}`)
  }
}

/**
 * Quick validity check for a Stellar public key (G... address).
 */
export function isValidStellarAddress(address) {
  return typeof address === 'string' && /^G[A-Z0-9]{55}$/.test(address.trim())
}
