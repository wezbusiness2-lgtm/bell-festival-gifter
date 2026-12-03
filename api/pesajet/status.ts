import { handleCheckStatus } from '../../server/pesajetService.ts';
import { getQueryParam, sendJson, type ApiRequest, type ApiResponse } from '../../server/vercelHttp.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }
  const transactionId = getQueryParam(req, 'transactionId');
  const result = await handleCheckStatus(transactionId);
  sendJson(res, result.status, result.body);
}
