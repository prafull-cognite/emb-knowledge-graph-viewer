# CDF Graph Data Viewer - Product Requirements Document

## 1. Overview

### 1.1 Purpose

CDF Data Modeling (FDM) をデータソースとした、Neo4j Bloom 風の汎用グラフビューアを提供する。
ユーザーは任意の Data Model を選択し、ノードとエッジをインタラクティブに探索・展開・フィルタリングできる。
設備データ、図面、PIタグ、保全情報などの関係性を視覚的に把握し、データコンテキスト化の検証・確認を支援する。

### 1.2 Scope

- CDF の Data Modeling API (`instances/search`, `instances/query`, `instances/inspect`, `views`, `dataModels`) を利用した汎用グラフ探索
- 任意の Data Model / View を動的に選択可能（特定モデルに依存しない）
- `instances/search` によるテキスト全文検索でノードを発見
- 検索結果をダイアログで表示し、ユーザーが起点ノードを選択
- 起点ノードからの 1-hop / N-hop 展開
- Edge 展開と同時に Direct Relation / Reverse Direct Relation も自動探索
- Edge と Direct Relation の色分け表示（実線 vs 破線＋アンバー色）
- ノードに `name` プロパティを表示（`instances/inspect` + `instances/query` で enrichment）
- Edge ラベルに human-readable 名を表示（View 定義の `name` / `filter` から推定）
- Direct Relation のラベルに property 名を表示
- コンテキストメニューから「起点ノードとして設定」（グラフリセット＋自動展開）
- 起点ノード履歴の保持と再選択（データモデル・View 情報付き）
- グラフ描画とプロパティテーブルの同期表示
- 凡例パネルによるノード色・関係種別の視覚的説明（チェックボックスで表示/非表示切替）
- Dark / Light / System テーマ切替
- Cognite Dune アプリとしてデプロイ

### 1.3 Target Audience

- AGC データエンジニア: データモデルの関係性確認、コンテキスト化結果の検証
- AGC プロジェクト管理者: データ構造の可視化、レビュー
- Cognite コンサルタント: データモデル設計の確認、デバッグ

---

## 2. Functional Requirements

### 2.1 Dynamic Query Builder

- **検索**: `sdk.instances.search()` を使用し、View 指定 + テキスト全文検索でノードを発見する。
- **展開**: `sdk.post('/models/instances/query')` を使用し、起点ノードからの Edge 経由探索を行う。
- `EdgeResultSetExpression` を活用し、特定の Edge type や Edge プロパティに基づくフィルタリングをクエリに含める。
- フィルタ条件として `filters.Equals`, `filters.In`, `filters.Range`, `filters.Prefix`, `hasData` 等をサポート。

### 2.2 N-hop Expansion

- 特定のノードから 1〜5 hop 先のデータを展開する。
- 各ホップにおいて、`from` と `through` を適切に設定した `with` 句を連鎖させる。
- 展開方向（outwards / inwards）を選択可能。
- Edge type による絞り込みを展開時に指定可能。

### 2.3 Edge View Property Retrieval

- Edge が View を持っている場合、その属性（例：信頼度、ベリファイ状況）を読み出す。
- フローティングプロパティパネルにプロパティ詳細を表示する。

### 2.4 Hybrid View (Graph & Table)

- グラフ描画（Cytoscape.js + Cola レイアウト）と、プロパティ詳細を表示するデータテーブルを同期させる。
- 表示中のノードをクリックして選択し、プロパティを確認できる。
- ダブルクリックで隣接ノードを展開できる。
- 右クリックコンテキストメニューで展開・削除・プロパティ表示を操作できる。

### 2.5 Direct Relation / Reverse Direct Relation 探索

- ノードの Direct Relation プロパティから関連ノードを取得する。
- Reverse Direct Relation（`multi_reverse_direct_relation`）も探索対象にする。
- View 定義からDirect Relation プロパティを自動検出し、UIにボタンとして表示する。
  - **継承プロパティも含む**: Direct Relation の検出には `ownPropertiesOnly` フィルタを使わず、View が持つ全プロパティ（継承含む）を対象とする。Container space と View space は通常異なるため、Container ベースのフィルタは使用しない。重複排除は `propertyName + connectionType` の組み合わせで行う。
- ノード展開（ダブルクリック）時に Edge 探索と同時に、そのノードの View に定義された Direct Relation / Reverse Direct Relation を自動的に辿る。
- Direct Relation で生成される仮想エッジには `relationType: "directRelation"` が設定され、property 名がラベルとして表示される。
- **Reverse Direct Relation のエッジ方向**: Reverse Direct Relation で発見されたノードは「参照元」であるため、仮想エッジの方向は **参照元ノード → 起点ノード** となる。例: `A1_電解課.parent = k_鹿島工場` の reverse を辿った場合、エッジは `A1_電解課 →(Parent)→ k_鹿島工場` と表示される。
- 通常の Edge には `relationType: "edge"` が設定され、edge type の externalId がラベルとして表示される。

#### 2.5.1 CDF API の `through` 制約とフォールバック戦略

CDF の `instances/query` エンドポイントには `through` による Direct Relation 探索に制約がある。
本アプリではこの制約に対し、以下の戦略で対応する:

