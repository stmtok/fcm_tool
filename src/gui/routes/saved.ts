import { Router, Request, Response } from 'express';
import { listSaved, loadSaved, saveSaved, deleteSaved } from '../../core/saved';
import type { FcmPayload } from '../../core/types';

const router = Router();

// GET /saved - 保存済み一覧取得
router.get('/', async (_req: Request, res: Response) => {
  try {
    const names = await listSaved();
    res.json({ names });
  } catch (e: unknown) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /saved/:name - 読み込み
router.get('/:name', async (req: Request, res: Response) => {
  const name = String(req.params.name);

  try {
    const data = await loadSaved(name);
    res.json(data);
  } catch (e: unknown) {
    const msg = (e as Error).message;
    const status = msg.includes('見つかりません') ? 404 : 400;
    res.status(status).json({ error: msg });
  }
});

// POST /saved - 保存
router.post('/', async (req: Request, res: Response) => {
  const { name, tokens, payload } = req.body as {
    name: unknown;
    tokens: unknown;
    payload: unknown;
  };

  if (!name || typeof name !== 'string') {
    res.status(400).json({ error: '保存名を指定してください' });
    return;
  }

  if (!Array.isArray(tokens) || tokens.length === 0) {
    res.status(400).json({ error: 'tokens が不正です' });
    return;
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    res.status(400).json({ error: 'payload が不正です' });
    return;
  }

  try {
    await saveSaved(name, { tokens: tokens as string[], payload: payload as FcmPayload });
    res.json({ message: `"${name}" として保存しました` });
  } catch (e: unknown) {
    const msg = (e as Error).message;
    const status = msg.includes('不正') ? 400 : 500;
    res.status(status).json({ error: msg });
  }
});

// DELETE /saved/:name - 削除
router.delete('/:name', async (req: Request, res: Response) => {
  const name = String(req.params.name);

  try {
    await deleteSaved(name);
    res.json({ message: `"${name}" を削除しました` });
  } catch (e: unknown) {
    const msg = (e as Error).message;
    const status = msg.includes('見つかりません') ? 404 : 400;
    res.status(status).json({ error: msg });
  }
});

export default router;
