import * as admin from 'firebase-admin';
import type { FcmPayload, SendResult, TokenResult } from './types';

const FCM_CHUNK_SIZE = 500;

/**
 * Firebase Admin SDK を冪等に初期化する
 * すでに初期化済みの場合は既存のアプリを返す
 */
export function initializeFirebase(): admin.app.App {
  if (admin.apps.length > 0) {
    return admin.app();
  }

  const app = admin.initializeApp();
  return app;
}

/**
 * トークン配列を FCM_CHUNK_SIZE 件ずつのチャンクに分割する（純粋関数）
 */
export function chunkTokens(tokens: string[]): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < tokens.length; i += FCM_CHUNK_SIZE) {
    chunks.push(tokens.slice(i, i + FCM_CHUNK_SIZE));
  }
  return chunks;
}

/**
 * 単一チャンクを FCM マルチキャスト送信する
 */
async function sendChunk(
  chunk: string[],
  payload: FcmPayload,
): Promise<{ successCount: number; failureCount: number; results: TokenResult[] }> {
  const message = { ...payload, tokens: chunk };
  const response = await admin.messaging().sendEachForMulticast(message);

  const results: TokenResult[] = response.responses.map((r, i) => ({
    token: chunk[i],
    success: r.success,
    errorCode: r.error?.code,
  }));

  return {
    successCount: response.successCount,
    failureCount: response.failureCount,
    results,
  };
}

/**
 * トークンリスト全体に対して FCM マルチキャスト送信を行う
 * 500件超の場合は自動的にチャンキングして順次送信する
 *
 * @param tokens 送信先デバイストークンの配列
 * @param payload FCMペイロード（tokens フィールドを含まない）
 * @param dryRun true の場合は実際の送信を行わない
 */
export async function sendFcm(
  tokens: string[],
  payload: FcmPayload,
  dryRun = false,
): Promise<SendResult> {
  const chunks = chunkTokens(tokens);

  const result: SendResult = {
    totalTokens: tokens.length,
    successCount: 0,
    failureCount: 0,
    failedTokens: [],
    dryRun,
  };

  if (dryRun) {
    console.log(`[DryRun] ${chunks.length} チャンク、計 ${tokens.length} 件`);
    console.log('ペイロード:', JSON.stringify(payload, null, 2));
    return result;
  }

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];

    if (chunks.length > 1) {
      console.log(`送信中: チャンク ${i + 1}/${chunks.length} (${chunk.length} 件)`);
    }

    const chunkResult = await sendChunk(chunk, payload);
    result.successCount += chunkResult.successCount;
    result.failureCount += chunkResult.failureCount;

    for (const r of chunkResult.results) {
      if (!r.success) {
        result.failedTokens.push(r);
      }
    }
  }

  return result;
}
