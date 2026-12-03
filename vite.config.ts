import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  buildViteDevProxy,
  getDevApiPreset,
  resolveDevApiPresetKey,
} from './devApiPresets'

const oversizedLocalDownloads = [
  ['pdf', 'Funloom互动影游工具.zip'],
  ['pdf', 'FunloomTool'],
]

const removeOversizedLocalDownloads = () => ({
  name: 'remove-oversized-local-downloads',
  closeBundle: async () => {
    await Promise.all(
      oversizedLocalDownloads.map((segments) =>
        rm(resolve(process.cwd(), 'dist', ...segments), { recursive: true, force: true }),
      ),
    )
  },
})

/**
 * 功能注释：开发态 / 与无尾斜杠的 base（如 /funloom）302 到 base，避免预览打开根路径时只看到 Vite 404。
 * Figma 预览的边缘代理会把 /funloom/ 307 成 /funloom（去尾斜杠），再 302 回去会死循环；
 * 故 Figma 下 / 直接跳 /funloom，/funloom 在服务端内部改写为 /funloom/，不再重定向。
 */
const rootToBaseRedirect = (base: string, inFigma: boolean) => ({
  name: 'root-to-base-redirect',
  configureServer(server: { middlewares: { use: (fn: (req: { url?: string }, res: { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void }, next: () => void) => void) => void } }) {
    const bare = base.replace(/\/+$/, '')
    server.middlewares.use((req, res, next) => {
      const raw = req.url || ''
      const [pathOnly, query] = raw.split('?')
      if (pathOnly !== '/' && pathOnly !== bare) {
        next()
        return
      }
      if (inFigma && pathOnly === bare) {
        req.url = `${base}${query ? `?${query}` : ''}`
        next()
        return
      }
      res.statusCode = 302
      res.setHeader('Location', `${inFigma ? bare : base}${query ? `?${query}` : ''}`)
      res.end()
    })
  },
})

/**
 * 功能注释：Romance/index.html 是 Figma 占位页（标题 <!-- figma:title -->）。
 * Windows 路径不区分大小写，访问 /funloom/romance/ 会命中它而不是主站 index。
 * 文档请求改回主站 index.html，地址栏仍停在 /romance/，由 SPA 接管。
 */
const romanceDocumentToSpaIndex = (viteBase: string) => ({
  name: 'romance-document-to-spa-index',
  configureServer(server: { middlewares: { use: (fn: (req: { url?: string }, res: unknown, next: () => void) => void) => void } }) {
    const base = viteBase.replace(/\/+$/, '')
    const romanceRoot = `${base}/romance`.toLowerCase()
    server.middlewares.use((req, _res, next) => {
      const raw = req.url || ''
      const queryAt = raw.indexOf('?')
      const pathOnly = queryAt >= 0 ? raw.slice(0, queryAt) : raw
      const query = queryAt >= 0 ? raw.slice(queryAt) : ''
      const trimmed = pathOnly.replace(/\/+$/, '').toLowerCase()
      const isRomanceDocument = trimmed === romanceRoot || pathOnly.toLowerCase() === `${romanceRoot}/index.html`
      if (isRomanceDocument) {
        // 功能注释：不能改写成 /index.html。public/index.html 是 Firebase Auth Handler，
        // 会盖住 Vite 入口；改到不存在的路径，才会落到主站 index 由 SPA 接管。
        req.url = `${base}/__spa${query}`
      }
      next()
    })
  },
})

/** 功能注释：开发态短链 /romance → /funloom/romance/（生产由 Worker 同逻辑处理） */
const romanceShortLinkRedirect = () => ({
  name: 'romance-short-link-redirect',
  configureServer(server: { middlewares: { use: (fn: (req: { url?: string }, res: { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void }, next: () => void) => void) => void } }) {
    server.middlewares.use((req, res, next) => {
      const raw = req.url || ''
      const pathOnly = raw.split('?')[0] || ''
      if (pathOnly !== '/romance' && !pathOnly.startsWith('/romance/')) {
        next()
        return
      }
      const u = new URL(raw, 'http://127.0.0.1')
      const rest = u.pathname === '/romance' ? '/' : u.pathname.slice('/romance'.length)
      res.statusCode = 302
      res.setHeader('Location', `/funloom/romance${rest === '/' ? '/' : rest}${u.search}`)
      res.end()
    })
  },
})

