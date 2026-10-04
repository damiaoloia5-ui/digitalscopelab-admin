<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ApiClientError } from '@digitalscopelab/api-client'
import { DsButton, DsDialog, DsInput, DsLogo } from '@digitalscopelab/ui'

import { api } from '@/api'
import { resolveLoginRedirect } from '@/pages/login-redirect'
import { useAdminUserStore } from '@/stores/admin-user'

/**
 * 管理后台登录（AUTH-V2 A5/C1）。
 * - 密码步骤：连续失败 ≥3 次由服务端要求图形验证码（CAPTCHA_REQUIRED/details）；
 * - 设备验证步骤：绑邮箱管理员的陌生设备登录 → 401 deviceChallenge → 邮箱码二次验证；
 * - 忘记密码：用户名 → RESET 邮箱码重置（未绑邮箱时服务端通用文案，不发码）。
 */

const route = useRoute()
const router = useRouter()
const adminStore = useAdminUserStore()

type LoginStep = 'password' | 'device'
const step = ref<LoginStep>('password')

const username = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const error = ref<string | null>(null)

/* ---------- 图形验证码（连续失败后服务端强制） ---------- */

interface CaptchaChallenge {
  id: string
  svg: string
}
const captcha = ref<CaptchaChallenge | null>(null)
const captchaAnswer = ref('')
const captchaRequired = ref(false)
const captchaLoading = ref(false)

async function loadCaptcha(): Promise<void> {
  captchaLoading.value = true
  try {
    const data = await api.post<CaptchaChallenge>('/api/v1/auth/captcha')
    captcha.value = data
    captchaAnswer.value = ''
  } catch {
    captcha.value = null
  } finally {
    captchaLoading.value = false
  }
}

function handleAuthError(thrown: unknown): void {
  const clientError =
    thrown instanceof ApiClientError ? thrown : new ApiClientError('UNKNOWN', '登录失败', 0)
  error.value = clientError.message
  const details = clientError.details as { captchaRequired?: boolean } | undefined
  if (clientError.code === 'CAPTCHA_REQUIRED' || details?.captchaRequired === true) {
    captchaRequired.value = true
    if (captcha.value === null) void loadCaptcha()
  }
}

/* ---------- 步骤一：账号密码 ---------- */

const canSubmitPassword = computed(
  () =>
    username.value.length > 0 &&
    password.value.length > 0 &&
    !submitting.value &&
    (!captchaRequired.value || captchaAnswer.value.trim().length > 0),
)

async function handleLogin(): Promise<void> {
  submitting.value = true
  error.value = null
  try {
    await adminStore.loginByPassword(username.value, password.value, {
      id: captcha.value?.id,
      answer: captchaAnswer.value.trim(),
    })
    if (!adminStore.isAdmin) {
      error.value = '该账户不是管理员'
      await adminStore.logout()
      return
    }
    void router.replace(resolveLoginRedirect(route.query.redirect))
  } catch (thrown) {
    const clientError = thrown instanceof ApiClientError ? thrown : null
    const details = clientError?.details as
      { deviceChallenge?: boolean; maskedEmail?: string } | undefined
    if (details?.deviceChallenge === true) {
      step.value = 'device'
      maskedEmail.value = details.maskedEmail ?? ''
      error.value = null
      return
    }
    handleAuthError(thrown)
  } finally {
    submitting.value = false
  }
}

/* ---------- 步骤二：陌生设备邮箱码 ---------- */

const maskedEmail = ref('')
const deviceCode = ref('')

const canSubmitDevice = computed(
  () =>
    /^\d{6}$/.test(deviceCode.value) &&
    !submitting.value &&
    (!captchaRequired.value || captchaAnswer.value.trim().length > 0),
)

