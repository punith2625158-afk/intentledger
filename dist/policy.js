'use strict';
// A workspace starts empty. Each active edge is a canonical action string.
const Policy = (() => {
  function validate(c) {
    const fail = message => { throw Error(message); };
    if (!c || Object.keys(c).sort().join() !== 'allowed,plan,principals,required,resources')
      fail('Expected resources, principals, allowed, required and plan.');
    for (const ids of [c.resources,c.principals]) {
      if (!Array.isArray(ids) || !ids.length || ids.length>16 ||
          new Set(ids).size!==ids.length || !ids.every(id=>typeof id==='string' && /^[a-zA-Z0-9_.-]{1,40}$/.test(id)))
        fail('Use 1–16 unique names per list, with letters, digits, dots, dashes or underscores.');
    }
    for (const list of [c.allowed,c.required,c.plan])
      if (!Array.isArray(list)||list.length>256||!list.every(x=>typeof x==='string'))
        fail('Expected lists of text entries.');
    for (const pair of [...c.allowed,...c.required]) {
      const [p,r,...extra]=pair.split(' ');
      if(extra.length||!c.principals.includes(p)||!c.resources.includes(r)) fail('Unknown permission: '+pair);
    }
    if(!c.required.length||c.required.some(x=>!c.allowed.includes(x)))
      fail('Specify at least one delivery. Every required pair must be explicitly allowed.');
    if(c.plan.length>32) fail('Limit the plan to 32 steps.');
    for(const action of c.plan) {
      const [op,r,t,...extra]=action.split(' ');
      const link=['attach','detach'].includes(op);
      if(extra.length||!c.resources.includes(r)||!(link?c.resources:c.principals).includes(t)||
          (!link&&!['grant','revoke'].includes(op))) fail('Invalid action: '+action);
    }
  }

  function inspect(edges) {
    const children=new Map(), grants=[];
    for(const edge of edges) {
      const [op,r,t]=edge.split(' ');
      if(op==='grant') grants.push([t,r]);
      else children.set(t,[...(children.get(t)||[]),r]);
    }
    const done=new Set(), visiting=new Set();
    function check(r) {
      if(visiting.has(r)) return false;
      if(done.has(r)) return true;
      visiting.add(r);
      for(const child of children.get(r)||[]) if(!check(child)) return false;
      visiting.delete(r); done.add(r); return true;
    }
    for(const r of children.keys()) if(!check(r)) return null;
    const paths=new Map();
    for(const [person,root] of grants) {
      const queue=[[root]];
      for(const path of queue) {
        const r=path.at(-1), key=person+' '+r;
        if(paths.has(key)) continue;
        paths.set(key,path);
        for(const child of children.get(r)||[]) queue.push([...path,child]);
      }
    }
    return paths;
  }

  function advance(edges,action) {
    const next=new Set(edges);
    if(action.startsWith('detach ')) next.delete('attach '+action.slice(7));
    else if(action.startsWith('revoke ')) next.delete('grant '+action.slice(7));
    else next.add(action);
    return next;
  }

  function audit(c) {
    validate(c);
    const allowed=new Set(c.allowed), exposures=[], frames=[[]];
    let edges=new Set(), paths=new Map();
    c.plan.forEach((a,i)=>{
      edges=advance(edges,a);
      const after=inspect(edges);
      if(!after) throw Error('Containment cycle at step '+(i+1));
      for(const [pair,path] of [...after].sort(([a],[b])=>a<b?-1:a>b?1:0)) if(!allowed.has(pair)&&!paths.has(pair))
        exposures.push({step:i+1,pair,path});
      paths=after;
      frames.push([...paths.keys()].sort());
    });
    const missing=c.required.filter(k=>!paths.has(k));
    return {status:exposures.length?'Blocked':missing.length?'Incomplete':'Passed',exposures,missing,frames};
  }

  // Equal edge sets at the same position have identical future possibilities.
  // Keep the cheapest prefix. A skipped detach can make a later attach cyclic.
  function solve(c) {
    const original=audit(c);
    if(original.status==='Passed') return {original};
    const allowed=new Set(c.allowed);
    let states=new Map([['',{edges:new Set(),removed:[]}]]), visits=0;
    for(const [i,action] of c.plan.entries()) {
      const next=new Map();
      function add(edges,removed) {
        const key=[...edges].sort().join('|');
        if(!next.has(key)||next.get(key).removed.length>removed.length) next.set(key,{edges,removed});
      }
      for(const {edges,removed} of states.values()) {
        if(++visits>12000) return {original,reason:'Search limit reached. Shorten the plan.'};
        add(edges,[...removed,i+1]);
        const after=advance(edges,action), paths=inspect(after);
        if(paths&&[...paths.keys()].every(x=>allowed.has(x))) add(after,removed);
      }
      states=next;
    }
    let best;
    for(const {edges,removed} of states.values()) {
      const paths=inspect(edges), appended=[];
      const missing=[...new Set(c.required)].filter(k=>!paths.has(k));
      const covered=new Set();
      // A required ancestor also delivers its required descendants.
      for(const pair of missing) {
        const [p,r]=pair.split(' ');
        if(++visits>24000) return {original,reason:"Search limit reached. Shorten the plan."};
        const inherited=inspect(advance(edges,'grant '+r+' '+p));
        for(const other of missing) if(other!==pair&&inherited.has(other)) covered.add(other);
      }
      // Only explicit required pairs missing after the retained prefix may be added.
      for(const pair of missing) if(!covered.has(pair)) {
        const [p,r]=pair.split(' ');
        appended.push('grant '+r+' '+p);
      }
      const cost=removed.length+appended.length;
      if(best&&cost>=best.cost) continue;
      const plan=c.plan.filter((_,i)=>!removed.includes(i+1)).concat(appended);
      if(plan.length>32) continue;
      const verified=audit({...c,plan});
      if(verified.status==='Passed') best={plan,removed,appended,cost,verified};
    }
    return best?{original,best}:{original,reason:'No passing revision within the allowed edits and 32-step limit.'};
  }
  return {audit,solve};
})();
if(typeof module!=='undefined') module.exports=Policy;
