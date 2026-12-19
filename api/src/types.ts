// 画面と API で共有する型 (web からも読み込む)

/** 開き方: site = Web サイト (https)、app = アプリの URL スキーム (例 xxxx://)、shortcut = iPhone のショートカットの名前 */
export type TileKind = 'site' | 'app' | 'shortcut';

export interface Tile {
  /** 英数字 1〜32 文字 (画面で作る) */
  id: string;
  kind: TileKind;
  name: string;
  /** site / app: 開く URL。shortcut: ショートカットの名前 */
  target: string;
  /** 見出し (例 ポイント・買い物・サイト)。空ならグループなし */
  group: string;
  /** アイコンの絵 (web/src/glyphs.ts の名前)。'letter' なら名前の 1 文字目 */
  glyph: string;
  /** 線の色 (COLORS の名前) */
  color: string;
}

export interface Layout {
  tiles: Tile[];
  /** 保存するたびに 1 増える。ほかの端末で先に保存していたら 409 にする (上書きしないため) */
  rev: number;
}
