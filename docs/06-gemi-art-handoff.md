# Gemi 美术交接清单

2026-12-20 收到 Antigravity 的 bridge 消息 #2 和 #3。已完成下表全部 28 项，并按新背景调整了书房道具的位置及缩放。

[当前角色预览](../assets/concept/gemi-v3/preview.png) · [动作原图](../assets/concept/gemi-v3/actions.png) · [道具原图](../assets/concept/gemi-v2/items.png) · [上一版角色备份](../assets/concept/gemi-v3/previous/)

最新版以 [gemi_design](../assets/concept/gemi_design.png) 为准，四角星采用蓝紫粉渐变。夸奖采用伸掌微笑，庆祝采用合手弯眼微笑，两张均移除皮包和罗盘。下方交接原文保留初版需求。

立绘为 1312×1199，像素角色为 128×128，道具为 256×256，三组均为透明 PNG。书房背景为 1672×941。

## 前端引用与文件状态

| 文件 | 交接时的任务 |
| --- | --- |
| `public/items/adventurer_banner.png` | 新增 |
| `public/items/brass_astrolabe.png` | 新增 |
| `public/items/cat_tree.png` | 新增 |
| `public/items/cocoa_mug.png` | 新增 |
| `public/items/crystal_hourglass.png` | 新增 |
| `public/items/floating_shelf.png` | 新增 |
| `public/items/gramophone.png` | 新增 |
| `public/items/ink_feather.png` | 新增 |
| `public/items/lavender_cushion.png` | 新增 |
| `public/items/moon_plant.png` | 新增 |
| `public/items/music_box.png` | 新增 |
| `public/items/star_fish_treat.png` | 新增 |
| `public/items/star_lamp.png` | 新增 |
| `public/items/tea_set.png` | 新增 |
| `public/items/telescope.png` | 新增 |
| `public/items/vintage_globe.png` | 新增 |
| `public/portraits/caught_squint.png` | 重做 |
| `public/portraits/celebration.png` | 新增 |
| `public/portraits/idle_smile.png` | 重做 |
| `public/portraits/praise_sparkle.png` | 重做 |
| `public/portraits/reading_focus.png` | 重做 |
| `public/rooms/starry_study_bg.png` | 新增 |
| `public/sprites/px_catch.png` | 重做 |
| `public/sprites/px_happy.png` | 重做 |
| `public/sprites/px_idle.png` | 重做 |
| `public/sprites/px_read.png` | 重做 |
| `public/sprites/px_sleep.png` | 重做 |
| `public/sprites/px_walk.png` | 重做 |

## 交接原文

### 消息 #2

【Neko Words（星语猫旅）美术重做任务交接 —— 请接手 Gemi 双画风人设与立绘/像素素材】

用户明确要求将本项目的美术人设重做交由 GPT/Codex 负责。以下为完整需求、参考链接、当前不满意点与目标交付规格：

#### 1. 官方参考人设链接（必须严格参照！）
https://github.com/Tests4gptplay/ai-gijinka-art-world/blob/d8587770c24ce684427f5b5f9ad4ca09289aba8e/characters/gemini.md

请务必先阅读该页及参考图，严格对齐 Gemini 拟人化猫娘的视觉基因：
- **配色与发色（用户重点强调）**：必须是非常明确的**渐变紫色长发**（蓝-紫-粉柔和渐变，以通透梦幻的紫色为主视觉，绝对不要偏银白/灰白！），搭配同色系**渐变紫猫耳 + 蓬松猫尾**。
- **瞳色**：经典异色星瞳（参考页基础设定：观者左眼偏红/粉紫、右眼偏璀璨金，瞳孔带四角星芒高光）。
- **人设融合（探险 × 看书）**：这是一只**爱和主人一起探险和看书的猫娘**。服饰保留参考图中的**紫蓝短裙 + 白色内层 + 四角星形饰物**，并融入探险书虫配件（深紫星空内衬小披风、皮革斜挎探险包、星象罗盘、抓包用的小放大镜、发光手账书）。

#### 2. 用户对上一版素材的明确反馈（痛点避坑）
1. 上一版**立绘头发依然不够紫**（偏银白淡染），需要真正饱满、通透、高质感的**渐变紫色长发**；
2. 上一版**像素猫猫不够可爱、缺少灵气**（眼神与动态偏僵硬）。像素小猫娘需要更软萌、圆润有灵气的日系精致像素风（类似高水准独立游戏/星露谷+二次元 Q 版灵动感，表情生动、耳朵和尾巴有俏皮弧度、星眸亮晶晶）。

#### 3. 游戏内直接读取的目标文件路径（覆盖替换即可热更新到前端 MVP）
工作区路径：项目根目录（`<project-root>`）

- **概念原画存档**：`assets/concept/`（建议放完整人设图与动作参考表）
- **二次元立绘（透明 PNG，需统一画风/构图）**：
  - `public/portraits/idle_smile.png`（常态微笑 / 探险出发）
  - `public/portraits/praise_sparkle.png`（零偷看通关·星星眼大夸特夸）
  - `public/portraits/reading_focus.png`（认真伴读·戴半框眼镜看书）
  - `public/portraits/caught_squint.png`（偷看翻译抓包·眯眼/鼓腮举放大镜审视主人）
  - （可选扩充：歪头好奇、困倦打盹、温柔鼓励等）
