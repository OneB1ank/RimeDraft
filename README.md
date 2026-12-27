# 霜策 RimeDraft 官网

[访问官网](https://oneb1ank.github.io/RimeDraft/) · [Windows 便携版](https://github.com/OneB1ank/RimeDraft/releases) · [客户端源码](https://github.com/OneB1ank/RimeDraft/tree/main)

官网放在独立的 `gh-pages` 分支。GitHub Pages 从分支根目录发布，保留 `.nojekyll`。本地直接打开 `index.html` 即可预览。站点使用相对资源路径，兼容项目子路径，发布时无需打包。更新样式或脚本时，同步更新首页引用中对应的 `v` 参数，使用该文件 SHA-256 的前八位，避免旧缓存影响展示。

## 内容与交互

- `index.html` 提供实机图集、下载、使用步骤与校验说明。禁用脚本后仍能访问这四组截图、GitHub 链接和问答。
- `site.js` 处理场景切换、页内链接、实机预览和发布信息。首屏并排展示三位英雄。选择艾希、崔斯特或奥恩会展开对应的实机局部，同时切换说明和预览入口。再次点选当前英雄或选择「实机预览」即可进入对应示例。支持左右滑动、左右方向键、Home 和 End。
- `site.css` 分别处理宽屏、平板、手机横屏与竖屏构图。宽屏将英文标识分为两行，窄屏放在三联画上方。替换素材时，检查每位英雄在展开、收起两种状态下的脸部位置，并检查下载区取景。通过 CSS 中的 `--face` 和 `--offset` 调整人物位置。首屏小窗只裁切图集里的现有截图，更新截图时同步核对 `.sample` 的取景。
- 四组功能可直接链接到 [局内选卡](https://oneb1ank.github.io/RimeDraft/#pick)、[英雄图鉴](https://oneb1ank.github.io/RimeDraft/#hero)、[强化联动](https://oneb1ank.github.io/RimeDraft/#combo) 和 [泉水出装](https://oneb1ank.github.io/RimeDraft/#items)。`#shot-evidence` 这类锚点可打开指定截图。
- `assets/screens/` 来自 Windows 客户端及内置模拟器。网页展示版隐藏了强化百分比，保留样本数、功能名称与对应关系。更新时按[游戏政策](https://developer.riotgames.com/docs/lol#game-policy)检查缩略图、放大图和分享预览，核对图注与实际界面。请勿提交玩家信息、原始对局、扩展包和程序文件。

## 更新实机预览

每项功能有两个示例，按钮、说明段落和截图按相同顺序排列。手机可在截图上横滑切换。点击「细看」会在原位聚焦，点击截图可打开完整查看器，全图仍支持切换、缩放和拖动。每组会保留当前示例及放大状态。

更换截图时请同步维护 `index.html` 对应的 `alt`、`data-detail`、`.detail-note` 及图注。局部取景由 `site.css` 对应的 `#shot-…` 控制，直接使用同一张图片。

- `--region` 是从原图上、右、下、左四边向内裁切的百分比。
- `--dx`、`--dy` 是取景中心相对原图宽、高的负百分比。
- `--detail`、`--wide` 分别控制小屏和大屏的放大倍数。检查正文、图标、局部说明与图框是否重叠，再核对 `site.js` 里全屏查看器的初始放大位置。

## 发布与校验

下载区从本仓库的 GitHub Releases 查询正式版本。仅当标签为 `vX.Y.Z`、发布件 `RimeDraft-Portable-X.Y.Z.exe` 和 `SHA256SUMS.txt` 均已上传且下载地址指向本仓库同一版本时，才启用正式版下载直链。HTML 默认链接到已核对的 v0.2.0 及同版校验文件。接口限流、禁用脚本、网络超时或新版缺少文件时，保留这两个地址。更新静态版本时，同步核对首屏下载按钮、下载区、版本号、程序大小及校验文件。

更新后检查桌面与窄屏布局，验证三个场景、四个功能页、八张截图的细节和全图、键盘与触控操作、减少动态效果、禁用脚本后的阅读顺序、[校验说明](https://oneb1ank.github.io/RimeDraft/#verify)及下载链接。推送后在 GitHub Pages 确认构建提交与线上资源一致。客户端功能和版本以[数据说明](https://github.com/OneB1ank/RimeDraft/blob/main/docs/data.md)及[发布记录](https://github.com/OneB1ank/RimeDraft/releases)为准。

## 素材与许可

| 文件 | 来源 |
| --- | --- |
| `assets/rimedraft.svg` | [客户端标识](https://github.com/OneB1ank/RimeDraft/blob/main/desktop/rimedraft.svg) |
| `assets/splash/` | Riot Games [Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon) 的[艾希](https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Ashe_0.jpg)、[崔斯特](https://ddragon.leagueoflegends.com/cdn/img/champion/splash/TwistedFate_0.jpg)和[奥恩](https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Ornn_0.jpg)原画。页面通过 CSS 取景，保留原始 JPEG 文件 |
| `assets/bigshoulders.woff2` | [Big Shoulders Display](https://fonts.google.com/specimen/Big+Shoulders+Display) 900 拉丁子集，[SIL OFL 1.1](assets/OFL-bigshoulders.txt) |
| `assets/notosanssc.woff2` | [Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC) 900 中文标题子集，[SIL OFL 1.1](assets/OFL-notosanssc.txt) |
| `assets/notoserifsc.woff2` | [Noto Serif SC](https://fonts.google.com/noto/specimen/Noto+Serif+SC) 900 中文标题子集，[SIL OFL 1.1](assets/OFL-notoserifsc.txt) |
| `assets/cinzel.woff2` | [Cinzel](https://fonts.google.com/specimen/Cinzel) 600 大写与数字子集，[SIL OFL 1.1](assets/OFL-cinzel.txt) |

当前标题使用 Big Shoulders Display 和 Noto Sans SC。两款字体均由 Google Fonts 提供，页面只加载本站的 WOFF2 文件。旧版的两款衬线字体保留在仓库中，页面不再请求。增加标题文字或英文字符时，请核对字形覆盖范围。

网站新增代码沿用项目的 [GPL-3.0-only](https://github.com/OneB1ank/RimeDraft/blob/main/LICENSE)。客户端基于 HexBuddy 与 HexBuddy Plus。国服基础统计来自 [czgreat/aramhex-data](https://github.com/czgreat/aramhex-data)，采用 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)。组合示例来自 ARAMKit、ARAMGG 和 ResG。游戏名称、美术、第三方统计和字体由各自权利人拥有，详见[来源与许可](https://github.com/OneB1ank/RimeDraft/blob/main/NOTICE.md)。霜策独立维护，与 Riot Games、腾讯无隶属关系。
