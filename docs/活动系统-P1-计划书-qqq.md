# 活动系统 P1 — 计划书（v1.0）

> **日期**：2026-10-23  
> **入口**：中台结算/名单/结果公示；创作顶栏滚动位；「我的→活动」列表；活动页「结果公示」与往期获奖  
> **角色**：创作者 / 访客（发现与结果页）；`admin` / `operator`（结算与发布，staff）  
> **关联产品文档**：`.cursor/doc/活动页/tmp.md`（全文口径以此为准；本计划只落地 P1）  
> **关联计划**：`.cursor/doc/活动页/活动系统-P0-计划书.md`（**表名/路径/枚举以 P0 定稿为准**）  
> **前置依赖**：**依赖 P0 已上线**（`work_activities` / `work_activity_submissions` / `work_submission_notifications`、主 HTML preview→publish、`ACTIVITY_CONFIG`、投稿审核、公开 `detail`/`works`、创作提交勾选）。未完成 P0 不得单独排期本文件交付面。  
>
> **范围锁定**：结算快照 → 1–10 名获奖名单 → 结果公示 HTML；用户端发现入口（创作滚动位 + 我的→活动）  
> **不改**：P0 已定投稿状态机与互斥语义；推广中心；财务打款；埋点；非名次奖/一作品多奖（P2）；**操作日志表 / 审计流水（与 P0 一致，本期不做）**  
> **可复用**：P0 `work_activities` / 投稿表 / detail 字段扩展点；通知中心；`ProfileFunctionPanel` 入口槽；`Create.tsx` 顶栏区域；`generateShortId`；admin 路径复数约定

**文档版本**：v1.0  
**最后更新**：2026-10-29（与 P0 表名/路径/枚举/无操作日志对齐）  
**一句话交付**：能结算出 1–10 名并公开，能发结果页，用户能在创作/我的里发现活动。

---

## 0. 目标与成功标准

| 目标 | 验收 |
|------|------|
| 截止进入结算中；无 `pending` 才可生成正式快照 | 有待审时按钮禁用并提示数量；不自动拒、不带审快照 |
| 编辑并正式发布第 1–10 名 | 发布后活动进「已结束」；`GET /api/activity/winners` 可读 |
| 已结束后可发结果公示 HTML | 未结束不可发正式页；detail 门禁正确 |
| 创作顶栏滚动位 | 仅未截止且配置进位的活动；无则整区隐藏 |
| 「我的→活动」列表 | 进行中含结算中；已结束=名单已发布后；角标含结算中 |

**非目标**

- 重新建设投审墙（属 P0）
- 独立奖项体系 / 多奖叠加 / 自动打款
- 活动页 PV 埋点、企业微信运营通知（可选后续）
- HTML 历史版本回滚
- 操作日志表 / 中台日志页 / 导出「记审计流水」（与 P0 一致不做）

---

## 1. 现状锚点（在 P0 之上）

### 1.1 依赖检查（开工前勾选）

- [ ] P0：活动可 preview→publish 主 HTML 且 CONFIG 注入正确
- [ ] P0：投稿 `pending`/`approved`/`rejected` + 互斥/截止生效（整单失败策略）
- [ ] P0：`GET /api/activity/detail`、`GET /api/activity/works` 可用（含 hot 公式）
- [ ] P0：创作提交可勾选 `activityIds`（`string[]`，短 ID）
- [ ] P0：表为 `work_activities` / `work_activity_submissions` / `work_submission_notifications`；管理端 `/api/admin/activities*`

### 1.2 目标数据流

```
投稿截止 → status=settling
  → 审完所有 pending
  → 生成不可变结算快照
  → 编辑获奖草稿（1–10）→ 正式发布名单 → status=ended
  →（可选）结果公示 HTML：preview → publish（预览复制到正式路径）
  → detail.resultAnnouncementPublished=true
  → 活动页「结果公示」可跳转；往期墙读 winners

用户发现：
  Create 顶栏 ← GET /api/activity/client/carousel（未截止）
  我的→活动 ← GET /api/activity/client/list
```

