# 运营后台 · 全站统计（作者/作品查询）— 计划书（v0.1）

> **日期**：2026-11-03  
> **入口**：运营中心 → 全站统计（公开作品列表 / 作品详情）  
> **角色**：`operator`（`requireOperatorUser`）  
> **关联产品文档**：后端仓库 `Interactive-fiction-backend/.cursor/doc/运营后台/tmp.md`  
> **原型**：同目录 `picture/prototype.png`、`custom.png`、`work-detail.png`  
> **关联已有能力**：`/api/operator/stats/*`、`StatsAggregationService`、`game_statistics`、visit KV/`uv:{fileId}:{date}`、`user_analytics_events`  
> **前置依赖**：无新权限体系；沿用现网 operator 鉴权  
>
> **范围锁定**：运营端「全站统计」列表榜单 + 搜索分发 + 作品详情（含日期明细 / 较上期）按已确认规则可查可排  
> **不改**：C 端排行榜、创作者中心 stats 产品形态、激励作者 lookup 业务、投稿/拉新报表  
> **可复用**：`OperatorStatsService` / `StatsAggregationService` / FE `operatorStatsApi` + `OperatorWorkStats` / `OperatorPanel`

**文档版本**：v1.4.1  
**最后更新**：2026-11-05  
**变更点（相对 v1.4.0）**：`works` 搜索改为 `searchType` + `q` 单路径（`title|fileId|nickname|userCode|phone`）；删除单框串行猜测。  
**风格参照**：`product-doc-to-plan` 运营报表类计划书  

**一句话交付**：运营能按北京时间区间看公开作品 8 指标榜单与详情日明细；能按作品名/ID/作者身份检索；今日浏览类指标可读缓存实时数。

**交付形态（摘要）**：

- **后端**：以扩展现有 `GET /api/operator/stats/overview|works|works/:fileId` 为主；仅新增确有必要的 `…/daily`（及今日 KV 读取辅助），不另起平行 stats 体系。  
- **前端**：改版/增强现有 `OperatorPanel`、`OperatorWorkStats` 与 `operatorStatsApi`，不是从零新开业务域。

---

## 0. 工程约束（强制）

| # | 约束 |
|---|------|
| E1 | **优先扩展** `StatsAggregationService` / `OperatorStatsService` / 现有 handler，禁止再复制一套「作品指标聚合」服务。 |
| E2 | **同一口径只维护一份查询**：PV/UV/游玩/时长/赞/藏/评/消费的 SQL 或分组函数写在聚合层；overview / works / detail / daily **调用同一套**，禁止在 handler 里各写一份 SUM。 |
| E3 | Creator stats 与 Operator stats **共用**底层聚合函数（若已共用则保持）；不要为运营端 fork 逻辑分叉。 |
| E4 | 今日 KV 补数做成 **小辅助模块**（批量 get），由聚合层在「含今天」时调用一次；不要在多个 handler 各抄一遍 KV 解析。 |
| E5 | 作者解析（nickname / userCode / phone）复用现有 User 查询能力，不复制激励 admin lookup 的业务字段拼装；`creatorUserId` 参数仍可用于 URL 还原。 |
| E6 | FE **运营侧使用专用 KPI 块**（可复用样式/小组件）；**不改**创作者中心 `StatsOverviewSection` 默认行为。类型可与 `creatorStatsApi` 共用字段名。 |

自检：若 diff 里出现两段几乎相同的 `SUM(pv_count)` / `game_entry` COUNT，应合并后再合入。

---

## 0.1 目标与成功标准

| 目标 | 验收 |
|------|------|
| 公开作品榜单按时间范围 + 单指标排序 | 改快捷时间/自定义时间/排序列后，列表指标与名次刷新且一致 |
| 搜索可定位作品或作者作品子集 | 作品 ID 直达详情；作品名出列表再点进；作者三类过滤当前榜单 |
| 作品详情含汇总 + 日期明细 | 详情 8 KPI 与「日期明细」按天对齐；排名与榜单一致 |
| 今日浏览 PV/UV 实时 | 点「今日」或含今天的近 N 日时，浏览类含当天缓存数据 |
| 非公开不可见 | 私密/下架/审核中搜不到、详情 404 |

**非目标**：

- 完播/完成率（产品背景有提，本期无埋点与口径）
- 操作审计日志 / 「添加玩家为 KOL」等日志（产品确认属另一需求，本需求不管）
- CSV 导出与明文手机号授权流（有导出需求再开）
- 浏览 UV 周期去重（现网做不到；本期日 UV 加总）
- 改 visit 写入主路径或取消日终 flush（仅读缓存补今日）