| 種別 | list | 第1手段 | フォールバック |
|------|------|---------|---------------|
| Forward DR | `list=false` | `through` 探索 | — |
| Forward DR | `list=true` | `through` 探索 | **プロパティ値ベース取得**: origin ノードのプロパティ値から参照先 InstanceId を抽出し、`buildNodesByIdsQuery` で直接取得 |
| Reverse DR | `list=false` | `through` 探索 | — |
| Reverse DR | `list=true` | `through` 探索 | **`containsAny` フィルタ**: 参照元 View の DR プロパティに対して `containsAny` フィルタで検索 |

**Forward DR (list=true) の詳細:**

リスト型の Forward Direct Relation（例: `AgcTimeSeries.assets`）は `through` 経由で辿ると CDF API が `Cannot traverse lists of direct relations inwards` エラー (400) を返す場合がある。
この場合、以下のフォールバックを実行する:

1. origin ノードのプロパティ値（例: `assets: [{"space": "agc_electrolysis", "externalId": "ex-asset_k_..."}]`）からターゲット InstanceId のリストを抽出
2. `buildNodesByIdsQuery(targetIds, targetView)` でターゲットノードを直接取得
3. 合成エッジを生成（origin → target 方向）

```typescript
// extractDrPropertyValues: ノードの全 View プロパティから DR 値を抽出
function extractDrPropertyValues(node: GraphNode, propertyName: string): InstanceId[]
```

**Reverse DR (list=true) の詳細:**

Reverse Direct Relation で元の DR がリスト型の場合も `through` が失敗する。
フォールバックとして `buildReverseDirectRelationFilterQuery` を使用:

1. 参照元 View（`through.source`）の DR プロパティに対して `containsAny` フィルタを構築
2. 起点ノードを含むノード参照を `values` として渡す
3. 参照元ノード → 起点ノード方向の合成エッジを生成

```json
{
  "containsAny": {
    "property": ["space", "viewExternalId/version", "propertyIdentifier"],
    "values": [{"space": "...", "externalId": "..."}]
  }
}
```

**非リスト型 Reverse DR:**

`through` 経由で正常に探索可能。フォールバック不要。

#### 2.5.2 Reverse DR の `through` 引数

Reverse Direct Relation の `through` 探索では、**参照元 View の direct relation プロパティ**を指定する必要がある。
View 定義の reverse DR プロパティには `through` フィールドがあり、以下の情報を持つ:

```typescript
through: {
  source: ViewReference;  // 参照元の View（DR プロパティを持つ View）
  identifier: string;     // 参照元の DR プロパティ名
}
```

`buildDirectRelationQuery` に渡す引数:

| 引数 | Forward DR | Reverse DR |
|------|-----------|------------|
| `sourceView` | 現在の View | **`through.source`**（参照元 View） |
| `propertyIdentifier` | DR プロパティ名 | **`through.identifier`**（参照元 DR プロパティ名） |

**誤った指定の例:**
- `sourceView = AgcMaintenanceCycle`, `propertyIdentifier = maintenancePlans` → エラー（`maintenancePlans` は `AgcMaintenanceCycle` 上の reverse プロパティであり、`through` で辿るべき実体ではない）

**正しい指定の例:**
- `sourceView = AgcMaintenancePlan`（through.source）, `propertyIdentifier = maintenanceCycle`（through.identifier）→ `AgcMaintenancePlan.maintenanceCycle` が起点ノードを指しているインスタンスを検索

#### 2.5.3 `isList` 判定の限界

CDF View 定義の `type.list` フィールドは、View が返すレスポンスに必ず含まれるとは限らない（特に reverse DR では `type` 自体がない）。
そのため、`isList` の値だけに頼らず **「まず `through` を試み、失敗したらフォールバック」** という try-catch 方式を採用する。

#### 2.5.4 `executeQuery` の silent モード

Direct Relation 探索ではフォールバック戦略を使うため、途中の API エラーはユーザーに表示すべきでない。
`executeQuery` に `{ silent: true }` オプションを追加し、このオプションが有効な場合は `setError` を呼ばず、トースト通知を抑制する。
`followDirectRelation` 内のすべての `executeQuery` 呼び出しは `silent: true` で実行される。

### 2.6 Data Model / View 選択

- `dataModels.list()` で利用可能な Data Model 一覧を取得し、コマンドバーのドロップダウンで選択。
- 選択した Data Model の View を取得し、コマンドバーの View ドロップダウンで Node View を選択可能。
- Data Model → View → 検索テキストの順にコマンドバー上部で一直線に操作。
- View 選択で検索対象を決定。

### 2.7 ノード検索と起点選択ダイアログ

- 選択した View に対して `sdk.instances.search()` でノードをテキスト全文検索。
- コマンドバーのテキスト入力による全文検索をサポート（View 内のインデックス付きプロパティが対象）。
- 空検索で View 内のノードを取得。
- 検索結果は**上位 30 件をポップアップダイアログで表示**し、ユーザーが起点としたいノードを **1 つだけ** 選択する。
  - 各結果にはラベル、ID、View type バッジを表示。
  - **ラジオボタン風の単一選択 UI**（複数選択は不可）。
  - 「起点に設定」ボタンで確定。
- 確定時、**既存のグラフは自動的にクリア**される。選択されたノードが新しい起点としてグラフに追加され、自動的に両方向展開（Edge + Direct Relation + Reverse Direct Relation）される。
- 起点履歴に追加（データモデル・View 情報付き）。

### 2.8 ノード Enrichment（viewType 推定 + name 取得）

