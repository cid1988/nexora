const crypto = require('crypto');

const cookieName = 'noovik_admin';
const secret = () => process.env.ADMIN_SESSION_SECRET || process.env.GITHUB_TOKEN || process.env.githubToken;
const sign = (value) => crypto.createHmac('sha256', secret()).update(value).digest('hex');
const same = (a, b) => {
  const left = Buffer.from(String(a)); const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

module.exports = (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let body = req.body || {};
  try { if (typeof body === 'string') body = JSON.parse(body || '{}'); } catch { body = {}; }
  const password = body.password;
  const configured = process.env.ADMIN_PASSWORD;
  if (!configured) return res.status(500).json({ error: 'ADMIN_PASSWORD is not set in Vercel.' });
  if (!secret()) return res.status(500).json({ error: 'ADMIN_SESSION_SECRET is not set in Vercel.' });
  if (!password || !same(password, configured)) {
    return res.status(401).json({ error: 'Invalid password' });
  }
  const value = Buffer.from(JSON.stringify({ exp: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  res.setHeader('Set-Cookie', `${cookieName}=${value}.${sign(value)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`);
  return res.status(204).end();
};

module.exports.isAdmin = (req) => {
  const match = (req.headers.cookie || '').match(/(?:^|;\s*)noovik_admin=([^;]+)/);
  if (!match || !secret()) return false;
  const [value, signature] = match[1].split('.');
  if (!value || !signature || !same(signature, sign(value))) return false;
  try { return JSON.parse(Buffer.from(value, 'base64url').toString()).exp > Date.now(); } catch { return false; }
};