---

## 1. 现状锚点（改哪里）

### 1.1 目标数据流

```
运营打开全站统计
  → GET /api/operator/stats/overview?startDate&endDate
  → GET /api/operator/stats/works?startDate&endDate&sortBy&order&q&… 
       → 公开作品池过滤（is_public + 发布日 + 非全 0）
       → 区间指标（DB 日表/事件表 + 今日 KV 补浏览）
       → 排序 + 同分按 published_at 拆名次 + 分页
  → 搜作品 ID
       → GET …/works/:fileId 或 302 语义由前端跳转详情
  → 作品详情
       → GET …/works/:fileId?startDate&endDate
       → GET …/works/:fileId/daily?startDate&endDate   （日期明细）
```

### 1.2 与现有能力对照

| 能力 | 现状 | 本计划 |
|------|------|--------|
| Overview / works / detail | `GET /api/operator/stats/overview\|works\|works/:fileId` | **扩展行为**（日期真过滤、排序、搜索、收藏、日明细、较上期、今日 KV） |
| PV/UV | `game_statistics` 终身 `SUM`；works 聚合 **忽略** start/end | 按 `stat_date` 求和；含今天时合并 `uv:{fileId}:{今天}` |
| 游玩/分享/时长/消费 | `user_analytics_events` / `user_point_activities` 已支持日期 | 保持；列表排序可用 |
| 点赞 | 多走终身/日表 SUM，未按区间事件 | 区间内用 `game_like` 时间或日表约定（见口径） |
| 收藏 | **未进** stats 聚合 | 新增：`user_game_favorites` 按 `created_at` 计 |
| 评论 | 终身 COUNT，且现逻辑未滤 `review_status` | 改为未删 + approved + 仅根评论 |
| 排序 | works 固定 `ORDER BY updated_at` | `sortBy` 八指标之一 |
| 搜索 | 无 | `searchType`+`q` 单路径；overview 可跟 `creatorUserId` |
| 日明细 | 无 | 详情专用 daily 接口 |
| 较上期 % | 无 | 汇总卡对比「往前同等天数」 |
| FE | `OperatorPanel` / `OperatorWorkStats` 简陋，缺原型布局 | 按原型改版列表+自定义弹窗+详情 |

### 1.3 关键文件（拟）

| 层 | 文件 | 动作 |
|----|------|------|
| BE Service | `services/d1/statsAggregationService.js` | 改：PV/UV/赞/评日期过滤；收藏；日分桶；较上期 |
| BE Service | `services/d1/operatorStatsService.js` | 改：列表过滤/排序/搜索/排名；详情拼装 |
| BE Service | 新建 `services/d1/operatorStatsTodayKv.js`（名可调） | 新建：读当日 `uv:{fileId}:{date}` 批量补 PV/UV |
| BE Handler | `interface/handlers/operator/stats.js` | 改：query 参数；新 daily 路由；缓存 key 扩展 |
| BE Routes | `interface/routes/operatorRoutes.js` | 增 daily（及可选 search resolve） |
| BE checks | `checks/operatorStats*.check.mjs`（新建或扩展） | 日期过滤、全 0 过滤、今日合并、排名 |
| FE API | `src/api/stats/operatorStatsApi.ts` | 扩展参数与类型 |
| FE 页 | `src/page/operator/OperatorPanel.tsx` 等 | 列表/搜索/自定义弹窗 |
| FE 页 | `src/page/operator/OperatorWorkStats.tsx` | 详情 KPI + 日期明细 + 排名 |
| BE Publish | `interface/handlers/games/gamesPublish.js`（及审核通过后首次公开路径，若有） | 改：首次公开写 `published_at`，已有不覆盖 |
| migration | `cf/migrations/2026-11-04-games-published-at.sql` + `deploy/aliyun/migrations/…` | **新增列** + 空值回填 `published_at = updated_at`；同步 `cf/d1-schema.sql` / postgres 全量如需 |

### 1.4 与其它模块

| 模块 | 是否纳入 | 说明 |
|------|----------|------|
| Creator stats | 否（可共用聚合函数） | 产品面不动；底层函数可复用 |
| Admin incentives authors lookup | 否 | 作者解析可参考 `userCode`/`phoneNumber`，不复用激励字段 |
| Operator reports 折线 | 否 | 另一套报表 |
| visit flush cron | 只读 | 不改 flush；今日读 KV |

