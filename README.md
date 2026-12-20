# 手機商品卡錢包｜從零架設自己的 Cloudflare 版本

這裡提供完整程式碼與教學。每個人用自己的 Cloudflare 帳號建立一個網站、一個 D1 資料庫和一組登入密碼。作者不提供共用網址、帳號或代管服務，也不需要收到你的密碼或商品卡資料。

部署完成後，在手機開啟自己的 HTTPS 網址，即可掃描或手動新增商品卡、出示雙條碼、記錄消費、查餘額和校正紀錄。**同一個部署共用一份卡片資料**，成員名稱只用於分類。請各自部署，別把登入密碼分給其他人。

## 有 AI Agent 的話，可以請它協助部署

在 Codex、Claude Code 等能操作本機終端機的 Agent 中，開啟一個可寫入的英文路徑資料夾，直接貼上這段提示詞。Agent 會幫你取得程式，不必先執行第 2 節的指令。

```text
請幫我把這個商品卡錢包部署到我自己的 Cloudflare 帳戶：
https://github.com/Alan47495/giftcard-wallet-demo

我是第一次部署。請用繁體中文引導我，能直接執行的步驟請幫我完成。
需要我操作時，請告訴我要開哪個頁面、按什麼，以及完成後會看到什麼。

1. 檢查 Git、Node.js 24 和 npm。缺少工具時協助安裝。
   若目前已在這個專案內，沿用現有檔案。否則用 git clone 取得程式，
   不要覆蓋現有資料夾。讀取 README 第 1 至 7 節，再依我的作業系統執行。
2. 若我還沒有 Cloudflare 帳戶，請帶我註冊並驗證信箱。
   安裝套件、建置專案，使用專案內的 Wrangler，讓我親自在瀏覽器授權。
3. 核對帳戶並檢查同名 Worker 和 D1。若有多個帳戶或名稱衝突，
   先讓我選擇。不要擅自覆蓋現有服務、刪除資料或啟用付費項目。
4. 建立 D1，把資料庫 ID 寫入本機 wrangler.toml，保留 DB 綁定，
   確認目標資料庫後套用遠端 migrations。不要把本機設定推回 GitHub。
5. 暫停並告訴我專案的完整路徑，逐步引導我在自己的終端機設定
   APP_PASSWORD 和 SESSION_SECRET。不要要求我把密碼或金鑰貼到對話中。
   等我說「設定完成」後，只核對秘密名稱，不讀取或顯示秘密值。
6. 執行型別檢查、測試、建置和部署預演。若失敗，請排查並重試，
   通過後再正式部署。若需要設定 workers.dev 子網域，請引導我完成。
7. 開啟部署後的 HTTPS 網址，確認能看到登入頁，再把網址交給我。
   帶我用手機依 README 第 7 節新增測試卡、查看雙條碼、扣款並核對餘額。
   請分別列出已驗證的結果和仍需我在手機上確認的項目。
```

**需要你親自操作時**，請在瀏覽器完成帳戶驗證與授權，並在自己的終端機輸入秘密值。設定好後只需回覆「設定完成」。手機驗收時，500 元測試卡扣掉 65 元應剩 435 元，再扣 436 元應被拒絕。

## 1　註冊 Cloudflare

