import type { NextApiRequest, NextApiResponse } from 'next'

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const { cid } = req.query

  if (!cid || typeof cid !== "string") {
    res.status(400).json({ error: "CID is required" })
    return
  }

  const gateways = [
    `https://dweb.link/ipfs/${cid}`,
    `https://cloudflare-ipfs.com/ipfs/${cid}`,
    `https://ipfs.io/ipfs/${cid}`
  ]

  let lastError = null

  for (const url of gateways) {
    try {
      const response = await fetch(url)
      if (response.ok) {
        const contentType = response.headers.get("content-type") || "application/octet-stream"
        const data = await response.arrayBuffer()
        res.setHeader("Content-Type", contentType)
        res.setHeader("Cache-Control", "public, max-age=60")
        res.status(200).send(Buffer.from(data))
        return
      } else {
        lastError = `Status ${response.status} from ${url}`
      }
    } catch (e: any) {
      lastError = e.message
    }
  }

  res.status(502).json({ error: "Could not retrieve from any IPFS gateway", lastError })
}


