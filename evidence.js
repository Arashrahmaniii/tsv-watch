"use strict";
start(["latest.json"], ({values:[d],manifest,checked,manifestHash})=>{
 const desk=$("desk"), byId=rows=>new Map(rows.map(x=>[x.id,x]));
 const assets=byId(d.assets), observations=byId(d.history), issuers=byId(d.issuers);
 const views={overview:"Overview",positions:"Check positions",compare:"Compare products",products:"Products",comparisons:"Checks",issuers:"Issuers",networks:"Networks",sources:"Sources",alerts:"Alerts",developers:"Developers"};
 const positions=positionReview(d,manifestHash);
 const uniq=a=>[...new Set(a.filter(Boolean))], of=(rows,k)=>rows.filter(x=>x.asset_id===k);
 const title=v=>String(v||"Unknown").replaceAll("_"," ").toLowerCase().replace(/^./,s=>s.toUpperCase());
 const text=v=>esc(v??"Unavailable"), when=v=>v?utc(v):"Unknown", tiny=v=>`<small>${text(v)}</small>`;
 const detail=items=>"<dl>"+items.map(([a,b])=>`<dt>${esc(a)}</dt><dd>${b??"Unavailable"}</dd>`).join("")+"</dl>";
 const badge=(s,label)=>`<span class="badge ${esc(s)}">${esc(label||title(s))}</span>`;
 const money=o=>o?esc([o.value_text,o.unit].filter(Boolean).join(" ")):"Unavailable";
 const nets=k=>uniq(of(d.deployments,k).map(x=>x.network));
 const org=k=>issuers.get(assets.get(k)?.issuer_id)?.name||"Unmapped";
 const href=(page,k)=>"#"+page+"/"+encodeURIComponent(k);
 const product=k=>`<a class="ticker" href="${href("asset",k)}">${text(assets.get(k)?.symbol)}</a>`;
 const link=(page,k,label)=>`<a href="${href(page,k)}">${esc(label)}</a>`;
 const heading=(name,desc="",action="")=>`<div class="bar"><div><h2>${esc(name)}</h2><p>${esc(desc)}</p></div><div class="actions">${action}</div></div>`;
 const downloadChecks='<button class="primary" data-file="comparisons.csv">Download checks ↓</button>';
 const columns=(labels,values,tag="div",cls="")=>`<${tag} class="listrow ${cls}">${values.map((v,i)=>`<div>${i&&labels?`<span class="rowhead">${esc(labels[i])}</span>`:""}${v}</div>`).join("")}</${tag.split(" ")[0]}>`;
 const empty=s=>`<p class="empty">${esc(s)}</p>`;
 const head=labels=>columns(null,labels,"div","headline");
 const metrics=items=>`<div class="metrics panel">${items.map(([v,n])=>`<div><b>${text(v)}</b>${esc(n)}</div>`).join("")}</div>`;
 const block=(s,c)=>`<div class="panel pad"><h3>${esc(s)}</h3>${c}</div>`;
 const cutoff=(s,n)=>s&&s.length>n?s.slice(0,n)+"…":s;
 const checks=d.reconciliation, alerts=d.discrepancies, current=d.history.filter(o=>o.current!==false);
 const active=alerts.filter(x=>["Open","Investigating"].includes(x.state));
 const gapsFor=a=>d.sources.filter(s=>s.status==="failed"&&
   (s.assets?.includes(a.id)||(a.cik&&s.dependency==="sec-"+a.cik)));
 const gapLabel=s=>/^sec-\d+-(shares|report-)/.test(s.id)?"SEC outstanding amount":s.provider+" · "+s.id;
 function outstanding(a,record){
   if(!a.cik)return "No linked SEC registrant";
   const rows=of(current,a.id).filter(r=>["sec_shares","sec_units"].includes(r.field)&&r.current===true);
   if(rows.length!==1)return "No unique amount available";
   const o=rows[0], state=o.retained?"Retained":o.stale?"Stale":"Reported";
   if(record)record(a,o.field,o.value_text,o.unit,state,o.observed_at,o.url,o.id);
   return link("observation",o.id,o.value_text+" "+o.unit)+tiny(state+" · as of "+when(o.effective_at))+
     tiny("Filed "+when(o.published_at)+" · underlying only")+anchor(o.url,"SEC source");
 }
 const showGaps=a=>gapsFor(a).map(s=>`<p><span class="badge failed">${esc(gapLabel(s))} unavailable</span>
   ${tiny((s.error||"Request failed")+" · "+when(s.latest_attempt))}${anchor(s.url,"Source endpoint")}</p>`).join("")||"No linked failures recorded";
 const statuses={CONFLICTING:"Different values",REVIEW:"Review movement",STALE:"Stale evidence",UNAVAILABLE:"Missing evidence",INCOMPARABLE:"Different scope or time",OBSERVED:"Single observation",MATCH:"Within tolerance"};
 const rank=x=>Object.keys(statuses).indexOf(x.status);
 const queue=[...checks].sort((a,b)=>rank(a)-rank(b)||a.asset_id.localeCompare(b.asset_id));
 function overview(){
   const s=d.summary, groups=Object.entries(statuses).reverse().filter(([key])=>s.statuses[key]);
   const stale=uniq(checks.filter(c=>c.status==="STALE").map(x=>x.asset_id)).length;
   const mix=groups.map(([k,label])=>`<a href="#comparisons/${k}" class="${k}" title="${label}" aria-label="${label}"></a>`).join("");
   const legend=groups.map(([k,label])=>`<a href="#comparisons/${k}" class="${k}"><i></i><span>${label}</span><b>${s.statuses[k]}</b> ›</a>`).join("");
   const classes=uniq(d.assets.map(a=>a.category)).map(c=>`<a href="${href("products",c)}">${esc(c)}<b>${d.assets.filter(a=>a.category===c).length} ›</b></a>`).join("");
   const changes=checks.filter(c=>c.rule==="Supply movement"&&c.difference!=null&&/[1-9]/.test(c.difference));
   const last=d.corporate_actions.filter(x=>x.effective_at<=d.at).slice(0,4);
   desk.innerHTML=heading("Check a token inventory","Match a CSV to signed deployments and review dated issuer factors in this tab.",'<a class="button primary" href="#positions">Check positions</a>')+
    metrics([[s.assets,"Products tracked"],[s.issuers,"Mapped issuers"],[s.networks,"Active networks"],[s.deployments,"Token deployments"]])+
    `<div class="grid2"><div class="panel pad"><div class="tools"><h2>${checks.length} checks</h2><a href="#comparisons">Compare values</a></div>
    <div class="track">${mix}</div><div class="legend">${legend}</div><p class="mini gap">A match applies to one field. Two RPC nodes can read the same ledger, and two reports can share one issuer.</p></div>
    <div>${block("Review queue",`<p>${d.assets.filter(a=>a.conflicts.length).length} products with conflicts · ${stale} with stale checks</p>
    <div class="actions"><a class="button primary" href="#alerts/active">${active.length} active alerts →</a><a href="#sources/failed">${s.failed_sources} failed sources →</a></div>`)}
    <div class="gap">${block("Product mix",`<div class="counts">${classes}</div><p class="mini">Total tokenized value unavailable. We count each product once and keep network supply separate. Comparable valuations are missing.</p>`)}</div></div></div>`+
    heading("Latest activity","Changes between observed blocks and the most recent effective corporate actions.",downloadChecks)+
    `<div class="panel">${changes.map(c=>`<div class="line">${product(c.asset_id)}<div>${text(c.rule)} · ${esc(c.relative_pct??"Unknown")}%</div>${link("comparisons",c.id,"View change →")}</div>`).join("")}
    ${last.map(r=>`<div class="line">${product(r.asset_id)}<span>${text(r.action_type)}${r.ratio?" · Factor "+esc(r.ratio):""}</span><span class="muted">${when(r.effective_at)}</span>${link("observation",r.observation_id,"Trace event →")}</div>`).join("")}
    ${changes.length+last.length?"":empty("No changes reported yet.")}</div>`;
   desk.querySelectorAll(".track a").forEach((a,i)=>a.style.flexGrow=String(s.statuses[groups[i][0]]));
 }
 function sideBySide(arg){
   const pairs=new Map();
   for(const a of d.assets){
     if(!a.underlying)continue;
     if(!pairs.has(a.underlying))pairs.set(a.underlying,[]);
     pairs.get(a.underlying).push(a.id);
   }
   const presets=[...pairs].filter(([,ids])=>ids.length>=2);
   const requested=arg.split(",").filter(Boolean);
   const valid=requested.length===2&&requested[0]!==requested[1]&&requested.every(id=>assets.has(id));
   const selected=valid?requested:(pairs.get(arg||"NVDA")?.length>=2?pairs.get(arg||"NVDA"):presets[0]?.[1]||[...assets.keys()]).slice(0,2);
   if(selected.length<2){desk.innerHTML=empty("At least two products are required for comparison.");return;}
   if(arg&&!valid&&!presets.some(([key])=>key===arg)){
     desk.innerHTML=empty("That pair is unavailable in this release.")+'<a href="#compare">Select two other products</a>';return;
   }
   const pair=selected.map(id=>assets.get(id));
   const shared=pair[0].underlying&&pair[0].underlying===pair[1].underlying;
   const exportRows=[["product","platform","field","value","scope","status","observed_utc","source","record_id","signed_utc","manifest_sha256"]];
   function record(a,field,value,scope,state,time,url,id){
     exportRows.push([a.symbol,a.platform,field,value,scope,state,time,url,id,d.at,manifestHash]);
   }
   const field=(label,cell)=>`<div class="pair-line"><h3>${esc(label)}</h3>${pair.map(a=>`<div>${cell(a)}</div>`).join("")}</div>`;
   const missing='<span class="muted">Unavailable</span>';
   function values(a,key){
     const rows=of(current,a.id).filter(o=>o.field===key&&o.current===true);
     if(!rows.length){record(a,key,"","","Unavailable","","",a.id);return missing;}
     return rows.map(o=>{
       const state=o.stale?"STALE":o.retained?"Retained":o.validation;
       record(a,key,o.value_text,o.scope,state,o.observed_at,o.url,o.id);
       return `<p>${link("observation",o.id,o.value_text??"Unknown")}${tiny([o.scope,o.unit,state].filter(Boolean).join(" · "))}${tiny(when(o.observed_at))}</p>`;
     }).join("");
   }
   const selectors=pair.map((a,i)=>`<label>Product ${i+1}<select data-choice="${i}">${d.assets.map(o=>`<option value="${esc(o.id)}" ${o.id===a.id?"selected":o.id===pair[1-i].id?"disabled":""}>${esc(o.symbol)} · ${esc(o.platform)}</option>`).join("")}</select></label>`).join("");
   desk.innerHTML=heading("Compare products","Compare two provider records from the same signed release.",'<button id="pair-export" class="primary">Export comparison CSV</button>')+
    `<div class="panel pair-sheet"><div class="pair-line pair-select"><strong>Choose a pair</strong>${selectors}</div>
    <div class="pair-shortcuts">${presets.map(([k,ids])=>link("compare",ids.slice(0,2).join(","),k)).join("")}</div>
    <p class="pair-note">${shared?"Both records reference "+text(pair[0].underlying)+". Rights and redemption terms can still differ.":"These products have no confirmed common underlying. Check their scopes and units separately."} An unavailable pause flag gives no information about trading availability.</p>`+
    field("Product",a=>{
      record(a,"underlying",a.underlying||"",a.category,a.status,a.updated_at,a.reference_url,a.id);
      return product(a.id)+tiny(a.name)+tiny(a.category+" · "+(a.underlying||"Underlying unavailable"));
    })+
    field("Issuer",a=>text(org(a.id))+tiny(a.platform)+anchor(a.reference_url,"Product source"))+
    field("Checks",a=>{
      const mine=of(checks,a.id);
      for(const row of mine)record(a,row.rule,row.field,row.scope,row.status,row.at_utc,new URL(href("comparisons",row.id),location.href).href,row.id);
      return Object.entries(statuses).map(([k,label])=>{
        const n=mine.filter(r=>r.status===k).length;
        return n?`<span class="badge ${k}">${n} · ${esc(label)}</span>`:"";
      }).join(" ")||missing;
    })+
    field("Source gaps",a=>{
      for(const s of gapsFor(a))record(a,gapLabel(s),s.error,s.dependency,s.status,s.latest_attempt,s.url,s.id);
      return showGaps(a);
    })+
    field("SEC outstanding amount",a=>outstanding(a,record))+
    field("Deployments",a=>of(d.deployments,a.id).map(dep=>{
      record(a,"address",dep.address,dep.network,dep.standard,a.updated_at,dep.reference_url,dep.id);
      return `<p>${anchor(dep.reference_url,dep.network)}${tiny(dep.standard)}<code>${text(dep.address)}</code></p>`;
    }).join("")||missing)+
    field("Pause flag",a=>values(a,"pause_flag"))+field("Issuer factor",a=>values(a,"multiplier"))+
    field("Open cases",a=>of(active,a.id).map(c=>link("alerts",c.id,c.rule)).join(" · ")||"None recorded")+
    field("Updated",a=>text(when(a.updated_at)))+
    '</div><p class="hint">A match applies only to the named check. Each product record lists its evidence. Quantities and valuations across issuers are never added together here.</p>';
   for(const select of desk.querySelectorAll("[data-choice]"))select.onchange=()=>{
     selected[Number(select.dataset.choice)]=select.value;location.hash=href("compare",selected.join(","));
   };
   $("pair-export").onclick=()=>csv(exportRows,"tsd-watch-comparison-"+d.at.slice(0,10));
 }
 function directory(rows,labels,filters,row,match="",per=20){
   const choices=filters.map(([label,read])=>{
     const entries=uniq(rows.flatMap(read)).sort();
     return `<select aria-label="${esc(label)}"><option value="">All ${esc(label)}</option>${entries.map(k=>`<option${k===match?" selected":""} value="${esc(k)}">${esc(k)}</option>`).join("")}</select>`;
   });
   desk.insertAdjacentHTML("beforeend",`<div class="panel"><div class="filter"><input type="search" id="query" placeholder="Search records" aria-label="Search records">${choices.join("")}<button id="reset">Reset</button></div><div id="rows"></div><div class="line pagination" id="pages"></div></div>`);
   const fields=[...desk.querySelectorAll(".filter select")], query=$("query");
   let page=0;
   function show(){
     const q=query.value.toLowerCase().trim();
     const found=rows.filter(x=>fields.every((node,i)=>!node.value||[filters[i][1](x)].flat().includes(node.value))&&(!q||[x.search,assets.get(x.asset_id)?.symbol,JSON.stringify(x)].join(" ").toLowerCase().includes(q)));
     const from=page*per, to=Math.min(found.length,from+per);
     $("rows").innerHTML=found.length?head(labels)+found.slice(from,to).map(x=>row(x,labels)).join(""):empty("No matching records. Adjust the filters or reset.");
     $("pages").innerHTML=`<span aria-live="polite">${found.length?from+1:0}–${to} of ${found.length}</span><div class="actions"><button id="prev" ${page?"":"disabled"}>Previous</button><button id="next" ${to===found.length?"disabled":""}>Next</button></div>`;
     for(const [id,n] of [["prev",-1],["next",1]])$(id).onclick=()=>{page+=n;show();$("query").scrollIntoView({block:"center"})};
   }
   for(const node of [query,...fields])node.oninput=()=>{page=0;show()};
   $("reset").onclick=()=>{for(const n of [query,...fields])n.value="";page=0;show()};
   show();
 }
 function products(arg){
   desk.innerHTML=heading("Products","Select a product to trace exact amounts and historical observations. Status summarizes the most urgent check.",'<a class="button" href="#comparisons">View checks →</a>');
   const rows=d.assets.map(a=>({...a,org:org(a.id),network:nets(a.id),search:[org(a.id),...nets(a.id),...of(d.deployments,a.id).map(dep=>dep.address)].join(" ")}));
   directory(rows,["Product","Issuer / platform","Token supply","Financials","Check status"],
     [["classes",a=>a.category],["issuers",a=>a.org],["networks",a=>a.network],["platforms",a=>a.platform],
      ["evidence types",a=>of(current,a.id).map(x=>x.validation)],["sources",a=>a.source_count?"Has observations":"No observations"],["states",a=>of(checks,a.id).map(x=>x.status)]],
     (a,h)=>{
       const v=of(current,a.id).find(x=>x.field==="total_supply"&&x.deployment_id&&!x.stale);
       return columns(h,[product(a.id)+tiny(a.name+" · "+a.category),esc(a.org)+tiny(a.platform)+(a.network.length?tiny(a.network.join(", ")):""),
       v?link("observation",v.id,v.value_text)+tiny(v.unit+" · "+v.scope+(a.network.length>1?" only":"")):"Unavailable",
       "NAV "+text(a.nav??"—")+tiny("AUM "+(a.aum??"—")),badge(a.status)+(gapsFor(a).length?badge("failed","Source gap"):"")+tiny(when(a.updated_at))]);
     },arg);
 }
 function evidence(o){
   if(!o)return '<div class="box"><h3>Unavailable</h3><p>No eligible observation for this side.</p></div>';
   return `<div class="box"><span class="tag">${esc(title(o.field))} · ${text(o.scope)}</span>
     <b class="value">${money(o)}</b>${anchor(o.url,o.provider)} ${o.stale?badge("STALE"):o.current===false?badge("neutral","Historical"):""}
     ${detail([["Evidence",esc(title(o.validation))],["Upstream",text(o.details?.dependency||o.dependency)],["Observed",when(o.observed_at)],["Effective",when(o.effective_at)],["Published",when(o.published_at)],["Retrieved",when(o.retrieved_at)],["Source ID",text(o.source_id)],["Field path",text(o.locator)],["Parser",text(o.version)],["Raw field",`<code>${text(o.raw_value)}</code>`],["SHA-256",`<code>${text(o.payload_hash)}</code>`]])}
     ${Object.keys(o.details||{}).length?`<details class="gap"><summary>Provider details</summary>${detail(Object.entries(o.details).map(([k,v])=>[title(k),text(typeof v==="object"?JSON.stringify(v):v)]))}</details>`:""}</div>`;
 }
 const short=o=>o?`<span class="value" title="${money(o)}">${esc(cutoff(o.value_text,33))}</span>${tiny([o.unit,o.scope].filter(Boolean).join(" · "))}${tiny(o.provider)}${tiny(when(o.observed_at))}`:"Unavailable";
 const heads=["Product / check","Source A · observed","Source B · observed","Absolute / relative","Result"];
 function compareRow(x,h,open=false){
   const a=observations.get(x.observation_a),b=observations.get(x.observation_b);
   const show=x.state||x.status;
   return `<details class="record" ${open?"open":""}>${columns(h,[`<strong>${text(assets.get(x.asset_id)?.symbol)}</strong>`+tiny(x.rule)+tiny(title(x.field)),
     short(a),short(b),text(x.difference!=null&&!/[1-9]/.test(x.difference)?"0":x.difference??"—")+tiny(x.relative_pct!=null?x.relative_pct+"%":"—"),badge(show)+tiny(x.severity)+(x.state?tiny(x.detected_at.slice(0,10)):"")],"summary")}
     <div class="rule">${product(x.asset_id)} · ${text(x.scope)} · ${text(x.status)}<p>${text(x.explanation)}</p>
     ${x.history?x.history.map(y=>tiny(y.state+" · "+when(y.changed_at))).join(""):""}</div>
     <div class="paired">${evidence(a)}${evidence(b)}</div>
     <div class="line">${link(x.state?"alerts":"comparisons",x.id,"Link to this check ↗")}<code>${text(x.id)}</code></div></details>`;
 }
 function compare(arg,isAlert){
   const rows=isAlert?alerts:queue;
   const item=rows.find(x=>x.id===arg);
   desk.innerHTML=heading(isAlert?"Alerts":"Compare evidence",isAlert?"Cases link to their original evidence. A missing field is a data gap, not proof of a loss.":"Open a check to compare exact amounts, timestamps and dependencies. A dash means no valid numerical comparison.",downloadChecks);
   if(item){desk.insertAdjacentHTML("beforeend",`<div class="panel">${head(heads)}${compareRow(item,heads,true)}</div><p class="gap"><a href="#${isAlert?"alerts":"comparisons"}">← All records</a></p>`);return}
   const filters=[["products",x=>assets.get(x.asset_id)?.symbol],["categories",x=>x.rule],["states",x=>x.state||x.status],["severities",x=>x.severity],
     ["issuers",x=>org(x.asset_id)],["networks",x=>nets(x.asset_id)]];
   if(isAlert)filters.push(["dates",x=>x.detected_at.slice(0,10)],["queues",x=>active.includes(x)?"active":"closed"]);
   directory(rows,heads,filters,compareRow,arg);
 }
 const depHead=["Network / token","Deployment","Latest reading","Blocks indexed","Event counts"];
 function deployment(x,h){
   const o=current.find(r=>r.deployment_id===x.id&&["total_supply","authorized_balance","configured_total"].includes(r.field));
   const range=d.coverage.find(r=>r.deployment_id===x.id), events=d.transfers.filter(r=>r.deployment_id===x.id);
   return columns(h,[product(x.asset_id)+tiny(title(x.network)+" · "+x.standard),anchor(x.reference_url,x.address),
     o?link("observation",o.id,money(o))+tiny(title(o.field)+(o.stale?" · Stale":""))+tiny(when(o.observed_at)):"Unavailable",
     range?esc(range.first_block+" – "+range.last_block)+tiny(when(range.observed_at)):"Unindexed",
     range?["mint","burn","transfer"].map(m=>tiny(title(m)+" · "+events.filter(e=>e.movement===m).length)).join(""):"—"]);
 }
 function activity(k){
   const rows=d.transfers.filter(r=>!k||r.asset_id===k);
   return !rows.length?"":heading("Recent indexed events","Raw contract units. Counts are limited to the published window.")+'<div class="panel">'+rows.slice(0,40).map(x=>`<div class="line">${product(x.asset_id)}<span>${text(title(x.movement))} · ${text(x.raw_units)}</span>${anchor("https://etherscan.io/tx/"+x.transaction_hash,"Block "+x.block_height)}</div>`).join("")+"</div>";
 }
 function networks(arg){
   desk.innerHTML=heading("Networks","Readings describe individual deployments. The BUIDL Ethereum index covers only the blocks shown. Event counts include up to 30 days of indexed ranges.");
   directory(d.deployments,depHead,[["networks",x=>x.network],["products",x=>assets.get(x.asset_id).symbol],["standards",x=>x.standard]],deployment,arg);
   desk.insertAdjacentHTML("beforeend",activity());
 }
 function sources(arg){
   desk.innerHTML=heading("Sources","Each row represents one source. Archived routes keep their request history and are excluded from active failures. Successful retrieval can still leave fields empty.");
   const sorted=[...d.sources].sort((a,b)=>Number(b.status==="failed")-Number(a.status==="failed"));
   directory(sorted,["Provider / route","Last success","Last failed","Request history","Status"],
   [["states",x=>x.status],["providers",x=>x.provider],["kinds",x=>x.kind],["products",x=>x.assets.map(k=>assets.get(k)?.symbol)]],
   (s,h)=>`<details class="record">${columns(h,[esc(s.provider)+tiny(s.id),when(s.last_success)+tiny(s.cadence),s.last_failed?when(s.last_failed):"—",
     esc((s.successes||0)+" OK · "+(s.failures||0)+" failed")+tiny((s.rate_limits||0)+" rate limits"),badge(s.status)+tiny(s.error||((s.observations??"Unknown")+" readings"))],"summary","source")}
     <div class="box">${anchor(s.url,s.url)}${detail([["Type",text(s.kind)],["Dependency",text(s.dependency)],["Last attempt",when(s.latest_attempt)],["Processed",when(s.processed_at)],["Usage",text(s.restrictions)],
     ["Linked products",s.assets.map(product).join(" · ")||"None"],...(s.replaced_by?[["Last result",text(s.last_error||s.last_result)],["Replaced by",text(s.replaced_by)]]:[]),
     ["Queue","Batch processing. Backlog unavailable."]])}</div></details>`,arg);
 }
 function issuerView(){
   desk.innerHTML=heading("Issuers","Legal entities with supporting documentation. Products without a mapped entity remain in the directory.")+
    d.issuers.map(i=>{
      const list=d.assets.filter(a=>a.issuer_id===i.id), ids=list.map(a=>a.id), latest=d.corporate_actions.find(x=>ids.includes(x.asset_id)&&x.effective_at<=d.at);
      const providers=d.providers.filter(x=>ids.includes(x.asset_id));
      return `<div class="panel pad gap"><div class="grid2"><div><p class="eyebrow">${text(i.jurisdiction??"Jurisdiction unavailable")}</p><h3>${text(i.name)}</h3>
      <p>${anchor(i.evidence,"Documentation")} · ${esc(uniq(list.map(a=>a.platform)).join(", "))}</p>
      ${detail([["Tracked products",list.map(a=>product(a.id)).join(" · ")],["Latest action",latest?link("observation",latest.observation_id,latest.action_type+" · "+when(latest.effective_at)):"Unavailable"]])}</div>
      <div>${detail([["Tokenized value","Unavailable"],["Service providers",providers.map(x=>product(x.asset_id)+" · "+anchor(x.source_url,x.name+" · "+x.role)).join("<br>")||"Unavailable"],["Custody, administration and audit","No verified mappings for these roles"]])}</div></div></div>`;
    }).join("");
 }
 function chart(rows){
   const series=new Map();
   for(const r of rows){
     if(!r.unit||!Number.isFinite(Number(r.value_text)))continue;
     const key=[r.field,r.scope,r.unit,r.source_id,r.deployment_id,r.currency].join("|");
     if(!series.has(key))series.set(key,new Map());
     const time=r.effective_at||r.observed_at;
     const m=series.get(key);
     if(!m.has(time))m.set(time,r);
   }
   const sets=[...series.values()].filter(m=>m.size>1).map(m=>[...m].sort((a,b)=>a[0].localeCompare(b[0])));
   if(!sets.length)return block("History","<p>Fewer than two readings on a comparable series. Individual observations appear below.</p>");
   return block("Historical observations",`<select id="series" aria-label="Time series">${sets.map((set,i)=>{const o=set[0][1];return `<option value="${i}">${esc(title(o.field)+" · "+o.scope+" · "+o.source_id)}</option>`}).join("")}</select><div id="plot"></div>`)+
    (window.requestAnimationFrame(()=>{
     if(!$("series"))return;
     function draw(){
       const records=sets[Number($("series").value)], vals=records.map(([,r])=>Number(r.value_text));
       const lo=Math.min(...vals),hi=Math.max(...vals),start=Date.parse(records[0][0]),end=Date.parse(records.at(-1)[0]);
       const points=records.map(([t,o],i)=>[14+450*(Date.parse(t)-start)/(end-start||1),hi===lo?73:128-108*(vals[i]-lo)/(hi-lo),o,t]);
       $("plot").innerHTML=`<svg class="chart" viewBox="0 0 480 150" role="group" aria-label="Observed values over time"><polyline points="${points.map(([x,y])=>x+","+y).join(" ")}"/>${points.map(([x,y,o,t])=>`<a class="point" href="${href("observation",o.id)}"><title>${esc(when(t))} · ${money(o)}</title><circle cx="${x}" cy="${y}" r="4"/></a>`).join("")}</svg>
       <div class="tools"><span>${when(records[0][0])}${tiny(money(records[0][1]))}</span><span>${when(records.at(-1)[0])}${tiny(money(records.at(-1)[1]))}</span></div>
       ${tiny(records.length+" points by effective date where available, otherwise observation time. Select a point for the original value.")}`;
     }
     $("series").onchange=draw;draw();
    }),"");
 }
 function asset(k){
   const a=assets.get(k),token=d.tokens.find(x=>x.asset_id===k),deps=of(d.deployments,k),list=of(checks,k),rows=of(d.history,k),cases=of(alerts,k);
   const actions=of(d.corporate_actions,k);
   const issuer=issuers.get(a.issuer_id);
   const peer=d.assets.find(other=>a.underlying&&other.underlying===a.underlying&&other.id!==k);
   desk.innerHTML=heading(a.symbol+" · "+a.name,a.category+" · "+a.platform,(peer?link("compare",k+","+peer.id,"Compare with "+peer.symbol):"")+'<a href="#products">All products</a><button id="print">Print / PDF</button>')+
   `<div class="grid2">${block("Product record",detail([
    ["Source gaps",showGaps(a)],
    ["SEC outstanding amount",outstanding(a)],
    ["Issuer",issuer?anchor(issuer.evidence,issuer.name):"Unmapped"],["Jurisdiction",text(issuer?.jurisdiction)],["Reference",anchor(a.reference_url,"Product source")],["Underlying",text(a.underlying)],["Underlying CIK",text(a.cik)],["Token ISIN",text(token?.isin)],
    ["Representation",text(token?.representation)],["NAV / AUM",text(a.nav)+" / "+text(a.aum)],["Last observed",when(a.updated_at)],["Sources",esc(a.source_count)+" routes · "+esc(a.dependencies.join(", "))],["Cases",cases.length?cases.map(c=>link("alerts",c.id,c.rule+" · "+c.state)).join("<br>"):"No cases"]]))}
    ${chart(rows)}</div>`+
    heading("Reconciliation","Select a row to trace each side of the check.")+`<div class="panel">${head(heads)}${list.map(x=>compareRow(x,heads)).join("")}</div>`+
    heading("Deployments","Quantities across networks may overlap.")+`<div class="panel">${deps.length?head(depHead)+deps.map(x=>deployment(x,depHead)).join(""):empty("No deployment mapped.")}</div>`+activity(k)+
    heading("Corporate actions","Issuer multiplier events and underlying market events have different scopes.")+`<div class="panel">${actions.map(x=>`<div class="line"><span>${text(x.action_type)} · ${text(observations.get(x.observation_id)?.scope)}</span>${when(x.effective_at)}<span>${x.ratio?"Factor "+esc(x.ratio):"—"}</span>${link("observation",x.observation_id,"Evidence ↗")}</div>`).join("")||empty("No actions in this release.")}</div>`+
    heading("Observation timeline","Latest 30 days plus evidence linked to checks, cases and corporate actions.");
   $("print").onclick=()=>window.print();
   directory(rows,["Field","Value","Source","Observed","Validation"],[["fields",r=>r.field],["providers",r=>r.provider],["scopes",r=>r.scope]],
    (x,h)=>columns(h,[link("observation",x.id,title(x.field)),money(x)+tiny(x.scope),text(x.provider)+tiny(x.source_id),when(x.observed_at)+tiny("Effective · "+when(x.effective_at)),text(title(x.validation))+tiny(x.stale?"Stale":x.current===false?"Historical":"Latest")]));
 }
 function developers(){
   const files={"latest.json":"Complete public view","assets.json":"Product records","issuers.json":"Issuer profiles","deployments.json":"Contract registry","reconciliation.json":"Current comparisons","discrepancies.json":"Cases and review history","history.json":"Observation window","sources.json":"Request status","corporate_actions.json":"Reported actions","health.json":"Coverage counts","comparisons.csv":"Comparison export"};
   desk.innerHTML=heading("Data & methodology","Public files are versioned snapshots. The query service runs separately on an operator’s server.")+
   `<div class="panel pad"><h3>Public data files</h3><p>Fetch each path relative to the site root. JSON lists return a release time and items. Files are unpaginated. The CSV includes source URLs and payload hashes.</p>
   <div class="endpoints">${Object.entries(files).map(([k,v])=>`<a href="${root+k}">${esc(v)}<code>${root+k}</code></a>`).join("")}</div>
   <p class="gap">Verify the <a href="${root}manifest.sig">signature</a> over the exact <a href="${root}manifest.json">manifest bytes</a> with the <a href="verify/public_key.pem">pinned public key</a>, then match each file’s SHA-256 digest. The public file links above return raw downloads.</p>
   <p>Public key SHA-256</p><code>${pin}</code><pre>curl -fsS ${esc(new URL(root+"health.json",location.href).href)}</pre>
   <p>Current coverage response</p><pre>${esc(JSON.stringify({at:d.at,...d.summary},null,2))}</pre></div>
   <div class="panel pad gap"><h3>Interpretation</h3>${detail([["Product counts","Distinct registry IDs, including separately issued tokens that refer to the same underlying."],["Network counts","Distinct networks with a mapped deployment. Deployment counts include each address separately."],["Source counts","Request routes. Several may have the same provider or upstream dependency."],["Check counts","One result per evaluated rule, product, field and scope. Conflicts and stale product counts use distinct IDs."],["Comparison","Amounts are decimal strings. Absolute difference is |A − B|. Relative percentage is 100 × (A − B) / B when B is nonzero. Null means unavailable."],["Observation","observed_at records observation time. effective_at is the economic or block time. published_at comes from the source when known. All times use UTC."],["Provenance","observation_a and observation_b join to history by id. locator names the source field. payload_hash identifies the archived response. Each raw field is a parsed value."],["Coverage","A single reading can be useful without independent confirmation. An issuer’s own reported holdings and its published totals share the same source. No proof of backing is inferred."]])}</div>
   <div class="panel pad gap"><h3>Public API and MCP</h3><p>Use the <a href="developers.html">signed JSON downloads or local REST and MCP tools</a> without a database. The local tools verify the files before answering queries.</p></div>
   <div class="panel pad gap"><h3>Database API · for operators</h3><p>The separate query service requires an ingested database. See its <a href="evidence.openapi.json">OpenAPI specification</a> and interactive /docs. Offset starts at zero. Limit ranges from 1 to 500. For the next page, increase offset by limit.</p>
   <pre>curl 'http://127.0.0.1:8765/api/v1/assets?network=ethereum&amp;limit=10&amp;offset=0&amp;sort=symbol'
curl 'http://127.0.0.1:8765/api/v1/assets/x-nvda/history?field=total_supply&amp;limit=20'</pre><p>Collection responses include at, total, offset, limit and items. GET endpoints include assets, issuers, deployments, networks, reconciliation, sources, discrepancies, alerts and analytics/market-overview.</p></div>`;
 }
 async function exportFile(name){
   try{download(await checked(name),"text/csv;charset=utf-8","tsd-watch-"+d.at.slice(0,10)+"-"+name)}
   catch{problem("The file no longer matches this release. Reload before downloading.")}
 }
 desk.addEventListener("click",event=>{const el=event.target.closest("[data-file]");if(el)exportFile(el.dataset.file)});
 function render(){
   const [key,slug]=location.hash.slice(1).split("/");
   let arg="";try{arg=decodeURIComponent(slug||"")}catch{}
   const selected=["asset","observation"].includes(key)?"products":Object.hasOwn(views,key)?key:"overview";
   $("views").innerHTML=Object.entries(views).map(([k,label])=>`<a href="#${k}" ${k===selected?'aria-current="page"':""}>${label}</a>`).join("");
   if(key==="asset"&&assets.has(arg))asset(arg);
   else if(key==="observation"&&observations.has(arg)){
     const o=observations.get(arg);
     desk.innerHTML=heading("Observation",assets.get(o.asset_id).symbol+" · "+title(o.field),link("asset",o.asset_id,"← Product record"))+evidence(o);
   }else if(key==="asset"||key==="observation")desk.innerHTML=empty("Record unavailable in the current window.")+'<a href="#products">View products →</a>';
   else ({overview,positions,compare:sideBySide,products,comparisons:()=>compare(arg,false),alerts:()=>compare(arg,true),issuers:issuerView,networks,sources,developers})[selected](arg);
   document.title=(desk.querySelector("h2")?.textContent||views[selected])+" · TSD Watch";
 }
 window.addEventListener("hashchange",()=>{render();desk.focus({preventScroll:true});$("views").scrollIntoView()});
 render();
});

