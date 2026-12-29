const COLORS=['#c0563f','#c08a2e','#6b7f4a','#4568a8','#80507c','#2f8086','#c7727f','#77828f'];
const OFFSET=5, DAYS=31, DOW='일월화수목금토';           // 2027년 1월 1일은 금요일
const $=id=>document.getElementById(id);
const store={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
const ROOM=location.hash.slice(1)||store.get('room')||'';
let people=[], me=null, color='', view='mine', mode='f', sel=0, dirty=false, failed=false, loaded=false;
const dow=d=>(OFFSET+d-1)%7;

// ---- 저장소 ----
async function rpc(fn,body,opt={}){
  const headers={'Content-Type':'application/json',apikey:DB_KEY};
  if(DB_KEY.startsWith('eyJ'))headers.Authorization='Bearer '+DB_KEY;
  const res=await fetch(`${DB_URL}/rest/v1/rpc/${fn}`,{method:'POST',headers,body:JSON.stringify({r:ROOM,...body}),...opt});
  const t=await res.text();
  if(!res.ok){let m='';try{m=JSON.parse(t).message}catch{}throw new Error(m||'http '+res.status)}
  return t?JSON.parse(t):null;
}
async function load(){
  const rows=await rpc('get_people');
  if(me){
    const mine=rows.find(p=>p.name===me.name);
    if(mine){if(dirty||act)mine.days=me.days;me=mine}else rows.push(me);
  }
  people=rows;loaded=true;
}
let timer=0,saving=false;
function changed(){dirty=true;clearTimeout(timer);timer=setTimeout(save,500)}
async function save(){
  if(!dirty||!me||saving)return;
  saving=true;dirty=false;
  try{await rpc('save_days',{n:me.name,d:me.days});if(failed){failed=false;foot()}}
  catch{dirty=true;if(!failed){failed=true;foot()}}
  saving=false;
  if(dirty){clearTimeout(timer);timer=setTimeout(save,failed?4000:300)}
}
// 화면을 닫거나 다른 앱으로 넘어갈 때 남은 것을 바로 보낸다
addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'){if(dirty&&me)rpc('save_days',{n:me.name,d:me.days},{keepalive:true}).then(()=>{},()=>{})}
  else refresh();
});
async function refresh(){
  if(document.visibilityState==='hidden'||act)return;
  try{await load()}catch{return}
  if(act)return;
  if(!$('cal').hidden)draw();else{drawArt();drawColors()}
}
setInterval(refresh,10000);

