# Christmas Jelly · 瓶中圣诞树

**[在线体验 Christmas Jelly](https://zhbalex.github.io/bottled-fir/)**

拖动旋转，轻点让树冠回弹。用 **Swirl** 搅动水流，或点 **Pull cork** 拔掉软木塞，再点 **Flip over** 倒水。

[![瓶中圣诞树的三维渲染图](preview.jpg)](https://zhbalex.github.io/bottled-fir/)

## 离线运行

直接双击 [index.html](index.html) 即可。它包含 Three.js、模型、着色器和界面，支持断网运行。浏览器需要支持 WebGL 2，无法使用时会显示静态预览。

[瓶中树](preview.jpg) · [单独看树](docs/tree.jpg) · [粉色旋流](docs/swirl.jpg)

## 先试这几个动作

- 拖动绕看，滚轮或双指缩放，双击恢复视角。轻触让果冻树回弹。
- 点 **Bottle** 隐藏玻璃瓶、小鱼和水，单独看树。再次点击可放回。
- 点 **Swirl** 搅出旋流，点 **Drop** 抬起并放落瓶子。用 **Softness** 调节软硬。
- 点软木塞或 **Pull cork**，再点 **Flip over** 倒水。中途点 **Recork** 封口，点 **Refill** 扶正并加满。
- 通过 **Bottle tilt** 或按住 Shift 水平拖动控制倾角。普通拖动只移动相机。
- **Spin** 自动旋转，**Pause** 暂停，**Reset** 恢复默认状态。键盘快捷键为 S 搅动、D 落下、C 拔塞或封口、F 翻转、空格暂停、R 重置。

## 模型边界

树冠、挂球、软木塞、瓶壁、水面、小鱼和瓶底景观均为真实三维几何体。双通道果冻材质会采样树冠背面和内部气泡。玻璃高光和透射为实时光学近似。

流体计算限定在瓶子的二维纵剖面。6,920 个初始粒子与 48 × 66 的交错网格进行 FLIP/PIC 速度传递和压力投影。树冠以分布式阻力和两个弹性自由度与流体交换动量。水迹跟随抽样粒子，三维水面用剩余粒子数、动量和倾斜角度近似重建，瓶口外以重力抛射。小鱼是模型饰件。适合互动展示，不适合工程预测。

## 源码

- `src/tree3d.js`、`src/habitat.js` 和 `src/bottle3d.js` 分别管理树冠及饰物、瓶内小景、玻璃瓶及水面。
- `src/materials.js` 的 `recipes` 控制四种配色，`studio` 控制光源反射，`gelGL` 控制果冻透射。灯串的尺寸在 `src/tree3d.js` 里配置。
- `src/fluid.js` 管理水粒子和树冠受力，`src/motion.js` 控制动作和默认软硬度。
- `src/studio.js` 设置相机和两次绘制，`src/exhibit.html`、`src/exhibit.css`、`src/play.js` 控制界面和手势。
- `vendor/three.js` 是 Three.js r180 的离线构建，许可见 [MIT](vendor/three.LICENSE.txt)。

修改后用 Node.js 重新打包并执行测试，无需安装 npm 依赖。

```sh
node build.mjs
node --test test.cjs
```

如需本地 HTTP 预览，可运行 `node serve.mjs` 并访问 [本机预览](http://127.0.0.1:41764/)。静态页面本身不需要后台服务。

## 参考

造型和排版依据提供的瓶子草图以及三张交互果冻作品截图。材质处理参考 [TresJS Gelatinous Cube](https://lab.tresjs.org/experiments/gelatinous-cube/) 的背面透射和 [Drei](https://github.com/pmndrs/drei) 的玻璃材质思路。界面操作也参考了 [Orca Jelly](https://threejs.cc/en/item/orca-jelly-threejs/) 的软硬度与触碰反馈。页面未引入这些示例的资源或网络依赖。