### 1.3 与现有能力对照

| 能力 | P0 后现状 | 本计划 |
|------|-----------|--------|
| 结算 / 快照 | 无 | 新建 `work_activity_settle_snapshots` |
| 获奖名单 | 无 | 草稿/已发布版本；公开 winners |
| 结果公示 HTML | 无（detail 可已有占位字段） | 对齐主页：preview / publish（复制到正式路径） |
| 推荐排序 | works 的 `recommend` 按 hot 兜底 | 中台推荐配置；有配置则真推荐 |
| 看板导出 | `stats/basic` 计数 | 指标看板 + 导出文件（**不写操作日志表**） |
| 创作滚动位 / 我的活动 | 无（有推广入口可参考） | 新建 FE + client list APIs |

### 1.4 关键文件（拟）

| 层 | 文件 | 动作 |
|----|------|------|
| FE 创作 | `src/page/Create.tsx`、`Create.module.css` | 顶部活动滚动位 |
| FE 我的 | `ProfileFunctionPanel`（或等价）+ 新建活动列表页 | 「活动」入口 + 分栏列表 |
| FE 路由 | `src/App.tsx` | 如 `/activities`；中台仍 `/operator/.../activities*` |
| FE API | `src/api/activity/*` | 扩展 list/carousel/winners/admin 结算 |
| FE 中台 | ActivityAdmin 增页签 | 推荐 / 看板 / 结算结果 / 结果公示 HTML |
| BE | snapshot / winners / result HTML / client list APIs | 见 §4–§5；路径 `/api/admin/activities*` |

---

## 2. 产品规则（定稿）

原文：`tmp.md` 二§7.4 / 7.3.5 / 7.8–7.11 / 7.7.2；三§2–3；建议优先级 P1。

### 2.0 一句话

> 先发名单进已结束，再发结果 HTML；发现入口服务「还能看见 / 还能投」。

### 2.1 时序与状态

| # | 规则 | 状态 |
|---|------|------|
| T1 | 截止 → 结算中：关投稿；结果公示按钮仍不可跳转 | ✅ |
| T2 | 存在任一 `pending` → **禁止**生成正式结算快照 | ✅ |
| T3 | 不自动批量拒绝；不带 `pending` 出快照 | ✅ |
| T4 | 正式发布获奖名单 → 进入**已结束**（不是发结果 HTML） | ✅ |
| T5 | 仅已结束后可发结果公示 HTML 正式页 | ✅ |
| T6 | 用户端：「进行中」= 中台进行中 + 结算中；「已结束」= 名单已发布后 | ✅ |
| T7 | 创作滚动位：投稿未截止才展示；结算中移除 | ✅ |
| T8 | 角标「进行中数量」含结算中 | ✅ |

### 2.2 结算与名单

| # | 规则 | 状态 |
|---|------|------|
| W1 | 快照不可变；重结算必须新版本 + 原因 | ✅ |
| W2 | 仅 1–10 名次槽；一名次一部作品；不要求填满但须有第 1 名；原则上无空档 | ✅ |
| W3 | 草稿不影响线上；正式发布后 winners 可读 | ✅ |
| W4 | 改已发布名单：重新打开 → 新版本 → 再发布 | ✅ |
| W5 | 名单已发布后：禁止直接 `approved`→`rejected`（须先重开名单或超管强原因） | ✅ |
| W6 | V1 无独立非名次奖 / 多奖叠加 | ✅ |

### 2.3 发现与列表

| # | 规则 | 状态 |
|---|------|------|
| D1 | 滚动位字段：`clientVisible` / `creatorCarouselEnabled` / `order` / `banner` / `summary` | ✅ |
| D2 | 无符合条件活动 → 隐藏整块滚动位 | ✅ |
| D3 | 结算中卡片：「查看活动」有，「去创作」无 | ✅ |
| D4 | 参与态展示：未参与 / 审核中 / 有效 / 未通过（对齐 `pending`/`approved`/`rejected`） | ✅ |