// Private position checks. Match exact deployments before considering any quantities.
// Inputs and analyst decisions are kept in the current document only.
function positionEngine(d, daily, now=Date.now()) {
  const columns=["symbol","network","address","quantity","as_of","booked_units"];
  const aliases=new Map(Object.entries({
    "1":"ethereum",eth:"ethereum",mainnet:"ethereum","ethereum-mainnet":"ethereum",
    "42161":"arbitrum-one",arbitrum:"arbitrum-one","10":"optimistic-ethereum",optimism:"optimistic-ethereum",
    "8453":"base","137":"polygon-pos",polygon:"polygon-pos","43114":"avalanche","avalanche-c-chain":"avalanche",
    "56":"binance-smart-chain",bsc:"binance-smart-chain","bnb-chain":"binance-smart-chain",
    "bnb-smart-chain":"binance-smart-chain","146":"sonic"
  }));
  function network(value) {
    const n=value.trim().toLowerCase().replace(/[\s_]+/g,"-").replace(/^eip155:/,"");
    return aliases.get(n)||n;
  }
  const address=s=>/^0x[0-9a-f]{40}$/i.test(s)?s.toLowerCase():s;
  function parse(raw){
    if(raw.length>1500000||raw.includes("\0"))throw Error("Choose a UTF-8 CSV up to 1.5 MB.");
    const src=raw.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n");
    const first=src.split("\n",1)[0],sep=first.includes("\t")?"\t":first.includes(";")?";":",";
    const records=csvRecords(src,sep,500);
    const header=(records.shift()||[]).map(s=>s.toLowerCase().replace(/[\s-]+/g,"_"));
    if(header.some(s=>!s)||new Set(header).size!==header.length)throw Error("Use unique, nonempty column names.");
    if(!columns.slice(0,3).every(c=>header.includes(c)))throw Error("Include the symbol, network and address headers. Download the template for an example.");
    if(!records.length)throw Error("Add at least one row after the header.");
    return records.map((cells,i)=>{
      if(cells.length!==header.length)throw Error("Record "+(i+2)+" has the wrong number of columns.");
      const row=Object.fromEntries(columns.map(c=>[c,cells[header.indexOf(c)]||""]));
      if(Object.values(row).some(s=>s.length>180||/[\u0000-\u001f]/.test(s)))throw Error("Check the length or line breaks in record "+(i+2)+".");
      return row;
    });
  }
  // Operate on base-ten integers, without rounding at the browser's floating-point precision.
  const decimal=s=>/^-?\d{1,40}(?:\.\d{1,36})?$/.test(s);
  function number(s){
    const [whole,fraction=""]=s.split(".");
    return [BigInt(whole+fraction),fraction.length];
  }
  function display(n,places){
    let s=(n<0n?-n:n).toString().padStart(places+1,"0");
    if(places)s=(s.slice(0,-places)+"."+s.slice(-places)).replace(/0+$/,"").replace(/\.$/,"");
    return (n<0n?"-":"")+s;
  }
  function multiply(a,b){
    const [x,i]=number(a),[y,j]=number(b);
    return display(x*y,i+j);
  }
  function subtract(a,b){
    const [x,i]=number(a),[y,j]=number(b),k=Math.max(i,j);
    return display(x*10n**BigInt(k-i)-y*10n**BigInt(k-j),k);
  }
  const products=new Map(d.assets.map(a=>[a.id,a]));
  const usable=o=>o.current===true&&!o.retained&&!o.stale&&o.validation==="ISSUER_CONFIRMED";
  const recent=(at,h)=>Number.isFinite(Date.parse(at))&&now-Date.parse(at)<=h*3600000&&now-Date.parse(at)>=-300000;
  const fresh=recent(d.at,12);
  const notices=daily?.values[0].network_checks;
  const confirmed=notices&&!daily.values[0].retained&&Array.isArray(notices.excluded_listings)&&recent(daily.manifest.signed_at,28)&&recent(notices.at,28);
  const observations=d.history.filter(o=>o.current===true);
  function reconcile(input,index){
    const row={record:index+1,...input,canonical_network:network(input.network),registered_symbol:"",asset_id:"",
      deployment_id:"",factor:"",effective_at:"",observation_id:"",source_url:"",observed_at:"",
      calculated_units:"",difference:"",calculation_valid_until:"",decision:"Pending"};
    const stop=(status,reason)=>Object.assign(row,{status,reason});
    const addr=address(input.address),net=row.canonical_network;
    if(!net||!addr||!input.symbol)return stop("Incomplete","Supply a product symbol, network and address.");
    const excluded=notices?.excluded_listings?.find(x=>network(x.chain)===net&&address(x.address)===addr);
    if(excluded){
      row.source_url="https://arashrahmaniii.github.io/tsv-watch/research.html";
      row.observed_at=notices.at;
      return stop(confirmed?"Excluded listing":"Prior exclusion","The signed directory excludes "+excluded.product+" on "+net+". "+excluded.reason+" Verify the original listing before making a change.");
    }
    const candidates=d.deployments.filter(x=>address(x.address)===addr);
    const matches=candidates.filter(x=>network(x.network)===net);
    if(!matches.length){
      if(candidates.length)return stop("Network mismatch","This address is listed on "+[...new Set(candidates.map(x=>x.network))].join(", ")+". Check the network with the source.");
      return stop("Unmapped","No matching deployment in this release. Request an exact network and address from the issuer.");
    }
    if(matches.length!==1)return stop("Ambiguous","Multiple registry entries share this identifier. Confirm the product independently.");
    const dep=matches[0],asset=products.get(dep.asset_id);
    if(!asset)return stop("Unmapped","No product record for this deployment.");
    row.asset_id=asset.id;row.registered_symbol=asset.symbol;row.deployment_id=dep.id;
    row.source_url=dep.reference_url;row.observed_at=asset.updated_at;
    if(dep.network==="stellar"?asset.symbol!==input.symbol:asset.symbol.toLowerCase()!==input.symbol.toLowerCase())
      return stop("Symbol mismatch","Registry symbol is "+asset.symbol+". Check the product and share class.");
    if(!fresh)return stop("Stale release","Evidence is over 12 hours old or undated. Await a new release.");
    if(!confirmed)return stop("Coverage gap","The daily exclusions could not be verified or are over 28 hours old. Recheck with a current directory.");
    const checks=d.reconciliation.filter(c=>c.asset_id===asset.id);
    if(checks.some(c=>["Identity","Issuer and ledger"].includes(c.rule)&&c.status!=="MATCH"))
      return stop("Identity review","A source identity check needs review. Open the product evidence.");
    if(!input.quantity&&!input.booked_units&&!input.as_of)return stop("Identifier match","The symbol, network and address match this registry entry. No quantity check requested.");
    if(!decimal(input.quantity)||(input.booked_units&&!decimal(input.booked_units)))
      return stop("Invalid quantity","Use signed decimal quantities without thousands separators or exponents.");
    let at=Date.parse(input.as_of);
    if(input.as_of&&(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(input.as_of)||!Number.isFinite(at)||new Date(at).toISOString().slice(0,19)!==input.as_of.slice(0,19)))
      return stop("Invalid time","Use an exact UTC instant such as 2026-12-22T12:00:00Z.");
    const factors=observations.filter(o=>o.asset_id===asset.id&&o.scope===dep.network&&o.field==="multiplier");
    const events=observations.filter(o=>o.asset_id===asset.id&&o.scope===dep.network&&o.field==="multiplier_event");
    const factor=factors[0];
    if(factors.length!==1||!events.length||!checks.some(c=>c.field==="multiplier"&&c.status==="MATCH"&&c.observation_a===factor.id))
      return stop("Factor unavailable","No confirmed issuer factor and matching history for this product and network. Quantity withheld.");
    const all=[factor,...events];
    if(all.some(o=>!usable(o)||!recent(o.observed_at,12)||!decimal(o.value_text)||number(o.value_text)[0]<=0n||o.unit!=="ratio")||
       events.some(o=>!Number.isFinite(Date.parse(o.effective_at))))
      return stop("Factor review","A required factor is stale, incomplete or unconfirmed.");
    const cutoff=Math.min(...all.map(o=>Date.parse(o.observed_at)),Date.parse(d.at));
    if(!input.as_of)at=cutoff;
    if(at>cutoff)return stop("After coverage","Time is later than the last covered issuer observation. Choose an earlier time or wait for an update.");
    const timeline=events.filter(o=>Date.parse(o.effective_at)<=cutoff).sort((a,b)=>Date.parse(a.effective_at)-Date.parse(b.effective_at));
    const selected=timeline.filter(o=>Date.parse(o.effective_at)<=at).at(-1);
    if(!selected)return stop("Before coverage","No effective factor at or before this time in the signed history.");
    if(subtract(timeline.at(-1).value_text,factor.value_text)!=="0"||timeline.some((e,i)=>{
      if(!i)return false;
      const prev=String(e.details?.previous??"");
      return Date.parse(e.effective_at)===Date.parse(timeline[i-1].effective_at)||!decimal(prev)||subtract(prev,timeline[i-1].value_text)!=="0";
    }))return stop("Factor review","The issuer history has a gap, overlap or inconsistent current value.");
    row.factor=selected.value_text;row.effective_at=selected.effective_at;row.observation_id=selected.id;
    row.observed_at=selected.observed_at;row.source_url=selected.url;row.as_of=new Date(at).toISOString().replace(".000Z","Z");
    // The earliest factor observation can age out before the manifest does.
    row.calculation_valid_until=new Date(Math.min(cutoff+12*3600000,
      Date.parse(daily.manifest.signed_at)+28*3600000,Date.parse(notices.at)+28*3600000)).toISOString();
    row.calculated_units=multiply(input.quantity,row.factor);
    if(!input.booked_units)return stop("Calculated","Quantity × issuer factor. Provide booked_units to compare.");
    row.difference=subtract(row.calculated_units,input.booked_units);
    return row.difference==="0"?stop("Units match","Calculated and booked units agree exactly."):
      stop("Unit difference","Calculated units minus booked units is "+row.difference+". Review the effective date and rounding policy.");
  }
  const review=r=>!["Units match","Identifier match","Calculated"].includes(r.status);
  const canExport=rows=>rows.every(r=>!r.calculated_units||now<=Date.parse(r.calculation_valid_until));
  return {parse,columns,reconcile,review,canExport,fresh,confirmed:!!confirmed};
}

