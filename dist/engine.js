'use strict';
const docs = ['Brief.pdf','Budget.xlsx','Notes.txt'];
const actions = ['Move brief into folder','Move budget into folder','Move notes into folder','Share folder','Revoke folder access','Share brief directly','Share budget directly','Share notes directly','Remove budget from folder','Remove notes from folder','Remove brief from folder'];
const presets = [
 ['Project handoff',[0,1,2,3],[true,false,true]],
 ['Temporary access',[1,3,4,5],[true,false,false]],
 ['Private meeting notes',[3,2,0],[true,true,false]],
 ['Direct delivery',[5],[true,false,false]]
];
function simulate(plan,allowed,goal=0){
 if(!Array.isArray(plan)||plan.length>10||!Array.isArray(allowed)||allowed.length!==3||!docs.every((_,i)=>typeof allowed[i]==='boolean')||!Number.isInteger(goal)||!docs[goal])throw Error('Invalid policy');
 const folder=[false,false,false], direct=[false,false,false], moved=[0,0,0], frames=[], violations=[];
 let shared=0;
 function capture(step){
  const visible=docs.map((_,i)=>direct[i]||Boolean(shared&&folder[i]));
  const forbidden=visible.map((v,i)=>v&&!allowed[i]);
  forbidden.forEach((bad,i)=>{
   if(bad&&!frames.at(-1)?.forbidden[i])violations.push({file:i,step,via:direct[i]?'direct':'folder',cause:direct[i]?[step]:[moved[i],shared].sort((a,b)=>a-b)});
  });
  frames.push({step,folder:[...folder],direct:[...direct],shared:!!shared,visible,forbidden});
 }
 capture(0);
 for(const [index,a] of plan.entries()){
  if(!Number.isInteger(a)||!actions[a])throw Error('Unsupported action');
  if(a<3){if(!folder[a])moved[a]=index+1;folder[a]=true}
  else if(a===3)shared ||= index+1;
  else if(a===4)shared=0;
  else if(a<8)direct[a-5]=true;
  else folder[[1,2,0][a-8]]=false;
  capture(index+1);
 }
 const met=frames.at(-1).visible[goal];
 return {frames,violations,met,status:violations.length?'Blocked':met?'Passed':'Incomplete'};
}
// Minimize omitted actions while preserving order. Direct delivery is an optional final action.
function repair(plan,allowed,goal=0){
 simulate(plan,allowed,goal);
 if(!allowed[goal])return null;
 if(plan.length>10)throw Error('Use at most ten steps');
 let best=null,cost=Infinity;
 for(let mask=0;mask<2**plan.length;mask++){
  const candidate=plan.filter((_,i)=>!(mask&(1<<i)));
  if(plan.length-candidate.length>=cost)continue;
  const result=simulate(candidate,allowed,goal);
  if(result.violations.length)continue;
  const edits=plan.length-candidate.length+Number(!result.met);
  if(!result.met)candidate.push(5+goal);
  if(candidate.length<=10&&edits<cost&&simulate(candidate,allowed,goal).status==='Passed'){best=candidate;cost=edits}
 }
 return best;
}
if(typeof module!=='undefined')module.exports={simulate,repair,presets};
