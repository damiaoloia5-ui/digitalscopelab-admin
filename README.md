# DigitalScope Admin

> 生态当前状态与本轮验收边界：[工作区当前状态](../../docs/ECOSYSTEM_CURRENT_STATE.md)（2026-10-08）；历史记录不代表今天的生产状态。

DigitalScopeLab 生态**唯一管理后台**（版本以 package.json 为准），部署于
`admin.digitalscopelab.com`（noindex + 建议访问限制）。本仓经 git filter-repo
自原 digitalscopelab-platform 抽取（ADR-026，相关路径历史保留）。

## 职责

- **产品模块**（Product Registry 驱动，只注册真实可用模块，禁止占位假入口）：
  - **Diagram**（/diagram）：全用户云端项目运营列表 + 使用统计
  - **Intelligence**（/intelligence）：经统一 API 代理情报运营面
  - **Open**（/open）：项目、版本、发行包与源码管理；内容状态和网站部署记录分离
  - **Tools**（/tools）：manifest 驱动的名称、UTC 日统计、来源与新鲜度
  - **Blog**（/blog）：CMS 写侧——文章编辑器（Markdown/富文本/分屏三模式）、
    草稿→发布状态机、修订历史与 diff 恢复、系列、分类标签、媒体库、
    导入中心（URL/docx/PDF/xlsx）、发布中心（preflight + webhook 重建）
  - **Main**（/main）：总站产品矩阵双语编辑 + 更新日志 + 发布链
    （校验 → 快照 → HMAC Webhook → SSG 重建）
- **平台层**：用户 / 审计（product 维度徽标）/ 平台设置 / 系统监控
- **不承载**任何业务数据库：数据读写全部经统一 API（digitalscopelab-api），
  认证复用统一 API 的管理员会话（Session Cookie + requireAdmin，无第二套密码体系）

## 仓库结构

```
digitalscopelab-admin/
├── apps/
│   └── admin-web/       管理后台前端（Vue 3 + Pinia + TipTap/CodeMirror · dev 5175）
│       └── src/
│           ├── registry/     Product Registry（产品模块注册表）
│           ├── api/          数据访问层（platform/diagram/blog/main-cms 四域客户端）
│           ├── modules/      产品模块页面（diagram/blog/main）
│           └── pages/        平台公共页面（用户/审计/设置/监控）
├── packages/
│   ├── ui/              设计令牌与基础组件（†受控镜像，所有者=diagram 仓）
│   ├── api-client/      统一 API 客户端（†受控镜像，所有者=api 仓）
│   ├── types/           API 契约类型（†受控镜像，所有者=api 仓）
│   └── config/          共享 tsconfig + 版本号 + 运行时公共配置
├── docs/decisions/      ADR 同步副本（正本在 digitalscopelab-diagram 仓）
└── scripts/             构建、校验、打包、版本同步
```

† 跨仓共享包按 ADR-027 治理：只在所有者仓修改，同变更集同步镜像，
工作区根 `scripts/check-contracts-sync.mjs` 校验。

## 快速开始

```bash
# 要求：Node ≥ 20，pnpm 11
pnpm install
pnpm dev:admin           # http://localhost:5175
```

前置条件：统一 API（digitalscopelab-api 仓）需在 3000 端口运行——
登录（手机验证码 / 密码）、全部模块数据、Blog/Main CMS 均依赖它。
dev 模式经 Vite 同源代理访问 API；生产经运行时 `config.js`（ADR-018）。

登录身份需 role=ADMIN（非管理员账户登录后会被明确拒绝）。

## 常用命令

```bash
pnpm lint                    # ESLint
pnpm format:check            # Prettier 校验
pnpm typecheck               # 全仓 TypeScript 严格检查
pnpm test                    # Vitest（authoring 编辑器/导入/富文本清洗等 101 用例）
pnpm build                   # admin-web 生产构建
pnpm verify                  # format:check → lint → typecheck → test → build
pnpm verify:production-build # 生产产物扫描（禁 localhost/mock/devCode）
pnpm verify:release-config   # 运行时 config.js 生产/预发校验（ADR-018）
pnpm version:sync            # 根版本号 -> packages/config
```

## 发布工件（ADR-026：每仓独立工件）

```bash
pnpm build
node scripts/package-source.mjs     # releases/digitalscopelab-source-v<ver>.tar.gz
node scripts/package-release.mjs    # releases/digitalscopelab-admin-release-v<ver>.tar.gz
```

工件为 admin-web 静态产物（含运行时 config.js，staging 模板防串环境校验）

- 硬审计（env/私钥/node_modules/coverage/git 零容忍）。

## 语言政策

内部管理工具，**zh-CN 单语言**（不制造半成品英文后台，见 ADMIN_ARCHITECTURE §6）。

## 更多文档

- [docs/decisions/](docs/decisions/) —— ADR 同步副本（001–027）
- 生态级：工作区根 `ADMIN_ARCHITECTURE.md`（后台架构）、
  `NEW_PRODUCT_INTEGRATION_GUIDE.md`（新产品接入本后台的完整流程）
- [CHANGELOG.md](CHANGELOG.md)
