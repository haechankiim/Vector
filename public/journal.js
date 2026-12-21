// Retain the first forecast the user saw for each origin bar. Never replace it on refresh.
function appendForecast(records,{s,interval,h,bars,f,now}){
 const byTime=new Map(bars.map((b,i)=>[b.time,i]))
 const items=records.filter(r=>r.s===s&&r.interval===interval&&r.h===h)
 for(const r of items){
  if(r.actual!=null||r.expired)continue
  const k=byTime.get(r.time)
  if(k==null){if(r.time<bars[0].time)r.expired=true;continue}
  const target=bars[k+h]
  if(!target)continue
  if(target.end*1000<=r.saved||Math.abs(bars[k].close/r.price-1)>.00001){r.expired=true;continue}
  r.actual=target.close>r.price?0:target.close<r.price?1:2
 }
 const last=bars.at(-1)
 if(!items.some(r=>r.time===last.time)){
  const rec={s,interval,h,time:last.time,price:last.close,saved:now,p:f.p,without:f.withMarket,old:f.prev.p,news:f.news?.total||0}
  records.push(rec);items.push(rec)
 }
 return {records:records.slice(-2500),items}
}
function forwardScores(items){
 const resolved=items.filter(r=>r.actual!=null)
 const calc=field=>{
  let hit=0,bs=0
  for(const r of resolved){
   const p=r[field]
   hit+=Number(p.indexOf(Math.max(...p))===r.actual)
   bs+=p.reduce((a,x,i)=>a+(x-Number(i===r.actual))**2,0)
  }
  return {hit:hit/resolved.length,brier:bs/resolved.length}
 }
 return {done:resolved.length,pending:items.filter(r=>r.actual==null&&!r.expired).length,expired:items.filter(r=>r.expired).length,
 current:resolved.length?calc('p'):null,previous:resolved.length?calc('old'):null,noNews:resolved.length?calc('without'):null}
}
if(typeof module!=='undefined')module.exports={appendForecast,forwardScores}

