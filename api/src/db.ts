// DynamoDB (1 つのテーブル)。
// - 並べ方: PK = USER#<sub>, SK = LAYOUT (アイコンの一覧をまとめて 1 件。200 個でも 400KB に収まる)
import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { Layout, Tile } from './types.js';

const TABLE = process.env.TABLE_NAME ?? 'launcher';
const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });

export class ConflictError extends Error {}

const key = (sub: string) => ({ PK: `USER#${sub}`, SK: 'LAYOUT' });

export async function getLayout(sub: string): Promise<Layout> {
  const res = await doc.send(new GetCommand({ TableName: TABLE, Key: key(sub) }));
  return { tiles: (res.Item?.tiles as Tile[] | undefined) ?? [], rev: (res.Item?.rev as number | undefined) ?? 0 };
}

/** rev: 読んだときの番号。ほかの端末で先に保存していたら ConflictError */
export async function putLayout(sub: string, tiles: Tile[], rev: number): Promise<Layout> {
  const next = rev + 1;
  try {
    await doc.send(
      new PutCommand({
        TableName: TABLE,
        Item: { ...key(sub), tiles, rev: next, updatedAt: new Date().toISOString() },
        ...(rev === 0
          ? { ConditionExpression: 'attribute_not_exists(PK)' }
          : { ConditionExpression: 'rev = :r', ExpressionAttributeValues: { ':r': rev } }),
      }),
    );
  } catch (e) {
    if (e instanceof ConditionalCheckFailedException) throw new ConflictError('ほかの端末で先に変更されました。読み込み直してからやり直してください');
    throw e;
  }
  return { tiles, rev: next };
}
