# 活动系统 P0 — 计划书（v1.0）

> **日期**：2026-10-23  
> **入口**：中台「活动管理」；用户端创作提交页「参与活动」；活动 HTML 亮墙  
> **角色**：创作者（投稿）；`admin` / `operator`（中台 staff）；匿名访客（活动页只读）  
> **关联产品文档**：`.cursor/doc/活动页/tmp.md`（全文口径以此为准；本计划只落地 P0）  
> **关联已有能力**：推广中心 `/promotions`（**并行保留、勿混 API**）；`PublishSettingsModal` + `/auth/games/publish`；`getAppBasePath` / `VITE_BASE`；原型 `.cursor/doc/活动页/activity-admin-static.html`  
> **前置依赖**：活动静态页托管路径与双运行时 `apiBase`/`submitUrl` 注入策略需基建确认（可与开发并行）  
>
> **范围锁定**：形成「创建活动 → 发 HTML → 创作者勾选投稿 → 中台审核 → 公开作品墙上墙」闭环  
> **不改**：结算快照、1–10 名获奖名单、结果公示 HTML、创作页滚动位、「我的→活动」列表、推荐管理、看板导出（→ **P1**）  
> **可复用**：发布弹窗 UX 槽位、通知中心写入模式、Admin/Operator 菜单挂载方式、双运行时 basename、`generateShortId`

**文档版本**：v1.0  
**最后更新**：2026-10-27（§4/§5 表名与接口命名定稿；与推广对齐）  
**一句话交付**：运营能发活动页，创作者能勾选投稿，审核通过后活动页能看到作品。

---

## 0. 目标与成功标准

| 目标 | 验收 |
|------|------|
| 中台可创建活动并得到不可变 `activityId` | 保存后用 `generateShortId` 生成且固定；主题标签全局唯一 |
| HTML 预览→正式发布；后端注入精简 `ACTIVITY_CONFIG` | 线上页 `activityId`/`apiBase`/`submitUrl` 与活动一致；正式由预览复制覆盖；失败不破坏旧正式文件 |
| 创作者在投稿期勾选活动并写入投稿记录 | 发布请求带 `activityIds`（string[]）；同一作品同一活动不重复有效记录 |
| 互斥 + 截止服务端强校验 | `pending`/`approved` 占互斥；截止后不可新投；失败则**整单 400，作品不发布** |
| 审核 `pending`→`approved`/`rejected` | 通过上墙；拒绝释放互斥并记原因；通知中心可收到结果 |
| 活动页只读亮墙 | `GET /api/activity/works` + `GET /api/activity/detail`；只返回 `approved` 且公开作品 |

**非目标（本计划明确不做）**

- 结算快照、获奖名单编辑/发布、`/api/activity/winners`
- 结果公示 HTML 与结果公示门禁的「可跳转」路径（detail 字段可预留，P0 可不开放正式发布）
- 创作顶栏滚动位、「我的→活动」发现入口
- 推荐排序配置（P1）、数据看板导出、埋点
- AI 换皮 / 在线编辑器 / 财务打款
- 删除或替换现有「推广投稿」系统
- 操作日志（中台日志页 / 审计流水）；本期不做
- 独立 `*_page_files` 表；独立 `/html/upload`（上传并进 preview）

---

## 1. 现状锚点（改哪里）

### 1.1 目标数据流

```
中台创建活动 → activityId（generateShortId）
  → 系统外换肤 HTML → preview（上传+注入）→ 预览 URL
  → publish：预览复制到正式路径（改名）+ 注入 → 正式静态 URL

创作者 /create/new → 编辑 → PublishSettingsModal 勾选活动
  → POST /api/auth/games/publish（附 activityIds）
    → 校验活动通过后：写 game + work_activity_submissions(pending)
      → 中台审核 approved/rejected
        → approved：GET /api/activity/works 亮墙
```

### 1.2 与现有能力对照

