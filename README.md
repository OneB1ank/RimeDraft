# 霜策  RimeDraft

以 [HexBuddy Plus 1.2.0](https://github.com/OneB1ank/hex-aram-assistant-plus/tree/9af16b7d9f493c4e0dd6eb2e2c7494ef42c6ae45) 的选卡和局内查询体验为起点，为海克斯大乱斗重新编写的 Windows 桌面助手。Plus 基于 [mik-myp 的 HexBuddy](https://github.com/mik-myp/hex-aram-assistant/tree/bf99b3d546303d100cd4d52e1be88140fe6afb9c)。本仓库独立开发，无自动合并和上游更新渠道。

## 开发状态

第一阶段用 Rust 实现按英雄加载、组合证据排序和交互，用 Slint 1.19.1 描述原生界面。以 Windows x64 为目标，在标准 GitHub Actions Windows 托管机构建。开发分支可能尚未提供完整应用。新版不替换 Plus 安装，不读游戏内存，不模拟输入，不收集个人战绩。

## 学习与致谢

- [HexParty](https://github.com/YarronE/HexParty) 的阵容分析，[HexKit](https://github.com/kupakupar/HexKit) 的装备与强化决策。
- [ARAM.GG Client](https://github.com/valkia/aramgg_client) 的选人和局内提示，[AramHex](https://github.com/czgreat/aramhex) 的双向查询，[Nyx0ra](https://github.com/Nyx0ra/lol-aram-mayhem-hextech-helper) 的英雄切换。
- [海斗小抄](https://github.com/yuejianli-z/Hextech-ARAM-Cheat-Sheet) 的装备路径，[Veyra](https://github.com/Aevrilen/veyra-assist) 的强化组合与刷新思路。
- [aramhex-data](https://github.com/czgreat/aramhex-data) 的国服统计，[PEARLJAM HEX](https://github.com/pearljamx/league-assistant-cn) 的符文和组合资料，[HexAssistant](https://github.com/Ricarchen/HexAssistant) 的三卡快照。

这些项目为设计和数据核对提供参考。各自代码、商标和数据的权利归各自权利人。霜策与 Riot Games、腾讯和上述项目均无隶属关系。

## 授权

本项目新代码基于 [GPL-3.0-only](LICENSE) 发布，Slint 选择 GPLv3 许可。保留 [原项目 MIT 声明](NOTICE.md)。协议不包含第三方游戏素材和统计资料。请按各来源单独的使用条款处理数据。请勿在仓库或问题附件上传完整统计包、玩家信息和凭据。
