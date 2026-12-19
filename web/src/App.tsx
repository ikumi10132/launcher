import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Layout, Tile } from '../../api/src/types';
import { openUrl } from '../../api/src/logic';
import { api, ApiError, AuthError } from './api';
import { getConfig, loadConfig } from './config';
import { TileEditor } from './TileEditor';
import { TileIcon } from './glyphs';
import { initLog, logError, logView } from './wakalabo-log';
import { getAccessToken, handleRedirect, isLoggedIn, login, logout } from './wsso-client';

type Phase = { name: 'loading' } | { name: 'login' } | { name: 'ready' } | { name: 'error'; message: string };

// この端末に置くもの (すぐ表示するため・よく使う順のため)。ログアウトしたら消す
const CACHE_KEY = 'ln.layout';
const USAGE_KEY = 'ln.usage';
const SORT_KEY = 'ln.sort';

function readJson<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 保存できなくても動く */
  }
}

export function App() {
  const [phase, setPhase] = useState<Phase>({ name: 'loading' });

  useEffect(() => {
    (async () => {
      try {
        await loadConfig();
        handleRedirect();
        setPhase(isLoggedIn() ? { name: 'ready' } : { name: 'login' });
      } catch (e) {
        setPhase({ name: 'error', message: e instanceof Error ? e.message : String(e) });
      }
    })();
  }, []);

  if (phase.name === 'loading') return <div className="center muted">読み込み中…</div>;
  if (phase.name === 'error') {
    return (
      <div className="center">
        <p className="error-text">{phase.message}</p>
        <button className="btn" onClick={() => location.reload()}>再読み込み</button>
      </div>
    );
  }
  if (phase.name === 'login') {
    return (
      <div className="center">
        <img src="/icon.svg" alt="" width={72} height={72} />
        <h1 className="title">launcher</h1>
        <p className="muted">よく使うアプリとサイトを並べて、ワンタップで開く</p>
        <button className="btn btn-primary" onClick={() => login()}>W-SSO でログイン</button>
      </div>
    );
  }
  return <Launcher onAuthError={() => setPhase({ name: 'login' })} />;
}

/** 見出しごとにまとめる (見出しの順は、最初に出てきた順) */
function grouped(tiles: Tile[]): { group: string; tiles: Tile[] }[] {
  const out: { group: string; tiles: Tile[] }[] = [];
  for (const t of tiles) {
    let g = out.find((x) => x.group === t.group);
    if (!g) out.push((g = { group: t.group, tiles: [] }));
    g.tiles.push(t);
  }
  // 見出しなしを先頭に
  return out.sort((a, b) => (a.group ? 1 : 0) - (b.group ? 1 : 0));
}