| 能力 | 现状 | 本计划 |
|------|------|--------|
| 作品活动 `/api/activity/*` | FE **无**封装 | 新建公开 + auth + admin 契约 |
| 推广 `/auth/promotions*` / `promotion_activities` | 完整（多媒体投稿） | **不改**；新活动并行，表/通知/API 全分离 |
| 发布弹窗 | 无活动区 | 增「参与活动」+ `activityIds` |
| 活动中台 React | 仅有静态原型 HTML | 新建模块（可参考 `PromotionAdminManager`）；API 挂 `/api/admin/activities*` |
| 活动 HTML 托管 | 无通用注入流水线 | BE preview/publish；FE 管理端不改文件内容 |
| 双运行时 `submitUrl` | `/create/new` + `getAppBasePath` 已通 | 注入完整 URL，禁止写死单一 basename |
| 短 ID | `interface/utils/id.js` → `generateShortId` | 活动主键生成 |

### 1.3 关键文件（拟）

| 层 | 文件 | 动作 |
|----|------|------|
| 产品 | `.cursor/doc/活动页/tmp.md` | 口径源；本计划不改产品叙述 |
| FE 发布 | `src/components/CommonModal/PublishSettingsModal.tsx` | 增活动勾选区 |
| FE 发布 API | `src/api/rpgGame/gameAction.ts`、`gameAction.Api.ts` | `PublishGameRequest` 增 `activityIds?: string[]` |
| FE 活动 API | `src/api/activity/*`（新建） | selectable、公开 detail/works、admin CRUD/审核 |
| FE 中台 | `src/components/ActivityAdmin*`（新建）+ 菜单挂载 | 列表/创建/HTML/投稿审核；调 `/api/admin/activities*` |
| FE 路由 | `src/App.tsx` | 如 `/operator/.../activities*`（UI 入口）；**不**双挂 `/api/operator/activities*` |
| FE 通知 | `messageCenterView.ts` 等 | 类型 `work_submission_status` |
| BE | schema + workActivity service + routes | 见 §4–§5 |
| 静态 | 活动 HTML 模板约定 | 读 `ACTIVITY_CONFIG`；调 detail/works |

### 1.4 与其它模块

| 模块 | 是否纳入 | 说明 |
|------|----------|------|
| 推广中心 | 否（并行） | 勿复用 `promotion_*` 表/API/通知 |
| 首页特殊主题 | 否 | `special_theme_tags` ≠ 活动 `themeTag` |
| 抽奖活动页 | 否 | `/lottery/*` 独立 |
| 结果公示 / 结算 | 否 | P1 |
| 发现入口 | 否 | P1；P0 投稿靠活动页 CTA → `submitUrl` |
| operator 活跃度报表 | 否 | `/api/operator/reports/activity-trends` 是活跃度，不是作品活动 |

---

## 2. 产品规则（定稿）

产品原文：`tmp.md` 一、模板；二、中台 5–7.6 / 7.7.0–7.7.1 / 12–13；三、用户端 §4。此处只收可判定规则。

### 2.0 一句话

> P0 = 能投、能审、能上墙；结算与发现留给 P1。

### 2.1 活动与页面

| # | 规则 | 状态 |
|---|------|------|
| A1 | 保存基础信息后生成**不可变** `activityId`（`generateShortId`，非自增 1/2/3） | ✅ |
| A2 | 主题标签**全局唯一**（仅本域 `work_activities`；≠ `special_theme_tags`） | ✅ |
| A3 | 中台不维护规则长文 / 联系官方配置；无 `contactEnabled` | ✅ |
| A4 | HTML **无版本回滚**；预览确认后复制到正式路径覆盖；失败保持旧正式文件 | ✅ |
| A5 | 发布注入仅 `activityId`、`apiBase`、`submitUrl`（见 tmp §13） | ✅ |
| A6 | `submitUrl` 指向创作提交页；双运行时按环境注入；进页后活动**默认不勾选** | ✅ |
| A7 | 活动页同域静态托管、不读主站 Cookie、只调白名单只读接口 | ✅ |

### 2.2 投稿生命周期与互斥

| # | 规则 | 状态 |
|---|------|------|
| S1 | 单一状态（API/库小写）：`pending` / `approved` / `rejected` | ✅ |
| S2 | 占互斥 = pending ∪ approved；rejected 不占 | ✅ |
| S3 | pending 亦禁止互斥冲突的其它活动 | ✅ |
| S4 | `participationMode`（API **UPPER**）：`MULTIPLE` / `EXCLUSIVE_GROUP` / `EXCLUSIVE_ALL`；同组需 `exclusiveGroupId` | ✅ |
| S5 | 截止后发布页不返回该活动；服务端拒绝新投稿 | ✅ |
| S6 | V1 **不可**用户取消已成功提交的参与 | ✅ |
| S7 | 同一作品×活动：有 pending/approved 不得重复创建；rejected 后可新建一条 pending | ✅ |
| S8 | rejected→pending 恢复须先过互斥校验；冲突则禁止 | ✅ |
| S9 | approved→rejected：立刻下墙；P0 无名单时无需「重新打开名单」分支（名单能力在 P1） | ✅ |