/**
 * 功能注释：挡住 Romance/dist、standalone.html 等被当成 /romance/* 静态页。
 * macOS 大小写不敏感时，残留 dist/index.html（title=今夜她是主角）会污染标签栏。
 */
const romanceShellGuard = () => ({
  name: 'romance-shell-guard',
  configureServer(server: { middlewares: { use: (fn: (req: { url?: string }, _res: unknown, next: () => void) => void) => void } }) {
    server.middlewares.use((req, _res, next) => {
      const raw = req.url || ''
      const q = raw.includes('?') ? raw.slice(raw.indexOf('?')) : ''
      const pathOnly = raw.split('?')[0] || ''
      if (/^\/romance\/(dist(?:\/|$)|standalone\.html$|index\.html$)/i.test(pathOnly)) {
        req.url = `/index.html${q}`
      }
      next()
    })
  },
})

/**
 * 功能注释：以 virtual 模块挂 Romance，避免 funloom 严格 tsc 跟进检查 Romance 源码（unused / verbatim 等）。
 * Vite 打包仍真实解析到 Romance/src。
 */
const romanceVirtualModules = () => {
  const appPath = resolve(__dirname, 'Romance/src/App.tsx').replace(/\\/g, '/')
  const cssPath = resolve(__dirname, 'Romance/src/index.css').replace(/\\/g, '/')
  return {
    name: 'romance-virtual-modules',
    resolveId(id: string) {
      if (id === 'virtual:romance-app') return '\0virtual:romance-app'
      if (id === 'virtual:romance-css') return '\0virtual:romance-css'
      return null
    },
    load(id: string) {
      if (id === '\0virtual:romance-app') {
        return `export { default } from ${JSON.stringify(appPath)}`
      }
      if (id === '\0virtual:romance-css') {
        return `import ${JSON.stringify(cssPath)}`
      }
      return null
    },
  }
}

