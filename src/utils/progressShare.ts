import type { BookmarkItem, DatasetConfigItem } from '../types';

const SHARE_BASE_URL = 'https://ss1.xrea.com/pleasecov.g2.xrea.com/cefr-a2b/dist/';
export const LEGACY_ADVANCED_EXTRA_KEY = 'm1';
const ADVANCED_EXTRA_DATASETS = ['master1Extra', 'master2Extra'] as const;
const DATASET_SHARE_ORDER = ['u2', 'u2Extra', 'standard', 'extra', LEGACY_ADVANCED_EXTRA_KEY, 'master1', 'master2'] as const;
const ACTIVE_DATASET_SHARE_ORDER = DATASET_SHARE_ORDER.map(resolveProgressDatasetKey).concat(ADVANCED_EXTRA_DATASETS[1]);

const BINARY_MAGIC_0 = 0x43; // 'C'
const BINARY_MAGIC_1 = 0x41; // 'A'
const BINARY_VERSION = 1;
const BACKUP_APP_ID = 'cefr-a2b';
const BACKUP_VERSION = 1;

export interface ProgressSnapshot {
  activeDataset: string;
  completedByDataset: Record<string, number[]>;
  bookmarksByDataset?: Record<string, BookmarkItem[]>;
}

export interface DecodedImportData {
  source: 'qr' | 'backup';
  activeDataset: string;
  completedByDataset: Record<string, number[]>;
  bookmarksByDataset?: Record<string, BookmarkItem[]>;
  totalCompletedCount: number;
  totalBookmarkCount: number;
}

function bytesToBase64(bytes: Uint8Array, urlSafe = false): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary);
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

function base64ToBytes(base64: string): Uint8Array {
  let normalized = base64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  if (pad !== 0) {
    normalized += '='.repeat(4 - pad);
  }
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function flattenDatasetIds(dataset: DatasetConfigItem): number[] {
  const ids: number[] = [];
  for (const cat of dataset.data) {
    for (const item of cat.items) {
      ids.push(item.id);
    }
  }
  return ids;
}

export function resolveProgressDatasetKey(key: string): string {
  return key === LEGACY_ADVANCED_EXTRA_KEY ? ADVANCED_EXTRA_DATASETS[0] : key;
}

export function isAdvancedExtraDataset(key: string): boolean {
  return ADVANCED_EXTRA_DATASETS.some((datasetKey) => datasetKey === key);
}

export function filterItemsByQuestionId<T>(
  items: T[],
  dataset: DatasetConfigItem,
  getId: (item: T) => number | string | undefined
): T[] {
  const ids = new Set(flattenDatasetIds(dataset).map(String));
  return items.filter((item) => ids.has(String(getId(item))));
}

function getCompactLayout(datasets: Record<string, DatasetConfigItem>, enabledMask = 0xff) {
  const entries: Array<{ key: string; ids: number[]; bitOffset: number }> = [];
  let byteLength = 5;
  let datasetMask = 0;

  DATASET_SHARE_ORDER.forEach((key, bitIndex) => {
    const mask = 1 << bitIndex;
    if ((enabledMask & mask) === 0) return;

    // 分割した追加問題は旧 m1 と同じビット列を使い、旧QRコードも読み込めるようにする。
    const keys = key === LEGACY_ADVANCED_EXTRA_KEY ? ADVANCED_EXTRA_DATASETS : [key];
    let bitOffset = byteLength * 8;
    for (const datasetKey of keys) {
      const dataset = datasets[datasetKey];
      if (!dataset) continue;
      const ids = flattenDatasetIds(dataset);
      entries.push({ key: datasetKey, ids, bitOffset });
      bitOffset += ids.length;
      datasetMask |= mask;
    }
    byteLength = Math.ceil(bitOffset / 8);
  });

  return { entries, byteLength, datasetMask };
}

function isCompactBinary(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === BINARY_MAGIC_0 &&
    bytes[1] === BINARY_MAGIC_1 &&
    bytes[2] === BINARY_VERSION
  );
}

function countTotalCompleted(completedByDataset: Record<string, number[]>): number {
  return Object.values(completedByDataset).reduce((sum, ids) => sum + ids.length, 0);
}

function countTotalBookmarks(bookmarksByDataset?: Record<string, BookmarkItem[]>): number {
  if (!bookmarksByDataset) return 0;
  return Object.values(bookmarksByDataset).reduce((sum, list) => sum + list.length, 0);
}

