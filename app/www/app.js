const $=s=>document.querySelector(s), code=$("#code"), out=$("#out"), R=Raqam;
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const EXAMPLES={
 "أهلا بالعالم":"022210222111021111022111102222(\"021110202211022110222 0311022202221110221101111\")\n",
 "حلقة":"02102220222111 021111 0211110221111 0222111010221111021102(|10|):\n    022210222111021111022111102222(021111)\n",
 "دالة":"0111102021 022211110222110301022211102(0221111):\n    022211102022220302221110221111 0221111 * 0221111\n\n022210222111021111022111102222(022211110222110301022211102(|7|))\n",
 "إدخال":"02211110102211102 = 0211110221111022210302222(\"$01$02211$03111$031: \")\n022210222111021111022111102222(\"$03221$032$0311$01\", 02211110102211102)\n",
 "تخمين الرقم":"021111022111022210222022211102222 0222111010221111011110222022111\n\n0222111102011102221110202222 = 0222111010221111011110222022111.022211101022111101111021111022111102222(|1|, |20|)\n0311021110211110221102 #0222202221110302:\n    021103020222111102221111 = 021111022111102222(0211110221111022210302222(\"$0211$03111$031111 $022$03$03111 $03111$031111 |1| $0311ـ |20|: \"))\n    021111021 021103020222111102221111 == 0222111102011102221110202222:\n        022210222111021111022111102222(\"$0221111$021!\")\n        011022211102010221\n    022210222111021111022111102222(\"$03221$031$011$022\" 021111021 021103020222111102221111 < 0222111102011102221110202222 02022110222111102 \"$03221$0221111$02221111$022\")\n"};
let st=load("rqs",{files:{"main.rqm":EXAMPLES["أهلا بالعالم"]},open:"main.rqm",theme:"night",fs:15,smart:false});

/* ---------- editor ---------- */
function paint(){
  $("#hl").innerHTML=R.highlight(code.value);
  const n=code.value.split("\n").length, cur=code.value.slice(0,code.selectionStart).split("\n").length;
  $("#gutter").innerHTML=Array.from({length:n},(_,i)=>i+1===cur?`<b>${i+1}</b>`:i+1).join("\n");
  const line=code.value.split("\n")[cur-1];
  $("#line").textContent=R.decode(line);$("#pos").textContent="سطر "+cur;
  if(!$("#side").hidden)$("#py").innerHTML=esc(R.decode(code.value));
  sync();
}
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;");
function sync(){$("#hl").scrollTop=code.scrollTop;$("#hl").scrollLeft=code.scrollLeft;$("#gutter").scrollTop=code.scrollTop}
function insert(text,back=0){
  code.focus({preventScroll:true});
  if(!document.execCommand("insertText",false,text))code.setRangeText(text,code.selectionStart,code.selectionEnd,"end");
  if(back)code.selectionStart=code.selectionEnd=code.selectionEnd-back;
  save();paint();
}
function replaceRange(s,e,t){code.setSelectionRange(s,e);insert(t)}
code.addEventListener("input",()=>{save();paint()});
code.addEventListener("scroll",sync);
document.addEventListener("selectionchange",()=>{if(document.activeElement===code)paint()});
code.addEventListener("keydown",e=>{if(e.key==="Tab"){e.preventDefault();insert("    ")}});

/* ---------- files ---------- */
function btn(label,fn,cls){const b=document.createElement("button");b.textContent=label;b.className=cls||"";b.onclick=fn;return b}
function dialog(title,body,ok="تمام"){
  const d=$("#dlg");$("#dt").textContent=title;$("#db").replaceChildren(...[].concat(body));$("#dok").textContent=ok;d.returnValue="";d.showModal();
  return new Promise(r=>d.onclose=()=>r(d.returnValue==="ok"));
}
function choose(title,items){
  const q=document.createElement("input"),l=document.createElement("div");q.placeholder="اكتب للبحث…";l.className="list";
  const draw=()=>l.replaceChildren(...items.filter(i=>i[0].includes(q.value)).map(([n,f])=>{const b=btn(n,()=>{$("#dlg").close();f()});b.type="button";return b}));
  q.oninput=draw;draw();dialog(title,[q,l],"إغلاق");
}
async function ask(title,value=""){const i=document.createElement("input");i.value=value;i.dir="auto";setTimeout(()=>i.focus(),50);return await dialog(title,i)?i.value:null}
async function exportFile(){
  const share=window.Capacitor?.Plugins?.Share;
  if(share){try{await share.share({title:cur?.n.name,text:code.value})}catch(e){}return}
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([code.value]));a.download=cur?.n.name||"main.rqm";a.click();
}
$("#file").onchange=async e=>{const f=e.target.files[0];if(!f)return;let t=await f.text();newFile(f.name,t);e.target.value=""};

