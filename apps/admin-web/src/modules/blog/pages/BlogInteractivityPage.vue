<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { ApiClientError } from '@digitalscopelab/api-client'
import { DsTag } from '@digitalscopelab/ui'

import {
  createBlogAnnouncement,
  deleteBlogAnnouncement,
  listBlogAnnouncements,
  listBlogComments,
  moderateBlogComment,
  replyBlogComment,
  updateBlogAnnouncement,
  type BlogAnnouncementItem,
  type BlogCommentAdminItem,
} from '@/api/blog'
import AdminLayout from '@/layouts/AdminLayout.vue'

/**
 * Blog 互动管理（BLOG-INTERACTIVITY）：
 * - 评论：待审队列 + 批准/拒绝/删除/博主回复
 * - 公告（补全轮）：列表 + 新建/编辑 + 启停 + 删除 → blog 前台全站横幅
 */

/* ---------------- 视图切换 ---------------- */

const view = ref<'comments' | 'announcements'>('comments')

/* ---------------- 评论管理 ---------------- */

const comments = ref<BlogCommentAdminItem[]>([])
const total = ref(0)
const page = ref(1)
const status = ref<'PENDING' | 'APPROVED' | 'REJECTED' | ''>('')
const loading = ref(false)
const actionError = ref<string | null>(null)
const replyTo = ref<string | null>(null)
const replyContent = ref('')
const replySubmitting = ref(false)

const STATUS_LABEL: Record<string, string> = {
  PENDING: '待审',
  APPROVED: '已通过',
  REJECTED: '已拒绝',
}

