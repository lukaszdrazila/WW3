import {CATEGORY,TREATY,NATO,CSTO,US_PACIFIC,SOVEREIGN,getDefault,getProfile,treatyMode,RADAR} from './seed.js';
const $=id=>document.getElementById(id);
const NS='http://www.w3.org/2000/svg';
const world=await fetch('./assets/world.json').then(r=>{if(!r.ok)throw Error('Map data unavailable');return r.json()}).catch(e=>{ $('mapLoading').textContent='Map data could not be loaded. Please reload.';throw e;});
const countries=world.countries.map(c=>c.id==='TWN'?{...c,region:'Asia',subregion:'Eastern Asia'}:c);
const byId=new Map(countries.map(c=>[c.id,c]));
const byZone=new Map(RADAR.map(z=>[z.id,z]));
const catKeys=Object.keys(CATEGORY);
const countryElements=new Map();
let overrides={};
try{const saved=JSON.parse(localStorage.getItem('ww3-atlas-alignment-v1')||'{}');for(const [id,x] of Object.entries(saved)){if(byId.has(id)&&CATEGORY[x])overrides[id]=x;}}catch{}
const category=c=>overrides[c.id]??getDefault(c.id);
const color=c=>mode==='alignment'?CATEGORY[category(c)].fill:TREATY[treatyMode(c)].fill;
let selected='TWN', selectedZone=null, mode='alignment', filter=null, showZones=true, showLabels=false, directoryMode=false;
let view={x:0,y:0,w:1200,h:605}, isDrag=false, pointer=null, pinch=null;
const pointers=new Map();
const svg=$('worldMap');
const E=(tag,attrs={})=>{let e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;};
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const flag=c=>c?.iso2&&/^[A-Z]{2}$/.test(c.iso2)?String.fromCodePoint(...[...c.iso2].map(x=>127397+x.charCodeAt(0))):'◈';
const projection=([lon,lat])=>{let l=lon*Math.PI/180,p=lat*Math.PI/180,t=Math.asin(Math.sqrt(3)/2*Math.sin(p)),t2=t*t,t6=t2*t2*t2,den=1.340264+3*(-.081106)*t2+t6*(7*.000893+9*.003796*t2);return [600+215*(2*Math.sqrt(3)/3)*l*Math.cos(t)/den,302-215*t*(1.340264-.081106*t2+t6*(.000893+.003796*t2))];};
const renderRiskBadge=z=>'<span class="risk-badge '+esc(z.severity)+'">'+esc(z.risk)+' '+esc(z.trend)+'</span>';
const sourceLink=s=>'<a class="source-link" href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.label)+' ↗</a>';
const sourceInline=s=>'<a href="'+esc(s.url)+'" target="_blank" rel="noopener">Source ↗</a>';
function setView(x,y,w,h){
 view={x,y,w,h};svg.setAttribute('viewBox',`${x} ${y} ${w} ${h}`);
 $('zoomLabel').textContent=(1200/w).toFixed(1)+'×';
 $('zoomIn').disabled=w<1200/9;
 $('zoomOut').disabled=w>1190;
 // Keep regional indicators and labels readable at different scales.
 let factor=w/1200;
 document.querySelectorAll('.risk-inner').forEach(el=>el.setAttribute('transform',`scale(${Math.max(.15,factor)})`));
 document.querySelectorAll('.micro-dot').forEach(el=>el.setAttribute('r',Math.max(.7,3.8*factor)));
 document.querySelectorAll('.map-country-label').forEach(el=>el.setAttribute('font-size',String(9*factor)));
}
function zoom(factor,clientX,clientY){
 let newW=Math.max(1200/10,Math.min(1200,view.w*factor)),newH=newW*605/1200;
 let px=view.x+view.w/2,py=view.y+view.h/2;
 if(Number.isFinite(clientX)){let pt=svg.createSVGPoint();pt.x=clientX;pt.y=clientY;let p=pt.matrixTransform(svg.getScreenCTM().inverse());px=p.x;py=p.y;}
 let x=px-(px-view.x)*newW/view.w,y=py-(py-view.y)*newH/view.h;
 if(newW>=1199){setView(0,0,1200,605);return;}
 setView(Math.max(-80,Math.min(1200-newW+80,x)),Math.max(-80,Math.min(605-newH+80,y)),newW,newH);
}
function focusCountry(c,level=3){
 if(!c?.center)return;
 const w=1200/level,h=w*605/1200;
 setView(Math.max(-60,Math.min(1200-w+60,c.center[0]-w/2)),Math.max(-60,Math.min(605-h+60,c.center[1]-h/2)),w,h);
}
function tooltip(html,e){
 let tip=$('mapTip'),box=$('mapArea').getBoundingClientRect();
 tip.innerHTML=html;tip.hidden=false;
 let x=e.clientX-box.left+12,y=e.clientY-box.top+12;
 tip.style.left=Math.max(4,Math.min(x,box.width-tip.offsetWidth-5))+'px';
 tip.style.top=Math.max(4,Math.min(y,box.height-tip.offsetHeight-5))+'px';
}
function describe(c){return '<strong>'+flag(c)+' '+esc(c.name)+'</strong><small>'+esc(mode==='alignment'?CATEGORY[category(c)].name:TREATY[treatyMode(c)].name)+'</small>'}
function registerCountry(el,c){
 countryElements.set(c.id,el);
 el.addEventListener('pointermove',e=>{if(!isDrag&&e.pointerType!=='touch')tooltip(describe(c),e)});
 el.addEventListener('pointerleave',()=>{$('mapTip').hidden=true});
 el.addEventListener('click',e=>{if(isDrag)return;chooseCountry(c.id,false);if(window.innerWidth<=800)document.querySelector('.side-card').scrollIntoView({behavior:'smooth',block:'start'});});
}
for(const s of world.shapes){
 let c=byId.get(s.id);if(!c)continue;
 let a=E('path',{d:s.d,class:'country-path',fill:color(c),'fill-rule':'evenodd','data-country':c.id,'aria-label':c.name});
 $('land').append(a);registerCountry(a,c);
 if(c.center&&c.status!=='Disputed'&&c.id!=='ATA'){
  let label=E('text',{x:c.center[0],y:c.center[1],class:'map-country-label'});label.textContent=c.name.length>21?c.id:c.name;$('mapLabels').append(label);
 }
}
for(const c of countries.filter(c=>!c.polygon&&c.center&&SOVEREIGN.has(c.id))){
 let a=E('circle',{cx:c.center[0],cy:c.center[1],r:3.8,class:'micro-dot',fill:color(c),'data-country':c.id,'aria-label':c.name});
 $('micro').append(a);registerCountry(a,c);
}
for(const z of RADAR){
 const [x,y]=projection(z.coords);
 const g=E('g',{class:'risk-marker '+z.severity,'data-zone':z.id,transform:`translate(${x} ${y})`,tabindex:0,role:'button','aria-label':z.marker+': '+z.risk+' risk'});
 const inner=E('g',{class:'risk-inner'});inner.append(E('circle',{class:'risk-ring',r:15}),E('circle',{class:'risk-core',r:5.1}));
 const t=E('text',{class:'risk-text',x:10,y:-11});t.textContent=z.marker;t.style.display='none';inner.append(t);g.append(inner);
 g.addEventListener('pointerenter',e=>{if(e.pointerType==='touch')return;t.style.display='';tooltip('<strong>'+esc(z.title)+'</strong><small>'+esc(z.risk+' · '+z.window)+'</small>',e);});
 g.addEventListener('pointerleave',()=>{t.style.display='none';$('mapTip').hidden=true;});
 g.addEventListener('click',e=>{e.stopPropagation();if(!isDrag){chooseZone(z.id,false);if(window.innerWidth<=800)document.querySelector('.side-card').scrollIntoView({behavior:'smooth',block:'start'});}});
 g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chooseZone(z.id,false);}});
 $('riskMarkers').append(g);
}
$('mapLabels').style.display='none';
$('mapLoading').hidden=true;
$('countryCount').textContent=countries.length+' atlas entries';