### 2.3 审核与通知

| # | 规则 | 状态 |
|---|------|------|
| R1 | 通过：pending→approved；拒绝：→rejected + 无效原因 | ✅ |
| R2 | 预设原因：主题不符、无法运行、违规、重复、异常数据、截止后提交、其他 | ✅ |
| R3 | approved 与 rejected 均写通知中心；`messageType` = **`work_submission_status`** | ✅ |
| R4 | 原则上不删投稿记录；补录仅超管+原因+互斥校验 | ✅ |

### 2.4 公开接口

| # | 规则 | 状态 |
|---|------|------|
| P1 | `works` 只返回 approved 且公开可见作品 | ✅ |
| P2 | `detail` 返回状态等公开字段；不返回内部备注 | ✅ |
| P3 | P0 **不要求** `winners`；模板往期栏目可空态/占位 | ✅ |

### 2.5 中台状态（P0 最小集）

| 状态 | P0 需要 | 说明 |
|------|---------|------|
| 草稿 / 待发布 / 未开始 / 进行中 | 是 | 时间驱动 + 人工调整（填原因） |
| 结算中 | 可进状态，但**无快照/名单 UI** | 截止后关投稿即可 |
| 已结束 / 已归档 / 已下线 | 可选最小实现 | 正式「因名单发布进已结束」属 P1；P0 可用人工「结束投稿/下线」 |

> **口径**：P0 用户侧不必上「活动列表」；创作者从活动 HTML 投稿按钮进 `/create/new`。结算中若已实现状态枚举，发布可选列表仍须排除。

---

## 3. 状态机

### 3.1 投稿记录

```
(勾选发布成功) → pending
                    │
        ┌───────────┼───────────┐
        ▼                       ▼
    approved                 rejected
        │                       │
        └──(改无效)──► rejected │
                                │
                    (恢复待审+互斥通过) → pending
```

### 3.2 活动（P0 简化）

```
draft → pending_publish → scheduled → ongoing →（截止）settling
                                                    │
                                            （P1：发名单）→ ended
人工：offline / archived（权限+原因）
```

API `status` 枚举：`draft|pending_publish|scheduled|ongoing|settling|ended|archived|offline`。

---

## 4. 数据模型

> 后端仓落地（CF D1 + 阿里云增量 migration）。域前缀 **`work_activity`**，与 `promotion_activities`、流水表 `*_activities` 分离。

### 4.1 `work_activities`（主表；含页面元数据，无独立 page_files 表）

| 字段（库） | API | 说明 |
|------------|-----|------|
| `id` TEXT PK | `activityId` | **`generateShortId(16)`**，创建后不可变；禁止自增整数 |
| `name` / `theme_name` / `theme_tag` | `name` / `themeName` / `themeTag` | `theme_tag` **全局唯一**；≠ 首页 `special_theme_tags` |
| `summary` / `owner_user_id` | | |
| `start_at` / `submit_deadline_at` / `settle_at` / `result_at` | camelCase 同名 | 时区默认 GMT+8 |
| `participation_mode` / `exclusive_group_id` / `exclusive_group_name` | UPPER 枚举见 S4 | |
| `status` | 见 §3.2 | 小写 snake |
| `submit_url` | `submitUrl` | 可冗余；正式以发布注入为准 |
| `page_preview_url` / `page_official_url` / `page_file_hash` | | HTML 本体在 R2/OSS；表只存 URL/hash 等 |
| `page_preview_published_at` / `page_official_published_at` 等 | | 可选 |
| `client_visible` 等 | | P0 可存默认值，发现入口 P1 再用 |
| `created_at` / `updated_at` | | |

P0 **不含**结果公示文件字段（P1）。

### 4.2 `work_activity_submissions`

