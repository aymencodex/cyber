const KEY='cybercafe-v1',$=s=>document.querySelector(s),app=$('#app');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const fresh=()=>({pass:null,info:{name:'Cyber Café',about:'إنترنت وطباعة ونسخ وخدمات الوثائق.',phone:'',address:'',hours:''},
prices:[['استعمال الحاسوب (ساعة)','hour'],['طباعة أبيض وأسود (صفحة)','page'],['طباعة ملونة (صفحة)','page'],['نسخ وثيقة (صفحة)','page'],['خدمات الملفات والوثائق','page']].map(([n,u],i)=>({id:i,name:n,unit:u,price:0,on:true})),
pcs:[...Array(9)].map((_,i)=>({id:i+1,name:i?'حاسوب '+(i+1):'Server (متصل بالطابعة)',status:i?'down':'ok',specs:'',note:''})),sessions:[],tx:[],faults:[]});
let db;try{db=JSON.parse(localStorage.getItem(KEY))||fresh()}catch{db=fresh()}
let file,sha,token,key,salt,remote,dirty=false,busy=false;
let auth=false,period=1,query='';
const toast=m=>{$('#toast').textContent=m;setTimeout(()=>$('#toast').textContent='',2500)};
const save=()=>{dirty=true;flush()};
const done=()=>{render();toast('جارٍ الحفظ…');save()};
const money=n=>(+n).toLocaleString('fr-DZ')+' دج',when=t=>new Date(t).toLocaleString('ar-DZ');
const pc=id=>db.pcs.find(p=>p.id==id),live=id=>db.sessions.find(s=>s.pc==id&&!s.end);
const used=s=>(s.paused||s.end||Date.now())-s.start-s.off;
const cost=s=>Math.ceil(used(s)/36e5*s.rate);
const clock=ms=>new Date(Math.max(0,ms)).toISOString().slice(11,19);
const since=d=>{const x=new Date();x.setHours(0,0,0,0);x.setDate(x.getDate()-d+1);return d?+x:0};
const sum=(d,type)=>db.tx.filter(t=>t.type==type&&t.t>=since(d)).reduce((a,t)=>a+t.amount,0);
const btn=(label,act,id='',cls='')=>`<button class="${cls}" data-a="${act}" data-id="${id}">${label}</button>`;
const table=(head,rows)=>`<div class="glass wrap">${rows.length?`<table><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table>`:'<p>لا توجد سجلات بعد.</p>'}</div>`;
const cards=a=>`<div class="grid">${a.map(([l,v,c=''])=>`<div class="glass card ${c}">${l}<b>${v}</b></div>`).join('')}</div>`;
// fields: [key,label,value,type|options]
function ask(title,fields,ok){const d=$('#dlg');d.innerHTML=`<form><h3>${title}</h3>${fields.map(([k,l,v='',t='text'])=>`<label>${l}${Array.isArray(t)?`<select name="${k}">${t.map(([a,b])=>`<option value="${esc(a)}" ${a==v?'selected':''}>${esc(b)}</option>`).join('')}</select>`:`<input name="${k}" type="${t}" value="${esc(v)}" ${t=='number'?'min="0" step="any" required':''}>`}</label>`).join('')}<button class="main">تأكيد</button> <button type="button" onclick="dlg.close()">إلغاء</button></form>`;
d.querySelector('form').onsubmit=e=>{e.preventDefault();d.close();ok(Object.fromEntries(new FormData(e.target)))};d.showModal()}
const status={ok:'يعمل',down:'معطل',fix:'تحت الصيانة',busy:'قيد الاستخدام'};
const CATS=['الطباعة والنسخ','خدمات مكتبية','خدمات تقنية ومواقع','التدريب','الإنترنت والحواسيب'];
const catOf=p=>p.group||CATS[p.unit=='hour'?4:/طباعة|نسخ/.test(p.name)?0:/دورا|تدريب/.test(p.name)?3:/تثبيت|موقع|ويب|برنامج/.test(p.name)?2:1];
const row=(a,b)=>`<div class="row"><span>${a}</span><b>${b}</b></div>`;
function contact(i){const mail=i.email??'aymenamourine1@gmail.com',tel=(i.phone||'').replace(/[^\d+]/g,''),wa=tel.replace(/^\+|^00/,'').replace(/^0/,'213'),soon='يُعلن قريباً';
const link=(href,text)=>`<a dir="ltr" href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;
return row('البريد',mail?link('mailto:'+mail,mail):soon)+row('الهاتف',tel?link('tel:'+tel,i.phone):soon)+row('واتساب',tel?link('https://wa.me/'+wa,i.phone):soon)+row('العنوان',esc(i.address)||soon)}
const src=()=>auth?db:remote||window.PUBLIC||db;
function site(){const i=src().info;return `<section class="hero"><div><h1>${esc(i.name)}</h1><p>${esc(i.about)}</p><a class="btn main" href="#services">الخدمات والأسعار</a></div><div class="glass info" id="contact">${contact(i)}</div></section>
<h2 id="services">الخدمات والأسعار</h2><div class="groups">${CATS.map(c=>{const l=src().prices.filter(p=>p.on&&catOf(p)==c);return l.length?`<div class="glass group"><h3>${c}</h3>${l.map(p=>row(esc(p.name),p.price?money(p.price):'عند الاستفسار')).join('')}</div>`:''}).join('')}</div>`}
const views={
dash(){const n=s=>db.pcs.filter(p=>p.status==s).length;return cards([['الحواسيب',9],['العاملة',n('ok'),'ok'],['المعطلة',n('down'),'down'],['تحت الصيانة',n('fix'),'fix'],['جلسات حالية',db.sessions.filter(s=>!s.end).length,'busy'],['زبائن مسجلون بالاسم',new Set(db.sessions.map(s=>s.client).filter(Boolean)).size],...[[1,'اليوم'],[7,'7 أيام'],[30,'30 يوماً']].map(([d,l])=>['صافي '+l,money(sum(d,'in')-sum(d,'out'))+`<small> مداخيل ${money(sum(d,'in'))} / مصاريف ${money(sum(d,'out'))}</small>`])])
+'<h3>أعطال مفتوحة</h3>'+table(['الجهاز','العطل','الأولوية'],db.faults.filter(f=>!f.done).map(f=>[esc(pc(f.pc).name),esc(f.text),esc(f.level)]))
+'<h3>آخر العمليات</h3>'+table(['الوقت','الصنف','المبلغ'],db.tx.slice(-8).reverse().map(t=>[when(t.t),esc(t.cat),(t.type=='out'?'− ':'')+money(t.amount)]))},
pcs(){return `<div class="grid">${db.pcs.map(p=>{const s=live(p.id),st=s?'busy':p.status;return `<div class="glass card ${st}"><b>${esc(p.name)}</b>${status[st]}${s?` <span data-timer="${s.id}"></span>`:''}<p>${esc(p.specs)||'المواصفات غير مسجلة'}<br>${esc(p.note)}<br>جلسات: ${db.sessions.filter(x=>x.pc==p.id).length} | أعطال: ${db.faults.filter(f=>f.pc==p.id).length}</p>${btn('تعديل','editPc',p.id)}</div>`}).join('')}</div>`},
sessions(){return btn('بدء جلسة','start','','main')+table(['الجهاز','الزبون','البداية','النهاية','المدة','السعر','إجراء'],[...db.sessions].reverse().map(s=>[esc(pc(s.pc).name),esc(s.client)||'—',when(s.start),s.end?when(s.end):'—',s.end?clock(used(s)):`<span data-timer="${s.id}"></span>`,s.end?money(cost(s)):`<span data-cost="${s.id}"></span>`,s.end?'منتهية':btn(s.paused?'استئناف':'إيقاف','pause',s.id)+btn('إنهاء','end',s.id)]))},
print(){return btn('تسجيل خدمة','printJob','','main')+table(['الوقت','الخدمة','الكمية','الزبون','المبلغ'],db.tx.filter(t=>t.pages).reverse().map(t=>[when(t.t),esc(t.cat),t.pages,esc(t.client)||'—',money(t.amount)]))},
finance(){const list=db.tx.filter(t=>t.t>=since(period)&&[t.cat,t.note,t.client].join(' ').includes(query)).reverse(),tot=k=>list.filter(t=>t.type==k).reduce((a,t)=>a+t.amount,0);
return btn('إيراد','income','','main')+btn('مصروف','expense')+btn('CSV','csv')+btn('طباعة / PDF','pdf')+`<label>الفترة<select id="period">${[[1,'اليوم'],[7,'الأسبوع'],[30,'الشهر'],[0,'الكل']].map(([v,l])=>`<option value="${v}" ${v==period?'selected':''}>${l}</option>`).join('')}</select></label><label>بحث (ثم Enter)<input id="query" value="${esc(query)}"></label>`+cards([['الإيرادات',money(tot('in'))],['المصاريف',money(tot('out'))],['الصافي',money(tot('in')-tot('out'))]])+table(['الوقت','الصنف','ملاحظة','المبلغ'],list.map(t=>[when(t.t),esc(t.cat),esc(t.note),(t.type=='out'?'− ':'')+money(t.amount)]))},
maint(){return btn('تسجيل عطل','fault','','main')+table(['التاريخ','الجهاز','العطل','الأولوية','التكلفة','الحالة'],[...db.faults].reverse().map(f=>[when(f.t),esc(pc(f.pc).name),esc(f.text),esc(f.level),f.done?money(f.cost):'—',f.done?'أُصلح '+when(f.done):btn('تم الإصلاح','fixed',f.id)]))},
settings(){return btn('معلومات المقهى','info')+btn('إضافة خدمة','price','new')+btn('نسخة احتياطية','backup')+btn('استعادة','restore')+table(['الخدمة','القسم','السعر','ظاهرة',''],db.prices.map(p=>[esc(p.name),catOf(p),money(p.price),p.on?'نعم':'لا',btn('تعديل','price',p.id)]))}};
const tabs={dash:'الرئيسية',pcs:'الحواسيب',sessions:'الجلسات',print:'الخدمات والطباعة',finance:'المالية والتقارير',maint:'الصيانة',settings:'الإعدادات'};
function render(){const h=location.hash.slice(1);$('#brand').textContent=src().info.name;
if(!views[h]){app.innerHTML=site();$('#'+(h||'home'))?.scrollIntoView();return}
if(!auth){const wait=file===undefined||file=='err';app.innerHTML=wait?`<p>${file?'تعذر الاتصال. تحقق من الإنترنت ثم حدّث الصفحة.':'جارٍ التحميل…'}</p>`:`<form id="login" class="glass card" style="max-width:380px;margin:60px auto"><h2>${file?'دخول المسيّر':'الإعداد لأول مرة'}</h2><label>كلمة المرور<input name="pw" type="password" required minlength="${file?1:12}"></label>${file?'':'<label>مفتاح GitHub<input name="token" type="password" required></label>'}<button class="main">دخول</button></form>`;return}
app.innerHTML=`<div class="shell"><aside class="glass side">${Object.entries(tabs).map(([k,v])=>`<a class="${k==h?'on':''}" href="#${k}">${v}</a>`).join('')}${btn('خروج','logout')}</aside><section><h2>${tabs[h]}</h2>${views[h]()}</section></div>`;tick()}
function tick(){for(const s of db.sessions){const a=$(`[data-timer="${s.id}"]`),b=$(`[data-cost="${s.id}"]`);if(a)a.textContent=clock(used(s));if(b)b.textContent=money(cost(s))}}
const add=(type,cat,amount,extra={})=>db.tx.push({t:Date.now(),type,cat,amount:+amount,note:'',...extra});
const pcList=ok=>db.pcs.filter(ok).map(p=>[p.id,p.name]);
function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download=name;a.click()}
const actions={
logout(){location.hash='home';location.reload()},
editPc(id){const p=pc(id);ask('تعديل الحاسوب',[['name','الاسم',p.name],['status','الحالة',p.status,['ok','down','fix'].map(k=>[k,status[k]])],['specs','المواصفات',p.specs],['note','ملاحظات',p.note]],v=>{if(live(p.id)&&v.status!='ok')return toast('أنهِ الجلسة أولاً');Object.assign(p,v);done()})},
start(){const free=pcList(p=>p.status=='ok'&&!live(p.id)),r=db.prices[0].price;if(!free.length)return toast('لا يوجد حاسوب متاح');if(!r)return toast('حدد سعر الساعة في الإعدادات أولاً');ask('جلسة جديدة',[['pc','الحاسوب',free[0][0],free],['client','اسم الزبون (اختياري)']],v=>{db.sessions.push({id:Date.now(),pc:+v.pc,client:v.client.trim(),start:Date.now(),off:0,paused:0,end:0,rate:r});done()})},
pause(id){const s=db.sessions.find(x=>x.id==id);if(s.paused){s.off+=Date.now()-s.paused;s.paused=0}else s.paused=Date.now();done()},
end(id){const s=db.sessions.find(x=>x.id==id);if(!confirm('إنهاء الجلسة؟ المبلغ: '+money(cost(s))))return;if(s.paused){s.off+=Date.now()-s.paused;s.paused=0}s.end=Date.now();add('in','جلسة',cost(s),{note:pc(s.pc).name,client:s.client});done()},
printJob(){const list=db.prices.filter(p=>p.unit=='page'&&p.on&&p.price).map(p=>[p.id,p.name+' - '+money(p.price)]);if(!list.length)return toast('حدد أسعار الصفحات أولاً');ask('تسجيل خدمة',[['s','الخدمة',list[0][0],list],['n','الكمية (صفحات أو قطع)',1,'number'],['client','الزبون (اختياري)']],v=>{const p=db.prices.find(x=>x.id==v.s),n=Math.floor(v.n);if(n<1)return toast('عدد غير صالح');add('in',p.name,n*p.price,{pages:n,client:v.client});done()})},
income(){actions.money('in',['خدمات','أخرى'])},expense(){actions.money('out',['كهرباء','إنترنت','ورق وحبر','كراء','صيانة','أخرى'])},
money(type,c){ask(type=='in'?'إيراد جديد':'مصروف جديد',[['cat','الصنف',c[0],c.map(x=>[x,x])],['amount','المبلغ (دج)','','number'],['note','ملاحظة']],v=>{add(type,v.cat,v.amount,{note:v.note});done()})},
fault(){const l=pcList(()=>true);ask('عطل جديد',[['pc','الحاسوب',1,l],['text','وصف المشكلة'],['level','الأولوية','متوسطة',['عالية','متوسطة','منخفضة'].map(x=>[x,x])]],v=>{if(!v.text.trim())return toast('اكتب وصف المشكلة');if(live(v.pc))return toast('أنهِ الجلسة أولاً');db.faults.push({id:Date.now(),t:Date.now(),pc:+v.pc,text:v.text,level:v.level,done:0,cost:0});pc(v.pc).status='down';done()})},
fixed(id){const f=db.faults.find(x=>x.id==id);ask('إتمام الإصلاح',[['cost','التكلفة (دج)',0,'number']],v=>{f.done=Date.now();f.cost=+v.cost;if(f.cost)add('out','صيانة',f.cost,{note:pc(f.pc).name});if(!db.faults.some(x=>x.pc==f.pc&&!x.done))pc(f.pc).status='ok';done()})},
info(){ask('معلومات المقهى',[['name','الاسم'],['about','التعريف'],['phone','الهاتف وواتساب'],['email','البريد الإلكتروني'],['address','العنوان']].map(([k,l])=>[k,l,db.info[k]??(k=='email'?'aymenamourine1@gmail.com':'')]),v=>{db.info=v;done()})},
price(id){const p=db.prices.find(x=>x.id==id)||{id:Date.now(),name:'',price:0,unit:'page',on:true};ask('الخدمة',[['name','الاسم',p.name],['price','السعر (دج)',p.price,'number'],['group','القسم',catOf(p),CATS.map(c=>[c,c])],['on','ظاهرة للزبائن',p.on?'1':'',[['1','نعم'],['','لا']]]],v=>{if(!v.name.trim())return toast('الاسم مطلوب');Object.assign(p,{group:v.group,name:v.name,price:+v.price,on:!!v.on});if(!db.prices.includes(p))db.prices.push(p);done()})},
csv(){const q=v=>`"${String(v??'').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')}"`;download('report.csv','\ufeff'+[['التاريخ','النوع','الصنف','المبلغ','ملاحظة'],...db.tx.filter(t=>t.t>=since(period)).map(t=>[when(t.t),t.type=='in'?'إيراد':'مصروف',t.cat,t.amount,t.note])].map(r=>r.map(q).join(',')).join('\n'))},
pdf(){print()},
backup(){download('cybercafe-backup.json',JSON.stringify(db))},
restore(){const i=document.createElement('input');i.type='file';i.accept='.json';i.onchange=async()=>{try{const d=JSON.parse(await i.files[0].text());if(!['pcs','prices','sessions','tx','faults'].every(k=>Array.isArray(d[k]))||!d.info)throw 0;if(confirm('سيتم استبدال كل البيانات الحالية. متابعة؟')){db=d;done()}}catch{toast('ملف غير صالح')}};i.click()}};
app.onclick=e=>{const b=e.target.closest('[data-a]');if(b)actions[b.dataset.a](b.dataset.id)};
app.onchange=e=>{if(e.target.id=='period'){period=+e.target.value;render()}if(e.target.id=='query'){query=e.target.value;render()}};
const API='https://api.github.com/repos/aymencodex/cyber/contents/store.json';
const enc=t=>new TextEncoder().encode(t),dec=u=>new TextDecoder().decode(u);
const b64=u=>{let t='';u.forEach(c=>t+=String.fromCharCode(c));return btoa(t)},unb64=t=>Uint8Array.from(atob(t.replace(/\s/g,'')),c=>c.charCodeAt(0));
async function load(){try{const o={cache:'no-store',headers:token?{Authorization:'Bearer '+token}:{}},r=await fetch(API+'?ref=data',o);
if(r.status==404){file=null;return}if(!r.ok)throw 0;const j=await r.json(),c=j.content||(await(await fetch(j.git_url,o)).json()).content;
file=JSON.parse(dec(unb64(c)));sha=j.sha;remote=file.public}catch{file='err'}}
async function derive(pw){const k=await crypto.subtle.importKey('raw',enc(pw),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:6e5,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function flush(){if(busy||!dirty||!key)return;busy=true;dirty=false;try{const iv=crypto.getRandomValues(new Uint8Array(12)),{pass,...data}=db;
const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc(JSON.stringify({db:data,token})));
const body={public:{info:db.info,prices:db.prices.filter(p=>p.on)},salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(ct))};
const r=await fetch(API,{method:'PUT',headers:{Authorization:'Bearer '+token},body:JSON.stringify({message:'update',branch:'data',sha,content:b64(enc(JSON.stringify(body)))})});
if(r.status==409||r.status==422)alert('لم يُحفظ: تغيرت البيانات من جهاز آخر. حدّث الصفحة وأعد العملية.');else{if(!r.ok)throw 0;sha=(await r.json()).content.sha;toast('تم الحفظ على الإنترنت')}}catch{dirty=true;toast('لم يُحفظ بعد! تحقق من الاتصال أو المفتاح')}busy=false}
app.onsubmit=async e=>{e.preventDefault();const f=e.target.elements,pw=f.pw.value,first=f.token?.value.trim();toast('جارٍ الدخول…');await load();if(file=='err')return render();
try{if(file){salt=unb64(file.salt);key=await derive(pw);const p=JSON.parse(dec(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(file.iv)},key,unb64(file.data))));db=p.db;token=p.token}else{if(!first)return render();salt=crypto.getRandomValues(new Uint8Array(16));key=await derive(pw);token=first;dirty=true}auth=true;render();flush()}catch{toast('كلمة المرور خاطئة')}};
setInterval(flush,5000);onbeforeunload=e=>{if(dirty||busy)e.preventDefault()};load().then(()=>{if(!auth)render()});
onhashchange=render;setInterval(tick,1000);render();
