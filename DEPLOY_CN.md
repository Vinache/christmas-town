# 互联圣诞小镇 · 中国大陆直连部署指南

本项目已经完成了国内直连适配：
- 已移除所有海外字体外链（`fonts.googleapis.com` / `fonts.gstatic.com`），改用系统原生中英文字体栈，微信与手机端打开无阻塞。
- 服务端 IP 定位已优先接入 **百度智能云免费接口**（`qifu-api.baidubce.com`），在中国大陆识别城市快且稳定；同时保留国际接口兜底（海外朋友一样能正常识别）。
- 生产镜像（`Dockerfile`）默认走 **npmmirror 国内镜像源**，云端构建速度快；支持健康检查 `/health`、静态资源长缓存与优雅退出。
- 已打包好可直接上传的部署压缩包：**`christmas-town-deploy.zip`**。

---

## 方案零（最推荐免费方案）：ClawCloud Run（每月免费 $5 + 自带持久硬盘）

**优点**：无需信用卡，只要用注册满 **180 天** 的 GitHub 账号登录，每月白送 **$5 美元** 免费额度；支持原生挂载 `1 Gi` 持久化硬盘到 `/app/data`（重启不丢小屋数据），选 **新加坡 / 日本** 节点大陆大部分网络可直连，并自动赠送 HTTPS 域名。

> **安全提醒**：仓库的 `.gitignore` 已自动排除 `data/`、`.env`、`*.zip`、`node_modules/`、`dist/`，推送到 GitHub 不会上传任何本地测试记录（如 `mimo`）或私密文件。

### 操作步骤
1. **在 GitHub 新建空仓库**（如 `christmas-town`，公开或私有均可），然后在本机项目目录 `e:\eve` 打开终端执行：
   ```powershell
   git init
   git branch -M main
   git add .
   git commit -m "init christmas town"
   git remote add origin https://github.com/<你的GitHub用户名>/<你的仓库名>.git
   git push -u origin main
   ```
2. **等待自动打包 Docker 镜像（约 1–2 分钟）**：
   - 本项目已内置 [.github/workflows/docker-image.yml](.github/workflows/docker-image.yml)，推送后 GitHub Actions 会自动构建并发布镜像到：
     `ghcr.io/<你的GitHub用户名小写>/<你的仓库名小写>:latest`
   - 打开你的 GitHub 仓库 → 右侧 **Packages** 点进同名镜像 → **Package settings** → 拉到最底部 **Change visibility** → 改为 **Public**（这样 ClawCloud 无需填 Token 就能直接拉取，且镜像里没有任何私人数据或密码）。
3. **登录 ClawCloud Run 创建应用**：
   - 打开 `https://console.run.claw.cloud/`，使用注册满 **180 天** 的 GitHub 账号登录。
   - 右上角区域选择 **Singapore（新加坡）** 或 **Japan / Tokyo（日本）**（离中国大陆最近）。
   - 打开 **App Launchpad** → 点击 **Create App**，按下面填写：
     - **Application Name**：`christmas-town`
     - **Image Name**：`ghcr.io/<你的GitHub用户名小写>/<你的仓库名小写>:latest`
     - **Usage / 资源规格**：Replicas **`1`**（保持单实例保证 SSE 实时广播与本地存储一致）、CPU **`0.2 Core`**、Memory **`512 Mi`**
     - **Network**：Container Port **`3001`**，勾选 **Enable Internet Access**
     - **Environment Variables**（点 Add 添加）：
       - `ADMIN_PASSWORD` = `你自己的镇长管理密码`
       - `TOWN_NAME` = `我们的圣诞小镇`
       - `DATA_DIR` = `/app/data`
     - **Local Storage**（重要！不挂重启会丢数据）：点击 Add
       - **Mount Path**：`/app/data`
       - **Capacity**：`1 Gi`
4. 点击右上角 **Deploy Application**，等 1–2 分钟状态变成 **Running** 后，点进应用复制 **Public Address**（`https://...`）即可发给朋友！

---

## 方案一（国内机房直连最稳）：腾讯云 CloudBase 云托管（国内 BGP 直连）

**优点**：没有服务器、没有域名也能用。部署在上海/广州等国内机房，**自动分配中国大陆可直连的 HTTPS 域名**（形如 `*.service.tcloudbase.com`），微信里直接点开也能秒加载，而且有新用户免费额度 / 按量缩容低成本计费。