/**
 * 全データセットのクリア進捗を 1問=1bit のコンパクトバイナリへ変換し Base64 文字列を返す。
 */
export function encodeCompactProgress(
  snapshot: ProgressSnapshot,
  datasets: Record<string, DatasetConfigItem>
): string {
  const { entries, byteLength, datasetMask } = getCompactLayout(datasets);
  const bytes = new Uint8Array(byteLength);
  const activeIdx = ACTIVE_DATASET_SHARE_ORDER.indexOf(snapshot.activeDataset);

  bytes[0] = BINARY_MAGIC_0;
  bytes[1] = BINARY_MAGIC_1;
  bytes[2] = BINARY_VERSION;
  bytes[3] = activeIdx >= 0 ? activeIdx : 0xff;
  bytes[4] = datasetMask;

  for (const entry of entries) {
    const completedSet = new Set(snapshot.completedByDataset[entry.key] || []);
    for (let i = 0; i < entry.ids.length; i++) {
      if (completedSet.has(entry.ids[i])) {
        const position = entry.bitOffset + i;
        bytes[position >> 3] |= 1 << (position & 7);
      }
    }
  }

  return bytesToBase64(bytes, true);
}

function decodeCompactProgress(
  bytes: Uint8Array,
  datasets: Record<string, DatasetConfigItem>,
  fallbackDatasetKey = 'standard'
): DecodedImportData | null {
  if (!isCompactBinary(bytes)) return null;

  const activeIdx = bytes[3];
  const datasetMask = bytes[4];
  const activeCandidate = ACTIVE_DATASET_SHARE_ORDER[activeIdx];
  const activeDataset =
    activeCandidate && datasets[activeCandidate] ? activeCandidate : fallbackDatasetKey;

  const { entries, byteLength } = getCompactLayout(datasets, datasetMask);
  if (bytes.length !== byteLength) {
    return null;
  }

  const completedByDataset: Record<string, number[]> = {};
  for (const entry of entries) {
    const completed: number[] = [];
    for (let i = 0; i < entry.ids.length; i++) {
      const position = entry.bitOffset + i;
      if ((bytes[position >> 3] & (1 << (position & 7))) !== 0) {
        completed.push(entry.ids[i]);
      }
    }
    completedByDataset[entry.key] = completed;
  }

  return {
    source: 'qr',
    activeDataset,
    completedByDataset,
    totalCompletedCount: countTotalCompleted(completedByDataset),
    totalBookmarkCount: 0,
  };
}

/**
 * 全データセットの進捗＋Q&Aブックマークを Gzip 圧縮 JSON の Base64 文字列としてエクスポートする。
 */
