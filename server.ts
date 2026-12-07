import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  handleAdminSession,
  handleAutoWithdraw,
  handleCheckStatus,
  handleGetPesaJetConfig,
  handleInitiateCollection,
  handleSendPayout,
  handleWebhook,
} from './server/pesajetService.ts';
import {
  handleGetObPayConfig,
  handleObPayCollect,
  handleObPayWebhook,
} from './server/obpayService.ts';

const PORT = 3000;

async function startServer() {
  const app = express();

  // Raw body parser exclusively for PesaJet webhook signature verification
  app.post(
    '/api/pesajet/webhook',
    express.raw({ type: '*/*' }),
    async (req, res) => {
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body.toString('utf8')
        : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body ?? {});
      const rawSig = req.headers['x-webhook-signature'];
      const signature = Array.isArray(rawSig) ? rawSig[0] : rawSig;
      const result = await handleWebhook(rawBody, signature);
      res.status(result.status).json(result.body);
    }
  );

  // Raw body parser exclusively for ObPay webhook HMAC-SHA256 signature verification
  app.post(
    ['/api/obpay/webhook', '/obpay/webhook'],
    express.raw({ type: '*/*' }),
    async (req, res) => {
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body.toString('utf8')
        : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body ?? {});
      const rawSig = req.headers['x-obpay-signature'];
      const signature = Array.isArray(rawSig) ? rawSig[0] : rawSig;
      const result = await handleObPayWebhook(rawBody, signature);
      res.status(result.status).json(result.body);
    }
  );

  app.use(express.json({ limit: '1mb' }));

  app.get(['/api/obpay/webhook', '/obpay/webhook'], (_req, res) => {
    const result = handleGetObPayConfig();
    res.status(result.status).json({
      ...result.body,
      endpoint: '/api/obpay/webhook',
      accepts: 'POST',
    });
  });

  app.get('/api/obpay/config', (_req, res) => {
    const result = handleGetObPayConfig();
    res.status(result.status).json(result.body);
  });

  app.post('/api/obpay/collect', async (req, res) => {
    const result = await handleObPayCollect(req.body);
    res.status(result.status).json(result.body);
  });

  app.get('/api/pesajet/config', (_req, res) => {
    const result = handleGetPesaJetConfig();
    res.status(result.status).json(result.body);
  });

  app.post('/api/admin/session', async (req, res) => {
    const result = await handleAdminSession(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/pesajet/collect', async (req, res) => {
    const result = await handleInitiateCollection(req.body);
    res.status(result.status).json(result.body);
  });

  app.get('/api/pesajet/status', async (req, res) => {
    const txId = typeof req.query.transactionId === 'string' ? req.query.transactionId : undefined;
    const result = await handleCheckStatus(txId);
    res.status(result.status).json(result.body);
  });

  app.post('/api/pesajet/payout', async (req, res) => {
    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
    const result = await handleSendPayout(req.body, authHeader);
    res.status(result.status).json(result.body);
  });

  app.post('/api/pesajet/withdraw', async (req, res) => {
    const result = await handleAutoWithdraw(req.body);
    res.status(result.status).json(result.body);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