- ノード展開・Direct Relation 探索で新たに発見されたノードは、`instances/query` の結果だけでは viewType や `name` プロパティが不明な場合がある。
- **Phase 1: `instances/inspect`** — 発見されたノードに対して `instances/inspect` API を呼び出し、`involvedViews` を取得する。
- **Phase 2: Leaf View 解決** — 取得した `involvedViews` をデータモデルの View 継承インデックス（`ViewInheritanceIndex`）と照合し、最も具体的な（leaf）View を特定する。
  - View 継承インデックスはデータモデル選択時に `buildViewInheritanceIndex()` で事前構築される。
  - `resolveLeafViews()` により、任意の `involvedViews` セットから O(1) で leaf view を特定可能。
  - `parentToLeaves` マッピングにより、`CogniteDescribable` のような親 View しか inspect で返されなくても、正しい leaf View（例: `AgcAsset`）に解決できる。
- **Phase 3: プロパティ取得** — leaf view を優先し、親 View もフォールバック候補として、View を 1 つずつ `instances/query` で試行する。`name` が取得できた時点で打ち切る。
  - **重要**: `instances/query` の `select.sources` で View を指定する場合、**`properties: ["*"]` フィールドが必須**。省略すると `properties must not be null` エラーが発生する。
  - 重複ノードは自動的に排除される（同一ノードが複数の Direct Relation から返される場合）。
- Enrichment はグラフ上のノードラベル（`name` プロパティ優先表示）と凡例のノード type 判定に使用される。

### 2.9 View 継承インデックス

- データモデル選択時に、全 View の `implements` フィールドを解析して継承ツリーを構築する。
- **`ViewInheritanceIndex`** の構成:
  - `viewByKey` — `space/externalId/version` → `ViewDefinition` の O(1) lookup
  - `leafNodeViews` — データモデル内で他の DM View から extend されていない最も具体的な Node View のリスト
  - `parentToLeaves` — 任意の View key（DM 内外問わず）→ それを直接・間接的に extend する leaf View key のリスト
  - `dmViewKeys` — データモデル内の全 View key の Set
- `enrichNodes` はこのインデックスを受け取り、`inspect` 結果から即座に leaf view を特定する。

### 2.10 Edge ラベル解決

- Edge type の `externalId`（例: `has-parent`）を human-readable 名（例: "Parent"）に変換する。
- **`edgeTypeNameMap`** をデータモデルの Edge View 定義から構築:
  - Edge View の `name` フィールドから取得。
  - Edge View の `filter` を再帰的にパースし、`equals` on `["edge","type"]` から CDF edge type の `externalId` を抽出してマッピング。
- Edge がグラフに追加される際に `resolveEdgeLabels()` でラベルを解決する。

### 2.11 凡例パネル

- フローティング左パネルは凡例として機能する。
- **NODE TYPES**: グラフ内に存在する View type ごとのノード色と件数を表示。
- **RELATION TYPES**: グラフ内に存在する全 Relation type を表示。
  - Edge type（実線）と Direct Relation（破線アンバー）を色分け。
  - 各項目に件数を表示。
- **表示/非表示トグル**: 各 Node Type / Relation Type にチェックボックスを付け、個別に表示/非表示を切替可能。
- グラフにデータがない場合は自動的に非表示。

### 2.12 グラフ操作

- Zoom In / Zoom Out: グラフの拡大・縮小。
- Fit to viewport: グラフ全体をビューポートに収める。
- Re-layout: Cola レイアウトを再実行。
- Clear Graph: グラフを全消去。
- ノード削除: 個別ノードをグラフから除去（接続エッジも同時削除）。
- **起点ノード設定**: 右クリックコンテキストメニューから「Set as origin (reset graph)」を選択すると、グラフをリセットしてそのノードだけを残し、自動展開する。
- **起点ノード履歴**: 起点ノードに設定したノードの履歴をコマンドバーの History ドロップダウンで参照・再選択可能。sessionStorage に保持（タブ内で永続化）。
  - 履歴エントリにはデータモデル情報（space, externalId, version, name）と検索 View 情報を保持。
  - 履歴からノードを再選択すると、対応するデータモデル・View が自動的に復元される。
  - ドロップダウンにはノードラベル、ID、データモデル名、View 名がバッジ表示される。

### 2.13 Dark / Light モード

- Light / Dark / System の3モードをサポート。
- コマンドバーのアイコンボタンでサイクル切替（Light → Dark → System）。
- System モードでは OS のカラースキーム設定に自動追従。
- 選択はブラウザの localStorage に永続化。
- グラフキャンバスのノードテキスト色、エッジ色、選択色、背景パターンもテーマに連動。

### 2.14 展開設定（Settings）

- **設定ダイアログ**: コマンドバーの歯車アイコンから展開設定ダイアログを開く。
- **Direct Relation フィルタ（CSV 入力方式）**: 展開時にスキップする Direct Relation プロパティ名を**カンマ区切りのテキスト**で指定する。
  - 単一の `Textarea` に CSV 形式で除外プロパティ名を列挙する（チェックボックス UI は廃止）。
  - ダイアログを閉じるときに自動適用される。「デフォルトに戻す」ボタンでデフォルト除外リストに復元可能。
  - **デフォルト除外リスト**: `source`, `assetReference`, `partReference`, `front`, `back`, `left`, `right`, `top`, `bottom`, `object3D`, `thumbnail`, `model3D`, `collection360`, `station360`, `cadNodes`, `pointCloudVolumes`, `revisions`, `collections`, `root`, `path`, `assetClass`, `type`, `equipmentType`, `category`, `stateSet`, `equipment`, `activities`
  - 上記以外のプロパティ（`parent`, `children`, `assets`, `files`, `timeSeries`, `unit` 等）はデフォルトで**有効**。
  - 設定は `localStorage` に永続化。