async function load(): Promise<void> {
  loading.value = true
  actionError.value = null
  try {
    const data = await listBlogComments({
      page: page.value,
      status: status.value === '' ? undefined : status.value,
    })
    comments.value = data.items
    total.value = data.total
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function moderate(id: string, action: 'approve' | 'reject' | 'delete'): Promise<void> {
  if (action === 'delete' && !window.confirm('确定删除该评论？不可恢复。')) return
  actionError.value = null
  try {
    await moderateBlogComment(id, action)
    await load()
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '操作失败'
  }
}

async function submitReply(): Promise<void> {
  if (replyTo.value === null || replyContent.value.trim().length === 0) return
  replySubmitting.value = true
  actionError.value = null
  try {
    await replyBlogComment(replyTo.value, replyContent.value.trim())
    replyTo.value = null
    replyContent.value = ''
    await load()
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '回复失败'
  } finally {
    replySubmitting.value = false
  }
}

/* ---------------- 公告管理（补全轮） ---------------- */

const announcements = ref<BlogAnnouncementItem[]>([])
const annLoading = ref(false)
const annError = ref<string | null>(null)
const annSaving = ref(false)
/** 正在编辑的公告 id；null = 新建模式（表单隐藏时为 undefined 之外的空串哨兵见 annFormOpen） */
const editingId = ref<string | null>(null)
const annFormOpen = ref(false)
const annForm = ref({
  title: '',
  level: 'INFO' as 'INFO' | 'WARN' | 'UPDATE',
  content: '',
  endsAt: '',
})

const LEVEL_LABEL: Record<BlogAnnouncementItem['level'], string> = {
  INFO: '普通',
  WARN: '重要',
  UPDATE: '更新',
}

async function loadAnnouncements(): Promise<void> {
  annLoading.value = true
  annError.value = null
  try {
    announcements.value = (await listBlogAnnouncements()).items
  } catch (thrown) {
    annError.value = thrown instanceof ApiClientError ? thrown.message : '加载失败'
  } finally {
    annLoading.value = false
  }
}

function openCreateForm(): void {
  editingId.value = null
  annForm.value = { title: '', level: 'INFO', content: '', endsAt: '' }
  annFormOpen.value = true
}

function openEditForm(item: BlogAnnouncementItem): void {
  editingId.value = item.id
  annForm.value = {
    title: item.title,
    level: item.level,
    content: item.content,
    endsAt: item.endsAt === null ? '' : toLocalInputValue(item.endsAt),
  }
  annFormOpen.value = true
}

/** datetime-local 输入值（本地时区无 Z 后缀） */
function toLocalInputValue(iso: string): string {
  const date = new Date(iso)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function submitAnnouncement(): Promise<void> {
  const title = annForm.value.title.trim()
  const content = annForm.value.content.trim()
  if (title.length === 0 || content.length === 0) {
    annError.value = '标题与内容不能为空'
    return
  }
  annSaving.value = true
  annError.value = null
  const input = {
    title,
    content,
    level: annForm.value.level,
    endsAt: annForm.value.endsAt === '' ? null : new Date(annForm.value.endsAt).toISOString(),
  }
  try {
    if (editingId.value === null) await createBlogAnnouncement(input)
    else await updateBlogAnnouncement(editingId.value, input)
    annFormOpen.value = false
    await loadAnnouncements()
  } catch (thrown) {
    annError.value = thrown instanceof ApiClientError ? thrown.message : '保存失败'
  } finally {
    annSaving.value = false
  }
}

async function toggleAnnouncement(item: BlogAnnouncementItem): Promise<void> {
  annError.value = null
  try {
    await updateBlogAnnouncement(item.id, { isActive: !item.isActive })
    await loadAnnouncements()
  } catch (thrown) {
    annError.value = thrown instanceof ApiClientError ? thrown.message : '操作失败'
  }
}

async function removeAnnouncement(item: BlogAnnouncementItem): Promise<void> {
  if (!window.confirm(`确定删除公告「${item.title}」？不可恢复。`)) return
  annError.value = null
  try {
    await deleteBlogAnnouncement(item.id)
    await loadAnnouncements()
  } catch (thrown) {
    annError.value = thrown instanceof ApiClientError ? thrown.message : '删除失败'
  }
}

function formatRange(item: BlogAnnouncementItem): string {
  const start = formatDate(item.startsAt)
  if (item.endsAt === null) return `自 ${start} 起长期有效`
  return `${start} → ${formatDate(item.endsAt)}`
}

/* ---------------- 公共 ---------------- */

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('zh-CN', { dateStyle: 'short', timeStyle: 'short' })
}

function search(): void {
  page.value = 1
  void load()
}

onMounted(() => {
  void load()
  void loadAnnouncements()
})
</script>

<template>
  <AdminLayout>
    <template #heading>互动管理</template>

    <div class="cadmin">
      <div class="cadmin__tabs" role="tablist">
        <button
          type="button"
          role="tab"
          :aria-selected="view === 'comments'"
          :class="{ 'cadmin__tab--active': view === 'comments' }"
          @click="view = 'comments'"
        >
          评论管理
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="view === 'announcements'"
          :class="{ 'cadmin__tab--active': view === 'announcements' }"
          @click="view = 'announcements'"
        >
          公告管理
        </button>
      </div>

      <!-- ================= 评论管理 ================= -->
      <template v-if="view === 'comments'">
        <div class="cadmin__toolbar">
          <select v-model="status" class="cadmin__select" @change="search">
            <option value="">全部状态</option>
            <option value="PENDING">待审</option>
            <option value="APPROVED">已通过</option>
            <option value="REJECTED">已拒绝</option>
          </select>
          <span class="cadmin__total">共 {{ total }} 条</span>
        </div>

        <p v-if="actionError !== null" class="cadmin__error" role="alert">{{ actionError }}</p>
        <div v-if="loading" class="cadmin__state">加载中…</div>
        <div v-else-if="comments.length === 0" class="cadmin__state">暂无评论</div>

        <div v-else class="cadmin__list">
          <div v-for="comment in comments" :key="comment.id" class="cadmin__card">
            <div class="cadmin__head">
              <span class="cadmin__author">{{ comment.authorName }}</span>
              <DsTag v-if="comment.isAdminReply" tone="warning">博主</DsTag>
              <DsTag :tone="comment.status === 'APPROVED' ? 'success' : 'warning'">
                {{ STATUS_LABEL[comment.status] }}
              </DsTag>
              <span class="cadmin__time">{{ formatDate(comment.createdAt) }}</span>
            </div>
            <p class="cadmin__meta">
              文章：<strong>{{ comment.postTitle }}</strong>
              <span v-if="comment.parentCommentId !== null" class="cadmin__reply-flag"
                >（回复）</span
              >
            </p>
            <p class="cadmin__content">{{ comment.content }}</p>
            <div v-if="replyTo === comment.id" class="cadmin__reply-form">
              <textarea
                v-model="replyContent"
                class="cadmin__reply-textarea"
                placeholder="以博主身份回复…"
                maxlength="500"
                rows="2"
              />
              <div class="cadmin__reply-actions">
                <button
                  type="button"
                  class="cadmin__btn"
                  @click="((replyTo = null), (replyContent = ''))"
                >
                  取消
                </button>
                <button
                  type="button"
                  class="cadmin__btn cadmin__btn--primary"
                  :disabled="replySubmitting"
                  @click="submitReply"
                >
                  {{ replySubmitting ? '回复中…' : '回复' }}
                </button>
              </div>
            </div>
            <div v-else class="cadmin__actions">
              <button
                v-if="comment.status === 'PENDING'"
                type="button"
                class="cadmin__btn cadmin__btn--approve"
                @click="moderate(comment.id, 'approve')"
              >
                批准
              </button>
              <button
                v-if="comment.status === 'PENDING'"
                type="button"
                class="cadmin__btn cadmin__btn--reject"
                @click="moderate(comment.id, 'reject')"
              >
                拒绝
              </button>
              <button
                type="button"
                class="cadmin__btn"
                @click="((replyTo = comment.id), (replyContent = ''))"
              >
                回复
              </button>
              <button
                type="button"
                class="cadmin__btn cadmin__btn--danger"
                @click="moderate(comment.id, 'delete')"
              >
                删除
              </button>
            </div>
          </div>
        </div>

        <div class="cadmin__pager">
          <button type="button" :disabled="page <= 1" @click="((page -= 1), load())">上一页</button>
          <span>第 {{ page }} 页</span>
          <button type="button" :disabled="page * 20 >= total" @click="((page += 1), load())">
            下一页
          </button>
        </div>
      </template>

      <!-- ================= 公告管理 ================= -->
      <template v-else>
        <div class="cadmin__toolbar">
          <span class="cadmin__total">
            共 {{ announcements.length }} 条 · 发布后展示在 Blog 前台全站顶部横幅
          </span>
          <button
            v-if="!annFormOpen"
            type="button"
            class="cadmin__btn cadmin__btn--primary"
            @click="openCreateForm"
          >
            新建公告
          </button>
        </div>

        <p v-if="annError !== null" class="cadmin__error" role="alert">{{ annError }}</p>

        <form v-if="annFormOpen" class="cadmin__ann-form" @submit.prevent="submitAnnouncement">
          <p class="cadmin__ann-form-title">{{ editingId === null ? '新建公告' : '编辑公告' }}</p>
          <input
            v-model="annForm.title"
            class="cadmin__ann-input"
            placeholder="标题（≤120 字）"
            maxlength="120"
            required
          />
          <div class="cadmin__ann-row">
            <label class="cadmin__ann-label">
              级别
              <select v-model="annForm.level" class="cadmin__select">
                <option value="INFO">普通（INFO）</option>
                <option value="WARN">重要（WARN）</option>
                <option value="UPDATE">更新（UPDATE）</option>
              </select>
            </label>
            <label class="cadmin__ann-label">
              结束时间（留空 = 长期有效）
              <input v-model="annForm.endsAt" type="datetime-local" class="cadmin__ann-input" />
            </label>
          </div>
          <textarea
            v-model="annForm.content"
            class="cadmin__reply-textarea"
            placeholder="公告内容（访客在 Blog 全站横幅看到）"
            maxlength="500"
            rows="3"
            required
          />
          <div class="cadmin__reply-actions">
            <button type="button" class="cadmin__btn" @click="annFormOpen = false">取消</button>
            <button type="submit" class="cadmin__btn cadmin__btn--primary" :disabled="annSaving">
              {{ annSaving ? '保存中…' : '保存' }}
            </button>
          </div>
        </form>

        <div v-if="annLoading" class="cadmin__state">加载中…</div>
        <div v-else-if="announcements.length === 0" class="cadmin__state">
          暂无公告——点击「新建公告」发布第一条
        </div>

        <div v-else class="cadmin__list">
          <div v-for="item in announcements" :key="item.id" class="cadmin__card">
            <div class="cadmin__head">
              <span class="cadmin__author">{{ item.title }}</span>
              <DsTag :tone="item.level === 'WARN' ? 'warning' : 'info'">
                {{ LEVEL_LABEL[item.level] }}
              </DsTag>
              <DsTag :tone="item.isActive ? 'success' : 'neutral'">
                {{ item.isActive ? '展示中' : '已停用' }}
              </DsTag>
              <span class="cadmin__time">{{ formatRange(item) }}</span>
            </div>
            <p class="cadmin__content">{{ item.content }}</p>
            <div class="cadmin__actions">
              <button type="button" class="cadmin__btn" @click="toggleAnnouncement(item)">
                {{ item.isActive ? '停用' : '启用' }}
              </button>
              <button type="button" class="cadmin__btn" @click="openEditForm(item)">编辑</button>
              <button
                type="button"
                class="cadmin__btn cadmin__btn--danger"
                @click="removeAnnouncement(item)"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      </template>
    </div>
  </AdminLayout>
</template>

<style scoped>
.cadmin {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.cadmin__tabs {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  background-color: var(--ds-color-surface);
  width: fit-content;
}

.cadmin__tabs button {
  padding: 7px 18px;
  border: none;
  border-radius: 7px;
  background: none;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ds-color-text-secondary);
  cursor: pointer;
}

.cadmin__tab--active {
  background-color: var(--ds-color-primary);
  color: #fff;
}

.cadmin__toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
}

.cadmin__toolbar .cadmin__btn--primary {
  margin-left: auto;
}

.cadmin__select {
  padding: 8px 12px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background-color: var(--ds-color-surface);
  font-size: 14px;
}

.cadmin__total {
  font-size: 13.5px;
  color: var(--ds-color-text-muted);
}

.cadmin__error {
  font-size: 14px;
  color: #b42318;
  background-color: #fef3f2;
  border: 1px solid #fecdca;
  border-radius: 8px;
  padding: 10px 14px;
}

.cadmin__state {
  padding: 48px 0;
  text-align: center;
  color: var(--ds-color-text-muted);
}

.cadmin__list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cadmin__card {
  padding: 16px;
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  background-color: var(--ds-color-surface);
}

.cadmin__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.cadmin__author {
  font-weight: 600;
  font-size: 14.5px;
}

.cadmin__time {
  font-size: 13px;
  color: var(--ds-color-text-muted);
  margin-left: auto;
}

.cadmin__meta {
  margin: 0 0 6px;
  font-size: 13px;
  color: var(--ds-color-text-muted);
}

.cadmin__reply-flag {
  color: var(--ds-color-primary);
}

.cadmin__content {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--ds-color-text-primary);
}

