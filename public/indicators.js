const Studies=(()=>{
 function ema(values,n){
  let last
  return values.map(v=>last=last==null?v:last+2*(v-last)/(n+1))
 }
 function wilder(values,n){
  let acc=0,count=0
  return values.map(v=>{
   if(v==null)return null
   count++
   if(count<=n){acc+=v;if(count<n)return null;acc/=n}
   else acc+=(v-acc)/n
   return acc
  })
 }
 function rsi(values,n){
  const d=values.map((v,i)=>i?v-values[i-1]:null)
  const gain=wilder(d.map(x=>x==null?null:Math.max(x,0)),n)
  const loss=wilder(d.map(x=>x==null?null:Math.max(-x,0)),n)
  return gain.map((g,i)=>g==null?null:g+loss[i]===0?50:100*g/(g+loss[i]))
 }
 function dmi(bars,n,smooth){
  const plus=[null],minus=[null],tr=[null]
  for(let i=1;i<bars.length;i++){
    const b=bars[i],a=bars[i-1],up=b.high-a.high,dn=a.low-b.low
    plus.push(up>dn&&up>0?up:0);minus.push(dn>up&&dn>0?dn:0)
    tr.push(Math.max(b.high-b.low,Math.abs(a.close-b.high),Math.abs(a.close-b.low)))
  }
  const atr=wilder(tr,n)
  const di=v=>wilder(v,n).map((x,i)=>x==null?null:atr[i]?100*x/atr[i]:0)
  const p=di(plus),m=di(minus)
  const dx=p.map((v,i)=>v==null?null:v+m[i]?100*Math.abs(v-m[i])/(v+m[i]):0)
  return [wilder(dx,smooth),p,m]
 }
 function bands(values,n,width){
  const a=[],b=[],c=[]
  for(let i=0;i<values.length;i++){
   if(i<n-1){a.push(null);b.push(null);c.push(null);continue}
   const w=values.slice(i+1-n,i+1)
   const avg=w.reduce((sum,v)=>sum+v,0)/n
   const dev=Math.sqrt(w.reduce((sum,v)=>sum+(v-avg)**2,0)/n)*width
   a.push(avg+dev);b.push(avg);c.push(avg-dev)
  }
  return [a,b,c]
 }
 function vwap(bars,interval,tz){
  const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:interval==='1d'?'UTC':tz})
  let key='',sum=0,volume=0
  return bars.map(b=>{
   const k=fmt.format(b.time*1000).slice(0,interval==='1d'?7:10)
   if(k!==key){sum=volume=0;key=k}
   sum+=(b.high+b.close+b.low)/3*b.volume;volume+=b.volume
   return volume?sum/volume:null
  })
 }
 function macd(values,fast,slow,signal){
  const b=ema(values,slow),m=ema(values,fast).map((v,i)=>v-b[i]),a=ema(m,signal)
  return [m,a,m.map((v,i)=>v-a[i])]
 }
 return {ema,rsi,dmi,bands,vwap,macd}
})()
if(typeof module!=='undefined')module.exports=Studies
