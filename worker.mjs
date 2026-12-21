import {market,news,tape,search,check,spans} from './feeds.mjs'
import {upgrade,reference} from './engine.mjs'
import {analyze} from './model.mjs'
const memory=new Map()
async function cached(key,ttl,fn){const prev=memory.get(key);if(prev&&Date.now()-prev.fetched<ttl)return prev;try{const value={...await fn(),fetched:Date.now()};if(memory.size>100)memory.delete(memory.keys().next().value);memory.set(key,value);return value}catch(err){if(prev)return {...prev,stale:true};throw err}}
async function api(path,p){
  if(path==='/api/search'){
    const q=(p.get('q')||'').trim().slice(0,45)
    return cached('search:'+q,3600000,()=>search(q))
  }
  if(path==='/api/tape')return cached('tape',300000,tape)
  const s=check(p.get('s'))
  if(path==='/api/news')return cached('news:'+s,120000,()=>news(s))
  if(path==='/api/chart'){
    const interval=p.get('i'),h=Number(p.get('h'))
    if(!Object.hasOwn(spans,interval)||![1,5,10].includes(h))throw Error('interval')
    const price=code=>cached('price:'+code+':'+interval,28000,()=>market(code,interval))
    const [data,bench,feed]=await Promise.all([price(s),price(reference(s)).catch(()=>null),cached('news:'+s,120000,()=>news(s)).catch(()=>null)])
    const bars=data.provisional?data.bars.slice(0,-1):data.bars
    return {...data,h,...analyze(bars,h,true),...upgrade(bars,bench,h,s,interval,data.meta,feed)}
  }
  throw Error('path')
}
export default {async fetch(request,env){if(request.method!=='GET')return new Response('Forbidden',{status:403});const {pathname,searchParams}=new URL(request.url);let response;if(pathname.startsWith('/api/')){try{response=Response.json(await api(pathname,searchParams))}catch(err){const invalid=['symbol','interval','empty','HTTP 404'].includes(err.message);response=Response.json({error:invalid?'종목 코드나 조회 기간을 확인하세요.':'데이터 제공자에 연결할 수 없습니다. 잠시 후 다시 시도하세요.'},{status:invalid?400:503})}}else response=await env.ASSETS.fetch(request);const headers=new Headers(response.headers);headers.set('Cache-Control','no-store');headers.set('X-Content-Type-Options','nosniff');headers.set('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'");return new Response(response.body,{status:response.status,statusText:response.statusText,headers})}}