async function handleDeviceVerify(): Promise<void> {
  submitting.value = true
  error.value = null
  try {
    await adminStore.verifyDeviceLogin(username.value, password.value, deviceCode.value, {
      id: captcha.value?.id,
      answer: captchaAnswer.value.trim(),
    })
    if (!adminStore.isAdmin) {
      error.value = '该账户不是管理员'
      await adminStore.logout()
      return
    }
    void router.replace(resolveLoginRedirect(route.query.redirect))
  } catch (thrown) {
    handleAuthError(thrown)
  } finally {
    submitting.value = false
  }
}

function backToPassword(): void {
  step.value = 'password'
  deviceCode.value = ''
  error.value = null
}

/* ---------- 忘记密码（C1 邮箱重置） ---------- */

const forgotOpen = ref(false)
const forgotStep = ref<'request' | 'reset'>('request')
const forgotCode = ref('')
const forgotNewPassword = ref('')
const forgotSubmitting = ref(false)
const forgotError = ref<string | null>(null)
const forgotDone = ref(false)

function openForgot(): void {
  forgotStep.value = 'request'
  forgotCode.value = ''
  forgotNewPassword.value = ''
  forgotError.value = null
  forgotDone.value = false
  forgotOpen.value = true
}

async function handleForgotRequest(): Promise<void> {
  forgotSubmitting.value = true
  forgotError.value = null
  try {
    await api.post('/api/v1/auth/password/forgot', { username: username.value })
    forgotStep.value = 'reset'
  } catch (thrown) {
    forgotError.value = thrown instanceof ApiClientError ? thrown.message : '请求失败，请稍后重试'
  } finally {
    forgotSubmitting.value = false
  }
}

async function handleForgotReset(): Promise<void> {
  forgotSubmitting.value = true
  forgotError.value = null
  try {
    await api.post('/api/v1/auth/password/reset', {
      username: username.value,
      code: forgotCode.value,
      newPassword: forgotNewPassword.value,
    })
    forgotDone.value = true
  } catch (thrown) {
    forgotError.value = thrown instanceof ApiClientError ? thrown.message : '重置失败，请稍后重试'
  } finally {
    forgotSubmitting.value = false
  }
}

