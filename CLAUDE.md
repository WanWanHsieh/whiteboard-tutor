# 白板小老師（whiteboard-tutor）

## 用途與對象
- 作品集等級專案，要放履歷給面試官實際操作。
- 使用者用中文或英文提問 → AI 產生「白板腳本」JSON → 前端在白板上逐步寫字、畫標註、配旁白講解。
- 科目：數學／理科、英文（文法、單字、音標）。介面與講解皆支援中英雙語。

## 技術（已確認，不要更換）
- 前端 `frontend/`：Vue 3 + TS + Vite、Naive UI、vue-i18n、KaTeX、rough.js、Vitest
- 後端（第 2 階段）：Python FastAPI，Pydantic 驗證 AI 輸出；Claude API
- 資料庫（第 4 階段）：PostgreSQL，存範例課程與分享連結

## 核心設計
- AI 不給座標，只給 row/col 與標註目標 id；座標由 `frontend/src/whiteboard/layout.ts` 計算。
- 腳本格式：`frontend/src/types/lesson.ts`；檢查規則：`frontend/src/whiteboard/validate.ts`（後端 Pydantic model 要與這兩者一致）。
- KaTeX 用 v-html 渲染，`trust` 必須保持 false（latex 來自 AI，屬不可信輸入）。

## 分階段（做法：主對話直接寫，每階段完成派 reviewer）
1. [x] 白板播放器（內建範例腳本）
2. [ ] FastAPI 串接 AI 產生並驗證腳本
3. [ ] 語音朗讀（Web Speech API）、點某一步追問
4. [ ] 範例課程存 DB、IP 次數限制與每日上限、分享連結
5. [ ] Docker Compose、CI、Swagger、README、ADR、部署

## 不做
登入、付費、多人即時協作；使用者在白板上畫圖提問留到第二版。

## 指令（在 frontend/ 下）
- `npm run dev`、`npm test`、`npm run type-check`、`npm run lint`、`npm run build`

## 已知待辦
- build 主 chunk 約 700 kB，之後做 code-split。
- `npm audit`：開發相依有 5 個 moderate（glob、minimatch），只影響開發工具。
- 接 AI 前：載入腳本時要先做 runtime 結構驗證，失敗就顯示錯誤、不播放。
