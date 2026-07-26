// server.js
//
// Guaranteed Cross-Browser Sync Server for BountyQuest.
// Runs on http://localhost:3001 and persists bounties to bounties.json.

import express from 'express'
import cors from 'cors'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DATA_FILE = path.join(__dirname, 'bounties.json')

const app = express()
app.use(cors())
app.use(express.json())

// Ensure bounties.json exists
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify([]), 'utf8')
}

// Read bounties from file
function readBounties() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8')
    return JSON.parse(raw || '[]')
  } catch {
    return []
  }
}

// Write bounties to file
function saveBounties(bounties) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(bounties, null, 2), 'utf8')
}

// GET all bounties
app.get('/api/bounties', (req, res) => {
  res.json(readBounties())
});

// POST / PUT create or update bounty
app.post('/api/bounties', (req, res) => {
  const bounty = req.body
  if (!bounty || !bounty.id) {
    return res.status(400).json({ error: 'Bounty ID required' })
  }

  const bounties = readBounties()
  const index = bounties.findIndex((b) => b.id === bounty.id)
  if (index >= 0) {
    bounties[index] = { ...bounties[index], ...bounty }
  } else {
    bounties.unshift(bounty)
  }

  saveBounties(bounties)
  res.json({ success: true, bounty })
})

// DELETE bounty
app.delete('/api/bounties/:id', (req, res) => {
  const { id } = req.params
  let bounties = readBounties()
  bounties = bounties.filter((b) => b.id !== id)
  saveBounties(bounties)
  res.json({ success: true })
})

const PORT = 3001
app.listen(PORT, () => {
  console.log(`🚀 BountyQuest sync server running at http://localhost:${PORT}`)
})
