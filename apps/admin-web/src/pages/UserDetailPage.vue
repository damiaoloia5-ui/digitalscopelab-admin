<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ApiClientError } from '@digitalscopelab/api-client'
import { DsTag } from '@digitalscopelab/ui'

import {
  deleteUserAccount,
  getUserDetail,
  resetUserPassword,
  setUserStatus,
  type AdminUserDetailData,
} from '@/api/platform'
import AdminLayout from '@/layouts/AdminLayout.vue'

/**
 * 用户完整画像（ADMIN-V2 #4 查验）：基本信息 + 绑定身份 + 活跃设备 +
 * 从注册到最后的完整操作时间线。
 */

const route = useRoute()
const router = useRouter()
const userId = computed(() => String(route.params.id))

const detail = ref<AdminUserDetailData | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const actionBusy = ref(false)

const PROVIDER_LABEL: Record<string, string> = {
  PHONE: '手机号',
  WECHAT: '微信',
  EMAIL: '邮箱',
  USERNAME: '用户名',
}

const TYPE_LABEL: Record<string, string> = {
  registered: '注册',
  admin_action: '管理操作',
  project_created: '创建项目',
  session_started: '登录/新设备',
}

const TYPE_TONE: Record<string, string> = {
  registered: 'primary',
  admin_action: 'warning',
  project_created: 'success',
  session_started: 'neutral',
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    detail.value = await getUserDetail(userId.value)
  } catch (thrown) {
    error.value = thrown instanceof ApiClientError ? thrown.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function toggleStatus(): Promise<void> {
  if (detail.value === null) return
  const target = detail.value.status === 'ACTIVE' ? 'BANNED' : 'ACTIVE'
  if (target === 'BANNED' && !window.confirm(`确定封禁「${detail.value.displayName}」？`)) return
  actionBusy.value = true
  try {
    await setUserStatus(userId.value, target)
    await load()
  } catch (thrown) {
    error.value = thrown instanceof ApiClientError ? thrown.message : '操作失败'
  } finally {
    actionBusy.value = false
  }
}

/** 用户数据处理（本轮）：重置密码弹层 */
const resetOpen = ref(false)
const resetPassword = ref('')

async function submitReset(): Promise<void> {
  if (resetPassword.value.length < 8) {
    error.value = '新密码至少 8 位'
    return
  }
  actionBusy.value = true
  error.value = null
  try {
    await resetUserPassword(userId.value, resetPassword.value)
    resetOpen.value = false
    resetPassword.value = ''
    await load()
  } catch (thrown) {
    error.value = thrown instanceof ApiClientError ? thrown.message : '重置失败'
  } finally {
    actionBusy.value = false
  }
}

async function removeUser(): Promise<void> {
  if (detail.value === null) return
  if (
    !window.confirm(
      `确定删除用户「${detail.value.displayName}」？\n其全部会话、登录身份、云端项目与图表将被一并删除，不可恢复。`,
    )
  ) {
    return
  }
  actionBusy.value = true
  try {
    await deleteUserAccount(userId.value)
    void router.replace('/users')
  } catch (thrown) {
    error.value = thrown instanceof ApiClientError ? thrown.message : '删除失败'
  } finally {
    actionBusy.value = false
  }
}

function formatTime(iso: string | null): string {
  if (iso === null) return '—'
  return new Date(iso).toLocaleString('zh-CN', { dateStyle: 'short', timeStyle: 'short' })
}

/**
 * W1.1/C11（Round-2 §9 数据可见性契约）：管理员面展示完整业务标识
 * （手机号/邮箱/微信 union id）——管理/排障需要真实值，不再 138****1234
 * 式脱敏。若未来出现普通用户可见面，按 viewer role 脱敏（掩码工具届时
 * 落共享 utils），当前无此面。
 */
function formatIdentifier(_provider: string, identifier: string): string {
  return identifier
}

onMounted(() => void load())
</script>

<template>
  <AdminLayout>
    <template #heading>用户画像</template>

    <div class="udetail">
      <div class="udetail__toolbar">
        <button type="button" class="udetail__back" @click="router.back()">← 返回用户列表</button>
      </div>

      <p v-if="error !== null" class="udetail__error" role="alert">{{ error }}</p>
      <div v-if="loading" class="udetail__state">加载中…</div>
      <div v-else-if="detail === null" class="udetail__state">未找到该用户</div>

      <template v-else>
        <!-- 基本信息卡 -->
        <section class="udetail__card">
          <div class="udetail__profile">
            <span class="udetail__avatar" aria-hidden="true">{{
              (detail.displayName ?? '?').slice(0, 1)
            }}</span>
            <div class="udetail__profile-main">
              <h2 class="udetail__name">{{ detail.displayName ?? '（未命名）' }}</h2>
              <div class="udetail__meta">
                <DsTag :tone="detail.role === 'ADMIN' ? 'warning' : 'neutral'">
                  {{ detail.role === 'ADMIN' ? '管理员' : '普通用户' }}
                </DsTag>
                <DsTag :tone="detail.status === 'ACTIVE' ? 'success' : 'warning'">
                  {{ detail.status === 'ACTIVE' ? '正常' : '已封禁' }}
                </DsTag>
                <span class="udetail__meta-item">注册于 {{ formatTime(detail.createdAt) }}</span>
                <span class="udetail__meta-item">{{ detail.projectCount }} 个项目</span>
              </div>
            </div>
            <div class="udetail__actions">
              <button
                type="button"
                class="udetail__action"
                :disabled="actionBusy"
                @click="toggleStatus"
              >
                {{ detail.status === 'ACTIVE' ? '封禁' : '解封' }}
              </button>
              <button
                type="button"
                class="udetail__action udetail__action--primary"
                :disabled="actionBusy"
                @click="((resetOpen = true), (resetPassword = ''))"
              >
                重置密码
              </button>
              <button
                v-if="detail.role !== 'ADMIN'"
                type="button"
                class="udetail__action udetail__action--danger"
                :disabled="actionBusy"
                @click="removeUser"
              >
                删除用户
              </button>
            </div>
          </div>

          <!-- 重置密码弹层 -->
          <form v-if="resetOpen" class="udetail__reset" @submit.prevent="submitReset">
            <p class="udetail__reset-title">重置登录密码</p>
            <input
              v-model="resetPassword"
              type="password"
              placeholder="新密码（≥8 位）"
              minlength="8"
              maxlength="128"
              autocomplete="new-password"
              required
            />
            <p class="udetail__reset-hint">重置后该用户的全部登录会话将被吊销。</p>
            <div class="udetail__reset-actions">
              <button type="button" class="udetail__action" @click="resetOpen = false">取消</button>
              <button
                type="submit"
                class="udetail__action udetail__action--primary"
                :disabled="actionBusy"
              >
                {{ actionBusy ? '提交中…' : '确认重置' }}
              </button>
            </div>
          </form>

          <!-- 绑定身份 -->
          <div class="udetail__section">
            <h3 class="udetail__section-title">绑定身份</h3>
            <div class="udetail__identities">
              <div
                v-for="(identity, index) in detail.identities"
                :key="`${identity.provider}-${index}`"
                class="udetail__identity"
              >
                <span class="udetail__identity-provider">{{
                  PROVIDER_LABEL[identity.provider] ?? identity.provider
                }}</span>
                <code class="udetail__identity-value">{{
                  formatIdentifier(identity.provider, identity.identifier)
                }}</code>
              </div>
              <p v-if="detail.identities.length === 0" class="udetail__empty">无绑定身份</p>
            </div>
          </div>

          <!-- 活跃设备 -->
          <div class="udetail__section">
            <h3 class="udetail__section-title">活跃设备（{{ detail.activeSessions.length }}）</h3>
            <div class="udetail__sessions">
              <div
                v-for="session in detail.activeSessions"
                :key="session.id"
                class="udetail__session"
              >
                <span class="udetail__session-time">
                  最近活跃 {{ formatTime(session.lastSeenAt) }}
                </span>
                <span class="udetail__session-expire">
                  过期 {{ formatTime(session.expiresAt) }}
                </span>
              </div>
              <p v-if="detail.activeSessions.length === 0" class="udetail__empty">当前无活跃会话</p>
            </div>
          </div>
        </section>

        <!-- 操作时间线 -->
        <section class="udetail__card">
          <h3 class="udetail__section-title">
            操作时间线（{{ detail.timelineTotal }} 条 · 从注册到最后）
          </h3>
          <ol class="udetail__timeline">
            <li
              v-for="(entry, index) in detail.timeline"
              :key="index"
              class="udetail__tl-item"
              :data-type="entry.type"
            >
              <span class="udetail__tl-dot" aria-hidden="true" />
              <div class="udetail__tl-body">
                <div class="udetail__tl-head">
                  <span
                    class="udetail__tl-type"
                    :class="`udetail__tl-type--${TYPE_TONE[entry.type] ?? 'neutral'}`"
                  >
                    {{ TYPE_LABEL[entry.type] ?? entry.type }}
                  </span>
                  <time class="udetail__tl-time">{{ formatTime(entry.at) }}</time>
                </div>
                <p class="udetail__tl-detail">{{ entry.detail }}</p>
                <p
                  v-if="entry.metadata?.detail !== undefined && entry.metadata.detail !== null"
                  class="udetail__tl-meta"
                >
                  {{ JSON.stringify(entry.metadata.detail) }}
                </p>
              </div>
            </li>
          </ol>
        </section>
      </template>
    </div>
  </AdminLayout>
</template>

<style scoped>
.udetail {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.udetail__toolbar {
  display: flex;
  justify-content: flex-start;
}

.udetail__back {
  padding: 6px 14px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background-color: var(--ds-color-surface);
  font-size: 14px;
  cursor: pointer;
}

.udetail__back:hover {
  border-color: var(--ds-color-primary);
}

.udetail__error {
  font-size: 14px;
  color: #b42318;
  background-color: #fef3f2;
  border: 1px solid #fecdca;
  border-radius: 8px;
  padding: 10px 14px;
}

.udetail__state {
  padding: 48px 0;
  text-align: center;
  color: var(--ds-color-text-muted);
}

.udetail__card {
  background-color: var(--ds-color-surface);
  border: 1px solid var(--ds-color-line);
  border-radius: 12px;
  padding: 20px;
}

.udetail__profile {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.udetail__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--ds-color-primary), #2fb3a0);
  color: #fff;
  font-size: 24px;
  font-weight: 700;
  flex-shrink: 0;
}

.udetail__profile-main {
  flex: 1;
}

.udetail__name {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 700;
}

.udetail__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.udetail__meta-item {
  font-size: 13.5px;
  color: var(--ds-color-text-muted);
}

.udetail__action {
  padding: 8px 18px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background-color: var(--ds-color-surface);
  font-size: 14px;
  cursor: pointer;
  flex-shrink: 0;
}

.udetail__actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.udetail__action--primary {
  color: var(--ds-color-primary-strong);
  border-color: color-mix(in srgb, var(--ds-color-primary) 40%, var(--ds-color-line));
}

.udetail__action--danger {
  color: #b42318;
  border-color: rgb(180 35 24 / 30%);
}

.udetail__reset {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 14px;
  padding: 16px;
  border: 1px dashed var(--ds-color-line);
  border-radius: 10px;
  max-width: 380px;
}

.udetail__reset-title {
  margin: 0;
  font-size: 14px;
  font-weight: 650;
}

.udetail__reset input {
  padding: 9px 12px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background-color: var(--ds-color-canvas);
  font-size: 14px;
  color: inherit;
}

.udetail__reset-hint {
  margin: 0;
  font-size: 12.5px;
  color: var(--ds-color-text-muted);
}

.udetail__reset-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.udetail__action:hover {
  border-color: #b42318;
  color: #b42318;
}

.udetail__section {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--ds-color-line);
}

