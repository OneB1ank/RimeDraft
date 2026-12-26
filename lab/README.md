# Windows 桌面宿主对照试验

此分支只验证换壳成本。日常使用请选主分支的完整预览版。实验复用同一份构建好的 React 界面，在隔离的测试环境记录两位英雄的图鉴响应以及模拟七级选卡的浮窗响应，分别交给 Electron 和 Rust 的 Wry、Tao 加载。Wry 在 Windows 上调用系统 WebView2。这个试验没有包含 Tauri 的插件和权限管理层。

在 Windows 托管机上运行 [Host comparison](../.github/workflows/host-lab.yml)。测试用本机临时 HTTP 服务向两个宿主提供相同的页面和数据，外部图片均禁用。只上传计量数据、事件及依赖锁文件。服务在测试结束时停止。

- 新建独立配置目录，交错运行两轮，依次显示概览、切换英雄、三列强化、四轮悬停、主窗口和透明三卡浮窗、单独浮窗、关闭全部窗口、恢复图鉴。
- 要求英雄相同、视口一致、挂载行数相同，且三张卡均在可视区内并且互不重叠。
- 由进程外的同一个采样器汇总每棵进程树，包含 WebView2 子进程。Windows 私有提交量与可共享的工作集之和分开记录。每个场景稳定后每 400 毫秒采样一次，共 12 次，内存取中位数。CPU 只计进程集合稳定的区间，单位为每秒使用的 CPU 毫秒。每轮悬停 48 次。恢复计时到出现标题后两个动画帧为止。
- 无窗口时，保留基础事件循环并在 12 秒后恢复。没有接入真实托盘菜单、完整后台、推荐服务、客户端监听、OCR、快捷键或真实游戏。不能用这个数字替代完整产品占用。窗口置顶和布局断言也无法证明多屏、鼠标穿透和独占全屏兼容。

## 补充测量

对 WebView2 请求与 Electron 相同的渲染器数量和 V8 参数。WebView2 是否采纳每个参数由运行时决定。每次悬停均核对提示框的实际强化名称。额外读取测试宿主及其子进程的 CPU 周期，使用 QueryProcessCycleTime，计数单位为百万周期。空闲 CPU 时间粒度较粗，零值并不表示完全没有工作。CPU 周期随硬件、频率和调度变化，不换算为毫秒；缺失值 -1 表示采样不可用。

## 参考实现

[LiteSnap](https://github.com/HuibingLin/LiteSnap) 记录了 Electron、React 迁到 Tauri 2、Rust 并保留 React 的过程。
[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev/blob/main/package.json) 使用 React 和 Tauri 2。
[Modrinth App](https://github.com/modrinth/code/blob/main/apps/app/package.json) 也采用 Tauri。
[微软 Teams 的系统要求](https://learn.microsoft.com/en-us/microsoftteams/teams-client-system-requirements) 包括 WebView2。
[Zed](https://zed.dev/) 使用 [GPUI](https://www.gpui.rs/) 原生渲染，迁移时需要重写视图。
[VS Code](https://github.com/microsoft/vscode/blob/main/package.json) 继续采用 Electron。

[Tauri 的 WebView 说明](https://v2.tauri.app/reference/webview-versions/) 和 [微软的进程模型文档](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/process-model) 说明 Windows 上仍有 Chromium 浏览器、渲染和辅助进程。安装包大小不能直接推算运行内存。