---

## 2. 产品规则（定稿 / 拟定）

### 2.0 一句话

> 只对**公开作品**，按**北京时间自然日**统计 8 指标；列表可排序可搜；详情有日明细；今日浏览读缓存。

### 2.1 已确认规则

| # | 规则 | 状态 |
|---|------|------|
| R1 | 仅 `games.is_public = 1`；非公开搜不到、详情不可开（404） | ✅ |
| R2 | 搜索：**类型 + 关键字**（`searchType` + `q`）：作品名 / 作品 ID / 作者昵称 / 手机号 / Kuran 号；**不再**用作者 `userId`；有 `q` 时 `searchType` 必填 | ✅ |
| R3 | 作品名 → 列表结果 → 点选进详情 | ✅ |
| R4 | 作品 ID（`file_id`）→ 直接进详情 | ✅ |
| R5 | 作者三类 → **过滤当前榜单**为该作者公开作品（保留当前时间与排序）；同时 **overview 传同一 `creatorUserId`**，KPI 与列表同池 | ✅ |
| R6 | 今日浏览 PV/UV **要实时**（读当日 KV） | ✅ |
| R7 | 近 7 / 近 30 日等快捷项 **含今天** | ✅ |
| R8 | 业务日界：`Asia/Shanghai` | ✅ |
| R9 | 区间内：筛选开始前未发布的不出现；区间内八指标全 0 的过滤掉 | ✅ |
| R10 | 当前排名 = 当前时间 + **当前排序指标**，与榜单一致（按消费积分排就按消费积分算名次）；改 sortBy 后详情排名一起变；排序指标为 0 / 未进榜 →「—」 | ✅ |
| R11 | KPI「+x%」**要做**（列表 overview 与详情均要）；对比 **往前同一长度时间段**；文案 **随快捷细分**（见 §6.5），非一律「较上期」 | ✅ |
| R12 | 排序指标同分时 **不并列同号**：显示 1 和 2；平局按时间远近拆，**更近（`published_at`，无则 `created_at`）排名更高** | ✅ |
| R13 | 操作日志（含加 KOL 等）**不在本需求** | ✅ 不做 |
| R14 | 浏览 UV 多日 = **每日 uv_count 之和**（非周期去重） | ✅ |
| R15 | 点赞/收藏：**取消则扣减** | ✅ |
| R16 | 评论：`is_deleted=0` 且 `review_status=approved` 且 **`parent_rating_id IS NULL`（仅根评论）** | ✅ |
| R17 | 消费积分：仅 `user_point_activities.status=1 AND points<0`；不含退款/失败另计 | ✅ |
| R18 | 列表「变化」列（排名升降）：**本期不做**（`rankDelta` 可恒 `null` / UI 不展示） | ✅ |
| R19 | 「发布时间 / 上架日」用 **`games.published_at`** | ✅ |
| R20 | 区间点赞：优先按 `game_like` 在区间内的时间且当前仍为赞统计 | ✅ |
| R21 | 发布/首次对外公开：仅当 `published_at IS NULL` 时写入 now；**下架再上架不刷新** | ✅ |
| R22 | 历史数据：`published_at IS NULL` 时迁移回填为 **`updated_at`**（最后一次更新时间） | ✅ |

### 2.2 待确认

无（口径已锁定，可按本计划开工）。

### 2.3 指标口径（实现用）

| 指标 | API 字段 | 主数据源 | 区间算法 |
|------|----------|----------|----------|
| 浏览量 | `pv` | `game_statistics.pv_count` + 今日 KV `pv_count` | `SUM` 按日；含今天则 +KV |
| 访客数 | `uv` | `game_statistics.uv_count` + 今日 KV `userIds.length` | **按日加总**；含今天则 +KV（今日为日去重人数） |
| 游玩次数 | `playCount` | `user_analytics_events` `game_entry` | `COUNT(*)` + `event_date` |
| 游玩时长 | `playDurationSeconds` | `game_session_duration` 类事件 | `SUM(duration_seconds)` |
| 点赞 | `likeCount` | `game_like` | 区间内时间且当前仍为赞（见 R20） |
| 收藏 | `favoriteCount` | `user_game_favorites` | 区间内 `COUNT(*)` by `created_at`（取消后行删除则自然减少） |
| 评论 | `commentCount` | `game_ratings_comments` | 未删 + approved + **仅根评论** |
| 消费积分 | `spendPoints` | `user_point_activities` | `SUM(ABS(points))` 且 `points<0` 且 `status=1` |

