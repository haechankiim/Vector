import test from 'node:test'
import assert from 'node:assert/strict'
import {indicators,analyze} from './model.mjs'
import {parseNews,normalize,check,cached} from './feeds.mjs'
const bars=Array.from({length:850},(_,i)=>{
  const close=100+Math.sin(i*.23)*10+Math.cos(i*.031)*7+i*.05
  return {open:close-.2,close,high:close+.5,low:close-.5,volume:200+i%53}
})
test('추가된 봉은 이전 신호를 바꾸지 않음',()=>{
  const short=indicators(bars.slice(0,540))
  assert.deepEqual(short,indicators(bars).slice(0,540))
  const {signals}=analyze(bars,5)
  assert.ok(signals.length>10)
  for(const a of signals)assert.ok(a.side==='BUY'?bars[a.i].close>a.line:bars[a.i].close<a.line)
})
test('확률 합, 과거 표본 수 및 최소 학습 구간',()=>{
  for(const h of [1,5,10]){
    const {forecast:f,validation:v}=analyze(bars,h)
    assert.ok(Math.abs(f.p.reduce((a,b)=>a+b)-1)<1e-10)
    assert.equal(f.near.reduce((a,b)=>a+b),f.k)
    assert.equal(f.n,bars.length-h-60)
    assert.equal(v.first+v.count*h,bars.length-1)
    assert.equal(analyze(bars.slice(0,209+h),h).forecast,null)
  }
})
test('검증 결과가 과거 시점별 독립 재실행과 일치',()=>{
  const b=bars.slice(0,300),h=5
  const v=analyze(b,h).validation
  let score=0,hits=0
  for(let i=v.first;i<b.length-h;i+=h){
    const f=analyze(b.slice(0,i+1),h).forecast
    const y=b[i+h].close>b[i].close?0:b[i+h].close<b[i].close?1:2
    hits+=Number(f.p.indexOf(Math.max(...f.p))===y)
    score+=f.p.reduce((a,p,j)=>a+(p-Number(j===y))**2,0)
  }
  assert.equal(v.hit,hits/v.count)
  assert.equal(v.brier,Number((score/v.count).toFixed(4)))
})
test('보합은 하락과 별도로 처리',()=>{
  const f=analyze(Array(350).fill(bars[0]),1)
  assert.deepEqual(f.forecast.p,[0,0,1])
  assert.equal(f.validation.brier,0)
})
test('정규장 종료 시점의 중복 시세 제거 및 미완성 봉 판정',()=>{
  const session={start:9000,end:10800}
  const data={meta:{currentTradingPeriod:{regular:session},tradingPeriods:[[session]],regularMarketTime:10800},timestamp:[9000,9900,10800],indicators:{quote:[{open:[10,11,12],high:[11,12,12],low:[10,11,12],close:[11,12,12],volume:[10,11,0]}]}}
  assert.equal(normalize(data,'15m',11000).bars.length,2)
  assert.equal(normalize(data,'15m',10500).provisional,true)
  assert.equal(normalize(data,'15m',11000).provisional,false)
})
test('잘못된 티커와 기사 링크 필터링',()=>{
  assert.throws(()=>check('../x'))
  const feed=url=>'<item><title>분기 매출 증가</title><link>'+url+'</link><pubDate>'+new Date().toUTCString()+'</pubDate></item>'
  assert.equal(parseNews(feed('javascript:alert(1)'),true).length,0)
  assert.equal(parseNews(feed('https://example.org'),true)[0].kind,'실적')
})
test('데이터 제공처 오류 시 이전 응답임을 명시',async()=>{
  await cached('test',0,async()=>({value:4}))
  const fallback=await cached('test',0,async()=>{throw Error('test')})
  assert.equal(fallback.stale,true)
  assert.equal(fallback.value,4)
})

