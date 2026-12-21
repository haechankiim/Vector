from pathlib import Path
p=Path('outputs/Vector/feeds.mjs')
s=p.read_text().replace("    if(!daily && !session && period && ts>=period.end && ts<=period.end+120 && bars.length)continue","""    if(!daily && !session && bars.length && m.instrumentType!=='CRYPTOCURRENCY'){
      const closeTime=sessions[p-1]?.end??period?.end
      if(closeTime && ts>=closeTime && ts<=closeTime+120)continue
      if(i===times.length-1 && ts===m.regularMarketTime && volume===0 && high===low && ts===bars.at(-1).end && !m.currentTradingPeriod?.regular?.start)continue
    }""")
s=s.replace('let end=daily?(period && localDay(period.start,tz)===time?period.end:ts+86400):Math.min(time+step,session?.end??Infinity)',"""let end=daily?(period && localDay(period.start,tz)===time?period.end:ts+(period?period.end-period.start:86400)):Math.min(time+step,session?.end??Infinity)""")
s=s.replace('bars.push({time,open,close,high,low,volume,end})','bars.push({time,start:daily?ts:time,open,close,high,low,volume,end})')
s=s.replace('    try{\n      const results=await yahoo',"""    if(map.size && /[가-힣]/.test(clean))return {items:[...map.values()].slice(0,9)}
    try{
      const results=await yahoo""")
p.write_text(s)
p=Path('outputs/Vector/public/style.css')
s=p.read_text().replace('\ntable{','\n#detail table{').replace('\nth,td{','\n#detail th,#detail td{').replace('\nth:first-child,td:first-child','\n#detail th:first-child,#detail td:first-child').replace('\nth{','\n#detail th{')
s+="""
#context{display:flex;align-items:center;gap:9px;border-top:1px solid var(--edge);padding:12px 22px;font-size:13px;color:#b6bece;flex-wrap:wrap;line-height:1.5}
#context:empty{display:none}
#context b{font-weight:600}
#context .ico{width:16px}
#context button{margin-left:auto;padding:0;color:#bda8ff;font-size:12px}
#newsbrief{font-size:12px;line-height:1.6;color:#b1b9c8;padding:0 21px 11px;border-bottom:1px solid var(--edge)}
#newsbrief:empty{display:none}
#newsbrief b{color:#cdbbff;font-weight:500}
@media(max-width:620px){#context{padding:10px 12px;gap:6px;font-size:12px}#context button{display:none}#context .ico{display:none}}
"""
p.write_text(s)
p=Path('outputs/Vector/public/index.html')
s=p.read_text().replace('<div class="chartfoot">','<div id="context"></div>\n<div class="chartfoot">').replace('<div id="newslist">','<div id="newsbrief"></div><div id="newslist">')
p.write_text(s)
p=Path('outputs/Vector/public/app.js')
s=p.read_text().replace("let s=localStorage.symbol||'NVDA',interval='1d',h=5,n=120","let s=localStorage.symbol||'NVDA',interval='1d',h=5,n=window.innerWidth<620?60:120")
s=s.replace('for(const item of N.items){','for(const item of relevant()){').replace('b=>b.time<=item.at/1000','b=>b.start<=item.at/1000').replace('item.at/1000>D.bars[i].end','item.at/1000>=D.bars[i].end').replace('N.items.filter(a=>a.at>=bar.time*1000&&a.at<=bar.end*1000)','relevant().filter(a=>a.at>=bar.start*1000&&a.at<bar.end*1000)')
s=s.replace("if(!N)$('newslist').textContent='기사를 불러오는 중…'","if(!N){$('newslist').textContent='기사를 불러오는 중…';$('newsbrief').innerHTML=''}")
s=s.replace("  $('newslist').innerHTML=(N.stale", """  const top={}
  for(const a of list)if(Date.now()-a.at<86400000)top[a.kind]=(top[a.kind]||0)+1
  const counts=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,3)
  $('newsbrief').innerHTML=counts.length?'<b>최근 24시간</b>　'+counts.map(([kind,count])=>esc(kind)+' '+count+'건').join(' · '):''
  $('newslist').innerHTML=(N.stale""")
s=s.replace("'rows','prediction','basis','pins'","'rows','prediction','basis','pins','context'")
s=s.replace("  star();draw(reset);forecast();newsPanel()", """  const f=D.series.at(-1),last=D.bars[D.series.length-1]
  if(f&&f[2]!=null){
    const rising=last.close>=f[2]
    $('context').innerHTML=icon(rising?'trending-up':'trending-down')+'<b class="'+(rising?'up':'down')+'">'+(rising?'상승':'하락')+' 추세</b><span>다음 종가가 '+prices(f[2])+(rising?' 미만이면 SELL':' 초과면 BUY')+'</span><button id="showline">추적선 보기 '+icon('chevron-right')+'</button>'
    $('showline').onclick=()=>{$('atr').checked=!$('atr').checked;indicators()}
  }else $('context').innerHTML=''
  star();draw(reset);forecast();newsPanel()""")
s=s.replace("  volume.applyOptions({visible:$('vol').checked})","  volume.applyOptions({visible:$('vol').checked})\n  if($('showline'))$('showline').innerHTML=($('atr').checked?'추적선 숨기기':'추적선 보기')+icon('chevron-right')")
s=s.replace("  if(!D)return\n  let b=D.bars[i]||D.bars.at(-1),f=D.series[i]","  if(!D)return\n  if(!D.bars[i])i=D.bars.length-1\n  let b=D.bars[i],f=D.series[i]")
s=s.replace("  const original=chart.timeScale().getVisibleLogicalRange(),m=D.meta","  const original=chart.timeScale().getVisibleLogicalRange(),m=D.meta")
s=s.replace("const b=D.bars[i],buy=signal.side==='BUY',x=ts.timeToCoordinate(b.time),y=candles.priceToCoordinate(buy?b.low:b.high)","""const b=D.bars[i],buy=signal.side==='BUY',x=ts.timeToCoordinate(b.time)
    const radius=Math.min(4,Math.ceil(17*(range.to-range.from)/ts.width()))
    const local=D.bars.slice(Math.max(0,i-radius),i+radius+1)
    const y=candles.priceToCoordinate(buy?Math.min(...local.map(a=>a.low)):Math.max(...local.map(a=>a.high)))""")
s=s.replace("if(!r.ok)throw Error(data.error)","if(!r.ok)throw Error(data.error)")
s=s.replace("if(q", "if(q")
s=s.replace('if(go && code &&', 'if(go && code &&')
s=s.replace("if(selected>=0)choose(items[selected].s);else look(e.target.value.trim(),true)","if(selected>=0)choose(items[selected].s);else if(e.target.value.trim())look(e.target.value.trim(),true)")
s=s.replace("function choose(code){","function choose(code){\n  clearTimeout(timer)")
s=s.replace("if(!q)return searchList", "if(!q)return searchList")
s=s.replace("  const code=direct(q)", """  const match=Object.entries(aliases).find(([,name])=>name===q)
  if(go&&match)return choose(match[0])
  const code=direct(q)""")
s=s.replace("h+(interval==='1d'?'일봉':'봉')","h+'봉'")
p.write_text(s)
