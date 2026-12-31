const {simulate,repair,presets}=require('./dist/engine');
const assert=require('node:assert/strict');
const policy=[true,false,true];
assert.deepEqual(simulate([1,3],policy).violations[0].cause,[1,2]);
assert.equal(simulate([3,1,4],policy).status,'Blocked');
assert.equal(simulate([1,8,3,5],policy).status,'Passed');
assert.equal(simulate([6,4],policy).frames.at(-1).visible[1],true);
assert.equal(simulate([],policy).status,'Incomplete');
assert.equal(repair([6],policy,1),null);
assert.throws(()=>simulate([90],policy));
assert.throws(()=>simulate([3],[true]));
for(const [,plan,permissions] of presets)assert.equal(simulate(repair(plan,permissions,0),permissions).status,'Passed');
let cases=0;
for(let a=0;a<11;a++)for(let b=0;b<11;b++)for(let c=0;c<11;c++){
 const plan=[a,b,c],fixed=repair(plan,policy,0);
 const result=simulate(fixed,policy);
 assert.equal(result.status,'Passed');
 assert.ok(result.frames.every(f=>!f.visible[1]));
 assert.equal(result.frames.at(-1).visible[0],true);
 cases++;
}
console.log('12 targeted checks and '+cases+' three-step repair cases passed');