- **Inspect & Enrich オプション**: 展開先ノードに対して `instances/inspect` を実行し、データモデル内の正確な leaf View を解決してプロパティ（`name` 等）を取得するオプション。
  - デフォルト ON。
  - Direct Relation の `targetView`（例: `CogniteAsset`）がデータモデルに含まれない場合に必要。
  - OFF にすると `targetView` のプロパティのみ使用し、inspect を省略する（API コール削減）。

### 2.15 パネル開閉

- コマンドバーのトグルボタンで左サイドバー・右プロパティパネルを個別に開閉可能。
- パネルはスライドアニメーション付きで表示/非表示。
- グラフキャンバスは常にフルスクリーンで表示され、パネルはその上にフローティング。

---

## 3. Non-Functional Requirements

### 3.1 技術スタック

| レイヤー | 技術 |
|---------|------|
| フレームワーク | React 19 |
| 言語 | TypeScript 5 |
| ビルド | Vite 7 |
| スタイリング | Tailwind CSS 4 |
| UI コンポーネント | shadcn/ui (new-york style, @aura registry) |
| アイコン | Lucide React |
| グラフ描画 | Cytoscape.js + cytoscape-cola |
| CDF SDK | @cognite/sdk ^10.3.0 |
| 認証 | @cognite/dune (Dune Auth) |
| データフェッチ | @tanstack/react-query |
| テスト | Vitest + Testing Library |
| リンター | Biome |
| デプロイ | Cognite Dune |

### 3.2 パフォーマンス

- ノード検索結果は最大 50 件に制限。
- Edge 展開結果は各方向最大 100 件に制限。
- React Query によるキャッシュ（staleTime: 5〜10 分）。
- Cytoscape.js の Cola レイアウトは最大 2000ms のシミュレーション時間。

### 3.3 デプロイ

- Cognite Dune アプリとして `agc-chem` org / `agc-chem` project にデプロイ。
- Base URL: `https://aw-tyo-001.cognitedata.com`
- ポート: 3001（開発時）

### 3.4 ブラウザサポート

- Chrome (latest), Edge (latest)

---

## 4. Data Models & Integration

### 4.1 CDF Data Model

本アプリは**汎用ビューア**であり、特定の Data Model に依存しない。
起動後にユーザーが任意の Data Model を選択する。

#### 4.1.1 Existing Views (参照可能な例)

AGC プロジェクトの既存 Data Model `agccdm/agc_cdm/v1` には以下の View が含まれる:

**Node Views:**
- `AgcAsset` - 設備アセット
- `AgcTimeSeries` - PI タグ（時系列）
- `AgcFile` / `AgcBoxFile` / `AgcPlantiaFile` / `AgcDiagramFile` - ファイル
- `AgcAssetComponent` - 構成品
- `AgcAssetHistory` - 設備履歴
- `AgcMaintenanceHistory` / `AgcMaintenancePlan` / `AgcMaintenanceCycle` / `AgcMaintenanceCalendar` / `AgcMaintenanceInspection` - 保全関連
- `AgcStock` - 在庫

**CDF Core Views (cdf_cdm):**
- `CogniteAsset`, `CogniteFile`, `CogniteTimeSeries`
- `CogniteDiagramAnnotation` (Edge View)

#### 4.1.2 New Views

本アプリでは新規 View の作成は不要。既存の View をそのまま読み取り専用で使用する。

#### 4.1.3 Spaces

本アプリはインスタンスの Space を問わず探索可能。主な Space:
- `agccdm` - データモデル定義 Space
- `agc_electrolysis` - 電解課インスタンス Space
- `agc_kashima` - 鹿島工場インスタンス Space
- `agc_company` - 全社インスタンス Space
- `cdf_cdm` - Cognite Core Data Model Space

---

## 5. User Stories

### US-1: Data Model の選択と View 確認

> データエンジニアとして、CDF 上の任意の Data Model を選択し、そこに含まれる View を選択して検索を開始したい。

**受入条件:**
- コマンドバーの Data Model ドロップダウンに利用可能な全 Data Model が表示される。
- Data Model を選択すると、その右の View ドロップダウンに Node View 一覧が表示される。
- 各 View にプロパティ数がバッジで表示される。
- Data Model → View → 検索テキストの順にコマンドバー上で一直線に操作できる。

### US-2: ノード検索と起点選択

> データエンジニアとして、特定の View を選択し、テキスト全文検索でノードを見つけ、起点としたいノードを選んでグラフに表示し、N-hop 探索を開始したい。

**受入条件:**
- View を選択するとコマンドバーの検索バーが有効になる。
- テキスト入力で `instances/search` API による全文検索ができる。
- 検索結果が**ポップアップダイアログに上位 30 件**表示される。
- 各結果にはノードラベル、space、externalId、View type バッジが表示される。
- **ラジオボタン風の単一選択 UI** で 1 つのノードを選択し、「起点に設定」で確定する。
- 確定時、**既存のグラフはクリア**され、選択されたノードが新しい起点として追加・自動展開される。

### US-3: ノード展開（1-hop + Direct Relation）

