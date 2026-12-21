# DigitalScopeLab Admin

> **DigitalScopeLab 生态统一管理控制台**
> 一个入口管理所有产品 —— 内容、用户、审计、监控与配置。

[![Vue](https://img.shields.io/badge/Vue-3.5-42b883)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)](https://www.typescriptlang.org/)
[![Pinia](https://img.shields.io/badge/Pinia-3-ffd859)](https://pinia.vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff)](https://vite.dev/)
[![pnpm](https://img.shields.io/badge/pnpm-11-f69220)](https://pnpm.io/)

## 项目简介

**DigitalScopeLab Admin** 是 DigitalScopeLab 全生态的统一后台管理平台，对应线上地址 `admin.digitalscopelab.com`。

它把原本分散在各个子项目里的管理能力收敛到同一个控制台里：通过「产品注册表（Product Registry）」插件化纳管 **Diagram、Intelligence、Open、Tools、Blog、Main** 六个业务模块，并由统一的「平台层」提供用户管理、审计日志、系统设置与运行监控等公共能力。

项目采用 **Vue 3 + TypeScript + Pinia + Vite** 构建的 pnpm monorepo，配备富文本编辑器 TipTap 与代码编辑器 CodeMirror，覆盖博客文章撰写、开源项目发布、站点内容维护、图表项目查看、情报源配置、用户与权限管理等典型后台场景。

### 设计原则

- **零自带数据库**：后台本身不持有业务数据，所有读写通过统一 API 完成，避免数据割裂。
- **统一认证**：登录态由统一 API 的 Session Cookie 承载，权限校验由服务端 `requireAdmin` 强制把关。
- **模块插件化**：各产品模块通过产品注册表接入，新增业务模块不需要改造壳层。
- **中文优先**：后台面向内部运营与开发团队，界面语言以简体中文为主。

## 核心能力

### 产品模块

| 模块 | 能力 |
|---|---|
| Diagram | 在线绘图产品的项目、用户与内容管理入口 |
| Intelligence | 技术情报平台的数据源、采集任务与内容审核管理 |
| Open | 开源项目、版本发布与下载包管理 |
| Tools | 开发者工具箱的内容与站点配置 |
| Blog | 博客文章、分类、标签、系列、媒体与导入的 CMS 管理端（基于 TipTap / CodeMirror） |
| Main | 主站内容与发布链路管理 |

### 平台层

- **用户管理**：用户列表、状态、角色与账号信息管理
- **审计日志**：关键管理操作的可追溯记录
- **系统设置**：生态级配置项统一维护
- **运行监控**：服务状态、关键指标与健康信息展示
- **权限校验**：所有管理员接口强制鉴权，非管理员无法访问

## 技术栈

| 领域 | 选型 |
|---|---|
| 前端框架 | Vue 3（Composition API） |
| 语言 | TypeScript 5.9 |
| 状态管理 | Pinia 3 |
| 路由 | Vue Router 4 |
| 构建 | Vite 8 |
| 富文本编辑 | TipTap |
| 代码编辑 | CodeMirror |
| UI / 组件 | 自研 + `@digitalscopelab/ui` 共享组件 |
| 类型契约 | `@digitalscopelab/types`、`@digitalscopelab/api-client` |
| 测试 | Vitest（101 条用例） |
| 规范 | ESLint 10、Prettier、vue-tsc |
| 包管理 | pnpm 11（Node.js ≥ 20） |

## 仓库结构

```text
.
├── apps/
│   └── admin-web/             # 后台管理前端应用
├── packages/
│   ├── ui/                    # 共享 UI 组件
│   ├── api-client/            # 统一 API 客户端封装
│   ├── types/                 # 全局类型与接口契约
│   └── config/                # 共享构建 / 规范配置
├── docs/
│   ├── ADMIN_DATA_VISIBILITY_CONTRACT.md
│   └── decisions/             # 架构决策记录（ADR）
├── scripts/                   # 版本同步、校验、打包脚本
└── package.json
```

## 快速开始

> 环境要求：Node.js ≥ 20、pnpm ≥ 11；需要先启动 [`digitalscopelab-api`](https://github.com/damiaoloia5-ui/digitalscopelab-api) 以提供认证与数据接口。

```bash
# 安装依赖（会自动同步版本）
pnpm install

# 开发模式：启动整个 workspace
pnpm dev

# 仅启动后台前端（端口 5175）
pnpm dev:admin

# 类型检查
pnpm typecheck

# 规范检查
pnpm format:check && pnpm lint

# 单元测试
pnpm test

# 生产构建
pnpm build

# 完整验证链路（格式 + Lint + 类型 + 测试 + 构建）
pnpm verify
```

### 常用脚本一览

| 脚本 | 作用 |
|---|---|
| `pnpm dev` / `dev:admin` | 并行启动 workspace / 仅启动后台前端 |
| `pnpm build` | 构建全部 workspace 应用 |
| `pnpm lint` / `format` / `format:check` | 代码规范检查与格式化 |
| `pnpm typecheck` | 根项目 + 全子包类型检查 |
| `pnpm test` / `test:watch` | 运行 / 监听单元测试 |
| `pnpm verify` | 完整质量验证 |
| `pnpm verify:production-build` | 校验生产构建产物 |
| `pnpm verify:release-config` | 校验发布配置 |
| `pnpm version:sync` | 同步 workspace 版本号 |
| `pnpm package:source` | 源码打包 |
| `pnpm package:release` | 发布包打包 |

## 与统一后端协作

后台的登录、鉴权与所有业务数据请求均指向统一 API：

- 认证：统一 API 的 Session Cookie（HttpOnly），登录强制验证验证码
- 鉴权：管理端接口由服务端 `requireAdmin` 中间件统一校验，前端路由守卫只做体验层拦截
- 数据可见性：遵循 [`docs/ADMIN_DATA_VISIBILITY_CONTRACT.md`](docs/ADMIN_DATA_VISIBILITY_CONTRACT.md) 中定义的可见性契约
- API 契约：类型集中定义于 `packages/types`，请求封装于 `packages/api-client`

## 架构决策记录（ADR）

`docs/decisions/` 目录保存了项目演进过程中的关键决策，例如：

- `001-monorepo.md` — 采用 pnpm monorepo 组织前后端共享包
- `002-diagram-document.md` — 图表文档模型的统一设计
- `003-auth-identity-model.md` — 统一认证身份模型
- `005-session-cookie.md` — 会话 Cookie 方案
- `006-sql-parser.md` — SQL 解析器选型
- `010-diagram-document-v2.md` — 图表文档模型 v2
- `011-relational-edge-routing.md` — 关系图边路由
- `012-chen-notation.md` — Chen 记法支持
- `013-unified-graph-platform.md` — 统一图平台
- `014-deterministic-source-parsers.md` — 确定性源码解析器
- `015-obstacle-routing.md` — 避障路由算法

## DigitalScopeLab 生态

| 仓库 | 角色 |
|---|---|
| [digitalscopelab-main](https://github.com/damiaoloia5-ui/digitalscopelab-main) | 品牌官网 |
| [digitalscopelab-admin](https://github.com/damiaoloia5-ui/digitalscopelab-admin) | 管理后台（本仓库） |
| [digitalscopelab-api](https://github.com/damiaoloia5-ui/digitalscopelab-api) | 统一后端 |
| [digitalscopelab-diagram](https://github.com/damiaoloia5-ui/digitalscopelab-diagram) | 在线绘图 |
| [digitalscopelab-blog](https://github.com/damiaoloia5-ui/digitalscopelab-blog) | 博客系统 |
| [digitalscopelab-intelligence](https://github.com/damiaoloia5-ui/digitalscopelab-intelligence) | 情报平台 |
| [digitalscopelab-open](https://github.com/damiaoloia5-ui/digitalscopelab-open) | 开源中心 |
| [digitalscopelab-tools](https://github.com/damiaoloia5-ui/digitalscopelab-tools) | 开发者工具箱 |
| [digitalscopelab-yanxi](https://github.com/damiaoloia5-ui/digitalscopelab-yanxi) | 研析考研平台 |
| [ambient-translate](https://github.com/damiaoloia5-ui/ambient-translate) | 语境翻译 |
| [InkRealm](https://github.com/damiaoloia5-ui/InkRealm) | 墨境小说创作台 |

## 项目状态

- 当前版本：`v0.13.0`
- 维护状态：持续迭代中
- 许可证：未提供开源许可证文件，保留所有权利。

## 贡献与反馈

欢迎通过 Issue 反馈问题或建议，提交 PR 前请先阅读现有 ADR 并确保 `pnpm verify` 全部通过。

---

© DigitalScopeLab. All rights reserved.
