import { useEffect, useState, type FormEvent } from 'react';
import type { Tile, TileKind } from '../../api/src/types';
import { openUrl, validateTile } from '../../api/src/logic';
import { COLORS, GLYPHS, TileIcon } from './glyphs';

const newId = () => {
  const a = new Uint8Array(9);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
};

const KIND_HELP: Record<TileKind, { label: string; placeholder: string; hint: string }> = {
  site: { label: 'サイトの URL', placeholder: 'https://', hint: 'Safari で開きます' },
  app: { label: 'アプリの URL', placeholder: 'xxxx://', hint: 'アプリが対応している「xxxx://」の形の URL' },
  shortcut: { label: 'ショートカットの名前', placeholder: 'ショートカット アプリでつけた名前', hint: '「ショートカット」アプリで作った名前と同じにします' },
};

interface Props {
  tile?: Tile;
  groups: string[];
  saving: boolean;
  onClose: () => void;
  onSave: (t: Tile) => void;
  onDelete?: () => void;
}

export function TileEditor({ tile, groups, saving, onClose, onSave, onDelete }: Props) {
  const [t, setT] = useState<Tile>(
    () => tile ?? { id: newId(), kind: 'site', name: '', target: '', group: groups[0] ?? '', glyph: 'globe', color: 'green' },
  );
  const [error, setError] = useState('');
  const set = <K extends keyof Tile>(k: K, v: Tile[K]) => {
    setT((cur) => ({ ...cur, [k]: v }));
    setError('');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  /** 入力を確かめる (API と同じチェック)。だめなら null */
  const checked = (): Tile | null => {
    try {
      return validateTile(t);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const ok = checked();
    if (ok) onSave(ok);
  };

  const tryOpen = () => {
    const ok = checked();
    if (!ok) return;
    if (ok.kind === 'site') window.open(openUrl(ok), '_blank', 'noopener,noreferrer');
    else location.href = openUrl(ok);
  };

  const help = KIND_HELP[t.kind];
  return (
    <div className="scrim" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={submit} role="dialog" aria-label={tile ? 'アイコンを直す' : 'アイコンを追加'}>
        <div className="sheet-head">
          <TileIcon glyph={t.glyph} color={t.color} name={t.name || '?'} size={52} />
          <h2 className="sheet-title">{tile ? 'アイコンを直す' : 'アイコンを追加'}</h2>
        </div>

        <div className="seg" role="radiogroup" aria-label="開き方">
          {(['site', 'app', 'shortcut'] as const).map((k) => (
            <button
              type="button"
              key={k}
              role="radio"
              aria-checked={t.kind === k}
              className={t.kind === k ? 'seg-on' : ''}
              onClick={() => set('kind', k)}
            >
              {k === 'site' ? 'サイト' : k === 'app' ? 'アプリ' : 'ショートカット'}
            </button>
          ))}
        </div>

        <label className="field">
          <span>名前</span>
          <input value={t.name} maxLength={30} onChange={(e) => set('name', e.target.value)} placeholder="ホーム画面に出す名前" />
        </label>
        <label className="field">
          <span>{help.label}</span>
          <input
            value={t.target}
            onChange={(e) => set('target', e.target.value)}
            placeholder={help.placeholder}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            inputMode={t.kind === 'shortcut' ? 'text' : 'url'}
          />
          <small>{help.hint}</small>
        </label>
        <label className="field">
          <span>見出し</span>
          <input value={t.group} maxLength={20} list="ln-groups" onChange={(e) => set('group', e.target.value)} placeholder="例 ポイント・買い物・サイト (なしでも可)" />
          <datalist id="ln-groups">
            {groups.map((g) => (
              <option key={g} value={g} />
            ))}
          </datalist>
        </label>

        <div className="field">
          <span>絵</span>
          <div className="picker">
            <button type="button" className={t.glyph === 'letter' ? 'pick pick-on' : 'pick'} onClick={() => set('glyph', 'letter')} title="名前の 1 文字目">
              <TileIcon glyph="letter" color={t.color} name={t.name || 'あ'} size={40} />
            </button>
            {Object.entries(GLYPHS).map(([k, [label]]) => (
              <button type="button" key={k} className={t.glyph === k ? 'pick pick-on' : 'pick'} onClick={() => set('glyph', k)} title={label} aria-label={label}>
                <TileIcon glyph={k} color={t.color} name="" size={40} />
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>色</span>
          <div className="colors">
            {Object.entries(COLORS).map(([k, hex]) => (
              <button
                type="button"
                key={k}
                className={t.color === k ? 'color color-on' : 'color'}
                style={{ background: hex }}
                onClick={() => set('color', k)}
                aria-label={k}
              />
            ))}
          </div>
        </div>

        {error && <p className="error-text">{error}</p>}

        <div className="sheet-actions">
          {onDelete && (
            <button type="button" className="btn btn-danger" disabled={saving} onClick={() => confirm(`「${tile?.name}」を消しますか？`) && onDelete()}>
              消す
            </button>
          )}
          <div className="grow" />
          <button type="button" className="btn" onClick={tryOpen}>
            試しに開く
          </button>
          <button type="button" className="btn" onClick={onClose}>
            やめる
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </form>
    </div>
  );
}
