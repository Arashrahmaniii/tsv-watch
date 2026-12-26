"use strict";
start(["snapshot.json","changes.json"],({values:[data,history],manifest,checked})=>{
  const labels={network:"Network",halt:"Halt",pause:"Pause flag",split:"Split",difference:"Provider difference",notice:"Notice",objection:"Objection",filing:"Filing",dividend:"Dividend"};
  const sources=Object.values(data.sources), names=Object.keys(labels);
  let tab="active",page=0,list=null,view=[],size=15;
  for(const name of names)$("type").add(new Option(labels[name],name));
  const status=s=>'<span class="badge '+(s.status==="fresh"?"":"warn")+'">'+esc(s.name)+' · '+esc(s.status==="fresh"?"read":s.status)+'</span>';
  $("health").innerHTML=sources.map(status).join("")+status({name:"Daily checks",status:data.daily_fresh?"fresh":"overdue"});
  $("times").innerHTML=sources.map(s=>'<p>'+anchor(s.url,s.name)+' · '+utc(s.observed_at)+' · '+(s.status==="unavailable"?"no reading":s.tickers+" matched")+'</p>').join("")+'<p>Daily release · '+utc(data.daily_at)+'</p>';
  $("checksum").textContent="Daily manifest SHA-256 · "+data.daily_hash;
  for(const key of Object.keys(manifest.files).filter(f=>/^history\/\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse())$("date").add(new Option(key.slice(8,18),key));
  $("day").onclick=async()=>{
    const file=$("date").value;
    try{download(await checked(file),"application/json","tsv-watch-"+file.slice(8));}
    catch {problem("That file could not be verified. Reload the page for the latest signed index.");}
  };
  if(location.hash==="#archive"){$("archive").open=true;setTimeout(()=>$("archive").scrollIntoView(),0);}
  function render(){
    const term=$("q").value.toLowerCase().trim(), type=$("type").value, active=tab==="active";
    const includes=x=>!list||list.symbols.includes(x.ticker);
    const open=data.findings.filter(includes);
    const count=k=>open.filter(x=>x.kind===k).length;
    totals([[open.length,"Open checks"],[new Set(open.map(r=>r.ticker)).size,"Tickers flagged"],[count("network")+count("split"),"Network or split checks"],[data.sources.nasdaq.status==="unavailable"?"—":count("halt"),"Underlying halts"]]);
    $("scope").textContent=list?list.name:"All securities";
    $("subtitle").textContent=(list?list.symbols.length+" symbols in this tab · ":"")+(active?"Review open checks against the linked sources.":"Up to 30 days of changes. Older days are in the archive.");
    $("active").setAttribute("aria-pressed",active);$("history").setAttribute("aria-pressed",!active);
    view=(active?open:history.events.filter(includes)).filter(x=>(!type||x.kind===type)&&[x.ticker,x.title,x.kind,x.transition].join(" ").toLowerCase().includes(term));
    $("counter").textContent=view.length+" "+(active?"checks":"events")+" in view";
    $("csv").disabled=!view.length;
    const lo=page*size,hi=Math.min(lo+size,view.length);
    $("items").innerHTML=view.slice(lo,hi).map(x=>{
      const refs=x.sources.map(u=>{try{return anchor(u,new URL(u).hostname.replace(/^www\./,""));}catch{return "";}}).join(" · ");
      return '<article><div><b>'+anchor(x.url,x.ticker)+'</b><small>'+esc(labels[x.kind]||x.kind)+'</small></div><div><strong>'+esc(x.title)+'</strong><p>'+esc(x.review||"Review the source for this publication.")+'</p><div class="refs">'+refs+'</div></div><div class="when"><span class="badge '+(x.fresh?"":"warn")+'">'+esc(active?(x.fresh?"Review":"Retained"):x.transition.replaceAll("_"," "))+'</span><small>'+esc(utc(active?x.observed_at:x.at))+'</small></div></article>';
    }).join("")||'<p class="empty">No matching '+(active?"checks":"events")+'. Verify coverage in the <a href="./#monitor">directory</a> before drawing conclusions.</p>';
    $("range").textContent=view.length?(lo+1)+"–"+hi+" of "+view.length:"";
    $("back").disabled=page===0;$("next").disabled=hi>=view.length;
  }
  function reset(){$("type").value=$("q").value="";page=0;render();}
  for(const id of ["q","type"])$(id).oninput=()=>{page=0;render();};
  for(const id of ["active","history"])$(id).onclick=()=>{tab=id;reset();};
  for(const id of ["back","next"])$(id).onclick=()=>{page+=id==="back"?-1:1;render();$("counter").scrollIntoView();};
  $("reset").onclick=reset;
  $("csv").onclick=()=>{
    const fields=["ticker","kind","title","transition","at","observed_at","first_seen","fresh","id","review","url","sources"];
    csv([fields,...view.map(r=>fields.map(k=>k==="sources"?r.sources.join(" | "):r[k]))],"tsv-"+tab+"-"+data.at.slice(0,10));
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
  $("form").onsubmit=e=>{e.preventDefault();try{list=parse();vault.close();reset();}catch(ex){say(ex.message);}};
  $("all").onclick=()=>{list=null;vault.close();reset();};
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
  $("lock").onclick=async()=>{
    try{
      const payload=encoder.encode(JSON.stringify(parse()));
      const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
      const body=await subtle.encrypt({name:"AES-GCM",iv,additionalData:magic},await key(salt),payload);
      download(new Blob([magic,salt,iv,body]),"application/octet-stream","watchlist.tsvw");say("Encrypted file ready.");
    }catch(e){say(e.message);}
  };
  $("unlock").onclick=()=>{if($("password").value.length<12)return say("Enter the file password first.");$("file").click();};
  $("file").onchange=async()=>{
    const f=$("file").files[0];$("file").value="";if(!f)return;
    try{
      if(f.size>64000)throw Error();
      const bin=new Uint8Array(await f.arrayBuffer());
      if(!magic.every((v,i)=>bin[i]===v))throw Error();
      const raw=await subtle.decrypt({name:"AES-GCM",iv:bin.slice(22,34),additionalData:magic},await key(bin.slice(6,22)),bin.slice(34));
      const v=JSON.parse(decoder.decode(raw));show(validate(v.name,v.symbols));say("File opened. Apply to filter this report.");
    }catch{say("Cannot open this file. Check the password and file.");}
  };
  render();
});
