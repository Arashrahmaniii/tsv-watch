"use strict";
start(["assets.json"],({values:[data],checked,manifestHash})=>{
  const rows=data.assets, distinct=k=>[...new Set(rows.map(r=>r[k]))].sort();
  const fresh=rows.filter(r=>r.status==="fresh").length;
  totals([[distinct("ticker").length,"Assets"],[rows.length,"Deployments"],[distinct("chain").length,"Networks"],[fresh+" / "+rows.length,"Latest reads succeeded"]]);
  for(const key of ["chain","category"])for(const value of distinct(key))$(key).add(new Option(value,value));
  const fmt=(n,sign=false)=>{
    if(n==null)return "—";
    const [int,dec]=n.split(".");
    const digits=int.replace(/\B(?=(\d{3})+(?!\d))/g,",");
    const result=digits+(dec?"."+dec.slice(0,6).replace(/0+$/,""):"");
    const more=!!dec&&/[1-9]/.test(dec.slice(6));
    return (sign&&!n.startsWith("-")&&/[1-9]/.test(n)?"+":"")+result.replace(/\.$/,"")+(more?"…":"");
  };
  let view=[];
  async function historyPanel(){
    const select=$("instrument"),range=$("scrub"),period=$("window");
    for(const row of rows)select.add(new Option(row.ticker+" · "+row.chain,row.id));
    const key=row=>row.network+"-"+row.ticker;
    const initial=rows.find(r=>key(r)===location.hash.slice(1))||rows.find(r=>r.ticker==="USDC"&&r.network==="ethereum")||rows[0];
    if(!initial){$("trend-status").textContent="No deployments in this release.";return;}
    select.value=initial.id;
    let history;
    try{
      const [fields,...records]=csvRecords(decoder.decode(await checked("ledger-history.csv")),",",50000);
      if(!["published_at","ticker","network","address","measure","quantity","status","observed_at"].every(k=>fields.includes(k)))throw Error();
      history=records.filter(r=>r.length===fields.length).map(r=>Object.fromEntries(fields.map((f,i)=>[f,r[i]])));
    }catch{
      $("trend-status").textContent="History could not be verified or read. The directory below uses the separately verified asset file.";
      select.disabled=period.disabled=true;return;
    }
    function draw(){
      const asset=rows.find(r=>r.id===select.value);
      const end=Date.parse(data.at),start=end-Number(period.value)*86400000;
      const series=history.filter(r=>r.ticker===asset.ticker&&r.network===asset.network&&r.address===asset.address&&
        r.measure===asset.measure&&r.status==="fresh"&&Date.parse(r.published_at)<=end&&
        Date.parse(r.observed_at)>=start&&Date.parse(r.observed_at)<=end&&/^\d{1,80}(?:\.\d{1,40})?$/.test(r.quantity))
        .sort((a,b)=>Date.parse(a.observed_at)-Date.parse(b.observed_at));
      $("trend").hidden=!series.length;$("points-csv").disabled=!series.length;
      $("trend-status").textContent=series.length?`${series.length} successful readings · ${asset.name} · ${asset.chain}`:"No successful readings in this window. Try a longer range or another deployment.";
      if(!series.length)return;
      const scale=Math.max(...series.map(r=>r.quantity.split(".")[1]?.length||0));
      const values=series.map(r=>{
        const [whole,fraction=""]=r.quantity.split(".");
        return BigInt(whole+fraction.padEnd(scale,"0"));
      });
      const low=values.reduce((a,b)=>a<b?a:b),high=values.reduce((a,b)=>a>b?a:b);
      const exact=value=>{
        const [whole,part]=value.split(".");
        return whole.replace(/\B(?=(\d{3})+(?!\d))/g,",")+(part?"."+part:"");
      };
      $("bounds").textContent=high===low?"Unchanged across these readings":
        "Low "+exact(series[values.indexOf(low)].quantity)+" · High "+exact(series[values.indexOf(high)].quantity);
      const first=Date.parse(series[0].observed_at),span=Date.parse(series.at(-1).observed_at)-first;
      const xs=series.map(r=>span?10+660*(Date.parse(r.observed_at)-first)/span:340);
      const ys=values.map(v=>high===low?70:130-Number((v-low)*12000n/(high-low))/100);
      const dots=series.map((r,i)=>`<circle cx="${xs[i]}" cy="${ys[i]}" r="3"><title>${esc(r.observed_at)} · ${esc(r.quantity)}</title></circle>`).join("");
      $("plot").innerHTML=`<svg viewBox="0 0 680 140" role="img" aria-label="${esc(asset.ticker)} on ${esc(asset.chain)} · ${series.length} measured quantities"><path d="M10 10H670 M10 70H670 M10 130H670"/>${dots}<circle id="marker" r="6"/></svg>`;
      $("measure").textContent=asset.measure;
      $("trend-start").textContent=utc(series[0].observed_at);
      $("trend-end").textContent=utc(series.at(-1).observed_at);
      $("open-deployment").href="#"+encodeURIComponent(key(asset));
      $("open-deployment").onclick=()=>{$("reset").click();const entry=$(key(asset));if(entry)entry.open=true;};
      function show(){
        const i=Number(range.value),r=series[i];
        $("quantity").textContent=exact(r.quantity)+" "+r.ticker;
        $("point-date").textContent=utc(r.observed_at);
        $("point-change").textContent=r.change&&r.compared_at?`Change ${exact(r.change)} since ${utc(r.compared_at)}`:"No prior reading for comparison";
        range.setAttribute("aria-valuetext",r.observed_at+" · "+r.quantity+" "+r.ticker);
        $("marker").setAttribute("cx",xs[i]);$("marker").setAttribute("cy",ys[i]);
      }
      range.max=series.length-1;range.value=range.max;range.disabled=series.length===1;
      range.oninput=show;show();
      $("points-csv").onclick=()=>{
        const keys=["ticker","network","address","measure","quantity","observed_at","change","compared_at","height","source","explorer"];
        csv([[...keys,"signed_utc","manifest_sha256"],...series.map(r=>[...keys.map(k=>r[k]),data.at,manifestHash])],"tsd-watch-history-"+asset.ticker+"-"+asset.network);
      };
    }
    select.onchange=period.onchange=draw;draw();
  }
  function render(){
    const term=$("q").value.trim().toLowerCase();
    view=rows.filter(r=>(!$("chain").value||r.chain===$("chain").value)&&(!$("category").value||r.category===$("category").value)&&
      [r.name,r.chain,r.address,r.ticker].join(" ").toLowerCase().includes(term));
    $("counter").textContent=view.length+" of "+rows.length+" deployments · select a row for source details";
    $("csv").disabled=!view.length;
    $("items").innerHTML=view.map(r=>{
      const warn=r.status!=="fresh", href=location.pathname+"#"+encodeURIComponent(r.network+"-"+r.ticker);
      return '<details class="record" id="'+esc(r.network+"-"+r.ticker)+'"><summary class="asset">'+
       '<span><b>'+esc(r.ticker)+'</b><small>'+esc(r.name)+'</small></span><span>'+esc(r.chain)+'<small>'+esc(r.category)+'</small></span>'+
       '<span class="value">'+fmt(r.quantity)+'<small>'+esc(r.measure)+'</small></span><span class="value">'+fmt(r.change,true)+'<small>'+(r.compared_at?"From "+utc(r.compared_at):"No comparison")+'</small></span>'+
       '<span class="badge '+(warn?"warn":"")+'">'+esc(warn?r.status:"Read")+' <i aria-hidden="true"></i></span></summary>'+
       '<div class="detail"><div><strong>'+esc(r.chain)+(r.chain_id?" · Chain ID "+r.chain_id:"")+'</strong><code>'+esc(r.address)+'</code>'+
       '<p>Observed '+esc(utc(r.observed_at))+(r.height?" · "+(r.network==="stellar"?"Ledger ":"Block ")+esc(r.height):"")+'</p>'+
       (r.block_hash?'<code>'+esc(r.block_hash)+'</code>':'')+'</div><div><strong>Full quantity</strong><code>'+esc(r.quantity??"Unavailable")+' '+esc(r.ticker)+'</code>'+
       '<p>Change in units · '+esc(r.change??"Unavailable")+'</p><div class="actions">'+anchor(r.source,"Product source")+anchor(r.explorer,"Ledger record")+'<a href="'+esc(href)+'">Permalink</a></div></div></div></details>';
    }).join("")||'<p class="empty">No deployment matched. Try a different symbol or network.</p>';
  }
  for(const key of ["q","category","chain"])$(key).oninput=render;
  $("reset").onclick=()=>{$("q").value=$("category").value=$("chain").value="";render();};
  $("print").onclick=()=>window.print();
  $("csv").onclick=()=>{
    const fields=["ticker","name","category","network","chain_id","address","measure","quantity","change","compared_at","status","observed_at","height","block_hash","block_at","source","explorer"];
    csv([[...fields,"signed_utc","manifest_sha256"],...view.map(r=>[...fields.map(k=>r[k]),data.at,manifestHash])],"tsd-watch-rwa-"+data.at.slice(0,10));
  };
  render();
  historyPanel().catch(()=>{$("trend-status").textContent="Could not display history. Use the ledger history CSV below.";$("trend").hidden=true;});
  const deepLink=()=>{
    const item=$(location.hash.slice(1));
    if(item?.classList.contains("record")){item.open=true;requestAnimationFrame(()=>item.scrollIntoView());}
  };
  addEventListener("hashchange",deepLink);setTimeout(deepLink,0);
});