1. 用電腦開啟 [Cloudflare 註冊頁](https://dash.cloudflare.com/sign-up)，以自己的電子郵件註冊，按信件中的驗證連結。已有帳號可[直接登入](https://dash.cloudflare.com/)。
2. 進入自己的帳戶，開啟 **Workers & Pages**。若看到設定 workers.dev 子網域的提示，選一個尚未使用的英文名稱並確認。也可以等第一次部署時跟著提示建立。使用 workers.dev 就能取得 HTTPS 網址，不必購買網域或移轉 DNS。
3. 確認帳戶內沒有名為 giftcard 的 Worker 或 D1 資料庫。若已有同名服務，先看下方「名稱衝突」，以免改到既有資料。無須在後台先建立範例 Worker。

## 2　安裝工具並用 Git 取得程式

1. 從 [Node.js 官網](https://nodejs.org/en/download) 安裝 Node.js 24 LTS，保留 npm。安裝後重開終端機。
2. 安裝 [Git](https://git-scm.com/downloads)。安裝完成後，開啟一個可寫入、路徑全為英文的資料夾，在檔案總管網址列輸入 powershell 並按 Enter。macOS 或 Linux 請在該目錄開啟終端機。
3. 依序執行下列指令。Git 會建立 wallet 資料夾，進入後應看見 package.json 和 wrangler.toml。使用 Agent 的人可在這裡接回上方教學。

```sh
git --version
git clone https://github.com/Alan47495/giftcard-wallet-demo.git wallet
cd wallet
```

4. 下列指令以 Windows PowerShell 為例，請逐行執行，遇到錯誤先停下來。macOS 或 Linux 請在同一層開啟終端機，將 npm.cmd 和 npx.cmd 改為 npm 和 npx。

```powershell
node -v
npm.cmd -v
npm.cmd ci
npm.cmd run build
```

應看到版本號，安裝後會出現 node_modules，建置後會出現 dist。Wrangler 已包含在專案中。

## 3　授權這台電腦

```powershell
npx.cmd wrangler login
npx.cmd wrangler whoami
```

瀏覽器開啟時登入自己的帳戶，按 Allow 授權，再回終端機確認帳戶。若有多個帳戶，務必選對帳戶。必要時在 wrangler.toml 第一行加入 account_id = "自己的帳戶 ID"。

## 4　建立自己的 D1 資料庫

```powershell
npx.cmd wrangler d1 create giftcard
```

複製回傳的 database_id 或 id（UUID）。如果詢問是否自動修改設定檔，選 No，依下面步驟手動修改。用記事本開啟 wrangler.toml，找到已存在的 [[d1_databases]]，**只替換全零的 ID**，保留雙引號。不要再貼第二個區塊。

```toml
[[d1_databases]]
binding = "DB"
database_name = "giftcard"
database_id = "在這裡換成剛取得的 UUID"
migrations_dir = "migrations"
```

儲存後建立雲端資料表。確認畫面顯示自己的 giftcard 資料庫，再按 Y。

```powershell
npx.cmd wrangler d1 migrations apply giftcard --remote
```

應看到 0001_init.sql 和 0002_members.sql 成功。若遺失 ID，執行 npx.cmd wrangler d1 list 查回，不必重建。

## 5　設定兩個不同的秘密值

先設定日後用手機登入錢包的密碼。請用密碼管理器產生一組獨立的長密碼並保存，別使用 Cloudflare 登入密碼。

```powershell
npx.cmd wrangler secret put APP_PASSWORD
```

看到提示後貼上密碼、按 Enter。第一次若詢問是否建立名為 giftcard 的 Worker，確認帳戶和名稱正確後選 Y。輸入時不顯示字元是正常現象。

接著在私人終端機產生用來簽署登入狀態的隨機金鑰。請勿在分享畫面時執行。

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

複製輸出的 64 個字元，執行下一行，等提示後貼上金鑰。這串金鑰不用在手機輸入。

```powershell
npx.cmd wrangler secret put SESSION_SECRET
npx.cmd wrangler secret list
```

確認清單中有 APP_PASSWORD 與 SESSION_SECRET。兩個值都不要寫進程式碼、GitHub、截圖或報告。

## 6　測試並部署

```powershell
npm.cmd run typecheck
npm.cmd test
npx.cmd wrangler deploy --dry-run
npx.cmd wrangler deploy
```

前三行分別檢查型別、執行測試和預演部署。最後一行才會上傳程式。若提示建立 workers.dev 子網域，輸入尚未使用的名稱並完成確認。記下終端機印出的 https://giftcard.你的子網域.workers.dev 網址，以實際輸出為準。也能從 Cloudflare 的 Workers & Pages → giftcard → Settings → Domains & Routes 找到網址。

## 7　用手機驗收

1. 用手機瀏覽器開啟自己的網址，以 APP_PASSWORD 登入。首次應看到空白卡片列表。
2. 按「＋ 加卡」→「手動輸入」。上面填 DEMO-TOP-01，下面填 DEMO-BOTTOM-01，按「下一步」。面額填 500，目前餘額留空，按「儲存」。
3. 開啟卡片，確認上下兩組條碼都出現，餘額為 500 元。這兩組教學碼不能付款。
4. 按「扣款」，輸入 65 並儲存。查看「使用紀錄」，回到列表確認合計為 435 元。重新整理後應保留紀錄。
5. 試扣 436 元，應顯示餘額不足。關閉扣款視窗後，確認仍為 435 元。測完可在卡片頁刪除測試卡。
6. 要加入自己的卡，按「＋ 加卡」，允許相機權限，將卡片橫放，讓兩條條碼同時入框。確認面額及目前餘額後儲存。結帳後依收據手動記帳，若有差異，按「校正餘額」輸入收據餘額。此程式沒有串接超商交易系統。
7. iPhone 可用 Safari 的分享選單「加入主畫面」，Android 可從 Chrome 選單安裝或加入主畫面。

卡片條碼具支付用途。請只在自己的裝置使用，勿公開真卡截圖。資料會存到自己的 D1，裝置也可能保有離線快取。換裝置前請先確認待上傳筆數為零，再從設定登出。

## 8　排除問題與更新

| 遇到的問題 | 處理方式 |
|---|---|
| PowerShell 禁止執行指令碼 | 使用本頁的 npm.cmd 和 npx.cmd，無須改系統政策。 |
| 找不到 package.json 或 dist | 進入含有 package.json 的資料夾，重跑第 2 步。 |
| 測試出現 node:vm 或路徑亂碼 | 將專案移至全英文路徑，例如 C:\wallet，再執行 npm.cmd ci 和建置。 |
| 名稱衝突 | 若是自己之前架的同一份錢包，沿用原 ID。若要全新一套，把 wrangler.toml 頂端 name 與 database_name 改成新的英文名稱，指令中的 giftcard 也同步改名。保留 DB 綁定，改名後勿用寫死舊名稱的 npm run deploy。 |
| 登入失敗或尚未設定密碼 | 核對 whoami 和 secret list。忘記密碼可重跑第 5 步，同時更新 SESSION_SECRET 使舊登入失效。 |
| no such table 或 D1 找不到 | 確認 ID 不是全零、帳戶正確、binding 為 DB，重跑第 4 步的遠端 migration。 |
| 相機無法開啟 | 使用自己的 HTTPS 網址，允許瀏覽器相機權限，或選手動輸入。 |

更新時保留自己的 wrangler.toml 和 D1 ID，先備份資料，再用新版本重做第 2 步安裝與建置、套用遠端 migrations、執行第 6 步。不要重新建立資料庫。若用共用電腦操作，結束後執行 npx.cmd wrangler logout 並登出瀏覽器。

[Cloudflare D1 官方教學](https://developers.cloudflare.com/d1/get-started/) · [Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) · [workers.dev 設定](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)
