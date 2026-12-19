import type { Tile, TileKind } from './types.js';

export class InputError extends Error {}

export const MAX_TILES = 200;
export const KINDS: TileKind[] = ['site', 'app', 'shortcut'];
/** 線の色。画面 (web/src/glyphs.ts) と同じ名前 */
export const COLORS = ['green', 'teal', 'blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'gold', 'brown', 'gray'] as const;
const GLYPH_RE = /^[a-z][a-z0-9-]{0,23}$/;
const ID_RE = /^[A-Za-z0-9_-]{1,32}$/;

/**
 * 開いてよい URL か。画面のコードを動かせてしまう形 (javascript: など) は使えない。
 * site は https (http も可)、app は https 以外の「xxx://」の形 (アプリの URL スキーム)
 */
const BLOCKED_SCHEMES = ['javascript', 'data', 'vbscript', 'file', 'blob', 'about', 'filesystem'];
export function safeTarget(kind: TileKind, raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (kind === 'shortcut') {
    if (!s || s.length > 100 || /[\u0000-\u001f]/.test(s)) throw new InputError('ショートカットの名前を 100 文字以内で入れてください');
    return s;
  }
  if (!s || s.length > 2000 || /[\s\u0000-\u001f]/.test(s)) throw new InputError('URL を正しく入れてください (空白は使えません)');
  const m = s.match(/^([A-Za-z][A-Za-z0-9+.-]*):/);
  if (!m) throw new InputError(kind === 'site' ? 'URL は https:// から入れてください' : 'アプリの URL は「xxxx://」の形で入れてください');
  const scheme = m[1]!.toLowerCase();
  if (BLOCKED_SCHEMES.includes(scheme)) throw new InputError('この URL は使えません');
  if (kind === 'site') {
    if (scheme !== 'https' && scheme !== 'http') throw new InputError('サイトの URL は https:// から入れてください (アプリを開くときは種類を「アプリ」に)');
    try {
      new URL(s);
    } catch {
      throw new InputError('URL を正しく入れてください');
    }
  }
  return s;
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function validateTile(raw: unknown): Tile {
  if (!raw || typeof raw !== 'object') throw new InputError('アイコンの内容が正しくありません');
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' && ID_RE.test(r.id) ? r.id : '';
  if (!id) throw new InputError('アイコンの id が正しくありません');
  const kind = KINDS.includes(r.kind as TileKind) ? (r.kind as TileKind) : undefined;
  if (!kind) throw new InputError('開き方 (サイト・アプリ・ショートカット) を選んでください');
  const name = text(r.name, 30);
  if (!name) throw new InputError('名前を入れてください');
  return {
    id,
    kind,
    name,
    target: safeTarget(kind, r.target),
    group: text(r.group, 20),
    glyph: typeof r.glyph === 'string' && GLYPH_RE.test(r.glyph) ? r.glyph : 'letter',
    color: (COLORS as readonly string[]).includes(r.color as string) ? (r.color as string) : 'green',
  };
}

export function validateTiles(raw: unknown): Tile[] {
  if (!Array.isArray(raw)) throw new InputError('アイコンの一覧が正しくありません');
  if (raw.length > MAX_TILES) throw new InputError(`アイコンは ${MAX_TILES} 個までです`);
  const tiles = raw.map(validateTile);
  if (new Set(tiles.map((t) => t.id)).size !== tiles.length) throw new InputError('同じ id のアイコンがあります');
  return tiles;
}

/** 実際に開く URL (shortcut はショートカット アプリで実行する URL にする) */
export function openUrl(t: Pick<Tile, 'kind' | 'target'>): string {
  return t.kind === 'shortcut' ? `shortcuts://run-shortcut?name=${encodeURIComponent(t.target)}` : t.target;
}
