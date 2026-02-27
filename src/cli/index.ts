#!/usr/bin/env node
import { Command } from 'commander';
import * as fs from 'fs-extra';
import { initializeFirebase, sendFcm } from '../core/fcm';
import { loadSaved } from '../core/saved';
import type { FcmPayload, SendResult } from '../core/types';

const program = new Command();

program
  .name('fcm')
  .description('FCM テスト送信ツール')
  .version('2.0.0')
  .option('-t, --tokens <file>', '改行区切りのトークンファイルパス')
  .option('--tokens-str <tokens>', 'カンマ区切りのトークン文字列')
  .option('-p, --payload <file>', 'JSONペイロードファイルパス')
  .option('--payload-str <json>', 'JSONペイロード文字列')
  .option('-s, --saved <name>', '保存済み設定名（saved/ ディレクトリから読み込む）')
  .option('--dry-run', '実際の送信を行わないドライランモード', false)
  .option('-o, --output <file>', '失敗トークンを出力するJSONファイルパス');

program.action(async (options) => {
  const { tokens, tokensStr, payload, payloadStr, saved, dryRun, output } = options as {
    tokens?: string;
    tokensStr?: string;
    payload?: string;
    payloadStr?: string;
    saved?: string;
    dryRun: boolean;
    output?: string;
  };

  // --saved が指定された場合はファイルから読み込み
  if (saved) {
    if (tokens || tokensStr || payload || payloadStr) {
      console.error('エラー: --saved と -t/-p は同時に指定できません。');
      process.exit(1);
    }

    let savedConfig;
    try {
      savedConfig = await loadSaved(saved);
    } catch (e: unknown) {
      console.error(`エラー: 保存済み設定の読み込みに失敗しました。\n${(e as Error).message}`);
      process.exit(1);
    }

    await run(savedConfig.tokens, savedConfig.payload, dryRun, output);
    return;
  }

  // 通常モード: トークンとペイロードを個別に指定
  if (!tokens && !tokensStr) {
    console.error('エラー: -t または --tokens-str でトークンを指定してください。');
    program.help({ error: true });
  }

  if (!payload && !payloadStr) {
    console.error('エラー: -p または --payload-str でペイロードを指定してください。');
    program.help({ error: true });
  }

  // トークンの読み込み
  let targetTokens: string[] = [];

  if (tokens) {
    try {
      const content = await fs.readFile(tokens, 'utf8');
      targetTokens = content
        .split(/\r?\n/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      console.log(`トークンをファイル (${tokens}) から ${targetTokens.length} 件読み込みました。`);
    } catch {
      console.error(`エラー: トークンファイル (${tokens}) の読み込みに失敗しました。`);
      process.exit(1);
    }
  } else if (tokensStr) {
    targetTokens = tokensStr
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);
    console.log(`トークンを文字列から ${targetTokens.length} 件読み込みました。`);
  }

  if (targetTokens.length === 0) {
    console.error('エラー: 有効なデバイストークンが見つかりませんでした。');
    process.exit(1);
  }

  // ペイロードの読み込み
  let fcmPayload: FcmPayload;

  if (payload) {
    try {
      fcmPayload = await fs.readJson(payload);
      console.log(`ペイロードをファイル (${payload}) から読み込みました。`);
    } catch {
      console.error(`エラー: ペイロードファイル (${payload}) の読み込みまたはJSON解析に失敗しました。`);
      process.exit(1);
    }
  } else {
    try {
      fcmPayload = JSON.parse(payloadStr!) as FcmPayload;
      console.log('ペイロードを文字列からパースしました。');
    } catch {
      console.error('エラー: ペイロード文字列のJSON解析に失敗しました。');
      process.exit(1);
    }
  }

  await run(targetTokens, fcmPayload, dryRun, output);
});

async function run(
  tokens: string[],
  payload: FcmPayload,
  dryRun: boolean,
  outputFile?: string,
): Promise<void> {
  if (dryRun) {
    console.log('\ndry-run モードが有効です。通知は送信されません。');
  }

  // Firebase 初期化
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

  console.log(`\n宛先トークン数: ${tokens.length} 件`);

  let result: SendResult;
  try {
    result = await sendFcm(tokens, payload, dryRun);
  } catch (e: unknown) {
    console.error('\nFCM 送信に失敗しました:', (e as Error).message);
    process.exit(1);
  }

  if (dryRun) {
    console.log('\ndry-run: 認証・データ読み込み・ペイロードパースは正常に完了しました。');
    process.exit(0);
  }

  console.log(
    `\n送信完了: 成功 ${result.successCount} 件 / 失敗 ${result.failureCount} 件 (計 ${result.totalTokens} 件)`,
  );

  if (result.failureCount > 0) {
    console.log('\n失敗したトークン:');
    for (const t of result.failedTokens) {
      console.log(`  ${t.token.substring(0, 20)}... : ${t.errorCode ?? 'unknown'}`);
    }

    if (outputFile) {
      try {
        await fs.writeJson(outputFile, result.failedTokens, { spaces: 2 });
        console.log(`\n失敗トークンを ${outputFile} に保存しました。`);
      } catch {
        console.error(`警告: 失敗トークンのファイル書き出しに失敗しました (${outputFile})`);
      }
    }
  }

  process.exit(result.failureCount > 0 ? 1 : 0);
}

program.parse();
