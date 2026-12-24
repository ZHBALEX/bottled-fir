# Christmas Jelly · 瓶中圣诞树

**[在线体验 Christmas Jelly](https://zhbalex.github.io/bottled-fir/)**

抓住玻璃瓶，提起来松手，或者往旁边轻甩一下。用手指划过水面，观察波纹碰到瓶壁后返回。

[![瓶中圣诞树的三维渲染图](preview.jpg)](https://zhbalex.github.io/bottled-fir/)

## 离线运行

直接双击 [index.html](index.html) 即可。它包含 Three.js、模型、着色器和界面，支持断网运行。浏览器需要支持 WebGL 2，无法使用时会显示静态预览。

[瓶中树](preview.jpg) · [甩动时的浪花](docs/toss.jpg) · [单独看树](docs/tree.jpg) · [果冻树旋流](docs/swirl.jpg)

## 先试这几个动作

- 抓住瓶身拖动并松开，速度会影响抛掷距离、落地回弹和浪高。拖动背景可绕看，滚轮或双指缩放，双击恢复视角。
- 在水面上轻点或划动，波纹会从指尖传开。双指扭转可倾斜瓶身。
- **Natural fir** 显示针叶松树，**Jelly tree** 切换到晶莹的果冻树。
- 点 **Bottle** 隐藏玻璃瓶、小鱼和水，单独看树。再次点击可放回。
- 点 **Swirl** 搅出旋流，点 **Drop** 抬起并放落瓶子。用 **Softness** 调节软硬。
- 向上拖出软木塞，或点 **Pull cork**，再点 **Flip over** 倒水。将软木塞拖回瓶口或点 **Recork** 封口，点 **Refill** 扶正并加满。
- 通过 **Bottle tilt** 或按住 Shift 水平拖动控制倾角。空白区域的拖动只移动相机。
- **Spin** 自动旋转，**Pause** 暂停，**Reset** 恢复默认状态。键盘快捷键为 S 搅动、D 落下、C 拔塞或封口、F 翻转、空格暂停、R 重置。

## 模型边界

树冠、挂球、软木塞、瓶壁、水面、小鱼和瓶底景观均为真实三维几何体。双通道果冻材质会采样树冠背面和内部气泡。玻璃高光和透射为实时光学近似。

流体计算限定在瓶子的二维纵剖面。6,348 个初始粒子与 48 × 66 的交错网格进行 FLIP/PIC 速度传递和压力投影。树冠以分布式阻力和两个弹性自由度与流体交换动量。依据粒子在各水柱里的分布重建浪形，再用 145 × 81 的高度场计算指尖涟漪与瓶壁反射。液面网格、玻璃水线和鱼的活动范围共用水面高度。飞出瓶口的水滴按重力运动。这是互动展示用的近似模型，不能预测三维破碎波或精确流量。

金鱼根据局部水流调整方向和摆尾速度，在水位下降时游向树后。水层无法容纳整条鱼或剩水不超过 18% 时隐藏，补水后返回。

## 源码

- `src/tree3d.js`、`src/habitat.js` 和 `src/bottle3d.js` 分别管理树冠及饰物、瓶内小景、玻璃瓶及水面。
- `src/materials.js` 的 `recipes` 控制四种配色，`studio` 控制光源反射，`gelGL` 控制果冻透射。灯串的尺寸在 `src/tree3d.js` 里配置。
- `src/fluid.js` 管理水粒子和树冠受力，`src/motion.js` 控制动作和默认软硬度。
- `src/studio.js` 设置相机和两次绘制，`src/exhibit.html`、`src/exhibit.css`、`src/play.js` 控制界面和手势。
- `vendor/three.js` 是 Three.js r180 的离线构建，许可见 [MIT](vendor/three.LICENSE.txt)。

修改后用 Node.js 重新打包并执行测试，无需安装 npm 依赖。

```sh
node build.mjs
node --test test.cjs fish.test.cjs
```

如需本地 HTTP 预览，可运行 `node serve.mjs` 并访问 [本机预览](http://127.0.0.1:41764/)。静态页面本身不需要后台服务。

## 参考

水波计算参考 [Matthias Müller 的高度场教程](https://matthias-research.github.io/pages/tenMinutePhysics/index.html) 和 [Evan Wallace 的 WebGL Water](https://madebyevan.com/webgl-water/) 的直接触水交互。

造型和排版依据提供的瓶子草图以及三张交互果冻作品截图。材质处理参考 [TresJS Gelatinous Cube](https://lab.tresjs.org/experiments/gelatinous-cube/) 的背面透射和 [Drei](https://github.com/pmndrs/drei) 的玻璃材质思路。界面操作也参考了 [Orca Jelly](https://threejs.cc/en/item/orca-jelly-threejs/) 的软硬度与触碰反馈。页面未引入这些示例的资源或网络依赖。
