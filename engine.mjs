import {predict,indicators,score,outcome} from './model.mjs'
import {readFileSync} from 'node:fs'
const archive=JSON.parse(readFileSync(new URL('news-factors.json',import.meta.url)))
const cap=(x,limit=1)=>Math.max(-limit,Math.min(limit,x))
const best=p=>p.indexOf(Math.max(...p))
export const reference=s=>s.endsWith('.KS')?'^KS11':s.endsWith('.KQ')?'^KQ11':s==='BTC-USD'?'ETH-USD':/-(USD|KRW|EUR)$/.test(s)?'BTC-USD':s==='^GSPC'?'^IXIC':'^GSPC'
export function polarity(title){
 const positive=/\b(beat[s]?|upgrades?|upgraded|buyback|record profit|outperforms?|surges?|rall(?:y|ies)|soars?|jumps?|gains?|raises? (?:guidance|outlook|target)|wins?|approval|surpass(?:es)?)\b|상향|호실적|흑자전환|흑자 전환|급등|사상 최고|수주|승인|어닝 서프라이즈|자사주 매입|돌파/i
 const negative=/\b(miss(?:es|ed)?|cuts? (?:guidance|target|outlook)|falls?|los(?:s|ses)|drops?|downgrad(?:e|es|ed)|plunges?|slumps?|tumbles?|crash(?:es)?|lawsuit|recall|ban|probe|sell-off|warning|sanctions?)\b|하향|어닝 쇼크|적자|급락|하락|소송|제재|금지|리콜|부진|규제|폭락/i
 return Number(positive.test(title))-Number(negative.test(title))
}
export function liveNews(s,meta,feed,now){
 const words=[s.split('.')[0],meta.kr,meta.name?.split(' ')[0],s.split('-')[0]].filter(a=>a&&a.length>=2).map(a=>a.toLowerCase().replaceAll(' ',''))
 if(feed?.stale||!feed?.items)return null
 const titles=feed.items.filter(a=>{
   const t=a.title.toLowerCase()
   return a.at<=now&&a.at>now-48*3600000&&words.some(w=>/^[a-z]{2,4}$/.test(w)?t.split(/[^a-z]+/).includes(w):t.replaceAll(' ','').includes(w))
 }).map(a=>[a.at,polarity(a.title)])
 return tone(titles,now)
}
export function tone(events,now){
 let signed=0,weight=0,pos=0,neg=0,total=0
 for(const [at,v] of events){
  const age=(now-at)/3600000
  if(age<0||age>=48)continue
  total++
  if(!v)continue
  const w=2**(-age/12)
  signed+=v*w;weight+=w;pos+=+(v>0);neg+=+(v<0)
 }
 return {value:signed/(weight+4),pos,neg,total}
}
function regime(bars){
 let vol=0
 return bars.map((b,i)=>{
   const r=i?Math.log(b.close/bars[i-1].close):0
   vol=.95*vol+.05*r*r
   const z=Math.sqrt(vol)||1
   return {end:b.end,fast:cap(r/(2*z)),slow:cap(Math.log(b.close/(bars[i-5]?.close||b.close))/(4*z))}
 })
}
function match(bars,market){
 const states=regime(market)
 let j=-1
 return bars.map(b=>{
   while(states[j+1]?.end<=b.end)j++
   return j<5||b.end-states[j].end>4*86400?null:states[j]
 })
}
function marketRate(i,h,bars,states,target,base){
 if(!target)return base
 let sum=0,counts=[0,0,0]
 for(let j=Math.max(60,i-h-1999);j<=i-h;j++){
   const other=states[j]
   if(!other)continue
   const d=(target.fast-other.fast)**2+(target.slow-other.slow)**2
   const w=1/(1+5*d)
   counts[outcome(bars[j].close,bars[j+h].close)]+=w;sum+=w
 }
 return counts.map((n,c)=>(n+120*base[c])/(sum+120))
}
export const config={local:.2,market:.2,news:.015}
export function blend(prev,market,tone,params=config){
 const {local,market:mw,news}=params
 const core=prev.base.map((b,k)=>b+local*(prev.p[k]-b))
 const withMarket=core.map((v,k)=>v+mw*(market[k]-prev.base[k]))
 const delta=Math.max(-withMarket[0],Math.min(withMarket[1],news*(tone?.value||0)))
 const p=[withMarket[0]+delta,withMarket[1]-delta,withMarket[2]]
 return {p,core,withMarket,newsDelta:delta,marketDelta:withMarket[0]-core[0]}
}
export function prepare(bars,market,h,s,interval){
 const F=indicators(bars),states=match(bars,market)
 return function at(i,live=null){
   const prev=predict(i,h,bars,F)
   if(!prev)return null
   const b=bars[i]
   const m=live?live.state:states[i]
   const rate=marketRate(i,h,bars,states,m,prev.base)
   const sentiment=live?live.news:archive[interval]?.[s]?.[b.end]??null
   return {i,time:b.time,end:b.end,prev,rate,sentiment,marketAt:m?.end,actual:bars[i+h]?outcome(b.close,bars[i+h].close):null,...blend(prev,rate,sentiment)}
 }
}
export function stats(rows,field){
 const n=rows.length
 if(!n)return null
 let loss=0,hit=0
 for(const r of rows){
  const p=field==='pOld'?r.prev.p:r[field]??r.prev[field]
  loss+=score(p,r.actual);hit+=+(best(p)===r.actual)
 }
 return {brier:loss/n,hit:hit/n}
}
export function upgrade(bars,bench,h,s,interval,meta,feed,now=Date.now()){
 const at=prepare(bars,bench?.bars||[],h,s,interval)
 if(!bars.length)return {forecast:null,validation:null}
 const news=liveNews(s,meta,feed,now)
 const state=bench&&!bench.stale&&bench.bars.length>5&&now/1000-bench.meta.quoteTime<4*86400?regime(bench.bars).at(-1):null
 const current=at(bars.length-1,{news,state})
 if(!current)return {forecast:null,validation:null}
 const rows=[]
 for(let i=bars.length-1-h;i>=0&&rows.length<500;i-=h){
  const r=at(i)
  if(!r)break
  rows.push(r)
 }
 const hasNews=rows.filter(r=>r.sentiment?.total)
 return {forecast:{...current.prev,...current,reference:reference(s),quoteAt:bench?.meta?.quoteTime,marketStale:!!bench?.stale,news,newsAt:feed?.fetched,partial:!!feed?.partial},
 validation:rows.length?{count:rows.length,first:rows.at(-1).i,old:stats(rows,'pOld'),base:stats(rows,'base'),revised:stats(rows,'p'),market:stats(rows,'withMarket'),newsCount:hasNews.length,marketCount:rows.filter(r=>r.marketAt).length,newsTest:stats(hasNews,'p'),noNews:stats(hasNews,'withMarket')}:null}
}
