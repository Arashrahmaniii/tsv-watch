"use strict";
start(["assets.json"],({values:[data]})=>{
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
    csv([fields,...view.map(r=>fields.map(k=>r[k]))],"tsv-rwa-"+data.at.slice(0,10));
  };
  render();
  const deepLink=()=>{
    const item=$(location.hash.slice(1));
    if(item?.classList.contains("record")){item.open=true;requestAnimationFrame(()=>item.scrollIntoView());}
  };
  addEventListener("hashchange",deepLink);setTimeout(deepLink,0);
});
