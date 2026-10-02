import '@digitalscopelab/ui'
import { installRouteProgress } from '@digitalscopelab/ui'
import './styles/admin-theme.css'

import { createPinia } from 'pinia'
import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import { applyTheme, detectPreferredTheme } from './composables/use-theme'

// 整站深浅主题：挂载前先落 data-admin-theme，避免首帧闪错主题
// （token 双值全部锚定该属性，见 admin-theme.css 整站主题段）
applyTheme(detectPreferredTheme())

// 路由懒加载期间显示顶部进度条（App.vue 的 <DsRouteProgress /> 依赖本安装；
// 缺失时 progress 恒为 0，切页在旧页淡出后只剩白屏——上线前人工查验 #5）
installRouteProgress(router)

createApp(App).use(createPinia()).use(router).mount('#app')