/** 功能注释：启动时打印联调后端，避免同事搞不清当前打哪套环境 */
const logDevApiPreset = (preset: ReturnType<typeof getDevApiPreset>) => ({
  name: 'log-dev-api-preset',
  configureServer() {
    const dest = `${preset.apiOrigin}${preset.apiPathPrefix || ''}`
    console.log(`[vite] ACTIVE_DEV_API=${preset.key} (${preset.label}) → ${dest}`)
    console.log('[vite] 切换：只改 Interactive-fiction-frontend/devApiPresets.ts 里的 ACTIVE_DEV_API')
  },
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // 功能注释：默认 /funloom/；cn-test 同机并存可设 VITE_BASE=/funloom-test/
  const viteBase = String(env.VITE_BASE || process.env.VITE_BASE || '/funloom/').replace(/\/?$/, '/')
  // 功能注释：统一以 devApiPresets.ts 的 ACTIVE_DEV_API 为准；Figma 预览环境没有本机 wrangler，选 local 时退回阿里云测试
  const activeKey = resolveDevApiPresetKey()
  const presetKey = process.env.FIGMA && activeKey === 'local' ? 'cn-test' : activeKey
  const preset = getDevApiPreset(presetKey)
  // 功能注释：本地联调 cn-* 时视为国内运行时，关闭 Google/Firebase 外网请求
  const viteRuntime = String(env.VITE_RUNTIME || process.env.VITE_RUNTIME || '').trim()
    || (mode === 'development' && String(preset.key).startsWith('cn-') ? 'aliyun' : '')
  // 功能注释：Figma 预览沙箱会拦截对外 POST（Vite 代理登录等接口返回 520 Origin is disallowed），
  // 故预览时让浏览器直连当前后端（后端已放行跨域）；手动设置 VITE_API_BASE_URL 时以其为准
  const figmaApiBaseUrl = process.env.FIGMA && !String(env.VITE_API_BASE_URL || '').trim()
    ? `${preset.apiOrigin}${preset.apiPathPrefix || ''}`
    : ''

  return {
    base: viteBase,
    define: {
      'import.meta.env.VITE_RUNTIME': JSON.stringify(viteRuntime),
      ...(figmaApiBaseUrl
        ? { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(figmaApiBaseUrl) }
        : {}),
    },
    plugins: [
      react(),
      tailwindcss(),
      romanceVirtualModules(),
      ...(viteBase !== '/' ? [rootToBaseRedirect(viteBase, Boolean(process.env.FIGMA))] : []),
      romanceDocumentToSpaIndex(viteBase),
      romanceShortLinkRedirect(),
      romanceShellGuard(),
      removeOversizedLocalDownloads(),
      ...(mode === 'development' ? [logDevApiPreset(preset)] : []),
    ],
    resolve: {
      // 功能注释：Romance 自带 node_modules/react（与主站版本/realpath 不同）时会打出双实例，
      // 运行时报 Cannot read properties of null (reading 'useState')。强制共用主站 React。
      dedupe: ['react', 'react-dom'],
      alias: {
        react: resolve(__dirname, 'node_modules/react'),
        'react-dom': resolve(__dirname, 'node_modules/react-dom'),
        // 功能注释：Romance 源码用 `@/`；主站 src 不用该别名，故安全指向 Romance/src
        '@': resolve(__dirname, 'Romance/src'),
        '@romance': resolve(__dirname, 'Romance/src'),
      },
    },
    server: {
      host: true,
      // 功能注释：默认 5173；可用 PORT=5175 npm run dev 换端口（须与下方 HMR 同端口）
      port: Number(process.env.PORT || 5173),
      // 功能注释：端口被占时禁止静默改口，避免 HMR WebSocket 端口错乱
      strictPort: true,
      // 功能注释：Figma 预览环境走代理域名，使用 Vite 默认 HMR 并放行预览域名；本地开发不受影响
      ...(process.env.FIGMA
        ? {
            allowedHosts: process.env.FIGMA_PUBLIC_URL
              ? [new URL(process.env.FIGMA_PUBLIC_URL).hostname]
              : [],
            // 功能注释：默认 HMR WS 地址是 base（/funloom/），会被预览边缘代理去尾斜杠而握手失败，改用无尾斜杠路径
            hmr: { path: '__vite_hmr' },
          }
        : {
            // 功能注释：勿写死 host=localhost。本机常以 --host 127.0.0.1 启动，
            // 写 localhost 时浏览器会连 ::1，而服务只听 127.0.0.1 → HMR WS「closed without opened」。
            // 省略 host 则客户端跟当前页 hostname（127.0.0.1 / localhost）一致。
            hmr: {
              protocol: 'ws',
              port: Number(process.env.PORT || 5173),
              clientPort: Number(process.env.PORT || 5173),
            },
          }),
      proxy: buildViteDevProxy(preset),
    },
    preview: {
      host: true,
      port: Number(process.env.PORT || 5173),
    },
    build: {
      // 功能注释：首页入口只留壳；业务页与重型依赖按 chunk 拆开，控制首屏 gzip
      chunkSizeWarningLimit: 1200,
      // 功能注释：antd/charts 等仅被懒路由引用，交给 Rollup 自然拆异步包；
      // 强制 manualChunks 易与入口形成静态边，反而把重包拽进首页。
      // 仅命名「明确动态 import」的超大包，便于缓存与排查。
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined
            const norm = id.replace(/\\/g, '/')
            // 功能注释：opencc-js 仅 chineseScript 动态加载，单独命名避免混入其它异步包
            if (norm.includes('/opencc')) return 'vendor-opencc'
            return undefined
          },
        },
      },
    },
  }
})
