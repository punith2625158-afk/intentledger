'use strict';
function predict(phrase) {
  const words=phrase.split(' ');
  const features=new Set([...words,...words.slice(1).map((w,i)=>words[i]+' '+w)]);
  const scores=clauseModel.weights.map((row,i)=>row.reduce((s,w,j)=>
    s+(features.has(clauseModel.terms[j])?w:0),clauseModel.bias[i]));
  const top=Math.max(...scores);
  return {label:clauseModel.labels[scores.indexOf(top)],
    score:1/scores.reduce((sum,s)=>sum+Math.exp(s-top),0)};
}
function draftIntent(text,c) {
  // Closed vocabulary is independent of the statistical prediction.
  const guards={
    required:/^(must (get|receive|read|see|access|have access to|be sent)|needs( access to| to see| to read)?|requires|should receive)$/,
    allowed:/^((may|can) (read|see|receive|access)|(is allowed|is permitted) to (read|see|receive|access))$/,
    private:/^((must not|must never|may not|cannot|can never) (read|see|receive|access)|is forbidden to see|is denied access to)$/
  };
  if(typeof text!=='string'||text.length>4096) throw Error('Use at most 4,096 characters.');
  const labels=new Map(), evidence=[];
  for(const raw of text.trim().split(/[;\n]/)) {
    if(!raw.trim()) continue;
    const parts=raw.trim().split(/\s+/);
    const p=parts.shift(), token=parts.pop(), phrase=parts.join(' ').toLowerCase();
    let r=token;
    if(token?.endsWith('.')) {
      const bare=token.slice(0,-1);
      if(c.resources.includes(token)&&c.resources.includes(bare))
        throw Error('Ambiguous resource '+token+'. Use a manual policy or rename one resource.');
      if(!c.resources.includes(token)&&c.resources.includes(bare)) r=bare;
    }
    const pair=p+' '+r, expected=Object.keys(guards).find(k=>guards[k].test(phrase));
    if(!expected||!c.principals.includes(p)||!c.resources.includes(r))
      throw Error('Clarify line '+(evidence.length+1)+'. Use one known person and resource per clause.');
    const {label,score}=predict(phrase);
    if(label!==expected||score<0.60) throw Error('Uncertain wording. Try must receive, may read or must not see.');
    const previous=labels.get(pair);
    if(previous&&previous!==label&&(previous==='private'||label==='private'))
      throw Error('Conflicting instructions for '+pair);
    labels.set(pair,previous==='required'?'required':label);
    evidence.push({source:raw.trim(),pair,label});
  }
  const select=fn=>[...labels].filter(([,v])=>fn(v)).map(([k])=>k);
  const required=select(v=>v==='required');
  if(!required.length) throw Error('Specify at least one required delivery.');
  return {required,allowed:select(v=>v!=='private'),evidence};
}
