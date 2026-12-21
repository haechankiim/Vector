const en=localStorage.vectorLang==='en'
const T=(ko,us)=>en?us:ko
const translations={
 '터미널':'Terminal','신호 기록':'Signals','모델 검증':'Validation','종목명 또는 티커 검색':'Search name or ticker','종목 검색':'Search ticker','자동 갱신':'Auto refresh',
 '시세 30초 · 뉴스 2분 · 시장 지표 5분마다 갱신':'Quotes 30s · News 2m · Market strip 5m','새로고침':'Refresh','사용 가이드':'Guide',
 '시장 지표 불러오는 중…':'Loading markets…','관심 종목에 추가':'Add to watchlist','15분':'15m','1시간':'1h','일봉':'1D','매매 신호':'Signals','이벤트':'News','지표':'Indicators',
 '차트 위치 초기화':'Reset view','차트 확대':'Expand chart','시세를 불러오고 있습니다':'Loading prices…','30봉':'30 bars','60봉':'60 bars','120봉':'120 bars','250봉':'250 bars','전체':'All',
 '최근 매매 신호':'Recent signals','전체 기록':'History','방향 확률':'Direction forecast','예측 기간':'Horizon','1봉 후':'1 bar','5봉 후':'5 bars','10봉 후':'10 bars',
 '뉴스 & 이벤트':'News & events','더보기':'More','기사를 불러오는 중…':'Loading headlines…','닫기':'Close',
 '실적':'Earnings','정책':'Policy','거시':'Macro','기업':'Business','주주':'Capital','전망':'Outlook','시장':'Market'
}
const tr=k=>en?translations[k]||k:k
if(en){
 document.documentElement.lang='en'
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 while(walker.nextNode()){
  const n=walker.currentNode
  if(translations[n.data.trim()])n.data=tr(n.data.trim())
 }
 for(const key of ['aria-label','title','placeholder'])for(const el of document.querySelectorAll('['+key+']'))el.setAttribute(key,tr(el.getAttribute(key)))
 document.querySelector('footer div').textContent='Yahoo Finance · Google News  /  Quotes may be delayed · Research only · No order execution'
 document.getElementById('language').textContent='한국어'
}
document.getElementById('language').onclick=()=>{
 localStorage.vectorLang=en?'ko':'en'
 sessionStorage.vectorView=JSON.stringify({interval,h,n,auto,s,signals:$('signals').classList.contains('on'),events:$('events').classList.contains('on'),range:chart.timeScale().getVisibleLogicalRange()})
 location.reload()
}
