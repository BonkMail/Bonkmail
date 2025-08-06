import type { NextApiRequest, NextApiResponse } from 'next'

const gateways = [
  'https://dweb.link/ipfs/',
  'https://ipfs.io/ipfs/',
  'https://cloudflare-ipfs.com/ipfs/',
  'https://gateway.pinata.cloud/ipfs/',
]

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const cid = req.query.cid as string
  if (!cid) return res.status(400).json({ error: 'Missing cid' })

  for (const gateway of gateways) {
    try {
      const response = await fetch(`${gateway}${cid}`)
      if (response.ok) {
        res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate')
        res.setHeader('Content-Type', 'application/json')
        const data = await response.text()
        res.status(200).send(data)
        return
      }
    } catch (e) {}
  }
  res.status(404).json({ error: 'CID not found on any gateway' })
}

