"use strict";
const downloads=document.querySelectorAll("[data-download]");
function downloadNote(message){
  for(const node of document.querySelectorAll(".download-note"))node.textContent=message;
}
if(!officialPage(location.href)){
  downloadNote("Open "+publisherSite+"developers.html to verify downloads.");
}else for(const button of downloads){
  button.disabled=false;
  button.onclick=async()=>{
    const name=button.dataset.download;
    for(const b of downloads)b.disabled=true;
    downloadNote("Checking the signature, release time and exact file…");
    try{
      const {raw,at}=await verifiedDownload(name,location.href,$("fingerprint").textContent);
      download(raw,"application/octet-stream",name);
      downloadNote(name+" verified against the release signed "+utc(at)+". Review before use.");
    }catch{
      downloadNote("Download stopped. Could not verify a current signed copy. Reload and check the Trust center.");
    }finally{
      for(const b of downloads)b.disabled=false;
    }
  };
}
const pick=$("dataset"), run=$("load"), output=$("preview"), result=$("result");
function selection(){
  const path=pick.value;
  const folder=path.startsWith("api/v1/evidence/")?"api/v1/evidence/":path.startsWith("api/v1/")?"api/v1/":"verify/";
  return {path, folder, file:path.slice(releases[folder].base.length)};
}
function reset(){
  const {path,folder}=selection();
  $("raw").href=path;
  $("manifest").href=folder+"manifest.json";
  $("manifest").hidden=output.hidden=true;
  output.textContent="";
  result.textContent="Choose Verify and preview to load the public file.";
  result.className="";
  $("command").textContent="curl -fsS "+new URL(path,location.href).href;
}
pick.onchange=reset;
run.onclick=async()=>{
  reset();
  const {folder,file}=selection();
  pick.disabled=run.disabled=true;
  result.textContent="Checking signature and file digest…";
  try{
    const {manifest,values:[doc]}=await readRelease(folder,[file]);
    const key=["findings","items","splits","events"].find(k=>Array.isArray(doc[k]));
    let sample=doc;
    if(key)sample={at:doc.at||doc.as_of||doc.split_date,total:doc[key].length,[key]:doc[key].slice(0,2)};
    if(doc.days)sample={...doc,days:Object.fromEntries(Object.entries(doc.days).slice(-1))};
    const overdue=ago(manifest.signed_at)>releases[folder].minutes;
    const gaps=doc.failed_sources||doc.items?.filter(s=>s.status==="failed").length||0;
    const warnings=[overdue?"Update overdue":"",doc.retained?"Retained data":"",gaps?gaps+" failed sources":""].filter(Boolean);
    result.textContent=["Signature and digest verified",utc(manifest.signed_at),...warnings,
      key?"First two records at most":doc.days?"Most recent day only":"Complete response"].join(" · ");
    result.classList.toggle("warn",!!warnings.length);
    output.textContent=JSON.stringify(sample,null,2);
    output.hidden=$("manifest").hidden=false;
  }catch{
    result.className="warn";
    result.textContent="Verification unavailable. Check your connection and retry with a recent browser that supports Ed25519.";
  }finally{pick.disabled=run.disabled=false}
};
for(const button of document.querySelectorAll("[data-copy]")){
  button.onclick=async()=>{
    const source=$(button.dataset.copy);
    try{await navigator.clipboard.writeText(source.textContent);button.textContent="Copied"}
    catch{const range=document.createRange();range.selectNodeContents(source);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);button.textContent="Selected"}
    setTimeout(()=>button.textContent="Copy",1800);
  };
}
reset();
