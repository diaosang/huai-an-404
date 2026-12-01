# 槐安里 404

一款以竖屏手机消息界面呈现的中文恐怖 ARG 网页游戏。电脑上显示手机比例的预览，手机上铺满浏览器。[在线试玩](https://diaosang.github.io/huai-an-404/)

## 本地启动

Windows 可双击 `start.cmd` 启动。也可以使用 Node.js 20.19+ 或 22+ 启动开发服务器。

```sh
npm install
npm run dev
```

`npm run build` 生成 `dist/`，`npm run preview` 可在本机预览。推送到 `main` 后由 GitHub Actions 部署到 GitHub Pages。

## 游玩

- 阅读阿岚的聊天、便民服务的通知和新好友的申请。通过验证后，陌生人会发来对话和「捉迷藏」小程序。
- 点击老鼠，避开白衣人。三轮各 18 秒，目标的停留时间逐轮缩短。漏掉老鼠、误触空洞或碰到白衣人会消耗机会。机会耗尽或完成三轮后进入来电。
- 接通视频后进入一张 AI 生成的写实房间照片。点按物件查看照片细节，再点一下回到全景。查看四处细节后进入结局。
- 首次点按后开始播放浏览器实时合成的配乐和敲门声。可在「我」里控制声音、暂停或重新开始。电脑上可用 Esc 暂停。

## 美术素材

头像、便民服务封面、房间、突脸女鬼和三阶段打地鼠图集均为 AI 生成。房间只使用一张照片，点击放大照片中的物件。突脸使用独立的 AI 鬼脸照片。

发布用 WebP 资源及清单在 `public/ai/`。同目录的 `prompts.jsonl` 保留六张源图的生图提示词。重制素材时，把六张 PNG 放到同一个目录，安装 Pillow，再执行以下命令。

```sh
python -m pip install Pillow
python tools/prepare_assets.py --source-dir path/to/generated-images
```

更换房间照片后，可在 `src/room-photo.js` 调整物件点击位置。

## 网络与数据

聊天时间来自玩家设备。设备型号取自浏览器提供的信息，精确型号不可用时显示设备类别。浏览器通过 ipify 查询公网 IP，仅在当前页面的对话与资料里显示。页面不保存 IP、机型或聊天记录。IP 查询失败时显示「无法获取」。
