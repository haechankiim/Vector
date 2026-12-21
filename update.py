from pathlib import Path
p=Path("outputs/Vector/public/app.js")
s=Path("work/v1/public/app.js").read_text()
def sub(a,b):
 global s
 if a not in s:print('missing',a)
 s=s.replace(a,b)
def between(a,b,x):
 global s
 s=s[:s.index(a)]+x+s[s.index(b,s.index(a)):]
between('const age=', 'const prices=',"""const age=t=>{const m=(Date.now()-t)/60000;return m<1?T('방금 전','Now'):m<60?Math.floor(m)+T('분 전','m ago'):m<1440?Math.floor(m/60)+T('시간 전','h ago'):Math.floor(m/1440)+T('일 전','d ago')}
""")
sub("let starred=","""const view=JSON.parse(sessionStorage.vectorView||'null')
sessionStorage.removeItem('vectorView')
if(view){
 s=view.s;interval=view.interval;h=view.h;n=view.n;auto=view.auto
 $('horizon').value=h
 all('#interval button').forEach(b=>b.classList.toggle('on',b.dataset.i===interval))
 for(const id of ['events','signals'])$(id).classList.toggle('on',view[id])
 if(!auto){$('auto').classList.add('paused');$('auto').querySelector('span').textContent=T('갱신 정지','Paused')}
}
let starred=""")
sub("name:aliases[s]||''","name:en?'':aliases[s]||''")
sub("esc(a.name)","esc(en&&/[가-힣]/.test(a.name)?a.ex||'':a.name)")
sub("throw Error(data.error)","throw Error(T(data.error,r.status===400?'Check the symbol and interval.':'Data provider unavailable. Please try again.'))")
sub("  if(!e.target.closest('.indicator'))$('options').hidden=true","")
sub("locale:'ko-KR'","locale:T('ko-KR','en-US')")
between('const avgs=', 'chart.subscribeCrosshairMove',"""function legend(i){
 if(!D)return
 if(!D.bars[i])i=D.bars.length-1
 const b=D.bars[i]
 $('legend').innerHTML=`<span>${barDate(b,true)}</span>`+T(['시','고','저','종'],['O','H','L','C']).map((k,j)=>`<span>${k} <b class="${cls(b.close-b.open)}">${prices([b.open,b.high,b.low,b.close][j])}</b></span>`).join('')+studyLegend(i)+(cfg.vol?`<span>${T('거래량','Vol')} ${Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2}).format(b.volume)}</span>`:'')
}
""")
sub("if(!e.target.closest('.indicator'))$('options').hidden=true","")
sub(";$('options').hidden=true","")
sub("bottom:19px","top:${chart.paneSize(0).height-12}px")
sub("  layer.innerHTML=html.join('')","  layer.innerHTML=html.join('')\n  studyLegend(D.bars.length-1)")
sub("Number(tf(t).slice(5,7))+'월'","(en?['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(tf(t).slice(5,7))-1]:Number(tf(t).slice(5,7))+'월')")
between('  avgs.forEach','  indicators()', '')
between('function indicators()', "for(const id of ['signals','events'])", '')
between("function forecast()", "const reason=", Path('work/forecast.tmp').read_text())
between("const reason=","const badge=", """const reason=a=>`${T('ATR 추적선','ATR trail')} ${a.side==='BUY'?T('상향 돌파','crossed above'):T('하향 이탈','crossed below')} · RSI ${fmt(a.rsi,1)}`
""")
sub("신호 후 ${h}봉 가격 변화","${T('신호 후 '+h+'봉 가격 변화',h+'-bar price change')}")
sub("s+' · 매매 신호 기록'","s+T(' · 매매 신호 기록',' · Signal history')")
sub("오른쪽 수치는 신호 종가 대비 ${h}봉 후 가격 변화입니다. SELL은 하락 전환을 뜻합니다. 거래비용과 체결 조건은 반영되지 않았습니다.","${T('신호 종가 대비 '+h+'봉 후 가격 변화입니다. 거래비용은 포함되지 않습니다.',h+'-bar price change from the signal close. Excludes costs and execution effects.')}")
sub(">${x}</button>",">${tr(x)}</button>")
sub("'<h3>당시 공개된 뉴스 · 직전 24시간</h3><p>현재 피드에서 확인 가능한 기사입니다. 신호와의 인과관계는 확인되지 않았습니다.</p>'","'<h3>'+T('당시 공개된 뉴스 · 직전 24시간','Headlines in the prior 24 hours')+'</h3>'")
sub("  dialog(s+' · '+barDate(b),", """  if(en)return dialog(s+' · '+barDate(b),`<div class="line">${badge(a)}<h2>${prices(b.close)} ${esc(D.meta.currency)}</h2></div><h3>${reason(a)}</h3><p>The close crossed ${buy?'above':'below'} the prior trail at ${prices(a.line)}. EMA 9 was ${a.ema==='상단'?'above':'below'} EMA 21. ${b.volume?'Volume was '+fmt(a.rv)+'× its 20-bar average.':'No reported volume.'}</p><h3>${h}-bar price change</h3><p>${a.ret===null?'Pending':barDate(D.bars[i+h])+' · '+sign(a.ret)}</p><h3>Signal rule</h3><p>A 2.5 × ATR(14) trailing stop moves only with the trend. A closing cross reverses direction. RSI and volume provide context.</p><button class="primary" data-focus="${i}">View on chart ${icon('focus')}</button>${coverage(b)}`)
  dialog(s+' · '+barDate(b),""")