| 字段（库） | API | 说明 |
|------------|-----|------|
| `id` | | 投稿主键（可用自增或短 ID，实现自定） |
| `activity_id` | `activityId` | → `work_activities.id`（TEXT） |
| `file_id` | `fileId` | 作品主键；**对齐 publish，不用 gameId** |
| `creator_id` | `creatorId` | |
| `status` | `submissionStatus`（列表展示）/ 审核态 | `pending` / `approved` / `rejected` |
| `reject_reason` / `review_remark` | | rejected 时 |
| `selected_at` / `game_published_at` | | |
| 标题/封面/标签快照 | | 进入活动时 |
| `created_at` / `updated_at` | | |

索引：`(activity_id, status)`、`(file_id, status)`、互斥查询用。唯一约束见规则 S7。

### 4.3 通知（实现意图）

- 独立通知表 **`work_submission_notifications`**（勿写入 `promotion_submission_notifications`）。
- 消息中心 `messageType`：**`work_submission_status`**；已读 `source_id` 指向本域通知主键。
- 载荷中的 `activityId` 语义为 `work_activities.id`。

### 4.4 本计划不做

- 操作日志表 / `.../logs`
- `*_page_files` 独立表
- 获奖名单表、结算快照表、推荐表、结果公示文件字段（P1）

---

## 5. 接口契约

路径约定：

| 范围 | 前缀 | 说明 |
|------|------|------|
| 公开 | `/api/activity/*` | 活动 HTML 只读；短路径 |
| 用户 | `/api/auth/activities/*` | 登录创作者；**复数** |
| 管理 | `/api/admin/activities*` | **复数**；鉴权 `requireStaffUser`（**admin ∪ operator**） |
| Operator API | **不双挂** `/api/operator/activities*` | 与推广一致：只挂 admin 路径，operator 角色可调 |

### 5.1 公开（活动 HTML）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/activity/detail` | 状态与基础统计；P0 可含 `resultAnnouncementPublished=false` |
| GET | `/api/activity/works` | 亮墙分页 |

#### 5.1.1 detail

```http
GET /api/activity/detail?activityId=a1b2c3d4e5f60718
```

**Response `data`（最少）：**

```json
{
  "activityId": "a1b2c3d4e5f60718",
  "name": "十月心动季",
  "status": "ongoing",
  "submitDeadlineAt": "2026-10-31T23:59:59+08:00",
  "stats": { "workCount": 12, "creatorCount": 10, "playCount": 3456 },
  "resultAnnouncementPublished": false,
  "resultAnnouncementUrl": null
}
```

`status`：`draft|pending_publish|scheduled|ongoing|settling|ended|archived|offline`；HTML 将 `settling` 视为未结束。

#### 5.1.2 works

```http
GET /api/activity/works?activityId=a1b2c3d4e5f60718&page=1&pageSize=8&sort=hot
```

| 参数 | 说明 |
|------|------|
| `page` / `pageSize` | 分页（**不用** `pageNum`） |
| `sort` | `hot` / `latest` / `recommend` |

**热度 `hot`（锁定）：**

> 热度分 = 点赞 × 30% + 收藏 × 40% + 浏览 × 30%

P0 无推荐配置时：`sort=recommend` **按 `hot` 同一套公式排序**。只返回 `approved` + 公开作品。脱敏：无手机号/邮箱。

### 5.2 用户侧（创作提交）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/auth/activities/selectable` | 可勾选列表 + 已参加只读态 |
| POST | `/api/auth/games/publish`（行为变更） | Body 增 `activityIds?: string[]` |

#### 5.2.1 selectable

鉴权：登录创作者。Query：`fileId`（编辑已有作品时必填，用于已参加态与互斥）。

**Response `data`：**

```json
{
  "joined": [
    {
      "activityId": "a1b2c3d4e5f60718",
      "name": "十月心动季",
      "submissionStatus": "pending"
    }
  ],
  "selectable": [
    {
      "activityId": "b2c3d4e5f6071890",
      "name": "十一月悬疑赛",
      "status": "ongoing",
      "submitDeadlineAt": "...",
      "pageUrl": "https://...",
      "participationMode": "EXCLUSIVE_ALL",
      "exclusiveGroupId": null,
      "disabled": false,
      "disableReason": null
    }
  ]
}
```

| 字段 | 含义 |
|------|------|
| `joined` | 该 `fileId` **已参加**的投稿只读态（`submissionStatus`） |
| `selectable` | 当前**还能勾选**的活动（进行中、未截止等） |