// ---- 그리기 ----
// 사람마다 가로 줄 하나. 다음 날도 하루 종일이면 칸 사이를 이어 준다
const bars=(ps,d)=>{const s=document.createElement('span');s.className='bars';ps.forEach(p=>{const i=document.createElement('i'),v=p.days[d];if(v){i.className=v+(dow(d)<6&&p.days[d+1]==='f'?' go-on':'');i.style.setProperty('--c',p.color)}s.append(i)});return s};
const typed=()=>$('name').value.trim();
let prev=null;   // 첫 화면으로 돌아왔을 때, 칠한 날이 남아 있는 직전 이름
const canMove=()=>!!prev&&!!typed()&&typed()!==prev&&!people.some(p=>p.name===typed());
const moving=()=>canMove()&&$('moveOn').checked;
function drawArt(){
  $('art').replaceChildren(...Array.from({length:42},(_,i)=>{
    const d=i-OFFSET+1,c=document.createElement('div');
    if(d>=1&&d<=DAYS){c.className='day';c.append(bars(people,d))}
    return c;
  }));
}
// 이 휴대폰이 기억하는 이름
const known=()=>store.get('room')===ROOM&&people.find(p=>p.name===store.get('name'))||null;
// 이미 등록한 이름은 치지 않고 눌러서 들어간다
function enter(p,v){
  me=p;prev=null;$('moveOn').checked=false;view=v;sel=0;
  store.set('name',p.name);store.set('room',ROOM);$('name').value=p.name;
  $('join').hidden=true;$('cal').hidden=false;scrollTo(0,0);draw();
}
function drawNames(){
  $('again').hidden=!people.length;
  $('names').replaceChildren(...people.map(p=>{
    const b=document.createElement('button'),i=document.createElement('i');
    i.style.background=p.color;b.append(i,p.name);
    b.onclick=()=>enter(people.find(q=>q.name===p.name)||p,'mine');
    return b;
  }));
}
function drawColors(){
  drawNames();
  $('move').hidden=!canMove();
  if(canMove())$('moveText').textContent=`「${prev}」 이름으로 칠한 날을 이 이름으로 옮기기`;
  const owner=c=>people.find(p=>p.color===c&&p.name!==typed()&&!(moving()&&p.name===prev));
  if(!color||owner(color))color=COLORS.find(c=>!owner(c))||'';
  $('colors').replaceChildren(...COLORS.map((c,k)=>{
    const own=owner(c),b=document.createElement('button');
    b.style.background=c;b.disabled=!!own;
    b.setAttribute('aria-label',own?`${own.name} 님이 쓰는 색`:`${k+1}번 색`);
    b.setAttribute('aria-pressed',c===color);
    b.onclick=()=>{color=c;drawColors()};
    return b;
  }));
  if(loaded)$('msg').textContent=color?'':'8명이 모두 찼어요. 이미 등록한 이름으로만 들어갈 수 있어요.';
  $('look').disabled=!loaded;
  $('go').disabled=!typed()||!loaded||!color;
}
function draw(){
  if(me)document.documentElement.style.setProperty('--me',me.color);
  $('myname').textContent=me?me.name:'';
  const mine=view==='mine';
  $('tMine').setAttribute('aria-selected',mine);$('tAll').setAttribute('aria-selected',!mine);
  $('modes').hidden=!mine;$('people').hidden=mine;
  document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===mode));
  $('people').replaceChildren(...people.map(p=>{const s=document.createElement('span'),i=document.createElement('i');i.style.background=p.color;s.append(i,p.name);return s}));
  const g=$('grid');g.className='grid'+(mine?' mine':'');
  if(g.children.length===0)for(let i=0;i<OFFSET+DAYS;i++){
    const d=i-OFFSET+1,e=document.createElement(d<1?'div':'button');
    e.className='d'+(d>0&&i%7===0?' sun':'');
    if(d>0){e.dataset.d=d;e.innerHTML='<b>'+d+'</b>'}
    g.append(e);
  }
  g.querySelectorAll('[data-d]').forEach(b=>paint(b,+b.dataset.d,mine));
  foot();
}
function paint(b,d,mine){
  b.querySelectorAll('.ink,.bars').forEach(x=>x.remove());
  const v=me?.days[d];   // 이름 없이 구경할 때는 me가 없다
  b.classList.toggle('on',mine&&v==='f');b.classList.toggle('sel',!mine&&d===sel);
  if(mine){
    b.setAttribute('aria-label',`1월 ${d}일 ${v==='f'?'하루 종일':v==='l'?'오후 5시 이후':'비어 있음'}`);
    if(v){const s=document.createElement('span');s.className='ink '+v;b.append(s)}
  }else{
    b.setAttribute('aria-label',`1월 ${d}일 ${people.filter(p=>p.days[d]).length}명 가능`);
    b.append(bars(people,d));
  }
}
function foot(){
  const f=$('foot');f.replaceChildren();
  const say=(t,c='')=>{const p=document.createElement('p');p.textContent=t;p.className=c;f.append(p)};
  if(failed)say('저장이 안 됐어요. 인터넷이 연결되면 다시 저장할게요.','warn');
  if(view==='mine')return say('되는 날을 쭉 끌어서 칠하세요. 다시 끌면 지워져요.');
  if(!sel)return say('날짜를 누르면 누가 되는지 나와요.');
  const h=document.createElement('h3');h.textContent=`1월 ${sel}일 ${DOW[dow(sel)]}요일`;f.append(h);
  const by=v=>people.filter(p=>p.days[sel]===v).map(p=>p.name).join(', ');
  const line=(t,n)=>{const p=document.createElement('p'),a=document.createElement('span'),s=document.createElement('strong');a.textContent=t;s.textContent=n;p.append(a,s);f.append(p)};
  if(by('f'))line('하루 종일',by('f'));
  if(by('l'))line('오후 5시 이후',by('l'));
  if(!by('f')&&!by('l'))say('아직 되는 사람이 없어요.');
}

