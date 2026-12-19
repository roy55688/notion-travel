# Notion Travel

把 Notion 裡的旅遊行程，變成可以分享給旅伴查看的網站。這份說明是寫給第一次使用 GitHub、Notion 整合與 Netlify 的人；不需要會寫程式，只要依序完成每一步即可。

完成主要設定後，你會得到：

- 一個由 Notion「行程規劃」資料庫產生的旅遊網站
- 手機與電腦都能開啟的公開網址
- 連線時重新整理即可讀取 Notion 的更新，出發前也能保存離線版本
- 可稍後再啟用的「購物清單」與「行李清單」功能

> [!IMPORTANT]
> 網站沒有登入功能。只要知道網址，就能看到你授權給網站顯示的行程資料。請不要在行程、筆記（含收合內容）、購買或行李清單中放護照號碼、訂位代碼、住址、電話或其他敏感資訊。

## 開始前準備

請先建立以下免費帳號。每個服務只負責一件事：

| 服務 | 這個服務會做什麼 | 建立帳號 |
| --- | --- | --- |
| Notion | 儲存與編輯行程資料 | [註冊 Notion](https://www.notion.so/signup) |
| GitHub | 保存網站程式碼；一鍵部署時也會在你的帳號建立一份副本 | [註冊 GitHub](https://github.com/signup) |
| Netlify | 把程式碼建置成網站，並提供可分享的網址 | [註冊 Netlify](https://app.netlify.com/signup) |

> [!NOTE]
> 稍後會在 Notion 建立一組只讀的 Integration Token，讓網站能讀取指定的資料庫。Token 就像密碼，不能貼在 README、GitHub、聊天訊息或網站畫面中；只需要存入 Netlify 的環境變數。

## 第 1 步：複製 Notion 公開範本

1. 登入 Notion。
2. 開啟 [Notion Travel 公開範本](https://sugar-chance-e39.notion.site/e95103e9e5d483b5b252014c3e371521)。
3. 按頁面右上角的 **Duplicate**。
4. 選擇要存放範本的 Notion 工作區。
5. 打開自己的副本，確認有 **行程規劃**、**購買清單**、**行李清單** 三個資料庫。後續請一律使用副本的 Database ID。

> 下圖是舊版範本，只有前兩個資料庫。已經有自己的行程？可直接依後面的選用步驟補欄位或新增行李清單，不必重新複製。

![複製完成後，Notion 側邊欄顯示行程規劃與購買清單](docs/images/setup/01-notion-duplicated-databases.png)

> [!IMPORTANT]
> 範本已經放入展示資料。現在先不要刪除或修改它們；我們會先用展示資料確認整個網站成功上線，再回到 Notion 改成自己的旅遊行程。這樣發生問題時，比較容易判斷是設定錯誤，還是資料內容不完整。

## 第 2 步：建立 Notion 只讀連線

1. 開啟 [Notion Integrations](https://www.notion.so/profile/integrations)。
2. 按 **New connection**。
3. Connection name 填入 `Notion Travel`。
4. Authentication method 選擇 **Access token**。
5. 按 **Create connection**。

![建立 Notion connection，名稱填入 Notion Travel 並選擇 Access token](docs/images/setup/02-notion-integration-create.png)

## 第 3 步：複製 Notion Token

1. 建立完成後會進入 **Configuration**。
2. 在 **Capabilities** 中只保留 **Read content**：取消勾選 **Update content** 與 **Insert content**，留言權限也全部保持未勾選。
3. User capabilities 選擇 **No user information**。
4. 回到同一頁的 **Integration token**，按右側的 Copy 圖示複製 Token；不需要先把 Token 顯示出來。
5. 暫時存放在只有你看得到的地方；第 6 步會把它貼到 Netlify。

> [!IMPORTANT]
> 設定完成後應如下圖：只有 `Read content` 被勾選，`Update content`、`Insert content` 與留言權限都保持未勾選，讓網站只能讀取資料。

![Notion Configuration 同時顯示已遮蔽的 Token 位置與 Capabilities](docs/images/setup/03-notion-token-and-capabilities.png)

> [!CAUTION]
> 不要把 Token 貼進程式碼或上傳到 GitHub。如果 Token 曾經公開，請立即回到 Notion 重新產生 Token，並同步更新 Netlify。

## 第 4 步：只授權「行程規劃」資料庫

先只連接主要功能，降低第一次設定的複雜度。購買與行李清單可在網站上線後分別啟用。

1. 在 Notion 用完整頁面開啟 **行程規劃**資料庫。
2. 按右上角的 **•••**。
3. 找到 **Connections**，搜尋 `Notion Travel`。
4. 選擇剛建立的 Connection，並在 Notion 詢問時確認連接。

![在行程規劃資料庫的 Connections 中搜尋 Notion Travel](docs/images/setup/05-notion-content-access-itinerary.png)

> [!NOTE]
> 請只授權網站確實需要的資料庫。不要為了方便而授權整個工作區。

## 第 5 步：取得「行程規劃」Database ID

1. 在**自己複製的範本**中找到 **行程規劃**。如果表格嵌在旅程頁面中，先將資料庫開啟為完整頁面。
2. 在資料庫頁面右上角按 **••• → Copy link**，把連結貼到記事本。
3. 找到第一個 `?`，先忽略它和後面的所有內容。剩下的網址中，**最後一個 `/` 後面的 32 個英數字元**就是 Database ID。

例如，以下兩種連結只差在有沒有工作區名稱 `my-workspace`，取出的 Database ID 相同（示意用）：

```text
https://www.notion.so/1234567890abcdef1234567890abcdef?v=abcdef0123456789abcdef0123456789
https://www.notion.so/my-workspace/1234567890abcdef1234567890abcdef?v=abcdef0123456789abcdef0123456789
```

第 6 步的 `NOTION_DATABASE_ID` 只填入這一段：

```text
1234567890abcdef1234567890abcdef
```

> [!TIP]
> `?v=` 後面也是 32 個字元，但那是檢視 ID。若看到旅程名稱或景點名稱，請確認你複製的是資料庫本身的連結，避免誤用上層頁面或單筆行程的 ID。購買清單與行李清單也用同樣的方法，各自複製自己的資料庫連結。可參考 [Notion 官方 Database ID 圖解](https://developers.notion.com/reference/retrieve-a-database)。

## 第 6 步：一鍵部署到 Netlify

按下方按鈕：

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/roy55688/notion-travel#NOTION_TOKEN=&NOTION_DATABASE_ID=)

> [!NOTE]
> 這個按鈕要等本 Repository 設為 Public 後才能讓其他人使用。

1. 如果 Netlify 要求登入，建議選擇使用 GitHub 登入。
2. Netlify 會請你在 GitHub 建立這個專案的副本；Repository 名稱可以保留預設值。
3. 填入兩個環境變數：

   | 變數名稱 | 要填入的內容 |
   | --- | --- |
   | `NOTION_TOKEN` | 第 3 步複製的 Notion Token |
   | `NOTION_DATABASE_ID` | 第 5 步取得的「行程規劃」Database ID |

4. 開始部署，等待 Netlify 顯示 **Published** 或部署成功。
5. 按 **Open production deploy** 或網站網址，開啟你的網站。

![Netlify 環境變數設定畫面](docs/images/setup/06-netlify-environment-variables.png)

> [!NOTE]
> 上圖是連購物清單也設定完成後的最終狀態，所以會看到三個變數。第一次部署時只需要 `NOTION_TOKEN` 與 `NOTION_DATABASE_ID`；購物清單的變數稍後再加入。

![Netlify 顯示網站已成功發布](docs/images/setup/07-netlify-deploy-success.png)

## 第 7 步：先用展示資料確認網站成功

先不要修改 Notion。請在 Netlify 網站確認：

- 首頁能看到範本原本的行程資料
- 切換到 10 月 10 日，點開「成田機場 → 上野」，確認看得到表格，也能展開「如果班機延誤」查看唯讀待辦
- 從 **待確認預約** 找到「成田機場 → 上野」，從 **未排日期** 找到「雨天備案・上野博物館散步」
- 地圖連結與其他按鈕可以正常使用
- 重新整理頁面後仍能正常顯示

此時「購物」和「行李」都會顯示尚未啟用。要使用哪一項，再設定對應的資料庫即可。

如果首頁看得到展示資料，就表示 Notion、GitHub 與 Netlify 已經成功連接，可以進入下一步。

## 第 8 步：改成自己的旅遊行程

確認網站上線後，再回到 Notion 的 **行程規劃**資料庫：

1. 先修改一筆展示資料，例如行程名稱。
2. 回到網站重新整理，確認修改有顯示。
3. 確認同步正常後，再逐筆改寫或刪除其他展示資料。
4. 新增自己的日期、景點、地圖連結與備註。
5. 簡短提醒填在 `註解`。要放圖片、表格或收合清單，請在 Notion 打開該筆行程，把筆記寫在屬性下方的頁面內文。旅伴點開行程就能閱讀。

網站讀取的欄位名稱與型別如下。範本已經設定完成；除非你知道程式也要一起修改，請不要重新命名或改變欄位型別。

<details>
<summary>查看「行程規劃」需要保留的欄位</summary>

| 欄位名稱 | Notion 型別 | 用途 |
| --- | --- | --- |
| `Name` | Title | 行程名稱 |
| `Time` | Date | 行程日期與時間，留空會列入「未排日期」 |
| `Order` | Number | 同一天的顯示順序 |
| `標籤` | Select | 景點、交通、住宿等分類 |
| `google map連結` | URL | 地圖網址 |
| `票券預定` | Select | 選 `未預定` 會列入「待確認預約」 |
| `預定時間` | Text | 補充預約時間 |
| `註解` | Text | 顯示在行程卡片上的簡短備註 |

範本中的關聯欄位可繼續保留，網站不會使用它們。

</details>

## 選用：啟用網站的「購物清單」

行程網站確認正常後，如果你也想使用購物清單，再完成以下設定。網站中的「購物」頁籤會讀取 Notion 的 **購買清單**資料庫；原本的 Notion Integration 與 Token 都可以繼續使用，不必重新建立。

1. 在 Notion 用完整頁面開啟 **購買清單**資料庫。
2. 按右上角 **••• → Connections**，搜尋並選擇 `Notion Travel`。
3. 再按 **••• → Copy link**。
4. 依照第 5 步的方法，取得購買清單的 Database ID。
5. 在 Netlify 開啟你的網站專案。
6. 進入 **Project configuration → Environment variables**。
7. 新增下列環境變數：

   | 變數名稱 | 要填入的內容 |
   | --- | --- |
   | `NOTION_SHOPPINGLIST_DATABASE_ID` | 「購買清單」的 Database ID |

8. 回到 **Deploys**，選擇重新部署網站。
9. 部署完成後開啟網站的「購物」頁面，切到「全部」並清除篩選。新版範本有 4 筆商品，其中 3 筆會顯示。摺疊傘未勾選 `是否要買`，只會留在 Notion。
10. 確認成功後，再回 Notion 修改或刪除購買清單的展示資料。

![在購買清單資料庫的 Connections 中搜尋 Notion Travel](docs/images/setup/08-notion-content-access-shopping.png)

只啟用購物時，Netlify 共有 3 個變數。若也啟用行李，則共有 4 個，兩者沿用同一組 Token。

舊範本若沒有商品，請新增一筆並勾選 `是否要買`。若要依旅伴篩選，再新增 Select 型別的 `擁有者`。新版範本可試選「小晴」查看抹茶夾心餅乾，選回「全部」就能看到未指定擁有者的瓶裝水。

<details>
<summary>查看「購買清單」需要保留的欄位</summary>

| 欄位名稱 | Notion 型別 | 用途 |
| --- | --- | --- |
| `名稱` | Title | 商品名稱 |
| `擁有者`（選用） | Select | 商品所屬旅伴的名稱 |
| `商品類型` | Text | 商品分類文字 |
| `商店類型` | Select | 商店分類 |
| `購買商店` | Text | 預計購買地點 |
| `商品說明` | Text | 品牌、規格或備註 |
| `是否要買` | Checkbox | 是否列入清單 |

</details>

## 選用：啟用網站的「行李清單」

行李清單提供出發前的共用物品範本；所有旅伴讀取同一張 Notion 資料庫，但各自在自己的瀏覽器勾選，不會回寫 Notion，也不會同步給其他人。

1. 在自己的範本中以完整頁面開啟 **行李清單**。若使用舊範本，請依下表建立資料庫，每列填一項物品。
2. 將原本的 Notion Integration 加入這張資料庫的 **Connections**，繼續使用既有的 `NOTION_TOKEN` 和唯讀權限。
3. 複製這張資料庫的 Database ID。
4. 到 Netlify 的 **Project configuration → Environment variables**，新增 **`NOTION_PACKINGLIST_DATABASE_ID`**，值填入該 ID。若可選擇 scope，須包含 **Functions**；不要改成 `VITE_` 前綴，也不需要新的 Token。
5. 重新部署後，開啟網站的「行李」（`/packing`）確認內容。新版範本有 8 件物品，可試著勾選護照、將相機設為「這次不帶」，再從略過項目放回。未設定此變數 時會顯示尚未啟用，不影響行程或購物清單。

| 欄位名稱 | Notion 型別 | 必要性與用途 |
| --- | --- | --- |
| `名稱` | Title（標題） | 必填；物品名稱，例如護照、換洗衣物、手機充電器 |
| `分類` | Select（選取） | 選用；例如證件、衣物、盥洗用品、電子用品，未填歸入其他用品 |
| `備註` | Text（文字） | 選用；例如衣物數量或提醒，直接顯示在名稱下方 |
| `排序` | Number（數字） | 選用；數字小的優先，空白置後，同序依名稱排序；分類依首個物品出現順序排列 |

不需要建立「已帶」或「略過」checkbox 欄位。網站會讀取所有資料列，請只在資料庫保留適合共用的物品名稱與提醒。

### 行李勾選與這次不帶

- 點物品名稱、備註或 checkbox，表示已放入行李；再次點擊可取消。已勾選的項目留在原分類，方便檢查。
- 手機左滑物品會顯示 **這次不帶**；須再點按鈕才略過，滑到底不會直接執行。右滑或點其他位置會收回，同時僅展開一項。
- 可改用 **調整清單 → 這次不帶 → 完成調整**，不必使用手勢；電腦直接顯示這次不帶按鈕，支援鍵盤操作。
- 略過後可在短暫出現的 **復原** 按鈕撤銷，或展開下方 **略過項目 → 放回清單**。放回後是未勾選狀態；略過項目不計入需要打包的總數。
- 下一趟旅行可用 **清單設定 → 重設行李勾選**。確認後只清除行李勾選，保留略過項目、購物進度與離線下載。
- 狀態以 Notion 頁面 ID 保存在此瀏覽器；改物品名稱、更新清單或離線下載不會重設。不同裝置、瀏覽器與網址不會同步，清除網站資料或結束無痕瀏覽可能使狀態消失。
- 行李清單沿用切換頁面時的快取、手機下拉更新及電腦更新按鈕。更新失敗保留上次資料，手動更新不會改寫離線下載。
- 已啟用的行李項目會隨離線版本保存；斷網後仍可勾選、略過、放回及重設。舊離線版本仍可查看原有行程與購物資料，需連網更新離線版本才會包含行李清單。清除離線下載不會清除行李進度。

## 之後如何更新內容

網站頁首及瀏覽器分頁標題會自動顯示「行程規劃」資料庫的直屬上層頁面名稱，例如 **2027/02仙台行!**，行程、購物與行李頁共用同一名稱。修改 Notion 頁面名稱後，重新整理網站或重試線上資料即可更新，不需要新增環境變數。

這是選用功能：若依第 4 步只授權行程資料庫，想顯示自訂名稱時，請另外將同一個 Notion 連線加入上層旅程頁面。整合必須能讀取該頁，網站才能取得名稱；加入前請確認該頁的內容與子頁面都適合授權給這個整合。上層頁面無權限、沒有名稱或讀取失敗時，網站會沿用 **旅途之間**，行程與購物清單仍可使用。

旅程名稱也會隨離線版本一起保存。舊版離線資料仍可使用，重新下載後才會包含名稱；離線顯示的是最後保存的名稱。

網站成功後，日常使用不需要再操作 GitHub 或 Netlify：

- 新增、刪除或修改行程：直接編輯 Notion 的 **行程規劃**
- 新增、修改商品或決定是否列入清單：編輯 Notion 的 **購買清單**，並勾選 `是否要買`。
- 標記已購買／未購買：直接在網站勾選，進度只保存在目前瀏覽器，不會回寫 Notion，也不需要登入。
- 新增物品或調整打包順序：編輯 Notion 的 **行李清單**。
- 切到 **連線使用** 後，重新整理網站即可讀取更新。若要離線查看新內容，請再按 **更新離線版本**。

購物頁可切換 **未購買／已購買／全部**，並搭配商店類型篩選。商品說明直接顯示，點商品名稱可開啟 Google 圖片搜尋（需要網路）；購買勾選獨立操作。Notion 的舊 `已購買` 欄位已不再讀取，可保留或自行移除；商品只要勾選 `是否要買` 就會列入網站。

多人共編時，可在 **擁有者** 欄位為每項商品選擇旅伴名稱。網站會從已列入清單的商品收集名稱；只要清單有商品，就會在商店類型右側顯示按鈕外觀的 **擁有者** 下拉選單，只有一位擁有者也可選擇。第一次預設 **全部**，之後會在目前瀏覽器記住選擇，包含「全部」；選擇名稱時只顯示該人的商品，未填擁有者的商品可在「全部」查看。擁有者、商店類型與購買狀態可搭配篩選，數量依目前篩選計算。

若清單有商品但都未填擁有者，選單只顯示「全部」；清單沒有商品時不顯示擁有者選單。只有一個名稱時仍可選擇並篩選；記住的名稱已不存在時，網站會顯示全部商品。這不會清除原本記住的選擇；名稱重新出現時仍可沿用。離線也可使用擁有者篩選；舊版下載沒有此欄位，請先更新離線版本。選擇只保存在目前裝置的瀏覽器，不會同步給旅伴，保存失敗時會顯示提示。

購買進度依商品的 Notion 頁面 ID 保存，重新整理、修改商品名稱、更新線上資料與重新下載離線版本都不會重設。不同裝置、瀏覽器與網址各有自己的進度，不會自動同步；清除瀏覽器的網站資料或結束無痕瀏覽可能使進度消失。保存失敗時網站會顯示提示。

需要重新開始時，可在購物頁展開 **清單設定 → 重設購買進度**，確認後將此瀏覽器的整份清單恢復為未購買，不受擁有者或商店篩選影響。這不會刪除商品、修改 Notion、清除離線下載或重設擁有者選擇。

## 已經部署的人，如何更新網站功能

這一節適合已經完成部署、想取得新版功能的人。只要更新自己 GitHub 裡的程式碼，Netlify 就會自動重新部署；原本的網站網址、Notion 資料與 Netlify 環境變數都可以沿用，不需要重新建立網站。

請使用電腦操作，登入自己的 GitHub，開啟當初部署時建立的專案，名稱通常是 `notion-travel`。左上角應顯示 **自己的帳號／專案名稱**，不要在原作者的專案頁面上傳。

### 有看到「Sync fork」按鈕

1. 在自己的 GitHub 專案頁面，確認左上方分支是 **main**。
2. 按 **Sync fork → Update branch**。
3. 更新完成後，依下方「確認網站更新成功」檢查 Netlify。

如果 GitHub 顯示合併衝突，先不要強制覆蓋，請找熟悉程式的人協助。參考：[GitHub 同步 Fork 說明](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/syncing-a-fork)。

### 沒有「Sync fork」按鈕：下載後上傳更新

當初使用 **Deploy to Netlify** 按鈕的人，可能建立的是獨立副本，沒有 Sync fork 是正常的。目前的離線功能與版面更新，可以直接用以下方式更新 `frontend` 與 `netlify` 兩個資料夾。

> [!IMPORTANT]
> 這個方式適合沒有自行客製程式的使用者。如果你曾修改畫面或功能，先不要直接覆蓋，以免蓋掉自己的修改。未來版本若要求刪除舊檔案或更新其他設定，請另外依照該版本的更新說明操作。

1. 按 **[下載最新版 ZIP](https://github.com/roy55688/notion-travel/archive/refs/heads/main.zip)**。
2. 將下載的 ZIP **解壓縮**。Windows 可以在 ZIP 上按右鍵，選擇 **解壓縮全部**。
3. 開啟解壓縮後的 `notion-travel-main` 資料夾，找到 **frontend** 和 **netlify** 兩個資料夾。
4. 回到 **自己 GitHub 的專案首頁**，確認分支是 **main**，且目前檔案列表可以看到 `README.md`、`frontend` 與 `netlify`。
5. 按檔案列表右上方的 **Add file → Upload files**。
6. 把解壓縮得到的 **frontend** 和 **netlify** 兩個資料夾，一起拖到上傳區域，等待全部檔案上傳完成。
7. 在下方的提交說明填入「更新旅遊網站功能」。
8. 選擇 **Commit directly to the main branch**，再按 **Commit changes**。

> [!CAUTION]
> 請拖入 `frontend` 和 `netlify` 兩個資料夾本身。不要上傳 ZIP，也不要拖入外層的 `notion-travel-main` 資料夾，否則新版會被放在錯誤的位置。

不需要上傳 `.env`、填入 Token，或修改 Netlify 的環境變數。參考：[GitHub 網頁上傳檔案與資料夾](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)。

### 確認網站更新成功

1. 登入 Netlify，開啟原本的網站專案。
2. 進入 **Deploys**，通常會自動出現一筆新的部署；等待顯示 **Published** 或部署成功。
3. 開啟原本的網站網址並重新整理。
4. 滑到頁面最下方，確認能看到 **資料與離線設定**；展開後可以看到 **儲存供離線使用** 或 **更新離線版本**。
5. 如果更新後仍要使用離線功能，請在實際帶出門的手機上重新保存離線版本。

如果 GitHub 顯示沒有檔案變更，可能已經是最新版本，不一定會產生新部署。若 Netlify 顯示部署失敗或等待核准，請保留畫面上的錯誤訊息，交由網站維護者協助確認。

只在 Netlify 按重新部署，會重新建置自己 GitHub 目前的版本，不會自動把原作者的新程式碼同步過來。參考：[Netlify Git 自動部署](https://docs.netlify.com/deploy/create-deploys/#deploy-with-git)。

## 常見問題

### 行程筆記可以顯示哪些 Notion 內容？

點選「行程」中的項目即可閱讀筆記。支援文字樣式與連結、三級標題、項目及編號清單、唯讀待辦、分隔線、引用、提示區塊、書籤、圖片、一般表格、收合清單及可收合標題。手機上可左右滑動寬表格。內嵌資料庫、子頁面和影片等未支援的區塊請在 Notion 中查看。

連線時，表格和一般巢狀內容會自動載入。收合區塊首次展開才會讀取，之後可重用同一版筆記的快取。**收合不會隱藏敏感資料**，知道網站網址的人也能展開及下載。

保存離線版本時會一併下載收合區塊與內層圖片。舊版下載仍可閱讀，請連線重新保存以取得新增的格式。每篇最多保存 5,000 個區塊，支援往下讀取 12 層子內容。超過限制或下載失敗時會保留上一次成功的版本。外部連結仍需網路才能開啟。

### 出發前保存離線版本

1. 使用有網路的一般瀏覽模式開啟網站，點擊左上角的品牌與資料狀態，或滑到頁面最下方，展開 **資料與離線設定**，再按 **儲存供離線使用**。
2. 保持頁面開啟，等待顯示 **離線版本已保存** 及保存時間。可選擇將網站加入手機主畫面，方便再次開啟。
3. 開啟飛航模式，再重新開啟網站，確認可以切換日期、展開筆記及查看圖片及已啟用的購物、行李清單。
4. Notion 內容變更後，在有網路時按 **更新離線版本**，完成後才會取代先前保存的內容。下載失敗會保留上一份完整版本。
5. 不需要保存時，按 **清除離線資料**。這只清除目前裝置的下載內容，不會修改 Notion。

更新或清除離線版本後，其他已開啟的網站分頁請重新整理，避免繼續顯示先前版本。

左上角品牌下方的小標記顯示目前資料來源：**線上資料**、**離線版本** 或 **讀取失敗**，不代表手機是否有網路。點擊品牌與狀態標記，會展開並定位到頁尾的 **資料與離線設定**，可選擇 **連線使用**（預設）或 **離線使用**，設定只記在目前瀏覽器。離線模式需先保存離線版本；選擇後會直接讀取保存的網頁、行程、筆記圖片及已啟用的購物與行李清單，重新開啟網站或網路恢復時也會維持離線模式，直到手動切回連線使用。保存時間、**更新離線版本** 與 **清除離線資料** 均集中於同一區，清除離線資料會恢復連線模式。

連線模式仍會優先查詢線上資料，不會因為已有離線版本就跳過查詢。斷網且已有下載時，網站會顯示離線版本及保存時間；如果 API 發生錯誤，則提供 **查看已保存版本** 與 **重試線上資料**。連線模式下網路恢復時會重新查詢；訊號不穩時也可直接切換為離線使用，避免繼續等待。

行程日期列只顯示實際有行程的日期。開啟時優先採用網址指定的有效日期，其餘依裝置當地日期選取：旅程開始前顯示第一天、結束後顯示最後一天、旅途中顯示當天；若當天沒有行程則選下一個有行程的日期。自動或手動選取的日期方塊會盡量置中，靠近頭尾時捲到對應邊界。

手機版上方以旅程日期範圍、實際行程日數與行程總數呈現概覽。有資料時才顯示 **待確認預約** 與 **未排日期** 入口：

- **待確認預約** 只收集 Notion `票券預定` 為 `未預定` 的行程，依日期與同日順序排列，沒有日期的項目置後。點選清單項目會切換到對應日期、定位並短暫標示行程；這個入口不會在網站勾選完成或回寫 Notion，完成預約後仍請更新 Notion 並重新讀取網站。
- **未排日期** 將原本日期列中的「未分類」移到獨立入口，沒有填日期或日期無效的行程都能在這裡查看筆記與地圖；可返回先前選取的日期。入口數字可能與待確認預約重疊，不另加總為待辦數。

這兩個入口在離線版本中也可使用，內容以最後保存的資料為準；過去日期仍標為未預定的項目不會自動當成完成。

離線版本包含所有日期的行程、網站支援的筆記內容與圖片，以及已啟用的購物與行李清單。下載完成後，離線也可篩選商品、查看說明、勾選已購買／未購買及重設購買進度；每次勾選會立即保存在目前瀏覽器，不需要重新下載。**清除離線資料不會清除購買進度**，重設進度請使用購物頁的獨立功能。

離線版本不包含網站原本不支援的 Notion 區塊、外部地圖、導航或其他連結內容，也不支援修改商品內容或回寫 Notion。圖片必須下載成功才能顯示保存完成。若先前已保存舊版離線清單，請連線後更新一次離線版本，取得新版的完整商品清單。

下載只保存在目前裝置、瀏覽器及網站網址中。請在實際要帶出門的裝置下載；無痕模式、清除網站資料或瀏覽器回收儲存空間，都可能讓下載失效。Notion 已刪除的內容仍可能存在先前下載版本中，請更新或清除離線資料。

### 網站顯示讀取失敗或沒有行程

依序檢查：

1. Netlify 的環境變數名稱是否完全一致，沒有多餘空格。
2. `NOTION_DATABASE_ID` 是否來自 **行程規劃**，而且沒有包含 `?v=` 後面的內容。
3. **行程規劃**資料庫的 Connections 是否已加入 `Notion Travel`。
4. Token 是否仍然有效。
5. 修改環境變數後，是否重新部署網站。

可在 Netlify 的 **Deploys** 中開啟最近一次部署，查看錯誤訊息。

### 網站有開啟，但看不到某一筆行程

- 確認該筆資料仍在 **行程規劃**資料庫內。
- 確認 `Name` 有填寫。若 `Time` 留空或日期無效，請到 **未排日期** 查看。
- 確認 `Time` 的型別仍是 Date。
- 重新整理網站後再檢查。

### 購物或行李顯示「尚未啟用」

兩項功能都可獨立啟用。請確認已設定對應的 `NOTION_SHOPPINGLIST_DATABASE_ID` 或 `NOTION_PACKINGLIST_DATABASE_ID`，並在設定後重新部署。

### 購買清單已設定，但仍然沒有資料

- 確認至少有一筆商品勾選 `是否要買`，將購買狀態與擁有者切回「全部」，商店選「全部商店類型」。
- 確認 **購買清單**資料庫的 Connections 已加入 `Notion Travel`。
- 確認 `NOTION_SHOPPINGLIST_DATABASE_ID` 沒有貼錯。
- 確認環境變數新增後已重新部署。
- 確認 Notion 欄位名稱與型別沒有被修改。

### 修改 Notion 後，網站沒有立刻更新

先點左上角的資料狀態，切到 **連線使用** 再重新整理。確認線上內容正確後，按 **更新離線版本**。若線上仍是舊內容，請稍候再試，或檢查 Netlify Functions 的記錄。

### Token 不小心公開了

立即回到 Notion Integration 的 **Configuration** 重新產生 Token，再把新 Token 更新到 Netlify 並重新部署。不要只刪除公開文字，因為舊 Token 可能已經被複製。

## 資料如何運作

完成前面的實作後，如果想了解各服務之間的關係，可以參考這張圖：

```mermaid
flowchart LR
    A["Notion 行程規劃"] --> B["Netlify Functions 讀取資料"]
    F["Notion 購買清單（選用）"] -.-> B
    G["Notion 行李清單（選用）"] -.-> B
    B --> C["旅遊網站"]
    D["GitHub 程式碼"] --> E["Netlify 建置與部署"]
    E --> C
```

## 進階使用

### 情境一：Fork 後用 Codex 或 Claude Code 客製網站

這個流程適合想保留自己的程式碼版本、讓 AI 協助修改，並在每次更新 GitHub 後由 Netlify 自動部署的人。

#### A. Fork 並連接 Netlify

1. 在 GitHub 開啟本專案，按右上角 **Fork**。
2. 選擇自己的帳號並建立 Fork。
3. 登入 Netlify，選擇 **Add new project → Import an existing project**。
4. 選擇 GitHub，授權 Netlify 讀取你的 Fork。
5. 選擇 `notion-travel` Repository。
6. 建置設定會由專案內的 `netlify.toml` 自動提供，通常不需要修改。
7. 加入 `NOTION_TOKEN` 與 `NOTION_DATABASE_ID`；依需要另加購物用的 `NOTION_SHOPPINGLIST_DATABASE_ID` 或行李用的 `NOTION_PACKINGLIST_DATABASE_ID`。
8. 開始部署並確認網站能顯示 Notion 的展示行程。

#### B. 把程式碼下載到電腦

先安裝 Git，再在 PowerShell 或 Terminal 執行。請把 `YOUR-USERNAME` 換成自己的 GitHub 使用者名稱：

```powershell
git clone https://github.com/YOUR-USERNAME/notion-travel.git
cd notion-travel
git switch -c codex/my-change
```

第一次使用 `git clone`；之後要取得 GitHub 上的新版本，在專案資料夾執行 `git pull` 即可。

#### C. 交給 AI 協助修改

- **Codex**：在 Codex App 選擇這個資料夾，或在專案資料夾執行 `codex`。可先閱讀 [Codex CLI 官方入門說明](https://learn.chatgpt.com/docs/codex/cli)。
- **Claude Code**：依照 [Claude Code 官方安裝說明](https://code.claude.com/docs/en/getting-started)安裝，再於專案資料夾執行 `claude`。

請清楚描述想改的畫面或功能，並要求 AI 在修改後執行測試。AI 完成後，不要直接上線；先檢查：

```powershell
git status
git diff
```

確認內容符合預期後，再提交到自己的分支：

```powershell
git add <修改過的檔案>
git commit -m "說明這次修改"
git push -u origin codex/my-change
```

> [!CAUTION]
> 不要把 `.env`、Notion Token 或任何密碼交給 AI 寫進程式碼。Token 只應存在本機 `.env` 或 Netlify 環境變數中。

#### D. 用 Deploy Preview 確認後再上線

1. 在 GitHub 用剛推送的分支建立 Pull Request。
2. Netlify 會為 Pull Request 建立一個 Deploy Preview 網址。
3. 開啟 Preview，實際檢查手機與電腦版畫面。
4. 確認無誤後，合併 Pull Request 到 `main`。
5. Netlify 偵測到 `main` 更新後，會自動部署正式網站。

如果原專案之後有更新，可在 GitHub Fork 頁面使用 **Sync fork**。若你已修改同一批檔案，可能需要先處理合併衝突。

參考：[GitHub Fork 官方說明](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo?tool=webui)、[Netlify Deploy Previews](https://docs.netlify.com/deploy/deploy-types/deploy-previews/)。

### 情境二：在本機開發與測試

<details>
<summary>展開本機開發流程</summary>

#### 環境需求

- Node.js 20.19 以上，或 22.12 以上
- Netlify CLI

#### 建立本機環境變數

在專案根目錄執行：

```powershell
Copy-Item .env.example .env
```

編輯 `.env`：

```dotenv
NOTION_TOKEN=你的_Notion_Integration_Token
NOTION_DATABASE_ID=行程規劃_Database_ID
NOTION_SHOPPINGLIST_DATABASE_ID=購買清單_Database_ID
NOTION_PACKINGLIST_DATABASE_ID=行李清單_Database_ID
```

`NOTION_SHOPPINGLIST_DATABASE_ID` 與 `NOTION_PACKINGLIST_DATABASE_ID` 都是選用項目，不使用對應清單時可以留空。

#### 安裝並啟動

```powershell
npm install --prefix frontend
npx netlify-cli dev
```

Netlify Dev 會讀取根目錄的 `.env`，並同時啟動前端與 Functions。

#### 執行檢查

```powershell
npm test --prefix frontend
npm run lint --prefix frontend
npm run build --prefix frontend
node --test --test-isolation=none netlify/tests/*.test.js
```

行李功能測試：先完成正式建置並提供 Playwright，再執行 `node frontend/checks/packing.cjs`。使用本機模擬 API，涵蓋手機真實觸控事件、左右滑動、捲動與下拉更新、勾選與略過、本機隔離、儲存失敗、離線與舊下載相容，以及 320–1440px 的版面。截圖預設存入系統暫存資料夾；不讀取真實 Notion。

行程筆記測試：完成建置並提供 Playwright 與 Chromium 後，先執行 `npm run preview --prefix frontend -- --host 127.0.0.1 --port 5173 --strictPort`，再於另一個終端機執行 `node frontend/checks/noteBlocks.cjs`，檢查表格、收合區塊載入與快取。

清單快取與更新：同一次開啟網站期間，行程、購物與行李清單在切換頁面時會沿用快取；重新整理網站會重新取得資料。三個頁面都支援在頁面頂端下拉、放開後更新；購物清單以擁有者選單取代更新按鈕，行程更新按鈕僅顯示於電腦版。更新失敗保留上次資料，手動更新清單不會改寫已下載的離線版本。

快取與下拉更新測試：先完成正式建置並提供 Playwright，再執行 `node frontend/checks/listRefresh.cjs`。使用本機 Edge 與模擬 API，涵蓋切換不重抓、手機觸控、桌面按鈕、更新失敗、請求合併與離線模式；截圖存入系統暫存資料夾。

離線功能的瀏覽器回歸測試位於 `frontend/checks/offline.cjs`，沿用 `frontend/checks/tripAccordion.cjs` 的 Playwright 執行方式。先完成正式建置，並在測試環境提供 Playwright，再執行 `node frontend/checks/offline.cjs`；測試會自行啟動本機模擬服務，不需要 Notion Token，也不會存取真實行程資料。

日期選取與捲動的瀏覽器回歸測試位於 `frontend/checks/dateTabs.cjs`。先啟動本機 Vite（`http://127.0.0.1:5173`），再執行 `node frontend/checks/dateTabs.cjs`；涵蓋旅程前後、日期間隔、網址指定日期、自動與手動置中、頭尾邊界及視窗尺寸變更，使用模擬行程資料。

旅程標題測試：先完成正式建置，並在測試環境提供 Playwright，再執行 `node frontend/checks/tripTitle.cjs`。預設使用本機 Edge，也可用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指定瀏覽器；涵蓋手機與桌面、切換頁面、名稱更新、離線保存、舊版離線資料與無權限時的預設標題。測試使用模擬資料，不需要 Notion Token，截圖預設存入系統暫存資料夾。

擁有者篩選測試：同樣先完成建置並提供 Playwright，再執行 `node frontend/checks/shoppingOwner.cjs`。預設使用本機 Edge，涵蓋首次顯示全部、記住選擇、零個或單一名稱、組合篩選與數量、失效名稱、離線操作及儲存失敗提示。使用模擬資料，截圖預設存入系統暫存資料夾。

</details>

## 安全提醒

- 不要把 Notion Token 上傳到 GitHub。
- Notion Integration 只開啟讀取權限，並且只授權需要的資料庫。
- 網站網址預設是公開的，不要在 Notion 放敏感資料。
- 使用 AI 修改後，先檢查 `git diff`，再提交與部署。

## 官方參考資料

- [Notion：複製公開頁面](https://www.notion.com/help/duplicate-public-pages)
- [Notion：建立 Internal integration](https://developers.notion.com/guides/get-started/create-a-notion-integration)
- [Notion：Integration 權限](https://developers.notion.com/reference/capabilities)
- [Netlify：Deploy to Netlify 按鈕](https://docs.netlify.com/deploy/create-deploys/#deploy-to-netlify-button)
- [Netlify：環境變數](https://docs.netlify.com/build/environment-variables/get-started/)

## 圖像來源

PWA 圖示取自 Vincent van Gogh 於 1888 年創作的《Langlois Bridge at Arles》，使用 Wikimedia Commons 的 [`Vincent Willem van Gogh 027.jpg`](https://commons.wikimedia.org/wiki/File:Vincent_Willem_van_Gogh_027.jpg)。該檔案頁標示原畫與數位重製品均為全球 Public Domain；本專案使用的版本曾透過 Codex 裁切並調整為 192×192 與 512×512。

社群分享預覽圖 `frontend/public/og-image.png` 為本專案透過 Codex 原創製作，未使用第三方圖片素材。

## 授權

本專案採用 [MIT License](LICENSE)。