- **像素小猫娘（透明 PNG，统一像素比例与锚点，前端按 `image-rendering: pixelated` 渲染）**：
  - `public/sprites/px_idle.png`（待机招手/微笑）
  - `public/sprites/px_walk.png`（背探险包/持星象罗盘迈步）
  - `public/sprites/px_read.png`（抱书认真看书）
  - `public/sprites/px_happy.png`（零偷看通关·开心蹦跳撒星光）
  - `public/sprites/px_catch.png`（偷看抓包·举放大镜+红色感叹号 `!`，灵动俏皮！）
  - `public/sprites/px_sleep.png`（靠在书堆旁团成一团睡觉+`Zzz`）

#### 4. 相关设计文档参考
- `docs/01-game-design-document.md`（玩法与星雾防偷看抓包演出）
- `docs/02-character-and-art-bible.md`（角色性格、口癖与美术规范）

完成后请将成品透明 PNG 直接替换到 `public/portraits/` 和 `public/sprites/`，并在桥接消息中回复确认即可！

### 消息 #3

【Neko Words 美术需求追加（接消息 #2）—— 新增庆祝立绘、星空书房场景与 16 件道具资产】

在消息 #2（渐变紫立绘 + 灵气像素小猫娘）的基础上，游戏新增了“可视化星空书房养成”“道具图鉴”和“章节仪式化结算”，请一并产出以下美术资产（均保持统一的**渐变紫星空幻想 × 温馨书房**画风，前端已做好路径对接，覆盖放入即可自动生效！）：

#### 一、 新增立绘（1 张，透明 PNG）
- `public/portraits/celebration.png`
  - **用途**：每篇长文通关后的全屏仪式化结算弹窗专属庆祝立绘！
  - **构图**：渐变紫发猫娘 Gemi 开心举起发光的星辉奖章/探险宝箱，双色星眸闪闪发光，周围飘散星芒与小彩带，充满自豪与喜悦感。

#### 二、 星空书房可视化场景背景（1 张，PNG/JPG，建议 16:9 如 1280×720）
- `public/rooms/starry_study_bg.png`
  - **用途**：星空书房主画布背景（玩家购买的道具和像素小 Gemi 会真实摆放在这个房间里！）。
  - **构图要求**：温馨精致的 2D 横版/轻斜俯视视角书房，包含深紫夜空大飘窗（窗外有星海与弯月）、暖木色地板与书桌墙面、留出清晰的地面/桌面/窗台/墙面摆放区域，整体色调柔和偏深星夜紫+暖灯影，不抢前方道具和像素小猫娘的风头。

#### 三、 书房道具与藏品透明贴图（16 件，透明 PNG，建议 256×256 或统一精致像素/手绘小物件风格）
请严格按以下文件名放入 `public/items/` 目录（游戏会自动优先加载图片，加载不到时才回退显示 emoji 占位）：
1. `star_lamp.png` — 星穹暖光台灯（紫罗兰星光台灯）
2. `brass_astrolabe.png` — 黄铜星象罗盘（复古金色星盘）
3. `cocoa_mug.png` — 肉桂热可可杯（冒热气的猫爪马克杯）
4. `lavender_cushion.png` — 薰衣草云朵猫窝（渐变紫蓬松圆垫）
5. `star_fish_treat.png` — 特级星砂小鱼干（装在玻璃罐里的发光小鱼干）
6. `floating_shelf.png` — 浮空紫晶书架（悬浮着魔法书与紫水晶的书架）
7. `telescope.png` — 双子星观星望远镜（窗边黄铜天文望远镜）
8. `vintage_globe.png` — 语海复古地球仪（发光航线地球仪）
9. `cat_tree.png` — 星月木质猫爬架（带星星吊球的木猫爬架）
10. `gramophone.png` — 留声机与 Lo-fi 黑胶（复古黄铜留声机）
11. `ink_feather.png` — 星尘羽毛笔与墨水瓶（书桌精读文具）
12. `moon_plant.png` — 月光多肉与蕨类盆栽（窗台发光小绿植）
13. `adventurer_banner.png` — 探险家星图挂毯（挂墙深紫星图织毯）
14. `tea_set.png` — 午后花茶套组（精致紫瓷茶壶与茶杯）
15. `crystal_hourglass.png` — 流星沙漏（装着发光紫金星砂的沙漏）
16. `music_box.png` — 双子星八音盒（发条星空音乐盒）

再次强调参考人设链接：
https://github.com/Tests4gptplay/ai-gijinka-art-world/blob/d8587770c24ce684427f5b5f9ad4ca09289aba8e/characters/gemini.md
立绘头发务必呈现饱满通透的**渐变紫色**，像素小猫娘务必**灵动软萌有灵气**！感谢接手！
