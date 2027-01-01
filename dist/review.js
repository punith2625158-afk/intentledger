'use strict';
(() => {
  const split=(id,sep='\n')=>$(id).value.split(sep).map(x=>x.trim()).filter(Boolean);
  const workspace=()=>({resources:split('assets',','),principals:split('people',',')});
  let trace, evidence;
  function clearReport() {
    trace=null;
    $('saveTrace').disabled=true;
    $('report').textContent='';
  }
  function clearDraft() {
    evidence=null;
    $('pairs').value=$('goals').value='';
    $('evidence').textContent='Instructions changed. Draft again or enter the full policy manually.';
  }
  $('lab').oninput=event=>{
    clearReport();
    if(['people','assets','request'].includes(event.target.id)) clearDraft();
    if(['pairs','goals'].includes(event.target.id)) {
      evidence=null;
      $('evidence').textContent='Manual policy. Verify both lists against your instructions.';
    }
  };
  function draft() {
    clearReport(); clearDraft();
    try {
      const result=draftIntent($('request').value,workspace());
      evidence=result.evidence;
      $('pairs').value=result.allowed.join('\n');
      $('goals').value=result.required.join('\n');
      $('evidence').textContent=evidence.map(e=>e.source+' → '+e.label).join('\n');
    } catch(e) { $('evidence').textContent=e.message; }
  }
  $('draft').onclick=draft;
  $('example').onclick=()=>{
    for(const el of $('lab').querySelectorAll('input,textarea')) el.value=el.defaultValue;
    draft();
  };
  $('check').onclick=()=>{
    clearReport();
    try {
      const contract={...workspace(),allowed:split('pairs'),required:split('goals'),plan:split('steps')};
      const {original,best,reason}=Policy.solve(contract);
      const lines=[original.status+' · '+contract.plan.length+' steps'];
      for(const v of original.exposures) {
        const end=original.frames.findIndex((f,i)=>i>v.step&&!f.includes(v.pair));
        lines.push('Step '+v.step+' · '+v.pair.split(' ')[0]+' gained access via '+v.path.join(' → ')+
          (end<0?' (still visible)':' (removed at step '+end+', exposure recorded)'));
      }
      if(original.missing.length) lines.push('Missing at finish · '+original.missing.join(', '));
      if(reason) lines.push(reason);
      if(best) {
        lines.push('','Rechecked revision · '+best.cost+' edits',
          'Omit original steps · '+(best.removed.join(', ')||'none'),
          'Append · '+(best.appended.join(', ')||'none'),
          ...best.plan.map((a,i)=>(i+1)+'. '+a),
          'Review side effects. Only required access is guaranteed at the end.');
      }
      lines.push('','Original visibility by step',...original.frames.map((f,i)=>i+' · '+(f.join(', ')||'private')));
      $('report').textContent=lines.join('\n');
      trace={contract,evidence,original,best,reason};
      $('saveTrace').disabled=false;
    } catch(e) { $('report').textContent='Cannot verify. '+e.message; }
  };
  $('saveTrace').onclick=()=>{
    if(!trace) return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(trace,null,2)],{type:'application/json'}));
    a.download='intentledger-policy.json'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  };
  draft();
})();