.cadmin__actions {
  display: flex;
  gap: 8px;
}

.cadmin__btn {
  padding: 6px 14px;
  border: 1px solid var(--ds-color-line);
  border-radius: 7px;
  background-color: var(--ds-color-surface);
  font-size: 13.5px;
  cursor: pointer;
}

.cadmin__btn--approve {
  color: #166534;
  border-color: rgb(22 163 74 / 40%);
}

.cadmin__btn--reject {
  color: #92400e;
  border-color: rgb(245 158 11 / 40%);
}

.cadmin__btn--danger {
  color: #b42318;
  border-color: rgb(180 35 24 / 30%);
}

.cadmin__btn:hover {
  border-color: var(--ds-color-primary);
}

.cadmin__reply-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cadmin__reply-textarea {
  padding: 10px 12px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background-color: var(--ds-color-canvas);
  font-size: 14px;
  color: inherit;
  resize: vertical;
}

.cadmin__reply-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.cadmin__btn--primary {
  background-color: var(--ds-color-primary);
  color: #fff;
  border-color: var(--ds-color-primary);
}

.cadmin__ann-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border: 1px dashed var(--ds-color-line);
  border-radius: 10px;
  background-color: var(--ds-color-surface);
}

.cadmin__ann-form-title {
  margin: 0;
  font-size: 14px;
  font-weight: 650;
}

.cadmin__ann-input {
  padding: 9px 12px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background-color: var(--ds-color-canvas);
  font-size: 14px;
  color: inherit;
}

.cadmin__ann-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.cadmin__ann-label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  color: var(--ds-color-text-muted);
}

.cadmin__pager {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 14px;
  color: var(--ds-color-text-secondary);
}

.cadmin__pager button {
  padding: 8px 14px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background-color: var(--ds-color-surface);
  font-size: 13.5px;
  cursor: pointer;
}

.cadmin__pager button:disabled {
  opacity: 0.5;
  cursor: default;
}
</style>
