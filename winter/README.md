# Winter Studies

- [三维飞机编队](https://zhbalex.github.io/bottled-fir/winter/aircraft.html) 使用五种可再分发的三维机模、47 架实例和程序化云层。拖动绕飞，轻点一架飞机查看细节，再点画面返回。右上角的展开按钮切换队形。模型来源及调整见 [模型清单](models/README.md)。
- [三维水立方](https://zhbalex.github.io/bottled-fir/winter/water.html) 展示透明水体内的三维积分曲线和示踪点。点击水体产生衰减的扰动，右上角图层按钮切换半剖视图。
- [制作台](https://zhbalex.github.io/bottled-fir/orbit/make.html?v=21&style=water) 可修改称呼、切换作品、分享或导出 GIF。键盘 R 重播，S 切换显示，空格暂停。滚轮或双指缩放，双击还原视角。两个页面均不加载地图和卫星数据。

两个页面独立于地球场景，共用 card.js 和 card.css。保留仓库目录结构即可直接打开。GIF 导出及制作台需要同源 HTTP。可在仓库根目录运行 python -m http.server 8000 --bind 127.0.0.1 并访问 /orbit/make.html?style=water。运行 node winter/test.cjs、node orbit/build.mjs 和 node orbit/test.cjs 检查模型、旧入口与制作台。

## 水立方的计算范围

水体取无量纲立方体 [-1,1]³，Y 为竖直方向。bake_modes.py 使用 PILOT 中 picar_panel3d 的三角形常源面元几何和解析影响核。针对内流把法向指向水体内部，在表面配点，并添加零净源强条件。六个面使用余弦间距的 12 × 12 网格，每格分成两个三角形，共 1728 个面元。侧壁与底面不穿透，顶面给定三种零均值法向速度分布。

离线求解三组响应，在 17³ 个点采样并量化为 16 位系数。运行时按时间和点击扰动组合这些响应，以三线性插值估算材料点的一阶位移。第一组模态对照具有相同边界条件的解析谐函数，采样速度的分量均方根误差约为 0.0232，采用单位壁速归一化。该数值只检验这一组面元响应。桌面 Python 复算时，安装 PILOT 所需依赖，并从仓库根目录执行 python winter/bake_modes.py <PILOT的aerostudio目录>。浏览器只需要已生成的 tank-modes.js。

树冠由八层预设的环形流动组成，每层包括经向循环和绕轴旋转。以柱坐标体积权重修正相位，积分受迫阻尼振幅，按流动时间推进三维示踪点。核心螺旋、树顶光点和水面折射用于表现。环形流场决定树形，面元法提供水体的势流扰动。没有求解完整黏性自由表面问题，不以此预测真实水箱会自然形成松树。
