# Bottled Fir

独立仓库 [ZHBALEX/bottled-fir](https://github.com/ZHBALEX/bottled-fir)，主分支为 main。[GitHub Pages](https://zhbalex.github.io/bottled-fir/) 从 main 根目录发布 index.html，.nojekyll 用于静态文件直接发布。

任务来自本次会话的瓶中圣诞树设计与 GitHub 上线要求。上传范围限于本项目、渲染预览及测试报告。后续未指定 issue 或自动同步任务。

用 Node.js 运行 node build.mjs 和 node --test test.cjs fish.test.cjs。可选预览命令为 node serve.mjs。无需环境变量、网络资源或私有输入文件。当前源码对应 glass/index.html，修改模型、界面或流体代码后，提交前用 node build.mjs 重新生成该文件。首页 index.html 固定为 dd589ff 的版本，original/index.html 固定为 a7b733b 的版本。