> データエンジニアとして、グラフ上のノードをダブルクリックして、そのノードに接続された隣接ノード（Edge + Direct Relation + Reverse Direct Relation）を一括展開したい。

**受入条件:**
- ノードをダブルクリックすると outwards / inwards 両方向の Edge 経由隣接ノードが展開される。
- 同時に、そのノードの View に定義された Direct Relation / Reverse Direct Relation も自動的に辿られる。
- Edge は実線（グレー系）、Direct Relation は破線（アンバー色）で色分けされる。
- Direct Relation のラベルには property 名が表示される。
- 展開済みノードは視覚的に区別される（二重ボーダー）。
- 新しいノードとエッジがグラフに追加され、レイアウトが自動更新される。

### US-4: プロパティ確認

> データエンジニアとして、グラフ上のノードやエッジをクリックして、そのプロパティ詳細を確認したい。

**受入条件:**
- ノード/エッジをクリックするとフローティング右パネルにプロパティが表示される。
- Properties タブでは View ごとにグループ化されたプロパティが表示される。
- Table タブではフラットなテーブル形式で表示される。

### US-5: N-hop 展開

> データエンジニアとして、特定のノードから N-hop 先まで一括展開し、データの関係性を俯瞰したい。

**受入条件:**
- フローティング右パネルの N-Hop Expansion コントロールで hop 数（1〜5）と方向を指定できる。
- Edge type による絞り込みが可能。
- 展開ボタンで指定条件のノード/エッジが一括追加される。

### US-6: Direct Relation 探索

> データエンジニアとして、ノードの Direct Relation プロパティを辿って関連ノードを探索したい。

**受入条件:**
- フローティング右パネルに Direct Relations セクションが表示される。
- 各 Direct Relation プロパティがボタンとして表示される。
- Reverse Direct Relation は "(reverse)" ラベル付きで表示される。
- ボタンクリックで関連ノードがグラフに追加される。

### US-7: 凡例パネルと表示フィルタ

> データエンジニアとして、グラフ上のノード色や関係種別の意味を凡例で確認し、特定の種別を非表示にして見やすくしたい。

**受入条件:**
- フローティング左パネルに「Legend」として表示される。
- NODE TYPES: グラフ内に存在する View type ごとのノード色と件数が表示される。
- RELATION TYPES: Edge type（実線）と Direct Relation（破線アンバー）の色分け凡例が件数付きで表示される。
- 各 Node Type / Relation Type にチェックボックスがあり、個別に表示/非表示を切替可能。
- グラフにデータがない場合は凡例パネルが自動的に非表示になる。

### US-10: 起点ノード設定と履歴（データモデル・View 情報付き）

> データエンジニアとして、特定のノードを起点として設定し、グラフをリセットしてそのノードから探索を再開したい。また、過去の起点ノードに簡単に戻りたい。起点ノードの履歴にはどのデータモデル・View で検索したかの情報も保持してほしい。

**受入条件:**
- ノードを右クリックして「Set as origin (reset graph)」を選択すると、グラフがリセットされそのノードだけが残り、自動展開される。
- 起点ノードの履歴がコマンドバーの History ドロップダウンに表示される。
- 各履歴エントリにはノードラベル、ID に加えてデータモデル名と検索 View 名がバッジで表示される。
- 履歴から選択すると、保存されたデータモデル・View が自動的に復元され、グラフがリセットされそのノードから自動展開される。
- 履歴は sessionStorage に保持され、タブ内で永続化される。
- 履歴のクリア機能がある。

### US-11: ノード名の自動取得（Enrichment）

> データエンジニアとして、展開先のノードにも `name` プロパティが表示され、`externalId` ではなく人が読みやすい名前でノードを識別したい。

**受入条件:**
- ノード展開・Direct Relation 探索で新たに発見されたノードに対して、`instances/inspect` + `instances/query` による enrichment が自動実行される。
- enrichment により各ノードの最も具体的な View type（leaf view）が特定され、`name` プロパティが取得・表示される。
- View 継承インデックスがデータモデル選択時に事前構築され、leaf view 解決が高速に行われる。
- `instances/query` のバッチが失敗した場合、view 単位のフォールバックにより可能な限りプロパティを取得する。

### US-12: Edge ラベルの human-readable 名表示

> データエンジニアとして、Edge のラベルに `has-parent` のような internal ID ではなく、「Parent」のような人が読みやすい名前を表示してほしい。

**受入条件:**
- Edge View の `name` フィールドおよび `filter` 定義から edge type の human-readable 名を構築する。
- グラフ上の Edge ラベルに human-readable 名が表示される。
- Direct Relation のラベルには property 名（`displayName` 優先）が表示される。

### US-8: テーマ切替

> データエンジニアとして、作業環境に合わせて Dark / Light モードを切り替えたい。

**受入条件:**
- コマンドバーのテーマアイコンをクリックすると Light → Dark → System の順で切り替わる。
- System モードでは OS 設定に自動追従する。
- グラフキャンバスの背景・ノードテキスト・エッジ色がテーマに連動する。
- 選択はブラウザに永続化され、再読み込み後も維持される。

### US-9: パネル開閉

> データエンジニアとして、グラフを広く表示したいときにサイドパネルを非表示にしたい。

**受入条件:**
- コマンドバーの PanelLeft / PanelRight アイコンで左右パネルを個別に開閉できる。
- パネルはスライドアニメーション付きで表示/非表示される。
- パネルを閉じてもグラフキャンバスのサイズは変わらない（常にフルスクリーン）。

