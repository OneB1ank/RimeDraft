# 霜策  RimeDraft

以 [HexBuddy Plus 1.2.0](https://github.com/OneB1ank/hex-aram-assistant-plus/tree/9af16b7d9f493c4e0dd6eb2e2c7494ef42c6ae45) 的选卡和局内查询体验为起点，为海克斯大乱斗重新编写的 Windows 桌面助手。Plus 基于 [mik-myp 的 HexBuddy](https://github.com/mik-myp/hex-aram-assistant/tree/bf99b3d546303d100cd4d52e1be88140fe6afb9c)。本仓库独立开发，无自动合并和上游更新渠道。

## 开发状态

沿用 Plus 的 React 主界面、三列强化、图鉴反查、设置和原位 HUD。Electron 仍负责桌面宿主、识屏与快捷键。Rust 通过本地动态库批量计算英雄强化评分，并在双卡和三卡证据之间选择，保留样本、冲突和备选说明。此版本属于混合架构，尚未替换 Electron。离线分析工具与应用的统计扩展包分别管理。

## 构建和验证

Windows x64 使用标准 GitHub Actions 托管机。完整命令见 [Windows 工作流](.github/workflows/windows.yml)。只读检出上文指定的 Plus 提交到本仓库内的 `.plus-build`，使用 Node 24、pnpm 11.15.1 和稳定版 Rust。先生成旧版基准，再执行 `node desktop/prepare.mjs rust` 为构建副本接入本地引擎和独立应用标识。不要在日常使用的 Plus 工程里执行构建脚本。

同一台机器依次运行 Plus、调整前的 Rust 混合版和优化版的 Windows 窗口测试，保存主界面、三选一浮窗、购物抽屉截图和进程指标。另以原实现为基准逐个核对 173 位英雄和 1,260 组选卡条件。测试场景不代表实际游戏帧率。预览程序从成功的 Windows 工作流下载，数据扩展需用户另行导入。

`tools/pack.py` 和 Rust 的 `pack`、`engine` 模块供离线分析使用。桌面应用沿用 Plus 的 .hbm 扩展包与校验流程，不会把分析用 .rime 包当作 .hbm 导入。

## 资源占用

0.1.1 保留原有布局和完整数据。主窗口和 HUD 使用沙箱渲染，图鉴只挂载可见强化行及上下缓冲，鼠标悬停不再重建三列。英雄攻略与装备路线共用同一份计算结果。未在选人或对局中且没有手动固定浮窗时，暂停 300 毫秒的识屏定时器。对局断开 8 秒后回收闲置浮窗，重连会取消回收。最小化保留当前页面，启用关闭到托盘后点关闭能释放整个图鉴渲染进程。

构建产物 QA 中的 `dist/{plus,hybrid,rust}/profile.json` 保存按进程拆分的内存、累计 CPU 时间差、三列首尾校验和恢复耗时。窗口测试使用内置数据与模拟对局，联网图标检查另跑。测试没有连接真实游戏，也没有加载用户的 .hbm，不能用这些数字推算实际游戏帧率或识屏开销。

在 Windows 上启动便携版后，可在仓库目录运行以下命令。工具只在采样期间运行，控制台输出各进程和合计。CPU 按电脑全部逻辑处理器归一化，进程增减的区间留空。私有内存和工作集是不同口径，工作集之和会重复计算共享页面。脚本不读取游戏进程、命令行、屏幕或账号信息。

```powershell
.\tools\measure_running.ps1 -Seconds 30 | Format-Table -AutoSize
```

## 本地数据

沿用 Plus 的扩展导入入口，接受原版 16.24 扩展以及本次核验的双卡刷新包。新包使用 12 月 25 日 ARAMKit 双卡榜与同批单卡基线，榜外旧组合保留 12 月 20 日基线。12 月 24 日的三卡、12 月 22 日的 ResG 和 12 月 20 日的出装页各自保留原日期。样本互有重叠，展示时不相加。需要本地重建时，`python tools/refresh_pairs.py --help` 列出所需的原包、固定版 Plus 源码和本地缓存。完整统计文件不随仓库发布。

## 学习与致谢

- [HexParty](https://github.com/YarronE/HexParty) 的阵容分析，[HexKit](https://github.com/kupakupar/HexKit) 的装备与强化决策。
- [ARAM.GG Client](https://github.com/valkia/aramgg_client) 的选人和局内提示，[AramHex](https://github.com/czgreat/aramhex) 的双向查询，[Nyx0ra](https://github.com/Nyx0ra/lol-aram-mayhem-hextech-helper) 的英雄切换。
- [海斗小抄](https://github.com/yuejianli-z/Hextech-ARAM-Cheat-Sheet) 的装备路径，[Veyra](https://github.com/Aevrilen/veyra-assist) 的强化组合与刷新思路。
- [aramhex-data](https://github.com/czgreat/aramhex-data) 的国服统计，[PEARLJAM HEX](https://github.com/pearljamx/league-assistant-cn) 的符文和组合资料，[HexAssistant](https://github.com/Ricarchen/HexAssistant) 的三卡快照。

这些项目为设计和数据核对提供参考。各自代码、商标和数据的权利归各自权利人。霜策与 Riot Games、腾讯和上述项目均无隶属关系。

## 授权

本项目新代码基于 [GPL-3.0-only](LICENSE) 发布。保留 [原项目 MIT 声明](NOTICE.md)。协议不包含第三方游戏素材和统计资料。请按各来源单独的使用条款处理数据。请勿在仓库或问题附件上传完整统计包、玩家信息和凭据。
