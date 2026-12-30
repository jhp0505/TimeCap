import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = await preview({preview:{host:'127.0.0.1',port:4180},build:{outDir:'docs'}})
const url = server.resolvedUrls.local[0]
let browser
try {
  browser = await chromium.launch({channel:'chrome',headless:true})
  // One-off connectivity check in fresh contexts, with disposable anonymous users.
  if(process.env.GITHUB_HEAD_REF==='feat/shared-recommendation-grid' && process.env.GITHUB_RUN_ATTEMPT==='1'){
    const owner=await browser.newPage()
    const phone=await browser.newPage({viewport:{width:375,height:820},isMobile:true,hasTouch:true})
    for(const p of [owner,phone]) {
      p.setDefaultTimeout(20000)
      p.on('response',async r=>{
        if(r.status()>=400 && r.url().includes('identitytoolkit.googleapis.com'))console.log('Auth',r.status(),(await r.json()).error?.message)
      })
    }
    const click=(p,name)=>p.getByRole('button',{name,exact:true}).click()
    let removed=false
    try {
      await owner.goto(url)
      await owner.getByPlaceholder('예시) 와플 스터디').fill('TimeCap 연결 테스트')
      await owner.locator('.days button:enabled').first().click()
      await click(owner,'초대 링크 만들기')
      const invite=await owner.getByLabel('TimeCap 모임 초대 링크').inputValue()
      console.log('LIVE created')
      await phone.goto(invite)
      await phone.getByPlaceholder('이름 또는 닉네임').fill('테스트')
      await click(phone,'전체 가능')
      await click(phone,'응답 제출')
      await phone.getByText('응답을 저장했어요').waitFor()
      await owner.locator('.option').first().waitFor()
      console.log('LIVE submit and listen passed')
      await phone.reload()
      await phone.locator('.slot').first().tap()
      await click(phone,'응답 수정하기')
      await phone.getByText('응답을 저장했어요').waitFor()
      await owner.reload()
      await owner.getByText('실시간 반영 중').waitFor()
      await owner.locator('.option').first().getByText(/09:15/).first().waitFor()
      console.log('LIVE edit and reload passed')
    } finally {
      for(const p of [owner,phone])console.log('LIVE alerts',await p.getByRole('alert').allTextContents())
      await owner.goto(url+'#list')
      await owner.getByRole('heading',{name:'내 모임',exact:true}).waitFor()
      const remove=owner.getByLabel('TimeCap 연결 테스트 삭제')
      if(await remove.count()){
        owner.on('dialog',d=>d.accept())
        await remove.click()
        await remove.waitFor({state:'detached'})
        removed=true
        console.log('LIVE removed test room and response')
      }
      for(const page of [phone,owner])if(page.url().startsWith(url))await page.evaluate(async()=>{
        const base='https://www.gstatic.com/firebasejs/13.5.1/firebase-'
        const app=await import(base+'app.js')
        if(!app.getApps().length)return
        const sdk=await import(base+'auth.js')
        const auth=sdk.getAuth()
        await auth.authStateReady()
        if(auth.currentUser?.isAnonymous)await sdk.deleteUser(auth.currentUser)
      })
      await owner.close()
      await phone.close()
    }
    assert.ok(removed)
  }
  const host = await browser.newPage({viewport:{width:1366,height:900}})
  const guest = await browser.newPage({viewport:{width:375,height:820},isMobile:true,hasTouch:true})
  const other = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const errors = []
  for (const page of [host,guest,other]) {
    page.setDefaultTimeout(20000)
    await page.route('**/firebase.json', route=>route.fulfill({json:{
      projectId:'demo-timecap',apiKey:'demo-key',appId:'1:123456789:web:123456'
    }}))
    page.on('pageerror',err=>errors.push(String(err)))
  }
  const click = (p,name) => p.getByRole('button',{name,exact:true}).click()
  const checkWidth = async p => assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const checkWeekStart=async p=>{
    await p.locator('.weekly').waitFor()
    await p.evaluate(()=>document.fonts.ready)
    const initial=await p.locator('.grid-scroll').evaluate(el=>{
      const head=el.querySelector('.grid-head').getBoundingClientRect().bottom
      const first=Array.from(el.querySelectorAll('.grid-time')).find(row=>row.getBoundingClientRect().top>=head-1)
      return first && Math.abs(first.getBoundingClientRect().top-head)<1.1 ? first.textContent : JSON.stringify([first?.textContent,el.scrollTop,head,first?.getBoundingClientRect().top])
    })
    assert.equal(initial,'09:00')
    assert.equal(await p.locator('.grid-time').first().textContent(),'07:00')
    assert.equal(await p.locator('.grid-time').last().textContent(),'01:45')
    assert.equal(await p.locator('.grid-end').textContent(),'02:00')
  }
  await host.goto(url)
  const createButton=host.getByRole('button',{name:'초대 링크 만들기'})
  await createButton.waitFor()
  assert.ok(await createButton.isDisabled())
  const day=host.locator('.days button:enabled').first()
  await day.click()
  assert.ok(await createButton.isEnabled())
  await day.click()
  assert.ok(await createButton.isDisabled())
  await host.getByText('달력에서 날짜를 선택해 주세요.').waitFor()
  await host.getByRole('link',{name:'내 시간표'}).click()
  await checkWeekStart(host)
  const cell=i=>host.locator('.weekly [data-index="'+i+'"]')
  const style=el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).borderTopColor,getComputedStyle(el).borderLeftColor]
  const before=await cell(9).evaluate(style)
  const drag=async (first,last)=>{
    const box=async i=>{const b=await cell(i).boundingBox();return [b.x+b.width/2,b.y+b.height/2]}
    await host.mouse.move(...await box(first))
    await host.mouse.down()
    await host.mouse.move(...await box(last),{steps:8})
    await host.mouse.up()
  }
  await drag(8,11)
  const after=await cell(9).evaluate(style)
  assert.notEqual(before[0],after[0])
  assert.deepEqual(before.slice(1),after.slice(1))
  assert.equal(await host.locator('.slot[data-state="1"]').count(),4)
  await host.evaluate(()=>document.fonts.ready)
  await host.screenshot({path:'snapshots/week.png',fullPage:true})
  await host.locator('.grid-scroll').evaluate(el=>el.scrollTop=el.scrollHeight)
  await drag(67,69)
  await click(host,'시간표 저장')
  const stored=await host.evaluate(()=>localStorage.getItem('timecap.week'))
  assert.equal(stored.slice(95,99),'1110')
  await host.getByRole('link',{name:'내 시간표'}).click()
  await checkWeekStart(host)
  await host.getByRole('link',{name:'모임 만들기'}).click()
  await host.getByPlaceholder('예시) 와플 스터디').fill('TimeCap Test')
  await click(host,'다음 주 평일')
  await host.evaluate(()=>document.fonts.ready)
  const fillRatio=await host.locator('.days button[aria-pressed=true]').first().evaluate(el=>
    el.querySelector('span').getBoundingClientRect().width/el.clientWidth)
  assert.ok(fillRatio>0.98, 'selected date must fill its cell')
  await host.screenshot({path:'snapshots/create.png',fullPage:true})
  await host.getByText('참석자 미리 등록').click()
  await host.getByLabel('참석자 별명').fill('한결, 지우')
  await click(host,'초대 링크 만들기')
  const invite = await host.getByLabel('TimeCap 모임 초대 링크').inputValue()
  await checkWidth(host)
  await guest.goto(url+'#week')
  await checkWeekStart(guest)
  await guest.locator('.weekly [data-index="8"]').tap()
  await guest.screenshot({path:'snapshots/mobile-week.png',fullPage:true})
  await click(guest,'SNUTT 가져오기')
  await guest.locator('input[type=file]').setInputFiles({
    name:'class.json',mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify([{class_time_json:[{day:0,startMinute:540,endMinute:600}]}]))
  })
  await click(guest,'편집 화면에 적용')
  await click(guest,'시간표 저장')
  await guest.goto(invite)
  await click(guest,'한결')
  assert.equal(await guest.locator('[data-index="0"]').getAttribute('data-state'),'0')
  assert.equal(await guest.locator('[data-index="4"]').getAttribute('data-state'),'1')
  await checkWidth(guest)
  await click(guest,'조정 가능')
  await guest.locator('[data-index="4"]').tap()
  assert.equal(await guest.locator('[data-index="4"]').getAttribute('data-state'),'2')
  await guest.evaluate(()=>document.fonts.ready)
  await guest.screenshot({path:'snapshots/invite.png',fullPage:true})
  await click(guest,'응답 제출')
  await guest.getByText('응답을 저장했어요').waitFor()
  await host.getByText('미응답 · 지우').waitFor()
  await host.locator('.option').first().waitFor()
  await other.goto(invite)
  await click(other,'한결')
  await click(other,'전체 가능')
  await click(other,'응답 제출')
  await other.getByRole('alert').filter({hasText:'다른 브라우저'}).waitFor()
  await click(other,'지우')
  await click(other,'응답 제출')
  await other.getByText('응답을 저장했어요').waitFor()
  await host.getByText('2명 응답',{exact:true}).waitFor()
  await guest.reload()
  await click(guest,'전체 가능')
  await click(guest,'응답 수정하기')
  await guest.getByText('응답을 저장했어요').waitFor()
  await host.reload()
  await host.getByText('실시간 반영 중').waitFor()
  await host.getByText('2명 응답',{exact:true}).waitFor()
  await guest.goto(url+'#example')
  await guest.locator('.option').first().waitFor()
  await guest.evaluate(()=>document.fonts.ready)
  await guest.screenshot({path:'snapshots/results.png',fullPage:true})
  await click(guest,'2명 제외')
  await guest.getByText('15분 조정 가능').first().waitFor()
  await checkWidth(guest)
  assert.deepEqual(errors,[])
  console.log('Desktop to mobile round trip, schedule import and rankings passed')
} finally {
  await browser?.close()
  server.httpServer.close()
}