---

## 6. Architecture

### 6.1 ファイル構成

```
public/
  app_config.json                  # アプリケーション設定ファイル（検索件数、展開制限、レイアウト等を外部化）
src/
  App.tsx                          # フルスクリーンレイアウト + 状態管理 + 起点ノード管理 + enrichment 連携
  main.tsx                         # エントリポイント (loadAppConfig → Dune Auth + React Query)
  styles.css                       # Tailwind CSS テーマ変数 + グラフ背景パターン
  lib/
    utils.ts                       # cn() ユーティリティ
    appConfig.ts                   # 設定ローダー (app_config.json fetch → defaults deep-merge → singleton)
    graphTypes.ts                  # 型定義 (GraphNode, GraphEdge, OriginEntry, ViewInheritanceIndex 等)
    queryBuilder.ts                # CDF instances/query JSON ペイロード生成
                                   # + buildDirectRelationQuery (through 探索)
                                   # + buildReverseDirectRelationFilterQuery (containsAny フォールバック)
                                   # + buildNodesByIdsQuery (リスト型 forward DR フォールバック)
    resultParser.ts                # クエリ結果 → Cytoscape.js 要素変換 (relationType 付与)
  hooks/
    useDataModels.ts               # Data Model 一覧取得
    useViewDefinitions.ts          # View 定義取得 + 分類 + Direct Relation 検出
                                   # + ViewInheritanceIndex 構築 + resolveLeafViews
                                   # + buildEdgeTypeNameMap (edge type → human-readable name)
    useGraphQuery.ts               # グラフクエリ実行 (search, expand, N-hop, direct relation)
                                   # + enrichNodes (inspect → leaf view 解決 → バッチ property 取得)
    useGraphStore.ts               # グラフ状態管理 (ノード/エッジ蓄積, 選択, 削除)
    useTheme.ts                    # Dark / Light / System テーマ管理
    useOriginHistory.ts            # 起点ノード履歴管理 (sessionStorage 永続化, DM/View 情報保持)
    useExpansionSettings.ts        # 展開設定管理 (CSV ベースの excludedRelations, inspectAndEnrich, localStorage 永続化)
  components/
    CommandBar.tsx                 # トップバー (Data Model選択, View選択, 検索, 起点履歴, テーマ切替, パネルトグル)
    SearchResultsDialog.tsx        # 検索結果選択ダイアログ (上位30件, 単一選択ラジオUI)
    SettingsDialog.tsx             # 展開設定ダイアログ (CSV テキスト入力による DR 除外指定, Inspect & Enrich トグル)
    Sidebar.tsx                    # フローティング左パネル (凡例: ノード色 + 関係種別色分け + 表示/非表示トグル)
    GraphCanvas.tsx                # Cytoscape.js ラッパー (Edge/DirectRelation色分け, コンテキストメニュー拡張)
    PropertyPanel.tsx              # フローティング右パネル (プロパティ詳細)
    DataTable.tsx                  # テーブル形式表示
    NodeExpansionControls.tsx      # N-hop 展開コントロール
    ui/                            # shadcn UI コンポーネント (Textarea 含む)
  types/
    cytoscape-cola.d.ts            # cytoscape-cola 型宣言
```

### 6.2 レイアウト

フルスクリーングラフ + フローティングパネル構成:

- **コマンドバー** (上部 48px 固定): Data Model 選択 → View 選択 → 検索テキスト（一直線配置）、起点履歴、ノード/エッジ数、Clear、パネル開閉トグル、テーマ切替
- **グラフキャンバス** (残り全面): Cytoscape.js + ドットグリッド背景 + フローティングツールバー (ZoomIn / ZoomOut / Fit / Layout)
- **フローティング左パネル** (220px, glass-morphism): 凡例（ノード View 色 + Edge/DirectRelation 色分け）。グラフにデータがある場合のみ表示。コマンドバーから開閉可能。
- **フローティング右パネル** (320px, glass-morphism): Properties / Table タブ、展開コントロール、Direct Relation ボタン。コマンドバーから開閉可能。

### 6.3 テーマ

- `useTheme` hook が `<html>` 要素に `dark` クラスを付与/除去。
- Tailwind CSS 4 の `@custom-variant dark` で全 UI コンポーネントがテーマ対応。
- Cytoscape.js スタイルシートは `isDark` フラグに基づき動的に再構築。
- グラフ背景は `graph-bg-light` / `graph-bg-dark` CSS クラスでドットグリッドパターンを切替。
- テーマカラー:
  - Light: 青みがかったニュートラル (`210 20% 98%` ベース)、primary にブルー系 (`220 70% 50%`)
  - Dark: ディープネイビー (`224 71% 4%` ベース)、primary にブライトブルー (`217 91% 60%`)

### 6.4 データフロー

1. Dune Auth → `sdk` 取得
2. `sdk.dataModels.list()` → Data Model 一覧（GET リクエスト、クエリパラメータ方式）
3. ユーザーがコマンドバーで Data Model 選択 → `useViewDefinitions` → View 定義取得
   - 同時に `buildViewInheritanceIndex(views)` で継承インデックスを構築
   - `buildEdgeTypeNameMap(views)` で Edge ラベル解決マップを構築
