import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { detectMessage } from '../server/scamDetector.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: join(__dirname, '.env') })
dotenv.config({ path: join(__dirname, '../server/.env') })

const app = express()
app.use(cors())
app.use(express.json())

app.post('/check-scam', async (req, res) => {
  try {
    const message = String(req.body?.message ?? req.body?.text ?? '').trim()
    if (!message) {
      return res.status(400).json({ error: 'Missing field: message' })
    }
    const result = await detectMessage(message)
    res.json(result)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Detection failed' })
  }
})

const PORT = Number(process.env.PORT || 5000)
app.listen(PORT, () => console.log(`Server running on port ${PORT}`))
