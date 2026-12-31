export const weekdays = '월화수목금토일'
export const perDay = 96
// The editor starts each column at 07:00 and ends at 02:00 the next day.
// Stored weeks keep the calendar-day layout that imports and invitations use.
export const weekStart = 7 * 4
export const weekEnd = perDay + 2 * 4
export const weekRows = weekEnd - weekStart
export function calendarSlot(index: number) {
  const day = Math.floor(index / weekRows)
  return (day * perDay + weekStart + index % weekRows) % (7 * perDay)
}
export const maxDates = 14
export const maxPeople = 30
export const range = (n: number) => Array.from({length: n}, (_, i) => i)
export const emptyWeek = () => '0'.repeat(7 * perDay)
export const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (slot: number) => pad(Math.floor(slot / 4)) + ':' + pad(slot % 4 * 15)
export const lengthText = (slots: number) => [
  Math.floor(slots / 4) ? Math.floor(slots / 4) + '시간' : '',
  slots % 4 ? slots % 4 * 15 + '분' : ''
].filter(Boolean).join(' ')

export const asDate = (d: string) => new Date(d + 'T12:00:00Z')
export const iso = (d: Date) => d.toISOString().slice(0, 10)
export const today = () => iso(new Date(Date.now() + 9 * 3600000))
export const addDays = (d: string, n: number) => iso(new Date(+asDate(d) + n * 86400000))
export const dayIndex = (d: string) => (asDate(d).getUTCDay() + 6) % 7
export function dateText(d: string) {
  const date = asDate(d)
  return (date.getUTCMonth()+1) + '/' + date.getUTCDate() + ' (' + weekdays[dayIndex(d)] + ')'
}

// A week-long preset can start one row before the last date's month grid.
export function monthDays(month:string, dates:string[]) {
  const first=asDate(month+'-01')
  const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0))
  const sunday=addDays(month+'-01',-first.getUTCDay())
  const previous=addDays(sunday,-7)
  const extra=dates.some(day=>day>=previous&&day<sunday) && dates.some(day=>day.startsWith(month))
  const weeks=Math.ceil((first.getUTCDay()+last.getUTCDate())/7)+(extra?1:0)
  return range(weeks*7).map(i=>addDays(extra?previous:sunday,i))
}

// Use the dates as they were on pointer down, so dragging back shrinks the preview.
export function selectDateRange(selected:string[],from:string,to:string) {
  const [start,end]=from<=to?[from,to]:[to,from]
  const count=Math.round((+asDate(end)- +asDate(start))/86400000)+1
  if(count>maxDates)return null
  const interval=range(count).map(i=>addDays(start,i))
  if(interval.every(d=>selected.includes(d)))return selected.filter(d=>d<start||d>end)
  const next=new Set([...selected,...interval])
  return next.size<=maxDates?[...next].sort():null
}

export interface Poll {
  title: string
  dates: string[]
  start: number
  end: number
  duration: number // 0 finds continuous windows. Positive values preserve fixed-length invitations.
  names: string[]
}
export interface Meeting extends Poll {
  id: string
  publicKey: string
}
export interface Vote {
  id: string
  name: string
  slots: string
  version: number
}
export interface Room {
  meeting: Meeting
  key?: JsonWebKey
  votes: Vote[]
  mine?: Vote
}
export const empty = (m: Poll) => '0'.repeat((m.end - m.start) * m.dates.length)
export function fromWeek(m: Poll, week: string) {
  return m.dates.map(d => {
    const offset = dayIndex(d) * perDay
    return week.slice(offset + m.start, offset + m.end).replace(/[01]/g, s => s === '1' ? '0' : '1')
  }).join('')
}

export function responseDays(m:Poll, vote:Vote) {
  const width=m.end-m.start
  return m.dates.map((day,index)=>{
    const slots=vote.slots.slice(index*width,(index+1)*width)
    const intervals=Array.from(slots.matchAll(/1+|2+/g),match=>{
      const start=m.start+match.index!
      return {start,end:start+match[0].length,flexible:match[0][0]==='2'}
    })
    return {day,intervals}
  })
}

export interface Candidate {
  day: string
  start: number
  end: number
  available: number
  availableNames: string[]
  changes: {name: string, intervals: string[], minutes: number}[]
  missed: string[]
  cost: number
}

function describe(day:string, start:number, end:number, offset:number, votes:Vote[]) {
  const option: Candidate = {day, start, end, available: 0, availableNames: [], missed: [], cost: 0, changes: []}
  for (const {name, slots} of votes) {
    const segment = slots.slice(offset, offset + end - start)
    if (segment.includes('0')) {
      option.missed.push(name)
    } else if (segment.includes('2')) {
      const intervals: string[] = []
      let minutes = 0
      for (const match of segment.matchAll(/2+/g)) {
        const first = start + match.index!
        intervals.push(clock(first) + '–' + clock(first + match[0].length))
        minutes += match[0].length * 15
      }
      option.changes.push({name, intervals, minutes})
      option.cost += minutes
    } else option.availableNames.push(name)
  }
  option.available=option.availableNames.length
  return option
}

