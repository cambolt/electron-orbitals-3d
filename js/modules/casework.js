(function(lab){
  'use strict';
  const $=id=>document.getElementById(id);
  // Drafts live only in this page. Student input never enters the HTML template.
  const drafts=new Map();
  const format=n=>String(+n.toFixed(4));
  function markup(a){
    return '<div class="case-choices">'+a.stages.map((name,i)=>
      '<button type="button" data-case="'+i+'"><b>0'+(i+1)+'</b>'+name+'</button>').join('')+
      '</div><p class="case-observation" id="caseObservation"></p>';
  }
  function bind(key,a){
    const t=a.task;
    const section=document.createElement('section');
    section.className='panel-section casework';
    section.innerHTML='<h2>分步作答</h2><p class="plot-note">原创情境 · 数值题可核对，简答题按要点自评。开放题草稿与评分随学习档案保留。</p>'+
      '<details class="case-sol"><summary>重读题设与条件</summary><p>'+a.row[1]+'</p></details>'+
      '<form id="caseForm"><label for="caseNumber">01　'+t.calc+'</label>'+
      '<div class="case-input"><input id="caseNumber" autocomplete="off" placeholder="填写数值"><span>'+t.unit+'</span><button>核对</button></div>'+
      '<p id="caseResult" role="status"></p></form>'+
      t.open.map(([q,answer],i)=>'<label>0'+(i+2)+'　'+q+
        '<textarea rows="2" placeholder="先写依据和结论，再核对要点"></textarea></label>'+
        '<details class="case-sol"><summary>核对第 '+(i+2)+' 问</summary><p>'+answer+'</p></details>').join('')+
      '<button type="button" id="caseClear">清空本课作答</button>'+'<p><a class="case-paper" href="practice.html#'+a.topic+'" target="_blank" rel="noopener">专题综合题与评分要点 ↗</a></p>';
    $('cxNote').parentNode.after(section);
    const fields=[...section.querySelectorAll('input,textarea')];
    fields.forEach((el,i)=>el.value=drafts.get(key)?.[i]??'');
    const panels=[...section.querySelectorAll('details')].slice(1);
    panels.forEach((detail,i)=>lab.Portfolio.rubric('short',key,i,detail,fields[i+1]));
    section.oninput=e=>{
      if(e.target.type==='checkbox')return;
      drafts.set(key,fields.map(el=>el.value));
      $('caseResult').textContent='';
      delete $('caseResult').dataset.ok;
    };
    $('caseForm').onsubmit=e=>{
      e.preventDefault();
      const raw=fields[0].value.normalize('NFKC').replace(/−/g,'-').trim();
      const valid=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw);
      const ok=valid&&Math.abs(Number(raw)-t.answer)<1e-8;
      $('caseResult').textContent=!valid?'请用数字作答，单位已列在右侧。':
        (ok?'核对正确。':'再检查单位、正负号或题设精度。')+t.solution;
      if(valid){const reason=lab.Classroom.diagnoseNumber(Number(raw),t);if(!ok)$('caseResult').textContent+=' '+reason}
      $('caseResult').dataset.ok=String(ok);
    };
    $('caseClear').onclick=()=>{
      fields.forEach(el=>{el.value='';el.dispatchEvent(new Event('input'))});
      section.querySelectorAll('details').forEach(el=>el.open=false);
      drafts.delete(key);
      $('caseResult').textContent='';
      delete $('caseResult').dataset.ok;
      fields[0].focus();
    };
    document.querySelectorAll('[data-case]').forEach(b=>b.onclick=()=>{
      $('cxSlider').value=b.dataset.case;
      $('cxSlider').dispatchEvent(new Event('input'));
    });
  }
  function show(a,j){
    $('cxVal').textContent=a.stages[j];
    $('cxSlider').setAttribute('aria-valuetext',a.stages[j]);
    document.querySelectorAll('[data-case]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.case===j)));
    $('caseObservation').textContent=a.hints[j];
    return a.stages[j]+' · '+a.y+'　'+format(a.outs[j]);
  }
  lab.Casework={bind,show,markup};
})(window.ChemLab);
