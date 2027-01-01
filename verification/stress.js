// Seeded, independent fixed-point closure check, including transient visibility.
const {audit}=require('../dist/policy'),assert=require('node:assert/strict');
let seed=203;
function pick(n){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor((seed/4294967296)*n)}
let total=0;
for(let i=0;i<100000;i++){
 const resources=['A','B','C','D','E'],principals=['p','q','u'],all=principals.flatMap(p=>resources.map(r=>p+' '+r)),allowed=all.filter((x,k)=>!k||pick(2)),required=allowed.slice(0,2),plan=[],grants=new Set(),links=new Set(),frames=[[]];
 for(let j=0,n=1+pick(15);j<n;j++){
  const a=pick(4),child=pick(a<2?4:5),r=resources[child],t=a<2?resources[child+1+pick(4-child)]:principals[pick(3)];
  plan.push(['attach','detach','grant','revoke'][a]+' '+r+' '+t);
  (a<2?links:grants)[a%2?'delete':'add'](t+' '+r);
  const v=new Set(grants);
  for(let k=0;k<4;k++)for(const edge of links)for(const p of principals)if(v.has(p+' '+edge[0]))v.add(p+' '+edge[2]);
  frames.push([...v].sort());total++;
 }
 const out=audit({resources,principals,allowed,required,plan});
 assert.deepEqual(out.frames,frames);
 const leaks=[];
 for(let j=1;j<frames.length;j++)for(const pair of frames[j])
  if(!allowed.includes(pair)&&!frames[j-1].includes(pair))leaks.push([j,pair]);
 assert.deepEqual(out.exposures.map(x=>[x.step,x.pair]),leaks);
 assert.equal(out.status,leaks.length?'Blocked':required.every(x=>frames.at(-1).includes(x))?'Passed':'Incomplete');
}
console.log('100,000 graph simulations passed; '+total.toLocaleString('en-US')+' action steps');
