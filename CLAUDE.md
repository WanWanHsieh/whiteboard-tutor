# 白板小老師（whiteboard-tutor）

## 用途與對象
- 作品集等級專案，要放履歷給面試官實際操作。
- 使用者用中文或英文提問 → AI 產生「白板腳本」JSON → 前端在白板上逐步寫字、畫標註、配旁白講解。
- 科目：數學、英文（文法、單字、音標）。介面與講解皆支援中英雙語。

## 技術（已確認，不要更換）
- 前端 `frontend/`：Vue 3 + TS + Vite、Naive UI、vue-i18n、KaTeX、rough.js、Vitest
- 後端 `backend/`：Python 3.14 + FastAPI（uv 管理），Pydantic 驗證；Claude API（anthropic SDK）
- 資料庫（第 4 階段）：PostgreSQL，存範例課程與分享連結

## 核心設計
- AI 不給座標，只給 row/col 與標註目標 id；座標由 `frontend/src/whiteboard/layout.ts` 計算。
- 腳本格式在三處必須一致：`frontend/src/types/lesson.ts`、`backend/app/schemas/lesson.py`、檢查規則 `frontend/src/whiteboard/validate.ts` ↔ `backend/app/services/validation.py`（錯誤訊息文字也一致）。例外：步數、元素數、文字／標籤／id 長度上限只在後端檢查（針對 AI 輸出），是刻意的。
- 待真金鑰驗證：refusal 時若內容不是合格 JSON，會先回 GENERATION_FAILED 而不是 UNSUPPORTED_QUESTION。
- 後端兩種模式（`.env` 的 `GENERATOR_MODE`）：
  - `demo`（預設）：回傳 `backend/app/demo_lessons/*.json`，追問回傳 `demo_lessons/follow_ups/*.json`（以「原課程問題＋追問」正規化比對），不呼叫 AI、不花錢。
  - `claude`：呼叫 Claude API，每次依 token 計費；預設模型 `claude-opus-5-5`、effort medium，可用 `.env` 改。
- 後端檢查不過會把錯誤回饋給 AI 重試一次；前端拿到腳本後再用 `parseLesson` 做執行期檢查才播放。
- KaTeX 用 v-html 渲染，`trust` 必須保持 false（latex 來自 AI，屬不可信輸入）。
- 追問（`POST /api/lessons/follow-up`）：前端送整份原課程＋step_id，後端回 1–4 步的新短白板；一次只追問一層。原課程屬不可信輸入，後端用 `validate_lesson`＋問題 300 字上限檢查。
- POST 的 body 上限 64KB 由 `app/middleware.py`（純 ASGI）在 FastAPI 讀 body 前檢查；FastAPI dependency 做不到，不要改回 dependency。
- 前端內建範例的追問寫在後端 `follow_ups/`，問題字串要與 `frontend/src/data/lessons` 一致（`normalize.test.ts` 會檢查）。
- 新增示範題：在 `demo_lessons/` 加 JSON，並在 `follow_ups/` 至少配 1 個追問（測試會檢查）；提問區依 `subject` 分頁顯示，不用改前端。加完要在瀏覽器看過最後一步的版面。
- 語音朗讀：`useSpeech`（Web Speech API），預設關閉，設定存 localStorage；開啟時自動播放等「畫完＋念完」才前進。

## 分階段（做法：主對話直接寫，每階段完成派 reviewer）
1. [x] 白板播放器（內建範例腳本）
2. [x] FastAPI 產生腳本（示範模式已驗證；Claude 模式已寫好，**使用者尚無 API 金鑰，未實際呼叫驗證**）
3. [x] 語音朗讀（Web Speech API）、點某一步追問（示範模式已驗證；Claude 模式追問未實際呼叫）
4. [ ] IP 次數限制與每日上限（已完成，見 ADR 0005）；範例課程存 DB、分享連結（未做）
5. [x] Docker Compose、CI、README、ADR、部署（GitHub：WanWanHsieh/whiteboard-tutor；Render 免費方案已上線：前端 https://whiteboard-tutor.onrender.com 、後端 https://whiteboard-tutor-api.onrender.com）

## 不做
登入、付費、多人即時協作；使用者在白板上畫圖提問留到第二版。

## 花費規則
- 實際呼叫 Claude API 會花錢：每次呼叫前先告知使用者並取得同意。自動測試一律用假的 client。

## 指令
- 前端（`frontend/`）：`npm run dev`、`npm test`、`npm run type-check`、`npm run lint`、`npm run build`
- 後端（`backend/`）：`uv run uvicorn --factory app.main:create_app --port 8000`、`uv run pytest`、`uv run ruff check .`、`uv run ruff format .`
- 整站（Docker）：`docker compose up --build` → http://localhost:8080；本機 8080 被別的程式占用時用 `PORT=8090 docker compose up --build`。
- 部署：`render.yaml`（Render Blueprint）。前端是 Render 靜態網站（不用 nginx 容器），`/api/*` rewrite 到後端公開網址；後端 Docker 監聽 `PORT`。
- commit 一律用本 repo 的 git config 信箱（已設在 `.git/config`），不可用公司信箱。
- 容器結構：前後端分開（ADR 0004）。frontend＝nginx（靜態檔＋`/api` 反向代理到 `backend:8000`），backend 不對外開 port。
- CI：`.github/workflows/ci.yml`（GitHub Actions），lint、format:check、type-check、測試、build、ruff、pytest、docker compose build。
- API 文件：後端啟動後開 http://localhost:8000/docs
- 開發時 Vite 把 `/api` 轉到 127.0.0.1:8000

## 已知待辦
- build 主 chunk 約 770 kB，之後做 code-split。
- 第 5 階段審核留下的建議（部署前處理）：
  - `nginx:1.27-alpine` 可能已停止維護，換成目前的 stable 版（需下載映像，先問使用者）。
  - CI 的 action 版本（checkout@v4、setup-node@v4、setup-uv@v6）在 GitHub 實跑時確認有無淘汰警告。
  - nginx 尚未設定 CSP（Naive UI 會注入 inline style，需實測）；HSTS 在部署的 TLS 層加。
- 次數限制用 `TRUSTED_PROXY_HOPS` 從 `X-Forwarded-For` 右邊取訪客 IP（ADR 0005）；docker compose 為 1，Render 的層數要先實測。
- 可評估改用 FastAPI 內建 `max_body_size` 取代自寫 middleware（未驗證其行為）。
- `npm audit`：開發相依有 5 個 moderate（glob、minimatch），只影響開發工具。
- Claude 模式第一次用真金鑰時要驗證：structured outputs 能否接受目前 schema（含選填欄位與 discriminated union）、`fallbacks="default"` 參數、產出版面品質。
- 對外公開 Claude 模式前：實測 Render 代理層數、確認直接呼叫後端也受限制、在服務商端設定花費上限。
- Render 免費後端與同 workspace 的 kline-lab（若為 Free）共用每月 750 小時；用完所有免費後端會停到下個月。
