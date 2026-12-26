"use strict";
start(["latest.json"], ({values:[d],manifest,checked})=>{
 const desk=$("desk"), byId=rows=>new Map(rows.map(x=>[x.id,x]));
 const assets=byId(d.assets), observations=byId(d.history), issuers=byId(d.issuers);
 const views={overview:"Overview",products:"Products",comparisons:"Comparisons",issuers:"Issuers",networks:"Networks",sources:"Sources",alerts:"Alerts",developers:"Developers"};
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
 const statuses={CONFLICTING:"Different values",REVIEW:"Review movement",STALE:"Stale evidence",UNAVAILABLE:"Missing evidence",INCOMPARABLE:"Different scope or time",OBSERVED:"Single observation",MATCH:"Within tolerance"};
 const rank=x=>Object.keys(statuses).indexOf(x.status);
 const queue=[...checks].sort((a,b)=>rank(a)-rank(b)||a.asset_id.localeCompare(b.asset_id));
 function overview(){
   const s=d.summary, groups=Object.entries(statuses).reverse().filter(([key])=>s.statuses[key]);
   const stale=uniq(checks.filter(c=>c.status==="STALE").map(x=>x.asset_id)).length;
   const mix=groups.map(([k,label])=>`<a href="#comparisons/${k}" class="${k}" title="${label}" aria-label="${label}" style="flex:${s.statuses[k]}"></a>`).join("");
   const legend=groups.map(([k,label])=>`<a href="#comparisons/${k}" class="${k}"><i></i><span>${label}</span><b>${s.statuses[k]}</b> ›</a>`).join("");
   const classes=uniq(d.assets.map(a=>a.category)).map(c=>`<a href="${href("products",c)}">${esc(c)}<b>${d.assets.filter(a=>a.category===c).length} ›</b></a>`).join("");
   const changes=checks.filter(c=>c.rule==="Supply movement"&&c.difference!=null&&/[1-9]/.test(c.difference));
   const last=d.corporate_actions.filter(x=>x.effective_at<=d.at).slice(0,4);
   desk.innerHTML=metrics([[s.assets,"Products tracked"],[s.issuers,"Mapped issuers"],[s.networks,"Active networks"],[s.deployments,"Token deployments"]])+
    `<div class="grid2"><div class="panel pad"><div class="tools" style="padding:0"><h2>${checks.length} checks</h2><a href="#comparisons">Compare values →</a></div>
    <div class="track">${mix}</div><div class="legend">${legend}</div><p class="mini gap">A match applies to one field. Two RPC nodes can read the same ledger, and two reports can share one issuer.</p></div>
    <div>${block("Review queue",`<p>${d.assets.filter(a=>a.conflicts.length).length} products with conflicts · ${stale} with stale checks</p>
    <div class="actions"><a class="button primary" href="#alerts/active">${active.length} active alerts →</a><a href="#sources/failed">${s.failed_sources} failed sources →</a></div>`)}
    <div class="gap">${block("Product mix",`<div class="counts">${classes}</div><p class="mini">Total tokenized value unavailable. We count each product once and keep network supply separate. Comparable valuations are missing.</p>`)}</div></div></div>`+
    heading("Latest activity","Changes between observed blocks and the most recent effective corporate actions.",downloadChecks)+
    `<div class="panel">${changes.map(c=>`<div class="line">${product(c.asset_id)}<div>${text(c.rule)} · ${esc(c.relative_pct??"Unknown")}%</div>${link("comparisons",c.id,"View change →")}</div>`).join("")}
    ${last.map(r=>`<div class="line">${product(r.asset_id)}<span>${text(r.action_type)}${r.ratio?" · Factor "+esc(r.ratio):""}</span><span class="muted">${when(r.effective_at)}</span>${link("observation",r.observation_id,"Trace event →")}</div>`).join("")}
    ${changes.length+last.length?"":empty("No changes reported yet.")}</div>`;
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
       "NAV "+text(a.nav??"—")+tiny("AUM "+(a.aum??"—")),badge(a.status)+tiny(when(a.updated_at))]);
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
   desk.innerHTML=heading("Sources","Each row is a request route. Successful retrieval can still leave fields empty. A request may supply data for multiple products.");
   const sorted=[...d.sources].sort((a,b)=>Number(b.status==="failed")-Number(a.status==="failed"));
   directory(sorted,["Provider / route","Last success","Last failed","Request history","Status"],
   [["states",x=>x.status],["providers",x=>x.provider],["kinds",x=>x.kind],["products",x=>x.assets.map(k=>assets.get(k)?.symbol)]],
   (s,h)=>`<details class="record">${columns(h,[esc(s.provider)+tiny(s.id),when(s.last_success)+tiny(s.cadence),s.last_failed?when(s.last_failed):"—",
     esc((s.successes||0)+" OK · "+(s.failures||0)+" failed")+tiny((s.rate_limits||0)+" rate limits"),badge(s.status)+tiny(s.error||((s.observations??"Unknown")+" readings"))],"summary","source")}
     <div class="box">${anchor(s.url,s.url)}${detail([["Type",text(s.kind)],["Dependency",text(s.dependency)],["Last attempt",when(s.latest_attempt)],["Processed",when(s.processed_at)],["Usage",text(s.restrictions)],
     ["Products seen",s.assets.map(product).join(" · ")||"None"],["Queue","Batch processing. Backlog unavailable."]])}</div></details>`,arg);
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
       <div class="tools" style="padding:0"><span>${when(records[0][0])}${tiny(money(records[0][1]))}</span><span>${when(records.at(-1)[0])}${tiny(money(records.at(-1)[1]))}</span></div>
       ${tiny(records.length+" points by effective date where available, otherwise observation time. Select a point for the original value.")}`;
     }
     $("series").onchange=draw;draw();
    }),"");
 }
 function asset(k){
   const a=assets.get(k),token=d.tokens.find(x=>x.asset_id===k),deps=of(d.deployments,k),list=of(checks,k),rows=of(d.history,k),cases=of(alerts,k);
   const actions=of(d.corporate_actions,k);
   const issuer=issuers.get(a.issuer_id);
   desk.innerHTML=heading(a.symbol+" · "+a.name,a.category+" · "+a.platform,'<a href="#products">← All products</a><button id="print">Print / PDF</button>')+
   `<div class="grid2">${block("Product record",detail([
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
   <div class="panel pad gap"><h3>Read API · self-hosted</h3><p>The public site serves signed files only. Run the query service against an ingested database to use the <a href="evidence.openapi.json">OpenAPI specification</a> and interactive /docs. Offset starts at zero. Limit ranges from 1 to 500. For the next page, increase offset by limit.</p>
   <pre>curl 'http://127.0.0.1:8765/api/v1/assets?network=ethereum&amp;limit=10&amp;offset=0&amp;sort=symbol'
curl 'http://127.0.0.1:8765/api/v1/assets/x-nvda/history?field=total_supply&amp;limit=20'</pre><p>Collection responses include at, total, offset, limit and items. GET endpoints include assets, issuers, deployments, networks, reconciliation, sources, discrepancies, alerts and analytics/market-overview.</p></div>`;
 }
 async function exportFile(name){
   try{download(await checked(name),"text/csv;charset=utf-8","tsv-watch-"+d.at.slice(0,10)+"-"+name)}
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
   else ({overview,products,comparisons:()=>compare(arg,false),alerts:()=>compare(arg,true),issuers:issuerView,networks,sources,developers})[selected](arg);
   document.title=(desk.querySelector("h2")?.textContent||views[selected])+" · TSV Watch";
 }
 window.addEventListener("hashchange",()=>{render();desk.focus({preventScroll:true});$("views").scrollIntoView()});
 render();
});
