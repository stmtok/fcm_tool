import express from 'express';
import path from 'path';
import { initializeFirebase } from '../core/fcm';
import sendRouter from './routes/send';
import savedRouter from './routes/saved';

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.resolve(__dirname, '../../gui/public')));

app.use('/send', sendRouter);
app.use('/saved', savedRouter);

try {
  initializeFirebase();
  console.log('Firebase Admin SDK を初期化しました。');
} catch (e: unknown) {
  console.error(
    'エラー: Firebase Admin SDK の初期化に失敗しました。\nGOOGLE_APPLICATION_CREDENTIALS 環境変数を確認してください。',
  );
  console.error((e as Error).message);
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`FCM Tool GUI: http://localhost:${PORT}`);
  console.log('Ctrl+C でサーバーを停止します。');
});

export default app;
