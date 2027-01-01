# Art pipeline

The painted art in `web/assets/` was made with the Gemini image model (`gemini-3-pro-image`), using Chuck's reference illustration as the style input.

- `gen2.py out.png aspect "prompt" ref1 [ref2 ...]` generates one image (the API key comes from the environment proxy; never put it in code).
- `cut.py sheet.png N prefix [threshold]` cuts N sprites off a white (or, with a negative threshold, a solid coloured) background.
- `pack.py people|cats|rest|props1|icons1` resizes the cut sprites and writes them as WebP into `web/assets/`.

Backgrounds were repainted from screenshots of the old canvas-drawn floors so that stairs, doors, shelves and cushions stay where the game logic expects them.

## Shop 3 (貓咪室內樂園)
`tools/art/shop3/bg.sh` paints the palace-style floors (s3bg1/2/3/5/6) with gen2.py; `tools/art/shop3/spr.py` paints the s3* staff sheets and the toy_* sheet, then cut.py + pack.py cut them into webp. 5F (s3bg5) is mirrored after generation so its stairs line up with 4F.

## 喵型測驗 and 暖陽好友套裝
`web/q/art/<喵型>.webp` (1080x1350) are full-page 4:5 scenes painted with gen2.py from one in-game cat sprite (on white) plus the style reference, with the top and bottom fading into cream paper so the card text can sit there. `tools/quiz/pages.py` writes the /q/ pages and `tools/quiz/og.js` renders their share images (`web/q/og/`). The invite set (`mo11*`, `acc_clip_sun`, `acc_cat_sun`) used the same prompts as outfits3.py, then cut.py and the people sizes from pack.py (stand/walk 300 px tall, sit 228 px).

## 每日簽到
`acc_cat_clover` / `acc_clip_clover` (day-7 prizes) and `ic_sign` (phone icon) were painted with gen2.py using `acc_cat_sun` / `acc_clip_sun` / `ic_daily` on white as the style reference, cut with cut.py, then scaled to 120 px (collar) / 100 px (clip) tall like the other accessories and 144 px for the icon.

## 公告、喵喵銀行、我的紀錄
`ic_news` / `ic_bank` / `ic_record` (phone icons) were painted together in one gen2.py sheet using `ic_daily` / `ic_sign` / `ic_wallet` on white as the style reference, cropped by their tiles (white corners flood-filled to transparent) and scaled to 144 px.

## 真實店貓
`web/assets/realcat_ref.webp` is the style/pose reference sheet (橘子 and 黑豆, 5 poses each, 2× on white) that `supabase/functions/catloft-realcat-draw` sends to Gemini together with a player's cat photo. The admin page (`web/admin/realcats.js`) cuts the returned sheet into rows of 5 sprites in the browser and scales them like `pack.py cats` (walking pose 160 px wide).

## 喵喵寫真館（貓咪頭飾、拍照背景、抓拍時刻）
`acc_h_*` (cat headwear) were painted in one gen2.py sheet on white, using in-game cat sprites wearing each item as the reference, cut with cut.py (threshold 215) and scaled to 100-150 px wide. Where each one sits on each cat and pose is the `HEAD` table in `web/photo.js`. `pb_*` (photo backdrops, 900x500) are one 2x2 gen2.py sheet of empty photo corners with a stool in the middle, cropped. `mo_*` (抓拍時刻 photos, 800x470) are three 2x2 gen2.py sheets of candid cat moments painted from the cat sprites, cropped.

## 更多傢俱（fx_*）
`web/assets/fx_<id>.webp` (the 20 pieces in `DECOR`, index.html) were painted in three gen2.py sheets on white, with existing props (lamp, cattree, petbed, beanbag, plant, bookshelf) as the style reference, cut with cut.py and packed at 2.2× their scene width (`DECOR[id].w`). The cloud cat tree is mostly white, so it was painted again on a mint backdrop and cut with threshold -40 to keep its edges. Where each one stands, the floors it may go on, and the stairs and painted walls it keeps clear of are in `web/deco.js` (`STAIR_ZONES`, `PAINTED`).