列表条件：进行中且未过截止、允许公开投稿。有 pending/approved 时前端按 tmp 三§4.3 **隐藏其它勾选框**；互斥冲突项不展示或 `disabled`。

#### 5.2.2 publish 行为变更

- Body：`activityIds?: string[]`（元素 = `work_activities.id`）；不传或 `[]` = 不报名。
- **主路径**：前端截止活动不上列表；互斥勾选互斥，避免一次提交冲突 id。
- **服务端**：对每个 `activityId` 做截止 + 互斥 + 重复占用校验；**任一失败 → 整单 400，作品不发布**（用户重试即可）。成功则同事务写作品公开 + 插入 `pending` 投稿。
- **不采用**「作品已发、活动半成功」的 `activityResults` 半成功模型。

**错误**：截止 / 互斥冲突 / 重复占用 → 400 + 业务码 + 冲突活动名。

### 5.3 管理端

| 方法 | 路径 | 说明 |
|------|------|------|
| GET/POST | `/api/admin/activities` | 列表 / 创建 |
| GET/PUT | `/api/admin/activities/:id` | 详情 / 编辑（**PUT**，不用 PATCH） |
| POST | `/api/admin/activities/:id/html/preview` | **预览版**：multipart 上传 HTML → OSS 预览路径 → 注入 CONFIG → 更新主表 preview 字段 → 回预览 URL |
| POST | `/api/admin/activities/:id/html/publish` | **正式版**：不强制再传文件；将当前预览**复制**到正式资源路径（**改名/换 key**），再注入 CONFIG → 写 official URL/hash；失败保留旧正式文件 |
| GET | `/api/admin/activities/:id/submissions` | 投稿列表筛选 |
| POST | `/api/admin/activities/submissions/:sid/review` | 通过/拒绝/恢复待审（平铺，对齐推广） |
| GET | `/api/admin/activities/:id/stats/basic` | 待审/有效/无效等实时 count |

**无** `.../html/upload`、**无** `.../logs`。

审核 Body（对齐推广）：

```json
{ "reviewStatus": "approved" }
```

```json
{ "reviewStatus": "rejected", "reviewRemark": "主题不符" }
```

```json
{ "reviewStatus": "pending" }
```

`reviewStatus: "pending"` = 中台「恢复待审」（误拒后再审等）；冲突时 400 + 冲突活动信息。

鉴权：`admin` ∪ `operator`（`requireStaffUser`）。FE 菜单可挂在 Operator；**HTTP 只调** `/api/admin/activities*`。

---

## 6. 前端交互（2026-10-27 与 §5 对齐）

### 6.1 创作提交 — 参与活动（P0 用户主路径）

- **入口**：`PublishSettingsModal`；**新作与编辑共用同一套 UI**。新作无 `fileId` / `joined=[]`；编辑带 `fileId` 拉已参加态。路由链 `/create/new` → CreateGame 等不变。
- **布局**：基础信息之后、正式提交之前；区块标题「参与活动」，**可折叠、默认展开**；默认**不勾选**。
- **两块区域**：
  - 已参加：`joined` 只读（`submissionStatus`：审核中 / 有效 / 未通过）。
  - 可勾选：仅 `selectable`；「查看规则」新窗口打开 `pageUrl`（已发正式页用正式 URL，否则预览 URL）。
- **占用中分支**：存在任一 pending 或 approved → 只读标签，**不展示**其它活动勾选框。仅 rejected 或从未占用 → 可勾；再投同一活动则**新建**一条 pending。
- **截止 / 互斥**：已截止不上列表；与占用/勾选冲突 → **不展示或不可勾选**；不能自动取消已占用项。
- **草稿 vs 发布**：存草稿**不写**活动投稿；**仅正式发布成功**后创建 pending。活动列表加载失败可重试，**不阻塞存草稿**。
- **发布与活动绑定**：活动校验失败 → **整单失败，作品不发布**（400）；前端主路径靠 selectable + 勾选互斥；竞态时提示后重试。
- **调用**：`GET /api/auth/activities/selectable`；`POST /api/auth/games/publish` 附 `activityIds`。

**不改**：作品编辑器主体、推广中心入口。

### 6.2 活动 HTML（模板侧，非 React 主站）