展示用「游玩时长」前端格式化为小时（原型 `2456h`），后端仍返回秒。

### 2.4 时间与「较上期」

- 请求统一 `startDate`/`endDate`：`YYYY-MM-DD`（上海日历日）；**全部** = 不传二者（后端按无区间＝全量）。  
- 快捷项算法（`Asia/Shanghai`）：

| 快捷 | 区间 |
|------|------|
| 今日 | 今天～今天 |
| 昨日 | 昨天～昨天 |
| 近 7 日 | 含今天共 7 个自然日 |
| 近 30 日 | 含今天共 30 个自然日 |
| 本周 | **周一～今天**（周起始周一） |
| 本月 | **本月 1 号～今天** |
| 上月 | **上月整月**（1 号～上月最后一天） |
| 全部 | 不传 `startDate`/`endDate` |
| 自定义 | 用户所选起止（含端点） |

- 较上期数值：若本期 `[S,E]` 共 N 天，上期为 `[S-N天, S-1天]`；涨跌幅 `(本期-上期)/上期`；上期为 0 → `null`（前端「—」）。  
- **文案 vs 数值**：KPI 旁「较上周 / 较上月」等仅为**展示文案**；对比窗口**始终**按上条同等天数平移计算，**不是**自然「上一个完整周/完整月」。前端只贴文案与后端返回的 `deltaRatio`，**勿在本地重算对比窗**。  
- **列表 vs 详情快捷（按原型，刻意不同）**：  
  - 列表顶栏：今日 / 昨日 / 近7 / 近30 / 全部 + 自定义（**无**本周/本月）  
  - 详情顶栏：今日 / 昨日 / **本周 / 本月** / 近7 / 近30 / 全部 + 自定义  
  - 列表「自定义」弹窗内快捷：近7 / 近30 / **本月 / 上月** + 单选排序指标

### 2.5 列表过滤与排序

1. 池子：`is_public=1` 且 `title != 'document.docx'`（沿用现网）。  
2. 上架：`published_at` 非空且 `上海日(published_at) <= endDate`；`published_at` 为空（未回填完/从未上架）不进榜。`startDate` 之后才上架但 `<= endDate` → **保留**，指标只算区间。  
3. 算完 8 指标后，若全部为 0 → 排除。  
4. `sortBy` ∈ `pv|uv|playCount|playDurationSeconds|likeCount|favoriteCount|commentCount|spendPoints`；默认 `pv` desc。  
5. 排序键：`sortBy` 值降序；同分则 `published_at` **降序**（越新越前）；再同分可用 `file_id` 稳定排序。名次为严格 1…n（无并列同号）后分页。

### 2.6 搜索：`searchType` + `q`

前端选类型 + 关键字；**不做**单框串行猜测。

| `searchType` | 行为 |
|--------------|------|
| `fileId` | 公开 `file_id` 精确 → `workExact` / `empty` |
| `userCode` | Kuran 号精确 → `author` / `empty` |
| `phone` | 手机精确 → `author` / `empty` |
| `nickname` | 昵称精确；0 → `empty`；1 → `author`；≥2 → `authorAmbiguous` |
| `title` | 标题包含 → `workList` / `empty` |

- 有 `q` 时 `searchType` 必填且 ∈ 上表，否则 **400**。  
- 无 `q`：不要求 `searchType`；可仅靠 `creatorUserId` 还原作者池。  
- 有关键字时以本次搜索为准：命中作者写新 `creatorUserId`；未命中作者不沿用旧作者过滤。  
（手机号格式错误：前端可先校验；后端无效则 `empty`。）

---

## 3. 核心流程

```
[全站统计列表]
  选时间 / 自定义(时间+单指标) / 点列头排序
       │
       ├─ 无 q ──► 全站公开池 → 过滤 → 排序 → 分页
       ├─ q=作品ID 且命中 ──► 前端进详情
       ├─ q=作者 ──► 同池 + creatorUserId=
       └─ q=作品名 ──► 标题匹配子集 → 点行进详情

[作品详情]
  时间快捷（含本周/本月等）
       │
       ├─ 汇总 8 KPI + 较上期
       ├─ 当前排名（同 sortBy；无 sort 时默认 pv）
       └─ 日期明细表（每日一行）
```

空态：