function closeForgot(): void {
  forgotOpen.value = false
  if (forgotDone.value) {
    step.value = 'password'
    password.value = ''
    captchaRequired.value = false
    captcha.value = null
    captchaAnswer.value = ''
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

      <!-- 步骤一：账号 + 密码（+ 图形验证码） -->
      <form v-if="step === 'password'" class="login__form" @submit.prevent="handleLogin">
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

        <div v-if="captchaRequired" class="login__captcha">
          <div
            v-if="captcha !== null"
            class="login__captcha-svg"
            role="img"
            aria-label="图形验证码"
            v-html="captcha.svg"
          ></div>
          <DsButton variant="ghost" size="sm" :disabled="captchaLoading" @click="loadCaptcha">
            换一张
          </DsButton>
          <DsInput
            v-model="captchaAnswer"
            label="图形验证码"
            placeholder="输入图中 4 位字符"
            :maxlength="4"
          />
        </div>

        <p v-if="error !== null" class="login__error" role="alert">{{ error }}</p>
        <DsButton type="submit" class="login__submit" :disabled="!canSubmitPassword">
          {{ submitting ? '登录中…' : '登 录' }}
        </DsButton>
        <button type="button" class="login__forgot" @click="openForgot">忘记密码？</button>
      </form>

      <!-- 步骤二：陌生设备邮箱验证 -->
      <form v-else class="login__form" @submit.prevent="handleDeviceVerify">
        <p class="login__device-note">
          检测到新设备登录，验证码已发送至绑定邮箱 <strong>{{ maskedEmail }}</strong>
        </p>
        <DsInput
          v-model="deviceCode"
          label="邮箱验证码"
          placeholder="6 位数字"
          :maxlength="6"
          autocomplete="one-time-code"
        />

        <div v-if="captchaRequired" class="login__captcha">
          <div
            v-if="captcha !== null"
            class="login__captcha-svg"
            role="img"
            aria-label="图形验证码"
            v-html="captcha.svg"
          ></div>
          <DsButton variant="ghost" size="sm" :disabled="captchaLoading" @click="loadCaptcha">
            换一张
          </DsButton>
          <DsInput
            v-model="captchaAnswer"
            label="图形验证码"
            placeholder="输入图中 4 位字符"
            :maxlength="4"
          />
        </div>

        <p v-if="error !== null" class="login__error" role="alert">{{ error }}</p>
        <DsButton type="submit" class="login__submit" :disabled="!canSubmitDevice">
          {{ submitting ? '验证中…' : '验证并登录' }}
        </DsButton>
        <button type="button" class="login__forgot" @click="backToPassword">返回重新登录</button>
      </form>

      <p class="login__foot">仅限授权管理员 · 会话与操作受审计记录约束</p>
    </div>

    <!-- 忘记密码对话框 -->
    <DsDialog :open="forgotOpen" title="找回密码" :width="380" @close="closeForgot">
      <div class="forgot">
        <template v-if="!forgotDone">
          <p v-if="forgotStep === 'request'" class="forgot__note">
            将向账号「{{
              username || '—'
            }}」绑定的邮箱发送重置验证码；若账号不存在或未绑定邮箱，将不会收到邮件。
          </p>
          <p v-else class="forgot__note">请输入邮箱中收到的 6 位验证码与新密码。</p>

          <form
            v-if="forgotStep === 'request'"
            class="forgot__form"
            @submit.prevent="handleForgotRequest"
          >
            <DsInput
              v-model="username"
              label="账号"
              type="text"
              :maxlength="24"
              autocomplete="username"
            />
            <p v-if="forgotError !== null" class="login__error" role="alert">{{ forgotError }}</p>
            <DsButton type="submit" :disabled="username.length === 0 || forgotSubmitting">
              {{ forgotSubmitting ? '发送中…' : '发送重置验证码' }}
            </DsButton>
          </form>

          <form v-else class="forgot__form" @submit.prevent="handleForgotReset">
            <DsInput
              v-model="forgotCode"
              label="邮箱验证码"
              placeholder="6 位数字"
              :maxlength="6"
            />
            <DsInput
              v-model="forgotNewPassword"
              label="新密码"
              type="password"
              placeholder="至少 8 位，含字母和数字"
              :maxlength="128"
              autocomplete="new-password"
            />
            <p v-if="forgotError !== null" class="login__error" role="alert">{{ forgotError }}</p>
            <DsButton
              type="submit"
              :disabled="
                !/^\d{6}$/.test(forgotCode) || forgotNewPassword.length < 8 || forgotSubmitting
              "
            >
              {{ forgotSubmitting ? '重置中…' : '重置密码' }}
            </DsButton>
          </form>
        </template>
        <template v-else>
          <p class="forgot__note">密码已重置，请使用新密码登录。</p>
          <DsButton @click="closeForgot">返回登录</DsButton>
        </template>
      </div>
    </DsDialog>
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

.login__captcha {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 1px dashed var(--ds-color-line);
  border-radius: 10px;
}

.login__captcha-svg {
  align-self: center;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  overflow: hidden;
  line-height: 0;
}

.login__captcha-svg :deep(svg) {
  display: block;
}

.login__device-note {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--ds-color-text-secondary);
  padding: 10px 12px;
  border: 1px dashed var(--ds-color-line);
  border-radius: 8px;
}

.login__forgot {
  border: none;
  background: none;
  padding: 0;
  font-size: 12.5px;
  color: var(--ds-color-text-muted);
  cursor: pointer;
  align-self: flex-end;
}

.login__forgot:hover {
  color: var(--ds-color-primary-strong);
}

.login__foot {
  margin: 18px 0 0;
  padding-top: 14px;
  border-top: 1px dashed rgb(16 24 40 / 10%);
  font-size: 11px;
  color: var(--ds-color-text-muted);
  text-align: center;
}

.forgot {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.forgot__note {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--ds-color-text-muted);
}

.forgot__form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
