# ADR 0002：預設使用示範模式

- 狀態：已採用
- 日期：2026-11-30

## 非工程背景讀者閱讀版

真的讓 AI 產生講解，每問一題都要付費給 AI 服務商。作品集網站會公開給陌生人使用，如果直接接上 AI，任何人都能無限次提問、讓費用失控。

所以網站預設是「示範模式」：只能回答事先準備好的幾個問題和追問，但白板動畫、語音朗讀、追問等功能都能完整體驗，而且完全不花錢。

- 接上真正 AI 的程式已經寫好，並用模擬的 AI 做過自動測試；還沒用真的金鑰實際呼叫過。設定金鑰並切換模式就能使用。
- 風險：公開網站若切到 AI 模式會產生費用。目前已有次數限制（見 ADR 0005），但重啟後計數歸零、線上環境也尚未實測，所以公開部署仍維持示範模式。

以下是完整技術內容，供工程團隊實作參考。

## 背景

- Claude API 依 token 計費；產生一堂課最壞會呼叫 4 次（服務層重試 1 次 × SDK 重試 1 次）。
- 專案定位是作品集，面試官需要「打開就能用」，不應被要求提供金鑰。
- 第 4 階段（IP 次數限制、每日上限）尚未實作。（後續：已實作，見 [ADR 0005](0005-in-memory-rate-limit.md)。）

## 決定

- `GENERATOR_MODE` 環境變數決定產生器，預設 `demo`：
  - `demo`：`DemoLessonGenerator` 回傳 `backend/app/demo_lessons/*.json` 與 `follow_ups/*.json`，以正規化後的問題比對（NFKC、casefold、去除空白與標點，但保留算式的運算符號）。
  - `claude`：`ClaudeLessonGenerator` 呼叫 `client.beta.messages.parse`（structured outputs）。
- 兩者實作同一個 `LessonGenerator` Protocol（`generate`、`generate_follow_up`），服務層 `LessonService` 不知道是哪一種。
- `/api/meta` 回傳目前模式、示範問題與示範追問，前端據此顯示「示範模式」標籤與建議問題。
- 自動測試一律注入假的 client，CI 不需要也不使用金鑰。
- `docker-compose.yml` 預設 `GENERATOR_MODE=demo`；公開部署維持 `demo`；次數限制已完成（ADR 0005），切換前要先驗證線上的代理層數並另行決定。

## 結果

- 好處：零成本、可重現的展示；測試不依賴外部服務。
- 代價：示範模式只能回答固定題目；Claude 模式的實際輸出品質尚未用真金鑰驗證（見專案 `CLAUDE.md` 的「已知待辦」）。
