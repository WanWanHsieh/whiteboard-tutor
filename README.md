# 白板小老師 Whiteboard Tutor

輸入一個數學或英文問題，AI 老師會在白板上一步一步寫字、畫箭頭、圈重點，並配上旁白講解；看不懂某一步，可以針對那一步追問。介面與講解都支援繁體中文與英文。

Ask a math or English question and watch an AI tutor explain it step by step on a hand-drawn whiteboard, with narration and per-step follow-up questions. UI and lessons are available in Traditional Chinese and English.

![白板小老師：講解三角形面積的白板畫面](docs/screenshot.png)

**線上展示：<https://whiteboard-tutor.onrender.com>**（示範模式；後端閒置後第一次提問需等約一分鐘喚醒）

> 🎡 更多作品都在 **[小丸童樂園](https://wanwanhsieh.github.io/xiaowantong-park/)**

## 功能

- **白板講解**：逐步寫字（書寫動畫）、KaTeX 數學式、手繪風格的箭頭、圈、底線、框（rough.js）。
- **播放控制**：播放、暫停、上一步、下一步，點步驟清單直接跳到該步。
- **語音朗讀**：瀏覽器內建語音（Web Speech API），可調語速；開啟時會等旁白念完才進下一步。
- **點某一步追問**：針對任一步提問，得到一份 1–4 步的新短白板，看完可回到原本那一步。
- **雙語**：介面語言與講解語言可分別選擇。
- **兩種模式**：
  - 示範模式（預設）：內建 18 堂數學與英文範例課程（每堂附建議追問），不呼叫 AI、不花錢。
  - Claude 模式：呼叫 Claude API 依問題即時產生講解（需要 API 金鑰，依用量計費）。

## 快速開始

需要 Docker。

```bash
docker compose up --build
```

開啟 <http://localhost:8080>，點「試試看」的範例問題，或在步驟旁按「追問」。

8080 已被占用時，可改用其他 port，例如 `PORT=8090 docker compose up --build`。

## 架構

```mermaid
flowchart LR
  user[瀏覽器] -->|HTTP| nginx[frontend 容器<br/>nginx：靜態檔 + /api 反向代理]
  nginx -->|/api/*| api[backend 容器<br/>FastAPI]
  api --> service[LessonService<br/>檢查腳本、不合格重試一次、總期限]
  service --> demo[示範產生器<br/>JSON 範例課程]
  service -. GENERATOR_MODE=claude .-> claude[Claude 產生器<br/>structured outputs]
  claude -.-> anthropic[(Claude API)]
```

- AI（或示範資料）只產生「白板腳本」JSON：每個元素放在第幾列、第幾欄，標註指向哪個元素的 id。實際座標由前端排版引擎計算（見 [ADR 0001](docs/adr/0001-grid-layout-instead-of-coordinates.md)）。
- 後端用與前端相同的規則檢查腳本；不合格時把錯誤回饋給 AI 重試一次。前端播放前再做一次執行期檢查。
- 錯誤一律回傳 `{"error": {"code", "message"}}`，前端依 `code` 顯示對應語言的訊息。

## 技術選型

| 部分 | 技術 | 理由 |
|------|------|------|
| 前端 | Vue 3 + TypeScript + Vite、Naive UI、vue-i18n | Composition API 方便把播放、語音、追問拆成獨立 composable；Naive UI 有完整 TS 型別 |
| 白板 | KaTeX、rough.js、CSS 動畫 | KaTeX 渲染快且可關閉不安全功能；rough.js 做出手繪感 |
| 後端 | Python 3.14 + FastAPI + Pydantic（uv 管理） | Pydantic 同時用於 API 驗證與 Claude structured outputs 的 schema |
| AI | Claude API（anthropic SDK） | structured outputs 直接得到符合 schema 的腳本 |
| 品質 | Vitest、pytest、ESLint、Prettier、ruff、GitHub Actions | push 與 PR 自動跑 lint、型別檢查、測試與 Docker 建置 |
| 部署 | Docker（多階段建置）、docker compose、nginx | 前後端各自一個容器（見 [ADR 0004](docs/adr/0004-separate-frontend-backend-containers.md)） |

## 本機開發

前端（`frontend/`，Node 22）：

```bash
npm ci
npm run dev        # http://localhost:5173，/api 會轉到 127.0.0.1:8000
```

後端（`backend/`，需要 [uv](https://docs.astral.sh/uv/)）：

```bash
uv sync
uv run uvicorn --factory app.main:create_app --port 8000
```

API 文件：後端啟動後開 <http://localhost:8000/docs>。

## 測試與檢查

| 範圍 | 指令（在該資料夾執行） |
|------|------|
| 前端 | `npm run lint`、`npm run format:check`、`npm run type-check`、`npm test`、`npm run build` |
| 後端 | `uv run ruff check .`、`uv run ruff format --check .`、`uv run pytest` |

自動測試一律使用假的 Claude client，不需要 API 金鑰、不會產生費用。

## Claude 模式（選用，會產生費用）

1. 到 Anthropic Console 取得 API 金鑰。
2. 本機開發：把 `backend/.env.example` 複製成 `backend/.env`，設定 `GENERATOR_MODE=claude` 與 `ANTHROPIC_API_KEY`。
   Docker：把根目錄的 `.env.example` 複製成 `.env`（已被 git 忽略），設定同樣兩個變數後執行 `docker compose up --build`。不要把金鑰直接寫在指令列上，以免留在 shell 歷史紀錄。
3. 模型與思考強度可用 `CLAUDE_MODEL`、`CLAUDE_EFFORT` 調整。

### 次數限制

只套用在 Claude 模式的產生與追問；示範模式不花錢，不限次數。超過時回 429（`RATE_LIMITED`）並附 `Retry-After`。

| 環境變數 | 預設 | 說明 |
|---|---|---|
| `RATE_LIMIT_PER_IP` | 5 | 每個訪客 IP 在時間窗內的次數 |
| `RATE_LIMIT_WINDOW_SECONDS` | 600 | 時間窗（秒） |
| `DAILY_GENERATION_LIMIT` | 50 | 全站每日次數（台北時間換日），0 表示不允許任何產生請求 |
| `RATE_LIMIT_MAX_CLIENTS` | 10000 | 同時追蹤的訪客數上限，滿了暫時拒絕新訪客 |
| `TRUSTED_PROXY_HOPS` | 0 | 可信任代理層數；0 表示不看 `X-Forwarded-For` |

- 產生失敗也算一次。一次請求最壞呼叫 Claude API 4 次，所以每日 50 次最多約 200 次呼叫。
- 計數在記憶體：**重啟、重新部署或免費方案休眠後歸零**，多個程序各算各的。它不是花費的硬上限。
- `TRUSTED_PROXY_HOPS=0` 時，經過代理的訪客會共用同一份額度。Render 上的實際代理層數**尚未驗證**，驗證前不要調高。
- Docker Compose：在根目錄 `.env` 設定即可；`TRUSTED_PROXY_HOPS` 預設為 1（前面只有 nginx 一層）。

> **公開部署目前仍維持示範模式**（見 [ADR 0002](docs/adr/0002-demo-mode-by-default.md)、[ADR 0005](docs/adr/0005-in-memory-rate-limit.md)）。

## 部署（Render 免費方案）

`render.yaml` 是 Render Blueprint，會建立兩個服務：

| 服務 | 類型 | 內容 |
|------|------|------|
| `whiteboard-tutor-api` | Docker 網頁服務（free） | `backend/Dockerfile`，`GENERATOR_MODE=demo` |
| `whiteboard-tutor` | 靜態網站 | `frontend` 執行 `npm ci && npm run build`，把 `/api/*` 轉給後端 |

步驟：在 Render 後台選 **New → Blueprint**，連結這個 GitHub repo，確認兩個服務後建立。CI 通過後才會自動重新部署（`autoDeployTrigger: checksPass`）。

注意：
- 免費的後端閒置一段時間會休眠，下一次請求要等它喚醒（約一分鐘）；前端與內建範例課程不受影響。
- 後端網址若不是 `https://whiteboard-tutor-api.onrender.com`，要改 `render.yaml` 裡 `/api/*` 的轉址目的地。
- 公開網站請維持示範模式。

## 專案結構

```
frontend/   Vue 前端（whiteboard/ 排版與播放邏輯、composables/、components/）
backend/    FastAPI 後端（api/、services/、schemas/、demo_lessons/）
docs/adr/   架構決策紀錄
.github/    CI 設定
```

## 架構決策紀錄（ADR）

- [0001 AI 只給格子位置，座標由前端計算](docs/adr/0001-grid-layout-instead-of-coordinates.md)
- [0002 預設使用示範模式](docs/adr/0002-demo-mode-by-default.md)
- [0003 用 ASGI middleware 限制請求大小](docs/adr/0003-asgi-body-size-limit.md)
- [0004 前端與後端分成兩個容器](docs/adr/0004-separate-frontend-backend-containers.md)
- [0005 用記憶體內計數限制次數](docs/adr/0005-in-memory-rate-limit.md)