// A flexible window ends when extending it would change at least one person's
// attendance category. Compare identities, not just totals, at both boundaries.
function flexibleWindows(day:string, m:Poll, base:number, votes:Vote[], out:Candidate[]) {
  const width=m.end-m.start
  const states=votes.map(v=>Array.from(v.slots.slice(base,base+width),s=>s==='1'?0:s==='2'?1:2))
  for(let left=0;left<width;left++){
    const worst=states.map(()=>0)
    for(let right=left;right<width;right++){
      for(let i=0;i<states.length;i++)worst[i]=Math.max(worst[i],states[i][right])
      if(worst.every(s=>s===2))break
      if(left && states.every((s,i)=>s[left-1]<=worst[i]))break
      if(right+1<width && states.every((s,i)=>s[right+1]<=worst[i]))continue
      out.push(describe(day,m.start+left,m.start+right+1,base+left,votes))
    }
  }
}

export function rank(m: Poll, votes: Vote[]) {
  const candidates: Candidate[] = []
  if (!votes.length) return candidates
  m.dates.forEach((day, index) => {
    const base = index * (m.end - m.start)
    if (!m.duration) return flexibleWindows(day,m,base,votes,candidates)
    // Invitations created before flexible lengths keep their original duration.
    for (let start=m.start; start+m.duration<=m.end; start++) {
      const item=describe(day,start,start+m.duration,base+start-m.start,votes)
      if (item.available || item.changes.length) candidates.push(item)
    }
  })
  return candidates.sort((a,b) => b.available - a.available ||
    b.changes.length - a.changes.length || a.cost - b.cost ||
    (b.end-b.start) - (a.end-a.start))
}

export function topThree(items: Candidate[]) {
  // Prefer distinct time windows over minor variations of the same meeting.
  const result: Candidate[] = []
  for (const item of items) {
    if (!result.some(o => o.day === item.day && item.start < o.end && item.end > o.start)) result.push(item)
    if (result.length === 3) break
  }
  return result
}

export function fromWeeklyJson(raw: unknown) {
  const data = raw as {lecture_list?: unknown, lectureList?: unknown, lectures?: unknown}
  const courses = Array.isArray(raw) ? raw : data?.lecture_list ?? data?.lectureList ?? data?.lectures
  if (!Array.isArray(courses)) throw new Error('고정 시간표 JSON 형식을 확인해 주세요.')
  const week = emptyWeek().split('')
  for (const course of courses) {
    const times = course?.class_time_json ?? course?.classTimeJson ?? course?.classTimes ?? course?.classPlaceAndTimes
    if (!Array.isArray(times)) continue
    for (const time of times) {
      const {day, startMinute, endMinute} = time ?? {}
      if (![day, startMinute, endMinute].every(Number.isInteger) || day < 0 || day > 6 ||
          startMinute < 0 || endMinute > 1440 || startMinute >= endMinute) {
        throw new Error('수업 요일 또는 시간을 읽지 못했어요. 파일을 확인해 주세요.')
      }
      week.fill('1', day * perDay + Math.floor(startMinute / 15), day * perDay + Math.ceil(endMinute / 15))
    }
  }
  if (!week.includes('1')) throw new Error('시간이 지정된 일정을 찾지 못했어요.')
  return week.join('')
}

export function combineWeeks(current: string, imported: string) {
  return current.split('').map((slot, i) => slot === '1' ? '1' : imported[i]).join('')
}

export function sampleWeek(pixels: Uint8ClampedArray, width: number, days: number, first: number, last: number) {
  // Each 15-minute cell was scaled to 40 x 16. Ignore grid lines and small text.
  const week = emptyWeek().split('')
  for (let day = 0; day < days; day++) {
    for (let slot = first * 4; slot < last * 4; slot++) {
      let colored = 0
      for (let y = 2; y < 14; y++) {
        for (let x = 4; x < 36; x++) {
          const i = 4 * (((slot-first*4)*16 + y) * width + day*40+x)
          const r = pixels[i], g = pixels[i+1], b = pixels[i+2]
          if (pixels[i+3] > 100 && Math.max(r,g,b) - Math.min(r,g,b) >= 22) colored++
        }
      }
      if (colored > 135) week[day * perDay + slot] = '1'
    }
  }
  if (!week.includes('1')) throw new Error('색칠된 일정 칸을 찾지 못했어요. 영역을 다시 맞추거나 직접 입력해 주세요.')
  return week.join('')
}

export function example(): Room {
  const monday = addDays(today(), 7 - dayIndex(today()))
  const meeting: Meeting = {title:'스터디 첫 모임', start:68, end:84, duration:0,
    dates:[1,2,3].map(n => addDays(monday, n)), names:['지우','수현','정민','서연','민준'], id:'example', publicKey:''}
  const votes = meeting.names.map((name,i) => {
    const slots = empty(meeting).split('')
    slots.fill('1',4,10)
    if (i === 4) slots[4] = '2'
    if (i !== 2) slots.fill('1',24,29)
    slots.fill('1',32,36)
    if (i === 0 || i === 1) slots[35] = '2'
    return {id:String(i),name,slots:slots.join(''),version:1}
  })
  return {meeting, votes}
}
