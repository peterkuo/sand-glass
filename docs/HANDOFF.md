# sand-glass 專案交接

## 目標與使用情境
- 產品名稱：**實體沙漏**（英文 `Hourglass`，專案與儲存庫名 `sand-glass`）。
- 目標情境：極簡玻璃實體沙漏，用於專注、泡茶、靜坐與短時間工作節奏；主畫面不顯示倒數秒數以消滅數字焦慮。
- 裝置優先順序：偏行動裝置（支援動態感測翻轉 180° 與微傾），完整兼顧桌機與滑鼠／鍵盤操作（`←／→` 微傾、拖曳玻璃、`空白鍵` 翻轉、`P` 暫停、`M` 靜音、`1–5` 時長、`0` 歸正、`?` 說明、`Ctrl/⌘+S` 離線單檔）。

## 使用者已確認的偏好、專案例外及原因
- 2026-12-25 一次性授權：直接完成設計、實作、自動化驗收、`offline.html`、`git` 提交、`gh` 建立公開倉 `peterkuo/sand-glass`、啟用 Pages（標記 `v001 · Beta`）、公開目錄走投遞箱 `--queue` 並完成收尾。
- 分享按鈕（R053）：本專案屬純個人即時工具，置於「？」說明頁頂端（輸出 `#min=<m>&sand=<s>` 乾淨連結）。
- `Beta` 標記：`version.js` 現為 `const RELEASE = 'v002';`，頁首顯示純文字不可點擊之 `v002 · Beta by TaiOne`。日後轉正式版前必先通過 Persona QA。
- 2026-12-26 依 `docs/REVIEW.md` 完成 `v002` 全量修繕（`BatchBC-UnlistedRem`）：修正 `gravSin` 落砂反向 Bug、橫屏感測軸向換算、粒子每幀閃爍與感測／鍵盤微傾打架；補齊同分鐘誤觸與重填 Undo（R099）及 Top Layer Toast（R098）、空白鍵不劫持聚焦按鈕、主頁單一視覺焦點；底部 `.dock` 右側補上直覺體感切換鍵 `#motionBtn`（與左側三顆砂色鍵形成 3-1-3 對稱，手機觸控首屏附 5.5 秒低調文字提示，不自動彈系統權限窗）。
- 嚴禁無聲音訊防休眠：流動期間僅請求原生 `navigator.wakeLock.request('screen')`。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：極簡建築感介面、200 階面積積分查表＋180 顆輕量粒子池物理引擎、程序化 Web Audio 細沙合成聲與離線錯誤逃生橫幅。
- `locales.js`：完整 18 語系文案（含 `de` 長字串與 `ar` RTL 鏡像），R034 粗體語法以安全 DOM 分段解析（零 `innerHTML`）。
- `tools/directory-names.json`：18 語系公開清單顯示名稱（繁中「實體沙漏」、簡中「实体沙漏」、英文 `Hourglass` 等）。
- `tools/icons.mjs`：純 Node `zlib` 繪製 180/192/512 沙漏圖示（零外部依賴）。
- `site.js` / `sw.js` / `download.js` / `versions.js` / `history/index.json`：標準 `webapp-kit` 雙軌快取隔離（瀏覽器自動查版／主畫面手動更新）、`/sand-glass/` GoatCounter（僅正式站線上頂層頁面觸發）、離線下載與歷史版本（首版 `[]`）。
- 本地儲存鍵：`sand-glass.state`（`schemaVersion: 1`，含 `minutes`、`sand`、`muted`、`chime`、`motionEnabled`）與 `sand-glass.language`；讀寫全數包在 `try/catch` 並支援損毀資料安全回復。

## 單檔離線版產生與驗收、授權和素材來源
- 以 `node tools/prepare-preview.mjs` 建置 `offline.html`（固定 `v001`、內含完整 MIT `LICENSE`、零外部執行期 CDN）。
- `tools/verify.mjs` 與 `tools/history.mjs` 僅精確放行 `#feedback`（`https://peterkuo.github.io/webApps/feedback/?...`）與 `#moreApps`（`https://peterkuo.github.io/webApps/`）兩個原生另開分頁連結。
- 權利紀錄詳見 [docs/RIGHTS.md](RIGHTS.md)。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25 基於 `webapp-kit` 最新範本建立，保留 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md` 快照。
- 遵守 `docs/TASTE.md`（v1 定案）：零廉價 emoji 圖示、統一線條感 SVG、等寬數字防抖動、80/20 主頁克制、首屏 1 秒可用。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- Local 測試清單（`catalog.local`）：已登記 `sand-glass`（「實體沙漏」）。
- GitHub 公開目錄（`webApps`）：待建倉並推送 Pages 後，走投遞箱 `node tools/publish-app.mjs sand-glass --publish --queue` 排入佇列。

## 本機預覽、測試、建置及發布指令
```powershell
cd C:\projects\webApp\sand-glass
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
# 從 C:\projects\webApp\webapp-kit：
node tools/stability-lint.mjs sand-glass --strict
node tools/stability-smoke.mjs sand-glass
# 待 gh-throttle 冷卻結束後：
node tools/gh-throttle.mjs acquire --wait 90 --owner antigravity-sand-glass
node tools/publish-app.mjs sand-glass --publish --queue
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 目標儲存庫：`peterkuo/sand-glass`（公開，分支 `main` 根目錄部署 Pages）
- 目標正式網址：`https://peterkuo.github.io/sand-glass/`
- 發布狀態：**等待 `gh-throttle` 冷卻解除**（目前全域 `createRepository` 冷卻至 `2026-12-25T08:25:36.172Z`，台灣時間 16:25；原因為先前其他對話觸發 GitHub secondary rate limit）。

## 統計、搜尋驗證及索引狀態
- GoatCounter 端點：`https://taione.goatcounter.com/count?p=/sand-glass/&t=sand-glass&rnd=...`（模擬測試通過，僅正式站線上觸發；尚未上線）。
- Google Search Console：尚未設定（須另案確認）。

## 已測項目與結果、實機待測項目
- `v002` 驗證結果（2026-12-26）：
  - `node tools/prepare-preview.mjs`：重建 `offline.html`（`v002`）成功。
  - `node --test tools/verify.mjs`：**20/20 PASS**（含 `gravSin` 正向驗證、無粒子每幀閃爍、`#motionBtn` 與 `popover="manual"` Top Layer Toast、18 語系完整度與離線單檔潔淨度）。
  - `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs sand-glass`：**PASS（0 error, 0 warn）**。
  - `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs sand-glass`：**PASS（5/5 gates）**。
- 實機待測：iOS Safari `DeviceOrientationEvent.requestPermission()` 權限與 180° 實機翻轉靈敏度、Android Chrome 實機橫屏感測軸向與 Wake Lock、實際沙聲主觀音量與音色微調、加入主畫面與離線重開。

## 已知限制與下一步
- 已知限制：桌機與不支援感測器裝置自動以翻轉鍵與 `←／→`（或拖曳玻璃）操作；iOS 須在「？」開啟感測開關後授權。
- 下一步：待 `gh-throttle` 冷卻解除（`2026-12-25T08:25:36Z`）後取得節流許可，建立 `peterkuo/sand-glass` 公開倉、啟用 Pages、執行 `publish-app.mjs sand-glass --publish --queue`、驗證正式站 HTTP 200／`version.js`／`offline.html`、更新交接與狀態板為 `done` 並釋放鎖。

## 2026-12-30 搜尋辨識

現名「傾斜沙漏」（Tilt Hourglass）。18 語名稱同步於首頁、離線版和目錄。沿用原網址、儲存鍵與操作，歷史版本保留舊名。
