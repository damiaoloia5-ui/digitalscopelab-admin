<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { ApiClientError } from '@digitalscopelab/api-client'
import type { AdminActionLogItem } from '@digitalscopelab/types'
import { listAuditLogsPaged } from '@/api/platform'
import AdminLayout from '@/layouts/AdminLayout.vue'

/** 管理员操作审计（P3-1：真实分页+product/action 过滤——后端 cursor 延续，非前端截断） */

const logs = ref<AdminActionLogItem[]>([])
const loading = ref(false)
const loadError = ref<string | null>(null)
const total = ref(0)
const nextCursor = ref<string | null>(null)
const hasPrevious = ref(false)
const cursorStack = ref<string[]>([])

const filterProduct = ref('')
const filterAction = ref('')

async function load(before?: string): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    const data = await listAuditLogsPaged({
      product: filterProduct.value.length > 0 ? filterProduct.value : undefined,
      action: filterAction.value.length > 0 ? filterAction.value : undefined,
      before,
      pageSize: 50,
    })
    logs.value = data.items
    total.value = data.total
    nextCursor.value = data.nextCursor
    // cursor 栈：后退
    if (before !== undefined) {
      cursorStack.value.push(before)
      hasPrevious.value = cursorStack.value.length > 0
    } else {
      cursorStack.value = []
      hasPrevious.value = false
    }
  } catch (thrown) {
    loadError.value = thrown instanceof ApiClientError ? thrown.message : '加载失败'
  } finally {
    loading.value = false
  }
}

function nextPage(): void {
  if (nextCursor.value === null) return
  void load(nextCursor.value)
}

function previousPage(): void {
  cursorStack.value.pop()
  const prev = cursorStack.value[cursorStack.value.length - 1]
  cursorStack.value.pop()
  void load(prev)
  hasPrevious.value = cursorStack.value.length > 0
}

function resetFilters(): void {
  filterProduct.value = ''
  filterAction.value = ''
  void load()
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })
}

const ACTION_LABEL: Record<string, string> = {
  'user.ban': '封禁用户',
  'user.unban': '解封用户',
  'config.update': '更新配置',
}

const PRODUCT_LABEL: Record<string, string> = {
  platform: '平台',
  diagram: 'Diagram',
  blog: 'Blog',
  main: 'Main',
  open: 'Open',
}

const PRODUCT_OPTIONS = [
  { value: '', label: '全部产品' },
  { value: 'platform', label: '平台' },
  { value: 'diagram', label: 'Diagram' },
  { value: 'blog', label: 'Blog' },
  { value: 'main', label: 'Main' },
  { value: 'open', label: 'Open' },
]

function productLabel(product: string): string {
  return PRODUCT_LABEL[product] ?? product
}

onMounted(() => void load())
</script>

<template>
  <AdminLayout>
    <template #heading>审计日志</template>

    <div class="logs">
      <p v-if="loadError !== null" class="logs__error">{{ loadError }}</p>

      <!-- P3-1：过滤栏（product/action + 重置） -->
      <div class="logs__filters">
        <select v-model="filterProduct" class="logs__select" @change="void load()">
          <option v-for="opt in PRODUCT_OPTIONS" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
        <input
          v-model="filterAction"
          type="search"
          class="logs__action-input"
          placeholder="动作过滤（如 user.ban）"
          @keyup.enter="void load()"
        />
        <button type="button" class="logs__reset" @click="resetFilters">重置</button>
        <span class="logs__total">共 {{ total }} 条</span>
      </div>

      <div v-if="loading" class="logs__state">加载中…</div>
      <div v-else-if="logs.length === 0" class="logs__state">
        {{ total === 0 ? '暂无管理操作记录' : '本页无记录' }}
      </div>

      <ol v-else class="logs__list">
        <li v-for="log in logs" :key="log.id" class="logs__item">
          <span class="logs__time">{{ formatDate(log.createdAt) }}</span>
          <span class="logs__product" :data-product="log.product">{{
            productLabel(log.product)
          }}</span>
          <span class="logs__action">{{ ACTION_LABEL[log.action] ?? log.action }}</span>
          <span class="logs__operator">{{ log.adminName ?? log.adminId }}</span>
          <code v-if="log.targetId !== null" class="logs__target">{{ log.targetId }}</code>
        </li>
      </ol>

      <!-- P3-1：分页控制（上一页/下一页——cursor 延续确定性分页） -->
      <div v-if="!loading && (nextCursor !== null || hasPrevious)" class="logs__pagination">
        <button type="button" class="logs__page-btn" :disabled="!hasPrevious" @click="previousPage">
          ← 上一页
        </button>
        <span class="logs__page-info">cursor 分页</span>
        <button
          type="button"
          class="logs__page-btn"
          :disabled="nextCursor === null"
          @click="nextPage"
        >
          下一页 →
        </button>
      </div>
    </div>
  </AdminLayout>
