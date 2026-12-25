# sand-glass 素材與授權

本專案所有程式、離線打包工具、圖示繪製腳本、沙粒紋理與程序化 Web Audio 沙聲均為原創實作，零外部執行期套件或 CDN，採用 MIT License 授權。起始範本、通用翻譯與檢查工具來自本機 `webapp-kit`。TaiOne 僅作個人筆名，商標已查核過，不再重複查核。

| 內容與來源 | 權利人與授權 | 修改與散布條件 | 聲明位置及查核日期 |
| --- | --- | --- | --- |
| HTML/CSS/JS 沙漏物理模擬、離線粒子渲染、Web Audio 細沙合成聲 | TaiOne / MIT License | 可修改、再散布，須保留著作權與 MIT 聲明 | `LICENSE`、`offline.html`（2026-12-25） |
| App 圖示 `icons/app-180.png`、`192`、`512`（由 `tools/icons.mjs` 純 Node `zlib` 生成） | TaiOne / MIT License | 同上 | `tools/icons.mjs`（2026-12-25） |
| 18 語系文案（`locales.js`、`tools/directory-names.json`）與通用範本工具 | TaiOne / webapp-kit MIT | 同上 | `LICENSE`（2026-12-25） |
| 系統預設字型（`system-ui`） | 使用者作業系統內建 | 未隨專案打包字型檔 | `style.css`（2026-12-25） |

## 歷史版本

每次封存核對原版 `LICENSE`、第三方素材與再散布條件，保留原始署名及完整授權。首版 `v001` 的 `history/index.json` 為 `[]`。

## 瀏覽統計與意見箱

- 正式站以 [GoatCounter 計數端點](https://www.goatcounter.com/help/pixel) 統計連線瀏覽。固定路徑 `/sand-glass/` 與標題，排除網址參數、片段、操作與輸入；本機預覽與離線版停用。
- 「？」底部提供低調的意見與許願箱連結（`https://peterkuo.github.io/webApps/feedback/?app=sand-glass&v=v001&lang=...`）及公開清單連結（`https://peterkuo.github.io/webApps/`），均僅在使用者主動點擊時另開分頁，不預載、不傳遞私人資料。
