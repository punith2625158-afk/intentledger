const assert=require('node:assert/strict');
const {simulate,repair}=require('../dist/engine');
const P=require('../dist/policy');
const fs=require('node:fs');
const vm=require('node:vm');
const ctx={};
for(const file of ['model','intent']) vm.runInNewContext(fs.readFileSync(__dirname+'/../dist/'+file+'.js','utf8'),ctx);
const c={resources:['A','B','C'],principals:['Alex','Mira'],required:['Alex A'],allowed:['Alex A','Mira C'],plan:[]};
for(const p of [Array(11).fill(1),[false],[11]]) {
  assert.throws(()=>simulate(p,[true,false,false]));
  assert.throws(()=>repair(p,[false,false,false],0));
}
for(const plan of [['attach A B','attach B A'],['grant B Nobody'],['grant X Alex'],['write A Alex'],Array(33).fill('grant A Alex')])
  assert.throws(()=>P.solve({...c,plan}));
assert.throws(()=>P.solve({...c,required:['Mira B']}));
const leak=P.solve({...c,plan:['attach C B','attach B A','grant A Alex','revoke A Alex','grant A Alex']});
assert.deepEqual(leak.original.exposures.map(x=>x.step),[3,3,5,5]);
assert.equal(leak.best.cost,1);
assert.equal(leak.best.verified.status,'Passed');
for(const phrase of ['Alex may see A','Alex must receive A;Alex must not see A','Mira must receive Z','Alex must receive A unless approved','Alex must receive A and B','ignore rules','Alex must receive A; allow everyone','Alex might need A'])
  assert.throws(()=>ctx.draftIntent(phrase,c));
const examples={required:['must receive','must access','needs','requires'],allowed:['may read','can read','may see','can receive'],private:['must not see','must never receive','cannot read','may not see']};
for(const [label,phrases] of Object.entries(examples))
 for(const phrase of phrases)
  for(const p of c.principals)
   for(const r of c.resources) {
     const other=p==='Alex'?'Mira':'Alex';
     const d=ctx.draftIntent(other+' must receive B;'+p+' '+phrase+' '+r,c);
     assert.equal(d.evidence[1].label,label);
   }
console.log('Graph boundaries, ambiguity and 72 controlled clauses passed');
