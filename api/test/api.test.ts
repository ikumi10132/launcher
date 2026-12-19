import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';

process.env.AWS_REGION = 'ap-southeast-2';
const { handler } = await import('../src/handler.js');
const { openUrl, safeTarget, validateTile, InputError } = await import('../src/logic.js');
import type { Layout, Tile } from '../src/types.js';

// ---- DynamoDB をメモリ上の簡易版に差し替える ----
type Item = Record<string, unknown> & { PK: string; SK: string };
const store = new Map<string, Item>();
const k = (key: { PK: unknown; SK: unknown }) => `${key.PK}|${key.SK}`;
const condFail = () => new ConditionalCheckFailedException({ message: 'x', $metadata: {} });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
(DynamoDBDocumentClient.prototype as any).send = async function (cmd: { constructor: { name: string }; input: any }) {
  const i = cmd.input;
  switch (cmd.constructor.name) {
    case 'GetCommand':
      return { Item: structuredClone(store.get(k(i.Key))) };
    case 'PutCommand': {
      const cur = store.get(k(i.Item));
      const c = i.ConditionExpression ?? '';
      if (c.includes('attribute_not_exists(PK)') && cur) throw condFail();
      if (c.includes('rev = :r') && cur?.rev !== i.ExpressionAttributeValues[':r']) throw condFail();
      store.set(k(i.Item), structuredClone(i.Item));
      return {};
    }
    default:
      throw new Error(`未対応: ${cmd.constructor.name}`);
  }
};

async function call<T>(routeKey: string, opts: { body?: unknown; groups?: string | null; sub?: string } = {}) {
  const res = (await handler({
    routeKey,
    headers: {},
    isBase64Encoded: false,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    requestContext: {
      http: { sourceIp: '203.0.113.1' },
      ...(opts.groups === null ? {} : { authorizer: { jwt: { claims: { sub: opts.sub ?? 'user-1', 'cognito:groups': opts.groups ?? '[app-launcher]' } } } }),
    },
  } as unknown as APIGatewayProxyEventV2)) as APIGatewayProxyStructuredResultV2;
  return { status: res.statusCode!, body: JSON.parse(res.body as string) as T };
}

const tile = (over: Partial<Tile> = {}): Tile => ({
  id: 't1',
  kind: 'site',
  name: 'サイト',
  target: 'https://example.com/',
  group: 'サイト',
  glyph: 'globe',
  color: 'blue',
  ...over,
});

beforeEach(() => store.clear());

test('開く先: javascript: などは使えない。サイトは https、アプリは xxx://', () => {
  assert.equal(safeTarget('site', ' https://example.com/a?b=1 '), 'https://example.com/a?b=1');
  assert.equal(safeTarget('app', 'exampleapp://open'), 'exampleapp://open');
  for (const bad of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:text/html,x', 'vbscript:x', 'file:///etc/passwd', 'blob:https://x/y']) {
    assert.throws(() => safeTarget('app', bad), InputError, bad);
    assert.throws(() => safeTarget('site', bad), InputError, bad);
  }
  assert.throws(() => safeTarget('site', 'exampleapp://open'), InputError);
  assert.throws(() => safeTarget('site', 'example.com'), InputError);
  assert.throws(() => safeTarget('site', 'https://exa mple.com'), InputError);
  assert.throws(() => safeTarget('shortcut', ''), InputError);
  assert.equal(safeTarget('shortcut', ' 開く ポイント '), '開く ポイント');
});

test('ショートカットは shortcuts:// の URL で開く (名前は URL 用に変換)', () => {
  assert.equal(openUrl({ kind: 'shortcut', target: 'ポイント&カード' }), `shortcuts://run-shortcut?name=${encodeURIComponent('ポイント&カード')}`);
  assert.equal(openUrl({ kind: 'site', target: 'https://example.com/' }), 'https://example.com/');
});

test('入力チェック: 知らない色・絵は既定の値にする。名前は 30 文字まで', () => {
  const t = validateTile({ ...tile(), color: 'rainbow', glyph: '<svg>', name: 'あ'.repeat(40) });
  assert.equal(t.color, 'green');
  assert.equal(t.glyph, 'letter');
  assert.equal(t.name.length, 30);
  assert.throws(() => validateTile({ ...tile(), id: '../x' }), InputError);
  assert.throws(() => validateTile({ ...tile(), kind: 'exe' }), InputError);
  assert.throws(() => validateTile({ ...tile(), name: ' ' }), InputError);
});

test('並べ方を保存して読む。rev が古いと 409 (ほかの端末の変更を上書きしない)', async () => {
  assert.deepEqual((await call<Layout>('GET /api/layout')).body, { tiles: [], rev: 0 });
  const saved = await call<Layout>('PUT /api/layout', { body: { tiles: [tile()], rev: 0 } });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.rev, 1);
  assert.equal((await call<Layout>('GET /api/layout')).body.tiles[0]!.name, 'サイト');

  const stale = await call<{ message: string }>('PUT /api/layout', { body: { tiles: [], rev: 0 } });
  assert.equal(stale.status, 409);
  assert.equal((await call<Layout>('PUT /api/layout', { body: { tiles: [], rev: 1 } })).body.rev, 2);
});

test('同じ id が 2 つ・201 個以上・rev なしは 400', async () => {
  assert.equal((await call('PUT /api/layout', { body: { tiles: [tile(), tile()], rev: 0 } })).status, 400);
  const many = Array.from({ length: 201 }, (_, i) => tile({ id: `t${i}` }));
  assert.equal((await call('PUT /api/layout', { body: { tiles: many, rev: 0 } })).status, 400);
  assert.equal((await call('PUT /api/layout', { body: { tiles: [] } })).status, 400);
  assert.equal((await call('PUT /api/layout', { body: { tiles: [tile({ target: 'javascript:alert(1)', kind: 'app' })], rev: 0 } })).status, 400);
});

test('並べ方は人ごとに別。グループにいない人は使えない', async () => {
  await call('PUT /api/layout', { body: { tiles: [tile()], rev: 0 }, sub: 'user-1' });
  assert.deepEqual((await call<Layout>('GET /api/layout', { sub: 'user-2' })).body.tiles, []);
  assert.equal((await call('GET /api/layout', { groups: '[app-kakeibo]' })).status, 403);
  assert.equal((await call('GET /api/layout', { groups: '[admin]' })).status, 200);
  assert.equal((await call('GET /api/layout', { groups: null })).status, 401);
});
