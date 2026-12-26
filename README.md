# 嗶一下划算嗎

查悠遊卡搭乘紀錄，算出上個月通勤划不划算，並追蹤回饋領了沒。

> 非官方工具，與悠遊卡股份有限公司無關。請只查詢自己的卡片。

## 架構

| 部分 | 位置 | 說明 |
|---|---|---|
| 前端 | `src/`，Cloudflare Pages `easycard-web` | React、Tailwind CSS、Motion。解析與試算都在瀏覽器執行 |
| 查詢中繼 | `relay/`，Cloudflare Worker `easycard-api` | 悠遊卡網站沒有開放 CORS，所以需要轉送。不儲存、不記錄任何資料 |

查詢流程參考 [easycard-mcp](https://github.com/MCP-tw/easycard-mcp)。有兩個限制要注意：

- 悠遊卡網站會拒絕台灣以外的 Cloudflare 連線，`relay/wrangler.toml` 的 `placement` 不能拿掉。
- 驗證碼 token 綁定來源 IP，而 Cloudflare 的出口 IP 會變動，所以前端遇到 `token` 錯誤會自動重送。

瀏覽器只會保存設定，以及回饋的月份、金額、卡號末四碼。

## 開發與部署

```bash
npm install
npm run dev           # http://localhost:5173，已內建查詢中繼
npm test
npm run deploy        # 前端
npm run relay:deploy  # 查詢中繼
```

## 更新優惠規則

回饋級距與月票價格都在 `src/lib/rules.ts`，最後查證日期是 2026-12-26。標成 `confidence: 'check'` 的規則來自媒體或舊公告，畫面上會提醒使用者。
