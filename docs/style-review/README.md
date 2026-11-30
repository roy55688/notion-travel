# 杏陶暖紙正式整合與驗證紀錄

已依選定的「京都旅誌」版面與 03 杏陶暖紙配色整合實際網站，畫面已由使用者確認。本紀錄不代表已推送或部署。

## 畫面決策

- 桌面保留紙本感封面與插畫，文案改為通用旅行內容。
- 手機不呈現封面標題與插畫，保留精簡導覽、使用模式、實際日期摘要與行程。
- 日期範圍、實際行程日數與項目數從資料計算；間隔日期不算成連續天數，未分類不計入日期統計。
- 沿用系統字型，未加入套件或外部字型。
- 票券狀態仍有文字與語意色；筆記原圖不重新著色。
- 同步網站主題色、PWA 圖示及分享預覽圖。

## 查看展示資料

在 `frontend` 執行：

```powershell
npm run build
node checks/styleReviewServer.cjs
```

開啟 http://127.0.0.1:5175/ 。這個伺服器使用實際正式建置與本機展示 API，不讀取 Notion 憑證；可切換日期、查看筆記、購物篩選，也可操作真實離線下載。只監聽本機位址，不會部署。

## 畫面證據

- `desktop-trips.png`、`desktop-trips-full.png`：桌面行程與筆記。
- `mobile-trips.png`、`mobile-trips-full.png`：手機行程，不含封面。
- `mobile-note.png`：手機展開筆記。
- `desktop-shopping.png`、`mobile-shopping.png`：購物清單。
- `mobile-offline.png`：實際斷網時讀取保存的筆記與圖片。
- `desktop-error.png`、`mobile-error.png`：API 錯誤與恢復入口。
- `checks.json`：本次新增畫面檢查結果。

## 驗證結果

- 前端單元測試 10 項通過，包含日期摘要、純日期與跨時區去重、既有日期選取與筆記快取。
- ESLint、正式建置及 `git diff --check` 通過。
- 原有 `tripAccordion.cjs` 通過：手機展開、桌面雙欄、延遲載入、快取、回應順序、地圖、圖片與錯誤重試。
- 原有 `dateTabs.cjs` 通過：日期自動選取、日期直連、置中、重新點選及不改變垂直捲動位置。
- 原有 `offline.cjs` 通過：下載、冷啟動、模式記憶、worker 更新、購物、圖片、逾時、HTTP 錯誤、部分／圖片／空間不足失敗回復與清除。
- `paperStyle.cjs` 通過：實際日期統計、手機移除封面且首個行程距頁面頂端小於 350px、320–1440px 寬度、筆記放大、購物分類、瀏覽器返回、空資料、錯誤及購物未啟用。
- 額外以受控快取模擬舊配色，驗證切回連線並重新整理後取得杏陶暖紙，保存的行程 snapshot 仍保留。

如需重跑瀏覽器檢查，沿用既有 Playwright，設定 `NODE_PATH` 與 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`。`paperStyle.cjs` 自行啟動隔離測試伺服器；原有行程與日期檢查則使用 Vite 5173。

尚未使用正式 Notion 資料或實機 Safari/iOS 驗證，也尚未確認部署後的分享平台快取與既有已安裝 PWA 圖示更新情形。
