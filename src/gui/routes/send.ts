import { Router, Request, Response } from 'express';
import { sendFcm } from '../../core/fcm';
import type { FcmPayload } from '../../core/types';

const router = Router();

router.post('/', async (req: Request, res: Response) => {
  const { tokens, payload } = req.body as { tokens: unknown; payload: unknown };

  if (!Array.isArray(tokens) || tokens.length === 0) {
    res.status(400).json({ error: 'tokens が不正です（空でない配列を指定してください）' });
    return;
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    res.status(400).json({ error: 'payload が不正です（オブジェクトを指定してください）' });
    return;
  }

  try {
    const result = await sendFcm(tokens as string[], payload as FcmPayload);
    res.json(result);
  } catch (e: unknown) {
    console.error('FCM 送信エラー:', e);
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
