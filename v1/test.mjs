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
