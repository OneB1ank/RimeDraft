// Capture the responses inside the isolated, offline smoke profile. No live data.
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const smoke = 'tests/native/electron-smoke.ts'
if(process.argv[2] === 'capture') {
  let source = readFileSync(smoke,'utf8')
  function inject(anchor, code) {
    assert.equal(source.split(anchor).length, 2, anchor)
    source = source.replace(anchor, () => code+'\n'+anchor)
  }
  inject('    const ids = await evaluate<string[]>',`
    const guideReplay = await evaluate(main, \`(async()=>{
      const api=window.hexbuddy, boot=await api.getBootstrap()
      const all=Object.values(boot.heroes).sort((a,b)=>b.smoothedWinRate-a.smoothedWinRate)
      const other=all.find(v=>v.name===document.querySelector('.hb-guide h1').innerText)
      const guides={}
      for (const hero of [all[0],other]) guides[hero.id]=await api.getHeroGuide(hero.id)
      return {boot,guides,status:await api.getDiagnostics()}
    })()\`)
    await writeFile(join(reportDir,'guide.json'),JSON.stringify(guideReplay))`)
  inject("    const image = await hud.webContents.capturePage()",`
    const hudReplay = await evaluate(hud, \`(async()=>{
      const api=window.hexbuddy, boot=await api.getHudBootstrap()
      return {boot,advice:await api.getTacticalAdvice(boot.gameState.myHeroId)}
    })()\`)
    await writeFile(join(reportDir,'hud.json'),JSON.stringify(hudReplay))`)
  writeFileSync(smoke,source.replace("const profiling = process.env.RD_IMAGE_CHECK !== '1'","const profiling = false"))
} else {
  const output = 'out/renderer/'
  const html = readFileSync(output+'index.html','utf8')
  assert.ok(html.includes('<head>'))
  for (const page of ['guide','hud']) {
    const raw=readFileSync('.qa/native-win32-x64/'+page+'.json','utf8')
    assert.equal(Object.keys(JSON.parse(raw).boot.heroes).length,173)
    writeFileSync(output+page+'.js','window.replay='+raw+';')
    writeFileSync(output+page+'.html', html.replace('<head>', '<head><meta charset="utf-8"><script src="./'+page+'.js"></script><script src="./run.js"></script>'))
  }
  copyFileSync('../lab/run.js',output+'run.js')
}
