<div align="center">
  <img src="desktop/rimedraft.svg" width="76" alt="霜策">
  <h1>霜策 RimeDraft</h1>
  <p>海克斯大乱斗的选卡、阵容和出装参考 · Windows x64</p>
  <a href="https://github.com/OneB1ank/RimeDraft/releases/latest">下载便携版</a>　·　
  <a href="CHANGELOG.md">更新记录</a>　·　
  <a href="docs/data.md">数据口径</a>　·　
  <a href="docs/performance.md">性能测试</a>　·　
  <a href="https://github.com/OneB1ank/RimeDraft/issues">反馈问题</a>
</div>

## 局内如何选卡

先看每张卡右侧的**单卡胜率**和卡名下的场数。提示框贴着对应的游戏卡牌，内容少就自动收短。可在 **设置 → 原位 HUD** 调整位置、字号缩放和信息量。

- **精简**显示当前英雄的单卡平滑胜率、场次和选卡建议。有足够样本时补一组实测搭配，标明对应的已选强化。互斥、重随和必需装备会直接提示。
- **详细**还会显示与当前选择相关的装备和阵容提醒。两张已选加候选恰好命中至少 1,000 场的完整记录时，优先显示「选后三卡」。缺少可信组合时不占行。

![艾希局内选卡，只有匹配到的卡显示搭档和装备](docs/images/hud-third.png)

这是 Windows 版内置模拟器的画面，使用少量已核验的 16.24 示例。公开程序包含基础数据。实际使用组合统计需导入兼容的本地扩展。GitHub 发布件不含完整第三方统计包。

## 已选「缩小引擎」，下一张选什么？

在 **英雄攻略图鉴** 选中英雄，打开 **联动查询**。选一张强化看第二张建议，选两张看第三张。可以按品阶筛选，或用中文、拼音和效果搜索。

- **基础版** 提供国服单卡胜率和场次。候选至少 3,000 场，排除低样本、避坑项和明确冲突。选「回归基本功」后，不会再推荐依赖大招的强化。共同标签只说明技能特点。
- **导入本地扩展后**，当前英雄和两张已选强化会保留。参与组合排序的双卡至少 500 场，三卡至少 1,000 场。推荐同时考虑胜率和样本量。点 **看依据** 可核对场次、来源和日期。命中达标的完整三卡时，该按钮为 **看三卡**。同一组合的其他平台记录收在 **其他来源**，小样本保留在明细中。

以艾希已选「缩小引擎」为例，16.24 本地扩展在不限品阶时给出以下三张双卡建议。

| 下一张 | 来源 | 双卡场次 | 双卡胜率 |
| --- | --- | ---: | ---: |
| 大法师 | ARAMKit | 70,481 | 64.51% |
| 纯粹主义者 - 术师 | ResG | 2,361 | 53.88% |
| 狙神飞星 | ResG | 2,223 | 51.87% |

如果已经持有「缩小引擎＋循环往复」，局内依然只显示最可靠的那一组双卡。16.24 扩展中符合门槛的双卡有 14,000 组，完整三卡只有 2 组，分别属于卢锡安和瑞兹。

<details>
<summary>查看艾希这张卡的三条原始记录与图鉴截图</summary>


| 命中条件 | 来源 | 场次 | 胜率 |
| --- | --- | ---: | ---: |
| 缩小引擎＋大法师 | ARAMKit | 70,481 | 64.51% |
| 循环往复＋大法师 | ARAMKit | 65,361 | 63.13% |
| 同时持有三张 | ARAMGG | 405 | 77.53% |

405 场的三卡留在图鉴里。局内显示「缩小引擎」和「大法师」的双卡统计，70,481 场，64.51%。三行可能包含同一场对局，不能相加。胜率描述过往对局，不能保证这局的胜负。

![艾希第三张强化建议，展开后可分别核对每组样本](docs/images/evidence.png)

</details>

## 泉水出装和图鉴

- 回到泉水展开出装，购买目标只显示一次。够合成时显示应付和合成后余额。钱不够时显示可买散件和买后差额。同款同价散件合并显示数量和总价。已有成装会从待购列表中去除。
- **常配** 或 **共现** 表示同一局持有这套装备，购买先后未知。**三件套第几件** 的胜率对应整条三件路线。只标「第几件」的是购买位置样本。**推演** 是根据流派与现有装备给出的建议。
- 图鉴按 `Ctrl+K` 快速查英雄、强化和装备。装备支持中文、全拼和首字母。可用方向键、Page Up/Down、Home、End 浏览强化列表。

## 下载与数据

