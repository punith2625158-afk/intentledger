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

// Reproduced defects.
const punctuation={...c,resources:['A','A.','B']};
assert.throws(()=>ctx.draftIntent('Alex must receive A.',punctuation),/ambiguous/i);
assert.equal(ctx.draftIntent('Alex must receive A.',{...c,resources:['A.','B']}).required[0],'Alex A.');
assert.equal(ctx.draftIntent('Alex may read A\n\nAlex must receive A',c).required[0],'Alex A');
assert.throws(()=>P.audit({...c,plan:Array(2)}),/lists of text/);
assert.throws(()=>P.audit({...c,resources:['A\n','B','C'],allowed:['Alex A\n'],required:['Alex A\n']}),/unique names/);
const names=Array.from({length:16},(_,i)=>'R'+i);
const long={resources:names,principals:['Alex'],allowed:['Alex R0'],required:['Alex R0'],
    plan:names.slice(2).map(r=>'attach '+r+' R1').concat('grant R0 Alex','grant R1 Alex')};
const repaired=P.solve(long);
assert.equal(repaired.best?.cost,1);
assert.equal(repaired.optimal,true);
assert.equal(repaired.best.verified.status,'Passed');
const harder={...long,plan:names.slice(1).map(r=>'attach '+r+' R0').concat('grant R0 Alex')};
const uncertain=P.solve(harder);
assert.equal(uncertain.optimal,false);
assert.ok(uncertain.best && uncertain.best.verified.status==='Passed');
assert.equal(P.audit({...harder,plan:uncertain.best.plan}).status,'Passed');
assert.match(uncertain.reason,/may not be minimal/);
console.log('Filename ambiguity, compatible clauses, invalid arrays, search pruning and verified cutoff fallback passed');