sub('esc(a.kind)','esc(tr(a.kind))')
sub("esc(kind)+' '+count+'건'","esc(tr(kind))+' '+count+T('건','')")
sub("'<b>최근 24시간</b>　'","'<b>'+T('최근 24시간','Last 24h')+'</b>　'")
sub("'<small>일부 피드 지연 · '+stamp(N.fetched).slice(5)+' 수집</small>'","'<small>'+T('일부 피드 지연','Partial feed')+' · '+stamp(N.fetched).slice(5)+'</small>'")
sub('${stamp(N.fetched)} KST 수집 · 제목과 제공된 요약의 키워드 분류입니다. 원문에서 내용을 확인하세요.',"${stamp(N.fetched)} KST · ${T('키워드에 따른 분류입니다. 원문에서 내용을 확인하세요.','Keyword classification. Open each source for details.')}")
sub('>관련 뉴스<',">${T('관련 뉴스','Related')}<")
sub('>전체 피드<',">${T('전체 피드','All sources')}<")
between("$('help').onclick", 'function render(', """$('help').onclick=()=>dialog(T('VECTOR 사용 가이드','VECTOR guide'),T(
`<p>종목명이나 티커를 검색하세요. 별표를 누르면 브라우저에 저장됩니다. 한국 종목은 005930.KS 또는 247540.KQ처럼 거래소를 지정하세요.</p>
<h3>차트와 지표</h3><p>BUY와 SELL은 마감된 봉에서 ATR 추적선을 돌파한 지점입니다. 마커를 누르면 근거가 표시됩니다. N은 뉴스입니다. 지표 메뉴에서 EMA와 종목별 수평선을 추가하고 색상과 기간을 바꿀 수 있습니다. VWAP는 일봉에서 매월, 분봉과 시간봉에서 거래일마다 초기화됩니다.</p>
<h3>시장과 뉴스</h3><p>활성 화면에서 시세와 시장 기준 종목은 30초, 뉴스는 2분, 상단 지수는 5분마다 조회합니다. 시세 지연이 있을 수 있습니다. 봉은 거래소 시간, 상단 시세는 한국 시간입니다. 확률의 세부 산식과 자료 범위는 모델 검증에서 확인하세요. 리서치 전용이며 실주문 기능은 없습니다.</p>`,
`<p>Search by ticker or company. Use the star to save symbols. Use exchange suffixes for Korea, e.g. 005930.KS and 247540.KQ.</p><h3>Charts and studies</h3><p>BUY and SELL mark closed-bar ATR reversals. Click a marker for details. N marks news. Use Indicators to add EMA lines and symbol-specific levels, change colors and tune periods. VWAP resets monthly on daily bars and each trading day on intraday charts.</p><h3>Market and news</h3><p>Active tabs refresh prices and the benchmark every 30 seconds, news every 2 minutes and the market strip every 5 minutes. Feeds may be delayed. Candles use exchange time. Quotes use KST. Validation explains coverage. Research only, no order execution.</p>`))
""")
sub('m.kr||m.name','en?m.name:m.kr||m.name')
sub("delay+'분 전 시세'","delay+T('분 전 시세','m old')")
sub("+' 수신'","+T(' 수신',' KST')")
sub("""   $('showline').onclick=()=>{$('atr').checked=!$('atr').checked;indicators()}""","""   $('showline').onclick=()=>{cfg.atr=!cfg.atr;persist();indicators()}""")
sub("+(rising?'상승':'하락')+' 추세</b><span>다음 종가가 '+prices(f[2])+(rising?' 미만이면 SELL':' 초과면 BUY')+'</span><button id=\"showline\">추적선 보기 '","""+(rising?T('상승 추세','Uptrend'):T('하락 추세','Downtrend'))+'</b><span>'+T('다음 종가가 '+prices(f[2])+(rising?' 미만이면 SELL':' 초과면 BUY'),(rising?'SELL if next close < ':'BUY if next close > ')+prices(f[2]))+'</span><button id="showline"> '""")
sub("for(const a of [candles,volume,...avgs])a.setData([])","clearStudies();candles.setData([]);volume.setData([])")
sub("'<span></span>시세를 불러오고 있습니다'","'<span></span>'+tr('시세를 불러오고 있습니다')")
sub("load(true);loadNews();tape()\nfor(", """window.addEventListener('DOMContentLoaded',()=>{
 load(true).then(()=>{if(view?.range&&D&&s===view.s)chart.timeScale().setVisibleLogicalRange(view.range)})
 loadNews();tape()
})
for(""")
pairs={'관심 종목 · 빠른 검색':'Watchlist · Quick search','티커로 조회':'Look up ticker','검색 중…':'Searching…','검색 결과':'Results','검색 결과가 없습니다. 거래소 티커로 검색하세요.':'No matches. Try an exchange ticker.','관심 종목에서 삭제':'Remove from watchlist','관심 종목에 추가':'Add to watchlist',' · 이전 응답':' · Cached','시장 지표 수신 지연':'Market feed delayed','대기 중':'Pending','<div class="empty">이 기간에 확인된 신호가 없습니다.</div>':'<div class="empty">No signals in this period.</div>',' · 뉴스':' · News','<div class="empty">최근 관련 기사를 찾지 못했습니다.</div>':'<div class="empty">No related headlines.</div>','기사를 불러오는 중…':'Loading headlines…','뉴스 피드 연결 지연':'News feed delayed',' · 뉴스 & 이벤트':' · News & events','이전 응답':'Cached','장중':'Open','장 마감':'Closed','지연 가능':'May be delayed','진행 봉 분석 제외 · ':'Last bar pending · ','거래소 기준':'Exchange time','시세 수신 지연으로 마지막 성공 응답을 표시합니다.':'Quote feed delayed. Showing the last successful response.','기존 데이터 유지 · ':'Showing previous data · ','시세를 불러오지 못했습니다. 다른 티커를 검색하거나 새로고침하세요.':'Prices unavailable. Refresh or search another symbol.','자동 갱신':'Auto refresh','갱신 정지':'Paused'}
for ko,eng in pairs.items():s=s.replace("'"+ko+"'","T('"+ko+"','"+eng+"')")
s=s.replace("T(T('갱신 정지','Paused'),'Paused')","T('갱신 정지','Paused')")
p.write_text(s)

