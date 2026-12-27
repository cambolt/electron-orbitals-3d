(function(lab){
 'use strict';
 const {paths,owner,variants}=lab.PathData;
 const {groups,lessons}=lab.Lessons;
 const store=lab.Portfolio;
 const topics=Object.keys(groups);
 const prerequisites=t=>paths[t].slice(1);
 const following=t=>topics.filter(u=>prerequisites(u).some(k=>owner[k]===t));
 const pool=t=>Object.values(variants).filter(v=>v.topic===t&&!store.hasAttempt(t+'/variant/'+v.id));
 function recommend(t,error,key){
   const unused=pool(t);
   if(!unused.length)return null;
   // A specific error in review takes precedence. On the map consider all open errors
   // before corrected ones. Never label an unrelated fallback an exact match.
   const candidates=error?[error]:store.evidence(t).errors;
   for(const r of candidates){
     const same=unused.filter(v=>v.codes.includes(r.code));
     const v=same.find(v=>v.key===r.key)||same[0];
     if(v)return {id:v.id,reason:'同错因 · '+r.code,source:r};
     if(r.kind==='number'||r.kind==='lesson'){
       const related=unused.find(v=>v.key===r.key&&v.id===r.key);
       if(related)return {id:related.id,reason:'同课迁移',source:r};
     }
   }
   const v=unused.find(x=>x.id===key)||unused[0];
   return {id:v.id,reason:candidates.length?'同专题拓展':'起步练习'};
 }
 function open(ui,t,key){
   if(document.body.classList.contains('on-board'))return;
   const {body,make,button,openBook,titles,jump,retry}=ui;
   if(owner[key]!==t)key=groups[t][0];
   openBook('学习地图',store.status().startsWith('本机')?'本机档案 · 仅供学习参考':store.status());
   const wrap=make('div',undefined,'map-sheet');
   const head=make('div',undefined,'map-switch');
   const select=make('select');select.setAttribute('aria-label','选择地图专题');
   for(const id of topics)select.add(new Option(titles[id],id));
   select.value=t;
   select.onchange=()=>open(ui,select.value);
   const index=make('div',undefined,'map-index');
   const locate=button('全部专题',()=>{
     const current=index.querySelector('[aria-current]');
     current.focus({preventScroll:true});
     current.scrollIntoView({block:'center'});
   });
   head.append(select,locate);
   const e=store.evidence(t);
   const focus=make('div',undefined,'map-route');
   function branch(name,links,empty){
     const col=make('div');
     col.append(make('strong',name));
     if(!links.length)col.append(make('p',empty));
     for(const [id,k] of links){
       const b=button(titles[id],()=>open(ui,id,k));
       b.dataset.link=id;
       b.append(make('small',lab.Courses.records[k]?.title||lessons[k][0]));
       col.append(b);
     }
     return col;
   }
   const center=make('div',undefined,'map-center');
   center.append(make('h3',titles[t]),make('p',paths[t][0]),make('span',lab.Courses.records[key]?.title||lessons[key][0]),button('进入本课',()=>jump(t,key)));
   const next=following(t).map(id=>[id,groups[id][0]]);
   focus.append(branch('先修专题',prerequisites(t).map(k=>[owner[k],k]),'可以从这里起步。'),center,
     branch('后续应用',next,'可用综合题检验迁移。'));
   const actions=make('div',undefined,'map-actions');
   const evidence=make('div');
   const flag=make('h3',e.label);flag.dataset.status=t;
   evidence.append(flag,make('p','看过 '+e.visited+' / '+groups[t].length+' 课，客观题作答 '+e.attempts+' 次。'),
     make('p','逐题记录覆盖 '+e.unique+' 题，其中首次记录答对 '+e.first+' 题，含地图变式首答正确 '+e.fresh+' 题。'),
     make('p','开放题已写 '+e.essays+' 问，自评勾选 '+e.points+' 个得分点。'));
   if(e.legacy)evidence.append(make('p','旧档案有 '+e.legacy+' 次作答未细分到题，保留原统计。','book-note'));
   const task=make('div');
   task.append(make('h3','下一步'));
   const r=e.errors[0];
   if(r){
     task.append(make('p',(r.fixed?'已订正':'待订正')+' · '+store.schedule(r)+'　'+r.question));
     task.append(button(e.due.length?'回到原题复习':'提前复习',()=>retry(r)));
   }
   const suggestion=recommend(t,null,key);
   if(suggestion){
     const {id,reason,source}=suggestion;
     const b=button('做一道未做变式',()=>exercise(ui,id,false,source,reason),'ink');
     b.dataset.suggest=id;
     task.append(make('p',reason+'　'+variants[id].q),b);
   }else task.append(make('p','本专题地图变式已全部作答。可回到原课或按到期计划复习。'));
   actions.append(evidence,task);
   const lessonList=make('div',undefined,'map-lessons');
   for(const k of groups[t]){
     const b=button(lessons[k][0],()=>jump(t,k));
     b.dataset.lessonLink=k;
     if(k===key)b.append(make('small','当前选课'));
     lessonList.append(b);
   }
   const titlesByGroup=['结构与元素','基础与反应原理','结构、有机与实践','综合训练'];
   lab.Platform.topicSets.forEach((set,i)=>{
     const col=make('div');col.append(make('h3',titlesByGroup[i]));
     for(const id of set){
       const b=button(titles[id],()=>open(ui,id));
       b.dataset.mapTopic=id;
       if(id===t)b.setAttribute('aria-current','true');
       b.append(make('small',store.evidence(id).label));col.append(b);
     }
     index.append(col);
   });
   wrap.append(head,focus,actions,make('p','状态只描述本档案。重复作答不增加题数，浏览与自评不代替独立作答。先修顺序供选课参考。','book-note'),
     make('h3','本专题选课'),lessonList,make('h3','全部专题'),index);
   body.append(wrap);
   select.focus({preventScroll:true});
 }
 function exercise(ui,id,repeat=false,source,reason){
   if(document.body.classList.contains('on-board'))return;
   const v=variants[id],t=v.topic;
   if(!repeat&&store.hasAttempt(t+'/variant/'+id)){open(ui,t,v.key);return}
   const {make,button,body,titles,openBook}=ui;
   openBook(repeat?'原题复习':'地图变式',titles[t]+' · '+(repeat?'再次作答':reason||'未做练习'));
   const box=make('div',undefined,'map-practice');
   const back=button('返回学习地图',()=>open(ui,t,v.key));
   if(source)box.append(make('p','复核方向 · '+source.code+'　'+source.question,'book-note'));
   const q=make('h3',v.q);q.tabIndex=-1;
   const choices=make('div',undefined,'book-controls');
   const feedback=make('p');feedback.setAttribute('role','status');
   const controls=make('div',undefined,'book-controls');
   const responses=[v.right,v.wrong];
   if(Math.random()<0.5)responses.reverse();
   for(const s of responses){
     const b=button(s,()=>{
       const ok=s===v.right;
       for(const el of choices.children)el.disabled=true;
       b.setAttribute('aria-pressed','true');
       ui.submit(v,ok);
       feedback.textContent=(ok?'答对了。':'再核对。正确答案为“'+v.right+'”。')+v.why;
       if(!ok)controls.prepend(button('订正本题',()=>exercise(ui,id,true),'ink'));
       const next=recommend(t);
       if(next)controls.append(button('下一道未做题',()=>exercise(ui,next.id,false,next.source,next.reason)));
       else controls.append(make('span','本专题没有未做变式了。'));
       box.append(make('p',store.status(),'book-note'));
       controls.firstElementChild.focus();
     });
     choices.append(b);
   }
   controls.append(back,button('查看关联课',()=>ui.jump(t,v.key)));
   box.append(q,choices,feedback,controls);body.append(box);q.focus({preventScroll:true});
 }
 lab.LearningMap={open,recommend,exercise};
})(window.ChemLab);
