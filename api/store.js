const { isAdmin } = require('./admin-session');
const configuredRepo = require('../config.json').api.githubRepo;

const token = () => process.env.GITHUB_TOKEN || process.env.githubToken;
const repoFrom = (req) => {
  const repo = (req.query.repo || (req.body || {}).repo || '').match(/^[\w.-]+\/[\w.-]+$/)?.[0];
  return repo === configuredRepo ? repo : null;
};
const allowed = new Set(['products.json', 'orders.json']);
const headers = () => ({ Authorization: `token ${token()}`, Accept: 'application/vnd.github.v3+json', 'Content-Type': 'application/json' });
async function github(req, path, options = {}) {
  const repo = repoFrom(req);
  if (!repo || !allowed.has(path)) throw new Error('Invalid repository or file.');
  return fetch(`https://api.github.com/repos/${repo}/contents/${path}`, { headers: headers(), ...options });
}

module.exports = async (req, res) => {
  if (!token()) return res.status(500).json({ error: 'GITHUB_TOKEN is not set in Vercel.' });
  const file = req.query.file || (req.body || {}).file;
  if (!allowed.has(file)) return res.status(400).json({ error: 'Unsupported file.' });
  const adminOnly = file === 'orders.json' || req.method !== 'GET';
  if (adminOnly && !isAdmin(req)) return res.status(401).json({ error: 'Admin session required' });
  try {
    if (req.method === 'GET') {
      const response = await github(req, file);
      if (response.status === 404) return res.status(404).json({ error: 'Not found' });
      const data = await response.json();
      return res.status(response.status).json(data);
    }
    if (req.method === 'PUT') {
      const response = await github(req, file, { method: 'PUT', body: JSON.stringify(req.body.payload) });
      return res.status(response.status).json(await response.json());
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) { return res.status(502).json({ error: error.message || 'GitHub request failed.' }); }
};
