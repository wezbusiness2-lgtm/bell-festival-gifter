import { handleGetObPayConfig } from '../../server/obpayService.ts';
import { sendJson, type ApiRequest, type ApiResponse } from '../../server/vercelHttp.ts';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }
  const result = handleGetObPayConfig();
  sendJson(res, result.status, result.body);
}
