'use strict'
const $=id=>document.getElementById(id), all=q=>[...document.querySelectorAll(q)]
const icon=name=>`<svg class="ico" aria-hidden="true"><use href="/vendor/icons.svg#${name}"/></svg>`
all('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon))
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const fmt=(n,d=2)=>n==null?'—':n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
const pct=n=>fmt(n*100,1)+'%',sign=n=>n==null?'—':(n>0?'+':'')+fmt(n)+'%',cls=n=>n>0?'up':n<0?'down':''
const stamp=(t,tz='Asia/Seoul')=>new Date(t).toLocaleString('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
const age=t=>{const m=(Date.now()-t)/60000;return m<1?'방금 전':m<60?Math.floor(m)+'분 전':m<1440?Math.floor(m/60)+'시간 전':Math.floor(m/1440)+'일 전'}
const prices=n=>fmt(n,D?.meta.precision??2)
let s=localStorage.symbol||'NVDA',interval='1d',h=5,n=window.innerWidth<620?60:120,auto=true,D=null,N=null,req=0,newsReq=0,selected=-1,items=[],timer
let starred=JSON.parse(localStorage.starred||'[]')
const defaults=['NVDA','TSLA','AAPL','PLTR','005930.KS','000660.KS','BTC-USD','ETH-USD']
const aliases={'NVDA':'엔비디아','TSLA':'테슬라','AAPL':'애플','PLTR':'팔란티어','005930.KS':'삼성전자','000660.KS':'SK하이닉스','BTC-USD':'비트코인','ETH-USD':'이더리움'}
const names={'^GSPC':'S&P 500','^IXIC':'NASDAQ','^KS11':'KOSPI','BTC-USD':'BTC/USD','KRW=X':'USD/KRW','^VIX':'VIX'}
const barDate=(b,short=false)=>{
  let st=stamp(b.time*1000,interval==='1d'?'UTC':D.meta.tz)
  return interval==='1d'?st.slice(short?5:0,10):st.slice(short?5:0)
}
const label=()=>h+'봉'
async function api(path){
  const r=await fetch('/api/'+path)
  const data=await r.json()
  if(!r.ok)throw Error(data.error)
  return data
}
function notice(msg){$('notice').hidden=!msg;$('notice').textContent=msg}
function dialog(title,body){
  $('dialogTitle').textContent=title;$('detail').innerHTML=body
  if(!$('dialog').open)$('dialog').showModal()
  $('detail').scrollTop=0
}
$('close').onclick=()=>$('dialog').close()
$('dialog').onclick=e=>{if(e.target===$('dialog'))$('dialog').close()}
function searchList(rows,caption){
  items=rows;selected=-1
  $('results').innerHTML=`<small>${caption}</small>`+rows.map((a,i)=>`<button data-choice="${i}"><strong>${esc(a.s)}</strong><span>${esc(a.name)}</span>${starred.includes(a.s)?'★':''}</button>`).join('')
  $('results').hidden=false
}
function direct(v){
  let q=v.trim().toUpperCase()
  if(/^\d{6}$/.test(q))q+=['247540','086520'].includes(q)?'.KQ':'.KS'
  if(['BTC','ETH','XRP','SOL'].includes(q))q+='-USD'
  if(!/^[A-Z0-9^][A-Z0-9=.^-]{0,23}$/.test(q))return null
  return q
}
async function look(q,go=false){
  if(!q)return searchList([...new Set([...starred,...defaults])].slice(0,12).map(s=>({s,name:aliases[s]||''})),'관심 종목 · 빠른 검색')
  const match=Object.entries(aliases).find(([,name])=>name===q)
  if(go&&match)return choose(match[0])
  const code=direct(q)
  if(go && code && (['BTC','ETH','SOL','XRP'].includes(q.toUpperCase())||/^\d{6}$/.test(q)||/[.=^-]/.test(q)))return choose(code)
  searchList(code?[{s:code,name:'티커로 조회'}]:[],'검색 중…')
  let rows=[]
  try{rows=(await api('search?q='+encodeURIComponent(q))).items}catch{}
  if($('ticker').value.trim()!==q||document.activeElement!==$('ticker'))return
  if(code && !rows.some(x=>x.s===code))rows.push({s:code,name:'티커로 조회'})
  if(go&&rows.length)return choose(rows.find(a=>a.s===code)?.s&&q===q.toUpperCase()?code:rows[0].s)
  searchList(rows,rows.length?'검색 결과':'검색 결과가 없습니다. 거래소 티커로 검색하세요.')
}
$('ticker').onfocus=()=>look($('ticker').value.trim())
$('ticker').oninput=e=>{clearTimeout(timer);items=[];selected=-1;timer=setTimeout(()=>look(e.target.value.trim()),280)}
$('ticker').onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Enter'){clearTimeout(timer);if(selected>=0)choose(items[selected].s);else if(e.target.value.trim())look(e.target.value.trim(),true)}
  if(['ArrowDown','ArrowUp'].includes(e.key)&&items.length){
    e.preventDefault();selected=(selected+(e.key==='ArrowDown'?1:-1)+items.length)%items.length
    all('#results button').forEach((a,i)=>a.classList.toggle('selected',selected===i))
  }
}
$('results').onclick=e=>{let b=e.target.closest('button');if(b)choose(items[b.dataset.choice].s)}
document.addEventListener('click',e=>{
  if(!e.target.closest('.search')){$('results').hidden=true;clearTimeout(timer)}
  if(!e.target.closest('.indicator'))$('options').hidden=true
})
document.addEventListener('keydown',e=>{
  if($('dialog').open)return
  if(e.key==='/'&&document.activeElement!==$('ticker')){e.preventDefault();$('ticker').focus()}
  if(e.key==='Escape'){
    $('ticker').blur();$('results').hidden=true;$('options').hidden=true
    if($('terminal').classList.contains('full'))$('expand').click()
  }
})
function choose(code){
  clearTimeout(timer)
  $('ticker').value='';$('ticker').blur();$('results').hidden=true
  s=code;N=null;load(true);loadNews()
}
$('favorite').onclick=()=>{
  starred=starred.includes(s)?starred.filter(a=>a!==s):[s,...starred]
  localStorage.starred=JSON.stringify(starred);star()
}
function star(){
  $('favorite').classList.toggle('on',starred.includes(s))
  $('favorite').title=starred.includes(s)?'관심 종목에서 삭제':'관심 종목에 추가'
  $('favorite').setAttribute('aria-label',$('favorite').title)
}
async function tape(){
  try{
    const data=await api('tape')
    $('tape').innerHTML=data.rows.map(a=>{
      let v=a.values||[],min=Math.min(...v),max=Math.max(...v)
      let points=v.map((x,i)=>`${i*48/(v.length-1||1)},${18-(x-min)/(max-min||1)*16}`).join(' ')
      return `<button data-s="${a.s}" title="${a.at?stamp(a.at*1000)+' KST':''}${data.stale?' · 이전 응답':''}">${names[a.s]} <strong>${fmt(a.price)}</strong><span class="${cls(a.change)}">${sign(a.change)}</span><svg class="spark ${cls(a.change)}" viewBox="0 0 48 20"><polyline points="${points}" stroke="currentColor" fill="none" stroke-width="1.4"/></svg></button>`
    }).join('')
  }catch{$('tape').textContent='시장 지표 수신 지연'}
}
$('tape').onclick=e=>{let b=e.target.closest('button');if(b)choose(b.dataset.s)}
const L=LightweightCharts,green='#3adab0',red='#ff7288'
const chart=L.createChart($('chart'),{
  autoSize:true,layout:{background:{color:'#12151b'},textColor:'#8c95a6',fontSize:11,fontFamily:'Arial, sans-serif',attributionLogo:false},
  grid:{vertLines:{visible:false},horzLines:{color:'#22262e'}},
  crosshair:{mode:L.CrosshairMode.Normal,vertLine:{color:'#677083',labelBackgroundColor:'#363b4b'},horzLine:{color:'#677083',labelBackgroundColor:'#363b4b'}},
  rightPriceScale:{borderVisible:false,scaleMargins:{top:.13,bottom:.28},minimumWidth:62},
  timeScale:{borderColor:'#262b34',minBarSpacing:.05,rightOffset:6},
  localization:{locale:'ko-KR'}
})
const candles=chart.addSeries(L.CandlestickSeries,{upColor:green,downColor:red,wickUpColor:green,wickDownColor:red,borderVisible:false,priceLineStyle:2})
const volume=chart.addSeries(L.HistogramSeries,{priceScaleId:'vol',priceFormat:{type:'volume'},lastValueVisible:false,priceLineVisible:false})
volume.priceScale().applyOptions({scaleMargins:{top:.84,bottom:.07}})
const avgs=['#b29aff','#e7b06d','#8ec5f8'].map((color,i)=>chart.addSeries(L.LineSeries,{color,lineWidth:i===2?1:2,lineStyle:i===2?2:0,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false}))
function legend(i){
  if(!D)return
  if(!D.bars[i])i=D.bars.length-1
  let b=D.bars[i],f=D.series[i]
  $('legend').innerHTML=`<span>${barDate(b,true)}</span>`+['시','고','저','종'].map((k,j)=>`<span>${k} <b class="${cls(b.close-b.open)}">${prices([b.open,b.high,b.low,b.close][j])}</b></span>`).join('')+(f && $('ema9').checked?`<span style="color:#b29aff">EMA 9　${prices(f[0])}</span>`:'')+(f && $('ema21').checked?`<span style="color:#e7b06d">EMA 21　${prices(f[1])}</span>`:'')+($('vol').checked?`<span>거래량 ${Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2}).format(b.volume)}</span>`:'')
}
chart.subscribeCrosshairMove(p=>{if(D)legend(p.time&&p.logical!=null?Math.round(p.logical):D.bars.length-1)})
let pinFrame
function pins(){cancelAnimationFrame(pinFrame);pinFrame=requestAnimationFrame(paint)}
function paint(){
  const layer=$('pins'),ts=chart.timeScale(),range=ts.getVisibleLogicalRange()
  if(!D||!range){layer.innerHTML='';return}
  const html=[],last={BUY:-100,SELL:-100}
  if($('signals').classList.contains('on'))for(const signal of D.signals){
    const i=signal.i
    if(i<range.from||i>range.to)continue
    const b=D.bars[i],buy=signal.side==='BUY',x=ts.timeToCoordinate(b.time)
    const radius=Math.min(4,Math.ceil(17*(range.to-range.from)/ts.width()))
    const local=D.bars.slice(Math.max(0,i-radius),i+radius+1)
    const y=candles.priceToCoordinate(buy?Math.min(...local.map(a=>a.low)):Math.max(...local.map(a=>a.high)))
    if(x==null||y==null||x<5||x>ts.width()-5)continue
    let tiny=x-last[signal.side]<49||x<22||x>ts.width()-22
    if(!tiny)last[signal.side]=x
    html.push(`<button class="pin ${buy?'buy':'sell'} ${tiny?'tiny':''}" style="left:${x}px;top:${y+(buy?1:-1)*(tiny?9:21)}px" data-signal="${i}" title="${barDate(b)} · ${signal.side} · ${prices(b.close)} · ${reason(signal)}">${signal.side}</button>`)
  }
  if(N&&$('events').classList.contains('on')){
    let seen=-100
    const groups=new Map()
    for(const item of relevant()){
      const i=D.bars.findLastIndex(b=>b.start<=item.at/1000)
      if(i<0||i<range.from||i>range.to||item.at/1000>=D.bars[i].end)continue
      if(!groups.has(i))groups.set(i,[])
      groups.get(i).push(item)
    }
    for(const [i,group] of [...groups].reverse()){
      const x=ts.timeToCoordinate(D.bars[i].time)
      if(x==null||x-seen<22)continue
      seen=x
      html.push(`<button class="event" data-event="${i}" style="left:${x}px;bottom:19px" title="${esc(group[0].title)}">N</button>`)
    }
  }
  layer.innerHTML=html.join('')
}
chart.timeScale().subscribeVisibleLogicalRangeChange(pins)
new ResizeObserver(pins).observe($('canvas'))
for(let type of ['wheel','pointermove','pointerup','touchmove'])$('canvas').addEventListener(type,e=>{if(type!=='pointermove'||e.buttons)pins()},{passive:true})
function range(){
  if(!D)return
  const size=D.bars.length,amount=n||size
  chart.priceScale('right').applyOptions({autoScale:true})
  chart.timeScale().setVisibleLogicalRange({from:Math.max(-1,size-amount),to:size+Math.min(12,Math.ceil(amount*.045))})
  all('#ranges button').forEach(b=>b.classList.toggle('on',+b.dataset.n===n))
  pins()
}
function draw(reset){
  const original=chart.timeScale().getVisibleLogicalRange(),m=D.meta
  const tf=t=>interval==='1d'?stamp(t*1000,'UTC').slice(0,10):stamp(t*1000,m.tz)
  chart.applyOptions({timeScale:{timeVisible:interval!=='1d',secondsVisible:false,tickMarkFormatter:(t,type)=>type===0?tf(t).slice(0,4):type===1?Number(tf(t).slice(5,7))+'월':type===2?tf(t).slice(5,10):tf(t).slice(11)},localization:{timeFormatter:tf}})
  const priceFormat={type:'price',precision:m.precision,minMove:10**(-m.precision)}
  candles.applyOptions({priceFormat});candles.setData(D.bars)
  volume.setData(D.bars.map(b=>({time:b.time,value:b.volume,color:b.close>=b.open?'#28796999':'#a7485999'})))
  avgs.forEach((a,j)=>{a.applyOptions({priceFormat});a.setData(D.series.flatMap((v,i)=>v[j]==null?[]:[{time:D.bars[i].time,value:v[j]}]))})
  indicators()
  if(reset||!original)range()
  else chart.timeScale().setVisibleLogicalRange(original)
  pins()
}
function indicators(){
  avgs.forEach((a,j)=>a.applyOptions({visible:$(['ema9','ema21','atr'][j]).checked}))
  volume.applyOptions({visible:$('vol').checked})
  if($('showline'))$('showline').innerHTML=($('atr').checked?'추적선 숨기기':'추적선 보기')+icon('chevron-right')
  if(D)legend(D.bars.length-1)
  pins()
}
$('settings').onclick=()=>$('options').hidden=!$('options').hidden
$('options').onchange=indicators
for(const id of ['signals','events'])$(id).onclick=()=>{$(id).classList.toggle('on');pins()}
$('ranges').onclick=e=>{if(e.target.dataset.n!=null){n=+e.target.dataset.n;range()}}
$('reset').onclick=()=>{n=120;range()}
$('expand').onclick=()=>{
  let full=$('terminal').classList.toggle('full')
  $('expand').innerHTML=icon(full?'shrink':'expand')
  document.body.style.overflow=full?'hidden':''
  setTimeout(pins,80)
}
$('interval').onclick=e=>{
  if(!e.target.dataset.i)return
  interval=e.target.dataset.i
  all('#interval button').forEach(b=>b.classList.toggle('on',b.dataset.i===interval))
  load(true)
}
$('horizon').onchange=e=>{h=+e.target.value;load(false,true)}


function forecast(){
  const f=D.forecast,v=D.validation
  if(!f){$('prediction').innerHTML='<div class="empty">완료된 봉이 부족합니다. 최소 '+(210+h)+'개가 필요합니다.</div>';return}
  const [up,down,flat]=f.p
  const winner=Math.max(...f.p),idx=f.p.indexOf(winner),angle=(1+up-down)*90
  let ticks=''
  for(let i=0;i<=60;i++){
    ticks+=`<path transform="rotate(${i*3-90} 114 115)" d="M114 5v${i%5?5:9}" stroke="${i%5?'#454d5b':'#9aa2b1'}" stroke-width="1.5"/>`
  }
  const better=v&&v.brier<v.baseBrier
  $('prediction').innerHTML=`<div class="gauge"><svg viewBox="0 0 228 124">${ticks}
  <path d="M21 115 A93 93 0 0 1 111 22" fill="none" stroke="${red}" stroke-width="10"/>
  <path d="M117 22 A93 93 0 0 1 207 115" fill="none" stroke="${green}" stroke-width="10"/>
  <circle transform="rotate(${angle-90} 114 115)" cx="114" cy="22" r="7" fill="#f6f7ff" stroke="#171a21" stroke-width="3"/>
  </svg><strong class="${['up','down',''][idx]}">${pct(winner)}</strong><small>${['상승','하락','보합'][idx]} 확률</small></div>
  <div class="metrics"><div>하락<b class="down">${pct(down)}</b></div><div>보합<b>${pct(flat)}</b></div><div>상승<b class="up">${pct(up)}</b></div></div>
  <div class="modelnote">${barDate(D.bars[D.series.length-1],true)} 종가 기준 · 유사 구간 ${f.k}개</div>
  <button class="val" id="validation">${icon('flask-conical')} 모델 검증 <b class="${better?'':'warn'}">${!v||v.count<30?'표본 부족':better?'기준보다 오차 작음':v.brier===v.baseBrier?'기준과 오차 동일':'기준보다 오차 큼'}</b>${icon('chevron-right')}</button>`
  $('validation').onclick=model
}
function model(){
  if(!D?.forecast)return dialog('모델 검증','<p>검증 가능한 시세가 부족합니다.</p>')
  const {forecast:f,validation:v}=D
  dialog(s+' · '+label()+' 후 모델 검증',`<p>완료된 봉의 종가에서 ${h}개 봉이 지난 종가까지 상승·하락·보합을 예측합니다. 보합은 두 종가가 같은 경우입니다.</p>
  ${v?`<h3>과거 순차 검증 · ${v.count}회</h3><p>${barDate(D.bars[v.first])} ~ ${barDate(D.bars[D.series.length-1])} · ${h}봉 간격</p>
  <table><tr><th>예측 방법</th><th>방향 적중률</th><th>브라이어 점수</th></tr>
  <tr><td>유사 구간 모델</td><td>${pct(v.hit)}</td><td>${fmt(v.brier,4)}</td></tr>
  <tr><td>과거 빈도 기준</td><td>${pct(v.baseHit)}</td><td>${fmt(v.baseBrier,4)}</td></tr></table>
  <p>브라이어 점수는 세 방향의 확률 오차 제곱합을 평균한 값으로 0에 가까울수록 좋습니다. ${v.count<30?'검증 표본이 30회 미만으로 적습니다.':v.brier>=v.baseBrier?'이 구간에서 모델이 단순 빈도 대비 개선을 보이지 못했습니다.':'이 구간에서는 모델의 확률 오차가 더 작았습니다.'} 각 시점에서 이미 결과가 확인된 과거만 사용해 최근 최대 500회를 검증했습니다.</p>`:'<p>검증 표본이 없습니다.</p>'}
  <h3>현재 확률 산출</h3><p>과거 ${f.n}개 구간 중 추세, 종가와 이동평균 간 거리, RSI, 1·5봉 변화, 상대 거래량과 변동성이 가장 유사한 ${f.k}개를 선택했습니다. 상승 ${f.near[0]}회, 하락 ${f.near[1]}회, 보합 ${f.near[2]}회입니다. 과도한 확신을 줄이기 위해 전체 빈도에 60개 표본의 가중치를 주고 합산했습니다.</p>
  <h3>해석할 때</h3><p>유사 구간은 서로 겹칠 수 있고 시장 상황도 달라집니다. 적중률은 가장 높은 확률의 방향이 맞은 비율입니다. 뉴스와 매매 신호는 확률과 별도로 표시되며, 과거 방향 적중률은 전략 수익률이나 미래 성과를 보장하지 않습니다.</p>`)
}
const reason=a=>`ATR 추적선 ${a.side==='BUY'?'상향 돌파':'하향 이탈'} · RSI ${fmt(a.rsi,1)}`
const badge=a=>`<span class="badge ${a.side==='BUY'?'up':'down'}">${a.side}</span>`
function rows(list){
  return list.map(a=>{
    const b=D.bars[a.i]
    return `<button class="row" data-signal="${a.i}">${badge(a)}<time>${barDate(b,interval!=='1d')}</time><strong>${prices(b.close)}</strong><span class="reason">${reason(a)}</span><span class="ret ${cls(a.ret)}" title="신호 후 ${h}봉 가격 변화">${a.ret==null?'대기 중':sign(a.ret)}</span>${icon('chevron-right')}</button>`
  }).join('')||'<div class="empty">이 기간에 확인된 신호가 없습니다.</div>'
}
function historyLog(){
  if(!D)return
  dialog(s+' · 매매 신호 기록',`<p>오른쪽 수치는 신호 종가 대비 ${h}봉 후 가격 변화입니다. SELL은 하락 전환을 뜻합니다. 거래비용과 체결 조건은 반영되지 않았습니다.</p><div class="filters">${['전체','BUY','SELL'].map((x,i)=>`<button data-filter="${x}" class="${i?'':'on'}">${x}</button>`).join('')}</div><div id="logrows">${rows([...D.signals].reverse())}</div>`)
}
function coverage(b){
  if(!N)return ''
  const end=Math.min(b.end*1000,Date.now())
  const stories=relevant().filter(a=>a.at>=end-86400000&&a.at<=end).slice(0,3)
  return stories.length?'<h3>당시 공개된 뉴스 · 직전 24시간</h3><p>현재 피드에서 확인 가능한 기사입니다. 신호와의 인과관계는 확인되지 않았습니다.</p>'+articles(stories,true):''
}
function showSignal(i){
  const a=D.signals.find(x=>x.i===i),b=D.bars[i],buy=a.side==='BUY'
  if(!a)return
  dialog(s+' · '+barDate(b),`<div class="line">${badge(a)}<h2>${prices(b.close)} ${esc(D.meta.currency)}</h2></div>
  <h3>${reason(a)}</h3><p>종가가 직전 추적선 ${prices(a.line)}을 ${buy?'넘어 상승':'밑돌아 하락'} 방향으로 전환했습니다. 단기 EMA 9는 EMA 21 ${a.ema}에 있고, ${a.rv===1&&b.volume===0?'거래량 정보가 없습니다.':'거래량은 최근 20봉 평균의 '+fmt(a.rv,2)+'배입니다.'}</p>
  <h3>${h}봉 후 가격 변화</h3><p>${a.ret===null?'아직 비교할 봉이 마감되지 않았습니다.':barDate(D.bars[i+h])+' 종가 '+prices(D.bars[i+h].close)+' · '+sign(a.ret)}</p>
  <h3>신호 산식</h3><p>방향이 유지되는 동안 종가에서 14봉 평균 진폭(ATR)의 2.5배 떨어진 선을 추세 방향으로만 움직입니다. 마감 시 직전 선을 통과하면 신호가 바뀝니다. RSI와 거래량은 보조 정보입니다.</p>
  <button class="primary" data-focus="${i}">차트에서 보기 ${icon('focus')}</button>${coverage(b)}`)
}
$('log').onclick=$('logNav').onclick=historyLog
$('modelNav').onclick=model
$('home').onclick=()=>window.scrollTo({top:0,behavior:'smooth'})
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||!D)return
  const k=b.dataset
  if(k.signal!=null)showSignal(+k.signal)
  if(k.focus!=null){
    $('dialog').close()
    const i=+k.focus
    chart.priceScale('right').applyOptions({autoScale:true})
    chart.timeScale().setVisibleLogicalRange({from:i-45,to:Math.min(i+45,D.bars.length+6)})
    $('signals').classList.add('on');pins();$('terminal').scrollIntoView({block:'center'})
  }
  if(k.filter){
    all('[data-filter]').forEach(x=>x.classList.toggle('on',x===b))
    $('logrows').innerHTML=rows([...D.signals].reverse().filter(a=>k.filter==='전체'||k.filter===a.side))
  }
  if(k.event!=null){
    const bar=D.bars[+k.event]
    dialog(barDate(bar)+' · 뉴스',articles(relevant().filter(a=>a.at>=bar.start*1000&&a.at<bar.end*1000),true))
  }
})
function articles(items,full=false){
  return items.map(a=>`<a class="article" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">
    <div class="newsmeta"><span class="tag ${['거시','정책'].includes(a.kind)?'policy':a.kind==='시장'?'other':''}">${esc(a.kind)}</span>${esc(a.source)}<span title="${stamp(a.at)} KST">${full?stamp(a.at).slice(5):age(a.at)}</span></div><strong>${esc(a.title)}</strong>${full&&a.summary?'<p>'+esc(a.summary)+'</p>':''}</a>`).join('')||'<div class="empty">최근 관련 기사를 찾지 못했습니다.</div>'
}
function relevant(){
  if(!N)return []
  const terms=[aliases[s],D?.meta.kr,s.split('.')[0],D?.meta.name?.split(' ')[0]].filter(t=>t&&t.length>=2).map(t=>t.toLowerCase().replaceAll(' ',''))
  const matches=N.items.filter(a=>a.kr||terms.some(t=>{const text=(a.title+' '+a.summary).toLowerCase();return /^[a-z]{2,3}$/.test(t)?text.split(/[^a-z]+/).includes(t):text.replaceAll(' ','').includes(t)}))
  return matches.length?matches:N.items.filter(a=>a.kr)
}
function newsPanel(){
  if(!N)return
  const list=relevant()
  const top={}
  for(const a of list)if(Date.now()-a.at<86400000)top[a.kind]=(top[a.kind]||0)+1
  const counts=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,3)
  $('newsbrief').innerHTML=counts.length?'<b>최근 24시간</b>　'+counts.map(([kind,count])=>esc(kind)+' '+count+'건').join(' · '):''
  $('newslist').innerHTML=(N.stale||N.partial?'<small>일부 피드 지연 · '+stamp(N.fetched).slice(5)+' 수집</small>':'')+articles(list.slice(0,5))
  pins()
}
async function loadNews(){
  const token=++newsReq
  if(!N){$('newslist').textContent='기사를 불러오는 중…';$('newsbrief').innerHTML=''}
  try{
    const result=await api('news?s='+encodeURIComponent(s))
    if(token!==newsReq)return
    N=result;newsPanel()
  }catch{if(token===newsReq){if(N){N.stale=true;newsPanel()}else $('newslist').textContent='뉴스 피드 연결 지연'}}
}
$('allnews').onclick=()=>{
  if(N)dialog(s+' · 뉴스 & 이벤트',`<p>${stamp(N.fetched)} KST 수집 · 제목과 제공된 요약의 키워드 분류입니다. 원문에서 내용을 확인하세요.</p><div class="filters"><button class="on" id="related">관련 뉴스</button><button id="everything">전체 피드</button></div><div id="feed">${articles(relevant(),true)}</div>`)
  if(N)for(const id of ['related','everything'])$(id).onclick=()=>{for(const b of ['related','everything'])$(b).classList.toggle('on',id===b);$('feed').innerHTML=articles(id==='related'?relevant():N.items,true)}
}
$('help').onclick=()=>dialog('VECTOR 사용 가이드',`<p>검색창에서 티커나 주요 종목의 한글 이름을 입력하세요. 별표로 관심 종목을 이 브라우저에 저장합니다. 한국 종목은 005930.KS, 코스닥은 247540.KQ처럼 거래소를 지정할 수 있습니다.</p>
<h3>차트 읽기</h3><p>차트를 드래그하거나 휠로 확대하세요. BUY와 SELL을 누르면 전환 이유와 이후 가격 변화가 표시됩니다. 작은 점은 마커가 겹칠 때 표시됩니다. N은 해당 봉 구간의 뉴스입니다. 장외 기사는 뉴스 목록에서 확인하세요.</p>
<h3>시세와 시간</h3><p>시세는 30초, 뉴스는 2분, 시장 지표는 5분 간격으로 조회합니다. 창을 보고 있을 때 갱신되며 원천 데이터는 지연될 수 있습니다. 상단 시세 시각은 한국 시간, 봉은 거래소 시간입니다. 등락률은 제공처의 전일 대비 값입니다.</p>
<h3>확률과 신호</h3><p>예측 기간을 바꾸면 해당 봉 수만큼 지난 종가 방향을 다시 검증합니다. 신호는 추세 전환 규칙으로 계산하며 확률과 다를 수 있습니다. 기사 제목과 일부 요약만 분류합니다. 이 도구는 리서치용이며 거래를 실행하지 않습니다.</p>`)
function render(reset){
  const m=D.meta
  document.title=s+' · VECTOR'
  $('symbol').textContent=s;$('name').textContent=m.kr||m.name;$('name').title=m.name
  $('exchange').textContent=m.exchange
  $('price').textContent=prices(m.price);$('currency').textContent=m.currency
  $('change').className=cls(m.change)
  $('change').textContent=sign(m.change)
  const delay=Math.max(0,Math.floor((Date.now()-m.quoteTime*1000)/60000))
  $('asof').textContent=`${D.stale?'이전 응답':m.open?'장중':'장 마감'} · ${stamp(m.quoteTime*1000).slice(5)} KST · ${m.open&&delay>=2?delay+'분 전 시세':'지연 가능'}`
  $('basis').textContent=(D.provisional?'진행 봉 분석 제외 · ':'')+(interval==='1d'?'거래소 기준':m.tz)+' · '+stamp(D.fetched).slice(11)+' 수신'
  $('rows').innerHTML=rows(D.signals.slice(-4).reverse())
  const f=D.series.at(-1),last=D.bars[D.series.length-1]
  if(f&&f[2]!=null&&D.series.length>=60){
    const rising=f[5]===1
    $('context').innerHTML=icon(rising?'trending-up':'trending-down')+'<b class="'+(rising?'up':'down')+'">'+(rising?'상승':'하락')+' 추세</b><span>다음 종가가 '+prices(f[2])+(rising?' 미만이면 SELL':' 초과면 BUY')+'</span><button id="showline">추적선 보기 '+icon('chevron-right')+'</button>'
    $('showline').onclick=()=>{$('atr').checked=!$('atr').checked;indicators()}
  }else $('context').innerHTML=''
  star();draw(reset);forecast();newsPanel()
}
async function load(reset=false,changeH=false){
  const token=++req
  if(reset){
    D=null;$('loading').hidden=false;$('loading').innerHTML='<span></span>시세를 불러오고 있습니다'
    $('symbol').textContent=s;star()
    for(let id of ['name','exchange','price','change','currency','legend','asof','rows','prediction','basis','pins','context'])$(id).innerHTML=''
    for(const a of [candles,volume,...avgs])a.setData([])
  }
  try{
    const result=await api(`chart?s=${encodeURIComponent(s)}&i=${interval}&h=${h}`)
    if(token!==req)return
    D=result;localStorage.symbol=s
    notice(D.stale?'시세 수신 지연으로 마지막 성공 응답을 표시합니다.':'')
    render(reset);$('loading').hidden=true
  }catch(err){
    if(token!==req)return
    if(changeH&&D){h=D.h;$('horizon').value=h}
    notice((D?'기존 데이터 유지 · ':'')+err.message)
    if(!D){$('loading').hidden=false;$('loading').textContent='시세를 불러오지 못했습니다. 다른 티커를 검색하거나 새로고침하세요.'}
    console.error(err)
  }
}
$('auto').onclick=()=>{
  auto=!auto;$('auto').classList.toggle('paused',!auto)
  $('auto').querySelector('span').textContent=auto?'자동 갱신':'갱신 정지'
  if(auto)$('refresh').click()
}
$('refresh').onclick=()=>{load(!D);loadNews();tape()}
load(true);loadNews();tape()
for(const [fn,ms] of [[()=>load(!D),30000],[loadNews,120000],[tape,300000]])setInterval(()=>{if(auto&&!document.hidden&&!$('dialog').open)fn()},ms)
document.addEventListener('visibilitychange',()=>{if(auto&&!document.hidden&&!$('dialog').open)$('refresh').click()})

