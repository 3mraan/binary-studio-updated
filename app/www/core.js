// Raqam tables + decoder/highlighter (mirrors raqam.py)
(function(g){
const CODES="01 011 0111 01111 02 021 0211 02111 021111 022 0221 02211 022111 0221111 0222 02221 022211 0222111 02221111 02222 03 031 0311 03111 031111 032".split(" ");
const ARC=CODES.concat("0321 03211 032111 0321111 0322 03221 032211 0322111 03221111".split(" "));
const EN=[..."abcdefghijklmnopqrstuvwxyz"], AR=[..."ابتثجحخدذرزسشصضطظعغفقكلمنهويءإؤأةئى"];
const DEC={},ENC={};
EN.forEach((l,i)=>{DEC[CODES[i]]=l;DEC["#"+CODES[i]]=l.toUpperCase()});
AR.forEach((l,i)=>DEC["$"+ARC[i]]=l);
for(const k in DEC)ENC[DEC[k]]=k;
const KW=new Set("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case".split(" "));
const FN=new Set("print input len range int str float list dict set tuple bool sum min max abs sorted reversed enumerate zip map filter open type isinstance super round any all".split(" "));
const encodeWord=w=>w.replace(/[0-9]+(?:\.[0-9]+)?|[\s\S]/g,c=>/^[0-9]/.test(c)?"|"+c+"|":ENC[c]||c);
// splits source into [rawText, pythonText, kind]
function tokens(src){
  const out=[];let i=0,quote=null,m;
  const at=re=>{re.lastIndex=i;return re.exec(src)};
  const push=(n,py,k)=>{out.push([src.slice(i,i+n),py,k]);i+=n};
  const CODE=/[#$]?0[123]*/y,NUM=/\|([0-9]+(?:\.[0-9]+)?)\|/y;
  const Q={"“":'"',"”":'"',"‘":"'","’":"'"};
  while(i<src.length){
    let c=src[i];const q=Q[c]||c;
    if(!quote&&c==="#"&&src[i+1]!=="0"){let e=src.indexOf("\n",i);if(e<0)e=src.length;push(e-i,src.slice(i,e),"com");continue}
    if(c==="\\"){const n=src[i+1]||"";
      if(n&&"#$|".includes(n))push(2,n,quote?"str":"var");else if(n&&"\\\"'".includes(n))push(2,c+n,"str");else push(1,c,"str");continue}
    if((m=at(CODE))){const l=DEC[m[0]];push(m[0].length,l===undefined?m[0]:l,l===undefined?"err":quote?"str":"word");continue}
    if((m=at(NUM))){push(m[0].length,m[1],quote?"str":"num");continue}
    if(/[0-9]/.test(c)){push(1,c,"err");continue}
    if(q==='"'||q==="'"){
      const triple=src.substr(i,3)===q.repeat(3)?q.repeat(3):null;
      if(!quote){quote=triple||q;push(quote.length,quote,"str");continue}
      if(src.startsWith(quote,i)||(quote.length===1&&q===quote)){const n=quote.length;push(n,quote,"str");quote=null;continue}
    }
    push(1,quote?c:q,quote?"str":c==="_"?"word":"op");
  }
  return out;
}
const decode=s=>tokens(s).map(t=>t[1]).join("");
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;");
function highlight(src){
  const t=tokens(src);let h="",i=0,flip=0;
  while(i<t.length){
    if(t[i][2]==="word"||(t[i][2]==="num"&&false)){
      let j=i,py="";
      while(j<t.length&&(t[j][2]==="word"||t[j][2]==="num")){py+=t[j][1];j++}
      const cls=KW.has(py)?"kw":FN.has(py)?"fn":"var";
      for(;i<j;i++){flip^=1;h+=`<span class="${cls}${flip?"":" alt"}">${esc(t[i][0])}</span>`}
      continue;
    }
    h+=`<span class="${t[i][2]}">${esc(t[i][0])}</span>`;i++;
  }
  return h+"\n";
}
g.Raqam={DEC,ENC,EN,AR,CODES,ARC,KW,FN,tokens,decode,highlight,encodeWord};
if(typeof module!=="undefined")module.exports=g.Raqam;
})(typeof window!=="undefined"?window:globalThis);