## 貓咪室內樂園 歐洲風（s3eu*）
`web/assets/s3eu1/2/3/5/6.webp` repaint the palace floors (s3bg*) as a European palace with gen2.py, using each s3bg image plus the style reference and a "redecoration only, keep every structural element in place" prompt, then resized to the s3bg sizes (2880x1200, 5F 1920x1200). A shop-3 save with `decor: 'eu'` uses them (`bgName` / `S3BG` in index.html).
Staff in a European shop 3 wear `s3e<role>_0/1/2` (cook, server, cashier, feeder, sitter; server2 shares s3eserver): painted with gen2.py from each role's three s3 sprites on white plus the style reference ("same person and poses, change only the clothes to a European cafe uniform"), cut with cut.py (threshold 235) and scaled like `pack.py people` (stand 300 px tall, sit 228 px).

## 明星客人（c28-c33）
Six made-up celebrities (not real people), painted with the same prompt as `people2.py` guests, using c17's three poses on white as the reference, cut with cut.py (threshold 235) and scaled like the other guests (stand 300 px tall, sit 204 px; the child actress c32 like c11, 225 / 187 px).

## 街坊秘密基地（Stage 2，s4*）
`web/assets/s4bg1.webp` (2880x1200) repaints `s2bg1` with gen2.py into a one-floor alley shop (stairs -> alley doorway + staff-room back door, no loft, courtyard -> indoor cat corner), keeping the oven cabinet, menu board, restroom door and window in place, plus the style reference. The crew `s4<role>_0/1/2` were painted with gen2.py from `s2cook_0` on white plus the style reference (cream shirt + indigo denim apron), cut with cut.py (threshold 235) and scaled like `pack.py people`; the feeder's sitting pose was mirrored to face right.

## 過年活動（mo12、acc_*cny / fu / gold / lion）
`mo12` / `mo12m`（紅色小旗袍、紅色唐裝）used the outfits3.py prompts (manager stand/walk/sit on white as reference), cut with cut.py (threshold 235) and packed like `pack.py people`. The five New Year accessories were one gen2.py sheet on white; the collar and the bib were cropped to the pendant only (the strap is drawn by the game, `band`), the lion head was cut with threshold 250 to keep its white fur, and the lucky-cat clip was repainted once with gen2.py so its coin reads 福. Sizes: clip 100 px tall, cat pendants 90-100 px tall, cat headwear 130-140 px wide (`FIT` in photo.js).

### 過年補齊（2026-12-26）
- `fx_couplet`（貓年春聯，DECOR w 70）、`fx_nian`（年獸娃娃，DECOR w 66）：Gemini 畫在白底上，自己用 numpy 去背，寬度約 2.2 倍場景寬。
- `acc_cat_knot`（中國結項圈墜子）、`acc_clip_lantern`（紅燈籠髮夾）、`acc_scarf_cny`（紅色招財圍巾）：同一張飾品圖切出來。
- `frame_cny`（過年頭像框，中間透明），頭像本身是當下店長衣服的 `<衣服>_0` 圖裁出臉。
## Deep floors and second sitting pose (2026-12)
- `deepfloor.py` repaints each background's floor deeper (`<bg>d.webp`, world W×920, original wall pasted back above FLOOR). Prompts per background are in its CFG.
- `seatpose.py` paints each guest's other sitting pose as `c<N>_3.webp` (c1–c8 sit on a chair, the rest kneel), cut with `cut.py`.
- Both call `gen2.py`; the Gemini key comes from the environment only.

## 更多一般客人（c34-c45，2026-12-26）
So a busy shop doesn't fill up with look-alike guests (`freshLook` in index.html picks a regular who isn't inside and didn't just arrive), twelve more everyday guests were painted with the `people2.py` prompt (`COMMON` + one line per person) using c9's three poses on white as the reference, cut with cut.py (threshold 235) and scaled like c9 (stand 300 px tall, chair sit 244 px). Their kneeling pose `_3` came from `seatpose.py`.

