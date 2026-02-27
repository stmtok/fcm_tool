import type { Message } from 'firebase-admin/messaging';

/**
 * FCM ペイロード型
 * firebase-admin の Message から tokens/token/topic/condition を除いた型
 */
export type FcmPayload = Omit<Message, 'token' | 'topic' | 'condition'>;

/**
 * 保存済み送信設定（tokens + payload のセット）
 */
export interface SavedConfig {
  tokens: string[];
  payload: FcmPayload;
}

/**
 * 個別トークンの送信結果
 */
export interface TokenResult {
  token: string;
  success: boolean;
  errorCode?: string;
}

/**
 * sendFcm() の全体結果
 */
export interface SendResult {
  totalTokens: number;
  successCount: number;
  failureCount: number;
  failedTokens: TokenResult[];
  dryRun: boolean;
}
