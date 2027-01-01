'use strict';
(() => {
  const split=(id,sep='\n')=>$(id).value.split(sep).map(x=>x.trim()).filter(Boolean);
  const workspace=()=>({resources:split('assets',','),principals:split('people',',')});
  let trace, evidence, reviewedInput, draftedFrom, draftedPolicy;
  const snapshot=()=>JSON.stringify([...$('lab').querySelectorAll('input,textarea')].map(el=>el.value));
  const intentSource=()=>JSON.stringify([$('people').value,$('assets').value,$('request').value]);
  const policySource=()=>JSON.stringify([$('pairs').value,$('goals').value]);
  function clearReport() {
    trace=null; reviewedInput=null;
    $('saveTrace').disabled=true;
    $('report').textContent='';
  }
  function clearDraft() {
    evidence=null; draftedFrom=null; draftedPolicy=null;
    $('pairs').value=$('goals').value='';
    $('evidence').textContent='Instructions changed. Draft again or enter the full policy manually.';
  }
  $('lab').oninput=event=>{
    clearReport();
    if(['people','assets','request'].includes(event.target.id)) clearDraft();
    if(['pairs','goals'].includes(event.target.id)) {
      evidence=null; draftedPolicy=null; draftedFrom=null;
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
      draftedFrom=intentSource(); draftedPolicy=policySource();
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
      if(evidence&&intentSource()!==draftedFrom) {
        clearDraft();
        throw Error('Instructions changed. Draft rules again.');
      }
      if(evidence&&policySource()!==draftedPolicy) {
        evidence=null; draftedFrom=null; draftedPolicy=null;
        $('evidence').textContent='Manual policy. Verify both lists against your instructions.';
      }
      const contract={...workspace(),allowed:split('pairs'),required:split('goals'),plan:split('steps')};
      const {original,best,reason,optimal}=Policy.solve(contract);
      const lines=[original.status+' · '+contract.plan.length+' steps'];
      for(const v of original.exposures) {
        const end=original.frames.findIndex((f,i)=>i>v.step&&!f.includes(v.pair));
        lines.push('Step '+v.step+' · '+v.pair.split(' ')[0]+' gained access via '+v.path.join(' → ')+
          (end<0?' (still visible)':' (removed at step '+end+', exposure recorded)'));
      }
      if(original.missing.length) lines.push('Missing at finish · '+original.missing.join(', '));
      if(reason) lines.push(reason);
      if(best) {
        lines.push('','Rechecked revision · '+best.cost+' edits · '+(optimal?'minimum within modeled edits':'minimum not proven'),
          'Omit original steps · '+(best.removed.join(', ')||'none'),
          'Append · '+(best.appended.join(', ')||'none'),
          ...best.plan.map((a,i)=>(i+1)+'. '+a),
          'Review side effects. Only required access is guaranteed at the end.');
      }
      lines.push('','Original visibility by step',...original.frames.map((f,i)=>i+' · '+(f.join(', ')||'private')));
      $('report').textContent=lines.join('\n');
      trace={contract,evidence,original,best,reason,optimal};
      reviewedInput=snapshot();
      $('saveTrace').disabled=false;
    } catch(e) { $('report').textContent='Cannot verify. '+e.message; }
  };
  $('saveTrace').onclick=()=>{
    if(!trace||snapshot()!==reviewedInput) {
      clearReport();
      $('report').textContent='Inputs changed. Check the plan again before exporting.';
      return;
    }
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(trace,null,2)],{type:'application/json'}));
    a.download='intentledger-policy.json'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  };
  draft();
})();