---

## 3. 状态机 / 结算流

```
ongoing --截止--> settling
                   │
                   ├─ 处理 pending → 全部非 pending
                   ├─ 生成快照（不可变）
                   ├─ 编辑名单草稿
                   └─ 正式发布名单 ──► ended
                                         │
                                         └─ 结果公示 HTML preview → publish
                                              → detail 可跳转
```

**用户端对照**

| 中台 | 列表分栏 | 卡片文案 | 滚动位 | 去创作 |
|------|----------|----------|--------|--------|
| 进行中（未截止） | 进行中 | 进行中 | 可 | 可 |
| 结算中 | 进行中 | 评选中/结算中 | 否 | 否 |
| 已结束 | 已结束 | 已结束 | 无 | 无 |

---

## 4. 数据模型

> 域前缀与 P0 一致：`work_activity_*`。`activityId` = `work_activities.id`（TEXT 短 ID）。作品键 = `file_id` / API `fileId`。

### 4.1 扩展 `work_activities`

| 字段 | 说明 |
|------|------|
| clientVisible / creatorCarouselEnabled / creatorCarouselOrder | 发现（P0 可已埋默认值） |
| clientBannerUrl / clientSummary | 滚动位/列表 |
| resultAnnouncementPreviewUrl / OfficialUrl / Published / hash 等 | 结果页（行内字段，无独立 page_files 表） |
| winnersPublishedAt | 进已结束时间 |

### 4.2 `work_activity_settle_snapshots`

版本号、`activity_id`、生成时间/人、热度算法版本、作品指标 JSON、原因（重结算）。

### 4.3 `work_activity_winner_lists` + `work_activity_winner_items`

- 名单：版本、状态（`editing` / `published` / `discarded`）、确认/发布人时间  
- 条目：rank 1–10、`file_id`、`submission_id`、展示文案、奖励说明、是否人工调整  

约束：同版本同作品不占两名次；同名次一作品。

### 4.4 `work_activity_recommendations`（可选表或投稿扩展）

`file_id`、order、起止时间、后台理由；无效/下架自动退出。接入后 `works?sort=recommend` 走真推荐；否则仍按 P0 hot 公式。

### 4.5 本计划无

财务打款表；埋点表；**操作日志表**。

---

## 5. 接口契约

路径与 P0 一致：公开 `/api/activity/*`；管理端 **`/api/admin/activities*`**（复数）；鉴权 staff = admin ∪ operator；**不**双挂 `/api/operator/activities*`。分页：`page` + `pageSize`。

### 5.1 公开（增量）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/activity/winners` | 已发布 1–10 名 |
| GET | `/api/activity/detail` | **行为变更**：补齐结果公示门禁字段（若 P0 已占位则填实） |

#### 5.1.1 winners

```http
GET /api/activity/winners?activityId=a1b2c3d4e5f60718&limit=10
```

未发布 → 空列表。最多 10；按名次升序。含公开快照字段；无内部备注。条目作品键为 `fileId`。

#### 5.1.2 detail 门禁

- `status === "settling"` → 未结束  
- 可跳转条件：`status` 为 `ended`（及之后公开态）且 `resultAnnouncementPublished === true` 且 URL 非空  