export async function exportProgressText(snapshot: ProgressSnapshot): Promise<string> {
  const payload = {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    activeDataset: snapshot.activeDataset,
    completedByDataset: snapshot.completedByDataset,
    bookmarksByDataset: snapshot.bookmarksByDataset ?? {},
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  const stream = new Blob([jsonBytes]).stream().pipeThrough(new CompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  return bytesToBase64(new Uint8Array(buffer));
}

function extractImportTokenFromInput(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';

  const match = trimmed.match(/(?:^|[#?&])import=([^&#]+)/);
  if (match && match[1]) {
    return decodeURIComponent(match[1]).replace(/\s+/g, '');
  }
  return trimmed.replace(/\s+/g, '');
}

function sanitizeCompletedIds(
  raw: unknown,
  datasets: Record<string, DatasetConfigItem>
): Record<string, number[]> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const sanitized: Record<string, number[]> = {};

  for (const [key, dataset] of Object.entries(datasets)) {
    const validIds = new Set(flattenDatasetIds(dataset));
    const list = record[key] ?? (isAdvancedExtraDataset(key) ? record[LEGACY_ADVANCED_EXTRA_KEY] : undefined);
    if (Array.isArray(list)) {
      const unique = new Set<number>();
      for (const id of list) {
        if (typeof id === 'number' && Number.isInteger(id) && validIds.has(id)) {
          unique.add(id);
        }
      }
      sanitized[key] = [...unique];
    } else {
      sanitized[key] = [];
    }
  }
  return sanitized;
}

function isValidBookmarkItem(item: unknown): item is BookmarkItem {
  if (!item || typeof item !== 'object') return false;
  const b = item as Record<string, unknown>;
  return (
    typeof b.id === 'string' &&
    (typeof b.questionId === 'number' || typeof b.questionId === 'string') &&
    typeof b.userQuestion === 'string' &&
    typeof b.aiAnswer === 'string'
  );
}

function sanitizeBookmarks(
  raw: unknown,
  datasets: Record<string, DatasetConfigItem>
): Record<string, BookmarkItem[]> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  const sanitized: Record<string, BookmarkItem[]> = {};

  const legacy = record[LEGACY_ADVANCED_EXTRA_KEY];
  const legacyBookmarks = Array.isArray(legacy) ? legacy.filter(isValidBookmarkItem) : [];
  for (const [key, dataset] of Object.entries(datasets)) {
    const list = record[key];
    if (Array.isArray(list)) {
      sanitized[key] = list.filter(isValidBookmarkItem);
    } else {
      sanitized[key] = isAdvancedExtraDataset(key)
        ? filterItemsByQuestionId(legacyBookmarks, dataset, (bookmark) => bookmark.questionId)
        : [];
    }
  }
  return sanitized;
}

/**
 * 進捗コード（allowUrl: true 時は URL ハッシュ・クエリも対象）をデコードする。
 */
export async function decodeImportedProgress(
  rawInput: string,
  datasets: Record<string, DatasetConfigItem>,
  fallbackDatasetKey = 'standard',
  options: { allowUrl?: boolean } = {}
): Promise<DecodedImportData> {
  const token = options.allowUrl
    ? extractImportTokenFromInput(rawInput)
    : rawInput.trim().replace(/\s+/g, '');
  if (!token) {
    throw new Error('進捗コードが入力されていません。');
  }

  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(token);
  } catch {
    throw new Error('進捗コードの形式が正しくありません。');
  }

  if (isCompactBinary(bytes)) {
    const compactData = decodeCompactProgress(bytes, datasets, fallbackDatasetKey);
    if (!compactData) {
      throw new Error('QRコードのデータが破損しているか、問題セットと一致しません。');
    }
    return compactData;
  }

  // Gzip マジックナンバー (0x1f, 0x8b) を確認
  if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    throw new Error('対応していない進捗コードです。');
  }

  let parsed: unknown;
  try {
    // Copy into an ArrayBuffer-backed view for strict DOM BlobPart compatibility
    const gzipCopy = new Uint8Array(bytes);
    const stream = new Blob([gzipCopy]).stream().pipeThrough(new DecompressionStream('gzip'));
    const jsonString = await new Response(stream).text();
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error('進捗コードの解凍に失敗しました。');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('進捗データが不正です。');
  }

  const data = parsed as Record<string, unknown>;
  if (data.app !== BACKUP_APP_ID) {
    throw new Error('このアプリの進捗コードではありません。');
  }

  const completedByDataset = sanitizeCompletedIds(data.completedByDataset, datasets);
  if (!completedByDataset) {
    throw new Error('進捗データが含まれていません。');
  }

  const activeCandidate = typeof data.activeDataset === 'string' ? resolveProgressDatasetKey(data.activeDataset) : '';
  const activeDataset = datasets[activeCandidate] ? activeCandidate : fallbackDatasetKey;
  const bookmarksByDataset = sanitizeBookmarks(data.bookmarksByDataset, datasets);

  return {
    source: 'backup',
    activeDataset,
    completedByDataset,
    bookmarksByDataset,
    totalCompletedCount: countTotalCompleted(completedByDataset),
    totalBookmarkCount: countTotalBookmarks(bookmarksByDataset),
  };
}

export function buildShareUrl(compactBase64: string, baseUrl = SHARE_BASE_URL): string {
  return `${baseUrl}#import=${encodeURIComponent(compactBase64)}`;
}

export async function copyTextToClipboard(
  text: string,
  promptLabel = 'コピーに失敗しました。以下のコードを選択してコピーしてください:'
): Promise<'copied' | 'prompted'> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      // Fallback for iOS Safari / non-HTTPS contexts
    }
  }

  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    textArea.style.top = '0px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    textArea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textArea);
    if (ok) return 'copied';
  } catch {
    // Fall through to manual prompt
  }

  window.prompt(promptLabel, text);
  return 'prompted';
}
