# 手機旅程概覽、未排日期與待確認預約

本次優先調整手機層級，保留杏陶紙感與既有筆記、地圖、購物及離線機制。本紀錄使用本機展示資料驗證，不代表正式站部署結果。

## 設計與行為

- 概覽以日期範圍為主標，日數與行程總數為次資訊，以淡杏色紙面和上緣線條與日期列區分。選中日期採較深的杏陶色，當日標題與項目數另有一層字級。
- 「待確認預約」只計入 `票券預定＝未預定` 的項目，依日期、同日順序排序，未排日期置後。現場排隊、空白或一般標籤文字不會自動算進去，也不因日期已過就自動完成。
- 清單在手機由底部浮出，桌面為置中對話框。支援關閉、Escape、鍵盤焦點與長清單內部捲動；背景不跟著捲動。
- 點選清單項目會切換日期、關閉清單、定位行程並短暫標示。筆記仍可依原本操作展開，沒有新增 Notion 寫入或本機完成狀態。
- 「未排日期」將原本日期列的未分類移出，切換為獨立清單，保留原有筆記、圖片與地圖；可回到先前選取的日期。只剩未排日期時仍可完整查看，不顯示空的日期列或返回按鈕。
- 兩個入口都在有項目時出現；載入失敗不會顯示成待確認零項。兩者可包含同一行程，不另加總。
- 離線可查看、跳轉、展開已保存筆記與圖片，狀態以最後下載的 Notion 資料為準。

## 可操作模擬頁面

在 `frontend` 執行：

```powershell
npm.cmd run build
node checks/tripOverviewServer.cjs
```

開啟 http://127.0.0.1:5176/ 。頁面使用實際建置與本機假資料，不讀取 Notion 憑證。展示包含 5 個行程日、11 項行程、3 項待確認預約與 2 項未排日期，兩個入口有一項重疊。

## 畫面與驗證

- `mobile-overview.png`、`desktop-overview.png`：概覽、日期與當日清單。
- `mobile-reservations.png`、`desktop-reservations.png`：預約索引。
- `mobile-located.png`、`desktop-located.png`：跨日期定位與短暫標示。
- `mobile-undated.png`、`desktop-undated.png`：未排日期，保留筆記、圖片與地圖。
- `mobile-offline.png`、`desktop-offline.png`：真正斷網後從下載版本查看未排日期與筆記圖片。
- `checks.json`：`frontend/checks/tripOverview.cjs` 整合測試結果。

前端 15 項單元測試、ESLint、正式建置通過。新增瀏覽器測試涵蓋手機／桌面、320–1440px、清單排序與篩選、鍵盤與 Escape、跨日定位、返回原日期、未排日期筆記／地圖、離線下載後重開與圖片放大、全未排日期、無快速入口、空資料、40 項長清單與平滑定位，以及 API 失敗。

原有 `tripAccordion.cjs`、`dateTabs.cjs`、`offline.cjs`、`paperStyle.cjs` 與 `modeControls.cjs` 回歸均通過。前兩項使用 Vite 5173，其餘自行啟動隔離服務。歷史畫面證據保留原版，不由本輪回歸覆蓋。

瀏覽器測試沿用既有 Playwright，設定 `NODE_PATH` 與 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 後，在 `frontend` 執行 `node checks/tripOverview.cjs`。目前使用 Chrome 與展示 API 驗證，未使用正式 Notion 或實機 Safari/iOS。
