# Santa’s Orbit

[打开 2026 圣诞贺卡](https://zhbalex.github.io/bottled-fir/orbit/)

拖动旋转，滚轮或双指缩放，双击恢复跟随。点亮点可跳到飞越前一刻。空格暂停，R 重播，F 切换跟随。单文件 index.html 包含所有资源，可离线打开，需要 WebGL 2。

地表来自 [NASA Earth Observatory · Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) 2004 年 12 月的 [全球地形与海底地形合成图](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/december/world.topo.bathy.200412.3x5400x2700.jpg)。着色器用灰阶显示地表，按设备 UTC 时间近似计算太阳赤纬、时差及晨昏线。飞越路线为虚构航程，时长随地点选择变化。

仓库根目录运行 node orbit/build.mjs 和 node orbit/test.cjs 即可构建并检查。route.js 管理坐标和时序，rider.js 生成骑手和松树，globe.js 管理明暗，flight.js 管理镜头和交互。使用仓库内的 Three.js r180。

## 专属贺卡

打开[制卡页](https://zhbalex.github.io/bottled-fir/orbit/make.html)，填写称呼、选择性填写经纬度并复制链接。链接片段用 to 保存称呼，每组 pin 保存纬度和经度。信息随链接分享，未经加密。制卡页不会保存收件人名单，也不会发送消息。

默认增加 Washington DC、Charlottesville、Orlando（代表佛州）及 UCLA。临时加站只影响这份链接，长期增加的地点写在 places.js 的 extraStops 数组里，再执行构建和测试。按最少增加的球面距离插入新站并延长航程。

ocean.js 使用 Earth & Space Research 的 [OSCAR 2014-01-31 分析场](https://github.com/cambecc/earth/blob/master/public/data/oscar/20140131-surface-currents-oscar-0.33.json)，网格间距 1/3°，标称深度 15 m。下载该文件后用 node orbit/pack.mjs 文件路径 生成 maps/oscar.bin，再构建。每个速度分量按 1/64 m/s 量化，最大绝对值约 1.98 m/s。粒子用双线性插值及中点积分，速度经非线性压缩和加速，展示固定流场中的流向，无实时预报含义。

## 制卡控制台
打开 [制卡页](https://zhbalex.github.io/bottled-fir/orbit/make.html?v=20)，勾选途经城市，或输入名称和经纬度添加地点。点星标指定一个重点地点，开场会提前几秒迎接飞越。复制或分享前可先预览。链接包含称呼和地点信息，任何拿到链接的人都可查看。邮件按钮仅打开草稿。
craft.js 中的白色空间站和两颗卫星使用虚构轨道，可在制卡时关闭。

## GIF 导出
在线打开 make.html 后点击「导出 GIF」。独立场景从所选路线的开场开始，每 80 毫秒推进一次，输出 640 × 640、75 帧、6 秒循环动图。导出保留称呼、重点站和航天器设置，忽略预览中的临时手动旋转。编码使用随站点托管的 gifenc 1.0.3（MIT），在浏览器本地完成。若自动下载被拦截，点「保存动图」。本地测试请使用同源 HTTP 服务。

## 全球卫星
2026-12-24 下载的 [CelesTrak 活跃卫星目录](https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv) 包含 16,976 条公开记录。用 node orbit/pack-satellites.cjs CSV路径 重新打包，再运行构建。轨道根数按平均运动推进到 2026-12-25 00 UTC，二体近似、12 倍速、压缩显示高度。仅作贺卡动画。S 切换亮度或隐藏。飞越重点站时，银白粒子从卫星位置汇聚成松树再散开。未指定时使用首站。关闭卫星也会隐藏松树。GIF 从该站飞越前 1.1 秒开始，结尾渐变回开场。修改设置会清除上次下载入口。

## 指定收件人城市
在称呼下选择城市，自动勾选对应站点并同步星标、预览和 GIF。新增地点使用不带时间的四列记录，按最小额外球面距离插入。只在 baseStops 末尾追加，保留旧链接中的数字编号。双城采用两市之间的代表点，新泽西采用普林斯顿。

## 三种松树动画

[制卡台](https://zhbalex.github.io/bottled-fir/orbit/make.html?v=20) 支持保留同一称呼、路线和城市，切换三种独立的贺卡页面。选择后可重播、分享或导出 6 秒 GIF。键盘 R 重播。

- [银白粒子](https://zhbalex.github.io/bottled-fir/orbit/) 保留原有卫星粒子松树。原有链接与 38 个地点编号不变。
- [飞机编队](https://zhbalex.github.io/bottled-fir/orbit/aircraft.html) 有 58 架飞机，使用五种程序化绘制的民用机型。编队是虚构表演。
- [水流松树](https://zhbalex.github.io/bottled-fir/orbit/water.html) 将弯曲通道的速度场用于枝条。两个新版开场均对准收件人城市，未指定时选首站。关闭卫星仍可看到新动画。

构建时分别嵌入 silver.js，或 formation.js 与 aircraft.js / water.js。每张卡均为可离线打开的独立 HTML，制卡和 GIF 导出使用同源 HTTP。运行 node orbit/build.mjs、node orbit/test.cjs 和 node orbit/flow.test.cjs 可复核。

### 水流模型

water.js 沿用二维常强度源面元的解析诱导速度，针对通道**内部**重写边界条件。48 对壁面面元和 12 对出入口面元组成 120 个面元。对内法向取内部极限，补充净源强为零的约束。同时求解均匀通流和零平均剪切两组边界输入，将响应保存为 97 × 21 的两组速度场。渲染时按每支的通量和剪切系数进行线性组合，双线性插值取速度，对示踪粒子作二阶中点积分。使用固定 1/60 秒步长，GIF 和网页使用同样的时间基准。

18 支分流分别缩放、镜像同一原型。流出后用带有限涡核的旋涡和弱汇展示卷吸。树干、布置和涡心运动为美术设定。这是基于两个响应模态的准稳态势流近似，分支间没有压力耦合。没有拟合实验数据，也不求解自由液面或完整三维黏性流动。用于可视化，不能据此作定量流量预测。
