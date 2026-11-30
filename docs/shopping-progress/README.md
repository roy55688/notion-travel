# 購物清單本機進度與離線操作

購買進度保存在目前網站、目前瀏覽器的 localStorage，依 Notion 商品頁面 ID 記錄。網站不需要登入，也不會回寫 Notion。商品內容仍由 Notion 管理，`是否要買` 決定商品是否列入網站；舊 `已購買` 欄位不再讀取。

## 操作

- 預設顯示未購買，可切換已購買或全部，並搭配商店類型篩選；數字依目前商店篩選計算。
- 左側勾選購買狀態，點商品名稱或箭頭展開說明；兩個操作互不影響。
- 每次勾選立即保存，更新資料、改商品名稱或更新離線版本都保留進度。新商品預設未購買。同瀏覽器分頁同步；不同裝置、瀏覽器或網站網址各自記錄。
- 「清單設定 → 重設購買進度」會先要求確認，重設整份清單，不受目前商店篩選影響。商品、離線下載和使用模式均保留。
- 先在實際使用的裝置下載離線版本，斷網後仍可查看、篩選、勾選、取消和重設。清除離線資料不會清除購買進度。
- 無法讀取或寫入瀏覽器儲存空間時，畫面會顯示錯誤與重新讀取入口，不會假裝已保存。

若先前下載過舊版離線清單，請連線更新一次離線版本，讓原本被 Notion `已購買` 欄位篩掉的商品重新列入。清除網站資料或無痕視窗結束後，本機進度可能消失。

## 本機模擬頁面

在 `frontend` 執行：

```powershell
npm.cmd run build
node checks/styleReviewServer.cjs
```

開啟 http://127.0.0.1:5175/shopping 。使用實際建置與固定展示資料，不讀取 Notion 憑證；勾選與離線下載都是真實功能，僅監聽本機位址。

## 驗證與畫面

- 前端單元測試 13 項通過；購物 API 與 Notion 分頁測試共 7 項通過。
- ESLint、正式建置與 `git diff --check` 通過。
- `frontend/checks/shoppingProgress.cjs` 使用實際建置，在桌面與手機尺寸驗證篩選、展開、勾選、重整、更新資料、同 ID 改名、新商品、分頁同步、不同瀏覽器獨立記錄、重設確認／取消、儲存失敗與 320–1440px 無水平溢出。
- 手機尺寸另驗證真正斷網後重新開啟、勾選與保存、更新離線版本保留進度、離線重設不清下載，以及清除離線下載不清進度。
- 原有 `frontend/checks/offline.cjs` 通過，包含離線冷啟動、模式記憶、worker 更新、各日期與筆記圖片、購物、線上更新、HTTP 錯誤與部分／圖片／空間不足失敗回復。
- `desktop-shopping.png`、`mobile-shopping.png` 為全部商品與一項已購買的畫面；`desktop-reset.png`、`mobile-reset.png` 為確認視窗；`mobile-offline.png` 為實際斷網操作畫面；`checks.json` 記錄購物整合測試結果。

瀏覽器測試使用本機 Chrome 與隔離的展示 API，未使用正式 Notion 資料或實機 Safari/iOS 驗證。重跑購物整合測試時，沿用既有 Playwright，設定 `NODE_PATH` 與 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 後，在 `frontend` 執行 `node checks/shoppingProgress.cjs`。
