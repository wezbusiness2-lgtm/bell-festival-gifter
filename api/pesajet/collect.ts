import { handleInitiateCollection } from '../../server/pesajetService.ts';
import { readJsonBody, sendJson, type ApiRequest, type ApiResponse } from '../../server/vercelHttp.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }
  const body = await readJsonBody(req);
  const result = await handleInitiateCollection(body);
  sendJson(res, result.status, result.body);
}
