// アイコンの絵 (線だけ)。ほかのアプリのロゴは使わない (公開リポジトリなので)。
// 白い角丸の地に、選んだ色の線で描く (wakalabo のアプリのアイコンと同じ形)
import type { ReactNode } from 'react';

export const COLORS: Record<string, string> = {
  green: '#1e7f55',
  teal: '#2a9d8f',
  blue: '#2f5bd3',
  indigo: '#4b4fc4',
  purple: '#7b4bb8',
  pink: '#b8336f',
  red: '#d0453a',
  orange: '#e8742a',
  gold: '#b8862b',
  brown: '#8a5a3c',
  gray: '#5f6368',
};

/** 名前 → [選ぶときの説明, 絵] */
export const GLYPHS: Record<string, [string, ReactNode]> = {
  coin: ['ポイント', <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /></>],
  card: ['カード', <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18M7 15h3" /></>],
  wallet: ['財布', <><path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4zM4 7l11-3v3" /><circle cx="16" cy="13.5" r="1" /></>],
  yen: ['お金', <path d="M6 4l6 8 6-8M12 12v8M8 13h8M8 16.5h8" />],
  bank: ['銀行', <path d="M3 9l9-5 9 5zM5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" />],
  receipt: ['レシート', <path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5zM9 8h6M9 12h6" />],
  tag: ['セール', <><path d="M3 12V4h8l9 9-8 8z" /><circle cx="7.5" cy="7.5" r="1.5" /></>],
  percent: ['割引', <><path d="M19 5L5 19" /><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /></>],
  ticket: ['クーポン', <path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM14 6v2M14 11v2M14 16v2" />],
  cart: ['買い物', <><path d="M3 4h2l2.5 11h10l2-8H6.5" /><circle cx="9" cy="19" r="1.3" /><circle cx="17" cy="19" r="1.3" /></>],
  bag: ['お店', <path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2" />],
  gift: ['ギフト', <path d="M4 11h16v9H4zM3 8h18v3H3zM12 8v12M12 8c-1-3-5-3-5-1s3 1 5 1M12 8c1-3 5-3 5-1s-3 1-5 1" />],
  coffee: ['カフェ', <path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M9 3v3M12 3v3" />],
  food: ['ごはん', <path d="M7 3v18M5 3v5a2 2 0 0 0 4 0V3M17 21V3c-2 1-3.5 4-3.5 8H17" />],
  shirt: ['服', <path d="M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z" />],
  fuel: ['ガソリン', <path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h14M5 10h10M15 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3" />],
  medical: ['薬・病院', <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M12 8v8M8 12h8" /></>],
  train: ['電車', <><rect x="6" y="3" width="12" height="14" rx="3" /><path d="M6 11h12M8 21l2-3M16 21l-2-3" /></>],
  car: ['車', <><path d="M4 16v-3l2-5h12l2 5v3zM4 13h16" /><circle cx="7.5" cy="17" r="1.5" /><circle cx="16.5" cy="17" r="1.5" /></>],
  map: ['地図', <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />],
  pin: ['場所', <><path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z" /><circle cx="12" cy="10" r="2" /></>],
  home: ['家', <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />],
  calendar: ['予定', <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></>],
  mail: ['メール', <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 7l9 6 9-6" /></>],
  chat: ['連絡', <path d="M4 5h16v11H9l-5 4z" />],
  phone: ['電話', <><rect x="7" y="3" width="10" height="18" rx="2" /><path d="M11 18h2" /></>],
  globe: ['サイト', <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>],
  book: ['本', <path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12" />],
  music: ['音楽', <><path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></>],
  video: ['動画', <><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3z" /></>],
  camera: ['写真', <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>],
  game: ['ゲーム', <><path d="M7 8h10a4 4 0 0 1 4 4v1a3 3 0 0 1-5.5 1.6L14 13h-4l-1.5 1.6A3 3 0 0 1 3 13v-1a4 4 0 0 1 4-4zM8 10v3M6.5 11.5h3" /><circle cx="16" cy="11.5" r="0.8" /></>],
  heart: ['お気に入り', <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />],
  star: ['星', <path d="M12 3l2.8 5.8 6.2.8-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.8z" />],
};

/** アイコン (白い角丸 + 色の線)。glyph が 'letter' か知らない名前なら、名前の 1 文字目を書く */
export function TileIcon({ glyph, color, name, size = 60 }: { glyph: string; color: string; name: string; size?: number }) {
  const c = COLORS[color] ?? COLORS.green!;
  const g = GLYPHS[glyph];
  return (
    <svg className="tile-icon" width={size} height={size} viewBox="0 0 60 60" aria-hidden="true">
      <rect x="0.75" y="0.75" width="58.5" height="58.5" rx="14" fill="#ffffff" stroke="#e3e3e8" strokeWidth="1.5" />
      {g ? (
        <g transform="translate(14 14) scale(1.333)" fill="none" stroke={c} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          {g[1]}
        </g>
      ) : (
        <text x="30" y="31" textAnchor="middle" dominantBaseline="central" fill={c} fontSize="26" fontWeight="700">
          {Array.from(name.trim())[0] ?? '?'}
        </text>
      )}
    </svg>
  );
}
