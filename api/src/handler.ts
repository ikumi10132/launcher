import type { APIGatewayProxyEventV2, APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import * as db from './db.js';
import { InputError, validateTiles } from './logic.js';

/** W-SSO のグループ。このグループの人 (と管理者) が使える。並べ方は人ごとに別 */
const APP_GROUP = 'app-launcher';

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const json = (statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 => ({
  statusCode,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body),
});

function parseBody(event: APIGatewayProxyEventV2): Record<string, unknown> {
  if (!event.body) return {};
  const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
  try {
    const v = JSON.parse(raw) as unknown;
    if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>;
  } catch {
    /* 下でエラーにする */
  }
  throw new HttpError(400, '本文は JSON オブジェクトで送ってください');
}

/** JWT の cognito:groups は ["a","b"] / "[a b]" / "[a, b]" などの形で届く */
export function groupsFromClaim(claim: unknown): string[] {
  if (Array.isArray(claim)) return claim.map(String);
  if (typeof claim !== 'string') return [];
  return claim
    .replace(/^\[|\]$/g, '')
    .split(/[\s,]+/)
    .map((s) => s.replace(/^"|"$/g, ''))
    .filter(Boolean);
}

async function route(event: APIGatewayProxyEventV2, sub: string): Promise<APIGatewayProxyStructuredResultV2> {
  switch (event.routeKey) {
    case 'GET /api/layout':
      return json(200, await db.getLayout(sub));
    case 'PUT /api/layout': {
      const body = parseBody(event);
      const tiles = validateTiles(body.tiles);
      const rev = typeof body.rev === 'number' && Number.isInteger(body.rev) && body.rev >= 0 ? body.rev : -1;
      if (rev < 0) throw new HttpError(400, 'rev が正しくありません');
      try {
        return json(200, await db.putLayout(sub, tiles, rev));
      } catch (e) {
        if (e instanceof db.ConflictError) throw new HttpError(409, e.message);
        throw e;
      }
    }
    default:
      throw new HttpError(404, '見つかりません');
  }
}

const publicMessage = (e: unknown) =>
  e instanceof Error && e.constructor === Error ? e.message : 'サーバーでエラーが発生しました。時間をおいてもう一度お試しください';

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    const claims = (event as APIGatewayProxyEventV2WithJWTAuthorizer).requestContext.authorizer?.jwt?.claims;
    const sub = typeof claims?.sub === 'string' ? claims.sub : '';
    if (!sub) throw new HttpError(401, 'ログインが必要です');
    const groups = groupsFromClaim(claims?.['cognito:groups']);
    if (!groups.includes('admin') && !groups.includes(APP_GROUP)) {
      throw new HttpError(403, 'launcher を使う権限がありません。管理者に app-launcher グループへの追加を頼んでください');
    }
    return await route(event, sub);
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { message: e.message });
    if (e instanceof InputError) return json(400, { message: e.message });
    console.error(e);
    return json(500, { message: publicMessage(e) });
  }
}
