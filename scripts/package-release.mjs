#!/usr/bin/env node
/**
 * 发布包打包（admin 仓，ADR-026 拆分后）：admin-web 静态 dist → 可独立部署 bundle。
 *
 * - 打包前硬审计：bundle 内出现 .env/私钥/node_modules/coverage/.git 直接失败；
 * - staging 配置校验（ADR-018）：config.staging.js 不得引用生产 API（防串环境）。
 *
 * 用法：node scripts/package-release.mjs [输出目录=releases]（需先 pnpm build）
 */
import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
  readFileSync,
} from 'node:fs'
import path from 'node:path'

const OUT_DIR = process.argv[2] ?? 'releases'
const ROOT = process.cwd()

const REQUIRED = ['apps/admin-web/dist/index.html']

/** 复制目录，支持按文件排除 */
function copyDir(from, to, { exclude = () => false } = {}) {
  mkdirSync(to, { recursive: true })
  for (const entry of readdirSync(from)) {
    const src = path.join(from, entry)
    if (statSync(src).isDirectory()) copyDir(src, path.join(to, entry), { exclude })
    else if (!exclude(src)) copyFileSync(src, path.join(to, entry))
  }
}

function* walkFiles(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) yield* walkFiles(full)
    else yield full
  }
}

/** 硬审计：env/密钥/开发垃圾零容忍，输出文件清单计数 */
function auditBundle(bundleDir) {
  const counts = { env: 0, secret: 0, nodeModules: 0, coverage: 0, git: 0, totalFiles: 0 }
  const violations = []
  for (const file of walkFiles(bundleDir)) {
    counts.totalFiles += 1
    const rel = path.relative(bundleDir, file).replaceAll('\\', '/')
    const base = path.basename(rel)
    if (base.startsWith('.env') && base !== '.env.example' && base !== '.env.production.example') {
      counts.env += 1
      violations.push(`环境变量文件：${rel}`)
    }
    if (rel.includes('node_modules/')) {
      counts.nodeModules += 1
      violations.push(`node_modules：${rel}`)
    }
    if (rel.startsWith('coverage/') || rel.includes('/coverage/')) {
      counts.coverage += 1
      violations.push(`coverage：${rel}`)
    }
    if (rel.startsWith('.git/') || rel.includes('/.git/')) {
      counts.git += 1
      violations.push(`git 元数据：${rel}`)
    }
    if (/\.(js|mjs|cjs|json|pem|key|txt)$/i.test(base)) {
      const head = readFileSync(file, 'utf8').slice(0, 4096)
      if (/-----BEGIN (RSA |EC |OPENSSH |PGP |)?PRIVATE KEY-----/.test(head)) {
        counts.secret += 1
        violations.push(`私钥材料：${rel}`)
      }
    }
  }
  return { counts, violations }
}

function main() {
  for (const required of REQUIRED) {
    if (!existsSync(path.join(ROOT, required))) {
      console.error(
        JSON.stringify({ ok: false, missing: required, hint: '先执行 pnpm build' }, null, 2),
      )
      process.exit(1)
    }
  }

  const version = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version
  const bundleName = `digitalscopelab-admin-release-v${version}`
  const bundleDir = path.join(OUT_DIR, bundleName)
  if (existsSync(bundleDir)) rmSync(bundleDir, { recursive: true, force: true })

  // Web 静态文件（含运行时 config.js，ADR-018）
  copyDir(path.join(ROOT, 'apps/admin-web/dist'), path.join(bundleDir, 'web/admin-web'))

  // Staging 配置校验：staging 模板不得引用生产 API（防 Staging→Production 串环境）
  const stagingConfig = path.join(bundleDir, 'web/admin-web/config.staging.js')
  if (existsSync(stagingConfig)) {
    const text = readFileSync(stagingConfig, 'utf8')
    if (text.includes('api.digitalscopelab.com')) {
      rmSync(bundleDir, { recursive: true, force: true })
      console.error(
        JSON.stringify(
          { ok: false, violation: 'web/admin-web/config.staging.js 引用了生产 API 地址' },
          null,
          2,
        ),
      )
      process.exit(1)
    }
  }

  // 版本清单
  writeFileSync(
    path.join(bundleDir, 'VERSION.json'),
    JSON.stringify({ name: 'digitalscopelab-admin-release', version, node: '>=20' }, null, 2) +
      '\n',
  )

  // 硬审计（失败即中止并清理，不产出工件）
  const { counts, violations } = auditBundle(bundleDir)
  if (violations.length > 0) {
    rmSync(bundleDir, { recursive: true, force: true })
    console.error(JSON.stringify({ ok: false, audit: counts, violations }, null, 2))
    process.exit(1)
  }

  // tar.gz
  const archive = path.join(OUT_DIR, `${bundleName}.tar.gz`)
  execFileSync('tar', ['-czf', archive, '-C', OUT_DIR, bundleName], { stdio: 'pipe' })

  console.log(
    JSON.stringify(
      {
        ok: true,
        archive,
        version,
        bundleDir: bundleName,
        sizeBytes: statSync(archive).size,
        audit: counts,
      },
      null,
      2,
    ),
  )
}

main()