## 地圖選店、海邊小屋、山上茶屋（s5* / s6*，2026-12-26）
- `townmap.webp`（分店地圖的小鎮地圖，900x1200）：gen2.py 以風格參考圖畫水彩小鎮俯瞰圖，再用 gen2.py 在沙灘上加一間小木屋。每家店的位置是 `SHOP_DEFS[id].pin`（地圖的比例座標）。
- `map_<id>.webp`（點地點時的風景照，960x540）：海邊小屋、山上茶屋是 gen2.py 畫的店外風景；暖陽貓閣、貓咪庭院、室內樂園、秘密基地是從各店 1F 的 `<bg>d.webp` 裁出來的。
- `s5bg1` / `s6bg1`（2880x1200）：把 `s4bg1` 墊成 21:9 交給 gen2.py「只換裝潢、結構不動」重畫，所以門、烤箱、菜單板、廁所、窗戶、貓架都在原位，沿用 `LAYOUTS[4]`。`<bg>d.webp` 用 `deepfloor.py s5bg1 s6bg1` 做。
- 員工 `s5<role>_0/1/2`、`s6<role>_0/1/2` 和當地常客 c46-c53 用 `shops56.py`（從 s4 員工 / c9 的三個姿勢畫，cut.py 235 切）。c48、c51、c52、c53 這次因為 Gemini 額度用完還沒畫，畫好後加回 GUEST_DEX。c46、c47、c49、c50 的跪坐姿勢 `_3` 暫時用椅子坐姿 `_2` 代替，之後跑 `seatpose.py <dir> c46 c47 c49 c50` 重畫。
## 店長等級頭像框（frame_leaf … frame_legend，2026-12-26）
12 frames for 店長 Lv.5/10/20/30/50/80/100/150/200/300/500/1000 (`LV_FRAMES` in index.html), each one gen2.py call with `frame_cny` as the style reference ("round avatar frame with two cat ears, <theme>, inside and background plain white, no text"). `framecut.py` makes the white transparent and lines the hole up with frame_cny's, leaving 70 px around for wings/rays; saved 372x346 webp.
## 常客故事 紀念物（2026-12-26）
`acc_cat_rbell`（小橘的舊鈴鐺）、`acc_cat_rtie`（小領帶）、`reg_book`（簽名小說）、`reg_wand`（手作逗貓棒）、`reg_draw`（小朋友的貓咪畫）: one gen2.py 16:9 sheet on white, with acc_cat_clover / acc_cat_bowtie / acc_bell / fx_couplet on white as the only reference (adding the style reference painted a whole room behind them), cut with cut.py (threshold 235). The two collar pendants were cropped below their string loops (the game draws the band) and scaled to 100 / 120 px tall; the three keepsakes to 200 px.


## 實習生小晨（helper_0/1/2，2026-12-26）
The free days 1-3 trainee (`web/starter.js`) was painted with gen2.py from `server_0/1/2` on white plus the style reference ("new person, same uniform, short bob, sun hair clip, yellow name badge"), cut with cut.py (threshold 235) and scaled like `pack.py people` (stand 300 px tall, sit 228 px).

## 食譜研發、長篇任務、閱讀、更多人物（2026-12-26）
- `c60`–`c67`（小學生 3 位、明星 2 位、街頭畫家、愛貓人士 2 位）用 `people2.py` 的 `COMMON` prompt，大人用 c9、小孩用 c11 的三個姿勢（白底）當參考，cut.py（threshold 235）切開；大人跟 c9 一樣大（站 300 px、坐 244 px），小孩跟 c11 一樣（站 225 px、坐 187 px）。跪坐 `_3` 用 `seatpose.py`。
- `ic_lab` / `ic_story` / `ic_read`（手機圖示）一張 gen2.py 圖，用 `ic_daily` / `ic_menu` / `ic_record` 當參考，cut.py 切開後縮成 144 px。
- `acc_h_tophat`（紳士小禮帽，長篇任務《神秘的貓紳士》的獎勵）用 `acc_h_crown` / `acc_h_beret` / `acc_h_straw` 當參考畫一張，cut.py 切開後寬 130 px；戴在頭上的位置是 photo.js `FIT.tophat`。
- 新菜（研發的 8 道、隱藏食譜 2 道）原本跟其他菜一樣是畫布畫的，現在有水彩圖（見下方餐點圖）（index.html `drawRollcake` … `drawRamen`），不用圖檔。