</template>

<style scoped>
.logs {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.logs__error {
  font-size: 13px;
  color: #b42318;
  background-color: #fef3f2;
  border: 1px solid #fecdca;
  border-radius: var(--ds-radius-sm);
  padding: 8px 12px;
}

.logs__filters {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}

.logs__select {
  border: 1px solid var(--ds-color-line);
  border-radius: 6px;
  font-size: 13px;
  padding: 5px 10px;
  background: #fff;
  color: var(--ds-color-text);
}

.logs__action-input {
  border: 1px solid var(--ds-color-line);
  border-radius: 6px;
  font-size: 13px;
  padding: 5px 10px;
  width: 200px;
}

.logs__action-input:focus,
.logs__select:focus {
  outline: none;
  border-color: var(--ds-color-primary);
}

.logs__reset {
  border: 1px solid var(--ds-color-line);
  background: #fff;
  border-radius: 6px;
  font-size: 12.5px;
  padding: 5px 12px;
  cursor: pointer;
  color: var(--ds-color-text-secondary);
}

.logs__reset:hover {
  border-color: var(--ds-color-primary);
  color: var(--ds-color-primary-strong);
}

.logs__total {
  font-size: 12px;
  color: var(--ds-color-text-muted);
  margin-left: auto;
}

.logs__state {
  padding: 48px 0;
  text-align: center;
  color: var(--ds-color-text-muted);
}

.logs__list {
  list-style: none;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.logs__item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--ds-color-line);
  font-size: 13px;
}

.logs__item:last-child {
  border-bottom: none;
}

.logs__time {
  font-size: 12px;
  color: var(--ds-color-text-muted);
  min-width: 150px;
}

.logs__product {
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 5px;
  border: 1px solid var(--ds-color-line);
  color: var(--ds-color-text-secondary);
  white-space: nowrap;
}

.logs__product[data-product='diagram'] {
  color: var(--ds-color-primary-strong);
  border-color: color-mix(in srgb, var(--ds-color-primary) 36%, var(--ds-color-line));
}

.logs__product[data-product='open'] {
  color: var(--ds-color-primary-strong);
  border-color: color-mix(in srgb, var(--ds-color-primary) 36%, var(--ds-color-line));
}

.logs__action {
  font-weight: 600;
  min-width: 80px;
}

.logs__operator {
  color: var(--ds-color-text-secondary);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.logs__target {
  font-family: var(--ds-font-mono);
  font-size: 11px;
  color: var(--ds-color-text-muted);
}

.logs__pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
  padding: 12px 0;
}

.logs__page-btn {
  border: 1px solid var(--ds-color-line);
  background: #fff;
  border-radius: 6px;
  font-size: 13px;
  padding: 6px 16px;
  cursor: pointer;
  color: var(--ds-color-text);
}

.logs__page-btn:hover:not(:disabled) {
  border-color: var(--ds-color-primary);
  color: var(--ds-color-primary-strong);
}

.logs__page-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.logs__page-info {
  font-size: 12px;
  color: var(--ds-color-text-muted);
}
</style>
