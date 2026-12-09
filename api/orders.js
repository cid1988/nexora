const configuredRepo = require('../config.json').api.githubRepo;

// Public checkout endpoint: it can only append a newly-created order. It never
// exposes the GitHub token or allows a caller to replace the orders file.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { repo, branch = 'main', order } = req.body || {};
  if (repo !== configuredRepo || !order || !order.id) return res.status(400).json({ error: 'Invalid order.' });
  const token = process.env.GITHUB_TOKEN || process.env.githubToken;
  if (!token) return res.status(500).json({ error: 'GITHUB_TOKEN is not set in Vercel.' });
  const headers = { Authorization: `token ${token}`, Accept: 'application/vnd.github.v3+json', 'Content-Type': 'application/json' };
  const url = `https://api.github.com/repos/${repo}/contents/orders.json`;
  try {
    const current = await fetch(url, { headers });
    let orders = [], sha;
    if (current.ok) { const data = await current.json(); sha = data.sha; orders = JSON.parse(Buffer.from(data.content, 'base64').toString()); }
    orders.unshift(order);
    const payload = { message: sha ? `New order ${order.id} via checkout` : 'Create orders.json', content: Buffer.from(JSON.stringify(orders, null, 2)).toString('base64'), branch };
    if (sha) payload.sha = sha;
    const saved = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(payload) });
    return res.status(saved.status).json(await saved.json());
  } catch { return res.status(502).json({ error: 'Could not save the order.' }); }
};
