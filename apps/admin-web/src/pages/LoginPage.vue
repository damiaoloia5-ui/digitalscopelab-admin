<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ApiClientError } from '@digitalscopelab/api-client'
import { DsButton, DsInput, DsLogo } from '@digitalscopelab/ui'

import { resolveLoginRedirect } from '@/pages/login-redirect'
import { useAdminUserStore } from '@/stores/admin-user'

/** 管理后台登录（手机号 + 密码；非 ADMIN 账户会被拒绝进入） */

const route = useRoute()
const router = useRouter()
const adminStore = useAdminUserStore()

const phone = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const error = ref<string | null>(null)

async function handleLogin(): Promise<void> {
  submitting.value = true
  error.value = null
  try {
    await adminStore.loginByPassword(phone.value, password.value)
    if (!adminStore.isAdmin) {
      error.value = '该账户不是管理员'
      await adminStore.logout()
      return
    }
    void router.replace(resolveLoginRedirect(route.query.redirect))
  } catch (thrown) {
    // 服务端统一文案：手机号或密码错误 / 失败次数过多（锁定）等，均防枚举
    error.value = thrown instanceof ApiClientError ? thrown.message : '登录失败'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="login">
    <div class="login__card">
      <div class="login__brand">
        <DsLogo :show-text="false" :size="26" />
        <span class="login__title">DigitalScope Admin</span>
      </div>
      <h1 class="login__heading">管理后台登录</h1>
      <p class="login__desc">DigitalScopeLab 统一管理后台 · 使用管理员手机号和密码登录</p>

      <form class="login__form" @submit.prevent="handleLogin">
        <DsInput
          v-model="phone"
          label="手机号"
          type="tel"
          :maxlength="11"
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
          :disabled="phone.length === 0 || password.length === 0 || submitting"
        >
          {{ submitting ? '登录中…' : '登录' }}
        </DsButton>
      </form>
    </div>
  </div>
</template>

<style scoped>
.login {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(circle at 70% 20%, rgba(36, 86, 230, 0.08), transparent 50%),
    var(--ds-color-canvas);
  padding: 20px;
}

.login__card {
  width: 380px;
  max-width: 100%;
  background-color: var(--ds-color-surface);
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-lg);
  box-shadow: var(--ds-shadow-md);
  padding: 28px;
}

.login__brand {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 20px;
}

.login__title {
  font-size: 14px;
  font-weight: 700;
}

.login__heading {
  font-size: 19px;
}

.login__desc {
  margin: 6px 0 20px;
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
}
</style>