/* ---------- running (web worker so it can be stopped) ---------- */
let worker,ready=false,job=null,t0=0;
function log(text,cls){const last=out.lastChild;if(last&&last.className===(cls||"")){last.textContent+=text}else{const s=document.createElement("span");s.className=cls||"";s.textContent=text;out.append(s)}out.scrollTop=out.scrollHeight}
function status(t,ok){$("#engine").textContent=t;$("#engine").classList.toggle("ready",!!ok)}
function startWorker(){
  if(worker)return;
  ready=false;status("المحرك بيتحمّل…");
  const src=`(${workerMain})(${JSON.stringify(new URL(".",location.href).href)})`;
  worker=new Worker(URL.createObjectURL(new Blob([src],{type:"text/javascript"})));
  worker.onmessage=({data:m})=>{
    if(m.type==="ready"){ready=true;status("جاهز",true)}
    else if(m.type==="fail"){status("فشل التحميل");log(m.text+"\n","e");finish();worker.terminate();worker=null}
    else if(m.type==="out")log(m.text,m.err?"e":"");
    else if(m.type==="input")needInput(m.prompt);
    else if(m.type==="done")finish();
  };
}
function workerMain(base){
  let py,dec=new TextDecoder();
  const boot=async()=>{
    let dir=base+"pyodide/";
    try{importScripts(dir+"pyodide.js")}catch(e){dir="https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";importScripts(dir+"pyodide.js")}
    py=await loadPyodide({indexURL:dir});
    const w=err=>({write:b=>{postMessage({type:"out",text:dec.decode(b,{stream:true}),err});return b.length}});
    py.setStdout(w(false));py.setStderr(w(true));
    py.FS.writeFile("raqam.py",await (await fetch(base+"raqam.py")).text());
    py.runPython(`
import sys, builtins, random, traceback
sys.path.insert(0, ".")
import raqam

class NeedInput(BaseException):
    pass

def run_code(src, answers, seed):
    answers = list(answers)
    random.seed(seed)
    def _input(prompt=""):
        print(prompt, end="")
        if not answers:
            raise NeedInput(str(prompt))
        value = answers.pop(0)
        print(value)
        return value
    builtins.input = _input
    try:
        exec(compile(raqam.decode(src), "main.rqm", "exec"), {"__name__": "__main__"})
    except NeedInput as e:
        return e.args[0]
    except SystemExit:
        pass
    except raqam.RaqamError as e:
        print("خطأ:", e, file=sys.stderr)
    except BaseException as e:
        lines = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == "main.rqm"]
        where = "سطر %d: " % lines[-1] if lines else ""
        print("خطأ " + where + "".join(traceback.format_exception_only(type(e), e)).strip(), file=sys.stderr)
    finally:
        sys.stdout.flush()
        sys.stderr.flush()
`);
  };
  const started=boot().then(()=>postMessage({type:"ready"}),e=>{postMessage({type:"fail",text:String(e)});throw e});
  onmessage=async({data:m})=>{
    await started;
    if(m.type==="encode"){postMessage({type:"encoded",text:py.globals.get("raqam").encode(m.src)});return}
    try{await py.loadPackagesFromImports(py.globals.get("raqam").decode(m.src))}catch(e){}
    const need=py.globals.get("run_code")(m.src,py.toPy(m.answers),m.seed);
    postMessage(need===undefined?{type:"done"}:{type:"input",prompt:need});
  };
}
function exec(){out.textContent="";worker.postMessage({type:"run",src:job.src,answers:job.answers,seed:job.seed})}
function run(){
  if(job)return;save();startWorker();
  job={src:code.value,answers:[],seed:Date.now()%1e9};t0=performance.now();
  $("#run").hidden=true;$("#stop").hidden=false;$("#console").classList.remove("small");$("#time").textContent="بيشتغل…";
  exec();
}
async function needInput(prompt){
  const mine=job, v=await ask(prompt||"input()");
  if(job!==mine)return;
  if(v===null){log("\nاتلغى الإدخال\n","i");finish();return}
  job.answers.push(v);exec(); // replay with the new answer
}
function finish(){if(!job)return;job=null;$("#run").hidden=false;$("#stop").hidden=true;$("#time").textContent=((performance.now()-t0)/1000).toFixed(2)+"s"}
function stop(){if(!job)return;if($("#dlg").open)$("#dlg").close();finish();worker.terminate();worker=null;log("\nاتوقف\n","i");startWorker()}

