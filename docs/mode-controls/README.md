# 資料來源標記與頁尾離線設定

延續杏陶暖紙風格，將連線／離線切換集中到頁尾的「資料與離線設定」。左上角品牌原本的英文副標改為資料來源，沿用既有導覽列高度；手機導覽列維持 66px，不再額外占用一整排切換與說明。

## 操作與狀態

- 品牌下方顯示「準備中」、「線上資料」、「離線版本」或「讀取失敗」，表示目前資料來源，不以裝置是否有網路判定。
- 整個品牌區是至少 44px 高的操作入口。點擊或以鍵盤 Enter 開啟時，會展開頁尾設定、移動焦點並捲動定位；減少動態效果偏好下直接定位。
- 頁尾保留連線／離線模式切換、設定說明、保存時間、下載／更新、清除及處理訊息。
- 手動離線模式僅顯示小型來源標記，不顯示常駐的大型提示。線上資料讀取失敗時，仍顯示錯誤與重試／查看已保存版本的入口。
- 自動改用保存版本時，頂部顯示「離線版本」，頁尾說明連線恢復後會重新讀取線上資料；原本偏好連線的設定保持不變。
- 沿用既有離線儲存與模式記憶機制，購買進度仍只保存在本機，不回寫 Notion。

## 模擬頁面

在 `frontend` 執行：

```powershell
npm.cmd run build
node checks/styleReviewServer.cjs
```

開啟 http://127.0.0.1:5175/ 或 http://127.0.0.1:5175/shopping 。使用正式建置與固定展示資料，不讀取 Notion 憑證，不會部署。

## 畫面與驗證

- `mobile-online.png`、`desktop-online.png`：正常線上資料，不含頂部切換列。
- `mobile-offline.png`、`desktop-offline.png`：有網路時手動使用離線版本，不含常駐提示列。
- `mobile-settings.png`、`desktop-settings.png`：展開頁尾設定與鍵盤焦點位置。
- `mobile-shopping.png`、`desktop-shopping.png`：斷網後仍可勾選購買進度。
- `mobile-error.png`、`desktop-error.png`：API 讀取失敗，保留恢復入口。
- `checks.json`：新增 `modeControls.cjs` 桌面／手機整合測試結果，包含來源標記、收合、快捷定位、鍵盤焦點、離線重開與購物、HTTP 錯誤、自動改用保存版本、連線恢復與 320–1440px 無水平溢出。

前端 13 項單元測試、ESLint、正式建置與原有 `offline.cjs` 回歸測試均通過；原有離線測試已配合收合設定位置更新操作步驟。瀏覽器驗證使用本機 Chrome 與模擬資料，未使用正式 Notion 或實機 Safari/iOS。

瀏覽器測試沿用既有 Playwright，設定 `NODE_PATH` 與 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 後，在 `frontend` 執行 `node checks/modeControls.cjs`。
