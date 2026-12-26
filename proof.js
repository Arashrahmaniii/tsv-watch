"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const anchor = (u,s) => /^https:\/\//.test(u) ? '<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(s)+' ↗</a>' : esc(s);
const utc = t => t ? t.slice(0,10)+" · "+t.slice(11,16)+" UTC" : "Unavailable";
const ago = t => (Date.now()-Date.parse(t))/60000;
const decoder = new TextDecoder(), encoder = new TextEncoder();
const digest = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
const b64 = s => Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const evidencePage = document.body.hasAttribute("data-evidence");
const root = evidencePage ? "api/v1/evidence/" : "api/v1/", pin = "e70a0609dfb2caf1e023f979b40b2e5e9d5528c648b0b4dd68df377d46f257d9";
async function bytes(url, salt) {
  const r=await fetch(url+"?v="+salt,{cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(22000)});
  if(!r.ok)throw Error("No response from "+url);
  return new Uint8Array(await r.arrayBuffer());
}
async function loadSigned(files) {
  if(!globalThis.crypto?.subtle)throw Error("Secure browser and HTTPS required for verification.");
  const salt=Date.now();
  const [pem,raw,sig] = await Promise.all(["verify/public_key.pem",root+"manifest.json",root+"manifest.sig"].map(x=>bytes(x,salt)));
  if(await digest(pem)!==pin)throw Error("Unexpected public key");
  const der=b64(decoder.decode(pem).replace(/-----[^-]+-----|\s/g,""));
  const key=await crypto.subtle.importKey("spki",der,"Ed25519",false,["verify"]);
  if(!await crypto.subtle.verify("Ed25519",key,b64(decoder.decode(sig)),raw))throw Error("Signature not verified");
  const manifest=JSON.parse(decoder.decode(raw));
  if(manifest.public_key_sha256!==pin||!Number.isFinite(ago(manifest.signed_at))||ago(manifest.signed_at)<-5)throw Error("Unexpected signature metadata");
  async function checked(file) {
    if(!manifest.files[file]) throw Error("File not listed");
    const data=await bytes(root+file,salt);
    if(await digest(data)!==manifest.files[file])throw Error("File changed, please refresh");
    return data;
  }
  const values=await Promise.all(files.map(async file=>JSON.parse(decoder.decode(await checked(file)))));
  if(values.some(x=>x.at!==manifest.signed_at))throw Error("Mixed releases");
  function time(){
    const late=ago(manifest.signed_at)>(evidencePage?720:90);
    $("trust").textContent=late?"Signed · update overdue":"Signature verified";
    $("trust").classList.toggle("late",late);
    $("asof").textContent=utc(manifest.signed_at);
    if(late) problem("This snapshot is over "+(evidencePage?"12 hours":"90 minutes")+" old. Reload for the latest release and review the publication history before relying on it.");
  }
  time(); setInterval(time,60000);
  document.addEventListener("visibilitychange",time);
  return {values,manifest,checked};
}
function problem(message){
  $("error").hidden=false;
  $("error").textContent=message;
}
async function start(files,render){
  for(let i=0;i<2;i++){
    try {const info=await loadSigned(files);render(info);$("live").hidden=false;return;}
    catch(e){if(i===0)await new Promise(r=>setTimeout(r,1400));}
  }
  $("trust").textContent="Verification unavailable";
  problem("Could not verify the current release. Refresh in a minute or open the signed files in a recent browser with Ed25519 support.");
}
function download(body,type,name){
  const u=URL.createObjectURL(new Blob([body],{type})),a=document.createElement("a");
  a.download=name; a.href=u; a.click(); setTimeout(()=>URL.revokeObjectURL(u),4000);
}
function csv(rows,filename){
  const cell=value=>{
    let s=String(value??"");
    if(/^\s*[=+@-]/.test(s)&&!/^-\d+(\.\d+)?$/.test(s))s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  };
  download("\uFEFF"+rows.map(row=>row.map(cell).join(",")).join("\r\n"),"text/csv;charset=utf-8",filename+".csv");
}
function totals(items){
  $("totals").innerHTML=items.map(([count,label])=>'<div><strong>'+esc(count)+'</strong>'+esc(label)+'</div>').join("");
}
