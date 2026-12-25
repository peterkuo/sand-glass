# sand-glass 專案規則

此為獨立的 GitHub Pages 純靜態 Web App（實體物理沙漏）。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。以繁體中文溝通。

- 開工順序：`README.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md`（先完整讀完第一、二層且絕不擅改真人原話與憲法）→ `docs/RIGHTS.md` → 核對 Git 狀態。
- 本專案特有定位與約束：
  - 極簡玻璃實體沙漏：翻轉 180° 自動重漏（附單指翻轉鍵保底）、微傾影響流速與底部沙堆斜面角度、輕量粒子渲染＋程序化細微沙聲（可靜音）、1／3／5／15／25 分鐘、三色礦砂（白矽砂／黑鐵砂／暖金砂）、**主畫面消滅倒數數字焦慮**、原生 Wake Lock 防休眠（嚴禁無聲音訊防休眠）。
  - 分享按鈕依 R053 置於「？」說明頁頂端（純個人即時工具）。
  - 目前處於 `v001 · Beta` 階段（`version.js` 保持嚴格 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta by TaiOne`）；日後轉正式版前必先通過 Persona QA。
  - 離線單檔僅白名單放行 `https://peterkuo.github.io/webApps/feedback/?...` 與 `https://peterkuo.github.io/webApps/`，零外部執行期 CDN。
- 常用指令：
  - `node tools/icons.mjs`（僅重新繪製圖示時執行）
  - `node tools/prepare-preview.mjs`（核對版號並重建 `offline.html`）
  - `node --test tools/verify.mjs`（靜態／語系／離線／物理測試）
  - `node tools/preview.mjs`（本機預覽）
  - 從 `../webapp-kit`：`node tools/stability-lint.mjs sand-glass`、`node tools/stability-smoke.mjs sand-glass`
  - 發布（獲准後）：`node tools/publish-app.mjs sand-glass --publish --queue`（避免搶 `webApps` 鎖）。
