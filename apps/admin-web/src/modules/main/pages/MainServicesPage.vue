<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'

import { ApiClientError } from '@digitalscopelab/api-client'
import { DsButton, DsInput, DsTag } from '@digitalscopelab/ui'

import {
  deleteMainService,
  listMainServices,
  listMainTools,
  saveMainService,
  saveMainTool,
} from '@/api/main-cms'
import type { MainServiceItem, MainToolItem } from '@/api/main-cms'
import AdminLayout from '@/layouts/AdminLayout.vue'

/** Main 产品矩阵：双语编辑（zh-CN / en-US 必填）、状态/分类、URL 域白名单由服务端强制 */

const services = ref<MainServiceItem[]>([])
const tools = ref<MainToolItem[]>([])
/** P3-3：工具分组列表（新增工具下拉用） */
const toolGroups = ref<Array<{ id: string; label: { zhCN: string } }>>([])
const toolGroupLabels = ref<Record<string, string>>({})
const savingToolId = ref<string | null>(null)
const loading = ref(true)
const savingId = ref<string | null>(null)
const actionError = ref<string | null>(null)

const CATEGORIES = ['product', 'tool', 'service', 'project']
const STATUSES = ['online', 'beta', 'development', 'maintenance', 'offline']
/** Phase 8C：可见性与交付状态是两个独立维度；development 条目必须 HIDDEN（发布校验强制） */
const VISIBILITIES = ['PUBLIC', 'HIDDEN', 'INTERNAL'] as const

/** 编辑草稿：可空字符串字段本地收窄为 string，保存时空串归一为 null */
interface ServiceDraft extends Omit<MainServiceItem, 'url'> {
  url: string
}

const draft = reactive<Record<string, ServiceDraft>>({})

