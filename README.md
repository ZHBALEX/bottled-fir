# Celebrations · 节日作品库

**[2027 新年 · Voyage](https://zhbalex.github.io/bottled-fir/new-year-2027/)** · [全部节日作品](https://zhbalex.github.io/bottled-fir/celebrations/)

新年场景共享 `vendor/three.js`，无需重复下载引擎。局部自由液面采用线性有限差分波动模型，远场采用色散波叠加，飞溅采用弹道粒子；不是完整两相流 CFD。原有圣诞场景及链接保留。

**[2026 圣诞贺卡 · Santa’s Orbit](https://zhbalex.github.io/bottled-fir/orbit/)** · [独立网页](orbit/index.html) · [制作说明](orbit/README.md)

# Christmas Jelly · 瓶中圣诞树

[初版果冻树](https://zhbalex.github.io/bottled-fir/original/) · [玻璃瓶里的果冻树](https://zhbalex.github.io/bottled-fir/glass/?tree=jelly) · [带灯白松](https://zhbalex.github.io/bottled-fir/glass/) · [清水白松](https://zhbalex.github.io/bottled-fir/glass/?tree=fir&light=clear)

## 同一株白松，四种光线和水色

点预览图进入对应的交互场景。可以用手指或鼠标划水，抓起瓶子轻甩，也可以拔出软木塞、倾斜瓶身倒水。

| 浅蓝 | 清水 | 冰川 | 暖阳 |
|:---:|:---:|:---:|:---:|
| [![浅蓝](glass/preview.jpg)](https://zhbalex.github.io/bottled-fir/glass/) | [![清水](glass/clear.jpg)](https://zhbalex.github.io/bottled-fir/glass/?light=clear) | [![冰川](glass/glacier.jpg)](https://zhbalex.github.io/bottled-fir/glass/?light=glacier) | [![暖阳](glass/sunlit.jpg)](https://zhbalex.github.io/bottled-fir/glass/?light=sunlit) |

[果冻树](glass/jelly.jpg) · [白松](glass/white-pine.jpg) · [轻甩瓶身](glass/toss.jpg) · [倾倒](glass/pour.jpg)

## 版本和离线运行

每一版都能直接双击对应的 HTML 文件，在支持 WebGL 2 的浏览器离线运行。没有 WebGL 2 时会显示静态预览。

- [original/index.html](original/index.html) 是 [首次发布](https://github.com/ZHBALEX/bottled-fir/tree/a7b733b) 的原文件，保留最初的金鱼造型和交互。
- [站点首页](https://zhbalex.github.io/bottled-fir/) 保留[加入直接拖拽的版本](https://github.com/ZHBALEX/bottled-fir/tree/dd589ff)，对应根目录的 [index.html](index.html)。
- [glass/index.html](glass/index.html) 由当前 `src/` 构建。下文介绍这个版本。

## 先试这几个动作

- 抓住瓶身拖动并松开，速度会影响抛掷距离、落地回弹和浪高。拖动背景可绕看，滚轮或双指缩放，双击恢复视角。
- 在水面上轻点或划动，波纹会从指尖传开。双指扭转可倾斜瓶身。
- **Festive** 打开挂球、星星与灯串，**White pine** 只显示松树，**Jelly** 切换到果冻树并显示树身配色。
- **Glass & water** 切换水色和环境光。链接中的 `?tree=jelly&light=clear` 等参数可直接指定初始外观。
- 点 **Bottle** 隐藏玻璃瓶、小鱼和水，单独看树。再次点击可放回。
- 点 **Swirl** 搅出旋流，点 **Drop** 抬起并放落瓶子。用 **Softness** 调节软硬。
- 向上拖出软木塞，或点 **Pull cork**，再点 **Flip over** 倒水。将软木塞拖回瓶口或点 **Recork** 封口，点 **Refill** 扶正并加满。
- 通过 **Bottle tilt** 或按住 Shift 水平拖动控制倾角。空白区域的拖动只移动相机。
- **Spin** 自动旋转，**Pause** 暂停，**Reset** 恢复默认状态。键盘快捷键为 S 搅动、D 落下、C 拔塞或封口、F 翻转、空格暂停、R 重置。

## 模型边界

树冠、挂球、软木塞、瓶壁、水面、小鱼和瓶底景观均为真实三维几何体。双通道果冻材质会采样树冠背面和内部气泡。玻璃材质通过屏幕空间采样近似折射。鱼、树和水面先渲染到纹理，再依据瓶壁曲率、水面高度和观察方向采样。近似光程会使部分角度的物体形状与真实光学存在差异。

流体计算限定在瓶子的二维纵剖面。6,792 个初始粒子与 48 × 66 的交错网格进行 FLIP/PIC 速度传递和压力投影。树冠以分布式阻力和两个弹性自由度与流体交换动量。依据粒子在各水柱里的分布重建浪形，再用 145 × 81 的高度场计算指尖涟漪与瓶壁反射。液面网格、玻璃水线和鱼的活动范围共用水面高度。飞出瓶口的水滴按重力运动。这是互动展示用的近似模型，不能预测三维破碎波或精确流量。

金鱼根据局部水流调整方向和摆尾速度，在水位下降时游向树后。水层无法容纳整条鱼或剩水不超过 18% 时隐藏，补水后返回。

## 源码

- `src/tree3d.js`、`src/habitat.js` 和 `src/bottle3d.js` 分别管理树冠及饰物、瓶内小景、玻璃瓶及水面。
- `src/materials.js` 的 `recipes` 控制四种配色，`studio` 控制树身光源反射，`gelGL` 控制果冻透射。灯串的尺寸与挂球位置在 `src/tree3d.js` 里配置。`src/bottle3d.js` 中的 `gallery`、`liquidGL` 和 `glassGL` 分别控制环境光、水色与瓶壁折射。
- `src/fluid.js` 管理水粒子和树冠受力，`src/motion.js` 控制动作和默认软硬度。
- `src/studio.js` 设置相机与分层绘制，`src/exhibit.html`、`src/exhibit.css`、`src/play.js` 控制界面和手势。
- `vendor/three.js` 是 Three.js r180 的离线构建，许可见 [MIT](vendor/three.LICENSE.txt)。

修改后用 Node.js 重新打包并执行测试，无需安装 npm 依赖。

```sh
node build.mjs
node --test test.cjs fish.test.cjs
```

如需本地 HTTP 预览，可运行 `node serve.mjs` 并访问 [本机预览](http://127.0.0.1:41764/glass/)。静态页面本身不需要后台服务。

## 参考

水波计算参考 [Matthias Müller 的高度场教程](https://matthias-research.github.io/pages/tenMinutePhysics/index.html) 和 [Evan Wallace 的 WebGL Water](https://madebyevan.com/webgl-water/) 的直接触水交互。

造型和排版依据提供的瓶子草图以及三张交互果冻作品截图。材质处理参考 [TresJS Gelatinous Cube](https://lab.tresjs.org/experiments/gelatinous-cube/) 的背面透射和 [Drei](https://github.com/pmndrs/drei) 的玻璃材质思路。界面操作也参考了 [Orca Jelly](https://threejs.cc/en/item/orca-jelly-threejs/) 的软硬度与触碰反馈。页面未引入这些示例的资源或网络依赖。
