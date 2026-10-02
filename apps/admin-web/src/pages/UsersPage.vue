<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { ApiClientError } from '@digitalscopelab/api-client'
import type { AdminUserItem } from '@digitalscopelab/types'
import { DsTag } from '@digitalscopelab/ui'

import { deleteUserAccount, listUsers, resetUserPassword, setUserStatus } from '@/api/platform'
import AdminLayout from '@/layouts/AdminLayout.vue'

/** 用户管理：搜索、列表（完整业务标识，§9 可见性契约）、封禁/解封；
 *  用户数据处理（本轮）：重置密码 + 删除用户 */

const users = ref<AdminUserItem[]>([])
const total = ref(0)
const page = ref(1)
const search = ref('')
const loading = ref(false)
const actionError = ref<string | null>(null)

/** 重置密码弹层状态 */
const resetTarget = ref<AdminUserItem | null>(null)
const resetPassword = ref('')
const resetSubmitting = ref(false)

const PROVIDER_LABEL: Record<string, string> = { PHONE: '手机', WECHAT: '微信', EMAIL: '邮箱' }

/** P3-2：空态的清空搜索操作 */
function clearSearch(): void {
  search.value = ''
  page.value = 1
  void load()
}

async function load(): Promise<void> {
  loading.value = true
  actionError.value = null
  try {
    const data = await listUsers({
      page: page.value,
      pageSize: 20,
      search: search.value.length > 0 ? search.value : undefined,
    })
    users.value = data.items
    total.value = data.total
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function toggleStatus(user: AdminUserItem): Promise<void> {
  const next = user.status === 'BANNED' ? 'ACTIVE' : 'BANNED'
  if (
    next === 'BANNED' &&
    !window.confirm(`确定封禁「${user.displayName ?? user.id}」？将吊销其全部会话。`)
  ) {
    return
  }
  try {
    await setUserStatus(user.id, next)
    await load()
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '操作失败'
  }
}

function openResetForm(user: AdminUserItem): void {
  resetTarget.value = user
  resetPassword.value = ''
}

async function submitReset(): Promise<void> {
  if (resetTarget.value === null) return
  if (resetPassword.value.length < 8) {
    actionError.value = '新密码至少 8 位'
    return
  }
  resetSubmitting.value = true
  actionError.value = null
  try {
    await resetUserPassword(resetTarget.value.id, resetPassword.value)
    resetTarget.value = null
    resetPassword.value = ''
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '重置失败'
  } finally {
    resetSubmitting.value = false
  }
}

async function removeUser(user: AdminUserItem): Promise<void> {
  if (
    !window.confirm(
      `确定删除用户「${user.displayName ?? user.id}」？\n其全部会话、登录身份、云端项目与图表将被一并删除，不可恢复。`,
    )
  ) {
    return
  }
  actionError.value = null
  try {
    await deleteUserAccount(user.id)
    await load()
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '删除失败'
  }
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('zh-CN', { dateStyle: 'short', timeStyle: 'short' })
}

onMounted(() => void load())
</script>

<template>
  <AdminLayout>
    <template #heading>用户</template>

    <div class="users">
      <div class="users__toolbar">
        <input
          v-model="search"
          class="users__search"
          type="search"
          placeholder="搜索手机号 / 昵称"
          @keyup.enter="((page = 1), load())"
        />
        <button type="button" class="users__button" @click="((page = 1), load())">搜索</button>
        <span class="users__total">共 {{ total }} 位用户</span>
      </div>

      <p v-if="actionError !== null" class="users__error" role="alert">{{ actionError }}</p>
      <div v-if="loading" class="users__state">加载中…</div>

      <!-- P3-2：0 结果真实空态（搜索无果 vs 全库为空区分） -->
      <div v-else-if="users.length === 0" class="users__empty">
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <circle cx="20" cy="20" r="18" stroke="currentColor" stroke-width="1.5" opacity="0.2" />
          <path
            d="M13 16c0-4 3-7 7-7s7 3 7 7"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            fill="none"
            opacity="0.4"
          />
          <circle cx="16" cy="22" r="1.5" fill="currentColor" opacity="0.4" />
          <circle cx="24" cy="22" r="1.5" fill="currentColor" opacity="0.4" />
          <path
            d="M16 27c1.2 1 2.5 1.5 4 1.5s2.8-.5 4-1.5"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            fill="none"
            opacity="0.4"
          />
        </svg>
        <p class="users__empty-title">
          {{ search.length > 0 ? '没有匹配的用户' : '暂无注册用户' }}
        </p>
        <p class="users__empty-desc">
          {{
            search.length > 0
              ? '换个关键词试试，或清空搜索查看全部用户。'
              : '有新用户注册后会出现在这里。'
          }}
        </p>
        <button
          v-if="search.length > 0"
          type="button"
          class="users__empty-reset"
          @click="clearSearch"
        >
          清空搜索
        </button>
      </div>

      <table v-else class="users__table">
        <thead>
          <tr>
            <th>用户</th>
            <th>身份</th>
            <th>项目</th>
            <th>注册时间</th>
            <th>状态</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="user in users" :key="user.id">
            <td>
              <RouterLink :to="`/users/${user.id}`" class="users__name-link">{{
                user.displayName ?? '（未命名）'
              }}</RouterLink>
              <div class="users__id">{{ user.id }}</div>
            </td>
            <td>
              <span
                v-for="identity in user.identities"
                :key="identity.provider"
                class="users__identity"
              >
                {{ PROVIDER_LABEL[identity.provider] ?? identity.provider }}
                <code>{{ identity.identifier }}</code>
              </span>
            </td>
            <td>{{ user.projectCount }}</td>
            <td>{{ formatDate(user.createdAt) }}</td>
            <td>
              <DsTag :tone="user.status === 'BANNED' ? 'warning' : 'success'" dot>
                {{ user.status === 'BANNED' ? '已封禁' : '正常' }}
              </DsTag>
              <DsTag v-if="user.role === 'ADMIN'" tone="info">管理员</DsTag>
            </td>
            <td class="users__action">
              <button
                type="button"
                :class="user.status === 'BANNED' ? 'users__unban' : 'users__ban'"
                @click="toggleStatus(user)"
              >
                {{ user.status === 'BANNED' ? '解封' : '封禁' }}
              </button>
              <button type="button" class="users__reset" @click="openResetForm(user)">
                重置密码
              </button>
              <button
                v-if="user.role !== 'ADMIN'"
                type="button"
                class="users__ban"
                @click="removeUser(user)"
              >
                删除
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- 重置密码弹层 -->
      <form v-if="resetTarget !== null" class="users__reset-form" @submit.prevent="submitReset">
        <p class="users__reset-title">重置密码 · {{ resetTarget.displayName ?? resetTarget.id }}</p>
        <input
          v-model="resetPassword"
          class="users__search"
          type="password"
          placeholder="新密码（≥8 位）"
          minlength="8"
          maxlength="128"
          autocomplete="new-password"
          required
        />
        <p class="users__reset-hint">重置后该用户的全部登录会话将被吊销。</p>
        <div class="users__reset-actions">
          <button
            type="button"
            class="users__button"
            @click="((resetTarget = null), (resetPassword = ''))"
          >
            取消
          </button>
          <button
            type="submit"
            class="users__button users__button--primary"
            :disabled="resetSubmitting"
          >
            {{ resetSubmitting ? '提交中…' : '确认重置' }}
          </button>
        </div>
      </form>

      <div class="users__pager">
        <button
          type="button"
          class="users__button"
          :disabled="page <= 1"
          @click="((page -= 1), load())"
        >
          上一页
        </button>
        <span>第 {{ page }} 页</span>
        <button
          type="button"
          class="users__button"
          :disabled="page * 20 >= total"
          @click="((page += 1), load())"
        >
          下一页
        </button>
      </div>
    </div>
  </AdminLayout>
</template>

<style scoped>
.users {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.users__toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
}

.users__search {
  flex: 1;
  max-width: 320px;
  padding: 9px 12px;
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  font-size: 13px;
}

.users__search:focus {
  outline: none;
  border-color: var(--ds-color-primary);
  box-shadow: 0 0 0 3px var(--ds-color-primary-soft);
}

.users__button {
  padding: 9px 14px;
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  background-color: var(--ds-color-surface);
  font-size: 13px;
  cursor: pointer;
}

.users__button:disabled {
  opacity: 0.5;
  cursor: default;
}

.users__total {
  font-size: 12.5px;
  color: var(--ds-color-text-muted);
}

.users__error {
  font-size: 13px;
  color: #b42318;
  background-color: #fef3f2;
  border: 1px solid #fecdca;
  border-radius: var(--ds-radius-sm);
  padding: 8px 12px;
}

.users__state {
  padding: 48px 0;
  text-align: center;
  color: var(--ds-color-text-muted);
}

.users__table {
  width: 100%;
  border-collapse: collapse;
  background-color: var(--ds-color-surface);
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-lg);
  overflow: hidden;
  font-size: 13px;
}

.users__table th {
  text-align: left;
  font-weight: 600;
  font-size: 12px;
  color: var(--ds-color-text-muted);
  padding: 10px 14px;
  background-color: var(--ds-color-canvas);
  border-bottom: 1px solid var(--ds-color-line);
}

.users__table td {
  padding: 11px 14px;
  border-bottom: 1px solid var(--ds-color-line);
  vertical-align: top;
}

.users__table tr:last-child td {
  border-bottom: none;
}

.users__name {
  font-weight: 600;
}

.users__id {
  font-family: var(--ds-font-mono);
  font-size: 11px;
  color: var(--ds-color-text-muted);
}

.users__identity {
  display: block;
  font-size: 12px;
  color: var(--ds-color-text-secondary);
  margin-bottom: 2px;
}

.users__identity code {
  font-family: var(--ds-font-mono);
  font-size: 11.5px;
}

.users__action button {
  border: none;
  background: none;
  font-size: 12.5px;
  cursor: pointer;
}

.users__action button + button {
  margin-left: 10px;
}

.users__ban {
  color: #b42318;
}

.users__unban {
  color: var(--ds-color-teal);
}

.users__reset {
  color: var(--ds-color-primary-strong);
}

.users__reset-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border: 1px dashed var(--ds-color-line);
  border-radius: var(--ds-radius-md);
  background-color: var(--ds-color-surface);
  max-width: 420px;
}

.users__reset-title {
  margin: 0;
  font-size: 14px;
  font-weight: 650;
}

.users__reset-hint {
  margin: 0;
  font-size: 12.5px;
  color: var(--ds-color-text-muted);
}

.users__reset-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.users__button--primary {
  background-color: var(--ds-color-primary);
  border-color: var(--ds-color-primary);
  color: #fff;
}

.users__pager {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
  color: var(--ds-color-text-secondary);
}

/* P3-2：空态 UX */
.users__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 56px 24px;
  text-align: center;
  color: var(--ds-color-text-muted);
}

.users__empty-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--ds-color-text-secondary);
  margin: 8px 0 0;
}

.users__empty-desc {
  font-size: 13px;
  color: var(--ds-color-text-muted);
  margin: 0;
}

.users__empty-reset {
  margin-top: 12px;
  border: 1px solid var(--ds-color-line);
  background: #fff;
  border-radius: 6px;
  font-size: 12.5px;
  padding: 5px 14px;
  cursor: pointer;
  color: var(--ds-color-text-secondary);
}

.users__empty-reset:hover {
  border-color: var(--ds-color-primary);
  color: var(--ds-color-primary-strong);
}
</style>