async function load(): Promise<void> {
  loading.value = true
  actionError.value = null
  try {
    const [data, toolData] = await Promise.all([listMainServices(), listMainTools()])
    services.value = data.items
    tools.value = toolData.tools
    toolGroups.value = toolData.groups
    toolGroupLabels.value = Object.fromEntries(
      toolData.groups.map((group) => [group.id, group.label.zhCN]),
    )
    for (const service of data.items) {
      draft[service.id] = {
        ...service,
        url: service.url ?? '',
        tagline: { ...service.tagline },
        description: { ...service.description },
      }
    }
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function save(service: MainServiceItem): Promise<void> {
  savingId.value = service.id
  actionError.value = null
  try {
    const current = draft[service.id]
    if (current !== undefined) {
      await saveMainService({ ...current, url: current.url.trim() || null })
    }
    await load()
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '保存失败'
  } finally {
    savingId.value = null
  }
}

async function create(): Promise<void> {
  const id = window.prompt('新服务 id（小写字母/数字/连字符，如 tools）：')
  if (id === null || !/^[a-z0-9-]+$/.test(id.trim())) return
  actionError.value = null
  try {
    await saveMainService({
      id: id.trim(),
      name: `New Service ${id}`,
      shortName: null,
      tags: null,
      tagline: { zhCN: '标语（中文）', enUS: 'Tagline (English)' },
      description: { zhCN: '描述（中文）', enUS: 'Description (English)' },
      url: null,
      category: 'tool',
      status: 'development',
      version: null,
      featured: false,
      visibility: 'HIDDEN',
      order: services.value.length + 1,
    })
    await load()
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '创建失败'
  }
}

async function saveTool(tool: MainToolItem): Promise<void> {
  savingToolId.value = tool.id
  actionError.value = null
  try {
    await saveMainTool(tool)
    await load()
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '保存失败'
  } finally {
    savingToolId.value = null
  }
}

/* ---------------- P3-3：新增工具（PUT upsert——新 id 即创建） ---------------- */

const showToolCreate = ref(false)
const newTool = reactive({
  id: '',
  groupId: '',
  name: '',
  status: 'development',
  taglineZh: '',
  taglineEn: '',
  visibility: 'HIDDEN',
  order: 99,
})

async function createTool(): Promise<void> {
  actionError.value = null
  if (!/^[a-z0-9-]+$/.test(newTool.id)) {
    actionError.value = '工具 id 只允许小写字母/数字/连字符'
    return
  }
  if (newTool.groupId.length === 0) {
    actionError.value = '请选择工具分组'
    return
  }
  if (newTool.name.trim().length === 0) {
    actionError.value = '请填写工具名称'
    return
  }
  savingToolId.value = '__creating__'
  try {
    await saveMainTool({
      id: newTool.id,
      groupId: newTool.groupId,
      name: newTool.name.trim(),
      status: newTool.status,
      tagline: { zhCN: newTool.taglineZh.trim(), enUS: newTool.taglineEn.trim() },
      visibility: newTool.visibility,
      order: newTool.order,
    } as unknown as MainToolItem)
    await load()
    showToolCreate.value = false
    newTool.id = ''
    newTool.name = ''
    newTool.taglineZh = ''
    newTool.taglineEn = ''
    newTool.order = 99
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '创建失败'
  } finally {
    savingToolId.value = null
  }
}

async function remove(service: MainServiceItem): Promise<void> {
  if (!window.confirm(`确定删除服务「${service.id}」？`)) return
  actionError.value = null
  try {
    await deleteMainService(service.id)
    await load()
  } catch (thrown) {
    actionError.value = thrown instanceof ApiClientError ? thrown.message : '删除失败'
  }
}

onMounted(() => void load())
</script>

<template>
  <AdminLayout>
    <template #heading>Main 产品矩阵</template>

    <div class="mservices">
      <div class="mservices__toolbar">
        <DsButton @click="create">新增服务</DsButton>
        <span class="mservices__hint"
          >双语字段均必填；URL 必须是生态配置允许的域后缀（MAIN_URL_ALLOWED_SUFFIXES）</span
        >
      </div>
      <p v-if="actionError !== null" class="mservices__error" role="alert">{{ actionError }}</p>
      <div v-if="loading" class="mservices__state">加载中…</div>

      <div v-if="!loading" class="mservices__toolsmatrix">
        <div class="mservices__tools-head">
          <h2 class="mservices__tools-title">
            工具矩阵（{{ tools.length }}）· 公开可见
            {{ tools.filter((t) => t.visibility === 'PUBLIC').length }}
          </h2>
          <!-- P3-3：新增工具入口（PUT upsert 语义——新 id 即创建） -->
          <button
            type="button"
            class="mservices__add-tool"
            @click="showToolCreate = !showToolCreate"
          >
            {{ showToolCreate ? '收起' : '＋ 新增工具' }}
          </button>
        </div>

        <!-- P3-3：新增工具表单 -->
        <form
          v-if="showToolCreate"
          class="mservices__tool-form"
          @submit.prevent="void createTool()"
        >
          <div class="mservices__form-row">
            <label class="mservices__form-field">
              <span>id *</span>
              <input v-model="newTool.id" type="text" placeholder="如 json-formatter" />
            </label>
            <label class="mservices__form-field">
              <span>分组 *</span>
              <select v-model="newTool.groupId">
                <option value="" disabled>选择分组</option>
                <option v-for="group in toolGroups" :key="group.id" :value="group.id">
                  {{ toolGroupLabels[group.id] ?? group.id }}
                </option>
              </select>
            </label>
            <label class="mservices__form-field">
              <span>名称 *</span>
              <input v-model="newTool.name" type="text" placeholder="如 JSON Formatter" />
            </label>
            <label class="mservices__form-field">
              <span>状态</span>
              <select v-model="newTool.status">
                <option v-for="status in STATUSES" :key="status" :value="status">
                  {{ status }}
                </option>
              </select>
            </label>
            <label class="mservices__form-field">
              <span>可见性</span>
              <select v-model="newTool.visibility">
                <option v-for="visibility in VISIBILITIES" :key="visibility" :value="visibility">
                  {{ visibility }}
                </option>
              </select>
            </label>
            <label class="mservices__form-field">
              <span>排序</span>
              <input v-model.number="newTool.order" type="number" min="0" max="999" />
            </label>
          </div>
          <div class="mservices__form-row">
            <label class="mservices__form-field mservices__form-field--wide">
              <span>简介（中文）</span>
              <input v-model="newTool.taglineZh" type="text" placeholder="一句话描述" />
            </label>
            <label class="mservices__form-field mservices__form-field--wide">
              <span>Tagline (English)</span>
              <input v-model="newTool.taglineEn" type="text" placeholder="One-line description" />
            </label>
          </div>
          <button
            type="submit"
            class="mservices__tool-create-btn"
            :disabled="savingToolId === '__creating__'"
          >
            {{ savingToolId === '__creating__' ? '创建中…' : '创建工具' }}
          </button>
        </form>

        <table class="mservices__tools-table">
          <thead>
            <tr>
              <th>工具</th>
              <th>分组</th>
              <th>状态</th>
              <th>可见性</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tool in tools" :key="tool.id">
              <td>
                <code>{{ tool.id }}</code>
                <span class="mservices__tool-name">{{ tool.name }}</span>
              </td>
              <td>{{ toolGroupLabels[tool.groupId] ?? tool.groupId }}</td>
              <td>
                <select v-model="tool.status" class="mservices__select">
                  <option v-for="status in STATUSES" :key="status" :value="status">
                    {{ status }}
                  </option>
                </select>
              </td>
              <td>
                <select v-model="tool.visibility" class="mservices__select">
                  <option v-for="visibility in VISIBILITIES" :key="visibility" :value="visibility">
                    {{ visibility }}
                  </option>
                </select>
              </td>
              <td>
                <button
                  type="button"
                  class="mservices__action"
                  :disabled="savingToolId === tool.id"
                  @click="saveTool(tool)"
                >
                  {{ savingToolId === tool.id ? '保存中…' : '保存' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <p class="mservices__hint">
          未上线工具保持 HIDDEN；正式上线时置 PUBLIC（development + PUBLIC 会被发布校验拒绝）。
        </p>
      </div>

      <div v-else class="mservices__list">
        <details v-for="service in services" :key="service.id" class="mservices__card">
          <summary class="mservices__summary">
            <code>{{ service.id }}</code>
            <span>{{ draft[service.id]?.name }}</span>
            <DsTag>{{ service.category }}</DsTag>
            <DsTag :tone="service.status === 'online' ? 'success' : 'neutral'">
              {{ service.status }}
            </DsTag>
            <DsTag v-if="service.featured" tone="warning">featured</DsTag>
            <DsTag :tone="service.visibility === 'PUBLIC' ? 'success' : 'neutral'">
              {{ service.visibility }}
            </DsTag>
          </summary>

          <div v-if="draft[service.id]" class="mservices__form">
            <div class="mservices__row">
              <DsInput v-model="draft[service.id]!.name" label="名称（品牌名，不本地化）" />
            </div>
            <div class="mservices__row">
              <DsInput v-model="draft[service.id]!.tagline.zhCN" label="标语（zh-CN）" />
              <DsInput v-model="draft[service.id]!.tagline.enUS" label="标语（en-US）" />
            </div>
            <div class="mservices__row">
              <DsInput v-model="draft[service.id]!.description.zhCN" label="描述（zh-CN）" />
              <DsInput v-model="draft[service.id]!.description.enUS" label="描述（en-US）" />
            </div>
            <div class="mservices__row">
              <DsInput
                v-model="draft[service.id]!.url"
                label="URL（https://<sub>.<生态配置允许域>，可空）"
              />
              <label class="mservices__field">
                <span class="mservices__label">分类</span>
                <select v-model="draft[service.id]!.category" class="mservices__select">
                  <option v-for="category in CATEGORIES" :key="category" :value="category">
                    {{ category }}
                  </option>
                </select>
              </label>
              <label class="mservices__field">
                <span class="mservices__label">状态</span>
                <select v-model="draft[service.id]!.status" class="mservices__select">
                  <option v-for="status in STATUSES" :key="status" :value="status">
                    {{ status }}
                  </option>
                </select>
              </label>
              <label class="mservices__field">
                <span class="mservices__label">可见性</span>
                <select v-model="draft[service.id]!.visibility" class="mservices__select">
                  <option v-for="visibility in VISIBILITIES" :key="visibility" :value="visibility">
                    {{ visibility }}
                  </option>
                </select>
              </label>
              <label class="mservices__field">
                <span class="mservices__label">排序</span>
                <input
                  v-model.number="draft[service.id]!.order"
                  type="number"
                  min="0"
                  class="mservices__select"
                />
              </label>
            </div>
            <label class="mservices__check">
              <input v-model="draft[service.id]!.featured" type="checkbox" />
              featured（公开可见项 1–3 个）
            </label>

            <div class="mservices__actions">
              <DsButton :disabled="savingId === service.id" @click="save(service)">
                {{ savingId === service.id ? '保存中…' : '保存' }}
              </DsButton>
              <button type="button" class="mservices__danger" @click="remove(service)">删除</button>
            </div>
          </div>
        </details>
      </div>
    </div>
  </AdminLayout>
</template>

<style scoped>
.mservices {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mservices__toolbar {
  display: flex;
  align-items: center;
  gap: 14px;
}

.mservices__hint {
  font-size: 12px;
  color: var(--ds-color-text-muted);
}

.mservices__error {
  font-size: 13px;
  color: #b42318;
}

.mservices__state {
  padding: 48px 0;
  text-align: center;
  color: var(--ds-color-text-muted);
}

.mservices__card {
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-lg);
  background-color: var(--ds-color-surface);
  overflow: hidden;
}

.mservices__summary {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 16px;
  cursor: pointer;
  font-size: 13.5px;
}

.mservices__summary code {
  font-family: var(--ds-font-mono);
  font-size: 12px;
  color: var(--ds-color-primary-strong);
}

.mservices__form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 4px 16px 16px;
  border-top: 1px solid var(--ds-color-line);
}

.mservices__row {
  display: flex;
  gap: 10px;
}

.mservices__row > * {
  flex: 1;
  min-width: 0;
}

.mservices__field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.mservices__label {
  font-size: 12px;
  color: var(--ds-color-text-secondary);
}

.mservices__select {
  padding: 9px 12px;
  border: 1px solid var(--ds-color-line);
  border-radius: 9px;
  background-color: var(--ds-color-surface);
  font-size: 13px;
}

.mservices__check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  color: var(--ds-color-text-secondary);
}

.mservices__actions {
  display: flex;
  gap: 10px;
}

.mservices__toolsmatrix {
  border-top: 1px solid var(--ds-color-line);
  padding-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mservices__tools-title {
  font-size: 14px;
}

.mservices__tools-table {
  width: 100%;
  border-collapse: collapse;
  background-color: var(--ds-color-surface);
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-lg);
  overflow: hidden;
  font-size: 13px;
}

.mservices__tools-table th {
  text-align: left;
  font-weight: 600;
  font-size: 12px;
  color: var(--ds-color-text-muted);
  padding: 10px 14px;
  background-color: var(--ds-color-canvas);
  border-bottom: 1px solid var(--ds-color-line);
}

.mservices__tools-table td {
  padding: 8px 14px;
  border-bottom: 1px solid var(--ds-color-line);
}

.mservices__tools-table tr:last-child td {
  border-bottom: none;
}

.mservices__tool-name {
  margin-left: 8px;
}

.mservices__action {
  padding: 6px 12px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background-color: var(--ds-color-surface);
  font-size: 12.5px;
  cursor: pointer;
}

.mservices__action:hover {
  border-color: var(--ds-color-primary);
  color: var(--ds-color-primary-strong);
}

.mservices__danger {
  padding: 8px 14px;
  border: 1px solid #fecdca;
  border-radius: 9px;
  background: none;
  color: #b42318;
  font-size: 12.5px;
  cursor: pointer;
}

/* P3-3：新增工具 */
.mservices__tools-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.mservices__add-tool {
  border: 1px solid var(--ds-color-primary);
  background: var(--ds-color-primary);
  color: #fff;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 600;
  padding: 5px 14px;
  cursor: pointer;
}

.mservices__add-tool:hover {
  background: var(--ds-color-primary-strong);
}

.mservices__tool-form {
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-sm);
  padding: 14px;
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mservices__form-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.mservices__form-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 120px;
}

.mservices__form-field--wide {
  flex: 2;
  min-width: 200px;
}

.mservices__form-field span {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ds-color-text-muted);
}

.mservices__form-field input,
.mservices__form-field select {
  border: 1px solid var(--ds-color-line);
  border-radius: 6px;
  font-size: 13px;
  padding: 5px 10px;
}

.mservices__form-field input:focus,
.mservices__form-field select:focus {
  outline: none;
  border-color: var(--ds-color-primary);
}

.mservices__tool-create-btn {
  align-self: flex-start;
  border: 1px solid var(--ds-color-primary);
  background: var(--ds-color-primary);
  color: #fff;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 600;
  padding: 6px 18px;
  cursor: pointer;
}

.mservices__tool-create-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
</style>
