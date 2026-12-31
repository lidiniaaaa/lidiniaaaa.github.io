# 插画目录

**八张插画 + 一张照片已内置**，无需额外准备。每张插画有两个版本：

| 场景 | PNG 存档版（1600px） | WebP 页面版（1920px） |
| --- | --- | --- |
| 生日信封（第一面） | `00-envelope.png` | `00-envelope.webp` |
| 时间列车车票（第二面） | `00-ticket.png` | `00-ticket.webp` |
| 孤挺花田初遇 | `01-flower.png` | `01-flower.webp` |
| 实验室晚餐 | `02-lab.png` | `02-lab.webp` |
| 雪夜列车 | `03-train.png` | `03-train.webp` |
| 唱片店扫雪 | `04-record.png` | `04-record.webp` |
| 广州白云山 | `05-baiyun.png` | `05-baiyun.webp` |
| 三根火柴 | `06-match.png` | `06-match.webp` |
| 海洋蛋糕与许愿（终章背景） | `07-ocean.png` | `07-ocean.webp` |

| 照片 | 用途 |
| --- | --- |
| `08-photo.jpg` | 终章「保存生日回忆」弹出的生日贺卡里的照片（1400×1775） |

* 页面默认加载 **WebP**（体积约为 PNG 的 1/8），可在 `config.js` 的 `imageFormat` 切换。
* 想换成自己的插画：按同名覆盖即可；建议 16:9 横幅、人物与关键道具居中。
* 换照片：直接覆盖 `08-photo.jpg`，贺卡会自动用新照片重新合成。
* 换图后到 `config.js` 的 `hotspots` / `objPos` 微调交互热点与取景。
* 没有图片时页面会显示 painterly 兜底背景 + 站点名 + 重试按钮，不会出现裂图。
* `PROMPTS.md` 记录了每张图的生成提示词，方便重绘或扩展同风格画面。