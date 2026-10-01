<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ApiClientError } from '@digitalscopelab/api-client'
import { DsButton, DsInput, DsLogo } from '@digitalscopelab/ui'

import { resolveLoginRedirect } from '@/pages/login-redirect'
import { useAdminUserStore } from '@/stores/admin-user'

/** 管理后台登录（账号+密码，AUTH-V2 〇-0；非 ADMIN 账户会被拒绝进入） */

const route = useRoute()
const router = useRouter()
const adminStore = useAdminUserStore()

const username = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const error = ref<string | null>(null)

async function handleLogin(): Promise<void> {
  submitting.value = true
  error.value = null
  try {
    await adminStore.loginByPassword(username.value, password.value)
    if (!adminStore.isAdmin) {
      error.value = '该账户不是管理员'
      await adminStore.logout()
      return
    }
    void router.replace(resolveLoginRedirect(route.query.redirect))
  } catch (thrown) {
    // 服务端统一文案：用户名或密码错误 / 失败次数过多（锁定）等，均防枚举
    error.value = thrown instanceof ApiClientError ? thrown.message : '登录失败'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="login">
    <!-- 视觉层：蓝图网格 + 双品牌光晕 -->
    <div class="login__stage" aria-hidden="true" />

    <div class="login__card adm-rise-in">
      <div class="login__brand">
        <DsLogo :show-text="false" :size="26" />
        <span class="login__title">DigitalScope <em>Admin</em></span>
      </div>
      <h1 class="login__heading">管理后台登录</h1>
      <p class="login__desc">DigitalScopeLab 统一管理后台 · 使用管理员账号和密码登录</p>

      <form class="login__form" @submit.prevent="handleLogin">
        <DsInput
          v-model="username"
          label="账号"
          type="text"
          :maxlength="24"
          autocomplete="username"
        />
        <div class="login__password">
          <DsInput
            v-model="password"
            label="密码"
            :type="showPassword ? 'text' : 'password'"
            :maxlength="128"
            autocomplete="current-password"
          />
          <button
            type="button"
            class="login__toggle"
            :aria-label="showPassword ? '隐藏密码' : '显示密码'"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          >
            {{ showPassword ? '隐藏' : '显示' }}
          </button>
        </div>
        <p v-if="error !== null" class="login__error" role="alert">{{ error }}</p>
        <DsButton
          type="submit"
          class="login__submit"
          :disabled="username.length === 0 || password.length === 0 || submitting"
        >
          {{ submitting ? '登录中…' : '登 录' }}
        </DsButton>
      </form>

      <p class="login__foot">仅限授权管理员 · 会话与操作受审计记录约束</p>
    </div>
  </div>
</template>

<style scoped>
.login {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  background-color: #0d1017;
  padding: 20px;
}

.login__stage {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(560px 300px at 72% 12%, rgb(53 99 233 / 22%), transparent 68%),
    radial-gradient(480px 280px at 18% 88%, rgb(124 92 255 / 14%), transparent 68%),
    linear-gradient(rgb(255 255 255 / 3.5%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 3.5%) 1px, transparent 1px);
  background-size:
    auto,
    auto,
    34px 34px,
    34px 34px;
  mask-image: radial-gradient(ellipse 90% 85% at 50% 45%, #000 35%, transparent 90%);
}

.login__card {
  position: relative;
  width: 392px;
  max-width: 100%;
  background-color: rgb(255 255 255 / 96%);
  border: 1px solid rgb(16 24 40 / 8%);
  border-radius: 18px;
  box-shadow:
    0 1px 2px rgb(16 24 40 / 6%),
    0 24px 64px -24px rgb(0 0 0 / 45%);
  padding: 30px 28px 22px;
}

.login__card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 24px;
  right: 24px;
  height: 2px;
  border-radius: 0 0 3px 3px;
  background: linear-gradient(90deg, transparent, #4d7cff 30%, #7c5cff 70%, transparent);
}

.login__brand {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 20px;
}

.login__title {
  font-size: 14.5px;
  font-weight: 750;
  letter-spacing: -0.01em;
}

.login__title em {
  font-style: normal;
  background: linear-gradient(100deg, #2456e6, #7c5cff);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.login__heading {
  font-size: 20px;
  letter-spacing: -0.02em;
  margin: 0 0 6px;
}

.login__desc {
  margin: 0 0 20px;
  font-size: 12.5px;
  color: var(--ds-color-text-muted);
}

.login__form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.login__password {
  position: relative;
}

.login__toggle {
  position: absolute;
  right: 8px;
  bottom: 7px;
  height: 26px;
  padding: 0 8px;
  border: none;
  border-radius: 6px;
  background-color: transparent;
  color: var(--ds-color-text-muted);
  font-size: 12px;
  cursor: pointer;
}

.login__toggle:hover {
  color: var(--ds-color-primary-strong);
}

.login__error {
  font-size: 12.5px;
  color: #b42318;
  margin: 0;
  padding: 8px 10px;
  border: 1px solid #fecdca;
  border-radius: 8px;
  background: #fef3f2;
}

.login__submit {
  margin-top: 4px;
}

.login__foot {
  margin: 18px 0 0;
  padding-top: 14px;
  border-top: 1px dashed rgb(16 24 40 / 10%);
  font-size: 11px;
  color: var(--ds-color-text-muted);
  text-align: center;
}
</style>
