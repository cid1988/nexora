const { isAdmin } = require('./admin-session');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!isAdmin(req)) return res.status(401).json({ error: 'Admin session required' });
  const key = process.env.IMGBB_KEY || process.env.imgbbKey;
  if (!key) return res.status(500).json({ error: 'IMGBB_KEY is not set in Vercel.' });
  try {
    const response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': req.headers['content-type'] }, body: req, duplex: 'half',
    });
    const data = await response.json();
    return res.status(response.status).json(data);
  } catch { return res.status(502).json({ error: 'Could not reach ImgBB.' }); }
};

module.exports.config = { api: { bodyParser: false } };
