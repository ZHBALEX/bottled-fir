# Santa’s Orbit

[打开 2026 圣诞贺卡](https://zhbalex.github.io/bottled-fir/orbit/)

拖动旋转，滚轮或双指缩放，双击恢复跟随。点亮点可跳到飞越前一刻。空格暂停，R 重播，F 切换跟随。单文件 index.html 包含所有资源，可离线打开，需要 WebGL 2。

地表来自 [NASA Earth Observatory · Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) 2004 年 12 月的 [全球地形与海底地形合成图](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/december/world.topo.bathy.200412.3x5400x2700.jpg)。着色器用灰阶显示地表，按设备 UTC 时间近似计算太阳赤纬、时差及晨昏线。飞越七城的 86 秒动画为虚构航程。

仓库根目录运行 node orbit/build.mjs 和 node orbit/test.cjs 即可构建并检查。route.js 管理坐标和时序，rider.js 生成骑手和松树，globe.js 管理明暗，flight.js 管理镜头和交互。使用仓库内的 Three.js r180。
