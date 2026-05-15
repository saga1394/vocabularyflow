# vocabularyflows · PWA 版 v1

> 从 Demo6.5（Web 冻结版）→ PWA 可安装应用

---

## 版本信息

| 项目 | 内容 |
|:---|:---|
| 版本号 | pwa-v1 |
| 创建日期 | 2026-05-15 |
| 来源 | `demo7/`（Demo6.5 vocabularyflows Web 冻结版） |
| 目标 | PWA 可安装 Web 应用 |
| 上游状态 | ✅ 功能完备，回归测试 20/20 通过 |

---

## 什么是 PWA

**P**rogressive **W**eb **A**pp — 在浏览器里打开的网页，体验像原生 App：

- 📱 手机浏览器打开 → "添加到主屏幕" → 桌面独立图标
- 🚀 全屏启动，无浏览器地址栏，沉浸式体验
- 📴 离线可用（Service Worker 缓存）
- 🔒 走 HTTPS 自动激活（GitHub Pages / Vercel 自带）

**不需要**微信开发者工具、不需要审核、不需要打包。

---

## 和 demo7 的区别

```
demo7/           ← Web 冻结版（不动，永久参考）
pwa-v1/          ← PWA 版（demo7 + 3 个文件）
```

| 新增文件 | 作用 |
|:---|:---|
| `manifest.json` | 定义 App 名称、图标、全屏模式、主题色 |
| `sw.js` | Service Worker，首次加载后缓存全部文件，离线可用 |
| `images/icon-*.svg` | App 图标（SVG 矢量，自适应缩放） |

`index.html` 仅加了两行：
- `<link rel="manifest" href="manifest.json">` — 注册 PWA 配置
- 末尾 `<script>` — 安装 Service Worker

**核心代码一行未改**。

---

## 如何部署

### 方案 A：GitHub Pages（免费，5 分钟）

1. 把 `pwa-v1/` 推到一个 GitHub 仓库
2. Settings → Pages → 选 `main` 分支 → 保存
3. 等 1 分钟，获得 `https://你的用户名.github.io/仓库名/`
4. 手机浏览器打开 → 添加到主屏幕 ✅

### 方案 B：Vercel（免费，更简单）

1. 注册 [vercel.com](https://vercel.com)
2. 导入 GitHub 仓库，自动部署
3. 获得 `https://xxx.vercel.app` 域名

### 方案 C：本地测试

```bash
cd pwa-v1
npx serve .      # 或用 python -m http.server 8000
```

手机和电脑连同一 WiFi，用 `http://电脑IP:3000` 打开。

---

## PWA 激活条件

| 条件 | 说明 |
|:---|:---|
| HTTPS | 必须（localhost 除外），GitHub Pages / Vercel 自带 |
| manifest.json | ✅ 已配置 |
| Service Worker | ✅ 已配置（sw.js 自动缓存所有 JS/CSS/HTML） |
| 图标 | ✅ 192×192 + 512×512 SVG |

以上条件全部满足后，浏览器会自动弹出"添加到主屏幕"提示（或用户手动从浏览器菜单添加）。

---

## 文件结构

```
pwa-v1/
├── index.html              ← 主页面（仅加了 manifest + SW 注册两行）
├── manifest.json           ← 🆕 PWA 应用清单
├── sw.js                   ← 🆕 Service Worker 离线缓存
├── images/
│   ├── icon-192.svg        ← 🆕 App 图标
│   └── icon-512.svg        ← 🆕 App 图标
├── js/                     ← 7 个核心模块（未改动）
├── data/words.js           ← 词库（未改动）
└── ...原始文档              ← 从 demo7 继承
```