function Launcher({ onAuthError }: { onAuthError: () => void }) {
  const [layout, setLayout] = useState<Layout | null>(() => readJson<Layout | null>(CACHE_KEY, null));
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<{ tile?: Tile } | null>(null);
  const [sort, setSort] = useState<'manual' | 'usage'>(() => (readJson<string>(SORT_KEY, 'manual') === 'usage' ? 'usage' : 'manual'));
  const [usage, setUsage] = useState<Record<string, number>>(() => readJson(USAGE_KEY, {}));
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback((m: string) => {
    setMessage(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(''), 4000);
  }, []);

  const fail = useCallback(
    (e: unknown) => {
      if (e instanceof AuthError) return onAuthError();
      logError(e);
      toast(e instanceof Error ? e.message : String(e));
    },
    [onAuthError, toast],
  );

  const apply = (l: Layout) => {
    setLayout(l);
    writeJson(CACHE_KEY, l);
  };

  const reload = useCallback(async () => {
    try {
      apply(await api.layout());
    } catch (e) {
      fail(e);
    }
  }, [fail]);

  useEffect(() => initLog({ url: getConfig().logUrl, app: 'launcher', getToken: getAccessToken }), []);
  useEffect(() => logView(editing ? '並べ替え' : 'ランチャー'), [editing]);
  useEffect(() => {
    void reload();
  }, [reload]);

  /** 一覧をまとめて保存する。ほかの端末で先に変えていたら読み込み直す */
  const save = async (tiles: Tile[]): Promise<boolean> => {
    if (!layout) return false;
    setSaving(true);
    try {
      apply(await api.save(tiles, layout.rev));
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        toast(e.message);
        await reload();
      } else fail(e);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const tiles = layout?.tiles ?? [];
  const groups = useMemo(() => [...new Set(tiles.map((t) => t.group).filter(Boolean))], [tiles]);
  const shown = useMemo(() => {
    if (sort === 'manual') return grouped(tiles);
    // よく使う順: 見出しはそのまま、見出しの中を開いた回数の多い順に
    return grouped(tiles).map((g) => ({ ...g, tiles: [...g.tiles].sort((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0)) }));
  }, [tiles, sort, usage]);

  const opened = (t: Tile) => {
    const next = { ...usage, [t.id]: (usage[t.id] ?? 0) + 1 };
    setUsage(next);
    writeJson(USAGE_KEY, next);
  };

  const move = (id: string, d: -1 | 1) => {
    const i = tiles.findIndex((t) => t.id === id);
    const j = i + d;
    if (i < 0 || j < 0 || j >= tiles.length) return;
    const next = [...tiles];
    [next[i], next[j]] = [next[j]!, next[i]!];
    void save(next);
  };

  const signOut = () => {
    for (const k of [CACHE_KEY, USAGE_KEY, SORT_KEY]) {
      try {
        localStorage.removeItem(k);
      } catch {
        /* 無視 */
      }
    }
    logout();
  };

  return (
    <div className="page">
      <header className="bar">
        <h1 className="title">launcher</h1>
        <div className="grow" />
        {!editing && (
          <button
            className="chip"
            onClick={() => {
              const s = sort === 'manual' ? 'usage' : 'manual';
              setSort(s);
              writeJson(SORT_KEY, s);
            }}
          >
            {sort === 'manual' ? '並べた順' : 'よく使う順'}
          </button>
        )}
        <button className={editing ? 'chip chip-on' : 'chip'} onClick={() => setEditing(!editing)}>
          {editing ? '完了' : '編集'}
        </button>
      </header>

      {!layout && <p className="center muted">読み込み中…</p>}

      {layout && !editing && tiles.length === 0 && (
        <div className="empty">
          <p>まだ何も並んでいません。</p>
          <p className="muted">ポイントアプリやよく見るサイトを登録すると、ここにアイコンが並びます。</p>
          <button className="btn btn-primary" onClick={() => setDialog({})}>アイコンを追加</button>
        </div>
      )}

      {layout && !editing &&
        shown.map((g) => (
          <section key={g.group || '_'} className="group">
            {g.group && <h2 className="group-title">{g.group}</h2>}
            <ul className="grid">
              {g.tiles.map((t) => (
                <li key={t.id}>
                  <a
                    className="tile"
                    href={openUrl(t)}
                    // サイトは Safari で開く (ホーム画面から開いたときも)。アプリは同じ画面から開く
                    {...(t.kind === 'site' && { target: '_blank', rel: 'noopener noreferrer' })}
                    onClick={() => opened(t)}
                  >
                    <TileIcon glyph={t.glyph} color={t.color} name={t.name} />
                    <span className="tile-name">{t.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}

      {layout && editing && (
        <div className="edit">
          <button className="btn btn-primary btn-wide" onClick={() => setDialog({})} disabled={saving}>
            ＋ アイコンを追加
          </button>
          <ul className="rows">
            {tiles.map((t, i) => (
              <li key={t.id} className="row">
                <TileIcon glyph={t.glyph} color={t.color} name={t.name} size={40} />
                <button className="row-main" onClick={() => setDialog({ tile: t })}>
                  <span className="row-name">{t.name}</span>
                  <span className="row-sub">{[t.group, kindLabel[t.kind]].filter(Boolean).join(' · ')}</span>
                </button>
                <button className="icon-btn" aria-label="上へ" disabled={saving || i === 0} onClick={() => move(t.id, -1)}>▲</button>
                <button className="icon-btn" aria-label="下へ" disabled={saving || i === tiles.length - 1} onClick={() => move(t.id, 1)}>▼</button>
              </li>
            ))}
          </ul>
          <p className="muted small">見出しの順は、その見出しのアイコンがいちばん上に出てくる順です。</p>
          <Help />
          <div className="footer">
            <a className="btn" href="https://apps.wakalabo.net">wakalabo のアプリ一覧</a>
            <button className="btn" onClick={signOut}>ログアウト</button>
          </div>
        </div>
      )}

      {dialog && (
        <TileEditor
          tile={dialog.tile}
          groups={groups}
          saving={saving}
          onClose={() => setDialog(null)}
          onSave={async (t) => {
            const exists = tiles.some((x) => x.id === t.id);
            const ok = await save(exists ? tiles.map((x) => (x.id === t.id ? t : x)) : [...tiles, t]);
            if (ok) setDialog(null);
          }}
          onDelete={
            dialog.tile &&
            (async () => {
              const id = dialog.tile!.id;
              if (await save(tiles.filter((x) => x.id !== id))) setDialog(null);
            })
          }
        />
      )}

      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </div>
  );
}

export const kindLabel: Record<Tile['kind'], string> = { site: 'サイト', app: 'アプリ', shortcut: 'ショートカット' };

function Help() {
  return (
    <details className="help">
      <summary>アプリを開くには</summary>
      <p>
        Web のページからは、iPhone に入っているアプリの一覧は見られません。アプリは次のどちらかで開きます。
      </p>
      <ol>
        <li>
          <b>ショートカット (いちばん確実)</b>: 「ショートカット」アプリで新しいショートカットを作り、「App を開く」を追加して開きたいアプリを選びます。
          名前 (例「ポイント1」) を付けて保存し、ここでは種類を「ショートカット」にして同じ名前を入れます。
          開くときに一瞬ショートカット アプリが出てから、目的のアプリが開きます。
        </li>
        <li>
          <b>アプリの URL</b>: アプリが「xxxx://」の形の URL に対応していれば、種類を「アプリ」にして入れます。
          ショートカットを通さないので速く開きます。初めて開くときに「開きますか？」と聞かれることがあります。
        </li>
      </ol>
      <p>
        お店の Web サイトの URL (https://) を開くと、アプリが入っていればアプリが開くこともあります。そのときは種類を「サイト」のままにします。
      </p>
      <p>ホーム画面に置くには、Safari の共有ボタン →「ホーム画面に追加」。</p>
    </details>
  );
}
