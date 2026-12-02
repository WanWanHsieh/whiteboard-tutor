# ADR 0004：前端與後端分成兩個容器

- 狀態：已採用
- 日期：2026-12-02

## 非工程背景讀者閱讀版

網站分成兩部分：使用者看到的網頁（前端），以及負責產生講解的伺服器程式（後端）。我們把它們包成兩個獨立的「容器」，各自可以單獨更新、重啟。

- 好處：做法接近一般公司的系統；部署時前端也可以改放到專門放網頁的免費服務，只剩後端需要找地方執行。
- 代價：部署要設定兩個地方，比只有一個服務稍微麻煩。
- 實際上線（Render 免費方案）時，前端放在免費的靜態網站服務，後端是一個會在閒置時休眠的免費服務；本機則用兩個容器一起執行。
- 目前（第 4 階段之前）網站不需要資料庫，也不會儲存使用者資料，所以不需要另外準備儲存空間。

以下是完整技術內容，供工程團隊實作參考。

## 背景

- 前端是 Vite 建置的靜態檔（SPA），後端是 FastAPI，前端以相對路徑呼叫 `/api/*`。
- 考慮過兩種做法：
  1. 單一容器：FastAPI 以 `StaticFiles` 同時提供前端。
  2. 兩個容器：nginx 提供前端並反向代理 `/api` 到後端。

## 決定

採用兩個容器（`docker-compose.yml`）：

- `frontend`（`frontend/Dockerfile`）：
  - 多階段建置：`node:22.23.4-alpine3.23` 執行 `npm ci && npm run build`，產物放進 `nginx:1.27-alpine`。
  - `frontend/nginx.conf`：SPA fallback、`/assets/` 長期快取、`/api/` 反向代理到 `backend:8000`（`proxy_read_timeout 180s`，大於後端的 150 秒總期限）、`client_max_body_size 64k`、基本安全標頭、`/healthz`。
  - 對外只開這個容器的 port（預設 8080）。
- `backend`（`backend/Dockerfile`）：
  - 多階段建置：用 `uv sync --frozen --no-dev` 依 `uv.lock` 安裝正式相依，執行階段只複製 `.venv` 與 `app/`，不含 uv、測試與 `.env`。
  - 以非 root 使用者執行；`HEALTHCHECK` 打 `/api/health`；`frontend` 等 backend healthy 才啟動。
  - 不對外開 port，只在 compose 內部網路提供服務。
- 設定一律用環境變數傳入，`GENERATOR_MODE` 預設 `demo`，金鑰不寫進映像檔。後端監聽 `PORT`（沒有時 8000），以配合部署平台。

### 部署：Render（2026-12-02 補充）

- `render.yaml`（Blueprint）建立兩個服務：
  - `whiteboard-tutor-api`：`runtime: docker`、`plan: free`、`rootDir: backend`、`healthCheckPath: /api/health`。
  - `whiteboard-tutor`：`runtime: static`，`npm ci && npm run build` 後發布 `dist`；`/api/*` 以 rewrite 轉到後端的公開網址，其餘路徑 rewrite 到 `/index.html`；安全標頭與 `/assets/*` 快取改由 Render 的 `headers` 設定。
- 上線時不使用 `frontend/Dockerfile` 的 nginx：Render 的靜態網站免費，且 Render 的 rewrite 不支援內部位址，nginx 容器只會多一個要付費或休眠的服務。nginx 容器保留給本機 `docker compose` 與自行架設。
- 影響：
  - 上線環境沒有 nginx 的 64KB 上限，改由後端 `BodySizeLimitMiddleware` 單獨把關；後端網址寫死在 `render.yaml`，服務改名時要同步修改。
  - 免費後端休眠後喚醒約需一分鐘；Render rewrite 代理的逾時上限未查證，喚醒期間的第一次請求可能回 5xx，前端會顯示錯誤，再試一次即可。
  - 第 4 階段做 IP 次數限制時：後端看到的來源是 Render 的代理，uvicorn 預設只信任 127.0.0.1 的轉送標頭，需設定 `--forwarded-allow-ips` 並確認 Render 傳入的真實 IP 標頭。
- 選擇理由與其他平台比較：Render 前後端都可免費；Fly.io、Cloud Run 需綁卡，Railway 無長期免費方案，Koyeb 免費只能放一個服務（價格資訊多來自第三方整理，未全部對官方頁面查證）。

## 結果

- 好處：前後端可獨立建置與部署；前端同源呼叫 `/api`，不需要 CORS；之後要把前端改放靜態網站服務時，只需讓該服務把 `/api` 轉到後端，或在前端加上 API 網址設定。
- 代價：多一個 nginx 設定要維護；部署平台需支援兩個服務，或前後端分別部署。
- 目前沒有持久化資料（無資料庫、無 volume），容器可隨時重建；第 4 階段加入 PostgreSQL 時再新增服務與 volume。
- nginx 的 `proxy_pass http://backend:8000` 只在啟動時解析 DNS：單獨重建 backend 後若出現 502，重啟 frontend 即可。
