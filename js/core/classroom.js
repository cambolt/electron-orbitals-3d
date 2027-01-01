(function(lab){
 'use strict';
 const $=id=>document.getElementById(id), data=lab.Fieldbook;
 const titles=Object.fromEntries([...document.querySelectorAll('.topic-tab')].map(b=>[b.dataset.topic,b.textContent]));
 Object.assign(titles,lab.Courses.units);
 const names=['提问','观察','证据','解释','辨析','自测'], levels=['基础','迁移','综合'];
 const portfolio=lab.Portfolio,ledger=portfolio.ledger,drafts=new Map(),book=$('labBook'),body=$('bookBody');
 let topic,key,screen=false,step=0,unmasked=false,remaining=60,deadline=0,clock=0,usedFull=false,oldScroll=0;
 const make=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
 const button=(txt,fn,cls)=>{const b=make('button',txt,cls);b.type='button';b.onclick=fn;return b};
 const link=(txt,url)=>{const n=make('a',txt);n.href=url;n.target='_blank';n.rel='noopener';return n};
 const short=n=>Number(n.toPrecision(9)).toString();
 const labels=['A','B','C'];
 let supplement;
 const lesson=()=>supplement?.row || lab.Lessons.lessons[key];
 function controls(on){
   const pane=$('controlPane');
   if(on)pane.append($('panelMount'));
   else if(pane.contains($('panelMount')))$('training').after($('panelMount'));
   pane.hidden=!on;
   $('boardControls').textContent=on?'回到授课':'模型参数';
   $('boardControls').setAttribute('aria-expanded',String(on));
   $('lectern').scrollTop=0;
   window.dispatchEvent(new Event('resize'));
 }
 $('boardControls').onclick=()=>controls($('controlPane').hidden);
 function mount(id,k,extra){
   supplement=extra;
   if(screen&&!$('controlPane').hidden)controls(false);
   topic=id;key=k;
   $('classHint').hidden=true;
   $('boardTopic').textContent=titles[id];
   $('boardLesson').replaceChildren(...lab.Lessons.groups[id].map((v,i)=>{
     const o=make('option','第 '+(i+1)+' 课　'+(lab.Courses.records[v]?.title||lab.Lessons.lessons[v][0]));o.value=v;return o;
   }));
   $('boardLesson').value=k;
   if(extra){
     const option=make('option','演示 · '+extra.title);
     option.value='bonding';
     $('boardLesson').append(option);
     $('boardLesson').value='bonding';
   }
   step=0;unmasked=false;resetTime();if(screen)renderSlide();refreshCount();
 }
 function renderSlide(){
   const row=lesson(),bank=lab.Training.bank[topic];
   const pairs=[
     [row[1],row[2]],
     [row[2],row[3]],
     [supplement?.evidence || lab.Lessons.evidenceQuestions[key],row[3]],
     ['如何解释观察到的结果？\n'+row[0],row[4]],
     supplement ? ['结合动画辨析。\n'+row[0],row[5]] : ['请判断并纠正这一说法。\n“'+bank[0]+'”',bank[1]+'\n本课提醒 · '+row[5]],
     [row[6]+'\n\nA　'+row[stepChoice()]+'\nB　'+row[15-stepChoice()],(stepChoice()===7?'A':'B')+'　'+row[7]+'。'+row[9]]
   ];
   function stepChoice(){return key.charCodeAt(0)%2?7:8}
   $('boardSteps').replaceChildren(...names.map((n,i)=>{
     const b=button(n,()=>go(i));b.setAttribute('aria-pressed',String(i===step));return b;
   }));
   $('boardLabel').textContent='0'+(step+1)+' / 06　'+names[step];
   $('boardPrompt').textContent=pairs[step][0];
   $('boardAnswer').hidden=!unmasked;
   $('boardAnswer').textContent=unmasked?pairs[step][1]:'';
   $('boardPrev').disabled=step===0;
   $('boardNext').textContent=step===5?'回到提问':'下一步';
   $('boardReveal').textContent=unmasked?'收起要点':'揭示要点';
   $('boardReveal').setAttribute('aria-expanded',String(unmasked));
 }
 function go(i){step=i;unmasked=false;renderSlide();$('lectern').scrollTop=0}
 function toggle(on){
   if(on===screen)return;
   if(book.open)book.close();
   if(on)oldScroll=$('sidePanel').scrollTop;
   if(!on)controls(false);
   screen=on;
   document.body.classList.toggle('on-board',on);
   $('enterClass').setAttribute('aria-pressed',String(on));
   $('enterClass').textContent=on?'退出':'授课';
   $('lectern').hidden=!on;
   $('quickRead').open=false;resetTime();
   if(on){go(0);$('lectern').tabIndex=-1;$('lectern').focus({preventScroll:true})}
   else{
     if(usedFull&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
     usedFull=false;
     $('sidePanel').scrollTop=oldScroll;
   }
   window.dispatchEvent(new Event('resize'));
   requestAnimationFrame(()=>lab.Platform.getHost().requestFit());
 }
 function readTime(){
   $('timeRead').textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');
   $('timeRead').dataset.end=String(!remaining);
   $('boardTopic').dataset.clock=$('timeRead').textContent;
 }
 function stopTime(){
   clearInterval(clock);clock=0;
   $('timeRun').textContent=remaining===0?'再计时':remaining===+$('timeChoice').value?'计时':'继续';
   readTime();
 }
 function resetTime(){remaining=+$('timeChoice').value;stopTime()}
 function tick(){
   remaining=Math.max(0,Math.ceil((deadline-performance.now())/1000));readTime();
   if(!remaining)stopTime();
 }
 $('timeChoice').onchange=resetTime;$('timeReset').onclick=resetTime;
 $('timeRun').onclick=()=>{
   if(clock){tick();stopTime();return}
   if(!remaining)resetTime();
   deadline=performance.now()+remaining*1000;
   clock=setInterval(tick,180);$('timeRun').textContent='暂停';
 };
 $('enterClass').onclick=()=>toggle(!screen);
 $('boardExit').onclick=()=>toggle(false);
 $('boardLesson').onchange=e=>jump(topic,e.target.value);
 $('boardPrev').onclick=()=>go(Math.max(0,step-1));
 $('boardNext').onclick=()=>go((step+1)%6);
 $('boardReveal').onclick=()=>{unmasked=!unmasked;renderSlide()};
 $('boardFull').hidden=!document.fullscreenEnabled;
 $('boardFull').onclick=async()=>{
   try{
     if(document.fullscreenElement){await document.exitFullscreen();usedFull=false}
     else{await document.documentElement.requestFullscreen();usedFull=true}
   }catch{$('boardFull').textContent='全屏受限'}
 };
 document.addEventListener('fullscreenchange',()=>{
   $('boardFull').textContent=document.fullscreenElement?'窗口':'全屏';
   if(!document.fullscreenElement)usedFull=false;
 });
 window.addEventListener('keydown',e=>{
   if(document.querySelector('dialog[open]'))return;
   if(!screen||!$('controlPane').hidden||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('select,input,textarea,.mode-tabs'))return;
   const action={ArrowLeft:'boardPrev',ArrowRight:'boardNext',' ':'boardReveal',Escape:'boardExit'}[e.key];
   if(action&&!(e.key===' '&&e.target.closest('button')&&e.target.id!=='boardReveal')){
     e.preventDefault();e.stopImmediatePropagation();$(action).click();
   }
 },true);
 function jump(id,k){
   const options=lab.Lessons.route(id,k);
   if(!options)return;
   if(book.open)book.close();
   lab.Platform.switchTopic(id,options);
 }
 function openBook(title,meta){
   body.replaceChildren();$('bookTitle').textContent=title;$('bookMeta').textContent=meta;
   if(!book.open)book.showModal();
   book.scrollTop=0;
 }
 $('bookClose').onclick=()=>book.close();
 function refreshCount(){
   $('openErrors').textContent='错因复盘 · '+[...ledger.values()].filter(x=>!x.fixed).length;
 }
 function log(kind,index,ok,code,question,explain,t=topic,k=key){
   if(screen)return;
   const id=t+'/'+kind+'/'+index;
   const prev=ledger.get(id);
   if(!prev&&ok){portfolio.mark(t,k,null,true,id);return}
   const record={kind,index,topic:t,key:k,code:ok?prev.code:code,question,explain:ok?prev.explain:explain,tries:(prev?.tries||0)+Number(!ok),fixed:ok};
   ledger.set(id,record);portfolio.record(record,prev);portfolio.mark(t,k,null,ok,id);refreshCount();
   if(kind==='pair'||kind==='variant')return;
   const bar=$('classHint');
   bar.replaceChildren(make('strong',ok?'本题已订正':'可能错因 · '+code),make('span',ok?'　换一道题检验能否迁移。':'　'+strategy(code)+' '),button('查看记录',review));
   bar.hidden=false;
 }
 function strategy(code){
   return data.tips[code]||'先重读限定条件，再对照本课证据改写推理。';
 }
 function diagnoseTier(i,ok){
   const t=lab.Training.bank[topic][2+i];
   log('tier',i,ok,data.cases[topic].codes[i],t[0],t[3]);
 }
 function diagnoseLesson(ok){
   const row=lesson();
   log('lesson',key,ok,data.causes[key],row[6],row[5]+' '+row[9]);
 }
 function diagnoseNumber(n,task){
   const y=task.answer,near=z=>Math.abs(z-n)<1e-8;
   const code=near(-y)?'符号':[.001,.01,.1,10,100,1000].some(f=>near(y*f))?'数量级':
     [2,.5,3,1/3].some(f=>near(y*f))?'系数':'计算';
   log('number',key,near(y),code,task.calc,task.solution+' 参考值 '+y+' '+task.unit);
   return strategy(code);
 }
 function retry(r){
   if(r.kind==='variant'){lab.LearningMap.exercise(ui,r.index,true);return}
   jump(r.topic,r.key);
   queueMicrotask(()=>{
     if(!lab.Platform.ui.isPanelOpen())$('btnTogglePanel').click();
     if(r.kind==='pair'){openCase(r.index);return}
     if(r.kind==='lesson'){document.querySelector('[data-step="0"]').click();lab.Lessons.retry()}
     if(r.kind==='tier'){
       lab.Training.retry(r.topic,r.index);
       $('training').open=true;
       document.querySelector('#training [data-level="'+r.index+'"]').click();
     }
     if(r.kind==='number'){$('caseNumber').value='';$('caseNumber').dispatchEvent(new Event('input',{bubbles:true}))}
     const target=$(r.kind==='tier'?'training':r.kind==='number'?'caseNumber':'lesson');
     target.scrollIntoView({block:'start'});
   });
 }
 function review(){
   openBook('错因复盘',portfolio.status());
   const list=[...ledger.values()].sort((a,b)=>Number(a.fixed)-Number(b.fixed));
   const open=list.filter(x=>!x.fixed);
   const freq=new Map();
   for(const r of open)freq.set(r.code,(freq.get(r.code)||0)+1);
   body.append(make('h3','待订正 '+open.length+'　已订正 '+(list.length-open.length)),make('p','错因是依据选项或数值特征给出的复核方向。重答正确后记为已订正。记录迁移自测、分层选择、分步数值、区间判断和地图变式。','book-note'));
   if(!list.length){body.append(make('p','目前没有错题。可先完成本课自测或分层变式。'));return}
   if(open.length)body.append(make('p',[...freq].sort((a,b)=>b[1]-a[1]).map(x=>x[0]+' '+x[1]).join('　·　'),'signal'));
   for(const r of list){
     const row=make('article');
     row.append(make('small',titles[r.topic]+'　/　'+({tier:levels[r.index]+'变式',lesson:'迁移自测',number:'分步计算',pair:'测量区间',variant:'地图变式'})[r.kind]+'　/　'+(r.fixed?'已订正':'待订正')+' · '+portfolio.schedule(r)+'　误答 '+r.tries+' 次'),
       make('h3',r.question),make('p','可能错因 · '+r.code+'。'+strategy(r.code)),button('回到原题',()=>retry(r),'ink'));
     const match=lab.LearningMap.recommend(r.topic,r);
     if(match)row.append(button(match.reason+' · 未做变式',()=>lab.LearningMap.exercise(ui,match.id,false,r)));
     else row.append(make('p','本专题地图变式已全部作答，可按计划复习。','book-note'));
     const why=make('details');
     why.append(make('summary','查看提示与解析'),make('p',r.explain,'book-note'));row.append(why);
     body.append(row);
   }
   const clear=button('清空全部错题和复习计划',()=>{clear.textContent='确认清空记录';clear.onclick=()=>{portfolio.clear();refreshCount();$('classHint').hidden=true;review()}});
   body.append(clear);
 }
 $('openErrors').onclick=review;
 function write(t,k,cross,i){
   jump(t,k);
   queueMicrotask(()=>{
     if(!lab.Platform.ui.isPanelOpen())$('btnTogglePanel').click();
     if(cross)openCase();
     const target=document.querySelectorAll(cross?'.write-block textarea':'.casework textarea')[i];
     target?.focus();
   });
 }
 const ui={body,make,button,openBook,titles,jump,review,retry,write,
   openMap:()=>lab.LearningMap.open(ui,topic,key),
   submit(v,ok){log('variant',v.id,ok,v.codes[0],v.q,v.why,v.topic,v.key)}
 };
 $('openMap').onclick=ui.openMap;
 $('openArchive').onclick=()=>portfolio.archive(ui);
 $('compose').onclick=()=>lab.Composer.open(ui,topic);


 function range(a){return [+a[0]-a[1],+a[0]+ +a[1]]}
 function compare(ds,n){
   const [i,j]=[[0,1],[0,2],[1,2]][n],a=ds.records[i],b=ds.records[j];
   const [l,h]=range(a),[m,r]=range(b);
   const lo=Math.max(l,m),hi=Math.min(h,r);
   const meet=hi+1e-10>=lo;
   return {meet,name:labels[i]+' 与 '+labels[j],desc:'中心值相差 '+short(Math.abs(+a[0]-b[0]))+' '+ds.unit+'。'+(meet?'交集为 '+short(lo)+' 至 '+short(hi):'两个区间之间相隔 '+short(lo-hi))+' '+ds.unit+'。'};
 }
 function plot(ds){
   const chart=make('div',undefined,'source-chart');
   const ranges=ds.records.map(range);
   const min=Math.min(...ranges.map(t=>t[0])),max=Math.max(...ranges.map(t=>t[1]));
   const x=v=>50+292*(v-min)/(max-min);
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 390 167');svg.setAttribute('role','img');
   svg.setAttribute('aria-label',ds.name+ds.kind+'，各文献中心值及标示范围，单位 '+ds.unit);
   let src='<g fill="#d2e6ef" font-size="15"><text x="50" y="158" text-anchor="middle">'+short(min)+'</text><text x="342" y="158" text-anchor="middle">'+short(max)+'</text><text x="196" y="158" text-anchor="middle">'+ds.unit+'</text></g>';
   for(let k=0;k<=4;k++)src+='<path d="M'+(50+73*k)+' 12v124" stroke="#325064"/>';
   ranges.forEach(([a,b],i)=>{
     const y=30+i*43,c=['#65dbcc','#ffd18b','#9abfff'][i];
     src+='<text x="12" y="'+(y+5)+'" fill="'+c+'" font-size="17">'+labels[i]+'</text><path d="M'+x(a)+' '+y+' H'+x(b)+' M'+x(a)+' '+(y-7)+'v14 M'+x(b)+' '+(y-7)+'v14" stroke="'+c+'" stroke-width="3"/><circle cx="'+x(+ds.records[i][0])+'" cy="'+y+'" r="5" fill="'+c+'"/>';
   });
   svg.innerHTML=src;chart.append(svg);
   ds.records.forEach(([v,u,author,method],i)=>{
     const row=make('div',undefined,'source-ref');
     row.append(make('b',labels[i]),make('strong',v+' ± '+u+' '+ds.unit),make('span',author+' · '+method));chart.append(row);
   });
   return chart;
 }
 function repeated(ds,d){
   const panel=make('details'),input=make('textarea'),ref=make('input'),out=make('output',undefined,'signal');
   panel.append(make('summary','录入本班重复测量'),make('p','只填同条件下同一量的独立重复读数。单位可改。用空格、逗号或换行分隔，至少两个。文献 A、B、C 不作为重复样本。','book-note'));
   const unit=make('input');
   unit.value=d.unit||ds.unit;unit.maxLength=18;
   unit.setAttribute('aria-label','读数单位');
   unit.oninput=()=>{d.unit=unit.value;out.textContent=''};
   input.rows=3;input.placeholder='粘贴本班读数';ref.placeholder='可选，输入同单位参考值';
   input.setAttribute('aria-label','本班读数');ref.setAttribute('aria-label','参考值');
   input.value=d.raw||'';ref.value=d.ref||'';
   const number=x=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x)&&Number.isFinite(Number(x));
   function calculate(){
     const vals=input.value.replace(/−/g,'-').trim().split(/[\s,，、；;]+/);
     const standard=ref.value.trim().replace(/−/g,'-');
     out.dataset.wrong='true';
     if(!unit.value.trim()){out.textContent='请填写读数单位。';return}
     if(vals.length<2||vals.length>500||!vals.every(number)||(standard&&!number(standard))){out.textContent='请填 2 至 500 个有限数值，检查是否混入单位或缺少读数。';return}
     let avg=0,sq=0;
     vals.forEach((v,i)=>{const dx=+v-avg;avg+=dx/(i+1);sq+=dx*(+v-avg)});
     const s=Math.sqrt(sq/(vals.length-1)),se=s/Math.sqrt(vals.length);
     const span=Math.max(...vals)-Math.min(...vals);
     if(![avg,s,se,span,avg-Number(standard)].every(Number.isFinite)){out.textContent='超出可计算范围，请调整单位。';return}
     out.dataset.wrong='false';
     out.textContent='n = '+vals.length+'　均值 '+short(avg)+'　极差 '+short(span)+'\n样本标准差 s = '+short(s)+'　均值的 A 类标准不确定度 s/√n = '+short(se)+(standard?'\n均值减参考值 = '+short(avg-Number(standard)):'')+'　单位 '+unit.value.trim();
   }
   input.oninput=ref.oninput=()=>{d.raw=input.value;d.ref=ref.value;out.textContent=''};
   const buttons=make('div',undefined,'book-controls');
   buttons.append(button('计算统计量',calculate,'ink'),button('清除读数',()=>{ref.value=input.value='';input.oninput()}));
   panel.append(make('strong','读数单位'),unit,input,ref,buttons,out,make('p','样本标准差以 n−1 为分母。重复性不能排除系统偏差，参考差不是已知真误差。结果未合并仪器校准等 B 类分量。','book-note'),link('NIST · A 类评定','https://physics.nist.gov/cuu/Uncertainty/typea.html'));
   return panel;
 }
 function openCase(pair){
   const id=topic,ds=data.series[id],task=data.cases[id],dest=task.target.split('/');
   const draft=screen?{}:(drafts.get(id)||{});
   if(!screen)drafts.set(id,draft);
   openBook(task.title,titles[id]+'　×　'+titles[dest[0]]+'　·　'+(screen?'课堂投题':'综合挑战'));
   const retrying=pair!==undefined;
   pair=pair??draft.lastPair??0;
   const grid=make('div',undefined,'book-grid'),left=make('div'),right=make('div');
   left.append(make('h3',ds.name+' · '+ds.kind),plot(ds));
   const note=make('p','选录三条文献记录。点为中心值，线为原表 ± 范围，横轴局部放大。'+(ds.unit==='K'?'半宽由 TRC 评定。':'方法缩写沿用原表。')+'不同研究的误差口径可能不同。区间相交不能替代显著性检验。','book-note');
   left.append(note,link('查阅 NIST 原始条目 ↗',ds.url));
   if(!screen)left.append(repeated(ds,draft));
   const title=make('h3'),tabs=make('div',undefined,'book-controls'),choice=make('div',undefined,'book-controls'),feedback=make('output',undefined,'signal');
   const checkResult=make('span');
   function grade(){
     checkResult.textContent='达成 '+[draft.pairOK,draft.done0,draft.done1].filter(Boolean).length+' / 3 · 后两问自评';
   }
   function choose(n){
     pair=n;
     const info=compare(ds,n),question=info.name+' 的标示区间有交集吗？';
     title.textContent='01　'+question;feedback.textContent='';choice.replaceChildren();
     [...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
     if(screen){
       const reveal=button('揭示判断',()=>{
         feedback.textContent=feedback.textContent?'':(info.meet?'有交集。':'无交集。')+info.desc;
         reveal.textContent=feedback.textContent?'收起判断':'揭示判断';
       },'ink');choice.append(reveal);
     }else for(const ans of [true,false]){
       const b=button(ans?'有交集':'无交集',()=>{
         const ok=ans===info.meet;
         feedback.dataset.wrong=String(!ok);
         feedback.textContent=(ok?'答对了。':'再比较区间端点。')+info.desc;
         [...choice.children].forEach(v=>v.setAttribute('aria-pressed',String(b===v)));
         draft.pairOK=ok;draft.lastPair=n;draft.lastAnswer=ans;grade();
         log('pair',n,ok,'区间',question,info.desc);
       });
       choice.append(b);
     }
   }
   ['A / B','A / C','B / C'].forEach((name,i)=>tabs.append(button(name,()=>{draft.pairOK=false;draft.lastPair=i;delete draft.lastAnswer;choose(i);grade()})));
   if(retrying){draft.pairOK=false;delete draft.lastAnswer}
   choose(pair);
   if(draft.lastAnswer!==undefined&&!screen){
     choice.children[draft.lastAnswer?0:1].setAttribute('aria-pressed','true');
     feedback.dataset.wrong=String(!draft.pairOK);
     feedback.textContent=(draft.pairOK?'答对了。':'再比较区间端点。')+compare(ds,pair).desc;
   }
   right.append(title,tabs,choice,feedback);
   task.items.forEach(([q,answer],i)=>{
     const block=make('div',undefined,'write-block');
     block.append(make('h3','0'+(i+2)+'　'+q));
     let field;
     if(!screen){
       field=make('textarea');field.rows=3;field.placeholder='写下计算步骤或判断依据';field.setAttribute('aria-label',q);block.append(field);
     }
     const detail=make('details');
     detail.append(make('summary',screen?'揭示评分要点':'核对评分要点'),make('p',answer,'signal'));
     portfolio.rubric('cross',id,i,detail,field,done=>{draft['done'+i]=done;grade()});
     block.append(detail);right.append(block);
   });
   const footer=make('div',undefined,'book-bottom');
   if(!screen){
     footer.append(checkResult,button('重做本题',()=>{portfolio.remove('cross',id);drafts.set(id,{raw:draft.raw,ref:draft.ref,unit:draft.unit});openCase()}));grade();
   }
   footer.append(button('关联课 · '+titles[dest[0]]+' ↗',()=>jump(...dest),'ink'));
   right.append(footer);grid.append(left,right);body.append(grid);
   body.append(make('p','文献值来自 NIST Chemistry WebBook。题中额外条件和计算情境均为教学设定。'+(screen?'':'开放题草稿和分点评分随档案保存。自填读数仅本页暂存。'),'book-note'));
 }
 $('openCase').onclick=$('boardCase').onclick=()=>openCase();
 lab.Classroom={mount,diagnoseTier,diagnoseLesson,diagnoseNumber};
})(window.ChemLab);
