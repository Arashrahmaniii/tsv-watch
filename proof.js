"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function publicURL(value) {
  try {
    const url=new URL(value);
    if(url.protocol==="https:"&&!url.username&&!url.password)return url.href;
  } catch {}
  return "";
}
const anchor = (u,s) => publicURL(u) ? '<a href="'+esc(publicURL(u))+'" target="_blank" rel="noopener noreferrer">'+esc(s)+'</a>' : esc(s);
const utc = t => !t ? "Unavailable" : t.length===10 ? t : t.slice(0,10)+" · "+t.slice(11,16)+" UTC";
const ago = t => (Date.now()-Date.parse(t))/60000;
const decoder = new TextDecoder("utf-8",{fatal:true}), encoder = new TextEncoder();
const digest = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
const b64 = s => Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const evidencePage = document.body.hasAttribute("data-evidence");
const root = evidencePage ? "api/v1/evidence/" : "api/v1/", pin = "e70a0609dfb2caf1e023f979b40b2e5e9d5528c648b0b4dd68df377d46f257d9";
const releases={
  "verify/":{schema:1,minutes:1680,label:"Daily directory",base:""},
  "api/v1/":{schema:"tsv-watch/v1",minutes:40,label:"Operations",base:"api/v1/"},
  "api/v1/evidence/":{schema:"tsv-watch/evidence-1",minutes:720,label:"Reconciliation",base:"api/v1/evidence/"}
};
function validTime(t){
  return typeof t==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(t)
    &&Number.isFinite(ago(t))&&new Date(t).toISOString().slice(0,19)===t.slice(0,19)&&ago(t)>=-5;
}
async function bytes(url, salt) {
  if(!/^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(url)||url.includes(".."))throw Error("Invalid release path");
  const r=await fetch(url+"?v="+salt,{cache:"no-store",mode:"same-origin",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(22000)});
  if(!r.ok)throw Error("No response from "+url);
  return new Uint8Array(await r.arrayBuffer());
}
async function importSigner(pem,expected){
  if(await digest(pem)!==expected)throw Error("Unexpected public key");
  const der=b64(decoder.decode(pem).replace(/-----[^-]+-----|\s/g,""));
  return crypto.subtle.importKey("spki",der,"Ed25519",false,["verify"]);
}
const publisherSite="https://arashrahmaniii.github.io/tsv-watch/";
function officialPage(url){
  return new URL(".",url).href===publisherSite;
}
function publishedHere(manifest,url){
  const p=manifest.publisher;
  return officialPage(url)&&p?.name==="TSD Watch"&&p.site===publisherSite&&
    typeof p.contact==="string"&&/^[\w.+-]+@[\w.-]+$/.test(p.contact);
}
async function checkAuthorization(){
  const origin=publisherSite;
  const originalPin="908b89f53e857610a1b073d2ee85bd65bd5592ea53b75edaa582a764d69052eb";
  const salt=Date.now();
  const [original,cert,sig]=await Promise.all(["original_public_key.pem","cloud-key.json","cloud-key.sig"].map(x=>bytes("verify/"+x,salt)));
  const signer=await importSigner(original,originalPin);
  if(!await crypto.subtle.verify("Ed25519",signer,b64(decoder.decode(sig)),cert))throw Error("Certificate not verified");
  const doc=JSON.parse(decoder.decode(cert));
  if(doc.site!==origin||doc.previous_public_key_sha256!==originalPin||doc.cloud_public_key_sha256!==pin||
     await digest(encoder.encode(doc.cloud_public_key))!==pin)throw Error("Unexpected certificate");
  return {originalPin,certificate:decoder.decode(cert),signature:decoder.decode(sig).trim()};
}
// Use a single certificate check per page. A failed request must be retryable.
let authorizedKey;
function authorizeKey(){
  return authorizedKey??=checkAuthorization().catch(err=>{authorizedKey=undefined;throw err});
}
async function readRelease(folder, files, base=releases[folder]?.base) {
  if(!Object.hasOwn(releases,folder)||base!==releases[folder].base)throw Error("Unknown release");
  if(!globalThis.crypto?.subtle)throw Error("Secure browser and HTTPS required for verification.");
  const salt=Date.now();
  const [pem,raw,sig] = await Promise.all([bytes("verify/public_key.pem",salt),bytes(folder+"manifest.json",salt),
    bytes(folder+"manifest.sig",salt),authorizeKey()]);
  const key=await importSigner(pem,pin);
  if(!await crypto.subtle.verify("Ed25519",key,b64(decoder.decode(sig)),raw))throw Error("Signature not verified");
  const manifest=JSON.parse(decoder.decode(raw));
  if(manifest.schema!==releases[folder].schema||manifest.public_key_sha256!==pin||!validTime(manifest.signed_at)||
     !manifest.files||!Object.keys(manifest.files).length)throw Error("Unexpected signature metadata");
  const verified=new Set();
  async function checked(file) {
    if(!Object.hasOwn(manifest.files,file)||!/^[a-f0-9]{64}$/.test(manifest.files[file]))throw Error("File not listed");
    const data=await bytes(base+file,salt);
    const received=await digest(data);
    if(received!==manifest.files[file])throw Object.assign(Error("File hash mismatch"),{received,size:data.length});
    verified.add(file);
    return data;
  }
  const values=await Promise.all(files.map(async file=>JSON.parse(decoder.decode(await checked(file)))));
  if(folder!=="verify/"&&values.some(x=>x.at!==manifest.signed_at))throw Error("Mixed releases");
  return {values,manifest,checked,manifestHash:await digest(raw),verified,folder,raw:decoder.decode(raw),signature:decoder.decode(sig).trim()};
}
async function loadSigned(files) {
  const info=await readRelease(root,files);
  const {manifest}=info;
  function time(){
    const late=ago(manifest.signed_at)>releases[root].minutes;
    $("trust").textContent=late?"Signed · update overdue":"Signature verified";
    $("trust").classList.toggle("late",late);
    $("asof").textContent=utc(manifest.signed_at);
    if(late) problem("This snapshot is over "+(evidencePage?"12 hours":"40 minutes")+" old. Reload for the latest release and check the source dates before using it.");
  }
  time(); setInterval(time,60000);
  document.addEventListener("visibilitychange",time);
  return info;
}
async function verifiedDownload(name,url,buildHash){
  if(!["tsdwatch_bridge.py","public.openapi.json"].includes(name)||!officialPage(url))
    throw Error("Open the official developer page");
  const release=await readRelease("verify/",[]);
  const meta=release.manifest;
  if(!publishedHere(meta,url)||ago(meta.signed_at)>releases["verify/"].minutes)
    throw Error("Current publisher verification unavailable");
  if(name==="tsdwatch_bridge.py"&&
    (meta.files[name]!==buildHash||meta.files[name]!==meta.files["tsvwatch_bridge.py"]))
    throw Error("Reload to match the latest release");
  const raw=await release.checked(name);
  return {raw,at:meta.signed_at};
}
function problem(message){
  $("error").hidden=false;
  $("error").textContent=message;
}
async function start(files,render){
  for(let i=0;i<2;i++){
    try {const info=await loadSigned(files);await render(info);$("live").hidden=false;return;}
    catch(e){if(i===0)await new Promise(r=>setTimeout(r,1400));}
  }
  $("trust").textContent="Verification unavailable";
  problem("Could not verify the current release. Refresh in a minute or open the signed files in a recent browser with Ed25519 support.");
}
function download(body,type,name){
  const u=URL.createObjectURL(new Blob([body],{type})),a=document.createElement("a");
  a.download=name; a.href=u; a.click(); setTimeout(()=>URL.revokeObjectURL(u),4000);
}
function csvCell(value) {
  let s=String(value??"");
  if(/^[\s\u0000-\u001f]*[=+@-]/.test(s)&&!/^-\d+(\.\d+)?$/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
// Shared by the private import and the authenticated ledger history.
function csvRecords(raw,sep,limit){
  const src=raw.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n");
  const records=[];
  let row=[],cell="",quoted=false,closed=false;
  for(let i=0;i<=src.length;i++){
    const c=src[i]??"\n";
    if(quoted){
      if(c==='"'&&src[i+1]==='"'){cell+='"';i++;}
      else if(c==='"'){quoted=false;closed=true;}
      else cell+=c;
    }else if(c===sep||c==="\n"){
      row.push(cell.trim());cell="";closed=false;
      if(row.length>48)throw Error("Use at most 48 columns.");
      if(c==="\n"){
        if(row.some(Boolean)||row.length>1)records.push(row);
        row=[];
        if(records.length>limit+1)throw Error("Check at most "+limit+" rows at a time.");
      }
    }else if(c==='"'&&!cell&&!closed)quoted=true;
    else if(c==='"'||(closed&&!/[ \t]/.test(c)))throw Error("Check the quotation marks in record "+(records.length+1)+".");
    else if(!closed)cell+=c;
  }
  if(quoted)throw Error("The CSV is missing a closing quote.");
  return records;
}
function csv(rows,filename){
  download("\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n"),"text/csv;charset=utf-8",filename+".csv");
}
// Calendar dates are exchange dates. Never shift them to an investor's time zone.
function marketCalendar(watch){
  const events=new Map();
  for(const event of watch.events){
    if(!["dividend","split"].includes(event.kind))continue;
    const day=event.at,instant=Date.parse(day);
    if(!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(instant)||new Date(instant).toISOString().slice(0,10)!==day||
       !/^[a-z0-9._-]{1,100}$/i.test(event.id)||!publicURL(event.url)||typeof event.ticker!=="string"||!event.ticker.trim())
       throw Error("Incomplete corporate action");
    const previous=events.get(event.id);
    if(previous&&["ticker","kind","at","title","url"].some(key=>previous[key]!==event[key]))throw Error("Conflicting event identifiers");
    events.set(event.id,event);
  }
  const all=[...events.values()].sort((a,b)=>a.at.localeCompare(b.at)||a.ticker.localeCompare(b.ticker)||a.id.localeCompare(b.id));
  return function select(today,days,kind="",scope=null,term=""){
    const start=Date.parse(today);
    const matches=all.filter(e=>{
      const offset=(Date.parse(e.at)-start)/86400000;
      return (!days||(days>0?offset>=0&&offset<days:offset>=days&&offset<0))&&
        (!kind||kind===e.kind)&&(!scope||scope.has(e.ticker))&&e.ticker.includes(term.trim().toUpperCase());
    });
    return days<0?matches.sort((a,b)=>b.at.localeCompare(a.at)):matches;
  };
}
function calendarFile(events,release){
  const clean=s=>String(s).replace(/[\u0000-\u001f\u007f]/g," ").replace(/[\\;,]/g,"\\$&");
  const fold=line=>{
    let result="",n=0;
    for(const c of line){
      const size=encoder.encode(c).length;
      if(n+size>75){result+="\r\n ";n=1;}
      result+=c;n+=size;
    }
    return result;
  };
  const stamp=new Date(release.manifest.signed_at).toISOString().slice(0,19).replace(/[-:]/g,"")+"Z";
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//TSD Watch//Market dates//EN","CALSCALE:GREGORIAN"];
  for(const e of events){
    const summary=clean(e.ticker+" · "+e.title);
    const description=clean("Check the issuer before acting. Market date only. Snapshot "+release.manifest.signed_at+" UTC. Manifest SHA-256 "+release.manifestHash);
    lines.push("BEGIN:VEVENT","UID:"+clean(e.id)+"@tsv-watch.arashrahmaniii.github.io","DTSTAMP:"+stamp,
      "DTSTART;VALUE=DATE:"+e.at.replaceAll("-",""),"TRANSP:TRANSPARENT","SUMMARY:"+summary,
      "DESCRIPTION:"+description,"URL:"+publicURL(e.url),"END:VEVENT");
  }
  return [...lines,"END:VCALENDAR"].map(fold).join("\r\n")+"\r\n";
}
function totals(items){
  $("totals").innerHTML=items.map(([count,label])=>'<div><strong>'+esc(count)+'</strong>'+esc(label)+'</div>').join("");
}
