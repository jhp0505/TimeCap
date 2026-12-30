import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = await preview({preview:{host:'127.0.0.1',port:4180},build:{outDir:'docs'}})
const url = server.resolvedUrls.local[0]
let browser
try {
  browser = await chromium.launch({channel:'chrome',headless:true})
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
  await host.goto(url)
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
