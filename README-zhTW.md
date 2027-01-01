# 嗶一下划算嗎

[English](README.md) | 繁體中文

Android App。查悠遊卡搭乘紀錄，算出上個月通勤划不划算，並追蹤回饋領了沒。

> **非官方工具**，與悠遊卡股份有限公司及各運輸業者無關。請只查詢自己的卡片。計算結果僅供參考，使用風險由使用者自行承擔。使用前請閱讀[使用聲明](DISCLAIMER-zhTW.md)。

## 運作方式

React、Tailwind CSS、Motion 做的畫面，用 Capacitor 包成 App。手機直接連到悠遊卡官網，沒有中間伺服器；查詢流程參考 [easycard-mcp](https://github.com/MCP-tw/easycard-mcp)，驗證碼由使用者自己輸入。

- 存下的卡號、生日、名稱和上次感應的餘額，以及回饋領取紀錄，只存在 App 的私有空間，不會進 Android 雲端備份。
- 交易紀錄只留在記憶體，關掉 App 就消失。
- 手機有 NFC 的話，感應晶片悠遊卡可以讀出卡號、餘額和月票日期。這些是任何讀卡機都能讀的資料，App 不使用金鑰，也不會寫入卡片。舊款卡和多數聯名卡讀不到；搭乘紀錄一律來自官網。指令與資料格式參考 [holycard](https://github.com/PinLin/holycard) 的研究，程式碼自行撰寫。
- 開啟 App 時會向 GitHub Releases 查詢新版本。下載的 APK 會核對 GitHub 提供的 SHA-256，再交給 Android 安裝。

## 開發

需要 Node.js 24、JDK 21 和 Android SDK。

```bash
npm install
npm test
npm run dev   # 瀏覽器開發，http://localhost:5173
npm run apk   # 產生 release/easycard.apk
```

官網會暫時封鎖短時間內大量連線的 IP。反覆測試時，請用環境變數 `VITE_SITE` 把 debug 版接到自己的模擬網站；`VITE_RELEASE` 可以把更新檢查換成自己的網址。

## 發布

1. 更新 `package.json` 的 `version`，並改寫 `RELEASE_NOTES.md` 和 `RELEASE_NOTES-zhTW.md`。
2. 推送同版號的標籤，例如 `git tag v1.0.1 && git push origin v1.0.1`。

GitHub Actions 會測試、簽章並建立 Release，已安裝的 App 就會提示更新。`RELEASE_NOTES-zhTW.md` 第一個標題之前的條列，會顯示在 App 的更新卡片上。簽章金鑰放在 repository secrets：`ANDROID_KEYSTORE_BASE64`、`ANDROID_KEYSTORE_PASSWORD`。本機用 `npm run apk` 打包的是 debug 金鑰簽章，和 Release 版不能互相覆蓋安裝。

## 更新優惠規則

回饋級距與月票價格都在 `src/lib/rules.ts`，最後查證日期是 2026-12-26。標成 `confidence: 'check'` 的規則來自媒體或舊公告，畫面上會提醒使用者。

站間票價在 `src/lib/fares.json`，由 `node scripts/fares.mjs` 從交通部 [TDX](https://tdx.transportdata.tw) 開放資料產生。業者調整票價後要重新執行。

### 月票搭乘

月票搭乘在紀錄上是 0 元，所以 `src/lib/estimate.ts` 會估算每一趟的原價，依序採用：使用者選的票價、卡片的累計金額、站間票價表、以前付費的紀錄、基本票價。估算值不會進到回饋領取紀錄。

## 版權與聲明

Copyright © 2026 CH-Chang。保留所有權利。原始碼公開供檢視，並未以開源授權釋出。

- [使用聲明](DISCLAIMER-zhTW.md)：非官方聲明、資料正確性、個人資料與責任限制
- [第三方授權](public/licenses.txt)：App 內含的套件與字型，由 `npm run build` 自動更新
