"use strict";
async function matchPublicFile(file,results){
  if(!file.size||file.size>32*1024*1024)throw Error("Choose a file up to 32 MB.");
  const hash=await digest(await file.arrayBuffer());
  for(const release of results){
    if(!release)continue;
    const {manifest,folder}=release;
    const paths=Object.keys(manifest.files).filter(name=>manifest.files[name]===hash);
    if(paths.length){
      const late=ago(manifest.signed_at)>releases[folder].minutes;
      return {warning:late,message:"Exact match · "+paths.map(p=>releases[folder].base+p).join(" or ")+
        " · "+utc(manifest.signed_at)+(late?" · Release overdue. Check for updates.":"")};
    }
  }
  return {warning:true,message:results.includes(null)||!results.length?"No match in the available releases. Some checks are incomplete.":
    "No match in the current manifests. The file could be older, modified or unlisted. Verify its source before use."};
}
function dailyStatus(ops,daily){
  if(!ops||!daily)return "Could not verify both the hourly and daily releases.";
  if(daily.values[0].retained)return "The daily directory contains retained data. Check source dates before use.";
  const snapshot=ops.values[0];
  if(!ops.manifest.daily_hash||ops.manifest.daily_hash!==snapshot.daily_hash)
    return "Could not confirm which daily release Operations used.";
  if(snapshot.daily_fresh!==true)return "Operations did not confirm a fresh daily input.";
  if(ops.manifest.daily_hash===daily.manifestHash)return "";
  if(Date.parse(ops.manifest.signed_at)<Date.parse(daily.manifest.signed_at))
    return "The daily directory was updated after the hourly report. Check again after the next hourly release.";
  return "Operations used a different daily release. Recheck before combining these files.";
}
function trustCenter(){
  const panel=$("trust-center"),summary=$("trust-message"),again=$("check-again"),full=$("check-files"),report=$("receipt");
  const specs=[
    ["api/v1/",["snapshot.json","status.json"]],
    ["verify/",["watch.json"]],
    ["api/v1/evidence/",["health.json","sources.json"]]
  ];
  let busy=false,loaded=false,results=[],authorization,checkedAt,fullCheck;
  const local=$("local-proof"),note=$("proof-result"),contact=$("publisher-status");
  local.onchange=async()=>{
    const file=local.files[0],current=results;
    if(!file)return;
    local.disabled=true;
    note.textContent="Checking the file on this device…";
    try{
      const match=await matchPublicFile(file,current);
      if(current===results){
        note.textContent=match.message;
        note.classList.toggle("caution",match.warning);
      }
    }catch{
      note.textContent="Could not check this file. Choose a nonempty public file up to 32 MB.";
      note.classList.add("caution");
    }finally{
      local.value="";
      local.disabled=busy||!officialPage(location.href);
    }
  };
  function draw(){
    const [ops,daily]=results, cards=$("release-cards");
    const current=daily&&publishedHere(daily.manifest,location.href)&&
      ago(daily.manifest.signed_at)<=releases["verify/"].minutes;
    contact.classList.toggle("caution",!current);
    contact.textContent=current?"Signed contact · "+daily.manifest.publisher.contact:
      "Contact unverified. Open "+publisherSite+" and check the current daily release before paying.";
    cards.innerHTML=specs.map(([folder],i)=>{
      const release=results[i],rule=releases[folder];
      const head=`<h3>${esc(rule.label)}</h3>`;
      const links=`<a href="${folder}manifest.json">Manifest</a> · <a href="${folder}manifest.sig">Signature</a>`;
      if(!release)return `<section>${head}<span class="badge warn">Check incomplete</span><p>Cannot verify the signature or required data. Retry after publication.</p>${links}</section>`;
      const {manifest,verified,values:[first,second]}=release;
      const age=ago(manifest.signed_at);
      const late=age>rule.minutes||age< -5;
      const ageText=Math.max(0,Math.floor(age));
      const gap=i===0?Object.values(first.sources).filter(s=>s.status!=="fresh").length:
        i===1?Number(Boolean(first.retained)):second.items.filter(s=>s.status==="failed").length;
      const note=i===0?`${gap} upstream feeds delayed or missing. Releases in ${second.hours_with_run} of ${second.elapsed_hours} measured hours.`:
        i===1?`${Object.keys(first.companies).length.toLocaleString("en-US")} securities · ${gap?"retained directory":"directory refreshed"}. Individual source dates vary.`:
        `${gap} of ${second.items.filter(s=>s.status!=="archived").length} active source routes failed. ${first.archived_sources||0} archived. ${first.assets} products in scope.`;
      const budget=rule.minutes>=60?rule.minutes/60+" h":rule.minutes+" min";
      return `<section>${head}<div class="actions"><span class="badge">Signature verified</span><span class="badge ${late?"warn":""}">${age< -5?"Check clock":late?"Overdue":"Within window"}</span></div>
       <p>${utc(manifest.signed_at)}<small>${Math.floor(ageText/60)} h ${ageText%60} min old · limit ${budget}</small></p>
       <p class="${gap?"caution":""}">${esc(note)}</p>
       <b>${verified.size} / ${Object.keys(manifest.files).length} file hashes checked</b>
       <details><summary>Manifest SHA-256</summary><code>${release.manifestHash}</code></details>${links}</section>`;
    }).join("");
    const warning=dailyStatus(ops,daily);
    summary.classList.toggle("caution",!!warning||!authorization||results.includes(null)||fullCheck?.failed.length>0);
    summary.textContent=(warning||"Operations used this daily release.")+" "+
      (!authorization?"Key authorization could not be verified. ":"")+
      (fullCheck?(fullCheck.failed.length?"Verification incomplete. "+fullCheck.failed.map(f=>f.path+" ("+f.reason+")").join(", ")+". Recheck after publication.":"Every listed file matched the signed manifests."):
       "The initial check covers selected files. Verify all files to include history and exports.");
  }
  function toggle(value){
    busy=value;again.disabled=busy;report.disabled=busy||!loaded;full.disabled=busy||!loaded||results.includes(null);
    local.disabled=busy||!officialPage(location.href)||!results.some(Boolean);
  }
  async function check(){
    if(busy)return;
    if(local.files.length)return;
    toggle(true);fullCheck=null;summary.textContent="Checking the three releases…";
    note.textContent="";contact.textContent="Checking the signed publisher record…";
    $("release-cards").replaceChildren();$("rotation").textContent="Checking authorization…";
    const outcome=await Promise.allSettled([checkAuthorization(),...specs.map(([folder,files])=>readRelease(folder,files))]);
    authorization=outcome.shift().value||null;
    $("rotation").textContent=authorization?"The pinned original key signed the current key certificate for this site.":"Key transition could not be verified. Check the original certificate separately.";
    $("rotation").classList.toggle("caution",!authorization);
    results=outcome.map(v=>v.value||null);
    checkedAt=new Date().toISOString();loaded=true;draw();toggle(false);
  }
  full.onclick=async()=>{
    if(busy||results.includes(null))return;
    toggle(true);
    const queue=results.flatMap(r=>Object.keys(r.manifest.files).map(file=>[r,file]));
    const failed=[],total=queue.length;
    let done=0;
    summary.textContent="Verifying all listed files…";
    async function worker(){
      while(queue.length){
        const [r,file]=queue.shift();
        try{await r.checked(file);}
        catch(error){r.verified.delete(file);failed.push({path:releases[r.folder].base+file,
          expected_sha256:r.manifest.files[file],received_sha256:error.received||null,received_bytes:error.size??null,
          reason:error.message==="File hash mismatch"?"bytes differ from the signed file":"could not read file"});}
        summary.textContent=`Checked ${++done} of ${total} files…`;
      }
    }
    await Promise.all([worker(),worker(),worker()]);
    fullCheck={finished_at:new Date().toISOString(),failed};draw();toggle(false);
  };
  report.onclick=()=>{
    const receipt={schema:"tsv-watch/browser-verification-1",checked_at:checkedAt,exported_at:new Date().toISOString(),
      signing_key_sha256:pin,authorization,fullCheck,releases:specs.map(([folder],i)=>{
        const r=results[i];
        if(!r)return {folder,verified:false};
        return {folder,signed_at:r.manifest.signed_at,manifest_sha256:r.manifestHash,manifest_text:r.raw,
          signature:r.signature,checked_files:[...r.verified].sort(),age_limit_minutes:releases[folder].minutes};
      })};
    download(JSON.stringify(receipt,null,2),"application/json","tsd-watch-verification-"+checkedAt.slice(0,10)+".json");
  };
  again.onclick=check;
  panel.ontoggle=()=>{if(panel.open&&!loaded)check();};
  function route(){if(location.hash==="#trust-center"){panel.open=true;panel.scrollIntoView();}}
  addEventListener("hashchange",route);route();
  setInterval(()=>{
    if(!loaded||!panel.open||busy||document.hidden)return;
    const expanded=[...$("release-cards").querySelectorAll("details")].map(x=>x.open);
    if($("release-cards").contains(document.activeElement))return;
    draw();$("release-cards").querySelectorAll("details").forEach((el,i)=>el.open=expanded[i]);
  },60000);
}
trustCenter();
start(["snapshot.json","changes.json"],({values:[data,history],manifest,checked,manifestHash})=>{
  if(data.daily_hash!==manifest.daily_hash||data.active!==data.findings.length)throw Error("Inconsistent operations release");
  $("gaps").onclick=async()=>{
    try {download(await checked("nasdaq-gaps.csv"),"text/csv;charset=utf-8","tsd-watch-nasdaq-gaps.csv");}
    catch {problem("Could not verify the volume gaps. Refresh for the latest signed files.");}
  };
  const labels={network:"Network",halt:"Halt",pause:"Pause flag",split:"Split",difference:"Provider difference",notice:"Notice",objection:"Objection",filing:"Filing",dividend:"Dividend"};
  const sources=Object.values(data.sources), names=Object.keys(labels);
  let tab="active",page=0,list=null,view=[],size=15;
  const decisions=new Map(),states=["Escalate","Pending","Reviewed"],timeline=new Map();
  for(const event of history.events){
    if(!event.finding_id)continue;
    if(!timeline.has(event.finding_id))timeline.set(event.finding_id,[]);
    timeline.get(event.finding_id).push(event);
  }
  const decision=x=>decisions.get(x.id)?.state||"Pending";
  function stages(){
    const active=tab==="active",selector=$("stage");
    selector.replaceChildren(new Option(active?"All decisions":"All transitions",""));
    const choices=active?states:[...new Set(history.events.map(e=>e.transition))].sort();
    for(const state of choices)selector.add(new Option(state.replaceAll("_"," "),state));
    $("order").options[0].disabled=!active;
    $("order").value=active?"priority":"recent";
  }
  async function checkCoverage(){
    const target=$("coverage"),request=list;
    target.hidden=!request;target.replaceChildren();if(!request)return;
    target.textContent="Comparing the list with the signed directory…";
    try {
      const daily=await readRelease("verify/",["watch.json"]);
      if(list!==request)return;
      const watch=daily.values[0],known=request.symbols.filter(t=>Object.hasOwn(watch.companies,t));
      const missing=request.symbols.filter(t=>!known.includes(t));
      const flagged=new Set(data.findings.map(x=>x.ticker));
      const quiet=known.filter(t=>!flagged.has(t));
      const aligned=daily.manifestHash===data.daily_hash&&data.daily_fresh&&!watch.retained&&ago(daily.manifest.signed_at)<=1680;
      target.textContent=`${known.length} of ${request.symbols.length} directory matches · ${quiet.length} matched without an open check. ${missing.length?"Unmatched symbols — "+missing.join(", ")+". ":""}${aligned?"":"Directory overdue, retained or different from the operations input. "}Missing checks do not imply clearance.`;
    }catch{if(list===request)target.textContent="Directory coverage could not be verified. No matching checks can also mean missing data.";}
  }
  stages();
  for(const name of names)$("type").add(new Option(labels[name],name));
  const status=s=>'<span class="badge '+(s.status==="fresh"?"":"warn")+'">'+esc(s.name)+' · '+esc(s.status==="fresh"?"read":s.status)+'</span>';
  $("health").innerHTML=sources.map(status).join("")+status({name:"Daily checks",status:data.daily_fresh?"fresh":"overdue"});
  $("times").innerHTML=sources.map(s=>'<p>'+anchor(s.url,s.name)+' · '+utc(s.observed_at)+' · '+(s.status==="unavailable"?"no reading":s.tickers+" matched")+'</p>').join("")+'<p>Daily release · '+utc(data.daily_at)+'</p>';
  $("checksum").textContent="Daily manifest SHA-256 · "+data.daily_hash;
  for(const key of Object.keys(manifest.files).filter(f=>/^history\/\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse())$("date").add(new Option(key.slice(8,18),key));
  $("day").onclick=async()=>{
    const file=$("date").value;
    try{download(await checked(file),"application/json","tsd-watch-"+file.slice(8));}
    catch {problem("That file could not be verified. Reload the page for the latest signed index.");}
  };
  if(location.hash==="#archive"){$("archive").open=true;setTimeout(()=>$("archive").scrollIntoView(),0);}
  function render(){
    const term=$("q").value.toLowerCase().trim(), type=$("type").value, active=tab==="active";
    const stage=$("stage").value,order=$("order").value,hours=Number($("period").value);
    const stamp=x=>Date.parse(active?x.first_seen:x.at);
    const cutoff=Date.parse(data.at)-hours*3600000;
    const includes=x=>!list||list.symbols.includes(x.ticker);
    const open=data.findings.filter(includes);
    const count=k=>open.filter(x=>x.kind===k).length;
    totals([[open.length,"Open checks"],[new Set(open.map(r=>r.ticker)).size,"Tickers flagged"],[count("network")+count("split"),"Network or split checks"],[data.sources.nasdaq.status==="unavailable"?"—":count("halt"),"Underlying halts"]]);
    $("scope").textContent=list?list.name:"All securities";
    $("subtitle").textContent=(list?list.symbols.length+" symbols in this tab · ":"")+(active?"Review open checks against the linked sources.":"Up to 30 days of changes. Older days are in the archive.");
    $("active").setAttribute("aria-pressed",active);$("history").setAttribute("aria-pressed",!active);
    view=(active?open:history.events.filter(includes)).filter(x=>(!type||x.kind===type)&&
      (!stage||(active?decision(x):x.transition)===stage)&&(!hours||(stamp(x)>=cutoff&&stamp(x)<=Date.parse(data.at)))&&
      [x.ticker,x.title,x.kind,x.transition,x.id,x.finding_id].join(" ").toLowerCase().includes(term));
    view.sort((a,b)=>(order==="priority"&&active?states.indexOf(decision(a))-states.indexOf(decision(b)):0)||
      (order==="ticker"?a.ticker.localeCompare(b.ticker):0)||stamp(b)-stamp(a)||a.id.localeCompare(b.id));
    $("review-count").textContent=active?states.map(s=>open.filter(x=>decision(x)===s).length+" "+(s==="Escalate"?"escalated":s.toLowerCase())).join(" · "):"Times use the signed publication window";
    page=Math.min(page,Math.max(0,Math.ceil(view.length/size)-1));
    $("counter").textContent=view.length+" "+(active?"check":"event")+(view.length===1?"":"s")+" in view";
    $("csv").disabled=!view.length;
    const lo=page*size,hi=Math.min(lo+size,view.length);
    $("items").innerHTML=view.slice(lo,hi).map(x=>{
      const refs=x.sources.map(u=>{try{return anchor(u,new URL(u).hostname.replace(/^www\./,""));}catch{return "";}}).join(" · ");
      const events=timeline.get(active?x.id:x.finding_id)||[];
      const trail=`<details class="trail"><summary>History · ${events.length} ${events.length===1?"change":"changes"}</summary>
       <p>First seen ${esc(utc(x.first_seen))}</p><code>${esc(x.id)}</code>
       ${events.slice(0,10).map(e=>`<p>${esc(utc(e.at))} · ${esc(e.transition.replaceAll("_"," "))}</p>`).join("")||"<p>No linked changes in this window.</p>"}
       ${events.length>10?'<p>Latest 10 shown. Search the finding ID in change history for all entries.</p>':""}</details>`;
      const control=active?`<select aria-label="Review decision for ${esc(x.ticker)}" data-case="${esc(x.id)}">${states.map(s=>`<option ${decision(x)===s?"selected":""}>${s}</option>`).join("")}</select><span class="print-state">${decision(x)}</span>`:"";
      return `<article><div><b>${anchor(x.url,x.ticker)}</b><small>${esc(labels[x.kind]||x.kind)}</small></div>
        <div><strong>${esc(x.title)}</strong><p>${esc(x.review||"Review the source for this publication.")}</p><div class="refs">${refs}</div>${trail}</div>
        <div class="when"><span class="badge ${x.fresh?"":"warn"}">${esc(active?(x.fresh?"Observed":"Retained"):x.transition.replaceAll("_"," "))}</span>
        <small>${esc(utc(active?x.observed_at:x.at))}</small>${control}</div></article>`;
    }).join("")||'<p class="empty">No matching '+(active?"checks":"events")+'. Verify coverage in the <a href="./#monitor">directory</a> before drawing conclusions.</p>';
    $("range").textContent=view.length?(lo+1)+"–"+hi+" of "+view.length:"";
    $("back").disabled=page===0;$("next").disabled=hi>=view.length;
  }
  function reset(){$("type").value=$("q").value="";$("period").value="0";stages();page=0;render();}
  $("items").onchange=event=>{
    const target=event.target.closest("[data-case]");
    if(!target||!states.includes(target.value))return;
    const id=target.dataset.case,index=[...$("items").querySelectorAll("[data-case]")].indexOf(target);
    decisions.set(id,{state:target.value,at:new Date().toISOString()});render();
    const fields=[...$("items").querySelectorAll("[data-case]")];
    (fields.find(el=>el.dataset.case===id)||fields[index]||fields.at(-1)||$("stage")).focus({preventScroll:true});
  };
  for(const id of ["q","type","period","order","stage"])$(id).oninput=()=>{page=0;render();};
  for(const id of ["active","history"])$(id).onclick=()=>{tab=id;reset();};
  for(const id of ["back","next"])$(id).onclick=()=>{page+=id==="back"?-1:1;render();$("counter").scrollIntoView();};
  $("reset").onclick=reset;
  $("csv").onclick=()=>{
    const fields=["ticker","kind","title","transition","at","observed_at","first_seen","fresh","id","review","url","sources"];
    const columns=[...fields,"finding_id","local_decision","decision_utc","signed_utc","manifest_sha256","release_overdue"];
    csv([columns,...view.map(r=>[...fields.map(k=>k==="sources"?r.sources.join(" | "):r[k]),r.finding_id||r.id,
      tab==="active"?decision(r):"",tab==="active"?decisions.get(r.id)?.at||"":"",data.at,manifestHash,ago(data.at)>40])],"tsd-watch-"+tab+"-"+data.at.slice(0,10));
  };
  $("print").onclick=()=>{let keep=page;size=Math.max(view.length,1);page=0;render();window.print();size=15;page=keep;render();};
  const vault=$("vault"), say=s=>$("problem").textContent=s;
  function show(v){$("name").value=v?.name||"";$("symbols").value=v?v.symbols.join(", "):"";say("");}
  function validate(name,symbols){
    if(typeof name!=="string"||name.length>60||!Array.isArray(symbols)||symbols.length<1||symbols.length>500||
        !symbols.every(s=>typeof s==="string"&&/^[A-Z0-9][A-Z0-9.-]{0,14}$/.test(s)))throw Error("Enter 1 to 500 valid ticker symbols.");
    return {name:name.trim()||"Private watchlist",symbols:[...new Set(symbols)]};
  }
  const parse=()=>validate($("name").value,$("symbols").value.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean));
  $("lists").onclick=()=>{show(list);vault.showModal();};
  $("close").onclick=()=>vault.close();vault.onclose=()=>{$("form").reset();say("");};
  $("form").onsubmit=e=>{e.preventDefault();try{list=parse();vault.close();reset();checkCoverage();}catch(ex){say(ex.message);}};
  $("all").onclick=()=>{list=null;decisions.clear();vault.close();reset();checkCoverage();};
  $("saved").onclick=()=>{
    try{show(validate("Starred tickers",JSON.parse(localStorage.getItem("tsv-watch-saved")||"[]")));}
    catch{say("Star up to 500 tickers in the directory first.");}
  };
  $("sample").onclick=()=>show({name:"Example review",symbols:"QQQ NVDA MSFT SNDK COIN SPY AAPL AVGO CBSH DDC".split(" ")});
  const subtle=crypto.subtle,magic=encoder.encode("TSVW01");
  async function key(salt){
    const password=$("password").value;
    if(password.length<12)throw Error("Enter at least 12 characters.");
    const src=await subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveKey"]);
    return subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",iterations:600000,salt},src,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  }
  let generation=0;
  vault.addEventListener("close",()=>{generation++;});
  $("lock").onclick=async()=>{
    const active=++generation;
    try{
      const payload=encoder.encode(JSON.stringify(parse()));
      const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
      const body=await subtle.encrypt({name:"AES-GCM",iv,additionalData:magic},await key(salt),payload);
      if(active!==generation||!vault.open)return;
      $("password").value="";
      download(new Blob([magic,salt,iv,body]),"application/octet-stream","watchlist.tsvw");say("Encrypted file ready.");
    }catch(e){say(e.message);}
  };
  $("unlock").onclick=()=>{if($("password").value.length<12)return say("Enter the file password first.");$("file").click();};
  $("file").onchange=async()=>{
    const active=++generation;
    const f=$("file").files[0];$("file").value="";if(!f)return;
    try{
      if(f.size>64000)throw Error();
      const bin=new Uint8Array(await f.arrayBuffer());
      if(!magic.every((v,i)=>bin[i]===v))throw Error();
      const raw=await subtle.decrypt({name:"AES-GCM",iv:bin.slice(22,34),additionalData:magic},await key(bin.slice(6,22)),bin.slice(34));
      if(active!==generation||!vault.open)return;
      const v=JSON.parse(decoder.decode(raw));show(validate(v.name,v.symbols));say("File opened. Apply to filter this report.");
    }catch{if(active===generation)say("Cannot open this file. Check the password and file.");}
    finally{if(active===generation)$("password").value="";}
  };
  render();
});