// ---- 끌어서 칠하기 ----
let act=null,last=null;
const at=e=>{const c=document.elementFromPoint(e.clientX,e.clientY);return c&&c.closest('#grid [data-d]')};
function apply(c){const d=+c.dataset.d;if(act==='x')delete me.days[d];else me.days[d]=act;paint(c,d,true);changed()}
$('grid').addEventListener('pointerdown',e=>{
  if(!e.isPrimary&&e.isTrusted)return;
  const c=at(e);if(!c||view!=='mine')return;
  act=me.days[+c.dataset.d]===mode?'x':mode;last=e;apply(c);
});
addEventListener('pointermove',e=>{
  if(!act)return;
  const n=Math.max(1,Math.ceil(Math.hypot(e.clientX-last.clientX,e.clientY-last.clientY)/12));
  for(let i=1;i<=n;i++){const c=at({clientX:last.clientX+(e.clientX-last.clientX)*i/n,clientY:last.clientY+(e.clientY-last.clientY)*i/n});if(c)apply(c)}
  last=e;
});
['pointerup','pointercancel'].forEach(t=>addEventListener(t,()=>act=null));
$('grid').addEventListener('click',e=>{
  const c=e.target.closest('[data-d]');if(!c)return;const d=+c.dataset.d;
  if(view==='all'){sel=d;draw()}
  else if(e.detail===0&&e.isTrusted){act=me.days[d]===mode?'x':mode;apply(c);act=null}   // 키보드
});
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{mode=b.dataset.m;draw()});
$('tMine').onclick=()=>{if(!me)me=known();if(!me)return showJoin();view='mine';draw()};
$('tAll').onclick=()=>{view='all';draw();refresh()};

// ---- 들어가기 ----
$('name').oninput=()=>{const p=people.find(p=>p.name===typed());if(p)color=p.color;drawColors()};
$('moveOn').onchange=()=>{if(moving())color=people.find(p=>p.name===prev)?.color||color;drawColors()};
function showJoin(){$('cal').hidden=true;$('join').hidden=false;scrollTo(0,0);drawArt();drawColors()}
function showAll(){view='all';sel=0;$('join').hidden=true;$('cal').hidden=false;scrollTo(0,0);draw()}
$('look').onclick=()=>{me=known();showAll();refresh()};
$('back').onclick=async()=>{
  if(!me)return showJoin();
  const b=$('back');b.disabled=true;
  clearTimeout(timer);while(saving)await new Promise(r=>setTimeout(r,50));
  clearTimeout(timer);await save();
  if(dirty){b.disabled=false;return}                    // 저장이 안 됐으면 머문다 (아래에 안내가 뜬다)
  const n=me.name,painted=Object.keys(me.days).length>0;
  if(!painted)try{await rpc('leave_room',{n})}catch{}   // 빈 이름은 남기지 않는다
  prev=painted?n:null;me=null;
  try{await load()}catch{}
  b.disabled=false;$('moveOn').checked=false;
  showJoin();
  $('name').focus();$('name').select();
};
$('name').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!$('go').disabled)$('go').click()};
$('go').onclick=async()=>{
  const n=typed();$('go').disabled=true;$('msg').textContent='';
  try{
    if(moving())await rpc('rename_person',{n:prev,m:n,c:color});else await rpc('join_room',{n,c:color});
    await load();
    enter(people.find(p=>p.name===n),'mine');
  }catch(e){
    if(e.message==='name_taken'){try{await load()}catch{}drawColors();$('msg').textContent='이미 있는 이름이에요. 다른 이름을 써 주세요.'}
    else if(e.message==='color_taken'){try{await load()}catch{}drawArt();drawColors();$('msg').textContent='방금 다른 친구가 그 색을 골랐어요. 새로 고른 색으로 다시 눌러 주세요.'}
    else{$('msg').textContent='연결이 안 됐어요. 잠시 뒤에 다시 눌러 주세요.';$('go').disabled=false}
  }
};
(async()=>{
  $('name').value=store.get('name')||'';
  drawArt();drawColors();
  if(!ROOM){$('msg').textContent='친구가 보내 준 링크를 다시 눌러서 들어와 주세요.';return}
  // 이 휴대폰으로 들어온 적이 있으면 첫 화면을 건너뛰고 모두의 달력부터 보여 준다
  const again=store.get('room')===ROOM&&store.get('name');
  if(again)showAll();
  try{
    await load();$('name').oninput();drawArt();
    if(again&&!$('cal').hidden){me=me||known();if(me)draw();else showJoin()}
  }catch(e){
    showJoin();
    $('msg').textContent=e.message==='no_room'?'링크가 잘못됐어요. 친구에게 링크를 다시 받아 주세요.':'연결이 안 됐어요. 새로 고침해 주세요.'}
})();