function positionReview(d,manifestHash){
  const desk=$("desk");
  const demo=`symbol,network,address,quantity,as_of,booked_units
QQQx,ethereum,0xa753a7395cae905cd615da0b82a53e0560f250af,10,2026-12-20T12:00:00Z,10.034560758968376
QQQx,ethereum,0xa753a7395cae905cd615da0b82a53e0560f250af,10,2026-12-21T07:00:00Z,10.034560758968376
SNDKx,1,0xb63efbc28860c8097e341de1fcf59456161e9d98,12.5,2026-11-20T09:30:00Z,100
USDC,base,0x833589fcd6edb6e08f4c7c32d4f71b54bda02913,,,
NVDAx,polygon,0xc845b2894dbddd03858fd2d643b4ef725fe0849d,,,
bNVDA,BNB Chain,0xa34c5e0abe843e10461e2c9586ea03e55dbcc495,,,
COINx,ethereum,0x364f210f430ec2448fc68a49203040f6124096f0,7,2026-12-21T00:00:00Z,7`;
  const labels=["Pending","Reviewed","Escalate","Needs source"];
  let daily,waiting,kit,rows=[],raw="",query="",filter="",page=0,mode="input",sample=false;
  const per=20;
  const route=()=>Boolean($("position-app"));
  let checkOpenReview;
  const checkClock=()=>{
    if(route()&&mode==="results"&&!document.hidden)checkOpenReview?.();
  };
  setInterval(checkClock,60000);
  document.addEventListener("visibilitychange",checkClock);
  const link=(path,label)=>`<a href="#${path}" target="_blank" rel="noopener">${esc(label)}</a>`;
  function refreshCoverage(){
    if(mode==="input")kit=positionEngine(d,daily);
    const status=$("position-health");
    if(!status)return;
    const when=daily?utc(daily.manifest.signed_at):"unverified";
    status.classList.toggle("attention",!(kit.fresh&&kit.confirmed));
    status.textContent=!kit.fresh?"Evidence overdue. Calculations are withheld until a fresh release is available.":
      waiting?"Checking the signed daily exclusions…":kit.confirmed?"Daily exclusions verified · "+when:
      "Daily exclusions unavailable or overdue. Identifiers need review and calculations are withheld.";
    if($("run-positions"))$("run-positions").disabled=!!waiting;
    $("retry-directory").hidden=!!waiting||kit.confirmed;
  }
  async function loadDaily(){
    if(waiting)return;
    waiting=true;refreshCoverage();
    try {daily=await readRelease("verify/",["watch.json"],"");}
    catch {daily=undefined;}
    finally {waiting=false;if(route())refreshCoverage();}
  }
  function render(){
    desk.innerHTML=`<div id="position-app">
      <div class="bar"><div><h2>Check positions</h2><p>Match token identifiers and compare booked units with dated issuer factors.</p></div>
        <div class="actions"><a href="./#serve" class="button">Team pilot · €99/month</a></div>
      </div>
      <div class="pos-state"><span id="position-health" role="status"></span><button id="retry-directory" hidden>Retry verification</button>
        <a href="#sources/failed">${d.summary.failed_sources} failed source routes</a>
      </div>
      <div id="positions-content"></div></div>`;
    $("retry-directory").onclick=()=>{if(mode==="results")input();loadDaily()};
    if(mode==="input"){input();refreshCoverage();}
    else {refreshCoverage();results();}
    if(!daily&&!waiting&&mode==="input")loadDaily();
  }
  function input(){
    mode="input";
    checkOpenReview=undefined;
    $("positions-content").innerHTML=`<div class="position-layout">
    <section class="panel pad pos-in">
      <div class="pos-heading"><h3>Import a CSV</h3><span>Up to 500 rows</span></div>
      <p>Only this tab reads your positions. They stay out of URLs, browser storage and onboarding requests.</p>
      <label id="drop-positions" class="pos-drop" for="positions-file">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15v4a2 2 0 002 2h12a2 2 0 002-2v-4M12 16V3m-5 5 5-5 5 5"/></svg>
        <strong>Choose a CSV or drop it here</strong><span>UTF-8 · 1.5 MB maximum</span>
        <input id="positions-file" type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values">
      </label>
      <div class="pos-heading"><label for="positions-paste">Or paste rows with headers</label><button class="pos-link" id="position-template">CSV template</button></div>
      <textarea id="positions-paste" rows="5" spellcheck="false" autocorrect="off" autocomplete="off" autocapitalize="off" placeholder="symbol,network,address,quantity,as_of,booked_units"></textarea>
      <p id="position-error" role="alert" hidden></p>
      <div class="actions"><button id="run-positions" class="primary">Check positions</button>
        <button id="example-positions">Use example</button><button id="clear-positions" class="pos-link">Clear</button>
      </div>
      <p id="example-status" role="status"></p>
    </section>
    <aside class="pos-aside">
      <section class="panel pad">
        <div class="pos-heading"><h3>What gets checked</h3></div>
        <ol class="pos-guide"><li><b>Token identity</b><p>Use the product symbol, network and address. A stock ticker alone cannot identify a token.</p></li>
        <li><b>Historical factor</b><p>Optionally enter the raw token quantity and UTC time. We use the last effective factor in the signed issuer history.</p></li>
        <li><b>Booked units</b><p>Include your recorded units to calculate the exact difference. Missing evidence leaves the result blank.</p></li></ol>
        <details><summary>CSV fields and supported networks</summary>
          <p>Required headers are <code>symbol</code>, <code>network</code> and <code>address</code>. Use the issuer account for Stellar with its exact asset code, or the asset ID for Algorand.</p>
          <p>${esc([...new Set(d.deployments.map(x=>x.network))].sort().join(" · "))}. You can also use numeric EVM chain IDs. <a href="#networks" target="_blank" rel="noopener">View registry</a></p>
          <p>Optional columns are <code>quantity</code>, <code>as_of</code> (for example 2026-12-22T12:00:00Z) and <code>booked_units</code>. Without a time we use the last covered issuer observation. Use plain decimal numbers. Other columns are ignored.</p>
          <p>Historical factors apply to today’s registry match. This does not establish historical ownership, legal rights or redemption terms. Repeated rows remain separate.</p>
        </details>
      </section>
      <p class="pos-note"><b>${d.assets.length} products · ${d.deployments.length} deployments</b><br>Evidence checked ${esc(utc(d.at))}. The directory covers more securities than the deployment registry.</p>
    </aside></div>`;
    const box=$("positions-paste"),file=$("positions-file"),drop=$("drop-positions"),err=$("position-error");
    function message(msg=""){err.hidden=!msg;err.textContent=msg;}
    let ticket=0;
    function set(value,example=false){
      ticket++;
      sample=example;raw=value;box.value=value;message();
      $("example-status").textContent=sample?"Seven example rows use public identifiers and fictional quantities.":"";
    }
    set(raw,sample);
    box.oninput=()=>{ticket++;raw=box.value;sample=false;$("example-status").textContent="";message()};
    $("example-positions").onclick=()=>{set(demo,true);$("run-positions").focus()};
    $("clear-positions").onclick=()=>{rows=[];query=filter="";set("");box.focus()};
    $("position-template").onclick=()=>download(kit.columns.join(",")+"\r\n","text/csv;charset=utf-8","tsd-watch-template.csv");
    async function read(files){
      set("");
      const id=ticket;
      try {
        if(files.length!==1||files[0].size>1500000)throw Error("Choose one file up to 1.5 MB.");
        const value=new TextDecoder("utf-8",{fatal:true}).decode(await files[0].arrayBuffer());
        if(id===ticket&&box.isConnected&&!box.value)set(value);
      } catch(e){if(id===ticket)message(e instanceof TypeError?"Choose a UTF-8 encoded file.":e.message)}
    }
    file.onchange=()=>{if(file.files.length)read([...file.files]);file.value=""};
    drop.ondragover=e=>{e.preventDefault();drop.classList.add("over")};
    drop.ondragleave=()=>drop.classList.remove("over");
    drop.ondrop=e=>{e.preventDefault();drop.classList.remove("over");read([...e.dataTransfer.files])};
    $("run-positions").onclick=()=>{
      try{
        refreshCoverage();
        raw=box.value;ticket++;
        rows=kit.parse(raw).map(kit.reconcile);
        page=0;query=filter="";mode="results";results();
        $("position-summary").focus();
      }catch(e){message(e.message);box.focus()}
    };
  }

  function results(){
    const n=rows.filter(kit.review).length;
    const counts=[[rows.length,"Positions"],[n,"Need review"],[rows.filter(r=>r.status==="Unit difference").length,"Unit differences"],[rows.filter(r=>r.decision==="Pending").length,"Pending decisions"]];
    const tag=sample?"Example review":"Position review";
    $("positions-content").innerHTML=`<div class="bar"><h3 id="position-summary" tabindex="-1">${tag}</h3>
      <div class="actions"><button id="edit-positions">Edit input</button><button id="remove-positions">Clear session</button></div></div>
      <div class="metrics panel">${counts.map(([v,k],i)=>`<div><b ${i===3?'id="pending-count"':""}>${v}</b>${k}</div>`).join("")}</div>
      <section class="panel pos-results">
        <div class="filter"><input type="search" aria-label="Search positions" placeholder="Symbol, address or network" id="position-query">
        <select id="position-filter" aria-label="Filter results"><option value="">All results</option><option value="review">Needs review</option>
          ${labels.map(s=>`<option value="${s}">${s}</option>`).join("")}</select><button id="pos-reset">Reset</button>
        <div class="actions"><button id="pos-csv" class="primary">Export view CSV</button><button id="pos-json">Full audit JSON</button></div></div>
        <div id="position-rows"></div>
        <div class="line pagination"><span id="position-range" role="status"></span><div class="actions"><button id="pos-prev">Previous</button><button id="pos-next">Next</button></div></div>
      </section>
      <p class="pos-note">Select a row for sources and calculation details. Your decisions last until you clear, reload or recheck the file. Downloads contain your positions in plain text. Import quantity fields as text to preserve all digits.</p>
      <p class="pos-note">Evidence signed ${esc(utc(d.at))}. These calculations describe issuer factors, not custody or settlement. <a href="#developers">Methods and source files</a></p>`;
    const q=$("position-query"),select=$("position-filter");
    q.value=query;select.value=filter;
    const fields=["record",...kit.columns,"status","reason","decision","canonical_network","registered_symbol","asset_id","deployment_id","factor","effective_at","calculated_units","difference","calculation_valid_until","source_url","observation_id","observed_at"];
    const audit={example:sample,evidence_at:d.at,evidence_sha256:manifestHash,directory_at:daily?.manifest.signed_at||"",directory_sha256:daily?.manifestHash||"",exclusions_current:kit.confirmed};
    function updateReview(){
      const currentCoverage=positionEngine(d,daily);
      if(kit.fresh===currentCoverage.fresh&&kit.confirmed===currentCoverage.confirmed&&currentCoverage.canExport(rows))return true;
      $("position-health").textContent="Coverage has expired. Reload and recheck before exporting. Your current results reflect the earlier check.";
      $("position-health").classList.add("attention");
      $("pos-csv").disabled=$("pos-json").disabled=true;
      return false;
    }
    let view;
    function draw(){
      const term=query.trim().toLowerCase();
      view=rows.filter(r=>(!filter||(filter==="review"?kit.review(r):r.decision===filter))&&
        [r.symbol,r.network,r.address,r.status,r.canonical_network,r.registered_symbol].join(" ").toLowerCase().includes(term));
      page=Math.min(page,Math.max(0,Math.ceil(view.length/per)-1));
      const from=page*per,to=Math.min(view.length,from+per);
      $("position-range").textContent=(view.length?from+1:0)+"–"+to+" of "+view.length+" rows";
      $("pos-prev").disabled=page===0;$("pos-next").disabled=to>=view.length;
      $("pos-csv").disabled=!view.length||!updateReview();
      $("pending-count").textContent=rows.filter(r=>r.decision==="Pending").length;
      $("position-rows").innerHTML=view.length?`<div class="pos-row pos-labels"><span>Product / row</span><span>Network / address</span><span>Result</span><span>Calculated / booked</span><span>Decision</span></div>`+
        view.slice(from,to).map(r=>{
          const short=r.address.length>20?r.address.slice(0,8)+"…"+r.address.slice(-6):r.address;
          const values=[["Input address",r.address],["Registered symbol",r.registered_symbol],["Registry network key",r.canonical_network],
            ["Raw quantity",r.quantity],["At UTC",r.as_of],["Issuer factor",r.factor],["Effective from",r.effective_at],["Calculated − booked",r.difference],["Source observation",r.observed_at]];
          return `<details class="record"><summary class="pos-row" id="row-${r.record}">
              <span><b>${esc(r.symbol||"Missing symbol")}</b><small>Row ${r.record}</small></span>
              <span>${esc(r.network||"—")}<small><code>${esc(short||"Missing address")}</code></small></span>
              <span class="badge ${kit.review(r)?"REVIEW":"MATCH"}">${esc(r.status)}</span>
              <span class="pos-number">${esc(r.calculated_units||"—")}<small>Booked ${esc(r.booked_units||"—")}</small></span>
              <span class="decision">${esc(r.decision)}</span></summary>
            <div class="pos-detail"><div><strong>${esc(r.reason)}</strong>
              <dl>${values.filter(([,v])=>v).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
              <div class="actions">${r.asset_id?link("asset/"+encodeURIComponent(r.asset_id),"Product evidence"):""}
                ${r.observation_id?link("observation/"+encodeURIComponent(r.observation_id),"Factor observation"):""}
                ${r.source_url?anchor(r.source_url,"Source"):""}</div></div>
              <label>Review decision<select data-decision="${r.record}">${labels.map(s=>`<option ${s===r.decision?"selected":""}>${s}</option>`).join("")}</select></label>
            </div></details>`;
        }).join(""):'<p class="empty">No rows match. Reset the filters to see all positions.</p>';
    }
    $("position-rows").onchange=event=>{
      const control=event.target.closest("[data-decision]");if(!control)return;
      const r=rows[Number(control.dataset.decision)-1];
      r.decision=control.value;
      if(labels.includes(filter)){draw();select.focus();}
      else {$("row-"+r.record).querySelector(".decision").textContent=r.decision;$("pending-count").textContent=rows.filter(x=>x.decision==="Pending").length;}
    };
    q.oninput=select.onchange=()=>{query=q.value;filter=select.value;page=0;draw()};
    $("pos-reset").onclick=()=>{q.value=select.value="";q.oninput()};
    for(const [id,delta] of [["pos-prev",-1],["pos-next",1]])$(id).onclick=()=>{page+=delta;draw();q.focus()};
    $("edit-positions").onclick=()=>{input();refreshCoverage();$("positions-paste").focus()};
    $("remove-positions").onclick=()=>{rows=[];raw=query=filter="";sample=false;input();refreshCoverage();$("positions-paste").focus()};
    const filename="tsd-watch-"+(sample?"example-":"")+"positions-"+d.at.slice(0,10);
    $("pos-csv").onclick=()=>updateReview()&&csv([[...fields,...Object.keys(audit)],...view.map(r=>[...fields.map(k=>r[k]),...Object.values(audit)])],filename);
    $("pos-json").onclick=()=>updateReview()&&download(JSON.stringify({schema:"tsv-watch/positions-1",...audit,rows},null,2),"application/json",filename+".json");
    checkOpenReview=updateReview;
    updateReview();
    draw();
  }
  return render;
}
