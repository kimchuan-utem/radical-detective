# 偏旁侦探社 · Radical Detectives

手机上玩的小学华文偏旁故事游戏，练习 氵/冫 和 礻/衤。
A phone-camera story game for lower-primary Chinese, practising easily confused radicals.

## 怎么玩

1. 打印 [cards.pdf](cards.pdf) 的四张 A4 偏旁卡，贴在教室四角。
2. 用手机浏览器打开游戏网址，允许使用相机。
3. 选一个故事，跟着点点侦探破案。

照片只留在手机的当前页面里，不会上传，刷新或关掉页面就没有了。

## Hosting on GitHub Pages

Settings → Pages → Source: **Deploy from a branch** → Branch: `main`, folder `/ (root)` → Save.
The camera needs an https address, which GitHub Pages provides. Opening `index.html` straight from disk may block the live camera.

## Files

- `index.html`: the game
- `story.js`: all story dialogue, easy to edit (a changed line needs a new recording, otherwise the old one still plays)
- `voice/`, `voice.js`: character voices, computer-generated with [ZipVoice](https://github.com/k2-fsa/ZipVoice) from synthetic [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) reference voices, not from recordings of real people
- `world/`: 3D scenes and characters modelled in Blender, with Cycles lighting baked into the textures
- `world3d.js`: real-time 3D (walking, camera, expressions)
- `three.js`: [three.js](https://threejs.org) r180, MIT License
- `art/`: images rendered in Blender, also used when a phone cannot show 3D
- `music.mp3`: original theme tune made for this game
- `cards.pdf`: printable scan cards
- `jsqr.js`: [jsQR](https://github.com/cozmo/jsQR) 1.4.0, Apache License 2.0 (see `LICENSE-jsQR.txt`)
