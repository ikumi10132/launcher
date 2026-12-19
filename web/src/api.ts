import type { Layout, Tile } from '../../api/src/types';
import { getConfig } from './config';
import { getAccessToken } from './wsso-client';

export class AuthError extends Error {}
/** status: 409 (ほかの端末で先に保存) などを見分けるため */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = await getAccessToken();
  if (!token) throw new AuthError('ログインが必要です');
  const res = await fetch(`${getConfig().apiUrl}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { message?: string };
  if (res.status === 401) throw new AuthError('ログインの有効期限が切れました');
  if (!res.ok) throw new ApiError(res.status, data.message ?? `エラーが発生しました (${res.status})`);
  return data;
}

export const api = {
  layout: () => request<Layout>('GET', '/layout'),
  save: (tiles: Tile[], rev: number) => request<Layout>('PUT', '/layout', { tiles, rev }),
};
