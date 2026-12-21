const sym=/^[A-Z0-9^][A-Z0-9=.\-^]{0,23}$/
export const names={NVDA:'엔비디아',TSLA:'테슬라',AAPL:'애플',MSFT:'마이크로소프트',GOOGL:'알파벳',AMZN:'아마존',META:'메타',AMD:'AMD',PLTR:'팔란티어',AVGO:'브로드컴',MU:'마이크론',INTC:'인텔',NFLX:'넷플릭스',COIN:'코인베이스',MSTR:'스트래티지',TSM:'TSMC',QQQ:'나스닥 100',SPY:'S&P 500',SOXL:'SOXL',TQQQ:'TQQQ','005930.KS':'삼성전자','000660.KS':'SK하이닉스','035420.KS':'네이버','005380.KS':'현대차','035720.KS':'카카오','247540.KQ':'에코프로비엠','086520.KQ':'에코프로','373220.KS':'LG에너지솔루션','BTC-USD':'비트코인','ETH-USD':'이더리움','SOL-USD':'솔라나','XRP-USD':'리플','^KS11':'코스피','^IXIC':'나스닥','^GSPC':'S&P 500','^VIX':'VIX','KRW=X':'원달러 환율','GC=F':'금 선물'}
const memory=new Map(), inFlight=new Map()
export async function cached(key,ttl,fn){
  const prev=memory.get(key)
  if(prev && Date.now()-prev.fetched<ttl)return prev
  if(inFlight.has(key))return inFlight.get(key)
  const task=(async()=>{
    try{
      const value={...await fn(),fetched:Date.now()}
      if(memory.size>100)memory.delete(memory.keys().next().value)
      memory.set(key,value)
      return value
    }catch(err){
      if(prev)return {...prev,stale:true}
      throw err
    }finally{inFlight.delete(key)}
  })()
  inFlight.set(key,task)
  return task
}
async function get(url){
  const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(8000)})
  if(!r.ok)throw Error('HTTP '+r.status)
  return r.text()
}
async function yahoo(path){
  for(const host of ['query1','query2']){
    try{return JSON.parse(await get('https://'+host+'.finance.yahoo.com/'+path))}
    catch(e){if(host==='query2'||e.message==='HTTP 404')throw e}
  }
}
export function check(s){if(!sym.test(s||''))throw Error('symbol');return s}
export async function search(q){
  const clean=q.trim().toUpperCase().slice(0,45)
  const map=new Map()
  for(const [s,name] of Object.entries(names))if((s+' '+name).toUpperCase().includes(clean))map.set(s,{s,name})
  if(clean){
    if(map.size && /[가-힣]/.test(clean))return {items:[...map.values()].slice(0,9)}
    try{
      const results=await yahoo('v1/finance/search?q='+encodeURIComponent(clean)+'&quotesCount=10&newsCount=0')
      for(const item of results.quotes||[]){
        const s=item.symbol
        if(s && sym.test(s) && item.quoteType!=='OPTION')map.set(s,{s,name:names[s]||item.shortname||item.longname||s,ex:item.exchDisp})
      }
    }catch{}
  }
  return {items:[...map.values()].sort((a,b)=>Number(b.s===clean)-Number(a.s===clean)).slice(0,9)}
}
export const spans={'1d':['5y',86400],'1h':['2y',3600],'15m':['60d',900]}
const formats=new Map()
function localDay(t,tz){
  if(!formats.has(tz))formats.set(tz,new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}))
  const date=formats.get(tz).format(t*1000)
  return Date.parse(date+'T00:00:00Z')/1000
}
export function normalize(data,interval,now=Date.now()/1000){
  const {meta:m,timestamp:times,indicators}=data
  const q=indicators.quote[0], tz=m.exchangeTimezoneName||'UTC', period=m.currentTradingPeriod?.regular
  const daily=interval==='1d', step=spans[interval][1]
  const sessions=(m.tradingPeriods?.regular||m.tradingPeriods||[]).flat()
  const bars=[]
  let p=0
  for(let i=0;i<times.length;i++){
    const ts=times[i], open=q.open[i],close=q.close[i],high=q.high[i],low=q.low[i],volume=q.volume[i]??0
    if(![open,close,high,low].every(x=>Number.isFinite(x)&&x>0)||ts>now)continue
    while(p<sessions.length && sessions[p].end<=ts)p++
    const session=sessions[p]?.start<=ts?sessions[p]:null
    if(!daily && !session && bars.length && m.instrumentType!=='CRYPTOCURRENCY'){
      const closeTime=sessions[p-1]?.end??period?.end
      if(closeTime && ts>=closeTime && ts<=closeTime+120)continue
      if(i===times.length-1 && ts===m.regularMarketTime && volume===0 && high===low && ts===bars.at(-1).end && !m.currentTradingPeriod?.regular?.start)continue
    }
    const time=daily?localDay(ts,tz):session?session.start+Math.floor((ts-session.start)/step)*step:Math.floor(ts/step)*step
    let end=daily?(period && localDay(period.start,tz)===time?period.end:ts+(period?period.end-period.start:86400)):Math.min(time+step,session?.end??Infinity)
    if(m.instrumentType==='CRYPTOCURRENCY')end=time+step
    const prev=bars.at(-1)
    if(prev?.time===time){
      // The feed can append a quote timestamp after the actual last candle.
      prev.close=close;prev.high=Math.max(prev.high,high);prev.low=Math.min(prev.low,low);prev.volume=Math.max(prev.volume,volume)
      continue
    }
    if(prev && prev.time>time)continue
    bars.push({time,start:daily?ts:time,open,close,high,low,volume,end})
  }
  if(!bars.length)throw Error('empty')
  const last=bars.at(-1)
  const provisional=last.end>now || (m.regularMarketTime && m.regularMarketTime<last.end-60 && last.end>now-1200)
  return {bars,provisional:!!provisional,meta:{symbol:m.symbol,name:m.longName||m.shortName||m.symbol,kr:names[m.symbol],exchange:m.fullExchangeName||m.exchangeName,currency:m.currency||'',tz,price:m.regularMarketPrice??last.close,change:m.regularMarketChangePercent??null,quoteTime:m.regularMarketTime??last.time,open:!!period&&now>=period.start&&now<period.end,precision:m.currency==='KRW'?0:Math.min(8,Math.max(m.priceHint||2,2-Math.floor(Math.log10(last.close))))}}
}
export async function market(s,interval){
  check(s)
  if(!Object.hasOwn(spans,interval))throw Error('interval')
  const res=await yahoo('v8/finance/chart/'+encodeURIComponent(s)+'?range='+spans[interval][0]+'&interval='+interval)
  return normalize(res.chart.result[0],interval)
}
export async function tape(){
  const rows=await Promise.all(['^GSPC','^IXIC','^KS11','BTC-USD','KRW=X','^VIX'].map(async (s,i)=>{
    await new Promise(done=>setTimeout(done,i*280))
    try{
      const {meta:m,indicators}= (await yahoo('v8/finance/chart/'+encodeURIComponent(s)+'?range=1mo&interval=1d')).chart.result[0]
      return {s,price:m.regularMarketPrice,change:m.regularMarketChangePercent,at:m.regularMarketTime,values:indicators.quote[0].close.filter(Number.isFinite)}
    }catch{return {s}}
  }))
  if(!rows.some(a=>a.price))throw Error('tape')
  return {rows}
}
const decode=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]+>/g,' ').replace(/&quot;/g,'"').replace(/&apos;|&#39;|&#x27;/gi,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
const groups=[
  ['실적',/실적|순이익|영업익|매출|earnings|revenue|guidance|profit/i],
  ['정책',/규제|제재|수출|관세|소송|조사|규정|법안|tariff|ban\b|regulat|lawsuit|export/i],
  ['거시',/금리|물가|연준|고용|환율|통화정책|inflation|fed\b|rates?\b|CPI/i],
  ['기업',/공급|계약|수주|인수|투자|협력|합병|출시|인사|제품|deal|partnership|launch|merger|acqui/i],
  ['주주',/배당|자사주|유상증자|분할|buyback|dividend|stock split/i],
  ['전망',/전망|목표가|목표주가|추천|의견|전략|rating|target|analyst/i]
]
export function parseNews(xml,kr){
  return xml.split(/<item>/i).slice(1).flatMap(item=>{
    const tag=k=>decode(item.match(new RegExp('<'+k+'(?: [^>]*)?>([\\s\\S]*?)</'+k+'>','i'))?.[1]||'')
    const url=tag('link'),at=Date.parse(tag('pubDate'))
    if(!/^https?:\/\//i.test(url)||!Number.isFinite(at)||at>Date.now()+60000||at<Date.now()-14*86400000)return []
    let source=tag('source')||new URL(url).hostname.replace(/^www\./,'')
    let title=tag('title')
    if(title.endsWith(' - '+source))title=title.slice(0,-source.length-3)
    const summary=kr?'':tag('description').slice(0,400)
    const kind=groups.find(([,pattern])=>pattern.test(title+' '+summary))?.[0]||'시장'
    return title?[{title,source,url,at,kind,summary,kr}]:[]
  })
}
export async function news(s){
  check(s)
  const term=names[s]||s
  const feeds=['https://news.google.com/rss/search?q='+encodeURIComponent('"'+term+'" when:7d')+'&hl=ko&gl=KR&ceid=KR:ko','https://feeds.finance.yahoo.com/rss/2.0/headline?s='+encodeURIComponent(s)+'&region=US&lang=en-US']
  const settled=await Promise.allSettled(feeds.map(async(u,i)=>{const xml=await get(u);if(!xml.includes('<rss'))throw Error('rss');return parseNews(xml,i===0)}))
  if(settled.every(x=>x.status==='rejected'))throw Error('news')
  const seen=new Set()
  const items=settled.flatMap(r=>r.value||[]).sort((a,b)=>b.at-a.at).filter(x=>{
    const k=x.title.replace(/[^a-z가-힣0-9]/gi,'').slice(0,38)
    if(seen.has(k))return false
    seen.add(k);return true
  })
  return {items:items.slice(0,90),partial:settled.some(x=>x.status==='rejected')}
}
