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
  Account,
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
    const res = await fetch(`${HORIZON_TESTNET_URL}/accounts/${publicKey}?_t=${Date.now()}`)
    if (!res.ok) {
      if (res.status === 404) return '0'
      throw new Error(`Failed to load account: ${res.statusText}`)
    }
    const account = await res.json()
    const native = account.balances.find((b) => b.asset_type === 'native')
    return native ? native.balance : '0'
  } catch (err) {
    if (err?.message?.includes('404')) return '0'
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
 * Uses cache-busting Horizon sequence fetch to guarantee sequence synchronization.
 *
 * @param {string} senderPublicKey - The bounty poster's public key
 * @param {string} recipientAddress - The bounty claimer's public key
 * @param {string} amount - XLM amount as a string (e.g. "10")
 * @param {boolean} isRetry - Whether this is an automatic sequence retry
 * @returns {Promise<{hash: string, ledger: number}>}
 */
export async function sendRewardPayment(senderPublicKey, recipientAddress, amount, isRetry = false) {
  if (!recipientAddress) throw new Error('Recipient address is required.')
  const amountNum = parseFloat(amount)
  if (!amount || amountNum <= 0) throw new Error('Amount must be greater than 0.')

  // Verify active account in Freighter extension popup matches senderPublicKey
  const activeFreighter = await getAddress()
  if (!activeFreighter.error && activeFreighter.address && activeFreighter.address !== senderPublicKey) {
    const shortPoster = `${senderPublicKey.slice(0, 6)}…${senderPublicKey.slice(-6)}`
    const shortActive = `${activeFreighter.address.slice(0, 6)}…${activeFreighter.address.slice(-6)}`
    throw new Error(
      `Freighter Wallet Account Mismatch!\nCurrently active in Freighter: ${shortActive}\nBounty Poster Address: ${shortPoster}\n\nPlease open your Freighter extension popup and switch to ${shortPoster} to sign this reward payment.`
    )
  }

  // Cache-busting fetch of latest source account sequence directly from Horizon
  const accRes = await fetch(`${HORIZON_TESTNET_URL}/accounts/${senderPublicKey}?_t=${Date.now()}`)
  if (!accRes.ok) {
    throw new Error(`Failed to load sender account from Horizon (${accRes.status}). Check network connection.`)
  }
  const accData = await accRes.json()
  const sourceAccount = new Account(senderPublicKey, accData.sequence)

  // Check if destination account exists on ledger
  let recipientExists = true
  try {
    const recRes = await fetch(`${HORIZON_TESTNET_URL}/accounts/${recipientAddress}?_t=${Date.now()}`)
    if (!recRes.ok && recRes.status === 404) {
      recipientExists = false
    }
  } catch {
    recipientExists = false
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

    const rawOpsStr = opCodes.length ? `[${opCodes.join(', ')}]` : ''
    const rawTxStr = txCode ? `[${txCode}]` : ''

    // Automatic sequence retry with cache-busting
    if (txCode === 'tx_bad_seq' && !isRetry) {
      console.warn('tx_bad_seq detected. Retrying transaction with fresh cache-busted sequence number...')
      return await sendRewardPayment(senderPublicKey, recipientAddress, amount, true)
    }

    if (txCode === 'tx_bad_auth') {
      throw new Error('Wallet Signature Mismatch (tx_bad_auth): Your Freighter active wallet signature did not match the bounty poster address.')
    }
    if (opCodes.includes('op_underfunded') || txCode === 'tx_insufficient_balance') {
      throw new Error(`Insufficient XLM Balance ${rawOpsStr}: Sender wallet does not have enough XLM to cover ${amountNum} XLM + Stellar minimum account reserve (1.5 XLM). Please fund your wallet via Friendbot.`)
    }
    if (opCodes.includes('op_low_reserve')) {
      throw new Error(`Low Wallet Reserve ${rawOpsStr}: Sending ${amountNum} XLM would drop your wallet balance below Stellar's required 1.5 XLM base reserve.`)
    }
    if (opCodes.includes('op_no_destination')) {
      throw new Error(`Unfunded Destination Account ${rawOpsStr}: Recipient account does not exist on testnet yet. Fund recipient via Friendbot or send at least 1.0 XLM.`)
    }

    throw new Error(`Stellar Horizon Error ${rawTxStr} ${rawOpsStr}: ${err?.response?.data?.detail || err.message || 'Transaction submission failed.'}`)
  }
}

/**
 * Quick validity check for a Stellar public key (G... address).
 */
export function isValidStellarAddress(address) {
  return typeof address === 'string' && /^G[A-Z0-9]{55}$/.test(address.trim())
}
