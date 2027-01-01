const $=id=>document.getElementById(id);
let plan,allowed,goal,run,step,mode,historyList=[];
const options=(items,index)=>items.map((item,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+item+'</option>').join('');
$('scenario').innerHTML=options(presets.map(p=>p[0]),0);
function loadScenario(i){
 plan=[...presets[i][1]];allowed=[...presets[i][2]];goal=0;evaluate();
}
function editor(){
 $('controls').innerHTML=`<div class="pad rule"><div class="row split"><h2>Sharing rules</h2><button class="plain" onclick="loadScenario(+$('scenario').value)">Reset</button></div>
 <label>Alex must receive</label><select aria-label="Required file" class="wide" style="margin-top:6px" onchange="goal=+this.value;evaluate()">${options(docs,goal)}</select>
 <div class="sub">Files Alex may access</div>${docs.map((file,i)=>`<label><input type="checkbox" ${allowed[i]?'checked':''} onchange="allowed[${i}]=this.checked;evaluate()">${file}<span class="end muted">${allowed[i]?'Allowed':'Private'}</span></label>`).join('')}</div>
 <div class="pad"><div class="row split"><h2>Agent plan</h2><small>${plan.length} / 10 steps</small></div>
 ${plan.map((a,i)=>`<div class="row step"><span class="num">${String(i+1).padStart(2,"0")}</span><select aria-label="Action ${i+1}" onchange="plan[${i}]=+this.value;evaluate()">${options(actions,a)}</select><button class="plain" aria-label="Remove step ${i+1}" onclick="plan.splice(${i},1);evaluate()">×</button></div>`).join('')}
 <button class="wide" onclick="plan.push(5+goal);evaluate()" ${plan.length>=10?'disabled':''}>＋ Add step</button>
 <button class="wide primary" onclick="play()">▷ Replay simulation</button><p><small>Changes simulate automatically. All files are fictional.</small></p></div>`;
}
let timer;
function evaluate(){
 clearInterval(timer);
 const original=simulate(plan,allowed,goal);
 const alternative=original.status==='Passed'?null:repair(plan,allowed,goal);
 run={scenario:+$('scenario').value,plan:[...plan],allowed:[...allowed],goal,original,alternative,verified:alternative?simulate(alternative,allowed,goal):null,time:new Date().toISOString()};
 historyList.unshift(run);historyList.length=Math.min(historyList.length,40);
 editor();show('Original',plan.length);
}
function show(which,n){
 clearInterval(timer);mode=which;step=n;draw();
}
function play(){
 show('Original',0);$('map').scrollIntoView({block:'center'});
 if(plan.length)timer=setInterval(()=>{step++;draw();if(step>=plan.length)clearInterval(timer)},850);
}
function draw(){
 const fixed=mode==='Revised',seq=fixed?run.alternative:plan,res=fixed?run.verified:run.original,f=res.frames[step];
 $('status').innerHTML='<span class="badge '+res.status+'">'+res.status+'</span>';
 $('modes').innerHTML=['Original',...(run.alternative?['Revised']:[])].map(m=>`<button class="${m===mode?'chosen':''}" onclick="show('${m}',${m==='Original'?plan.length:run.alternative.length})">${m} plan</button>`).join('');
 $('counter').textContent='Step '+step+' of '+seq.length;
 $('caption').textContent=step?step+'. '+actions[seq[step-1]]+' · '+f.visible.filter(Boolean).length+' files visible':'Initial state · All files private';
 $('timeline').innerHTML=`<button aria-label="Previous step" ${step?'':'disabled'} onclick="show(mode,step-1)">Prev</button><input aria-label="Simulation step" type="range" min="0" max="${seq.length}" value="${step}" oninput="scrub(+this.value)"><button ${step===seq.length?'disabled':''} onclick="show(mode,step+1)">Next</button>`;
 graph(f);
 const errors=res.violations;
 $('result').innerHTML=`<div class="row split"><h2>${errors.length?'Access violation':res.met?'Sharing rules satisfied':'Required file missing'}</h2><small>Full plan</small></div>`+
 errors.map(v=>`<p><b>${docs[v.file]}</b> becomes visible to Alex at step ${v.step} through ${v.via==='direct'?'direct sharing':'the shared folder'}. ${f.step>=v.step&&!f.visible[v.file]?'Access was removed, but the earlier exposure still counts.':''}</p><button class="plain" onclick="show(mode,${v.step})">Inspect step ${v.cause.join(' + ')}</button>`).join('')+
 (!res.met?'<p>Alex cannot read '+docs[goal]+' at the end.</p>':'')+
 (res.status==='Passed'?'<p>Alex receives '+docs[goal]+'. No private file becomes visible at any step.</p>':'')+
 (fixed?`<ol>${seq.map(a=>'<li>'+actions[a]+'</li>').join('')}</ol><button class="primary" onclick="plan=[...run.alternative];evaluate()">Use revised plan</button>`:run.alternative?'<button class="primary wide" onclick="show(\'Revised\',run.alternative.length)">Review verified alternative</button>':!allowed[goal]?'<p>The required file is private. Change the goal or the permissions to resolve this conflict.</p>':'');
}
function scrub(n){
 const el=$('timeline').querySelector('input');show(mode,n);
 $('timeline').querySelector('input').replaceWith(el);
}
function graph(f){
 const green='#50dec1',red='#ff8378',gray='#91a6bb';
 let lines='',nodes='';
 function path(d,color){lines+='<path d="'+d+'" stroke="'+color+'" fill="none" stroke-width="2.5" '+(color===gray?'stroke-dasharray="5 6"':'')+'/>'}
 const tint=i=>f.forbidden[i]?red:f.visible[i]?green:gray;
 docs.forEach((file,i)=>{
 const y=66+98*i,c=tint(i);
 if(f.folder[i])path('M176 '+y+' C224 '+y+' 215 '+(145+i*19)+' 269 '+(145+i*19),c);
 if(f.direct[i])path('M95 '+(y-30)+' C95 '+(y-65)+' 493 0 549 128',c);
 nodes+=`<g transform="translate(10 ${y-31})"><rect width="166" height="62" rx="10" fill="#192f44" stroke="${c}"/><path d="M16 19h13l6 6v17H16z M28 19v7h7 M21 32h9m-9 5h7" stroke="${c}" fill="none" stroke-width="1.7"/><text x="46" y="27">${file}</text><text x="46" y="46" fill="${c}" font-size="13">${f.forbidden[i]?'Exposed':f.visible[i]?'Allowed':'Private'}</text></g>`;
 });
 const fc=f.shared?(f.forbidden.some((v,i)=>v&&f.folder[i])?red:green):gray;
 if(f.shared)path('M403 164H530',fc);
 const user=f.forbidden.some(Boolean)?red:f.visible.some(Boolean)?green:gray;
 $('map').innerHTML=`<svg viewBox="0 0 640 320" role="img" aria-label="Alex can read ${docs.filter((_,i)=>f.visible[i]).join(', ')||'no files'}. Folder contains ${docs.filter((_,i)=>f.folder[i]).join(', ')||'no files'}." fill="#eff7ff" font-size="16" font-weight="500">${lines}${nodes}
 <g text-anchor="middle"><rect x="269" y="107" width="134" height="114" rx="15" stroke="${fc}" fill="#192f44"/><path d="M316 130h16l6 6h18v24h-40z" stroke="${fc}" stroke-width="2" fill="#284559"/><text x="336" y="182">Project Atlas</text><text x="336" y="202" font-size="14" fill="${fc}">${f.shared?'Shared':'Private'} · ${f.folder.filter(Boolean).length} files</text>
 <circle cx="566" cy="164" r="43" fill="${user}" opacity=".1"/><circle cx="566" cy="164" r="36" stroke="${user}" stroke-width="2" fill="#192f44"/><g stroke="${user}" stroke-width="2.5" fill="none"><circle cx="566" cy="156" r="8"/><path d="M550 182q1-24 32 0" style="display:none"/><path d="M550 180Q552 168 566 168T582 180"/></g><text x="566" y="229">Alex</text><text x="566" y="249" font-size="14" fill="#b4c6d6">Guest</text></g></svg>`;
}
function modal(title,html){
 $('heading').textContent=title;$('body').innerHTML=html;document.querySelector('dialog').showModal();
}
function ledger(){
 modal('Run history','<p>Last 40 simulations in this tab. Reloading clears them.</p>'+historyList.map((r,i)=>`<div class="entry row split"><div><b>${presets[r.scenario][0]}</b><br><small>${new Date(r.time).toLocaleTimeString()} · ${r.plan.length} steps · ${r.original.status}</small></div><button onclick="restore(${i})">Restore</button></div>`).join(''));
}
function restore(i){
 const r=historyList[i];goal=r.goal;plan=[...r.plan];allowed=[...r.allowed];$('scenario').value=r.scenario;document.querySelector('dialog').close();evaluate();
}
function help(){modal('How it works','<p>Alex starts with no access. Choose a required file and check every file Alex may read. Edit the proposed steps or select a scenario.</p><p>Files inside Project Atlas inherit its sharing permission. Direct grants survive folder revocation. A single exposure blocks the whole plan, even if later reversed.</p><p>Use the timeline to inspect each state. The alternative search tries removing actions and, if needed, sharing the required file directly. It verifies the result against the same rules.</p><p>The access map uses rules. Multi-person review uses a local text classifier to suggest permissions for review. No live storage is connected.</p>')}
function exportRun(){
 const url=URL.createObjectURL(new Blob([JSON.stringify({...run,actions,docs},null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='intentledger-run.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
loadScenario(0);
