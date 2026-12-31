
# 概述
这里是一个个人空间网站，采用**前端、管理端、API端**分离架构，并集成图床功能，支持图片上传、缩略图生成等操作。

已实现：常规首页与图片首页、说说、随笔（博客）、相册、足迹、游戏等展示模块，并为每个模块设计了不同的风格。

此处为管理后台端，请配合[前端](https://github.com/libin47/bilin-frontend)与[API端](https://github.com/libin47/bilin-server)进行使用。



## 展示图
![展示图](./pic/管理后台.png)

# 管理后台（bilin-admin）

基于 Vue 3 + Vite + TypeScript + Naive UI + Pinia + Vue Router + openapi-fetch 构建的站长管理端，生产环境为纯静态资源，由宿主机 Caddy 托管。

## 已完成功能清单

### 登录与整体布局

- 登录页：动态标题 / Logo / favicon / 登录背景图（主色调 + LQIP）、主人头像展示、忘记密码入口。
- 独立后台会话与登录守卫；后台布局同步站点配置；退出登录。
- 仪表盘：内容数量统计、待处理提醒、实时访客概况。
- 访问统计：本日 / 本月趋势图、今日页面排行、地区分布、近 7 日明细。

### 内容管理

- 随笔：列表、搜索、分类、状态与权限筛选；Markdown 编辑器（Vditor）；创建时间可选（新建与编辑均可填写）；天气、心情、访问权限、关联足迹、创建时间同一行布局；封面图归档。
- 随笔分类：分类列表、封面、排序、名称；分类下仍有随笔时禁止删除。
- 相册与卷：相册列表 / 编辑、封面拼贴、卷列表 / 编辑、封面选择（默认回退首张图片）、卷内图片排序；系统相册禁止改名和删除，包含卷的相册禁止删除。
- 卷内图片条目：图片、描述（支持长描述）、日期、纯文字便笺；EXIF 元数据通过信息图标气泡只读查看（含焦距 / 等效焦距换算）。
- 图床：所有图片 / 未处理 / 未落库页签；上传图片或粘贴图床 URL；预览、复制 URL、引用位置、扫描、删除与忽略。所有图片支持按卷、引用类型、引用对象名称组合筛选；未处理 / 未落库仅支持 hash 搜索。
- 页面：自定义页面列表与 Markdown 编辑、路径校验（与系统保留路由冲突返回 422）、排序；正文图片归档到页面卷。
- 游戏：游戏列表与编辑、状态（含「想玩」）、标签、评分维度、游玩平台、游玩 / 启程 / 封存时间、封面 / 横幅上传或 URL、自动封面抓取（Steam 商店 → SteamGridDB → 占位图）。
- 足迹与行程：行程列表 / 编辑、足迹列表 / 编辑、地图选点与地理编码、足迹排序与关联；含足迹或被随笔引用的行程禁止删除。
- 评论、友链（审核 / 启用 / 停用）、收藏与站点、说说、用户管理（审核、资料、权限）；各模块操作约束与归档说明通过标题旁 Tip 展示。

### 首页与站点设定

- 首页设置：首页形态、静态首页背景图（可配置多张）、图片首页主题与交互点（中心点 `x/y` + 缩放系数 `scale`，默认 / 悬停 / 点击图片）。
- 设定页 9 组配置：主人信息、网站设置、模块副标题、备案与 SEO、邮箱、评论、图床、地图、游戏；敏感密码 / Key 只写不读，清空后回退 `.env` 配置。
- 地图与归属地配置、连通性测试；游戏 SteamGridDB API Key 配置。

### 系统与备份

- 数据库备份列表 / 手动备份 / 恢复、日志查看、异步任务记录。
- 旧系统数据导入：上传历史 JSON，导入随笔并下载正文中的旧站图片到本地图床；标题旁信息图标点击打开完整说明弹窗（JSON 格式、实际使用字段、跳过规则与示例），解决小屏幕高度不足问题。
- 图床地址批量替换：输入旧图床地址，使用当前后台图床基础地址作为新地址，替换随笔正文与游戏评测正文中的图片地址；保留旧地址后的完整子路径、文件名、扩展名与查询参数；提供「预览影响」与「确认替换」两步流程。
- 所有页面副标题已精简，必要说明通过标题旁 `Tip` 悬停展示。
- 版本展示：顶部栏右上角用户信息左侧显示「后台 v版本 · API v版本」；后台版本来自 `package.json`，API 版本来自 `/api/v1/site/config` 的 `api_version`。

## 目录结构

```text
bilin-admin/
├─ src/
│  ├─ main.ts / App.vue
│  ├─ api/                  # client.ts、upload.ts、schema.d.ts（生成类型）
│  ├─ components/           # ImagePicker、ImageUrlInput、MarkdownEditor、GeoPicker、Tip 等
│  ├─ layouts/AppLayout.vue # 后台框架、动态标题 / Logo / favicon
│  ├─ router/index.ts       # 登录守卫与后台路由
│  ├─ stores/auth.ts        # 登录态
│  ├─ views/                # 各业务管理页面、SettingsView、SystemView、LoginView
│  └─ assets/
├─ public/
├─ dist/                    # 生产构建产物
├─ .env.development         # 开发期 /api 走 Vite 代理
├─ .env.production          # 生产 API 地址
├─ vite.config.ts           # 端口 5174 与 /api 代理
└─ package.json
```

## 快速部署方案

生产环境不运行 Node 服务，只部署 `dist/` 静态文件：

1. 准备目录与 Node 环境（`package.json` 要求 Node `^22.18.0 || >=24.12.0`）：

```bash
mkdir -p /home/bilin/BilinSpace/bilin-admin
```

2. 确认构建环境变量：

- `.env.production` 默认配置 `VITE_API_BASE_URL=https://server.wind-watcher.cn`；
- 建议同时配置 `VITE_FRONTEND_URL=https://wind-watcher.cn`（登录后跳转前台，未配置时使用默认站点地址）。

3. 构建并部署：

```bash
cd bilin-admin
npm ci
npm run build
rsync -av --delete dist/ /home/bilin/BilinSpace/bilin-admin/
```

也可以在构建时显式覆盖：

```bash
VITE_API_BASE_URL=https://server.wind-watcher.cn \
VITE_FRONTEND_URL=https://wind-watcher.cn \
npm ci && \
VITE_API_BASE_URL=https://server.wind-watcher.cn \
VITE_FRONTEND_URL=https://wind-watcher.cn \
npm run build
```

4. 由宿主机 Caddy 托管 `admin.wind-watcher.cn`：

- 静态根目录 `/home/bilin/BilinSpace/bilin-admin`，`try_files {path} /index.html` 回退；
- `/api/*` 反代到 `127.0.0.1:5000`；
- 后端 `.env` 需设置 `ADMIN_ORIGIN=https://admin.wind-watcher.cn`、`CORS_ORIGINS` 包含管理端域名，生产必须 `COOKIE_SECURE=true`。

Caddy 配置与重载步骤见 [caddy/README.md](../caddy/README.md)。

## 开发调试步骤

### 1. 启动后端与图片服务

- 在 `bilin-server` 启动后端，监听 `127.0.0.1:5000`；
- 需要图片访问时可运行 `caddy/Caddyfile.dev` 提供 `:8081` 图片服务。

### 2. 启动管理后台

```bash
cd bilin-admin
npm install
npm run dev
```

访问 `http://localhost:5174`。`.env.development` 中 `VITE_API_BASE_URL=` 为空，`/api` 由 [vite.config.ts](vite.config.ts) 代理到 `http://127.0.0.1:5000`（`changeOrigin: false`），保持管理端 Cookie 同源携带。

使用 `bilin-server/.env` 中首次初始化生成的 `OWNER_EMAIL` / `OWNER_PASSWORD` 登录。

### 3. 常用命令

```bash
npm run dev         # 启动开发服务器（5174）
npm run type-check  # vue-tsc 类型检查
npm run build       # 类型检查 + Vite 生产构建，输出 dist/
npm run preview     # 预览生产构建
npm run api:gen     # 根据 ../bilin-server/openapi.json 生成 src/api/schema.d.ts
```

### 4. 接口变更流程

1. 修改后端接口或 schema；
2. 在 `bilin-server` 执行 `python scripts/export_openapi.py`；
3. 在本目录执行 `npm run api:gen`；
4. 执行 `npm run type-check` 与 `npm run build` 验证。

## 开发须知与注意事项

- **必须使用 Vite 同源代理**：开发环境不要把管理端部署到与后端不同的域名 / IP，也不要把 `VITE_API_BASE_URL` 设为跨域地址，否则 SameSite Cookie 无法携带，会出现登录失败和路由重定向。
- **构建时变量**：`VITE_API_BASE_URL`、`VITE_FRONTEND_URL` 会在构建时写入静态文件，修改后必须重新构建；生产 API 域名变更后需同步重新部署 `dist/`。
- **后台版本注入**：后台版本取自 `bilin-admin/package.json` 的 `version`，由 `vite.config.ts` 通过 `__APP_VERSION__` 注入；修改版本号后需重新 `npm run build` 并部署。API 版本由后端 `.env` 的 `APP_VERSION` 独立控制。
- **接口契约**：`src/api/schema.d.ts` 由 OpenAPI 自动生成，不要手动修改；后端接口变更后按流程重新生成并提交。
- **图床删除与引用保护**：删除图片前会校验是否仍被任意卷引用，有引用时返回 409；系统相册禁止删除 / 改名，包含卷的相册禁止删除；删除卷仅回收无引用图片；更换封面只删除旧业务引用，系统封面卷会保留历史图片关联。
- **图床地址批量替换**：新地址固定使用当前后台「设定 → 图床」配置，只替换随笔与游戏评测正文中的图片地址；执行前务必先预览影响条数与示例，确认后才会写库并刷新图片引用。
- **旧系统导入**：导入说明已改为点击信息图标弹窗显示；实际会读取 `title`、`created`、`modified`、`text`、`weather`、`mood`、`count.read` 等字段，其他字段忽略；标题 + 创建时间重复的随笔会跳过。
- **导入数据与时间**：随笔创建时间按浏览器本地时区填写并转为 ISO 时间提交，后端以 UTC 存储；编辑已有随笔时会回显本地时间。
- **旧交互点**：交互点已改为 `x/y` 中心点 + `scale`，旧 `w/h` 数据未做迁移兼容，需删除旧交互点后重新配置，否则位置 / 缩放可能不符合预期。
- **敏感配置**：设定页的邮箱密码、图床、地图 Key、SteamGridDB API Key 只写不读；后台清空后会回退到 `.env` 中的对应值。
- **移动端与窄屏**：设定说明、导入说明等长内容使用弹窗 / `Tip`，不要改回大段固定副标题；页面修改后需在窄窗口下确认表单不被遮挡。
