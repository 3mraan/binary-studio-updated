// Two backends: File System Access handles (web/desktop/internal OPFS) and Android SAF
const SAF=window.Capacitor?.isNativePlatform?.()?Capacitor.Plugins.Folder:null;
const node=(name,dir,h,p)=>({name,dir,h,p,path:p?(p.path?p.path+"/":"")+name:""});
const saf=(op,a)=>SAF.run({op,...a});
const writeH=async(h,data)=>{const w=await h.createWritable();await w.write(data);await w.close()};
async function copyH(n,to,name){
  if(!n.dir)return writeH(await to.getFileHandle(name,{create:true}),await n.h.getFile());
  const d=await to.getDirectoryHandle(name,{create:true});
  for(const c of await FS.list(n))await copyH(c,d,c.name);
}
const FS={
  async list(n){
    let a=[];
    if(n.h.uri)a=(await saf("list",{uri:n.h.uri})).items.map(i=>node(i.name,i.dir,{uri:i.uri},n));
    else for await(const [k,h] of n.h.entries())a.push(node(k,h.kind==="directory",h,n));
    return a.sort((x,y)=>y.dir-x.dir||x.name.localeCompare(y.name));
  },
  async read(n){
    const t=n.h.uri?(await saf("read",{uri:n.h.uri})).text:await(await n.h.getFile()).text();
    if(/[\0\uFFFD]/.test(t))throw Error("ملف غير نصي، مش هيتفتح علشان مايتلفش");
    return t;
  },
  write:(n,text)=>n.h.uri?saf("write",{uri:n.h.uri,text}):writeH(n.h,text),
  async create(d,name,dir){
    if(!name||/[\/\\]/.test(name)||name==="."||name==="..")throw Error("اسم غير صالح");
    if((await FS.list(d)).some(c=>c.name===name))throw Error("الاسم موجود بالفعل");
    if(d.h.uri)return saf("create",{uri:d.h.uri,name,dir});
    await d.h[dir?"getDirectoryHandle":"getFileHandle"](name,{create:true});
  },
  remove:n=>n.h.uri?saf("remove",{uri:n.h.uri}):n.p.h.removeEntry(n.name,{recursive:true}),
  async relocate(n,to,name){
    if(to.path===n.path||to.path.startsWith(n.path+"/"))throw Error("مينفعش تنقل مجلد جوه نفسه");
    if((await FS.list(to)).some(c=>c.name===name))throw Error("الاسم موجود بالفعل");
    if(n.h.uri)return to.path===n.p.path?saf("rename",{uri:n.h.uri,name}):saf("move",{uri:n.h.uri,from:n.p.h.uri,to:to.h.uri});
    await copyH(n,to.h,name);await FS.remove(n); // original removed only after a full copy
  }
};
function idb(mode,fn){return new Promise((ok,no)=>{const r=indexedDB.open("rqfs");r.onupgradeneeded=()=>r.result.createObjectStore("k");r.onerror=()=>no(r.error);r.onsuccess=()=>{const q=fn(r.result.transaction("k",mode).objectStore("k"));q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)}})}
