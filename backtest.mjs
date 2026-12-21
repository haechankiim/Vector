import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {reference,prepare,stats,blend,config} from './engine.mjs'
import {score} from './model.mjs'
const dir=process.argv[2]||'data',dev=process.argv.includes('--dev')
const us='NVDA AAPL TSLA MSFT AMZN META GOOGL AMD'.split(' '),symbols=[...us,'005930.KS','000660.KS','BTC-USD','ETH-USD']
const boundary=Date.parse('2025-01-01')/1000
const date=t=>new Date(t*1000).toISOString().slice(0,10)
const out=[]
// Resample complete UTC calendar months, retaining joint outcomes across symbols.
function paired(rows,h){
 const months=new Map()
 for(const r of rows){
   const key=date(r.end).slice(0,7),a=months.get(key)||[0,0,0]
   const hit=p=>Number(p.indexOf(Math.max(...p))===r.actual)
   a[0]++;a[1]+=score(r.p,r.actual)-score(r.prev.p,r.actual);a[2]+=hit(r.p)-hit(r.prev.p)
   months.set(key,a)
 }
 let seed=20261221+h
 const random=()=>{seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296}
 const units=[...months.values()],loss=[],hits=[]
 for(let j=0;j<5000;j++){
  let n=0,l=0,k=0
  for(let t=0;t<units.length;t++){
   const a=units[Math.floor(random()*units.length)]
   n+=a[0];l+=a[1];k+=a[2]
  }
  loss.push(l/n);hits.push(100*k/n)
 }
 const quantile=(a,d)=>{a.sort((u,v)=>u-v);return [a[125],a[4874]].map(v=>+v.toFixed(d))}
 return [...quantile(loss,6),...quantile(hits,2)]
}
function report(group,h,rows){
 if(!rows.length)return
 const row={group,h,n:rows.length,news:rows.filter(r=>r.sentiment?.total).length,first:date(Math.min(...rows.map(r=>r.end))),last:date(Math.max(...rows.map(r=>r.end)))}
 for(const field of ['pOld','base','core','withMarket','p']){
  const {brier,hit}=stats(rows,field)
  row[field+'B']=+brier.toFixed(6);row[field+'Hit']=+(hit*100).toFixed(2)
 }
 const ci=group==='Daily'?paired(rows,h):[]
 for(const [i,k] of ['brierDeltaLo','brierDeltaHi','hitDeltaLo','hitDeltaHi'].entries())row[k]=ci[i]??''
 out.push(row)
}
for(const interval of (dev?['1d']:['1d','1h'])){
 const load=s=>JSON.parse(read(dir+'/'+s+(interval==='1d'?'':'-1h')+'.json'))
 for(const h of [1,5,10]){
 const combined=[]
 for(const s of interval==='1d'?symbols:us){
  const bars=load(s),bench=load(reference(s)),at=prepare(bars,bench,h,s,interval)
  const rows=[]
  for(let i=bars.length-1-h;i>=209+h;i-=h){
   if(dev?bars[i+h].end>=boundary:bars[i].end<boundary)continue
   if(interval==='1h'&&(bars[i].time<Date.parse('2025-04-08')/1000||bars[i].time>=Date.parse('2025-05-24')/1000))continue
   const r=at(i);if(r)rows.push(r)
  }
  if(!dev)report(interval+' '+s,h,rows)
  combined.push(...rows)
 }
 if(dev){
   for(const local of [0,.1,.2,.4,1])for(const market of [0,.2,.35,.6]){
    if(local+market>1)continue
    let total=0
    for(const r of combined)total+=score(blend(r.prev,r.rate,null,{local,market,news:0}).p,r.actual)
    out.push({local,market,h,loss:total/combined.length})
   }
 }else{
 if(interval==='1d')report('Daily',h,combined)
 report(interval+' news',h,combined.filter(r=>r.sentiment?.total))
 }
 }
}
if(dev){
 const ranks=out.filter(r=>r.h===1).map(({local,market})=>({local,market,mean:out.filter(r=>r.local===local&&r.market===market).reduce((acc,r)=>acc+r.loss/3,0)})).sort((a,b)=>a.mean-b.mean)
 console.table(ranks)
 if(process.argv[4])write(process.argv[4],['local,market,meanBrier',...ranks.map(r=>Object.values(r).join(','))].join('\n')+'\n')
}else{
 console.log(config)
 console.table(out.filter(r=>r.group==='Daily'||r.group.endsWith('news')))
 write(process.argv[3]||'results.csv',[Object.keys(out[0]).join(','),...out.map(r=>Object.values(r).join(','))].join('\n')+'\n')
}
