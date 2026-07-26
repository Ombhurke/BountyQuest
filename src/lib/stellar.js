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
  const amountNum = parseFloat(amount)
  if (!amount || amountNum <= 0) throw new Error('Amount must be greater than 0.')

  // Check active account in Freighter extension popup matches senderPublicKey
  const activeFreighter = await getAddress()
  if (!activeFreighter.error && activeFreighter.address && activeFreighter.address !== senderPublicKey) {
    const shortPoster = `${senderPublicKey.slice(0, 6)}…${senderPublicKey.slice(-6)}`
    const shortActive = `${activeFreighter.address.slice(0, 6)}…${activeFreighter.address.slice(-6)}`
    throw new Error(
      `Freighter Wallet Account Mismatch!\nCurrently active in Freighter: ${shortActive}\nBounty Poster Address: ${shortPoster}\n\nPlease open the Freighter extension popup and switch to ${shortPoster} to sign this reward payment.`
    )
  }

  // Load latest source account state (sequence number) from Horizon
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

  // Stellar ledger requirement: creating a new account requires at least 1 XLM base reserve
  if (!recipientExists && amountNum < 1) {
    throw new Error('Sending to an unfunded testnet account requires a minimum reward of at least 1 XLM to fund the account on Stellar.')
  }

  // Choose payment vs createAccount operation
  const paymentOp = recipientExists
    ? Operation.payment({
        destination: recipientAddress,
        asset: Asset.native(),
        amount: String(amountNum),
      })
    : Operation.createAccount({
        destination: recipientAddress,
        startingBalance: String(amountNum),
      })

  const transaction = new TransactionBuilder(sourceAccount, {
    fee: String(BASE_FEE),
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(paymentOp)
    .setTimeout(180)
    .build()

  const xdr = transaction.toXDR()

  let signResult
  try {
    signResult = await signTransaction(xdr, {
      networkPassphrase: Networks.TESTNET,
    })
  } catch (signErr) {
    throw new Error(`Freighter Signing Error: ${signErr.message || 'Signature request was rejected in wallet.'}`)
  }

  if (!signResult || signResult.error || !signResult.signedTxXdr) {
    throw new Error(signResult?.error || 'Transaction signing was cancelled or rejected in Freighter.')
  }

  const signedTx = TransactionBuilder.fromXDR(
    signResult.signedTxXdr,
    Networks.TESTNET
  )

  try {
    const submitResult = await server.submitTransaction(signedTx)
    return { hash: submitResult.hash, ledger: submitResult.ledger }
  } catch (err) {
    console.error('Stellar Horizon Submission Error:', err?.response?.data || err)

    const resultCodes = err?.response?.data?.extras?.result_codes || {}
    const opCodes = resultCodes.operations || []
    const txCode = resultCodes.transaction

    if (txCode === 'tx_bad_auth') {
      throw new Error('Transaction Authorization Failed (tx_bad_auth): Your Freighter active wallet signature did not match the bounty poster address.')
    }
    if (txCode === 'tx_bad_seq') {
      throw new Error('Transaction sequence out of sync. Please click Send Reward again to retry.')
    }
    if (opCodes.includes('op_no_destination')) {
      throw new Error('Recipient account is not activated on Stellar testnet. Fund recipient with Friendbot first or send at least 1 XLM.')
    }
    if (opCodes.includes('op_underfunded') || txCode === 'tx_insufficient_balance') {
      throw new Error('Insufficient XLM balance. Remember Stellar requires keeping a 1-2 XLM minimum reserve in your wallet.')
    }
    if (opCodes.includes('op_low_reserve')) {
      throw new Error('Sending this amount would drop your balance below Stellar minimum account reserve.')
    }
    if (opCodes.includes('op_already_exists')) {
      throw new Error('Recipient account already exists on testnet.')
    }

    const detailStr = opCodes.length ? opCodes.join(', ') : (txCode || err.message || 'Unknown transaction error.')
    throw new Error(`Stellar Transaction Failed: ${detailStr}`)
  }
}

/**
 * Quick validity check for a Stellar public key (G... address).
 */
export function isValidStellarAddress(address) {
  return typeof address === 'string' && /^G[A-Z0-9]{55}$/.test(address.trim())
}
