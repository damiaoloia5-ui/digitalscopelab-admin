<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { ApiClientError } from '@digitalscopelab/api-client'
import { DsTag } from '@digitalscopelab/ui'

import {
  listBlogComments,
  moderateBlogComment,
  replyBlogComment,
  type BlogCommentAdminItem,
} from '@/api/blog'
import AdminLayout from '@/layouts/AdminLayout.vue'

/**
 * 评论管理（BLOG-INTERACTIVITY）：待审队列 + 批准/拒绝/删除/博主回复。
 */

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

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('zh-CN', { dateStyle: 'short', timeStyle: 'short' })
}

function search(): void {
  page.value = 1
  void load()
}

onMounted(() => void load())
</script>

<template>
  <AdminLayout>
    <template #heading>评论管理</template>

    <div class="cadmin">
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
            <span v-if="comment.parentCommentId !== null" class="cadmin__reply-flag">（回复）</span>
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
    </div>
  </AdminLayout>
</template>

<style scoped>
.cadmin {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.cadmin__toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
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
