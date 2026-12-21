'use strict'
const $=id=>document.getElementById(id), all=q=>[...document.querySelectorAll(q)]
const icon=name=>`<svg class="ico" aria-hidden="true"><use href="/vendor/icons.svg#${name}"/></svg>`
all('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon))
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const fmt=(n,d=2)=>n==null?'—':n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
const pct=n=>fmt(n*100,1)+'%',sign=n=>n==null?'—':(n>0?'+':'')+fmt(n)+'%',cls=n=>n>0?'up':n<0?'down':''
const stamp=(t,tz='Asia/Seoul')=>new Date(t).toLocaleString('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
const age=t=>{const m=(Date.now()-t)/60000;return m<1?T('방금 전','Now'):m<60?Math.floor(m)+T('분 전','m ago'):m<1440?Math.floor(m/60)+T('시간 전','h ago'):Math.floor(m/1440)+T('일 전','d ago')}
const prices=n=>fmt(n,D?.meta.precision??2)
let s=localStorage.symbol||'NVDA',interval='1d',h=5,n=window.innerWidth<620?60:120,auto=true,D=null,N=null,req=0,newsReq=0,selected=-1,items=[],timer
const view=JSON.parse(sessionStorage.vectorView||'null')
sessionStorage.removeItem('vectorView')
if(view){
 s=view.s;interval=view.interval;h=view.h;n=view.n;auto=view.auto
 $('horizon').value=h
 all('#interval button').forEach(b=>b.classList.toggle('on',b.dataset.i===interval))
 for(const id of ['events','signals'])$(id).classList.toggle('on',view[id])
 if(!auto){$('auto').classList.add('paused');$('auto').querySelector('span').textContent=T('갱신 정지','Paused')}
}
let starred=JSON.parse(localStorage.starred||'[]')
const defaults=['NVDA','TSLA','AAPL','PLTR','005930.KS','000660.KS','BTC-USD','ETH-USD']
const aliases={'NVDA':'엔비디아','TSLA':'테슬라','AAPL':'애플','PLTR':'팔란티어','005930.KS':'삼성전자','000660.KS':'SK하이닉스','BTC-USD':'비트코인','ETH-USD':'이더리움'}
const names={'^GSPC':'S&P 500','^IXIC':'NASDAQ','^KS11':'KOSPI','BTC-USD':'BTC/USD','KRW=X':'USD/KRW','^VIX':'VIX'}
const barDate=(b,short=false)=>{
  let st=stamp(b.time*1000,interval==='1d'?'UTC':D.meta.tz)
  return interval==='1d'?st.slice(short?5:0,10):st.slice(short?5:0)
}

async function api(path){
  const r=await fetch('/api/'+path)
  const data=await r.json()
  if(!r.ok)throw Error(T(data.error,r.status===400?'Check the symbol and interval.':'Data provider unavailable. Please try again.'))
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
  $('results').innerHTML=`<small>${caption}</small>`+rows.map((a,i)=>`<button data-choice="${i}"><strong>${esc(a.s)}</strong><span>${esc(en&&/[가-힣]/.test(a.name)?a.ex||'':a.name)}</span>${starred.includes(a.s)?'★':''}</button>`).join('')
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
  if(!q)return searchList([...new Set([...starred,...defaults])].slice(0,12).map(s=>({s,name:en?'':aliases[s]||''})),T('관심 종목 · 빠른 검색','Watchlist · Quick search'))
  const match=Object.entries(aliases).find(([,name])=>name===q)
  if(go&&match)return choose(match[0])
  const code=direct(q)
  if(go && code && (['BTC','ETH','SOL','XRP'].includes(q.toUpperCase())||/^\d{6}$/.test(q)||/[.=^-]/.test(q)))return choose(code)
  searchList(code?[{s:code,name:T('티커로 조회','Look up ticker')}]:[],T('검색 중…','Searching…'))
  let rows=[]
  try{rows=(await api('search?q='+encodeURIComponent(q))).items}catch{}
  if($('ticker').value.trim()!==q||document.activeElement!==$('ticker'))return
  if(code && !rows.some(x=>x.s===code))rows.push({s:code,name:T('티커로 조회','Look up ticker')})
  if(go&&rows.length)return choose(rows.find(a=>a.s===code)?.s&&q===q.toUpperCase()?code:rows[0].s)
  searchList(rows,rows.length?T('검색 결과','Results'):T('검색 결과가 없습니다. 거래소 티커로 검색하세요.','No matches. Try an exchange ticker.'))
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

})
document.addEventListener('keydown',e=>{
  if($('dialog').open)return
  if(e.key==='/'&&document.activeElement!==$('ticker')){e.preventDefault();$('ticker').focus()}
  if(e.key==='Escape'){
    $('ticker').blur();$('results').hidden=true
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
  $('favorite').title=starred.includes(s)?T('관심 종목에서 삭제','Remove from watchlist'):T('관심 종목에 추가','Add to watchlist')
  $('favorite').setAttribute('aria-label',$('favorite').title)
}
async function tape(){
  try{
    const data=await api('tape')
    $('tape').innerHTML=data.rows.map(a=>{
      let v=a.values||[],min=Math.min(...v),max=Math.max(...v)
      let points=v.map((x,i)=>`${i*48/(v.length-1||1)},${18-(x-min)/(max-min||1)*16}`).join(' ')
      return `<button data-s="${a.s}" title="${a.at?stamp(a.at*1000)+' KST':''}${data.stale?T(' · 이전 응답',' · Cached'):''}">${names[a.s]} <strong>${fmt(a.price)}</strong><span class="${cls(a.change)}">${sign(a.change)}</span><svg class="spark ${cls(a.change)}" viewBox="0 0 48 20"><polyline points="${points}" stroke="currentColor" fill="none" stroke-width="1.4"/></svg></button>`
    }).join('')
  }catch{$('tape').textContent=T('시장 지표 수신 지연','Market feed delayed')}
}
$('tape').onclick=e=>{let b=e.target.closest('button');if(b)choose(b.dataset.s)}
const L=LightweightCharts,green='#3adab0',red='#ff7288'
const chart=L.createChart($('chart'),{
  autoSize:true,layout:{background:{color:'#12151b'},textColor:'#8c95a6',fontSize:11,fontFamily:'Arial, sans-serif',attributionLogo:false},
  grid:{vertLines:{visible:false},horzLines:{color:'#22262e'}},
  crosshair:{mode:L.CrosshairMode.Normal,vertLine:{color:'#677083',labelBackgroundColor:'#363b4b'},horzLine:{color:'#677083',labelBackgroundColor:'#363b4b'}},
  rightPriceScale:{borderVisible:false,scaleMargins:{top:.13,bottom:.28},minimumWidth:62},
  timeScale:{borderColor:'#262b34',minBarSpacing:.05,rightOffset:6},
  localization:{locale:T('ko-KR','en-US')}
})
const candles=chart.addSeries(L.CandlestickSeries,{upColor:green,downColor:red,wickUpColor:green,wickDownColor:red,borderVisible:false,priceLineStyle:2})
const volume=chart.addSeries(L.HistogramSeries,{priceScaleId:'vol',priceFormat:{type:'volume'},lastValueVisible:false,priceLineVisible:false})
volume.priceScale().applyOptions({scaleMargins:{top:.84,bottom:.07}})
function legend(i){
 if(!D)return
 if(!D.bars[i])i=D.bars.length-1
 const b=D.bars[i]
 $('legend').innerHTML=`<span>${barDate(b,true)}</span>`+T(['시','고','저','종'],['O','H','L','C']).map((k,j)=>`<span>${k} <b class="${cls(b.close-b.open)}">${prices([b.open,b.high,b.low,b.close][j])}</b></span>`).join('')+studyLegend(i)+(cfg.vol?`<span>${T('거래량','Vol')} ${Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2}).format(b.volume)}</span>`:'')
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
      html.push(`<button class="event" data-event="${i}" style="left:${x}px;top:${chart.paneSize(0).height-12}px" title="${esc(group[0].title)}">N</button>`)
    }
  }
  layer.innerHTML=html.join('')
  studyLegend(D.bars.length-1)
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
  chart.applyOptions({timeScale:{timeVisible:interval!=='1d',secondsVisible:false,tickMarkFormatter:(t,type)=>type===0?tf(t).slice(0,4):type===1?(en?['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(tf(t).slice(5,7))-1]:Number(tf(t).slice(5,7))+'월'):type===2?tf(t).slice(5,10):tf(t).slice(11)},localization:{timeFormatter:tf}})
  const priceFormat={type:'price',precision:m.precision,minMove:10**(-m.precision)}
  candles.applyOptions({priceFormat});candles.setData(D.bars)
  volume.setData(D.bars.map(b=>({time:b.time,value:b.volume,color:b.close>=b.open?'#28796999':'#a7485999'})))
  indicators()
  if(reset||!original)range()
  else chart.timeScale().setVisibleLogicalRange(original)
  pins()
}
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


const pp=x=>(x>0?'+':'')+fmt(x*100,Math.abs(x)<.00005&&x!==0?4:2)+T('%p',' pp')
let liveStats=null
function record(){
 liveStats=null
 if(!D.forecast||D.stale||document.hidden)return
 try{
 const {records,items}=appendForecast(JSON.parse(localStorage.vectorForward||'[]'),{s,interval,h,bars:D.bars.slice(0,D.series.length),f:D.forecast,now:Date.now()})
 localStorage.vectorForward=JSON.stringify(records)
 liveStats=forwardScores(items)
 }catch{}
}
function forecast(){
 const f=D.forecast,v=D.validation
 if(!f){$('prediction').innerHTML='<div class="empty">'+T('완료된 봉이 부족합니다. 최소 ','Insufficient history. Minimum bars: ')+(210+h)+'</div>';return}
 const [up,down,flat]=f.p
 const winner=Math.max(...f.p),idx=f.p.indexOf(winner),angle=(1+up-down)*90
 let ticks=''
 for(let i=0;i<=60;i++)ticks+=`<path transform="rotate(${i*3-90} 114 115)" d="M114 5v${i%5?5:9}" stroke="${i%5?'#454d5b':'#9aa2b1'}" stroke-width="1.5"/>`
 const better=v&&v.revised.brier<v.old.brier
 const metric=(label,x,color)=>`<div>${label}<b class="${color}">${pct(x)}</b></div>`
 const comparison=!v||v.count<30?T('표본 부족','Small sample'):better?T('기존 대비 오차 감소','Lower error vs V1'):T('기존 대비 개선 없음','No gain vs V1')
 $('prediction').innerHTML=`<div class="gauge"><svg viewBox="0 0 228 124">${ticks}
  <path d="M21 115 A93 93 0 0 1 111 22" fill="none" stroke="${red}" stroke-width="10"/>
  <path d="M117 22 A93 93 0 0 1 207 115" fill="none" stroke="${green}" stroke-width="10"/>
  <circle transform="rotate(${angle-90} 114 115)" cx="114" cy="22" r="7" fill="#f6f7ff" stroke="#171a21" stroke-width="3"/>
  </svg><strong class="${['up','down',''][idx]}">${pct(winner)}</strong><small>${T(['상승','하락','보합'][idx]+' 확률',['Up','Down','Flat'][idx]+' probability')}</small></div>
  <div class="metrics">${metric(T('하락','Down'),down,'down')}${metric(T('보합','Flat'),flat,'')}${metric(T('상승','Up'),up,'up')}</div>
  <div class="modelnote">${barDate(D.bars[D.series.length-1],true)} ${T('종가 기준 · 현재 정보 반영','close · updated with latest inputs')}</div>
  <div class="impact"><div><strong>${T('상승 확률 산출','Up probability')}</strong><b>${pct(f.core[0])} → ${pct(up)}</b></div>
  <div>${T('시장','Market')} · ${esc(names[f.reference]||f.reference)} <b class="${cls(f.marketDelta)}">${f.marketAt?pp(f.marketDelta):T('미반영','N/A')}</b></div>
  <div>${T('뉴스','News')} · ${f.news?f.news.total+T('건',' titles'):T('수신 지연','Unavailable')} <b class="${cls(f.newsDelta)}">${f.news?.total?pp(f.newsDelta):T('미반영','N/A')}</b></div></div>
  <button class="val" id="validation">${icon('flask-conical')} ${T('모델 검증','Validation')} <b class="${better?'':'warn'}">${comparison}</b>${icon('chevron-right')}</button>`
 $('validation').onclick=model
}
function model(){
 if(!D?.forecast)return dialog(T('모델 검증','Validation'),'<p>'+T('시세가 부족합니다.','Insufficient data.')+'</p>')
 const {forecast:f,validation:v}=D
 const row=(label,m)=>`<tr><td>${label}</td><td>${pct(m.hit)}</td><td>${fmt(m.brier,5)}</td></tr>`
 const info=f.news,ls=liveStats
 dialog(s+' · '+h+T('봉 후 모델 검증','-bar validation'),`<p>${T('마지막 완료 봉의 종가 대비 향후 종가를 예측합니다. 현재 시장과 뉴스가 변하면 확률도 바뀝니다.','Forecasts the future close relative to the last completed close. New market data and headlines can change the estimate.')}</p>
 ${v?`<h3>${T('순차 검증 · 조정 기간 포함 가능','Walk-forward · may include tuning dates')} · ${v.count}${T('회',' forecasts')}</h3>
 <p>${barDate(D.bars[v.first])} – ${barDate(D.bars[D.series.length-1])}</p>
 <table><tr><th>${T('모델','Model')}</th><th>${T('적중률','Hit rate')}</th><th>${T('브라이어 점수','Brier score')}</th></tr>
 ${row(T('V2 · 현재','V2 · Current'),v.revised)}${row(T('V2 · 뉴스 제외','V2 · No news'),v.market)}${row(T('V1 · 기존','V1 · Original'),v.old)}${row(T('과거 빈도','Historical rate'),v.base)}</table>
 <p>${T('브라이어 점수는 세 방향의 확률 오차 제곱합을 평균한 값입니다. 낮을수록 좋습니다. 각 시점에 결과가 확정된 구간으로만 학습합니다.','Lower Brier scores mean smaller probability errors across all three outcomes. Each forecast uses only outcomes available at the time.')}</p>
 <h3>${T('검증 데이터 범위','Validation coverage')}</h3>
 <p>${T('시장 데이터','Market')} ${v.marketCount}/${v.count} · ${T('뉴스','News')} ${v.newsCount}/${v.count}. ${T('과거 뉴스는 미국 8종목의 2025년 4월 8일~5월 23일 일봉·시간봉 일부에만 있습니다. 나머지 구간의 뉴스 조정은 0입니다. 검증은 봉 마감 시점에 하며 장중 변동은 재현하지 않습니다.','Historical news covers only selected daily and hourly bars for eight US stocks from Apr 8 to May 23, 2025. Elsewhere the news adjustment is zero. Tests use closed bars, not intrabar updates.')}</p>
 ${v.newsCount?`<p>${T('뉴스 표본 브라이어 점수 · 제외 → 포함','News subset Brier · without → with')}　${fmt(v.noNews.brier,5)} → ${fmt(v.newsTest.brier,5)}</p>`:''}`:''}
 ${ls?`<h3>${T('실사용 예측 기록','Forward log')}</h3><p>${T('완료','Resolved')} ${ls.done} · ${T('대기','Pending')} ${ls.pending} · ${T('제외','Excluded')} ${ls.expired}</p>
 ${ls.done?`<table><tr><th>${T('모델','Model')}</th><th>${T('적중률','Hit rate')}</th><th>${T('브라이어 점수','Brier score')}</th></tr>${row('V2',ls.current)}${row(T('V2 · 뉴스 제외','V2 · No news'),ls.noNews)}${row('V1',ls.previous)}</table>`:''}
 <p>${T('이 브라우저에서 봉마다 처음 본 예측을 저장하고 다시 조회할 때 결과를 집계합니다. 구간은 서로 겹칠 수 있습니다.','This browser keeps the first forecast seen per bar and checks outcomes when revisited. Forecast windows may overlap.')}</p>`:''}
 <h3>${T('현재 확률 계산','Current calculation')}</h3>
 <p>${T('종목 과거 빈도 60%, 기존 유사 구간 모델 20%, 시장 상태별 빈도 20%를 합산합니다. 시장의 최근 1봉과 5봉 변화를 변동성에 맞춰 비교합니다.','60% historical frequency, 20% original neighbor model, 20% conditional market frequency. The market comparison uses volatility-scaled one- and five-bar moves.')}</p>
 <p>${T('시장 시세','Benchmark')} · ${esc(f.reference)} · ${f.marketAt?stamp(f.quoteAt*1000)+' KST':T('사용 불가','Unavailable')}</p>
 <h3>${T('뉴스 보정','News adjustment')} · ${pp(f.newsDelta)}</h3>
 <p>${info?`${T('긍정','Positive')} ${info.pos} · ${T('부정','Negative')} ${info.neg} · ${T('중립·혼합','Neutral/mixed')} ${info.total-info.pos-info.neg} · ${stamp(f.newsAt)} KST${f.partial?T(' · 일부 피드 누락',' · Partial feed'):''}`:T('피드 미수신','No current feed')}</p>
 <p>${T('최근 48시간 관련 제목의 한·영 키워드를 분류합니다. 가중치는 12시간마다 절반으로 줄고 조정 폭은 최대 ±1.5%p입니다. 검증된 인과 효과가 아닌 실험 설정입니다.','A Korean and English keyword rule scores relevant titles from the last 48 hours. Weights halve every 12 hours. This experimental adjustment is capped at ±1.5 percentage points. It does not establish causality.')}</p>`)
}

const reason=a=>`${T('ATR 추적선','ATR trail')} ${a.side==='BUY'?T('상향 돌파','crossed above'):T('하향 이탈','crossed below')} · RSI ${fmt(a.rsi,1)}`
const badge=a=>`<span class="badge ${a.side==='BUY'?'up':'down'}">${a.side}</span>`
function rows(list){
  return list.map(a=>{
    const b=D.bars[a.i]
    return `<button class="row" data-signal="${a.i}">${badge(a)}<time>${barDate(b,interval!=='1d')}</time><strong>${prices(b.close)}</strong><span class="reason">${reason(a)}</span><span class="ret ${cls(a.ret)}" title="${T('신호 후 '+h+'봉 가격 변화',h+'-bar price change')}">${a.ret==null?T('대기 중','Pending'):sign(a.ret)}</span>${icon('chevron-right')}</button>`
  }).join('')||T('<div class="empty">이 기간에 확인된 신호가 없습니다.</div>','<div class="empty">No signals in this period.</div>')
}
function historyLog(){
  if(!D)return
  dialog(s+T(' · 매매 신호 기록',' · Signal history'),`<p>${T('신호 종가 대비 '+h+'봉 후 가격 변화입니다. 거래비용은 포함되지 않습니다.',h+'-bar price change from the signal close. Excludes costs and execution effects.')}</p><div class="filters">${['전체','BUY','SELL'].map((x,i)=>`<button data-filter="${x}" class="${i?'':'on'}">${tr(x)}</button>`).join('')}</div><div id="logrows">${rows([...D.signals].reverse())}</div>`)
}
function coverage(b){
  if(!N)return ''
  const end=Math.min(b.end*1000,Date.now())
  const stories=relevant().filter(a=>a.at>=end-86400000&&a.at<=end).slice(0,3)
  return stories.length?'<h3>'+T('당시 공개된 뉴스 · 직전 24시간','Headlines in the prior 24 hours')+'</h3>'+articles(stories,true):''
}
function showSignal(i){
  const a=D.signals.find(x=>x.i===i),b=D.bars[i],buy=a.side==='BUY'
  if(!a)return
  if(en)return dialog(s+' · '+barDate(b),`<div class="line">${badge(a)}<h2>${prices(b.close)} ${esc(D.meta.currency)}</h2></div><h3>${reason(a)}</h3><p>The close crossed ${buy?'above':'below'} the prior trail at ${prices(a.line)}. EMA 9 was ${a.ema==='상단'?'above':'below'} EMA 21. ${b.volume?'Volume was '+fmt(a.rv)+'× its 20-bar average.':'No reported volume.'}</p><h3>${h}-bar price change</h3><p>${a.ret===null?'Pending':barDate(D.bars[i+h])+' · '+sign(a.ret)}</p><h3>Signal rule</h3><p>A 2.5 × ATR(14) trailing stop moves only with the trend. A closing cross reverses direction. RSI and volume provide context.</p><button class="primary" data-focus="${i}">View on chart ${icon('focus')}</button>${coverage(b)}`)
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
    dialog(barDate(bar)+T(' · 뉴스',' · News'),articles(relevant().filter(a=>a.at>=bar.start*1000&&a.at<bar.end*1000),true))
  }
})
function articles(items,full=false){
  return items.map(a=>`<a class="article" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">
    <div class="newsmeta"><span class="tag ${['거시','정책'].includes(a.kind)?'policy':a.kind==='시장'?'other':''}">${esc(tr(a.kind))}</span>${esc(a.source)}<span title="${stamp(a.at)} KST">${full?stamp(a.at).slice(5):age(a.at)}</span></div><strong>${esc(a.title)}</strong>${full&&a.summary?'<p>'+esc(a.summary)+'</p>':''}</a>`).join('')||T('<div class="empty">최근 관련 기사를 찾지 못했습니다.</div>','<div class="empty">No related headlines.</div>')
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
  $('newsbrief').innerHTML=counts.length?'<b>'+T('최근 24시간','Last 24h')+'</b>　'+counts.map(([kind,count])=>esc(tr(kind))+' '+count+T('건','')).join(' · '):''
  $('newslist').innerHTML=(N.stale||N.partial?'<small>'+T('일부 피드 지연','Partial feed')+' · '+stamp(N.fetched).slice(5)+'</small>':'')+articles(list.slice(0,5))
  pins()
}
async function loadNews(){
  const token=++newsReq
  if(!N){$('newslist').textContent=T('기사를 불러오는 중…','Loading headlines…');$('newsbrief').innerHTML=''}
  try{
    const result=await api('news?s='+encodeURIComponent(s))
    if(token!==newsReq)return
    N=result;newsPanel()
  }catch{if(token===newsReq){if(N){N.stale=true;newsPanel()}else $('newslist').textContent=T('뉴스 피드 연결 지연','News feed delayed')}}
}
$('allnews').onclick=()=>{
  if(N)dialog(s+T(' · 뉴스 & 이벤트',' · News & events'),`<p>${stamp(N.fetched)} KST · ${T('키워드에 따른 분류입니다. 원문에서 내용을 확인하세요.','Keyword classification. Open each source for details.')}</p><div class="filters"><button class="on" id="related">${T('관련 뉴스','Related')}</button><button id="everything">${T('전체 피드','All sources')}</button></div><div id="feed">${articles(relevant(),true)}</div>`)
  if(N)for(const id of ['related','everything'])$(id).onclick=()=>{for(const b of ['related','everything'])$(b).classList.toggle('on',id===b);$('feed').innerHTML=articles(id==='related'?relevant():N.items,true)}
}
$('help').onclick=()=>dialog(T('VECTOR 사용 가이드','VECTOR guide'),T(
`<p>종목명이나 티커를 검색하세요. 별표를 누르면 브라우저에 저장됩니다. 한국 종목은 005930.KS 또는 247540.KQ처럼 거래소를 지정하세요.</p>
<h3>차트와 지표</h3><p>BUY와 SELL은 마감된 봉에서 ATR 추적선을 돌파한 지점입니다. 마커를 누르면 근거가 표시됩니다. N은 뉴스입니다. 지표 메뉴에서 EMA와 종목별 수평선을 추가하고 색상과 기간을 바꿀 수 있습니다. VWAP는 일봉에서 매월, 분봉과 시간봉에서 거래일마다 초기화됩니다.</p>
<h3>시장과 뉴스</h3><p>활성 화면에서 시세와 시장 기준 종목은 30초, 뉴스는 2분, 상단 지수는 5분마다 조회합니다. 시세 지연이 있을 수 있습니다. 봉은 거래소 시간, 상단 시세는 한국 시간입니다. 확률의 세부 산식과 자료 범위는 모델 검증에서 확인하세요. 리서치 전용이며 실주문 기능은 없습니다.</p>`,
`<p>Search by ticker or company. Use the star to save symbols. Use exchange suffixes for Korea, e.g. 005930.KS and 247540.KQ.</p><h3>Charts and studies</h3><p>BUY and SELL mark closed-bar ATR reversals. Click a marker for details. N marks news. Use Indicators to add EMA lines and symbol-specific levels, change colors and tune periods. VWAP resets monthly on daily bars and each trading day on intraday charts.</p><h3>Market and news</h3><p>Active tabs refresh prices and the benchmark every 30 seconds, news every 2 minutes and the market strip every 5 minutes. Feeds may be delayed. Candles use exchange time. Quotes use KST. Validation explains coverage. Research only, no order execution.</p>`))
function render(reset){
  const m=D.meta
  document.title=s+' · VECTOR'
  $('symbol').textContent=s;$('name').textContent=en?m.name:m.kr||m.name;$('name').title=m.name
  $('exchange').textContent=m.exchange
  $('price').textContent=prices(m.price);$('currency').textContent=m.currency
  $('change').className=cls(m.change)
  $('change').textContent=sign(m.change)
  const delay=Math.max(0,Math.floor((Date.now()-m.quoteTime*1000)/60000))
  $('asof').textContent=`${D.stale?T('이전 응답','Cached'):m.open?T('장중','Open'):T('장 마감','Closed')} · ${stamp(m.quoteTime*1000).slice(5)} KST · ${m.open&&delay>=2?delay+T('분 전 시세','m old'):T('지연 가능','May be delayed')}`
  $('basis').textContent=(D.provisional?T('진행 봉 분석 제외 · ','Last bar pending · '):'')+(interval==='1d'?T('거래소 기준','Exchange time'):m.tz)+' · '+stamp(D.fetched).slice(11)+T(' 수신',' KST')
  $('rows').innerHTML=rows(D.signals.slice(-4).reverse())
  const f=D.series.at(-1),last=D.bars[D.series.length-1]
  if(f&&f[2]!=null&&D.series.length>=60){
    const rising=f[5]===1
    $('context').innerHTML=icon(rising?'trending-up':'trending-down')+'<b class="'+(rising?'up':'down')+'">'+(rising?T('상승 추세','Uptrend'):T('하락 추세','Downtrend'))+'</b><span>'+T('다음 종가가 '+prices(f[2])+(rising?' 미만이면 SELL':' 초과면 BUY'),(rising?'SELL if next close < ':'BUY if next close > ')+prices(f[2]))+'</span><button id="showline"> '+icon('chevron-right')+'</button>'
    $('showline').onclick=()=>{cfg.atr=!cfg.atr;persist();indicators()}
  }else $('context').innerHTML=''
  star();draw(reset);record();forecast();newsPanel()
}
async function load(reset=false,changeH=false){
  const token=++req
  if(reset){
    D=null;$('loading').hidden=false;$('loading').innerHTML='<span></span>'+tr('시세를 불러오고 있습니다')
    $('symbol').textContent=s;star()
    for(let id of ['name','exchange','price','change','currency','legend','asof','rows','prediction','basis','pins','context'])$(id).innerHTML=''
    clearStudies();candles.setData([]);volume.setData([])
  }
  try{
    const result=await api(`chart?s=${encodeURIComponent(s)}&i=${interval}&h=${h}`)
    if(token!==req)return
    D=result;localStorage.symbol=s
    notice(D.stale?T('시세 수신 지연으로 마지막 성공 응답을 표시합니다.','Quote feed delayed. Showing the last successful response.'):'')
    render(reset);$('loading').hidden=true
  }catch(err){
    if(token!==req)return
    if(changeH&&D){h=D.h;$('horizon').value=h}
    notice((D?T('기존 데이터 유지 · ','Showing previous data · '):'')+err.message)
    if(!D){$('loading').hidden=false;$('loading').textContent=T('시세를 불러오지 못했습니다. 다른 티커를 검색하거나 새로고침하세요.','Prices unavailable. Refresh or search another symbol.')}
    console.error(err)
  }
}
$('auto').onclick=()=>{
  auto=!auto;$('auto').classList.toggle('paused',!auto)
  $('auto').querySelector('span').textContent=auto?T('자동 갱신','Auto refresh'):T('갱신 정지','Paused')
  if(auto)$('refresh').click()
}
$('refresh').onclick=()=>{load(!D);loadNews();tape()}
window.addEventListener('DOMContentLoaded',()=>{
 load(true).then(()=>{if(view?.range&&D&&s===view.s)chart.timeScale().setVisibleLogicalRange(view.range)})
 loadNews();tape()
})
for(const [fn,ms] of [[()=>load(!D),30000],[loadNews,120000],[tape,300000]])setInterval(()=>{if(auto&&!document.hidden&&!$('dialog').open)fn()},ms)
document.addEventListener('visibilitychange',()=>{if(auto&&!document.hidden&&!$('dialog').open)$('refresh').click()})