import studies from './public/indicators.js'
import journal from './public/journal.js'
import {prepare,liveNews,polarity,blend,tone,upgrade,reference} from './engine.mjs'
test('RSI / DMI 초기 구간, 단조 상승과 보합',()=>{
 const c=Array.from({length:100},(_,i)=>100+i)
 const r=studies.rsi(c,14)
 assert.equal(r[13],null);assert.equal(r[14],100)
 assert.equal(studies.rsi(c.map(()=>2),14).at(-1),50)
 const [a,p,m]=studies.dmi(c.map(close=>({high:close+1,low:close-1,close})),14,14)
 assert.equal(a[26],null);assert.equal(a[27],100)
 assert.equal(p[15],50);assert.equal(m.at(-1),0)
})
test('EMA / 볼린저 밴드 / MACD 기준 계산',()=>{
 assert.deepEqual(studies.ema([10,12,13],3),[10,11,12])
 const [a,b,c]=studies.bands([1,2,3],2,2)
 assert.deepEqual([a.at(-1),b.at(-1),c.at(-1)],[3.5,2.5,1.5])
 assert.deepEqual(studies.macd([1,1,1],12,26,9),Array(3).fill([0,0,0]))
})
test('VWAP 거래량 가중, 일자 및 월 경계 초기화',()=>{
 const dataset=[0,600,86400,32*86400].map((time,i)=>({high:i+1,low:i+1,close:i+1,time,volume:i===1?3:1}))
 assert.deepEqual(studies.vwap(dataset,'15m','UTC'),[1,1.75,3,4])
 assert.deepEqual(studies.vwap(dataset,'1d','UTC'),[1,1.75,2,4])
})
test('시장 및 종목 미래 봉 제거 시 과거 확률 일치',()=>{
 const a=bars.map((b,i)=>({...b,time:i*3600,end:(i+1)*3600}))
 const b=a.map(x=>({...x,end:x.end+60}))
 const before=prepare(a.slice(0,601),b.slice(0,600),5,'TEST','1h')(600)
 const after=prepare(a,b,5,'TEST','1h')(600)
 assert.deepEqual(before.p,after.p)
 assert.ok(after.marketAt<after.end)
 assert.deepEqual(after.prev.p,analyze(a.slice(0,601),5).forecast.p)
 assert.equal(reference('005930.KS'),'^KS11')
})
test('뉴스 미래 기사, 무관 종목, 48시간 경과 제외 및 영향 제한',()=>{
 const now=Date.now()
 const items=[['NVDA upgrades',0],['AAPL beats',0],['NVDA lawsuit',1],['NVDA falls',-49*3600000]].map(([title,d])=>({title,at:now+d}))
 const x=liveNews('NVDA',{name:'Nvidia'},{items},now)
 assert.equal(x.total,1);assert.equal(x.pos,1)
 assert.equal(polarity('삼성전자 실적 부진'),-1)
 assert.equal(polarity('엔비디아 목표가 상향'),1)
 const y=tone(Array(500).fill([now,-1]),now)
 const r=blend({base:[.5,.4,.1],p:[.6,.3,.1]},[.4,.5,.1],y)
 assert.ok(r.newsDelta>-.015&&r.newsDelta<0)
 assert.ok(Math.abs(r.p.reduce((a,b)=>a+b)-1)<1e-12)
 assert.equal(liveNews('NVDA',{},null,now),null)
})
test('시장과 뉴스 수신 실패 시 확률과 출처 상태',()=>{
 const r=upgrade(bars,null,5,'TEST','1d',{},null)
 assert.equal(r.forecast.marketAt,undefined)
 assert.equal(r.forecast.marketDelta,0)
 assert.equal(r.forecast.newsDelta,0)
 assert.deepEqual(r.forecast.p,r.forecast.core)
})
test('실사용 예측은 갱신해도 바뀌지 않고 미래 마감 이후에만 집계',()=>{
 const f={p:[.8,.2,0],withMarket:[.79,.21,0],prev:{p:[.4,.6,0]}}
 const data={s:'ABC',interval:'1h',h:1,f,now:10001,bars:[{time:1,end:10,close:100}]}
 let {records}=journal.appendForecast([],data)
 data.f={...f,p:[.2,.8,0]}
 journal.appendForecast(records,data)
 assert.equal(records.length,1);assert.equal(records[0].p[0],.8)
 data.bars.push({time:10,end:20,close:101});data.now=20001
 const stats=journal.forwardScores(journal.appendForecast(records,data).items)
 assert.equal(stats.current.hit,1);assert.equal(stats.previous.hit,0)
 assert.equal(stats.done,1);assert.equal(stats.pending,1)
})
