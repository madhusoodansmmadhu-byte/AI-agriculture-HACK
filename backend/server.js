import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { api } from './routes/api.js';
import { RequestError } from './services/validation.js';

const app = express();
const frontend = fileURLToPath(new URL('../frontend/', import.meta.url));
const port = Number(process.env.PORT || 3000);
app.disable('x-powered-by');
app.set('json escape', true);
app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'same-origin');
  res.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  next();
});
app.use('/api', express.json({ limit: '1mb' }), api);
app.use(express.static(frontend, { dotfiles: 'deny', index: 'index.html' }));
const common = ['profile-setup', 'dashboard', 'market-prices', 'profile'];
const screens = {
  farmer: [...common, 'sell-vegetables', 'my-listings', 'received-bids', 'buyer-requirements', 'agri-ai'],
  buyer: [...common, 'browse-listings', 'post-requirement', 'my-requirements', 'my-bids', 'purchase-history']
};
const routes = ['/role-selection.html', '/market-prices.html', ...Object.entries(screens).flatMap(([role, pages]) => pages.map(p => '/' + role + '/' + p + '.html'))];
app.get(routes, (_req, res) => res.sendFile(path.join(frontend, 'index.html')));
app.use((_req, res) => res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Record not found.' } }));
app.use((err, _req, res, _next) => {
  let status = err instanceof RequestError ? err.status : (err.status || 500);
  if (status < 400 || status > 599) status = 500;
  const message = err instanceof RequestError ? err.message : status === 400 ? 'Malformed JSON.' :
    status === 413 ? 'Request is too large.' : 'Unable to process this request.';
  if (status === 500) console.error(err);
  res.status(status).json({ success: false, error: { code: err.code || (status === 500 ? 'SERVER_ERROR' : 'INVALID_REQUEST'), message } });
});
const server = app.listen(port, () => console.log('AI Agriculture running at http://localhost:' + server.address().port));
server.on('error', err => { console.error('AI Agriculture could not start:', err.message); process.exitCode = 1; });
