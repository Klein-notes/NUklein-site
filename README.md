# 卡萊因攻略（新世界狂歡）

網站：https://klein-notes.github.io/NUklein-site/

| 位置 | 內容 |
| --- | --- |
| `*.html`、`stage/*.html`、`sitemap.xml` | 由 `tools/build-pages.mjs` 產生，不要手改 |
| `src/boards/` | 畫面，由 `tools/build-boards.mjs` 從畫布的畫板產生，不要手改 |
| `src/main.js`、`src/core/` | 網站程式 |
| `data/` | 攻略、卡片、活動、首頁公告、每頁標題和說明（`seo.json`） |
| `assets/img/` | 圖片。卡片和活動圖都有 `medium/` 縮圖，卡片另有 `thumb/` |

- 改了畫布：`node tools/build-boards.mjs <畫板資料夾>`
- 改了 `stages.json`、`seo.json`：`node tools/build-pages.mjs`
- 舊站更新了攻略資料：`node tools/sync-from-old.mjs ../NUguide-site`
