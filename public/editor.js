const defaultsForChart=()=>({
 ema:[{on:true,n:9,c:'#b29aff'},{on:true,n:21,c:'#e7b06d'}],vol:true,atr:false,atrColor:'#8ec5f8',levels:{},
 vw:{on:false,c:'#5bcafa'},bb:{on:false,n:20,k:2,c:'#659be6',mid:'#99bce9'},
 rsi:{on:true,n:14,c:'#b69aff',low:30,high:70},
 macd:{on:false,a:12,b:26,n:9,c:'#65bdf5',signal:'#f7b873'},
 dmi:{on:false,n:14,smooth:14,c:'#e5b981',plus:'#39dcb4',minus:'#ff708a'}
})
let cfg=JSON.parse(localStorage.vectorChart||'null')||defaultsForChart()
let lines=[],levels=[],draft=null
const checked=v=>v?'checked':''
function settings(){
 draft=structuredClone(cfg);draft.levels[s]??=[]
 dialog(T('지표 및 보조선','Indicators & levels'),'<form id="editor"></form>')
 edit()
}
function edit(){
 const d=draft
 const toggle=(path,on,title)=>`<label><input type="checkbox" data-key="${path}" ${checked(on)}>${title}</label>`
 const num=(path,v,title='',min=1,max=1000,step=1)=>`<label>${title}<input type="number" required min="${min}" max="${max}" step="${step}" data-key="${path}" value="${v}" aria-label="${path}"></label>`
 const color=(path,v,label='')=>`<label>${label}<input type="color" data-key="${path}" value="${v}" aria-label="${path}"></label>`
 const remove=(kind,i)=>`<button type="button" data-remove="${kind}:${i}" aria-label="${T('삭제','Remove')}">${icon('x')}</button>`
 const add=(target,label)=>`<button type="button" data-add="${target}">+ ${label}</button>`
 const row=content=>`<div class="editrow">${content}</div>`
 const heading=(label,action='')=>`<div class="groupTitle">${label}${action}</div>`
 const n=T('기간','Length')
 $('editor').innerHTML=heading(T('이동평균선','Moving averages'),add('ema','EMA'))+
 d.ema.map((a,j)=>row(toggle('ema.'+j+'.on',a.on,'EMA')+num('ema.'+j+'.n',a.n,n)+color('ema.'+j+'.c',a.c)+remove('ema',j))).join('')+
 heading(esc(s)+T(' · 수평 보조선',' · Price levels'),add('level',T('가격선','Level')))+
 d.levels[s].map((a,j)=>row(toggle('level.'+j+'.on',a.on,T('가격','Price'))+num('level.'+j+'.price',a.price,'',.00000001,1e12,'any')+color('level.'+j+'.c',a.c)+remove('level',j))).join('')+
 heading(T('차트 오버레이','Overlays'))+
 row(toggle('vw.on',d.vw.on,'VWAP')+T(interval==='1d'?'월별 초기화':'거래일별 초기화',interval==='1d'?'Monthly reset':'Session reset')+color('vw.c',d.vw.c))+
 row(toggle('bb.on',d.bb.on,T('볼린저 밴드','Bollinger'))+num('bb.n',d.bb.n,n,2)+num('bb.k',d.bb.k,'σ',.1,10,.1)+color('bb.c',d.bb.c,'±')+color('bb.mid',d.bb.mid,T('중심','Mid')))+
 row(toggle('vol',d.vol,T('거래량','Volume'))+toggle('atr',d.atr,T('ATR 추적선','ATR trail'))+color('atrColor',d.atrColor))+
 heading(T('보조 지표','Oscillators'))+
 row(toggle('rsi.on',d.rsi.on,'RSI')+num('rsi.n',d.rsi.n,n,2)+num('rsi.low',d.rsi.low,T('하단','Low'),0,99)+num('rsi.high',d.rsi.high,T('상단','High'),1,100)+color('rsi.c',d.rsi.c))+
 row(toggle('macd.on',d.macd.on,'MACD')+num('macd.a',d.macd.a,T('단기','Fast'))+num('macd.b',d.macd.b,T('장기','Slow'))+num('macd.n',d.macd.n,T('신호','Signal'))+color('macd.c',d.macd.c)+color('macd.signal',d.macd.signal))+
 row(toggle('dmi.on',d.dmi.on,'ADX & DI')+num('dmi.n',d.dmi.n,'DI',2)+num('dmi.smooth',d.dmi.smooth,'ADX',2)+color('dmi.c',d.dmi.c,'ADX')+color('dmi.plus',d.dmi.plus,'+')+color('dmi.minus',d.dmi.minus,'−'))+
 `<p class="hint">${T('표시 설정은 이 브라우저에 저장됩니다. 매매 신호와 확률 모델의 파라미터는 고정됩니다.','Chart settings are saved locally. Changes do not affect signal or forecast parameters.')}</p><div id="editError"></div><div class="savebar"><button type="button" id="restore">${T('기본값 복원','Reset defaults')}</button><button class="primary" id="save" type="submit">${T('차트에 적용','Apply to chart')}</button></div>`
 $('editor').oninput=e=>{
  const el=e.target
  if(!el.dataset.key)return
  const path=el.dataset.key.split('.'),key=path.pop()
  let obj=path[0]==='level'?{level:d.levels[s]}:d
  for(const k of path)obj=obj[k]
  obj[key]=el.type==='checkbox'?el.checked:el.type==='number'?el.valueAsNumber:el.value
 }
 $('editor').onclick=e=>{
  const b=e.target.closest('button')
  if(!b||b.type==='submit')return
  if(b.id==='restore'){draft=defaultsForChart();draft.levels={...d.levels,[s]:[]}}
  if(b.dataset.remove){
   const [kind,j]=b.dataset.remove.split(':')
   ;(kind==='ema'?d.ema:d.levels[s]).splice(+j,1)
  }
  if(b.dataset.add==='ema')d.ema.push({on:true,n:50,c:'#59cfe3'})
  if(b.dataset.add==='level')d.levels[s].push({on:true,price:D?.meta.price||1,c:'#ffca73'})
  edit()
 }
 $('editor').onsubmit=e=>{
  e.preventDefault()
  if(d.macd.a>=d.macd.b||d.rsi.low>=d.rsi.high){
    $('editError').textContent=T('MACD 단기는 장기보다, RSI 하단은 상단보다 작아야 합니다.','MACD fast must be below slow and RSI low below high.');return
  }
  cfg=d;persist();$('dialog').close();indicators()
 }
}
function persist(){localStorage.vectorChart=JSON.stringify(cfg)}
function clearStudies(){
 for(const a of lines.slice().reverse())chart.removeSeries(a.series)
 for(const a of levels)candles.removePriceLine(a)
 lines=[];levels=[];$('paneLabels').innerHTML=''
}
function indicators(){
 if(!D)return
 const saved=chart.timeScale().getVisibleLogicalRange()
 clearStudies()
 const c=cfg,bs=D.bars,values=bs.map(b=>b.close),precision=D.meta.precision
 volume.applyOptions({visible:c.vol})
 chart.priceScale('right').applyOptions({scaleMargins:{top:.14,bottom:c.vol?.29:.14}})
 let pane=0
 const line=(name,arr,color,j=0,style=0,width=1,hist=false)=>{
  const decimals=j?Math.min(8,Math.max(2,precision)):precision
  const series=chart.addSeries(hist?L.HistogramSeries:L.LineSeries,{color,lineWidth:width,lineStyle:style,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false,priceFormat:{type:'price',precision:decimals,minMove:10**(-decimals)}},j)
  series.setData(arr.flatMap((value,i)=>Number.isFinite(value)?[{value,time:bs[i].time,...(hist?{color:value>=0?'#34bf9b99':'#f4738699'}:{})}]:[]))
  lines.push({name,arr,color,j,series})
  return series
 }
 for(const a of c.ema)if(a.on)line('EMA '+a.n,Studies.ema(values,a.n),a.c,0,0,2)
 if(c.atr)line('ATR',D.series.map(f=>f[2]),c.atrColor,0,2)
 if(c.vw.on)line('VWAP',Studies.vwap(bs,interval,D.meta.tz),c.vw.c,0,0,2)
 if(c.bb.on)Studies.bands(values,c.bb.n,c.bb.k).forEach((v,i)=>line(['BB+','BB','BB−'][i],v,i===1?c.bb.mid:c.bb.c,0,i===1?2:0))
 for(const a of c.levels[s]||[])if(a.on)levels.push(candles.createPriceLine({price:a.price,color:a.c,lineWidth:1,lineStyle:2,axisLabelVisible:true,title:''}))
 if(c.rsi.on){
  const a=c.rsi,rs=line('RSI '+a.n,Studies.rsi(values,a.n),a.c,++pane,0,2)
  for(const price of [a.low,a.high])rs.createPriceLine({price,color:'#747c95',lineWidth:1,lineStyle:2,axisLabelVisible:true})
 }
 if(c.macd.on){
  const a=c.macd,[m,signal,hist]=Studies.macd(values,a.a,a.b,a.n)
  line('Hist',hist,'#aab9cd',++pane,0,1,true)
  line('MACD',m,a.c,pane,0,2);line(T('신호','Signal'),signal,a.signal,pane)
 }
 if(c.dmi.on){
  const a=c.dmi,[adx,p,m]=Studies.dmi(bs,a.n,a.smooth)
  line('ADX',adx,a.c,++pane,0,2);line('+DI',p,a.plus,pane);line('−DI',m,a.minus,pane)
 }
 $('canvas').style.setProperty('--extra',pane*126+'px')
 chart.panes().forEach((p,j)=>{
   p.setStretchFactor(j?1:3.4)
   if(j)p.priceScale('right').applyOptions({scaleMargins:{top:.28,bottom:.1}})
 })
 if(saved)chart.timeScale().setVisibleLogicalRange(saved)
 if($('showline'))$('showline').innerHTML=(c.atr?T('추적선 숨기기','Hide trail'):T('추적선 보기','Show trail'))+icon('chevron-right')
 legend(bs.length-1);pins()
}
function studyLegend(i){
 let main='',panels=''
 const panes=chart.panes()
 let y=0
 for(let j=0;j<panes.length;j++){
  const html=lines.filter(a=>a.j===j).map(a=>`<span style="color:${a.color}">${a.name}　${a.arr[i]==null?'—':j?fmt(a.arr[i],Math.max(D.meta.precision,2)):prices(a.arr[i])}</span>`).join('')
  if(j)panels+=`<div style="top:${y+5}px">${html}</div>`
  else main=html
  y+=panes[j].getHeight()+1
 }
 $('paneLabels').innerHTML=panels
 return main
}
$('settings').onclick=settings

