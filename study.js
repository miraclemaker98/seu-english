'use strict';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),pad=i=>String(i).padStart(2,'0');
const tabs=['自编题','论文写作','技术与会议','知识库','题卡库'],groups=['全部专题',...GUIDES.map(g=>g.title)],types=['全部题型','单选','判断','填空','表达'],views=['全部进度','错题','收藏','已掌握','未掌握'];
let section=0,topic=0,mode=0,view=0,pos=0,items=[],answer=false,chosen=-1,progress={},saved=true,search=['','','','',''],last=[1,0,14,25,1],timer;
const CARD_TAB=4,tabOrder=[4,0,1,2,3],routes=['practice','writing','communication','notes','cards'];
const isCard=()=>section===CARD_TAB,isGuide=()=>section>0&&section<CARD_TAB;
const categories=['全部分类',...new Set(CARDS.map(r=>r.g))],statuses=['全部答案','原答','参考','要点','评分要求','待核'],papers=['全部题卡','不含原页','需线下核对','题目附原页','答案附原页'];
const statusNotes={原答:'原答来自资料中的解答或批注，可能有笔误。',参考:'参考解法仅供比对，可有其他合理表达。',要点:'此题提供作答要点，开放题可有不同答案。',评分要求:'请按原评分要求自评，补充范例供参考。',待核:'题干、版本或答案存在疑点，请核对原资料。'};
let category=0,statusMode=0,paperMode=0,cardView=0;
const idOf=r=>isCard()?'card-'+r.id:r.id;
function prepCard(r){
 let options=[],answerIndex=-1,stem=r.q;
 if(/^(正确|错误|True|False)$/i.test(r.a)){
  options=['True','False'];answerIndex=/^(正确|True)$/i.test(r.a)?0:1;
 }else if(/^[A-E](?:$|\. )/.test(r.a)){
  const chunks=r.q.split(/\n(?=[A-E]\. )/);
  const idx='ABCDE'.indexOf(r.a[0]);
  if(chunks.length>2&&idx<chunks.length-1&&chunks.slice(1).every((s,i)=>s.startsWith('ABCDE'[i]+'. '))){
   options=chunks.slice(1).map(v=>v.slice(3));stem=chunks[0];answerIndex=idx;
  }
 }
 return {...r,stem,options,answerIndex,haystack:[r.g,r.n,r.q,r.a,r.ref,r.memo,r.qPages,r.aPages].join(' ').toLowerCase()};
}
const deck=CARDS.map(prepCard);
function cardFilter(r,k){
 const m=progress[idOf(r)]||{};
 return (!category||r.g===categories[category])&&(!statusMode||r.s===statuses[statusMode])&&
 [true,!r.qPages&&!r.aPages,!!(r.qPages||r.aPages),!!r.qPages,!!r.aPages][paperMode]&&
 [true,m.bad,m.star,m.ok,!m.ok][cardView]&&(/^#?\d+$/.test(k)?r.id===Number(k.replace('#','')):r.haystack.includes(k));
}
function cardTools(){
 return '<div class="row">'+selectBox('category','分类',categories,category)+selectBox('statusMode','答案类型',statuses,statusMode)+'</div><div class="row">'+selectBox('paperMode','原页情况',papers,paperMode)+selectBox('cardView','进度',views,cardView)+'</div>';
}
function pageNote(label,ref){
 return ref?`<div class="offline"><b>${label} · 请线下核对</b><br>${esc(ref)}。网页仅保留文字，可在本地完整版搜索同一题卡编号查看原页。</div>`:'';
}
function renderCard(r,choices,pager){
 $('body').innerHTML=`<article class="sheet">
 <div class="row spread"><span class="kicker">${esc(r.g)}　 /　 #${r.id}</span><span class="pill ${r.s==='待核'?'warn':''}">${esc(r.s)}</span></div>
 <h1>${esc(r.n)}</h1><div class="ref">出处　${esc(r.ref)}</div>
 <div class="q">${esc(r.stem)}</div>${pageNote('题目原页',r.qPages)}
 ${choices||'<textarea aria-label="试写区" placeholder="在这里试写，切换题目后清空。"></textarea>'}
 <div class="row spread controls"><button class="primary" id="reveal" onclick="reveal()">查看答案</button><div class="row" id="flags">${buttons()}</div></div>
 <div id="solution"></div><div class="note">${statusNotes[r.s]}${r.aPages?' 答案附原页，展开后可查页码。':''}</div></article>${pager}
 <div class="hint" id="storage">${saved?'记录仅保存在当前浏览器。':'当前浏览器未允许保存记录。'}左右方向键切题，空格查看答案。</div>
 <details class="hint"><summary>如何核对题卡</summary>本栏有 657 张文字题卡，与本地完整版同号。长题可能按连续小题或整组任务合并。部分题干为摘要，图表、选项或原解需回到线下资料查看，页码按文件页序计。可用“原页情况”筛选带图条目。另有 116 道自编练习，进度独立记录。</details>`;
}

const key='seu-english-public-v1';
try{progress=JSON.parse(localStorage.getItem(key)||'{}')}catch{saved=false}
const phone=()=>matchMedia('(max-width:820px)').matches,cur=()=>items[pos];
function topOfCard(){if(phone())$('body').scrollIntoView({block:'start'});else window.scrollTo(0,0)}
function selectBox(n,label,a,v){return `<select aria-label="${label}" onchange="${n}=Number(this.value);apply(true)">${a.map((t,i)=>`<option value="${i}" ${v===i?'selected':''}>${esc(t)}</option>`).join('')}</select>`}
function openTab(t,id=last[t]){
 clearTimeout(timer);section=t;last[t]=id;
 if(location.hash!=='#'+routes[t]){try{history.replaceState(null,'','#'+routes[t])}catch{}}
 $('tabs').innerHTML=tabOrder.map(i=>`<button class="${i===t?'on':''}" onclick="openTab(${i})">${tabs[i]}</button>`).join('');
 $('filters').innerHTML=`<input type="search" aria-label="搜索" placeholder="${isGuide()?'检索标题和正文':'搜题号、考点或答案'}" value="${esc(search[t])}">`+(isCard()?cardTools():t?'':selectBox('topic','专题',groups,topic)+'<div class="row">'+selectBox('mode','题型',types,mode)+selectBox('view','进度',views,view)+'</div>');
 $('filters').querySelector('input').oninput=e=>{search[t]=e.target.value;clearTimeout(timer);timer=setTimeout(()=>apply(true),130)};
 $('list').classList.remove('show');apply(false);scrollTo(0,0)
}
function reset(){search[section]='';if(!section)topic=mode=view=0;if(isCard())category=statusMode=paperMode=cardView=0;openTab(section,[1,0,14,25,1][section])}
function apply(first){
 let k=search[section].trim().toLowerCase();
 items=isCard()?deck.filter(r=>cardFilter(r,k)):section?GUIDES.filter(g=>g.k===section-1&&(g.title+g.plain).toLowerCase().includes(k)):BANK.filter(r=>{
 const m=progress[r.id]||{};
 return(!topic||r.topic===topic-1)&&(!mode||types[mode]===r.kind)&&[true,m.bad,m.star,m.ok,!m.ok][view]&&(/^\d+$/.test(k)?r.id===+k:[r.q,r.a,r.ex,...r.options,groups[r.topic+1]].join(' ').toLowerCase().includes(k))});
 pos=first?0:Math.max(0,items.findIndex(x=>x.id===last[section]));draw();if(!phone())scrollTo(0,0)
}
function list(){
 $('count').innerHTML=`<span>${items.length} ${isGuide()?'篇讲义':(isCard()?'张 · 已掌握 ':'题 · 已掌握 ')+items.filter(r=>progress[idOf(r)]?.ok).length}</span><button class="flat" id="mini" onclick="$('list').classList.toggle('show')">目录</button><button class="flat" onclick="reset()">重置筛选</button>`;
 $('list').innerHTML=items.map((r,i)=>{const m=progress[idOf(r)]||{};return `<button class="${i===pos?'here':''}" onclick="go(${i})"><span class="num">${pad(isGuide()?r.id+1:r.id)}</span>${isGuide()?esc(r.title):(isCard()?esc(r.n):r.kind+' · '+esc(groups[r.topic+1].replace(/^(U\d|TC [\d–]+|IC [\d–]+) /,'')))+(m.star?' ★':'')+(m.bad?' ×':m.ok?' ✓':'')+'<small>'+esc(r.q.slice(0,80))+'</small>'}</button>`}).join('');
 const b=$('list').querySelector('.here');if(b){const l=$('list'),y=b.getBoundingClientRect().top-l.getBoundingClientRect().top;if(y<0||y+b.offsetHeight>l.clientHeight)l.scrollTop+=y-25}
}
function go(i){if(!items.length)return;pos=(i+items.length)%items.length;$('list').classList.remove('show');draw();topOfCard()}
function next(d){go(pos+d)}
function shuffle(){if(items.length>1)next(1+Math.floor(Math.random()*(items.length-1)))}
function study(i){let g=GUIDES[i];search[g.k+1]='';openTab(g.k+1,i);topOfCard()}
function practice(i){topic=i+1;mode=view=0;search[0]='';openTab(0,4*i+1);topOfCard()}
function buttons(){let m=progress[idOf(cur())]||{};return [['star',m.star?'★ 已收藏':'☆ 收藏'],['bad',m.bad?'移出错题':'记为错题'],['ok',m.ok?'✓ 已掌握':'已掌握']].map(([k,t])=>`<button class="${m[k]?'active':''}" onclick="toggle('${k}')">${t}</button>`).join('')}
function toggle(k){let m=progress[idOf(cur())]??={};m[k]=!m[k];if(m[k]&&k==='bad')m.ok=false;if(m[k]&&k==='ok')m.bad=false;try{localStorage.setItem(key,JSON.stringify(progress))}catch{saved=false}if(isCard()?cardView:view)apply(false);else{list();$('flags').innerHTML=buttons();if(!saved)$('storage').textContent='浏览器未允许保存记录。'}}
function draw(){
 answer=false;chosen=-1;list();let r=cur();if(!r){$('body').innerHTML='<div class="sheet empty">没有符合条件的内容。<button class="flat" onclick="reset()">查看全部</button></div>';return}
 last[section]=r.id;
 let pager=`<div class="row spread pager"><button onclick="next(-1)">← 上一${isGuide()?'篇':'题'}</button><span class="muted">${pos+1} / ${items.length}</span>${isGuide()?'':'<button onclick="shuffle()">随机抽题</button>'}<button onclick="next(1)">下一${isGuide()?'篇':'题'} →</button></div>`;
 if(isGuide()){$('body').innerHTML=`<article class="sheet read"><div class="row spread"><span class="kicker">${tabs[section]}　/　${pad(r.id+1)}</span><button class="flat" onclick="window.print()">打印本篇</button></div><h1>${esc(r.title)}</h1>${r.html}<div class="practice"><button class="primary" onclick="practice(${r.id})">练习本节 4 题</button><button onclick="openTab(0)">返回自编题</button><button onclick="openTab(4)">题卡库</button></div></article>${pager}`;return}
 let choices=r.options.map((s,i)=>`<button class="choice" onclick="choose(${i})">${String.fromCharCode(65+i)}. ${esc(s)}</button>`).join('');
 if(isCard()){renderCard(r,choices,pager);return}
 $('body').innerHTML=`<article class="sheet"><div class="row spread"><span class="kicker">自编练习　 /　 #${r.id}</span><span class="pill">${r.kind}</span></div><h1>${esc(groups[r.topic+1])}</h1><button class="flat" onclick="study(${r.topic})">阅读对应讲义 ↗</button><div class="q">${esc(r.q)}</div>${choices||'<textarea placeholder="可在这里试写，切换题目后清空。对照参考答案自行判断。" aria-label="试写区"></textarea>'}<div class="row spread controls"><button class="primary" id="reveal" onclick="reveal()">查看答案</button><div class="row" id="flags">${buttons()}</div></div><div id="solution"></div><div class="note">${choices?'点选后显示解析。错题和掌握状态可手动标记。':'表达形式可以有多种，重点核对语义和语法。'}</div></article>${pager}<div class="hint" id="storage">${saved?'记录仅保存在当前浏览器。':'当前浏览器未允许保存记录。'}左右方向键切题，空格查看答案。</div><details class="hint"><summary>关于这份复习材料</summary>本栏是同学自编的学习材料，含 29 篇讲义和 116 道练习，涵盖论文写作、技术传播、国际会议与阅读方法。示例数据用于教学演示。本站为同伴学习项目，题卡库中的历年题目整理与答案仅供复习。</details>`
}
function choose(i){if(answer)return;chosen=i;reveal()}
function reveal(){
 answer=!answer;const r=cur(),right=isCard()?r.answerIndex:r.options.indexOf(r.a);document.querySelectorAll('.choice').forEach((b,i)=>b.className='choice'+(!answer?'':i===right?' correct':i===chosen?' miss':''));
 $('reveal').textContent=answer?'收起答案':'查看答案';
 if(isCard()){
  let result=chosen<0?r.s:chosen===right?'与答案一致':'请再核对';
  let expanded=right>=0&&/^[A-E]$/.test(r.a)?r.a+'. '+r.options[right]:r.a;
  $('solution').innerHTML=answer?`<div class="answer"><h3>${result}</h3><div class="ans">${esc(expanded)}</div>${r.memo?'<div class="memo">'+esc(r.memo)+'</div>':''}${pageNote('答案原页',r.aPages)}</div>`:'';
 }else $('solution').innerHTML=answer?`<div class="answer"><h3>${chosen<0?'参考答案':chosen===right?'回答正确':'再看一遍'}</h3><div class="ans">${right<0?'':String.fromCharCode(65+right)+'. '}${esc(r.a)}</div>${r.ex?'<div class="memo">'+esc(r.ex)+'</div>':''}</div>`:'';
 if(!answer)chosen=-1;else if($('solution').getBoundingClientRect().top>innerHeight-120)$('reveal').scrollIntoView({block:'center'})
}
document.addEventListener('keydown',e=>{if(!cur()||e.ctrlKey||e.metaKey||e.altKey||['TEXTAREA','INPUT','SELECT','SUMMARY'].includes(e.target.tagName))return;if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();next(e.key==='ArrowRight'?1:-1)}if(!isGuide()&&e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();reveal()}});
function navigate(){const route=routes.indexOf(location.hash.slice(1));openTab(route<0?CARD_TAB:route)}
window.addEventListener('hashchange',navigate);
navigate();
