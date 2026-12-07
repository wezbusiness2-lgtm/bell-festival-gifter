import { handleGetObPayConfig, handleObPayWebhook } from '../../server/obpayService.ts';
import { readRawBody, sendJson, type ApiRequest, type ApiResponse } from '../../server/vercelHttp.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'GET') {
    const status = handleGetObPayConfig();
    sendJson(res, status.status, {
      ...status.body,
      endpoint: '/api/obpay/webhook',
      accepts: 'POST',
    });
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }
  const rawBody = await readRawBody(req);
  const rawSig = req.headers['x-obpay-signature'];
  const signature = Array.isArray(rawSig) ? rawSig[0] : rawSig;
  const result = await handleObPayWebhook(rawBody, signature);
  sendJson(res, result.status, result.body);
}