### 5.2 用户侧发现

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/activity/client/carousel` | 创作滚动位（可匿名） |
| GET | `/api/activity/client/list` | 进行中/已结束分页；登录可带参与态（`submissionStatus`） |
| GET | `/api/activity/client/badge` | 可选：进行中数量（含结算中） |

`list` Query：`tab=ongoing|ended`、`page`、`pageSize`。  
`ongoing` 服务端返回中台 `ongoing`+`settling`；客户端映射文案。

### 5.3 管理端（增量）

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/admin/activities/:id/settle/snapshot` | 生成快照（拒 `pending`） |
| GET | `/api/admin/activities/:id/settle/snapshots` | 版本列表 |
| GET/PUT | `/api/admin/activities/:id/winners/draft` | 草稿读写 |
| POST | `/api/admin/activities/:id/winners/publish` | 正式发布 → `ended` |
| POST | `/api/admin/activities/:id/winners/reopen` | 重开 + 原因 |
| GET | `/api/admin/activities/:id/winners/search` | 选作品弹窗（按 `fileId`） |
| POST | `/api/admin/activities/:id/result-html/preview` | 结果公示预览（multipart 上传 + 注入约定；仅 `ended` 后可正式发） |
| POST | `/api/admin/activities/:id/result-html/publish` | 预览复制到正式路径（改名）；失败保留旧正式文件 |
| * | 推荐 CRUD/排序 | 挂 `/api/admin/activities/:id/recommendations...`（实现自定） |
| GET | `/api/admin/activities/:id/dashboard` | 看板指标 |
| POST | `/api/admin/activities/:id/export` | 导出文件下载；**不写操作日志表** |

逃生舱（非默认）：超管「批量拒绝剩余 `pending` + 原因」后再快照——若做，单独权限点（可用 `requireAdminUser`）。

审核加固（行为变更，仍走 P0 路径）：

```http
POST /api/admin/activities/submissions/:sid/review
Body: { "reviewStatus": "rejected", "reviewRemark": "..." }
```

名单已发布后普通 `approved`→`rejected` 按 W5 拒绝。

---

## 6. 前端交互

### 6.1 中台 — 结算结果页签

- 展示待审数量；`生成正式快照` 在 pending>0 时禁用。  
- 快照后：候选榜 → 一键填 1–10 → 搜索替换/清空/调序 → 存草稿 → 差异确认 → 发布。  
- 已发布：只读；「重新打开名单」填原因。  
- 结果公示子页：与主 HTML 分文件；未 `ended` 隐藏或禁用正式发布；流程对齐主页 **preview → publish（复制）**。

### 6.2 中台 — 推荐 / 看板

- 推荐：设置/取消、拖拽顺序、有效期；下架自动退出。  
- 看板：核心指标 + 更新时间；导出为文件下载（**无审计日志页**）。

### 6.3 创作顶栏滚动位

- 位置：创作分栏顶部，工具/列表之前。  
- 横向卡片；仅 1 个时不自动轮播。  
- 点击进活动 HTML；加载失败不阻断创作。  
- 调用：`GET /api/activity/client/carousel`。

### 6.4 「我的→活动」

- 更多服务新增「活动」+ 可选角标。  
- 列表页双 Tab；空态文案区分。  
- 卡片操作按 §2.1 / tmp 三§3.3。  
- **不改**：推广中心入口与路径。

### 6.5 活动 HTML（模板）

- 结果公示按钮接 detail 门禁文案（未开放 / 准备中 / 跳转）。  
- 往期/本期获奖区读 `winners`。  
- 亮墙 `sort=recommend`：有推荐配置走推荐；否则仍按 P0 **热度分 = 点赞 30% + 收藏 40% + 浏览 30%**。

---

## 7. 后端实施任务

| # | 任务 | 落点 |
|---|------|------|
| B10 | 快照生成与版本；pending 门禁 | settle service |
| B11 | 名单草稿/发布/重开；驱动 ended | winners |
| B12 | 公开 winners + detail 缓存刷新 | public |
| B13 | 结果公示 HTML preview/publish 时序校验 | storage |
| B14 | 推荐配置接入 `works.sort=recommend` | |
| B15 | 看板 + 导出（无日志表） | |
| B16 | client carousel/list/badge | |
| B17 | 名单已发布后的审核改无效限制（W5） | review 加固 |

## 8. 前端实施任务

