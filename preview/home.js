{
const $=id=>document.getElementById(id);
const todo=[["모델명 찾기","혼자"],["서비스센터 번호 찾기","혼자"],["증상을 말로 설명하기","혼자"],["고칠지 새로 살지 계산하기","혼자"],["직접 해도 안전한지 알아보기","혼자"],["버리는 방법 알아보기","혼자"]];
$("todo").innerHTML=todo.map(([a,b])=>`<li><span>${a}</span><span class="d"></span><span class="s">${b}</span></li>`).join("");

const ico={
 cam:'<svg viewBox="0 0 72 72" aria-hidden="true"><rect x="8" y="20" width="56" height="40" rx="8" fill="currentColor"/><rect x="24" y="12" width="24" height="12" rx="4" fill="currentColor"/><circle cx="36" cy="40" r="12" fill="var(--paper)"/><circle cx="36" cy="40" r="6" fill="#e5532d"/></svg>',
 ai:'<svg viewBox="0 0 72 72" aria-hidden="true"><rect x="8" y="10" width="56" height="52" rx="8" fill="none" stroke="currentColor" stroke-width="5"/><path d="M18 26h36M18 38h24M18 50h30" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><circle cx="54" cy="44" r="8" fill="#e5532d"/></svg>',
 fix:'<svg viewBox="0 0 72 72" aria-hidden="true"><path d="M18 54l26-26" stroke="currentColor" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="22" r="12" fill="none" stroke="currentColor" stroke-width="6"/><path d="M50 8v8M64 22h-8" stroke="var(--paper)" stroke-width="7"/><circle cx="18" cy="54" r="6" fill="#e5532d"/></svg>'};
const steps=[["cam","사진을 찍어요","고장 난 물건을 찍고, 어떻게 이상한지 고르기만 하세요. 소리가 이상하면 동영상도 돼요."],["ai","AI가 알려 드려요","고장 원인과 가능성, 수리비와 새 제품 값을 나란히 보여 드려요. 고칠지 바꿀지도 알려 드려요."],["fix","고치거나 맡겨요","쉬운 고장은 고치는 방법과 필요한 물건을, 어려운 고장은 서비스센터나 동네 수리점을 알려 드려요."]];
$("steps").innerHTML=steps.map(([i,t,d],k)=>`<li>${ico[i]}<span class="n">${k+1}<small>단계</small></span><h3>${t}</h3><p>${d}</p></li>`).join("");

const stop=[["탄 냄새·연기",true,"바로 플러그를 뽑으세요. 다시 켜지 마세요."],["물에 젖은 전기 제품",true,"완전히 말라도 속은 위험할 수 있어요. 전문가에게 맡기세요."],["전자레인지 속",true,"전원을 꺼도 높은 전기가 남아 있어요. 절대 열지 마세요."],["전선이 벗겨짐",false,"쓰지 말고 서비스센터로 보내세요. 테이프로 감지 마세요."]];
$("stop").innerHTML=stop.map(([t,h,d])=>`<div class="${h?"hot":""}"><b>${t}</b><span>${d}</span></div>`).join("");

const order=["제조사 공식 서비스센터","제품 라벨의 제조원·수입원","산 곳(쇼핑몰·매장)","근처 수리점·수선집","그래도 안 되면 1372 소비자상담센터"];
$("order").innerHTML=order.map((t,k)=>`<li><span>${k+1}순위</span>${t}</li>`).join("");

const who=[["지금","혼자 사는 분","물어볼 사람 없이 고장을 만났을 때, 옆에서 알려 주는 친구가 돼요."],["지금","어르신","큰 글씨와 소리로, 자녀에게 묻지 않아도 혼자 해결할 수 있게 도와요."],["계획","동네 수리점","가까운 수리점·수선집과 이어 드리는 제휴를 준비하고 있어요."],["계획","지자체","주민센터 수리 지원, 폐가전 무상 수거와 함께하는 방법을 찾고 있어요."]];
$("who").innerHTML=who.map(([a,t,d])=>`<div><span class="tagp">${a}</span><h3>${t}</h3><p>${d}</p></div>`).join("");

const qa=[["어떤 물건을 진단할 수 있나요?","지금은 전기포트·전자레인지·드라이기·무선 청소기·무선 이어폰 같은 작은 가전과 패딩·바지·셔츠·운동화·가방을 진단해요. 목록에 없는 가전은 ‘그 외’를 고르고 이름을 적으면, 원인을 짐작하고 물어볼 곳을 알려 드려요(값은 알려 드리지 않아요)."],["AI 진단은 꼭 맞나요?","아니요, 사진으로 보는 추정이에요. 그래서 ‘가능성 높음·보통·낮음’으로 알려 드리고, 확인하는 방법도 함께 알려 드려요."],["고칠 수 없으면 어떻게 하나요?","가전은 폐가전 무상 방문수거(1599-0903)를, 옷은 기부처와 의류수거함을 알려 드려요."],["전화 걸기가 어려워요.","서비스센터에 보여 줄 증상 요약을 만들어 드려요. 문자로 보내거나 화면을 보여 주기만 해도 돼요."]];
$("qa").innerHTML=qa.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join("");

const root=document.documentElement,sz=$("size");
const setBig=b=>{root.classList.toggle("big",b);sz.setAttribute("aria-pressed",b);sz.textContent=b?"글씨 보통":"글씨 크게";try{localStorage.setItem("fot-big",b?"1":"")}catch(e){}};
try{setBig(localStorage.getItem("fot-big")==="1")}catch(e){}
sz.addEventListener("click",()=>setBig(!root.classList.contains("big")));

const say=$("say");let tm=0,started=false;
const ttsStop=()=>{clearTimeout(tm);try{speechSynthesis.cancel()}catch(e){}say.textContent="이 페이지 듣기"};
const fail=()=>{ttsStop();say.textContent="이 화면에서는 소리가 안 나와요";};
try{speechSynthesis.getVoices()}catch(e){}
say.addEventListener("click",()=>{
  if(!("speechSynthesis" in window))return fail();
  if(speechSynthesis.speaking||say.textContent==="그만 듣기")return ttsStop();
  speechSynthesis.cancel();started=false;
  const v=speechSynthesis.getVoices().find(x=>x.lang.replace("_","-").toLowerCase().startsWith("ko"));
  const parts=[...document.querySelectorAll("h1,h2,.lead,.steps h3,.steps p")].map(e=>e.textContent.trim()).join(". ").split(/(?<=[.!?])\s+/).filter(Boolean);
  parts.forEach((t,i)=>{const u=new SpeechSynthesisUtterance(t);if(v)u.voice=v;u.lang="ko-KR";u.rate=.9;u.onstart=()=>started=true;
    if(i===parts.length-1)u.onend=ttsStop;u.onerror=e=>{if(e.error!=="interrupted"&&e.error!=="canceled")fail()};speechSynthesis.speak(u)});
  try{speechSynthesis.resume()}catch(e){}
  say.textContent="그만 듣기";
  tm=setTimeout(()=>{if(!started&&!speechSynthesis.speaking)fail()},1500);
});
}