- 读 `window.ACTIVITY_CONFIG`；作品墙调 `/api/activity/works`（默认/推荐序按 §5.1.2 热度公式）；投稿 → `submitUrl`。
- **结果公示按钮（P0）**：可展示；点击 toast「暂未开放」；可跳转属 P1。
- **样例模板**：中台只负责 preview/publish；标准 HTML 样例交给运营，**不进** React 主站核心排期。

### 6.3 中台 — 活动管理（P0）

参考 `activity-admin-static.html` **大致布局**：

```
侧栏「活动管理」（作品活动）
  → 同页左右栏：左活动列表 / 右当前活动详情
  → 路由示例：/operator/.../activities?id={activityId}
  → 接口：一律 /api/admin/activities*

右栏 Tab（P0）：
  活动配置 | 页面文件 | 投稿作品 | 基础统计
```

| 项 | 锁定口径 |
|----|----------|
| 布局 | **同页左右栏**；`?id=` 标记当前活动 |
| 权限 | staff = admin ∪ operator；API 仅 `/api/admin/activities*` |
| 创建 | **一步弹窗**：名称、主题、标签、时间、互斥；保存生成 `activityId`（短 ID）；**HTML 不进创建弹窗** |
| 页面文件 | 创建后：`preview`（上传+预览）→ 新窗口打开预览 URL → **`publish`（预览复制到正式路径）**；文案「发布/更新活动页」 |
| 赛程状态 | 「进行中」等由**时间自动驱动**；换皮只更新页面，不重开一场活动 |
| 投稿 Tab | **一张表 + 状态筛选**（待审 / 有效 / 无效）；行内：打开作品、通过、拒绝（原因）、恢复待审 |
| 批量审核 | **P0 不做** |
| 删除 | **草稿可删**；已有投稿只**下线/归档**，不做物理删除 |
| 不做的 Tab | 奖项、结果公示、操作日志、推荐、结算（P1/P2） |

### 6.4 通知

- **通过 + 拒绝**均写入通知中心；类型 **`work_submission_status`**；拒绝带原因摘要；文案含活动名 + 作品信息。
- 点击通知 → **作品详情**（P0）。

---

## 7. 后端实施任务

| # | 任务 | 落点 |
|---|------|------|
| B0 | migration：`work_activities` / `work_activity_submissions` / `work_submission_notifications`（双运行时） | schema |
| B1 | 活动 CRUD + 状态时间驱动 + 标签唯一 + `generateShortId` | service + `/api/admin/activities` |
| B2 | HTML preview（上传+注入）/ publish（复制到正式路径+注入） | storage |
| B3 | publish 挂投稿：整单事务；互斥/截止失败 400 | `/api/auth/games/publish` |
| B4 | 审核状态机 + 恢复互斥校验 + `work_submission_status` 通知 | admin review |
| B5 | 公开 detail / works（hot 公式）+ 缓存失效 | public routes |
| B6 | `stats/basic` 实时 count | admin |

## 8. 前端实施任务

| # | 任务 | 说明 |
|---|------|------|
| F0 | `api/activity` 封装 | 公开 + auth selectable + admin |
| F1 | PublishSettingsModal 活动区 | 折叠区/占用只读/截止互斥不可勾；`fileId` |
| F2 | publish 类型与错误处理 | `activityIds: string[]`；整单失败提示重试 |
| F3 | 中台活动管理（左右栏） | 调 admin API；创建/页面 preview·publish/投稿/统计 |
| F4 | 通知 | `work_submission_status` → 作品详情 |
| F5 | 标准活动 HTML 模板样例（可选） | 运营侧；非主站排期 |

---

## 9. 分阶段交付（本文件内）

| 阶段 | 内容 | 预估 | 依赖 |
|------|------|------|------|
| **P0-a** | 表结构 + 活动 CRUD + HTML preview/publish | 中 | — |
| **P0-b** | selectable + publish 投稿 + 互斥整单 | 中 | P0-a |
| **P0-c** | 审核 + works/detail 亮墙 + 通知 | 中 | P0-b |
| **P0-d** | 中台 UI 联调 + 双运行时注入验收 | 中 | P0-a~c |

**建议开工顺序**：B0→B1→B2 与 F3 骨架并行 → B3/F1/F2 → B4/B5/F4 → 用真实 HTML 打通亮墙。