function updateMap(){
 for(const c of countries){
  const el=countryElements.get(c.id);if(!el)continue;
  const key=mode==='alignment'?category(c):treatyMode(c);
  el.setAttribute('fill',color(c));el.classList.toggle('selected',c.id===selected&&!selectedZone);el.classList.toggle('dimmed',!!filter&&filter!==key);
 }
 $('riskMarkers').style.display=showZones?'':'none';
 $('mapLabels').style.display=showLabels?'':'none';
 document.querySelectorAll('.risk-marker').forEach(e=>e.classList.toggle('selected',selectedZone===e.dataset.zone));
 $('tensionsBtn').classList.toggle('active',showZones);$('tensionsBtn').setAttribute('aria-pressed',String(showZones));
 $('labelsBtn').classList.toggle('active',showLabels);$('labelsBtn').setAttribute('aria-pressed',String(showLabels));
 $('clearFilter').hidden=!filter;
}
function renderLegend(){
 const defs=mode==='alignment'?CATEGORY:TREATY;
 $('legend').innerHTML=Object.entries(defs).map(([k,v])=>'<button class="legend-chip '+(filter===k?'on':'')+'" data-filter="'+k+'" aria-pressed="'+(filter===k)+'"><span class="swatch" style="background:'+v.fill+'"></span>'+esc(v.name)+'</button>').join('');
 $('legend').querySelectorAll('button').forEach(b=>b.onclick=()=>setFilter(b.dataset.filter));
}
function setFilter(k){
 filter=filter===k?null:k;updateMap();renderLegend();renderSummary();if(directoryMode)renderDirectory();
}
function renderSummary(){
 const counts=Object.fromEntries(catKeys.map(k=>[k,0]));
 for(const c of countries)counts[category(c)]++;
 $('summaryGrid').innerHTML=catKeys.map(k=>'<button class="summary-tile '+(mode==='alignment'&&filter===k?'on':'')+'" data-cat="'+k+'"><span class="count-label"><i class="color-dot" style="background:'+CATEGORY[k].fill+'"></i>'+esc(CATEGORY[k].short)+'</span><b>'+counts[k]+'</b></button>').join('');
 $('summaryGrid').querySelectorAll('button').forEach(b=>b.onclick=()=>{if(mode!=='alignment'){setMode('alignment');filter=null;}setFilter(b.dataset.cat);});
}
function alignScale(k){
 let idx=catKeys.indexOf(k);
 return '<div class="alignment-scale">'+catKeys.slice(0,5).map(key=>'<span style="background:'+CATEGORY[key].fill+'"></span>').join('')+(idx<5?'<i class="scale-pointer" style="left:'+(idx*20+10)+'%"></i>':'')+'</div><div class="scale-labels"><span>Blue</span><span>Non-aligned</span><span>Red</span></div>';
}
function chooseCountry(id,focus=false){
 if(!byId.has(id))return;selected=id;selectedZone=null;directoryMode=false;
 $('searchResults').hidden=true;$('countrySearch').value='';setPanelTab(false);updateMap();renderProfile();if(focus)focusCountry(byId.get(id),3);
}
function chooseZone(id,focus){
 const z=byZone.get(id);if(!z)return;selectedZone=id;selected=z.country;directoryMode=false;
 showZones=true;setPanelTab(false);updateMap();renderZone(z);
 if(focus){let c=byId.get(z.country);focusCountry(c,3);$('atlas').scrollIntoView({behavior:'smooth'});}
}
function renderZone(z){
 $('countryPanel').innerHTML='<div class="profile-top"><span class="profile-flag">'+z.flag+'</span><div><h3>'+esc(z.title)+'</h3><small>Regional strategic watchpoint</small></div></div>'+renderRiskBadge(z)+'<div class="profile-block"><h4>Last development</h4><p>'+esc(z.update)+'</p>'+sourceLink(z.source)+'</div><div class="profile-block"><h4>Nearest observation window</h4><p>'+esc(z.window)+'</p><div class="evidence-note">Monitoring period, not an attack forecast.</div></div><div class="profile-block"><h4>Next strategic horizon</h4><p>'+esc(z.horizon)+'</p></div><div class="profile-block"><h4>Country profile</h4><button id="zoneCountry" class="outline-btn">View '+esc(byId.get(z.country)?.name||z.country)+'</button></div><div class="profile-subtle">Regional geographic marker; not the location of an individual military unit, facility or incident.</div>';
 $('zoneCountry').onclick=()=>chooseCountry(z.country,false);
}
function renderProfile(){
 if(selectedZone)return renderZone(byZone.get(selectedZone));
 const c=byId.get(selected),k=category(c),p=getProfile(c),d=CATEGORY[k],local=overrides[c.id]!==undefined;
 const events=RADAR.filter(z=>z.countries.includes(c.id));
 $('countryPanel').innerHTML='<div class="profile-top"><span class="profile-flag">'+flag(c)+'</span><div><h3>'+esc(c.name)+'</h3><small>'+esc(c.region||'Atlas entry')+(c.id?' · '+esc(c.id):'')+'</small></div></div><div class="alignment-label"><i style="background:'+d.fill+'"></i>'+esc(d.name)+(local?' · Local edit':'')+'</div>'+alignScale(k)+'<div class="profile-block"><h4>Why this alignment?</h4><p>'+esc(p.why)+'</p><div class="evidence-note">Evidence: '+esc(p.confidence)+(local?' · Local change does not change underlying evidence.':'')+'</div>'+p.links.map(sourceLink).join('')+'</div><div class="profile-block"><h4>Security relationships</h4><div class="tags">'+(p.tags.length?p.tags.map(t=>'<span class="tag '+(/neutrality|autonomy|disputed|review/i.test(t)?'conditional':'')+'">'+esc(t)+'</span>').join(''):'<span class="profile-subtle">Additional relationship data pending review.</span>')+'</div></div><div class="profile-block"><h4>Recent developments</h4>'+(events.length?events.map(z=>'<div class="latest-card"><strong>'+esc(z.title)+' · '+esc(z.risk)+'</strong><p>'+esc(z.update)+'</p><small>Watch: '+esc(z.window)+'</small>'+sourceLink(z.source)+'<button class="text-btn event-link" data-zone="'+z.id+'">View regional watchpoint</button></div>').join(''):'<p>No event attached in this initial snapshot.</p>')+'</div><div class="profile-block"><h4>Review alignment</h4><div class="local-edit"><select aria-label="Select working alignment" id="editCategory">'+catKeys.map(key=>'<option value="'+key+'" '+(key===k?'selected':'')+'>'+esc(CATEGORY[key].name)+'</option>').join('')+'</select><button class="outline-btn" id="saveEdit">Save</button></div><div class="profile-subtle">Working scenario edits stay in this browser.</div>'+(local?'<button class="text-btn" id="revertCountry">Revert to baseline</button>':'')+'</div>';
 $('saveEdit').onclick=()=>{overrides[c.id]=$('editCategory').value;persist();renderProfile();updateMap();renderSummary();};
 if($('revertCountry'))$('revertCountry').onclick=()=>{delete overrides[c.id];persist();renderProfile();updateMap();renderSummary();};
 $('countryPanel').querySelectorAll('.event-link').forEach(b=>b.onclick=()=>chooseZone(b.dataset.zone,true));
}
function persist(){try{localStorage.setItem('ww3-atlas-alignment-v1',JSON.stringify(overrides));}catch{}}
function resultHTML(c,clazz="result-row"){return '<button class="'+clazz+(c.id===selected?' selected':'')+'" data-id="'+c.id+'"><span class="flag">'+flag(c)+'</span><span class="country-name">'+esc(c.name)+'</span><i class="color-dot" style="background:'+CATEGORY[category(c)].fill+'"></i></button>'}
function renderDirectory(){
 let list=countries.filter(c=>!filter||(mode==='alignment'?category(c):treatyMode(c))===filter);
 $('directoryPanel').innerHTML='<div class="directory-head">'+list.length+' matching entries'+(filter?' · filter active':'')+'</div>'+list.map(c=>resultHTML(c,'directory-item')).join('');
 $('directoryPanel').querySelectorAll('.directory-item').forEach(b=>b.onclick=()=>chooseCountry(b.dataset.id,true));
}
function setPanelTab(dir){
 directoryMode=dir;$('profileTab').classList.toggle('active',!dir);$('directoryTab').classList.toggle('active',dir);$('countryPanel').hidden=dir;$('directoryPanel').hidden=!dir;$('searchResults').hidden=true;
 if(dir)renderDirectory();
}
$('profileTab').onclick=()=>setPanelTab(false);$('directoryTab').onclick=()=>setPanelTab(true);
function search(){
 let str=$('countrySearch').value.trim().toLowerCase();
 if(!str){$('searchResults').hidden=true;return;}
 const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 let q=norm(str),matched=countries.filter(c=>[c.name,c.id,c.iso2,c.region].some(x=>norm(x||'').includes(q))).sort((a,b)=>(norm(a.name).startsWith(q)?0:1)-(norm(b.name).startsWith(q)?0:1)||a.name.localeCompare(b.name)).slice(0,35);
 $('searchResults').innerHTML=matched.length?matched.map(c=>resultHTML(c)).join(''):'<div class="empty">No countries match this search.</div>';
 $('searchResults').hidden=false;$('searchResults').querySelectorAll('button').forEach(b=>b.onclick=()=>chooseCountry(b.dataset.id,true));
}
$('countrySearch').addEventListener('input',search);
$('countrySearch').addEventListener('focus',search);
$('countrySearch').addEventListener('keydown',e=>{if(e.key==='Escape'){$('searchResults').hidden=true;}if(e.key==='Enter'){e.preventDefault();$('searchResults').querySelector('button')?.click();}});
$('clearSearch').onclick=()=>{$('countrySearch').value='';$('searchResults').hidden=true;$('countrySearch').focus()};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.side-card'))$('searchResults').hidden=true});
function setMode(m){mode=m;filter=null;document.querySelectorAll('.mode').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));updateMap();renderLegend();renderSummary();if(directoryMode)renderDirectory();}
document.querySelectorAll('.mode').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
$('clearFilter').onclick=()=>{filter=null;renderLegend();updateMap();renderSummary();if(directoryMode)renderDirectory();};
$('tensionsBtn').onclick=()=>{showZones=!showZones;updateMap()};
$('labelsBtn').onclick=()=>{showLabels=!showLabels;updateMap()};
$('zoomIn').onclick=()=>zoom(.75);$('zoomOut').onclick=()=>zoom(1/.75);$('resetMap').onclick=()=>setView(0,0,1200,605);
svg.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?1.18:.85,e.clientX,e.clientY)},{passive:false});
function pinchInfo(){let [a,b]=[...pointers.values()];return {dist:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
svg.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===2){pinch=pinchInfo();pointer=null;isDrag=true;$('mapTip').hidden=true;for(const id of pointers.keys())try{svg.setPointerCapture(id)}catch{};return;}
 if(pointers.size===1){pointer={id:e.pointerId,x:e.clientX,y:e.clientY,start:{...view},moved:false};isDrag=false;}
});
svg.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId))return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pinch&&pointers.size>=2){let now=pinchInfo();if(now.dist>5&&pinch.dist>5){zoom(pinch.dist/now.dist,now.x,now.y);pinch=now;}return;}
 if(!pointer||e.pointerId!==pointer.id)return;
 let dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
 if(!pointer.moved&&Math.hypot(dx,dy)>6){pointer.moved=true;isDrag=true;svg.setPointerCapture(e.pointerId);svg.classList.add('dragging');$('mapTip').hidden=true;}
 if(pointer.moved){let m=svg.getScreenCTM();setView(Math.max(-100,Math.min(1300-view.w,pointer.start.x-dx/m.a)),Math.max(-100,Math.min(705-view.h,pointer.start.y-dy/m.d)),view.w,view.h);}
});
function endDrag(e){pointers.delete(e.pointerId);if(pinch){pinch=null;pointer=null;}else if(pointer?.id===e.pointerId)pointer=null;if(!pointers.size){svg.classList.remove('dragging');if(isDrag)setTimeout(()=>{isDrag=false},10);}}
svg.addEventListener('pointerup',endDrag);svg.addEventListener('pointercancel',endDrag);
svg.addEventListener('keydown',e=>{if(e.key==='+'||e.key==='='){e.preventDefault();zoom(.75)}if(e.key==='-'){e.preventDefault();zoom(1/.75)}if(e.key==='Escape'){setView(0,0,1200,605)}});
$('radarRows').innerHTML=RADAR.map(z=>'<tr><td><button class="radar-title" data-zone="'+z.id+'"><span class="flag">'+z.flag+'</span>'+esc(z.title)+'</button></td><td>'+renderRiskBadge(z)+'</td><td>'+esc(z.update)+' '+sourceInline(z.source)+'</td><td>'+esc(z.window)+'</td><td>'+esc(z.horizon)+'</td></tr>').join('');
$('radarRows').querySelectorAll('.radar-title').forEach(b=>b.onclick=()=>chooseZone(b.dataset.zone,true));
$('toggleZones').onclick=()=>{showZones=true;updateMap();$('atlas').scrollIntoView({behavior:'smooth'});};
$('methodCategories').innerHTML=catKeys.map(k=>'<div class="method-row"><i class="swatch" style="background:'+CATEGORY[k].fill+'"></i><div><strong>'+esc(CATEGORY[k].name)+'</strong><small>'+esc(CATEGORY[k].description)+'</small></div></div>').join('');
for(const id of ['methodBtn','methodFooter'])$(id).onclick=()=>$('methodDialog').showModal();
$('methodDialog').addEventListener('click',e=>{if(e.target===$('methodDialog')){const b=$('methodDialog').getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$('methodDialog').close();}});
$('exportChanges').onclick=()=>{const blob=new Blob([JSON.stringify({snapshot:"2026-12-28",overrides},null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ww3-alignment-edits.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);};
$('resetEdits').onclick=()=>{if(confirm('Reset all local alignment edits to the baseline?')){overrides={};persist();updateMap();renderSummary();renderProfile();if(directoryMode)renderDirectory();}};
document.querySelectorAll('.nav-link[data-tab]').forEach(a=>a.onclick=()=>document.querySelectorAll('.nav-link[data-tab]').forEach(b=>b.classList.toggle('active',a===b)));
renderLegend();renderSummary();renderProfile();updateMap();setView(0,0,1200,605);
