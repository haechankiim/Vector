import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {market,news,tape,search,cached,check,spans} from './feeds.mjs'
import {upgrade,reference} from './engine.mjs'
import {analyze} from './model.mjs'
const port=Number(process.env.PORT||4178)
const assets={'/journal.js':'journal.js','/indicators.js':'indicators.js','/editor.js':'editor.js','/locale.js':'locale.js','/':'index.html','/app.js':'app.js','/style.css':'style.css','/vendor/chart.js':'vendor/chart.js','/vendor/icons.svg':'vendor/icons.svg','/vendor/chart-LICENSE.txt':'vendor/chart-LICENSE.txt','/vendor/icons-LICENSE.txt':'vendor/icons-LICENSE.txt','/logo.svg':'logo.svg'}
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',txt:'text/plain'}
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
createServer(async(req,res)=>{
  const respond=(code,type,body)=>{res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'"});res.end(body)}
  if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)||req.method!=='GET')return respond(403,'text/plain','Forbidden')
  try{
    const {pathname:path,searchParams:p}=new URL(req.url,'http://localhost')
    if(Object.hasOwn(assets,path)){
      const f=assets[path]
      return respond(200,types[f.split('.').at(-1)],await readFile(new URL('public/'+f,import.meta.url)))
    }
    if(path.startsWith('/api/'))return respond(200,'application/json',JSON.stringify(await api(path,p)))
    respond(404,'text/plain','Not found')
  }catch(err){
    const invalid=['symbol','interval','empty','HTTP 404'].includes(err.message)
    respond(invalid?400:503,'application/json',JSON.stringify({error:invalid?'종목 코드나 조회 기간을 확인하세요.':'데이터 제공처에 연결할 수 없습니다. 잠시 후 다시 시도하세요.'}))
  }
}).listen(port,'127.0.0.1',()=>console.log('VECTOR   http://127.0.0.1:'+port+'   종료 Ctrl+C'))