**后续**：见 `活动系统-P1-计划书.md`（依赖本 P0 上线；表/路径引用需随本版对齐）。

---

## 10. 风险与对策

| 风险 | 对策 |
|------|------|
| 与推广系统概念混淆 | 菜单文案「作品活动」；表前缀 `work_activity_*`；API `/activity` 与 `/promotions` 分离 |
| 静态托管 path 未定 | 接口先返回可配置 URL；模板用相对/注入 apiBase |
| 并发勾选绕过互斥 | DB 事务 + 条件约束；失败整单 400 |
| `recommend` 无配置 | P0 按 hot 公式；P1 上真推荐 |
| 双运行时写死 `/funloom` | 注入与 FE 一律 `getAppBasePath` / 环境变量 |
| 自增 id 可枚举 | `activityId` 只用 `generateShortId` |

---

## 11. 验收清单（上线前）

- [ ] 创建活动得到 `generateShortId` 不可变 `activityId`（非 1/2/3）；重复主题标签拒绝
- [ ] preview 可上传并打开预览；publish 将预览复制到正式路径；CONFIG 三字段正确（CF / 阿里云各验一次）
- [ ] 正式发布失败时旧正式文件仍可访问
- [ ] 投稿期勾选后生成 pending；重复提交不双计
- [ ] MULTIPLE / EXCLUSIVE_GROUP / EXCLUSIVE_ALL 冲突在勾选阶段不可选；服务端仍校验
- [ ] 截止后 selectable 无该活动；服务端拒绝新投且**作品不发布**
- [ ] 审核通过上墙；拒绝下墙并释放互斥；可再投新建记录
- [ ] rejected→pending 冲突时禁止恢复
- [ ] `works` 仅 approved；`sort=hot`/`recommend` 按 点赞30%+收藏40%+浏览30%
- [ ] `detail` 无敏感字段
- [ ] 审核结果出现在通知中心（`work_submission_status`）
- [ ] 活动页投稿按钮进入创作提交页且默认不勾选
- [ ] 推广中心旧链路回归通过

---

## 12. 口径确认记录

| 问题 | 结论 |
|------|------|
| CONFIG 字段 | 仅 activityId / apiBase / submitUrl |
| 投稿状态模型 | 小写 `pending` / `approved` / `rejected` |
| 用户取消参与 | V1 不允许 |
| 规则长文 | 在 HTML；中台不配 |
| 联系官方 | 模板内；无中台开关 |
| HTML 版本 | 无历史回滚；preview → 复制到正式路径 |
| 与推广关系 | 并行；表/API/通知分离 |
| P0 vs P1 | 闭环投审墙 = P0；结算/名单/结果页/发现 = P1 |
| 提交页勾选 | **纳入 P0** |
| 占用中再勾其它活动 | **禁止**（只读标签） |
| 截止/互斥活动 | **不展示或不可勾** |
| 活动校验失败 | **整单 400，作品不发布** |
| 草稿与活动 | 草稿不写投稿；仅发布成功创建 pending |
| 中台布局 | 同页左右栏 + `?id=` |
| 中台 API | `/api/admin/activities*`；staff = admin∪operator；不双挂 operator API |
| 投稿列表 UI | **一张表 + 状态筛选** |
| 批量审核 | P0 不做 |
| 发布语义 | 「发布/更新活动页」≠ 赛程「进行中」 |
| 创建 vs HTML | 一步创建；HTML 用 preview/publish 两接口 |
| 删除 | 草稿可删；有投稿仅下线/归档 |
| 通知 | `work_submission_status`；通过+拒绝；点进作品详情 |
| 结果公示按钮 P0 | 可展示，点击「暂未开放」 |
| 操作日志 | 本期不做 |
| 表名 | `work_activities` + `work_activity_submissions` + `work_submission_notifications` |
| activityId | `generateShortId`（`interface/utils/id.js`） |
| 作品键 | `fileId` / `file_id` |
| 分页 | `page` + `pageSize` |
| 热度 | 点赞 30% + 收藏 40% + 浏览 30%；recommend→hot |
| 审核 Body | `{ reviewStatus, reviewRemark? }` |
| participationMode | API UPPER |

---

## 13. 一句话交付定义

> 运营发布带注入配置的活动页，创作者在发布时勾选参与，审核通过后活动页作品墙能稳定拉到该作品。