.udetail__section-title {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 600;
}

.udetail__identities,
.udetail__sessions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.udetail__identity {
  display: flex;
  align-items: center;
  gap: 10px;
}

.udetail__identity-provider {
  font-size: 13px;
  color: var(--ds-color-text-muted);
  min-width: 52px;
}

.udetail__identity-value {
  font-family: var(--ds-font-mono, monospace);
  font-size: 14px;
  background-color: var(--ds-color-canvas);
  padding: 2px 8px;
  border-radius: 6px;
}

.udetail__session {
  display: flex;
  justify-content: space-between;
  font-size: 13.5px;
  color: var(--ds-color-text-secondary);
  padding: 6px 0;
}

.udetail__empty {
  font-size: 13.5px;
  color: var(--ds-color-text-muted);
}

.udetail__timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  position: relative;
}

.udetail__timeline::before {
  content: '';
  position: absolute;
  left: 7px;
  top: 8px;
  bottom: 8px;
  width: 1px;
  background-color: var(--ds-color-line);
}

.udetail__tl-item {
  display: flex;
  gap: 14px;
  padding: 8px 0;
  position: relative;
}

.udetail__tl-dot {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 2px solid var(--ds-color-primary);
  background-color: var(--ds-color-surface);
  flex-shrink: 0;
  margin-top: 3px;
  z-index: 1;
}