4. ユーザーがコマンドバーで View 選択 + テキスト検索 → `sdk.instances.search()` → 検索結果ダイアログ表示（最大 30 件）
5. ユーザーがダイアログで起点ノードを 1 つ選択 → `handleSearchConfirm`:
   - **既存グラフをクリア** (`graphStore.clearGraph()`)
   - 選択ノードをグラフに追加 + 起点履歴に追加（データモデル・View 情報付き）
   - `handleExpandBothDirections` を実行
6. ノード展開 (`handleExpandBothDirections`):
   - (a) outwards Edge 展開 → `useGraphQuery.expandNode`
   - (b) inwards Edge 展開 → `useGraphQuery.expandNode`
   - (c) `resolveEdgeLabels()` で Edge ラベルを human-readable 名に解決
   - (d) 新規ノード **+ origin ノード** に対して `enrichNodes(nodes, views, viewIndex)` を実行:
     - **重要**: `graphStore.addNodes()` は React の `setState` を使うため非同期。enrichment 結果を Step (e) で使うには、`enrichNodes` が返すノード配列を直接参照する（React state 経由ではなく）。
     - origin ノードの `viewTypes` が未設定の場合も enrich 対象に含める（TimeSeries のように Edge が0件でも DR は辿りたいケースに対応）。
     - `instances/inspect` → `involvedViews` 取得（バッチサイズ: `enrich.inspectBatchSize`）
     - `resolveLeafViews()` で継承インデックスを使い leaf view を特定
     - **View 単位バッチクエリ**: 同じ leaf view を持つノードをグループ化し、グループ単位で 1 回の `instances/query` を発行（`properties: ["*"]` 必須）。API コール数が「ノード数」→「ユニークな View 数」に削減される。
     - `name` 未取得のノードは次の優先 View（親 View）で再グループ化→再クエリ（最大 `enrich.maxRounds` ラウンド）
   - (e) **enriched origin ノードの `viewTypes`** から `findNodeViews()` で View 定義を解決し、Direct Relation / Reverse Direct Relation を自動探索 → `useGraphQuery.followDirectRelation`
     - PropertyPanel と**同一ロジック** (`findNodeViews` + `getDirectRelationProperties`) を使用
     - `useExpansionSettings.excludedRelations` で除外対象の DR プロパティをスキップ
     - **Forward DR**: `through` 探索を試行。失敗 or 結果0件の場合、`extractDrPropertyValues` で origin ノードのプロパティ値から InstanceId を抽出し `buildNodesByIdsQuery` でフォールバック取得
     - **Reverse DR**: `through` 探索を試行（**`through.source` / `through.identifier` を使用** — 参照元 View の DR プロパティ名）。失敗時は `containsAny` フィルタで取得（`buildReverseDirectRelationFilterQuery`）
     - すべての `executeQuery` 呼び出しは `{ silent: true }` で実行（フォールバック中のエラーをトーストに表示しない）
     - Reverse Direct Relation のエッジは参照元→参照先の方向で生成
   - (f) Direct Relation 先ノードも enrichment（`inspectAndEnrich` ON の場合、`viewTypes` をリセットして inspect を強制実行）
7. ユーザーが右クリック → 「Set as origin」 → `handleSetOrigin` → グラフリセット → ノード再追加 → 自動展開 → `useOriginHistory.addOrigin` で履歴に追加（DM・View 情報付き）
8. ユーザーがコマンドバーの History ドロップダウンから起点ノードを再選択 → `handleSelectOrigin` → データモデル・View 自動復元 → グラフリセット → 自動展開
9. `useGraphStore` の nodes/edges → 凡例フィルタ適用 → `toCytoscapeElements` (relationType + edgeColour 付き) → Cytoscape.js 描画

### 6.5 API 使用方針

| 操作 | API | 方式 | 備考 |
|------|-----|------|------|
| Data Model 一覧取得 | `sdk.dataModels.list()` | SDK 組み込みメソッド (GET) | |
| View 定義取得 | `sdk.post('/models/views/byids')` | REST API 直接呼出 (POST) | `includeInheritedProperties: true` |
| ノード検索 | `sdk.instances.search()` | SDK 組み込みメソッド (POST) | |
| グラフ展開 (1-hop / N-hop) | `sdk.post('/models/instances/query')` | REST API 直接呼出 (POST) | |
| Forward DR 探索 (non-list) | `sdk.post('/models/instances/query')` | `through` 探索 | |
| Forward DR 探索 (list) | `sdk.post('/models/instances/query')` | `through` → fallback: `buildNodesByIdsQuery` | プロパティ値から InstanceId 抽出 |
| Reverse DR 探索 (non-list) | `sdk.post('/models/instances/query')` | `through` 探索 | **`through.source`/`through.identifier` を使用**（参照元 View の DR プロパティ） |
| Reverse DR 探索 (list) | `sdk.post('/models/instances/query')` | `through` → fallback: `containsAny` フィルタ | `buildReverseDirectRelationFilterQuery` |
| ノード Inspect | `sdk.post('/models/instances/inspect')` | REST API 直接呼出 (POST) | `involvedViews` 取得、最大 1000 items/batch |
| プロパティ取得 (Enrichment) | `sdk.post('/models/instances/query')` | REST API 直接呼出 (POST) | **`select.sources[].properties: ["*"]` 必須**。同一 View のノードをバッチで取得。leaf → 親 view 順に複数ラウンド試行 |

SDK 組み込みメソッドが利用可能な場合はそちらを優先使用する。
`instances/query` は複雑な `with` / `select` 構造が必要なため、引き続き `sdk.post()` で直接呼び出す。
`instances/inspect` は `involvedViews` の取得に使用し、CDF API 上限（1000 items/batch）に従いバッチ処理する。

