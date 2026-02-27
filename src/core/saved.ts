import path from 'path';
import fs from 'fs-extra';
import type { SavedConfig } from './types';

const DEFAULT_SAVED_DIR = path.resolve(process.cwd(), 'saved');

/**
 * 保存名をサニタイズし、パストラバーサルを防止する
 * @throws 不正な文字が含まれる場合
 */
export function sanitizeName(name: string): string {
  const trimmed = name.trim();

  if (!trimmed) {
    throw new Error('名前を指定してください');
  }
  if (trimmed.includes('..')) {
    throw new Error('不正な文字が含まれています: ".."');
  }
  if (trimmed.includes('/') || trimmed.includes('\\')) {
    throw new Error('パス区切り文字は使用できません');
  }
  if (trimmed.includes('\0')) {
    throw new Error('不正な文字が含まれています');
  }

  return trimmed;
}

/**
 * savedDir 内の有効なパスかを検証する
 * @throws パス外への参照の場合
 */
function resolveAndValidate(name: string, savedDir: string): string {
  const sanitized = sanitizeName(name);
  const resolved = path.resolve(savedDir, `${sanitized}.json`);
  const base = path.resolve(savedDir) + path.sep;

  if (!resolved.startsWith(base)) {
    throw new Error('不正なパスです');
  }

  return resolved;
}

/**
 * 保存済み設定の名前一覧を取得する（アルファベット順）
 */
export async function listSaved(savedDir = DEFAULT_SAVED_DIR): Promise<string[]> {
  await fs.ensureDir(savedDir);
  const files = await fs.readdir(savedDir);
  return files
    .filter((f) => f.endsWith('.json'))
    .map((f) => path.basename(f, '.json'))
    .sort();
}

/**
 * 保存済み設定を読み込む
 * @throws ファイルが存在しない場合
 */
export async function loadSaved(name: string, savedDir = DEFAULT_SAVED_DIR): Promise<SavedConfig> {
  const filePath = resolveAndValidate(name, savedDir);

  if (!(await fs.pathExists(filePath))) {
    throw new Error(`保存名 "${name}" が見つかりません`);
  }

  return fs.readJson(filePath) as Promise<SavedConfig>;
}

/**
 * 送信設定を保存する（上書き可）
 */
export async function saveSaved(
  name: string,
  config: SavedConfig,
  savedDir = DEFAULT_SAVED_DIR,
): Promise<void> {
  await fs.ensureDir(savedDir);
  const filePath = resolveAndValidate(name, savedDir);
  await fs.writeJson(filePath, config, { spaces: 2 });
}

/**
 * 保存済み設定を削除する
 * @throws ファイルが存在しない場合
 */
export async function deleteSaved(name: string, savedDir = DEFAULT_SAVED_DIR): Promise<void> {
  const filePath = resolveAndValidate(name, savedDir);

  if (!(await fs.pathExists(filePath))) {
    throw new Error(`保存名 "${name}" が見つかりません`);
  }

  await fs.remove(filePath);
}
