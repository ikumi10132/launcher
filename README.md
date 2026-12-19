# wakalabo launcher

iPhone のアプリと Web サイトのアイコンを並べて、ワンタップで開くページです。ポイントアプリやよく見るサイトをまとめておく用途。

```
[iPhone] ─▶ CloudFront ─┬─▶ S3 (画面)
                        └─▶ /api/* ─▶ API Gateway ─▶ Lambda ─▶ DynamoDB (人ごとの並べ方)
W-SSO でログイン (apps.wakalabo.net)
```

## 使い方

1. https://launcher.wakalabo.net を Safari で開き、W-SSO でログイン
2. 「編集」→「＋ アイコンを追加」。種類・名前・開く先・見出し・絵・色を決めて保存
3. Safari の共有ボタン →「ホーム画面に追加」すると、アプリのように開ける

| 種類 | 開く先 | 開き方 |
|---|---|---|
| サイト | `https://...` | Safari で開く。お店のサイトの URL なら、アプリが入っていればアプリが開くこともある |
| アプリ | `xxxx://` (アプリの URL スキーム) | そのアプリを直接開く。アプリが対応しているときだけ |
| ショートカット | ショートカットの名前 | 「ショートカット」アプリで作った同じ名前のショートカットを実行する (いちばん確実) |

### アプリをショートカットで開く

Web のページからは、iPhone に入っているアプリの一覧は見られないため、アプリはショートカットを通して開きます。

1. 「ショートカット」アプリで ＋ → アクションの「App を開く」を追加し、開きたいアプリを選ぶ
2. 名前を付けて保存する (例「ポイント1」)
3. launcher で種類を「ショートカット」にして、同じ名前を入れる。「試しに開く」で確かめられる

開くときに一瞬ショートカット アプリが出てから、目的のアプリが開きます。

- 見出し (ポイント・買い物・サイトなど) ごとにまとまる。見出しの順は、編集の一覧でその見出しのアイコンがいちばん上に出てくる順
- 「並べた順 / よく使う順」で切り替え。開いた回数はその端末だけに残る
- 並べ方は人ごと (W-SSO のアカウントごと)。ほかの端末でも同じものが出る
- 使えるのは W-SSO の admin か app-launcher グループの人 (ダッシュボードの「ユーザー管理」で設定)

## デプロイ (CloudShell)

前提: wakalabo-apps (W-SSO・ログ) を先にデプロイしておく (shared/apps.ts に launcher を登録済み。app-launcher グループもそこで作られる)。

AWS コンソールの CloudShell に貼り付けます。

```bash
source ~/.nvm/nvm.sh && nvm use 22 >/dev/null \
  && cd /tmp && rm -rf launcher && git clone --depth 1 https://github.com/ikumi10132/launcher.git && cd launcher \
  && npm ci && npm run build && cd infra && npx cdk deploy Launcher --require-approval never
```

(`nvm: command not found` と出たら、先に `curl -so- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash && source ~/.nvm/nvm.sh && nvm install 22`)

### 独自ドメイン (launcher.wakalabo.net)

1. 証明書を us-east-1 で作る (CloudFront の証明書は us-east-1 だけ):
   `aws acm request-certificate --region us-east-1 --domain-name launcher.wakalabo.net --validation-method DNS --tags Key=app,Value=launcher`
2. 確認用の CNAME をお名前.com の DNS に入れ、ISSUED になったら ARN を `infra/cdk.json` の context (`domainName`・`certificateArn`) に書いてデプロイ
3. お名前.com の DNS に CNAME を追加: ホスト名 `launcher` → `Launcher.CloudFrontDomain` の値

## 開発

```bash
npm ci
npm run typecheck
npm test      # API のテスト (DynamoDB はメモリ上の簡易版に差し替え)
npm run dev   # http://localhost:5173 (web/public/config.json が必要)
```

localhost:5173 からの API の呼び出しは本番では許可していません。開発するときだけ `cdk deploy` に `-c localDev=true` を付けてデプロイしてください。

## 費用

- DynamoDB はオンデマンド (1 人 1 件)。Lambda・API Gateway・CloudFront も、この使い方なら無料枠に収まる。ほぼ月 0 円
- 常時動くもの (EventBridge・NAT など) は置かない
- AWS のリソースには `app=launcher` のタグが付く (ダッシュボードでアプリ別の利用料に出る)