**重要: `instances/query` の `select.sources` フォーマット**

`select` で `sources` を指定する場合、各 source に `properties` フィールドが必須:

```json
{
  "select": {
    "resultSetName": {
      "sources": [{
        "source": { "type": "view", "space": "...", "externalId": "...", "version": "..." },
        "properties": ["*"]
      }],
      "limit": 100
    }
  }
}
```

`properties` を省略すると `properties must not be null` エラー（400 Bad Request）が発生する。`["*"]` で全プロパティを取得。

### 6.6 実装上の注意点

#### React state 非同期問題

`graphStore.addNodes()` は React の `useState` setter を使用しているため、呼び出し直後に `graphStore.nodes.get()` しても**古い state** が返る。
`handleExpandBothDirections` の Step (d) で enrichment → `addNodes` した後、Step (e) で origin ノードの `viewTypes` を参照する必要があるが、React state は即座に更新されない。

**対策**: `enrichNodes` が返す結果配列から直接 origin ノードの参照を保持し、Step (e) ではその参照を使って `findNodeViews` を呼ぶ。React state を経由しないため、最新の `viewTypes` が即座に参照可能。

```typescript
// enrichResult.nodes から直接 origin ノードを取得
enrichedOriginNode = enrichResult.nodes.find((n) => n.id === nodeId) ?? originNode;
// graphStore.nodes.get() は使わない
const originNodeViews = findNodeViews(enrichedOriginNode.viewTypes, views);
```

#### DR プロパティ検出と継承

`getDirectRelationProperties(view)` は View の全プロパティ（継承含む）から Direct Relation を検出する。
Container space（例: `cdf_cdm_experimental`）と View space（例: `agc_electrolysis`）は通常異なるため、Container ベースの `ownPropertiesOnly` フィルタは使用しない。
重複排除は `propertyName + connectionType` の組み合わせで行う。

### 6.7 設定外部化（`app_config.json`）

ハードコードされていた設定値を `public/app_config.json` に集約し、デプロイ後もファイル差し替えで設定変更可能にした。

#### ローダー仕様

- `src/lib/appConfig.ts` に型定義（`AppConfig`）とデフォルト値を埋め込み。
- `main.tsx` のブートストラップで `loadAppConfig()` を `await` し、JSON ファイルを fetch → デフォルト値と deep-merge → React マウント。
- JSON 取得失敗時は埋め込みデフォルト値をそのまま使用（エラー耐性）。
- `appConfig` はモジュールレベルのシングルトンで、各ファイルが `import { appConfig }` で同期的に参照。

#### 設定項目一覧

| セクション | キー | 型 | デフォルト | 説明 |
|---|---|---|---|---|
| `search` | `resultLimit` | number | 30 | 検索結果ダイアログに表示する最大件数 |
| `search` | `defaultSearchLimit` | number | 50 | `instances.search()` のデフォルト limit |
| `expansion` | `nodeLimit` | number | 100 | 展開クエリのノード取得上限（各方向） |
| `expansion` | `edgeLimit` | number | 100 | 展開クエリのエッジ取得上限（各方向） |
| `expansion` | `directRelationLimit` | number | 100 | DR 探索のノード取得上限 |
| `expansion` | `reverseDirectRelationLimit` | number | 100 | Reverse DR 探索のノード取得上限 |
| `expansion` | `defaultHops` | number | 1 | N-hop 展開のデフォルト hop 数 |
| `expansion` | `maxHops` | number | 5 | N-hop 展開の最大選択可能 hop 数 |
| `enrich` | `inspectBatchSize` | number | 1000 | `instances/inspect` のバッチサイズ |
| `enrich` | `maxRounds` | number | 10 | enrichment バッチループの最大ラウンド数 |
| `enrich` | `limitBuffer` | number | 10 | enrichment query limit のバッファ |
| `dataModels` | `listLimit` | number | 100 | `dataModels.list()` の取得上限 |
| `cache` | `defaultStaleTimeMs` | number | 300000 | React Query デフォルト staleTime (ms) |
| `cache` | `defaultGcTimeMs` | number | 600000 | React Query デフォルト gcTime (ms) |
| `cache` | `dataModelStaleTimeMs` | number | 600000 | Data Model 一覧の staleTime (ms) |
| `cache` | `viewDefinitionStaleTimeMs` | number | 600000 | View 定義の staleTime (ms) |
| `graph.layout` | `animationDuration` | number | 300 | Cola レイアウトアニメーション時間 (ms) |
| `graph.layout` | `nodeSpacing` | number | 40 | ノード間隔 |
| `graph.layout` | `edgeLength` | number | 120 | エッジ長 |
| `graph.layout` | `maxSimulationTime` | number | 2000 | Cola シミュレーション最大時間 (ms) |
| `graph.layout` | `padding` | number | 40 | レイアウトパディング |
| `graph.zoom` | `min` | number | 0.1 | 最小ズーム |
| `graph.zoom` | `max` | number | 5 | 最大ズーム |
| `graph.zoom` | `wheelSensitivity` | number | 0.3 | マウスホイール感度 |
| `defaults` | `inspectAndEnrich` | boolean | true | Inspect & Enrich のデフォルト ON/OFF |
| `defaults` | `excludedRelations` | string | CSV 27項目 | デフォルト除外 DR プロパティ（CSV） |