| # | 任务 | 说明 |
|---|------|------|
| F10 | 中台结算/名单/结果公示 UI | 调 `/api/admin/activities*` |
| F11 | 推荐 + 看板/导出 | |
| F12 | Create 滚动位 | |
| F13 | 我的入口 + 活动列表页 + 路由 | |
| F14 | API 封装扩展 | winners/client/admin settle |
| F15 | 标准模板结果公示/往期对接（若维护样例） | |

---

## 9. 分阶段交付

| 阶段 | 内容 | 预估 | 依赖 |
|------|------|------|------|
| **P1-a** | 快照 + 名单发布 + winners + 进已结束 | 中高 | **P0 已上线** |
| **P1-b** | 结果公示 HTML + detail 门禁 | 中 | P1-a |
| **P1-c** | 用户发现（滚动位 + 我的列表） | 中 | P0 client 字段可先埋；接口可并行 P1-a |
| **P1-d** | 推荐 + 看板导出 | 中 | P0 works |

**建议开工顺序**：B10/B11 → F10 → B12/B13 → F12/F13 与 B16 → B14/B15。

**P2（不在本计划）**：异常监控增强、HTML 深安扫、复制批量、非名次奖、财务对接、操作日志（若以后要做）。

---

## 10. 风险与对策

| 风险 | 对策 |
|------|------|
| 未审完强行结算 | API+UI 双重拦截；验收用例强制 |
| 结果 HTML 早于名单 | 状态机：publish 结果页校验 `ended` |
| 滚动位与结算中混淆 | 截止即下架滚动位；列表仍可进进行中 Tab |
| 名单发布后改无效 | P0 审核接口加 W5 限制 |
| 与「推广」入口并列造成误解 | 「活动」专指作品月度赛；文案区分；表/API 与 `promotion_*` 分离 |

---

## 11. 验收清单（上线前）

- [ ] **确认 P0 回归通过**后再验下列项
- [ ] 结算中不可新投稿；结果公示不可跳转
- [ ] 有 `pending` 时无法生成正式快照；提示剩余数量
- [ ] 快照后重结算产生新版本且需原因
- [ ] 名单草稿不进 winners；发布后 winners 为 1–10；活动变已结束
- [ ] 重开名单 → 新版本 → 再发布；历史可查
- [ ] 未 `ended` 不能发结果公示正式页；`ended` 后 publish 使 detail 可跳转
- [ ] 结果公示：预览复制到正式路径；失败保留旧文件
- [ ] 创作滚动位仅未截止；无活动时整区消失
- [ ] 我的→活动：进行中含结算中；角标一致；结算中无「去创作」
- [ ] 已结束可看活动页 + 已发布获奖
- [ ] 推荐排序与无配置时 hot 兜底符合约定
- [ ] 导出可下载；**无**操作日志页/审计表依赖
- [ ] 名单已发布后普通 `approved`→`rejected` 被拒

---

## 12. 口径确认记录

| 问题 | 结论 |
|------|------|
| P1 前置 | **依赖 P0 已上线** |
| 进已结束条件 | 获奖名单正式发布 |
| 结果 HTML 时序 | 不得早于已结束；preview → 复制到正式路径 |
| 用户侧结算中 | 算进行中；文案可用「评选中」 |
| 滚动位移除条件 | 投稿截止 |
| 名次范围 | 仅 1–10 |
| 产品文档 | 与 P0 共用 `tmp.md` |
| 表/路径对齐 P0 | `work_activity_*`；`/api/admin/activities*`；`activityId` 短 ID；`fileId` |
| 投稿状态 | 小写 `pending`/`approved`/`rejected` |
| 操作日志 | **不做**（导出不记审计流水） |
| 热度兜底 | 点赞 30% + 收藏 40% + 浏览 30% |

---

## 13. 一句话交付定义

> 在 P0 闭环之上，运营能无待审结算并发布 1–10 名与结果页，用户能在创作顶栏和「我的→活动」发现并回访活动。
