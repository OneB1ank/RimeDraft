// The same React build, fixed response objects, state transitions and assertions on both hosts.
(() => {
  const post = msg=>window.ipc.postMessage(msg)
  const fail = e=>post('error '+String(e).replace(/[\r\n]/g,' ').slice(0,250))
  window.addEventListener('error',e=>fail(e.message))
  window.addEventListener('unhandledrejection',e=>fail(e.reason))
  const {boot,guides,advice,status}=window.replay
  const noop=()=>{}
  window.hexbuddy=new Proxy({
    getBootstrap:async()=>boot,
    getHudBootstrap:async()=>boot,
    getDiagnostics:async()=>status,
    getTacticalAdvice:async()=>advice,
    getHeroGuide:async id=>{
      if(!guides[id]) throw Error('Missing hero '+id)
      return guides[id]
    },
    getHeroPurchases:async()=>null,
    getBenchSuggestions:async()=>[],
    getSubsetCardComparison:async()=>[],
    getShortcutStatus:async()=>boot.shortcutStatus
  },{get:(o,key)=>o[key] ?? (key.startsWith('on')?()=>noop:async()=>{})})
  const wait=ms=>new Promise(done=>setTimeout(done,ms))
  const frame=()=>new Promise(done=>requestAnimationFrame(done))
  async function ready(test) {
    const start=performance.now()
    while(!test()) {
      if(performance.now()-start>10000) throw Error(test+' '+document.body.innerText.slice(0,64))
      await wait(40)
    }
    await frame()
    await frame()
  }
  const all=q=>Array.from(document.querySelectorAll(q))
  async function run() {
    if(location.hash==='#mini') {
      await ready(()=>all('[data-hud-card-slot]').length===3)
      const rects=all('[data-hud-card-slot]').map(b=>b.getBoundingClientRect())
      if(rects.some((r,i)=>!r.width||r.x<0||r.right>innerWidth+1||r.bottom>innerHeight+1||(i&&rects[i-1].right>r.left))) throw Error('HUD geometry')
      post('both')
      await wait(8000)
      post('hud')
      await wait(8000)
      post('background')
      return
    }
    const title=()=>document.querySelector('.hb-guide h1')?.innerText
    await ready(title)
    if(location.search) {post('done');return}
    post('overview')
    await wait(8000)
    const old=title()
    document.querySelector('[aria-label="英雄榜"] [data-hb-index][aria-pressed="false"][title]').click()
    await ready(()=>title()&&old!==title())
    all('.hb-guide-tabs [role=tab]').find(b=>/强化排名|海克斯强化/.test(b.innerText)).click()
    const list=()=>all('[data-augment-row]')
    await ready(()=>list().length>=9)
    await wait(500)
    post('rows '+JSON.stringify([title(),innerWidth,innerHeight,list().length,document.getElementsByTagName('*').length]))
    post('rank')
    await wait(8000)
    const rows=list().filter(el=>{
      const b=el.getBoundingClientRect(), box=el.parentElement.getBoundingClientRect()
      return b.top>=box.top-1 && b.bottom<=box.bottom+1
    })
    if(rows.length<4) throw Error('Too few visible rows')
    const visited=new Set()
    const titles=rows.map(b=>b.querySelector('span.truncate')?.textContent?.trim())
    const preview=()=>document.querySelector('.hb-guide .fixed.bottom-11 .text-sm.font-bold')?.textContent?.trim()
    if(!titles.every(Boolean)) throw Error('Missing augment names')
    post('hover')
    let transitions=0
    for(let r=0;r<4;r++){
      let last=null
      for(let i=0;i<48;i++){
        const row=rows[i%rows.length]
        last?.dispatchEvent(new MouseEvent('mouseout',{bubbles:true,relatedTarget:row}))
        row.dispatchEvent(new MouseEvent('mouseover',{bubbles:true,relatedTarget:last}))
        last=row
        await frame()
        let tries=0
        while(preview()!==titles[i%rows.length] && tries++<6) await frame()
        if(preview()!==titles[i%rows.length]) throw Error('Hover missed '+titles[i%rows.length]+' got '+preview())
        visited.add(preview())
        transitions++
      }
      last.dispatchEvent(new MouseEvent('mouseout',{bubbles:true}))
      await frame()
    }
    post('endHover')
    post('confirmed '+transitions+' '+visited.size)
    await wait(500)
    post('open')
  }
  window.addEventListener('load',()=>run().catch(fail),{once:true})
})()
