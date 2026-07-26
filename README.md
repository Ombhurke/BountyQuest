# ⚡ BountyQuest — Micro-Task Reward dApp on Stellar

<div align="center">

  <h1>⚡ BountyQuest</h1>
  <p><strong>A gamified micro-freelance platform powered by the Stellar Testnet</strong></p>

  [![Network](https://img.shields.io/badge/Network-Stellar%20Testnet-4F9DFF?style=for-the-badge&logo=stellar)](https://horizon-testnet.stellar.org)
  [![Wallet](https://img.shields.io/badge/Wallet-Freighter-FFB100?style=for-the-badge)](https://www.freighter.app/)
  [![Framework](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite-61DAFB?style=for-the-badge&logo=react)](https://react.dev/)
  [![Styling](https://img.shields.io/badge/Styling-Tailwind%20CSS%203-38BDF8?style=for-the-badge&logo=tailwindcss)](https://tailwindcss.com/)
  [![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

</div>

---

## 📖 Overview

**BountyQuest** turns simple peer-to-peer Stellar transfers into an interactive, gamified micro-task platform. Think of it as a decentralized, micro-scale **Fiverr or Upwork on Stellar**. 

Users can post micro-tasks ("Bounties") with XLM rewards — such as *"Find me a funny dev meme"*, *"Answer this trivia question"*, or *"Write a quick regex snippet"*. Claimers perform the task, submit proof, and upon verification by the poster, receive an on-chain XLM payment directly into their Freighter wallet.

---

## 🖼️ Screenshots

> **Note**: Save your screenshot images inside the `screenshots/` directory before submitting.

### 1. Wallet Connected State
`screenshots/wallet-connected.png`
*(Screenshot showing your Freighter wallet connected in the top navigation bar with address badge and disconnect button)*

### 2. Balance & Bounty Board Displayed
`screenshots/balance-displayed.png`
*(Screenshot showing your XLM balance, user stats summary, category filter pills, and active bounties on the board)*

### 3. Successful Testnet Transaction
`screenshots/transaction-success.png`
*(Screenshot showing the green "Reward sent successfully!" confirmation state, transaction hash, and link to Stellar Expert)*

### 4. Transaction Result & Settled Bounty
`screenshots/transaction-result.png`
*(Screenshot showing the bounty card updated to "Paid ✅" state with transaction confirmation details)*

---

## 🛠️ Tech Stack & Architecture

### 🧰 Technology Breakdown

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend Framework** | React 18 + Vite 5 | Fast, component-driven UI with instant HMR |
| **Styling & Theme** | Tailwind CSS 3 (Cyberpunk Theme) | Glassmorphism, neon glows, responsive layouts |
| **Blockchain SDK** | `@stellar/stellar-sdk` (v13) | Transaction building, Horizon API interaction, XDR encoding |
| **Wallet Connector** | `@stellar/freighter-api` (v5) | Non-custodial wallet authorization & transaction signing |
| **Network Node** | Stellar Testnet Horizon (`https://horizon-testnet.stellar.org`) | Ledger queries and transaction submission |
| **Account Faucet** | Stellar Friendbot API | One-click instant testnet XLM account funding |
| **Data Storage** | Dexie.js (IndexedDB) + Express Sync Server | Client-side transactional database with real-time cross-browser sync |

---

## 🔄 How BountyQuest Works: The Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Poster as 👤 Bounty Poster
    actor Claimer as 🧑‍💻 Bounty Claimer
    participant App as ⚡ BountyQuest dApp
    participant Wallet as 🔑 Freighter Extension
    participant Network as 🪐 Stellar Testnet

    Poster->>App: 1. Post Bounty (Title, Description, Reward XLM)
    App->>App: Save to Database (Status: OPEN)
    Claimer->>App: 2. Claim Bounty
    App->>App: Update Status to CLAIMED
    Claimer->>App: 3. Submit Proof / Answer
    App->>App: Update Status to COMPLETED (Awaiting Review)
    Poster->>App: 4. Review Proof & Click "Send Reward"
    App->>Wallet: 5. Request Signature for XLM Payment
    Poster->>Wallet: 6. Approve & Sign Transaction in Extension
    Wallet->>Network: 7. Submit Signed XDR Transaction
    Network-->>App: 8. Transaction Confirmed (Hash & Ledger ID)
    App->>App: Update Status to PAID (Tx Hash Attached)
```

---

## 💡 Key Design & Transaction Mechanics

### 1. 🔑 Wallet Disconnection & Funds Safety
> **Q: What happens if a poster disconnects their wallet after creating a bounty?**
- **Funds remain safe in the poster's wallet.** Creating a bounty does *not* lock funds in an escrow or pull XLM out of the wallet immediately.
- If a claimer completes the task while the poster is disconnected, the bounty transitions to **"Awaiting Review"**. 
- To payout the reward, the poster **must reconnect their wallet** and explicitly authorize the transfer via Freighter. No transaction can pass without the wallet active and approved by the owner.

### 2. 🔍 Verification & Payment Confirmation
> **Q: Is the reward automatically transferred, or does the owner verify?**
- **Manual Review Required:** The bounty owner reviews the submitted proof text or link inside the dApp.
- If satisfied, the owner clicks **"💰 Send Reward"**, triggering a prompt in Freighter to approve and broadcast the XLM payment on-chain.
- If unsatisfied, the owner can click **"✕ Reject"**, which resets the bounty back to **OPEN** for other users to attempt.

### 3. 💾 Data Storage Model
> **Q: Is there a database backing this dApp?**
- Bounty metadata is stored in an offline **IndexedDB database** via [`bountyDb.js`](file:///c:/Users/ombhu/OneDrive/Desktop/Stellar/BountyQuest/src/lib/bountyDb.js) with a lightweight Express sync server [`server.js`](file:///c:/Users/ombhu/OneDrive/Desktop/Stellar/BountyQuest/server.js) for instant cross-browser updates.
- Settlements, wallet balances, and reward transfers happen **100% on-chain on the Stellar ledger**.

---

## 💻 Code Architecture

```
BountyQuest/
├── index.html                   # HTML entry with custom fonts & metadata
├── vite.config.js               # Vite config with globalThis polyfill for Stellar SDK
├── tailwind.config.js           # Custom cyberpunk color palette & glow utilities
├── server.js                    # Cross-browser real-time sync server (Port 3001)
├── bounties.json                # Local JSON persistence store
└── src/
    ├── main.jsx                 # React root entry
    ├── index.css                # Base CSS directives & custom scrollbars
    ├── App.jsx                  # Main application orchestrator & state manager
    ├── lib/
    │   ├── stellar.js           # Stellar SDK & Freighter API integration layer
    │   └── bountyDb.js          # Dexie IndexedDB + Server sync storage layer
    └── components/
        ├── WalletBar.jsx        # Top navigation bar with wallet status & balance
        ├── BountyCard.jsx       # Card displaying bounty status, category & reward
        ├── BountyDetail.jsx     # Full modal view with claim/submit/approve actions
        ├── CreateBountyModal.jsx# Form to post new micro-task bounties
        ├── CategoryFilter.jsx   # Filter pills for task categories
        ├── StatsBar.jsx         # User stats summary dashboard
        ├── TxResult.jsx         # Transaction feedback & Stellar Expert link
        └── EmptyState.jsx       # Fallback UI when no bounties are found
```

---

## 🚀 Quickstart & Local Setup

### Prerequisites
- **Node.js** v18+ installed on your system
- **[Freighter Wallet Extension](https://www.freighter.app/)** installed in your browser
- **Freighter Network Mode**: Set to **Testnet** (Open extension → Settings / Network switcher → select **Testnet**)

### Step-by-Step

1. **Clone the Repository**
   ```bash
   git clone https://github.com/<your-username>/bounty-quest.git
   cd BountyQuest
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Start Development Server**
   ```bash
   npm run dev
   ```
   Navigate to `http://localhost:5174` (or the URL printed by Vite).

4. **Fund Your Testnet Wallet**
   If your wallet balance reads `0 XLM`, click the **"Fund via Friendbot"** button directly in the navbar to receive free testnet XLM.

5. **Post & Claim Bounties**
   - Click **"⚡ Post a Bounty"** to create your first micro-task.
   - Switch wallets or claim open bounties on the board.
   - Submit proof and approve rewards with instant Stellar transaction settlement!

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.
