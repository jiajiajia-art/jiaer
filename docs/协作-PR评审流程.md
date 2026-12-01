# 协作：个人短分支 + PR 评审

目标分支（当前）：`feature-editor-1026`（Kuran `origin`）

## 本机身份

```bash
git config --global user.name "jiajia"
git config --global user.email "jiajiajia-art@users.noreply.github.com"
```

本机已固定；新提交作者应为 **jiajia**。

## 推荐流程

```bash
git fetch origin
git checkout feature-editor-1026
git pull --ff-only origin feature-editor-1026
git checkout -b jiajia/<主题>

# 开发… 提交…
git push -u origin HEAD

gh pr create --base feature-editor-1026 --title "..." --body "...

Made with [Cursor](https://cursor.com)"
# 或 Draft：
# gh pr create --draft --base feature-editor-1026 --title "..." --body "..."
```

评审通过后再合并。合并后：

```bash
git checkout feature-editor-1026
git pull --ff-only origin feature-editor-1026
git branch -d jiajia/<主题>
git push origin --delete jiajia/<主题>   # 若远程仍在
```

## 和旧习惯的差别

| 旧 | 新 |
| --- | --- |
| 直接推 `feature-editor-1026` | 个人分支 → PR → 评审 → 合并 |
| WIP 只在 stash | WIP 推个人分支 / Draft PR |
| 作者可能变成同事 | 固定 jiajia |

## GitHub 仓库设置（需管理员在网页打开一次）

Settings → Branches → Branch protection rule（保护 `feature-editor-1026` 或日后的 `main`）：

1. Require a pull request before merging
2. Require approvals：至少 1
3. （可选）Require status checks to pass
4. Do not allow bypassing the above settings（按团队权限调整）

没有管理员权限时，流程仍靠约定 + Cursor 规则约束助手执行。