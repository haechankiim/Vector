// All features use only information up to the close of the indexed bar.
const clip = (v, bound=3) => Math.max(-bound,Math.min(bound,v))
const round = x => Math.round(x*10000)/10000
export function indicators(bars) {
  let fast,slow,atr,gain=0,loss=0,vol=0,side=0,stop
  return bars.map(({open,close,high,low,volume}, i)=>{
    const prev=bars[i-1]?.close??close, delta=close-prev
    fast=(fast??close)+(close-(fast??close))*2/10
    slow=(slow??close)+(close-(slow??close))*2/22
    let tr=Math.max(high-low,Math.abs(high-prev),Math.abs(low-prev))
    atr= i<14 ? ((atr||0)*i+tr)/(i+1) : (13*atr+tr)/14
    gain=(13*gain+Math.max(delta,0))/14
    loss=(13*loss+Math.max(-delta,0))/14
    const rsi=(gain+loss)?100*gain/(gain+loss):50
    vol+=volume-(bars[i-20]?.volume??0)
    const rv=vol?volume*Math.min(i+1,20)/vol:1
    const unit=atr||1, momentum=(close-(bars[i-5]?.close??close))/unit
    const x=[(fast-slow)/unit,(close-fast)/unit,(rsi-50)/15,delta/unit,momentum/2,Math.log(1+rv)*1.6,Math.log(1+unit/close*100)]
      .map(v=>clip(v))
    let signal=null
    if(i>=40 && atr>0){
      const old=side, line=stop
      if(!side)side=close>=slow?1:-1
      else if((side===1 && close<stop)||(side===-1 && close>stop))side=-side
      const candidate=close-side*2.5*atr
      stop=old!==side?candidate:(side===1?Math.max(candidate,stop):Math.min(candidate,stop))
      if(i>=60 && old && old!==side)signal={side:side>0?'BUY':'SELL',line,atr,rsi,rv,ema:fast>slow?'상단':'하단'}
    }
    return {fast,slow,rsi,atr,rv,x,signal,stop,side}
  })
}
export const outcome=(a,b)=>b>a?0:b<a?1:2
const best=p=>p.indexOf(Math.max(...p))
export function score(p,y){return p.reduce((s,v,j)=>s+(v-Number(j===y))**2,0)}
// Keep the nearest k observations by evicting the farthest from a bounded max heap.
export function predict(i,h,bars,F) {
  const end=i-h, start=Math.max(60,end-1999), n=end-start+1
  if(n<150)return null
  const k=Math.min(120,Math.floor(3*Math.sqrt(n))), heap=[], counts=[0,0,0]
  const target=F[i].x
  for(let j=start;j<=end;j++){
    const y=outcome(bars[j].close,bars[j+h].close)
    counts[y]++
    const f=F[j].x
    let d=0
    for(let a=0;a<target.length;a++)d+=(target[a]-f[a])**2
    if(heap.length<k){
      let l=heap.length
      while(l>0){
        let parent=(l-1)>>1
        if(heap[parent].d>=d)break
        heap[l]=heap[parent]; l=parent
      }
      heap[l]={d,y}
    }else if(d<heap[0].d){
      let l=0
      while(l*2+1<k){
        let child=l*2+1
        if(child+1<k && heap[child+1].d>heap[child].d)child++
        if(heap[child].d<=d)break
        heap[l]=heap[child];l=child
      }
      heap[l]={d,y}
    }
  }
  const base=counts.map(c=>c/n),near=[0,0,0]
  for(const a of heap)near[a.y]++
  const p=base.map((v,j)=>(near[j]+v*60)/(k+60))
  return {p,base,k,n,near}
}
export function analyze(bars,h,signalsOnly=false) {
  const F=indicators(bars), last=bars.length-1
  const signals=[],series=[]
  for(let i=0;i<=last;i++){
    const f=F[i]
    series.push([f.fast,f.slow,f.stop??null,f.rsi,f.rv,f.side])
    if(f.signal) signals.push({...f.signal,i,ret:i+h<=last ? (bars[i+h].close/bars[i].close-1)*100:null})
  }
  if(signalsOnly)return {signals,series}
  let forecast=null, validation=null
  if(last>=0) forecast=predict(last,h,bars,F)
  let hit=0,bhit=0,bs=0,baseBs=0,count=0,first
  for(let i=last-h;i>=0 && count<500;i-=h){
    const test=predict(i,h,bars,F)
    if(!test)break
    const y=outcome(bars[i].close,bars[i+h].close)
    hit+=Number(best(test.p)===y);bhit+=Number(best(test.base)===y)
    bs+=score(test.p,y);baseBs+=score(test.base,y)
    count++;first=i
  }
  if(count)validation={count,first,hit:hit/count,baseHit:bhit/count,brier:round(bs/count),baseBrier:round(baseBs/count)}
  return {forecast,validation,series,signals}
}
