let root,cur=null,docs=[],timer,busy=Promise.resolve();
const openDirs=new Set([""]);
const fail=e=>alert(e.message||String(e));
function save(){
  const d=cur;if(!d)return;d.text=code.value;clearTimeout(d.t);
  d.t=setTimeout(()=>flush(d),300);
}
function flush(d){
  clearTimeout(d.t);
  return busy=busy.then(async()=>{if(d.text===d.disk||d.gone)return;const t=d.text;await FS.write(d.n,t);d.disk=t}).catch(e=>fail(Error("الحفظ فشل: "+e.message)));
}
function show(d){save();cur=d;code.value=d?d.text:"";code.disabled=!d;tabs();paint();tree()}
async function openFile(n){
  try{let d=docs.find(x=>x.n.path===n.path);
    if(!d){const text=await FS.read(n);docs.push(d={n,text,disk:text})}
    show(d);if(innerWidth<700)$("#explorer").hidden=true}catch(e){fail(e)}
}
function tabs(){
  $("#tabs").replaceChildren(...docs.flatMap(d=>[btn(d.n.name,()=>show(d),d===cur?"on":""),btn("×",async()=>{await flush(d);docs=docs.filter(x=>x!==d);d===cur?(cur=null,show(docs[0])):tabs()})]));
}
let drawing=0;
async function tree(){
  const id=++drawing,rows=[];
  const walk=async(dir,depth)=>{for(const n of await FS.list(dir)){
    const open=openDirs.has(n.path);
    const b=btn((n.dir?(open?"▾ 📁 ":"▸ 📁 "):"📄 ")+n.name,()=>{if(!n.dir)return openFile(n);open?openDirs.delete(n.path):openDirs.add(n.path);tree()},cur?.n.path===n.path?"on":"");
    const row=document.createElement("div");row.style.paddingLeft=depth*14+"px";row.append(b,btn("⋯",()=>menu(n)));
    b.oncontextmenu=e=>{e.preventDefault();menu(n)};
    rows.push(row);if(n.dir&&open)await walk(n,depth+1);
  }};
  try{await walk(root,0);if(id===drawing)$("#tree").replaceChildren(...rows)}catch(e){$("#tree").textContent="تعذر الوصول للمجلد، افتحه من جديد. "+e.message}
}
// close tabs before changing what is on disk, so no late autosave recreates a file
async function change(n,fn){
  try{for(const d of docs.filter(d=>d.n.path===n.path||d.n.path.startsWith(n.path+"/"))){await flush(d);d.gone=true;docs=docs.filter(x=>x!==d);if(d===cur){cur=null;code.value=""}}
    await fn();show(cur||docs[0])}catch(e){fail(e);tree()}
}
async function add(d,isDir){const name=await ask(isDir?"اسم المجلد":"اسم الملف");if(!name)return;try{await FS.create(d,name,isDir);openDirs.add(d.path);tree()}catch(e){fail(e)}}
async function folders(d,a=[d]){for(const c of await FS.list(d))if(c.dir)await folders(c,a);return a}
function menu(n){
  const later=f=>()=>setTimeout(f,50);
  choose(n.name,[...(n.dir?[["ملف جديد",later(()=>add(n,false))],["مجلد جديد",later(()=>add(n,true))]]:[]),
    ["إعادة تسمية",later(async()=>{const v=await ask("الاسم الجديد",n.name);if(!v||v===n.name)return;if(/[\/\\]/.test(v)||v==="."||v==="..")return fail(Error("اسم غير صالح"));change(n,()=>FS.relocate(n,n.p,v))})],
    ["نقل إلى…",later(async()=>{const all=await folders(root);choose("نقل إلى",all.filter(d=>d.path!==n.p.path).map(d=>["/"+d.path,()=>change(n,()=>FS.relocate(n,d,n.name))]))})],
    ["حذف",later(async()=>{if(await dialog("تحذف "+n.name+" نهائيًا؟",[],"احذف"))change(n,()=>FS.remove(n))})]]);
}
async function setRoot(h){
  for(const d of docs)await flush(d);
  docs=[];cur=null;root=node(h.name,true,h);root.path="";$("#rootName").textContent=h.name;show();
}
async function openFolder(){
  try{
    let h;
    if(SAF)h=await SAF.pick();
    else{if(!window.showDirectoryPicker)return fail(Error("المتصفح ده مش بيدعم فتح مجلدات الجهاز. استخدم Chrome أو Edge على الكمبيوتر."));h=await showDirectoryPicker({mode:"readwrite"})}
    await idb("readwrite",s=>s.put(h,"root"));await setRoot(h);
  }catch(e){if(e.name!=="AbortError")fail(e)}
}
async function newFile(name,text){
  try{const names=(await FS.list(root)).map(c=>c.name);let n=name,i=2;while(names.includes(n))n=name.replace(/(\.\w+)?$/,`-${i++}$1`);
    await FS.create(root,n,false);const f=(await FS.list(root)).find(c=>c.name===n);await FS.write(f,text);await openFile(f);tree()}catch(e){fail(e)}
}
async function refresh(){
  for(const d of docs){try{const t=await FS.read(d.n);if(t===d.disk)continue;
    if(d.text===d.disk){d.text=d.disk=t;if(d===cur){code.value=t;paint()}}
    else if(confirm(d.n.name+" اتغيّر من برّه. تحمّل نسخة الجهاز وتسيب تعديلك؟")){d.text=d.disk=t;if(d===cur)code.value=t}else d.disk=t}catch(e){}}
  tree();
}
async function initFiles(){
  let h=await idb("readonly",s=>s.get("root")).catch(()=>null);
  if(h&&!h.uri&&await h.queryPermission?.({mode:"readwrite"})==="prompt"){
    if(!await dialog("تسمح بالوصول لمجلد "+h.name+"؟",[],"اسمح")||await h.requestPermission({mode:"readwrite"})!=="granted")h=null;
  }
  if(!h){h=await navigator.storage.getDirectory();await setRoot(h);$("#rootName").textContent="ملفاتي";
    if(!load("rqmig",0)){for(const [n,t] of Object.entries(st.files)){const f=await h.getFileHandle(n,{create:true});await writeH(f,t)}keep("rqmig",1)}
    tree();
  }else await setRoot(h);
  addEventListener("focus",refresh);setInterval(()=>{if(!document.hidden&&!$("#dlg").open)refresh()},5000);
}