| 场景 | 文案（可与产品微调用词） |
|------|--------------------------|
| 搜索空 | 请输入作品名称、作品 ID、作者昵称、Kuran 号或手机号 |
| 无作者 | 未查询到相关作者 |
| 作者无公开作品 | 该作者暂无作品 |
| 过滤后无行 | 该筛选条件下暂无作品 |
| 详情非公开 | 不存在或不可查看 |
| 加载失败 | 数据加载失败，请稍后重试 |

---

## 4. 数据模型

**有 schema 变更：`games.published_at`。** 无新表。

### 4.1 `games.published_at`

| 项 | 约定 |
|----|------|
| 类型 | `TEXT`（ISO 时间字符串，与现网 `created_at`/`updated_at` 一致）；可空 |
| 语义 | **首次上架日**；下架再上架保留原值 |
| 写入 | `publishGame`（及审核通过导致首次 `is_public=1` 的路径）：`UPDATE … SET published_at = COALESCE(published_at, ?)` |
| 回填 | `UPDATE games SET published_at = updated_at WHERE published_at IS NULL`（产品确认用最后更新时间） |
| 读取 | 运营列表/详情「发布时间」；区间「未上架」过滤用上海日的 `published_at`；同分排序次键 |

迁移文件（幂等）：

- `cf/migrations/2026-11-04-games-published-at.sql`
- `deploy/aliyun/migrations/2026-11-04-games-published-at.sql`
- 同步 `cf/d1-schema.sql` / `deploy/aliyun/postgres-schema.sql` 列定义

沿用表：`game_statistics`、`user_analytics_events`、`user_game_favorites`、`game_like`、`game_ratings_comments`、`user_point_activities`；KV `uv:{fileId}:{date}`。

可选索引（若慢再加）：`user_game_favorites(file_id, created_at)`、`game_like(game_id, created_at)`、`games(published_at)`。

---

## 5. 接口契约

鉴权：全部 `requireOperatorUser`；未授权 401/403。

日期：`startDate`/`endDate` 可选；缺省建议「近 7 日含今天」（前后端约定一致）。

### 5.1 `GET /api/operator/stats/overview`

**Query**：`startDate`, `endDate`；可选 `creatorUserId`（有则作者维度汇总，与 `works` 同池 + 全 0 剔除；无则全站）

**行为变更**：八指标均按区间；含今天时浏览 PV/UV 合并 KV；增加 `favoriteCount`；增加较上期字段；作者维度时上期亦限同一作者，并可回显 `creatorUserId`。

```json
{
  "success": true,
  "data": {
    "pv": 0,
    "uv": 0,
    "playCount": 0,
    "playDurationSeconds": 0,
    "likeCount": 0,
    "favoriteCount": 0,
    "commentCount": 0,
    "spendPoints": 0,
    "workCount": 0,
    "publicWorkCount": 0,
    "previous": {
      "pv": 0,
      "uv": 0,
      "playCount": 0,
      "playDurationSeconds": 0,
      "likeCount": 0,
      "favoriteCount": 0,
      "commentCount": 0,
      "spendPoints": 0
    },
    "deltaRatio": {
      "pv": 0.124,
      "uv": null
    },
    "dataAsOf": "2026-11-03T12:00:00+08:00",
    "timezone": "Asia/Shanghai"
  }
}
```

`deltaRatio`：`(current-previous)/previous`，previous=0 → `null`。

### 5.2 `GET /api/operator/stats/works`

**Query**：

| 参数 | 说明 |
|------|------|
| `startDate` `endDate` | 区间 |
| `sortBy` | 默认 `pv` |
| `order` | `asc`\|`desc`，默认 `desc` |
| `limit` `offset` | 分页，limit 默认 20，最大 100 |
| `q` | 可选，搜索关键字；有值时须带合法 `searchType` |
| `searchType` | 有 `q` 时必填：`title\|fileId\|nickname\|userCode\|phone` |
| `creatorUserId` | 可选，作者过滤（URL 还原；作者类搜索命中后由前端写入） |