### 操作步骤
1. 打开并登录 [腾讯云云开发控制台](https://tcb.cloud.tencent.com/)（微信扫码即可），创建一个**按量计费**环境（选「上海」或「广州」地域）。
2. 在左侧菜单进入 **「云托管」** → 点击 **「新建服务」**：
   - **服务名称**：如 `christmas-town`
   - **部署方式**：选择 **「上传代码包」**，上传根目录下的 **`christmas-town-deploy.zip`**
   - **Dockerfile 名称**：保持默认 `Dockerfile`
   - **监听端口**：填入 **`3001`**
3. 展开 **高级配置（非常关键）**：
   - **最小实例数**：`0`（省钱，无人访问时自动休眠）或 `1`（朋友打开秒开、不冷启动）
   - **最大实例数**：**`1`**（务必填 `1`，确保实时 SSE 通知与本地文件存储完全一致）
   - **CPU / 内存**：推荐 `0.5 核 / 1 GiB`（20 人小圈绰绰有余）
   - **环境变量**（非常建议配置）：
     - `ADMIN_PASSWORD=你的专属镇长密码`（独立镇长控制台登录密码，与任何小屋解绑；不填默认 `xmas2026`）
     - `TOWN_NAME=我们的圣诞小镇`
     - `DATA_DIR=/app/data`
4. **数据持久化（二选一，推荐配置以免重启丢失小屋数据）**：
   - **方式 A（推荐，免数据库）**：在「存储配置 / 挂载」中添加 **对象存储 COS 挂载**，将同地域存储桶挂载到容器路径 **`/app/data`**。
   - **方式 B（云端数据库）**：在 Supabase 执行 `supabase/schema.sql` 并创建 Public Bucket `town-media`，在环境变量填入 `SUPABASE_URL`、`SUPABASE_SERVICE_ROLE_KEY`、`SUPABASE_BUCKET=town-media`。
5. 点击 **「部署」**，等待约 2–4 分钟云端构建完成。
6. 部署成功后，在服务 **「访问配置」** 中即可复制 **默认公网 HTTPS 域名**（`https://xxx.service.tcloudbase.com`），直接发给朋友打开即可！

---

## 方案二（零额外存储配置）：Sealos 国内公有云

**优点**：无需额外绑定 COS 存储桶，直接在应用里挂载 1Gi 持久化磁盘到 `/app/data`，同样自动分配 **中国大陆直连 HTTPS 域名**（`*.sealos.run`）。

### 操作步骤
1. 注册并登录 Sealos 国内可用区（如北京 `bja.sealos.run` 或杭州 `hzh.sealos.run`）。
2. 打开 **「DevBox」** → 新建项目：
   - 运行环境选 **`Node.js 20`**
   - 开放端口设为 **`3001`**，勾选开启公网访问（自动得到 `https://xxx.bja.sealos.run`）
   - 在存储挂载中挂载 `1Gi` 到 **`/app/data`**
3. 将 `christmas-town-deploy.zip` 上传解压至项目目录，执行：
   ```bash
   npm config set registry https://registry.npmmirror.com
   npm ci
   npm run build
   DATA_DIR=/app/data PORT=3001 npm start
   ```
4. 测试打开分配的 `https://...` 域名正常后，在 DevBox 面板点击「发布版本」即可长期稳定运行。

---

## 把本地已有数据（如 `mimo` 小屋和照片）带到云端

默认生成的 `christmas-town-deploy.zip` **不包含**本地 `./data`（保持压缩包干净）。如果你想连同本地 `data/town-db.json` 与 `data/uploads/` 一起打包：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\pack-deploy.ps1 -IncludeData
```

或者在云托管配置好 COS `/app/data` 挂载后，把本地 `data/town-db.json` 和 `data/uploads/` 上传到对应的 COS 目录即可无缝继承。

---

## 为什么不推荐 Vercel / Railway / Cloudflare / Zeabur 默认域名？

- **Vercel / Railway / Cloudflare Pages**：它们的默认二级域名（`*.vercel.app`、`*.up.railway.app`、`*.pages.dev`）在中国大陆普遍存在访问慢、连接超时或被阻断的问题；而且 Vercel 是无状态 Serverless，无法直接跑本项目的 SSE 实时广播与本地 JSON/uploads。
- **Zeabur**：平台已公告于 2026 年底停止托管服务运营，不再适合新项目部署。
- 若未来买了已 ICP 备案域名，也可以随时绑到腾讯云云托管的自定义域名上，打开更快、分享卡片更漂亮。