.udetail__tl-item[data-type='registered'] .udetail__tl-dot {
  background-color: var(--ds-color-primary);
}

.udetail__tl-item[data-type='admin_action'] .udetail__tl-dot {
  border-color: #f59e0b;
}

.udetail__tl-item[data-type='project_created'] .udetail__tl-dot {
  border-color: #16a34a;
}

.udetail__tl-body {
  flex: 1;
}

.udetail__tl-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.udetail__tl-type {
  font-size: 12px;
  font-weight: 650;
  padding: 2px 8px;
  border-radius: 6px;
}

.udetail__tl-type--primary {
  color: var(--ds-color-primary-strong);
  background-color: color-mix(in srgb, var(--ds-color-primary) 8%, transparent);
}

.udetail__tl-type--warning {
  color: #92400e;
  background-color: rgb(245 158 11 / 10%);
}

.udetail__tl-type--success {
  color: #166534;
  background-color: rgb(22 163 74 / 10%);
}

.udetail__tl-type--neutral {
  color: var(--ds-color-text-muted);
  background-color: var(--ds-color-canvas);
}

.udetail__tl-time {
  font-size: 12.5px;
  color: var(--ds-color-text-muted);
  font-family: var(--ds-font-mono, monospace);
}

.udetail__tl-detail {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--ds-color-text-primary);
}

.udetail__tl-meta {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--ds-color-text-muted);
  font-family: var(--ds-font-mono, monospace);
  max-width: 60ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
