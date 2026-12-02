# ADR 0003：用 ASGI middleware 限制請求大小

- 狀態：已採用
- 日期：2026-11-30

## 非工程背景讀者閱讀版

「追問」功能會把整份課程從瀏覽器送回伺服器。如果有人故意送一份超大的資料，伺服器可能會被塞爆記憶體而當機。

我們在伺服器最前面加了一道關卡：超過 64KB 的請求（一般課程只有幾 KB）在被讀進來之前就直接拒絕。前端的網頁伺服器也設了同樣的上限，等於擋了兩層。

- 風險：目前沒有限制「同一個人可以送幾次請求」，那是之後「次數限制」要處理的事。

以下是完整技術內容，供工程團隊實作參考。

## 背景

- `POST /api/lessons/follow-up` 的 body 含整份原課程（不可信輸入）。
- 第一版用 FastAPI dependency 檢查 `Content-Length`。審核發現 FastAPI 在執行 dependency **之前**就已經 `await request.body()` 並解析 JSON（`fastapi/routing.py`），所以這個檢查擋不住大請求，只省下 Pydantic 驗證的時間。
- 沒有 `Content-Length` 的 chunked 請求也要能擋。

## 決定

- 新增純 ASGI 的 `BodySizeLimitMiddleware`（`backend/app/middleware.py`），只對 `POST_PATHS`（`/api/lessons/generate`、`/api/lessons/follow-up`）生效，上限 `MAX_BODY_BYTES = 64 * 1024`：
  1. `Content-Length` 超過上限：不呼叫下游 app，直接回 413 與統一錯誤格式。
  2. 沒有或不可信的 `Content-Length`：包裝 `receive`，邊讀邊累計；超過時 raise `starlette.exceptions.HTTPException(413)`。FastAPI 讀 body 時對 `HTTPException` 原樣往外丟（不會轉成 400），由 `main.py` 的例外處理器輸出 `{"error": {"code": "INVALID_REQUEST", ...}}`。
- nginx（`frontend/nginx.conf`）另設 `client_max_body_size 64k`，在反向代理就先擋。
- 不要改回 dependency 寫法（已記在專案 `CLAUDE.md`）。

## 結果

- 好處：大請求不會被讀進記憶體；chunked 也擋得住；錯誤格式與其他 API 一致。有測試涵蓋 Content-Length 與 chunked 兩條路徑。
- 代價：自寫 middleware 要維護；路徑是完全比對，日後若設定 `root_path` 或用 mount 掛載要同步調整。
- 之後可評估：FastAPI 新版的內建 `max_body_size` 參數（尚未驗證其行為）。
