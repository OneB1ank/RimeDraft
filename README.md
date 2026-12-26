# 霜策 RimeDraft 官网

[访问官网](https://oneb1ank.github.io/RimeDraft/) · [Windows 便携版](https://github.com/OneB1ank/RimeDraft/releases) · [客户端源码](https://github.com/OneB1ank/RimeDraft/tree/main)

本分支只维护官网。GitHub Pages 从 `gh-pages` 根目录发布，直接打开 `index.html` 即可预览，无需安装依赖或编译客户端。

## 维护页面

- `index.html` 包含页面文案、四组实机预览及下载和校验说明。页内图片路径相对于站点目录，兼容项目子路径和离线浏览。
- `site.css` 控制桌面、平板与手机布局，`site.js` 处理演示、截图切换、放大和 GitHub 发布信息。禁用脚本后仍可查看所有截图、打开校验说明和访问发布页。
- `art/` 为本站绘制的场景和演示卡牌。标识来自客户端的 `desktop/rimedraft.svg`，链接分享图为 1200 × 630。卡牌数据取自 16.24 版本的艾希示例。更新数据时请同时核对卡面、详情、常见问题和分享图。
- `assets/screens/` 收录 Windows 图鉴和内置模拟器的截图。更新时应核对显示内容、图片尺寸及图注。请勿把真实玩家信息、对局记录、第三方扩展包或程序文件提交到本站。

## 发布与校验

下载区从本项目的 GitHub Releases 读取正式版本。版本标签为 `vX.Y.Z`，对应文件为 `RimeDraft-Portable-X.Y.Z.exe` 与 `SHA256SUMS.txt`。两个文件均可用时才启用对应直链。项目发布页始终可通过静态链接访问。未发布正式版时可查看 Windows 预览构建。指定预览包的下载说明、保留截止时间与解压后的文件摘要须对应同一次已成功的构建。

发布前请在窄屏和桌面上核对三张示例牌、八张原图、键盘导航、移动端放大、文件校验说明和下载入口。客户端更新后以[数据说明](https://github.com/OneB1ank/RimeDraft/blob/main/docs/data.md)及[发布记录](https://github.com/OneB1ank/RimeDraft/releases)为准。

## 来源与许可

网站新增代码沿用项目的 [GPL-3.0-only](https://github.com/OneB1ank/RimeDraft/blob/main/LICENSE)。客户端基于 HexBuddy 与 HexBuddy Plus。国服基础统计来自 [czgreat/aramhex-data](https://github.com/czgreat/aramhex-data)，采用 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)。组合示例来自 ARAMKit、ARAMGG 和 ResG。代码许可不覆盖第三方统计与游戏素材。详情见[来源与许可](https://github.com/OneB1ank/RimeDraft/blob/main/NOTICE.md)。