## 情人節活動（2027-02-01 ～ 02-20，web/val.js）
- 草圖：`/mnt/project-files/previews/情人節活動/草圖/`（gen2.py，水彩，咖啡／白／粉紅）。女兒和 Chuck「全部都要」。
- `mo13` / `mo14` / `mo15`（女）和 `mo13m` / `mo14m` / `mo15m`（男）：outfits3.py 的同一段 prompt，參考圖是店長站／走／坐三張貼在白底上，cut.py（threshold 235），尺寸照 `pack.py people`（站 300 px 高、坐 228 px）。
- 飾品（`acc_clip_heart` `acc_clip_choc` `acc_cat_heart` `acc_cat_cbow` `acc_cat_lace` `acc_h_heart`）、傢俱（`fx_valsofa` `fx_valbed` `fx_valtree` `fx_valtable` `fx_valwall` `fx_valfount` `fx_valarch` `fx_valcase`，寬度約 2.2 倍 `DECOR[id].w`）、代幣 `tok_choc`、送禮用的 `choc_heart` / `fx_valgift`：直接從草圖切出來（傢俱那張是米色底，cut.py threshold -30）。項圈只留墜子，帶子由遊戲畫（`band`）。
- `frame_val`（頭像框，中間白色 flood fill 成透明）和 `ic_val`（手機圖示）各畫一張，參考 `frame_cny` / `ic_sign`。
- 巧巧沒有新圖：用賓士貓的圖加「棕白貓」毛色（COATS）。

## 餐點圖（dish_*）
`web/assets/dish_<id>.webp` (every dish in `DISH_DRAW`, plus the dishes of the 食譜研發 and 情人節 branches) were painted in four gen2.py sheets of up to 12 dishes on white (4 columns), with watercolor props (co_mug, co_tea, bowl, fx_dishcab, basket, co_paw) as the style reference. The dish list and descriptions are `tools/art/dishes/items.py`; `p0.txt` is the prompt of the first sheet (the others only swap the list). `dishcut.py sheet.png N rows prefix` cuts them in reading order, then each is scaled to 200 px on its longest side. `drawDish` fits the picture into the canvas drawing's spot (30×26 at scale 1, bottom 8 below y); the canvas drawing stays as the fallback. The Valentine chocolate parfait is `dish_chocparfait`, because the 食譜研發 strawberry sundae also uses the id `parfait`.

## 廚具（ck_*）
`ck_bowl` / `ck_pan` / `ck_oven` / `ck_whisk` / `ck_spoon` (the cooking minigame's mixing bowl, frying pan, toaster oven, whisk and wooden spoon) were painted in one 3x2 sheet on white with gemini-3-pro-image through the ElevenLabs image tool (the direct Gemini key had hit its spend cap), using `dish_cocoa` as the style reference. The pan came with a second handle, which was painted out by mirroring the pan's left rim. Cut with dishcut.py and kept at cut size. `drawCook` places the bowl/pan opening and the oven window where the old drawn shapes were; the canvas shapes stay as the fallback.

## 出去玩、貓咪卡冊、設定 圖示
`ic_outing` / `ic_cards` / `ic_settings` (phone icons; until 2026-12-26 these three showed a plain letter) were painted together in one gen2.py 16:9 sheet using `ic_daily` / `ic_sign` / `ic_wallet` / `ic_game` on white as the style reference, cropped by their tiles (white corners flood-filled to transparent) and scaled to 144 px.

## 每家店的菜園（s1bg4 / s3bg4 / s4bg4 / s5bg4 / s6bg4，2027-01-01）
Every shop has a garden on floor 4 (index.html `GARDENS`), same layout as 貓咪庭院's roof, so each painting is `s2bg4` repainted with gen2.py (plus the style reference) keeping the tap and watering can on the left, the pergola and the small door on the right and an empty floor: 暖陽貓閣 wooden rooftop deck, 室內樂園 palace roof terrace, 秘密基地 back-alley yard, 海邊小屋 seaside boardwalk, 山上茶屋 tea-terrace earth yard. Resized to 2880x1200; `<name>d.webp` from `deepfloor.py` (CFG entries added, s6bg4d was run twice because the first try painted the fence twice). The floor masks `<name>dm.webp` are all black like `s2bg4dm` (gardens are not recoloured).