1. 从 [Releases](https://github.com/OneB1ank/RimeDraft/releases/latest) 下载 `RimeDraft-Portable-0.2.0.exe` 和 `SHA256SUMS.txt`。用 PowerShell 的 `Get-FileHash .\RimeDraft-Portable-0.2.0.exe -Algorithm SHA256` 核对摘要。程序没有代码签名，启动会请求 Windows 管理员权限，以适配高权限客户端的桌面浮窗。
2. 默认可在图鉴查询基础数据。已有兼容扩展时，退出对局后在 **联动查询 → 导入本地扩展** 选择 `.hbm`。也可在 **设置 → 数据与隐私 → 强化联动与出装扩展** 管理或恢复。扩展的版本、模式和文件摘要须与随程序提供的清单一致。
3. 点「检查数据热更」可更新基础统计。扩展的「检查版本」只对照本机清单。程序升级在 **设置 → 诊断与更新**，使用本仓库的 GitHub Release。下载可能通过代理加速，自动安装前校验发布摘要。
4. 图鉴最小化 30 秒后可休眠。对局断开且没有手动固定浮窗时，约 8 秒后回收闲置浮窗。正在编辑设置、查看购买详情或使用弹窗时会保留页面。默认关闭主窗口会保留托盘，双击图标重新打开，右键可彻底退出。

## 数据与隐私

默认只读获取基础统计及国服增强数据。各项联网功能和数据来源可在设置中查看。匿名对局贡献与实验性客户端写入默认关闭。霜策关闭了旧项目的诊断上报。手动反馈只会打开本仓库的 GitHub 页面，内容由你检查后提交。请勿公开账号信息、对局原始记录、凭据和完整日志。项目没有引入个人推荐学习。

本项目独立维护。基于 [HexBuddy Plus 1.2.0 固定源码](https://github.com/OneB1ank/hex-aram-assistant-plus/tree/9af16b7d9f493c4e0dd6eb2e2c7494ef42c6ae45) 修改，原项目为 [mik-myp 的 HexBuddy](https://github.com/mik-myp/hex-aram-assistant/tree/bf99b3d546303d100cd4d52e1be88140fe6afb9c)。保留深色 React 界面和原位浮窗。Rust 动态库负责批量评分、强化反查和组合证据选择。Electron、TypeScript 负责窗口、快捷键、识别和数据连接。构建锁定指定提交，无自动合并。

## 构建

标准 Windows x64 GitHub 托管运行器可以完成编译、测试和便携版打包。Fork 后可从 **Actions → Windows → Run workflow** 手动运行，或查看 [完整工作流](.github/workflows/windows.yml)。运行通过后下载 `RimeDraft-windows-x64`，截图和性能报告在 `QA`。

本地复现需要 Windows、Node.js 24、pnpm 11.15.1、稳定版 Rust 和 MSVC。按工作流把指定 Plus 提交检出至 `.plus-build`。构建脚本会改写这个临时副本，不能对日常使用的工程运行。仅构建当前版本时，可在基线准备后以 `node desktop/prepare.mjs rust` 直接接入，完整对照按工作流分阶段执行。

在 Windows 上运行便携版后，下列命令可测量整个霜策进程树在这台电脑上的占用。CPU 百分比按整机的所有逻辑处理器计算。模拟窗口测试、截图和实战测量的边界见[性能记录](docs/performance.md)。

```powershell
.\tools\measure_running.ps1 -Seconds 30 | Format-Table -AutoSize
```

## 学习与致谢

- [HexParty](https://github.com/YarronE/HexParty) 的阵容分析，[HexKit](https://github.com/kupakupar/HexKit) 的装备与强化决策。
- [ARAM.GG Client](https://github.com/valkia/aramgg_client) 的选人和局内提示，[AramHex](https://github.com/czgreat/aramhex) 的双向查询，[Nyx0ra](https://github.com/Nyx0ra/lol-aram-mayhem-hextech-helper) 的英雄切换。
- [海斗小抄](https://github.com/yuejianli-z/Hextech-ARAM-Cheat-Sheet) 的装备路径，[Veyra](https://github.com/Aevrilen/veyra-assist) 的强化组合与刷新思路。
- [aramhex-data](https://github.com/czgreat/aramhex-data) 的国服统计，[PEARLJAM HEX](https://github.com/pearljamx/league-assistant-cn) 的符文和组合资料，[HexAssistant](https://github.com/Ricarchen/HexAssistant) 的三卡快照。

这些项目为设计和数据核对提供参考。各自代码、商标和数据的权利归各自权利人。霜策与 Riot Games、腾讯和上述项目均无隶属关系。

## 授权

新增代码采用 [GPL-3.0-only](LICENSE)。原项目的 [MIT 声明](NOTICE.md) 随源码和便携版保留。基础统计来自 [czgreat/aramhex-data](https://github.com/czgreat/aramhex-data)，采用 [CC BY-NC 4.0](https://github.com/czgreat/aramhex-data/blob/main/LICENSE)，须署名且限非商业使用。代码许可不覆盖第三方统计和游戏素材。使用时请遵守相关服务和游戏规则。