/* ---------- commands ---------- */
const themes={night:"ليلي",light:"فاتح",matrix:"ماتريكس",sunset:"غروب"};
function applyLook(){document.documentElement.dataset.theme=st.theme;document.documentElement.style.setProperty("--fs",st.fs+"px");keep("rqs",st);paint()}
function findNext(){const q=$("#fq").value;if(!q)return;let i=code.value.indexOf(q,code.selectionEnd);if(i<0)i=code.value.indexOf(q);if(i>=0){code.focus();code.setSelectionRange(i,i+q.length);const l=code.value.slice(0,i).split("\n").length;code.scrollTop=(l-3)*st.fs*1.6;paint()}}
function reference(){
  const t=document.createElement("div");t.className="list";
  t.innerHTML="<table>"+[...R.EN.map((l,i)=>[l,R.CODES[i]]),...R.AR.map((l,i)=>[l,"$"+R.ARC[i]])].map(([l,c])=>`<tr><td>${l}</td><td>${c}</td></tr>`).join("")+"</table><p>Capital: #code — Digits: |5|</p>";
  dialog("جدول الأكواد",t,"إغلاق");
}
const CMD={
  run,stop,
  python(){$("#side").hidden=!$("#side").hidden;paint()},
  clear(){out.textContent="";$("#time").textContent=""},
  toggleConsole(){$("#console").classList.toggle("small")},
  find(){$("#find").hidden=!$("#find").hidden;if(!$("#find").hidden)$("#fq").focus()},
  next:findNext,
  replaceAll(){const q=$("#fq").value;if(q){replaceRange(0,code.value.length,code.value.split(q).join($("#fr").value))}},
  explorer(){$("#explorer").hidden=!$("#explorer").hidden},openFolder,newRootFile(){add(root,false)},newRootDir(){add(root,true)},
  palette(){choose("الأوامر",[
    ["▶ تشغيل",run],["ملف جديد",()=>newFile("file.rqm","")],["فتح ملف (.rqm أو .py)",()=>$("#file").click()],["تصدير / مشاركة",exportFile],
    ["بحث واستبدال",CMD.find],["معاينة بايثون",CMD.python],["جدول الأكواد",reference],
    ["فتح مجلد من الجهاز",openFolder],
    ["تكبير الخط",()=>{st.fs=Math.min(26,st.fs+1);applyLook()}],["تصغير الخط",()=>{st.fs=Math.max(11,st.fs-1);applyLook()}],
    ...Object.entries(themes).map(([k,v])=>["ثيم: "+v,()=>{st.theme=k;applyLook()}]),
    ...Object.entries(EXAMPLES).map(([k,v])=>["مثال: "+k,()=>newFile("example.rqm",v)])])},
};
document.addEventListener("click",e=>{const c=e.target.closest("[data-cmd]");if(c)CMD[c.dataset.cmd]()});
document.addEventListener("keydown",e=>{const k=e.key.toLowerCase(),m=e.ctrlKey||e.metaKey;
  if(e.key==="F5"||(m&&e.key==="Enter")){e.preventDefault();run()}
  else if(m&&k==="k"){e.preventDefault();CMD.palette()}
  else if(m&&k==="f"){e.preventDefault();CMD.find()}
  else if(m&&k==="s"){e.preventDefault();exportFile()}
},true);

applyLook();startWorker();initFiles().catch(fail);