**行为变更**：区间指标、收藏、过滤未发布/全 0、排序、密集 `rank`、搜索。

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "rank": 1,
        "rankDelta": null,
        "fileId": "…",
        "title": "…",
        "coverUrl": null,
        "creatorUserId": "…",
        "creatorNickname": "…",
        "createdAt": "…",
        "publishedAt": "…",
        "metrics": {
          "pv": 0,
          "uv": 0,
          "playCount": 0,
          "playDurationSeconds": 0,
          "likeCount": 0,
          "favoriteCount": 0,
          "commentCount": 0,
          "spendPoints": 0
        }
      }
    ],
    "total": 0,
    "limit": 20,
    "offset": 0,
    "sortBy": "pv",
    "order": "desc",
    "resolve": {
      "type": "none|workExact|workList|author|empty",
      "fileId": null,
      "creatorUserId": null
    }
  }
}
```

- `resolve.type=workExact`：前端应跳转详情（亦可仍返回单行 items）。  
- `rankDelta`：相对上期同规则排名差，P1 可先 `null`。  

**错误**：参数非法 400。

### 5.3 `GET /api/operator/stats/works/:fileId`

**Query**：`startDate` `endDate`；可选 `sortBy`（用于计算当前排名，默认 `pv`）

**行为变更**：区间指标 + 收藏 + 较上期 + `rank`（「—」用 `rank: null`）+ 仅公开。

```json
{
  "success": true,
  "data": {
    "fileId": "…",
    "title": "…",
    "coverUrl": null,
    "creatorUserId": "…",
    "creatorNickname": "…",
    "createdAt": "…",
    "publishedAt": "…",
    "rank": 4,
    "sortBy": "pv",
    "pv": 0,
    "uv": 0,
    "playCount": 0,
    "playDurationSeconds": 0,
    "likeCount": 0,
    "favoriteCount": 0,
    "commentCount": 0,
    "spendPoints": 0,
    "previous": { },
    "deltaRatio": { },
    "dataAsOf": "…"
  }
}
```

非公开或不存在：`404` `{ success:false, message:"Public work not found" }`。

### 5.4 `GET /api/operator/stats/works/:fileId/daily`（新建）

**Query**：`startDate` `endDate`（有限区间成对；「全部」可不传）；`limit`/`offset`（仅「全部」分页，默认 50 / 最大 200）

```json
{
  "success": true,
  "data": {
    "fileId": "…",
    "timezone": "Asia/Shanghai",
    "grain": "day",
    "startDate": "2026-10-15",
    "endDate": "2026-10-21",
    "total": 7,
    "limit": 7,
    "offset": 0,
    "days": [
      {
        "date": "2026-10-15",
        "pv": 4562,
        "uv": 2831,
        "playCount": 4921,
        "playDurationSeconds": 1281600,
        "likeCount": 412,
        "favoriteCount": 58,
        "commentCount": 96,
        "spendPoints": 2980
      }
    ]
  }
}
```

- 一律 **按日**（`grain` 固定 `day`）；产品不做周/月聚合。  
- 有限区间：成对传日期，**区间内每日一行，缺数补 0**，一次返回全表。  
- 含今天：当天浏览来自 KV，其余指标来自事件/关系表当日。  
- **「全部」**：不传日期 → 自 `published_at`（空则 `created_at`）至今天按日；长历史用 `limit`/`offset` 分页，避免一次拉全部自然日。也可由前端合成区间后走有限区间路径。  

### 5.5 缓存

现网 overview 300s、works 60s。扩展 query 后 **cache key 必须纳入** `sortBy/order/q/searchType/creatorUserId`。  
含「今天」的响应建议 TTL ≤ 60s，或 bypass 浏览字段缓存。

---

## 6. 前端交互（已锁定）

### 6.1 路由

| 路由 | 页面 |
|------|------|
| `/operator` 或现网全站统计 Tab | 列表 + 汇总 + 搜索 + 自定义 |
| `/operator/works/:fileId` | 详情（增强现 `OperatorWorkStats`） |

跳详情 / 返回榜单：URL **携带** `startDate`、`endDate`、`sortBy`（及 `order` 若有）；搜索态携带 `searchType`+`q`；若当前榜处于**作者过滤**，一并携带 `creatorUserId`，避免从详情返回后丢掉筛选。

### 6.2 列表页（对照 `prototype.png` / `custom.png`）

1. 顶栏快捷：见 §2.4（无本周/本月）。  
2. 自定义弹窗：起止日期 + 弹窗内快捷（近7/近30/本月/上月）+ **单选**排序指标（默认浏览量，弹窗侧默认 **desc**）→「查询榜单」写入区间+`sortBy` 并关弹窗。  
3. 「重置」→ 恢复默认 **近 7 日 + `pv` desc**（并还原/关闭弹窗表单）。  
4. 表头再点列：只改 `sortBy`/`order`，**保留**当前区间；升序主要靠表头。  
5. 汇总 8 卡：读 overview；**与详情一样**展示箭头 + %（文案见 §6.5）。  
6. 搜索：placeholder 五类关键字；**回车 + 搜索按钮**触发（可不做失焦搜索）；作品名多结果仍用**当前表格**过滤，不另开结果页。  
7. 作者命中：搜索框**保留关键字**；可浅提示「已按该作者过滤」；清空关键字再搜 / 清除 → 回全站榜。  
8. 作品 ID 精确命中 → `navigate` 详情（带时间与 sort 参数）。  
9. 表格列：排行、作品、作者、**发布时间（`publishedAt`）**、八指标；**不展示「变化」列**（R18）。  
10. 页头用 `dataAsOf` +「数据可能延迟」；**禁止**写死「每晚 12:00 更新」。

### 6.3 详情页（对照 `work-detail.png`）

1. 返回榜单（还原 URL 中的时间与 sort）。  
2. 头图：封面、标题、作品 ID、作者、作者 ID、**发布时间=`publishedAt`**、当前排名。  
3. 时间快捷：见 §2.4（含本周/本月）。  
4. 详情「自定义」：**只选日期区间**（可含日历起止），**不含**排序指标单选——与列表自定义弹窗不同，勿复用成同一弹窗。排序仅在列表改。  
5. 8 KPI + 细分较上期文案 + 日期明细（daily）。  
6. `rank === null` 显示「—」。

### 6.4 游玩时长展示

- 后端仍返回 `playDurationSeconds`。  
- 运营列表/详情：**优先整小时**（如 `2456h`）；**不足 1 小时显示 `Xm`**（按分钟，向下取整即可）。  
- 不与创作者中心 `Xh Ym` 强行统一。

### 6.5 「较上期」文案（随快捷细分）

| 当前快捷 | KPI 旁文案 |
|----------|------------|
| 今日 | 较昨日 |
| 昨日 | 较前日（或较上期，实现选一；建议「较前日」） |
| 本周 | 较上周 |
| 本月 | 较上月 |
| 上月 | 较上期（对比再往前一个月） |
| 近 7 / 近 30 / 自定义 / 全部 | 较上期 |

数值对比规则仍按 §2.4（同等天数平移窗）。

### 6.6 KPI 组件

- **运营专用 KPI 块**（列表 overview + 详情汇总），支持收藏指标与 `deltaRatio`。  
- **不修改**创作者中心 `StatsOverviewSection` 的默认指标集与行为。  
- 可复用样式或抽离无状态展示小组件，但数据组装与运营页绑定。

### 6.7 接口字段（前端必用）

- 列表/详情「发布时间」→ **`publishedAt`**（勿用 `createdAt` 充当上架日）。  
- `createdAt` 若返回仅表示创建时间。  
- 详情头所需：`fileId`、`title`、`coverUrl`、`creatorUserId`、`creatorNickname`、`publishedAt`、`rank`。

### 6.8 不改

- 拉新 / 报表其它 Tab 逻辑  
- C 端游戏详情埋点协议（只读）  
- 创作者中心 stats 默认 UI

---

## 7. 分阶段交付

| 阶段 | 内容 | 预估（人天，量级） | 依赖 |
|------|------|-------------------|------|
| **P0** | 聚合日期修复（PV/UV/赞/评/收藏）；列表 sort + 全 0/发布过滤；overview 区间正确；FE 时间与排序可用 | BE 3～4 + FE 2～3 | — |
| **P1** | 搜索分发；作者过滤；详情区间 + daily；今日 KV 合并；排名密集 | BE 3～4 + FE 2～3 | P0 |
| **P2** | 较上期 %；列表/详情按原型改版；手机号展示脱敏；缓存与 checks | BE 1～2 + FE 3～4 | P1 |
| **P3（可选）** | rankDelta、导出、操作日志 | 另估 | 产品另开 |

**建议上线切片**：P0+P1 可运营试用；P2 对齐视觉验收。

---

## 8. 验收清单

### 8.1 规则

- [ ] 非公开作品搜索无结果，详情 404  
- [ ] 作品 ID 进详情；作品名先列表再进详情  
- [ ] 作者昵称 / Kuran / 手机号过滤后仅该作者公开作品；overview 同 `creatorUserId` 时 KPI 与列表对齐  
- [ ] 近 7 日含今天；日界为上海  
- [ ] 今日 / 含今天的区间，浏览 PV/UV 含实时缓存（可用打 visit 后详情验证）  
- [ ] 区间结束前尚未上架（`published_at` 空或晚于 endDate）的作品不出现；八指标全 0 不出现  
- [ ] 改 sortBy 后列表名次与详情「当前排名」一致（含按消费积分等非浏览量指标）  
- [ ] 两作排序指标同分 → 名次为 1 和 2；`published_at` 更近者 rank 更小（更高）  
- [ ] 首次发布写入 `published_at`；下架再上架值不变；迁移后历史空值已等于当时 `updated_at`  
- [ ] 排序指标为 0 且未进榜 → 详情 rank 为「—」  
- [ ] 汇总/详情 KPI 展示较上期 %；对比窗为往前同等天数  
- [ ] 多日 UV = 日 UV 之和（可用两天同用户访问人工验「加总 ≥ 去重」）  
- [ ] 详情日期明细按天与汇总可对上（允许今日 KV 与日表边界误差说明）

### 8.2 接口 / 工程

- [ ] CF 与阿里云路径均可用（KV/Redis shim 读今日）  
- [ ] `checks` 覆盖日期过滤与全 0 过滤（纳入 `npm test`）  
- [ ] 无密钥写入文档/migration  

### 8.3 前端

- [ ] 列表/详情快捷项与原型一致（列表无本周本月；详情有）  
- [ ] 自定义弹窗：查询写入区间+sortBy；重置=近7日+pv desc；表头只改排序保留区间  
- [ ] 列表与详情 KPI 均有细分较上期文案与箭头+%  
- [ ] 时长：≥1h 显示整小时；&lt;1h 显示 Xm  
- [ ] 无「变化」列；dataAsOf + 延迟提示（无「每晚 12:00」）  
- [ ] 发布时间用 `publishedAt`；运营专用 KPI，创作者组件默认不变  
- [ ] 空搜/无结果/失败重试；列表与详情 URL 互带时间与 sort  
- [ ] 搜索：回车+按钮；作者过滤可清除回全站；作品名多结果用当前表  

---

## 9. 风险与对策

| 风险 | 对策 |
|------|------|
| 列表全量算 8 指标后排序，作品近千 | 可接受；先内存排序分页；若慢再 SQL 下推热门指标 |
| 今日 KV list 全站 | 量级小；优先对候选 `fileId` 批量 get，避免盲目 list |
| `game_statistics.like_count` 日语义不准 | 改走 `game_like` 时间；验收用抽样 |
| 收藏无「日终表」 | 用 `created_at` 日分桶；取消收藏后历史日是否回减需产品知悉（行删除则历史日 COUNT 也会变——**快照型日明细做不到**，明细「收藏」为「该日新建收藏数」） |
| 口径事后变更 | 升版本并改 checks / 验收项 |
| overview 全表扫描超时 | 已有长 timeout；继续短 TTL 缓存 |

**收藏日明细口径（锁定建议）**：日期明细的「收藏」= 该日 `user_game_favorites.created_at` 新增条数；不是「当日结束时的收藏存量」。列表/汇总区间收藏 = 区间内新增收藏数（取消删行则不再计入）。若产品要「存量收藏」，另议。

---

## 10. 口径确认记录

| 日期 | 项 | 结论 |
|------|----|------|
| 2026-11-03 | 公开边界 / 搜索 / 今日实时 / 含今天 / 上海时区 / 作者过滤榜单 / 未发布与全 0 过滤 | 已确认 |
| 2026-11-03 | 较上期；排名跟指标；同分 1/2 + 较新更高；操作日志不做 | 已确认（产品） |
| 2026-11-03 | UV 日加总；赞藏取消则减；评论仅根评；消费仅有效扣减；「变化」列不做 | 已确认（研发建议） |
| 2026-11-04 | 上架日：加 `published_at`；发布仅首次写入；历史空值回填 `updated_at` | 已确认 |
| 2026-11-04 | FE：列表≠详情快捷；本周/本月/上月/全部算法；较上期细分文案；列表也带%；时长整小时且 &lt;1h 为 Xm；搜索回车+按钮；自定义重置=近7+pv；隐藏变化列；dataAsOf；publishedAt；运营专用 KPI | 已确认 |
| 2026-11-04 | 返回榜单带 q/creatorUserId；详情自定义仅日期；较上周文案≠自然整周对比窗；§1.1 同分键 published_at | 已确认 |
| 2026-11-05 | 作者搜索改昵称/Kuran/手机（去掉 userId）；overview 可选 creatorUserId 与列表同池 KPI | 已确认并落地 |
| 2026-11-05 | works 改为 searchType+q 单路径；删除单框串行猜测 | 已确认并落地 |

---

## 11. 待产品确认（集中）

无。本计划 **v1.4.1** 已含作者维度 overview 与类型化搜索。
