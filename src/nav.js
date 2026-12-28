/* The case ties the pages together. It lives in this browser; pages pass only its number. */
const CASE=(()=>{
 const S={get:k=>{try{return sessionStorage.getItem(k)||''}catch{return''}},set:(k,v)=>{try{v?sessionStorage.setItem(k,v):sessionStorage.removeItem(k)}catch{}}};
 let id=new URLSearchParams(location.search).get('c')||S.get('case'),dbp=null;if(!/^[\w-]{1,40}$/.test(id))id='';S.set('case',id);
 const ISSUE={jit:'抖动或相噪超标',none:'没有输出',start:'启动慢或启动失败',wave:'幅度或波形不对',drop:'偶发掉时钟、掉链路'};
 const NAV=[[['dx','diagnose.html','诊断'],['lib','diagnose.html','问题单']],[['st','pn-studio.html','相噪分析'],['sim','msd-clock-lab.html','仿真台']]];
 const open=()=>dbp??=new Promise(r=>{try{const q=indexedDB.open('msd-diagnose',1);q.onupgradeneeded=()=>{q.result.createObjectStore('cases',{keyPath:'id'});q.result.createObjectStore('rules',{keyPath:'id'})};q.onsuccess=()=>r(q.result);q.onerror=q.onblocked=()=>r(null)}catch{r(null)}});
 const get=async(i=id)=>{const d=await open();return d&&i?new Promise(r=>{const q=d.transaction('cases').objectStore('cases').get(i);q.onsuccess=()=>r(q.result||null);q.onerror=()=>r(null)}):null};
 // read, change and write in one transaction, so two open pages do not undo each other
 const edit=async(f,i=id)=>{const d=await open();if(!d||!i)return null;return new Promise(r=>{const t=d.transaction('cases','readwrite'),s=t.objectStore('cases'),q=s.get(i);let x=null;q.onsuccess=()=>{x=q.result||null;if(x){f(x);x.upd=Date.now();s.put(x)}};t.oncomplete=()=>r(x);t.onerror=t.onabort=()=>r(null)})};
 // what a result was based on; a different value later means the result is out of date
 const dig=r=>{let h=r.length;for(let i=0;i<r.length;i+=Math.max(1,r.length>>9))for(const v of r[i])h=(h*31+Math.round(v*1e13)%1e9)%1e9;return h},sig=(k,x)=>JSON.stringify(k==='tw'?[x.pn,x.c?.bw||'',!!x.c?.dsk,waves(x).map(r=>[r.pt||'',dig(r.rows)])]:[x.f0||'',x.goal||'',noise(x).map(r=>[r.rows?dig(r.rows):0,r.jit||'',r.lo||'',r.hi||'',r.spurs||''])]);
 // Older cases may have retained a simulation export with its column headings.
 const waves=x=>(x.runs||[]).filter(r=>r.kind==='wave'&&r.rows&&!PN.recordIssue(r)),noise=x=>(x.runs||[]).filter(r=>!PN.recordIssue(r)&&(r.kind==='pn'||!r.kind&&r.jit));
 const url=(f,h='',i=id)=>f+(i?'?c='+encodeURIComponent(i):'')+(h?'#'+h:'');
 const file=location.pathname.split('/').pop()||'diagnose.html';let cur=(NAV.flat().find(q=>q[1]===file)||[])[0];
 const links=()=>{for(const a of document.querySelectorAll('.gn [data-n]')){const k=a.dataset.n,f=NAV.flat().find(q=>q[0]===k)[1];a.href=url(f,f==='diagnose.html'?k:'');if(k===cur)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}};
 const aim=()=>{const n=document.querySelector('.gn'),a=n.querySelector('div [aria-current]');if(a){const r=a.getBoundingClientRect();n.scrollLeft+=r.left+r.width/2-n.clientWidth/2}};
 document.body.insertAdjacentHTML('beforeend',`<nav class="gn" aria-label="全部页面"><a class="bd0" data-n="dx">时钟问题处理台</a>${NAV.map(g=>`<div>${g.map(q=>`<a data-n="${q[0]}"${q[1]==='diagnose.html'?` id="t-${q[0]}"`:''}>${q[2]}</a>`).join('')}</div>`).join('')}</nav>`);links();aim();
 const set=i=>{if(i!==id){id=i||'';S.set('case',id);try{history.replaceState(null,'',url(location.pathname,location.hash.slice(1)))}catch{/* local files may not change their address */}}links()},mark=k=>{cur=k;links();aim()};
 const E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),label=x=>[x.demo?'示例':x.customer||x.id,x.pn,ISSUE[x.issue]].filter(Boolean).join(' · ');
 // the right end of a tool's header: which case it works on, and the way back
 const strip=(x,extra='')=>{const e=document.getElementById('cs0');if(e)e.innerHTML=x?`<span class="csi">正在处理 <b>${E(label(x))}</b></span>${extra}<a href="${url('diagnose.html','dx')}">回到诊断</a>`:`<span class="csi">单独使用，结果不进问题单</span>${extra}`};
 // a page may hold unsaved input for a moment (api.flush returns a promise while it does): save first, then follow the link
 document.addEventListener('click',async e=>{const a=e.target.closest?.('a[href]');if(!a||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||a.target)return;const w=api.flush?.();if(!w)return;e.preventDefault();await Promise.race([w,new Promise(r=>setTimeout(r,1500))]);location.href=a.href});
 const api={get id(){return id},open,get,edit,sig,waves,noise,url,set,mark,strip,label,ISSUE,tool:(k,v)=>edit(x=>{(x.tools??={})[k]=v})};return api
})();
