// Preserve upstream protocol field names and read compatibility. Do not
// relabel third-party measurements or touch other tools' client item sets.
export function brand({read,write,once,between,asset}) {
  const patch=(file,apply)=>write(file,apply(read(file)))
  const ui='src/renderer/src/'
  const rename=s=>s.replaceAll('HexBuddy Plus','霜策 RimeDraft')
    .replaceAll('hexbuddyplus-','rimedraft-').replaceAll('hexbuddyplus.exe','rimedraft.exe')
  for(const file of ['src/renderer/index.html','src/main/game/windowTracker.ts',
    'src/main/ipc/registerSystemAndPrefsIpc.ts','src/main/ipc/registerDataAndGameIpc.ts',
    'src/main/game/experimentalPrepService.ts',
    ...['ExperimentalClient','AboutDiagnostics','UpdateChannel'].map(n=>ui+'features/settings/sections/'+n+'Section.tsx')]) patch(file,rename)
  // Accept receipts only for this project's issue tracker, even in the
  // optional local history of a migrated settings directory.
  for(const file of ['src/main/ipc/registerDiagnosticReportsIpc.ts',
    ui+'features/settings/hooks/useDiagnosticReports.ts','src/shared/diagnosticReports.ts']) {
    patch(file,s=>once(s,'mik-myp\\/hex-aram-assistant\\/issues','OneB1ank\\/RimeDraft\\/issues'))
  }
  // A fork must never forward a report (including an existing local queue)
  // to the original maintainer. Export remains local. No diagnostics in URLs.
  patch(ui+'features/settings/sections/DiagnosticReportsSection.tsx',s=>
    "import React from 'react'\nimport type { UserPreferences } from '@shared/types'\n"+
    "import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'\n\n"+
    s.slice(s.indexOf('interface DiagnosticReportsSectionProps'),s.indexOf('= ({\n  prefs,'))+
    `= () => (
  <Card id="diagnostic-reports" data-tour-card="about-feedback">
    <CardHeader>
      <CardTitle>霜策问题反馈</CardTitle>
      <CardDescription>
        诊断报告只保存在本机。点「反馈问题」打开霜策的 GitHub 页面，检查内容后再公开提交。请勿附上账号、对局信息或完整日志。
      </CardDescription>
    </CardHeader>
  </Card>
)\n`)
  patch('src/main/index.ts',s=>between(s,'    await diagnosticReports\n      .init()', '    registerIpcHandlers()',
    '    diagnosticReports.stop() // Local export and manual browser feedback only.\n'))
  patch('src/main/diagnostics/reportTransport.ts',s=>{
    const start='export async function sendDiagnosticReport('
    const signature= s.slice(s.indexOf(start),s.indexOf('  let abortListener'))
    return between(s,'async function readReceipt(',start,'').split(start)[0]+signature+
      "  throw new DiagnosticTransportError('请通过霜策的 GitHub 页面手动反馈。')\n}\n"
  })
  patch(ui+'features/settings/sections/AboutDiagnosticsSection.tsx',s=>
    once(s,'version: updateState?.currentVersion,\n                      diagnostics: diag.formattedReport',
      'version: updateState?.currentVersion'))
  patch('src/main/data/cnOverlayFusion.ts',s=>s.replaceAll('HexBuddy CN','上游国服统计').replaceAll('HexBuddy 国服','上游国服'))
  patch('src/main/ocr/winrtNativeProtocol.ts',s=>s.replaceAll('hexbuddy-ocr.exe','rimedraft-ocr.exe'))
  patch('src/main/logger/diagLogger.ts',s=>s.replaceAll('hexbuddy.','rimedraft.'))
  patch('src/shared/diagSanitizer.ts',s=>s.slice(0,s.indexOf('  const base ='))+
    `  const url = new URL('https://github.com/OneB1ank/RimeDraft/issues/new')
  url.searchParams.set('title', '霜策问题反馈')
  if (params.version && /^[0-9A-Za-z.+-]{1,40}$/.test(params.version))
    url.searchParams.set('body', '霜策版本 ' + params.version + '\\n\\n复现步骤\\n\\n预期结果\\n\\n实际结果\\n')
  return url.toString()
}\n`)
  patch('src/shared/configSchema.ts',s=>s.replace(
    'rawSchemaVersion === CURRENT_CONFIG_SCHEMA_VERSION && src.enableAutomaticDiagnostics === true', 'false').replaceAll("app: 'HexBuddy'","app: 'RimeDraft'")
    .replace("parsed.app !== 'HexBuddy'", "parsed.app !== 'HexBuddy' && parsed.app !== 'RimeDraft'")
    .replace('不属于 HexBuddy','不属于霜策 RimeDraft').replace('有效的 HexBuddy 配置项','有效的霜策配置项'))
  patch('src/main/state/runtimeStore.ts',s=>{
    s=once(s,"'hexbuddy-settings.json'","'rimedraft-settings.json'")
    s=once(s,"'hexbuddy-prefs-v3.json'","'rimedraft-prefs-v3.json'")
    s=once(s,'  const sp = getSettingsPath()',`  const sp = existsSync(getSettingsPath()) ? getSettingsPath() :
    join(app.getPath('userData'), 'hexbuddy-settings.json')`)
    s=once(s,'if (JSON.stringify(saved) !== JSON.stringify(runtime.currentSettings))',
      'if (sp !== getSettingsPath() || JSON.stringify(saved) !== JSON.stringify(runtime.currentSettings))')
    s=once(s,'  const pp = getPrefsPath()',`  const pp = existsSync(getPrefsPath()) ? getPrefsPath() :
    join(app.getPath('userData'), 'hexbuddy-prefs-v3.json')`)
    s=once(s,'        hasOlderConfigSchema(saved) ||','        pp !== getPrefsPath() || hasOlderConfigSchema(saved) ||')
    return once(s,'await writeConfigAtomically(pp, runtime.currentPrefs)','await writeConfigAtomically(getPrefsPath(), runtime.currentPrefs)')
  })
  patch('src/main/index.ts',s=>once(s,'const gotSingleInstanceLock =',
    "if (process.platform === 'win32') app.setAppUserModelId('io.github.oneb1ank.rimedraft')\nconst gotSingleInstanceLock ="))
  patch('src/main/window/systemTray.ts',s=>s.replace("import { APP_NAME }",
    "import { existsSync } from 'node:fs'\nimport { dirname,join } from 'node:path'\nimport { APP_NAME }")
    .replace('new Tray(nativeImage.createFromPath(iconPath).resize({ width: 18, height: 18 }))',
      "new Tray(nativeImage.createFromPath(existsSync(join(dirname(iconPath),'tray.png')) ? join(dirname(iconPath),'tray.png') : iconPath).resize({width:18,height:18}))"))
  patch('src/main/window/windowManager.ts',s=>once(s,
    "const prod = resolve(process.resourcesPath || '', '../resources/icon.png')",
    "const prod = resolve(process.resourcesPath || '', 'icon.png')"))
  // Describe real window transitions. Memory varies by data, driver and OS.
  patch(ui+'features/settings/sections/GeneralSection.tsx',s=>{
    s=once(s,'后台驻留与低内存休眠策略','后台与内存')
    s=once(s,'采用真销毁休眠架构：空闲托盘待命仅占约 60MB 内存，进入对局自动释放主窗口渲染进程。',
      '图鉴最小化 30 秒后释放页面和图片缓存。恢复窗口时会重新载入，保留当前英雄、标签和已选强化。')
    s=once(s,'关闭主窗口时休眠驻留系统托盘','关闭主窗口后留在托盘')
    s=once(s,'点击右上角关闭时销毁主窗口释放 ~150MB 内存，双击任务栏托盘图标秒开恢复',
      '点关闭会释放主窗口。双击托盘图标重新打开，右键可彻底退出。')
    s=once(s,'进入游戏对局时自动休眠主窗口（推荐单屏玩家开启）','进入对局后释放主窗口')
    return once(s,'对局内由全屏穿透原位 HUD 全程接管推荐；若你有副屏想常驻查阅英雄图鉴可关闭此项',
      '局内浮窗继续显示选卡和出装建议。想在副屏查看图鉴时可关闭此项。')
  })
  patch(ui+'features/settings/sections/AboutDiagnosticsSection.tsx',s=>{
    s=once(s,'合规安全声明与开源数据致谢','使用说明与数据来源')
    return between(s,'          本软件严格遵守 Riot /', '        </CardContent>', `          霜策是独立社区项目。默认通过本地接口读取对局状态，用屏幕识别辅助选卡。
          「实验性交互」中的写入操作须单独开启。请遵守所在地区的游戏规则。
          基础统计来自 <strong className="text-foreground">czgreat/aramhex-data</strong>
          （CC BY-NC 4.0，署名、非商业使用）。可选扩展会分开标注来源、日期和样本量。
`)
  })
  patch('src/shared/changelogParser.ts',s=>once(s,'发布（100% 纯只读安全模式）。','已发布。'))
  const logo=once(asset('rimedraft.svg'),'width="512" height="512"','width="32" height="32"')
  const data='data:image/svg+xml;base64,'+Buffer.from(logo).toString('base64')
  patch(ui+'components/SimulatorBar.tsx',s=>between(s,'          <svg viewBox="0 0 32 32"', '          <div\n            title={',
    `          <img src="${data}" alt="" width="32" height="32" draggable={false} />
          <b aria-label="霜策 RimeDraft">霜策 <span>RimeDraft</span></b>
`))
  patch(ui+'theme/workspace.css',s=>once(s,'.hb-brand b span { color:var(--hb-pop); }',
    `.hb-brand b { display:flex; align-items:baseline; gap:7px; letter-spacing:.025em; white-space:nowrap; font-size:1.075rem; }
.hb-brand b span { color:var(--hb-pop); font-size:.91rem; font-weight:600; letter-spacing:-.012em; }
@media (max-width: 1024px) { .hb-brand { padding-left:.3rem; gap:.4rem; } }`))
}
