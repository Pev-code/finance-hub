// ===== DATA & STATE =====
var CATS = {
  "Salary":{icon:"\u{1F4B0}",color:"#22c55e",kw:["Salary"]},
  "Rent & Housing":{icon:"\u{1F3E0}",color:"#f59e0b",kw:["Better Homes","Cheque payment"]},
  "Groceries":{icon:"\u{1F6D2}",color:"#3b82f6",kw:["Kibsons","Amazon grocery","Amazon now","Spinneys","Carrefour","Noon"]},
  "Transport":{icon:"\u{1F697}",color:"#8b5cf6",kw:["Careem","Salik","Bolt","Dubai Taxi","National Taxi","Eppco","National Parking","Blue Water Parking","The valet","Trukker"]},
  "Dining & Coffee":{icon:"☕",color:"#ec4899",kw:["Cafe Nero","Paymob one life kitch","Restaurant","Poke Poke","PAUL","Maiz Tacos","Kitchen","kitch","Deliveroo","Tim Hortons","Baba roma","Texas road house","Darkom","Al Mashawi","Kabab and seafood","Little neighborhood","25 Hours"]},
  "Utilities":{icon:"⚡",color:"#f97316",kw:["Dubai Electricity","Du auto pay","DU Apple Pay","Management","Urbanclap","Justlife","Tips & Toes","Flap gents salon","Bait Al Ward"]},
  "Shopping":{icon:"\u{1F6CD}️",color:"#06b6d4",kw:["Ounass","Amazon ae","Amazon","Landmarkgroup","Namshi","Maison Flaneur","Bloomingdales","Home Centre","Mango","Stradivarius","Games workshop","Beside trading","Yateem optics","Mmi arabian","Marina retail"]},
  "Healthcare":{icon:"\u{1F3E5}",color:"#14b8a6",kw:["Prime Medical","Pharmacy","Life Pharmacy"]},
  "Travel & Leisure":{icon:"✈️",color:"#a855f7",kw:["Emirates","Al badayer retreat","booking.com","Booking","Vox Cinemas","Entertainer","Al Maha","Al habtoor polo","Bluewaters","Volante Life","Friends av","Qlub friends"]},
  "Government & Admin":{icon:"\u{1F3DB}️",color:"#64748b",kw:["Smart Dubai Government","Expert Attestation"]},
  "Savings Transfer":{icon:"\u{1F3E6}",color:"#0ea5e9",kw:["FlexiSavings","FlexiSaver","Colchon","Fixed Saving","Interactive Brokers","New house","to Flex","Flex to"]},
  "Family Transfer":{icon:"\u{1F468}‍\u{1F469}‍\u{1F467}",color:"#d946ef",kw:["Family account"]},
  "Interest & Cashback":{icon:"✨",color:"#10b981",kw:["Interest","Cashback reward"]},
  "Credit Card":{icon:"\u{1F4B3}",color:"#e879f9",kw:["Credit Repayment"]},
  "Subscriptions":{icon:"\u{1F4F1}",color:"#6366f1",kw:["Netflix","Spotify","Apple","Google Storage","ChatGPT","Promotional Campaign for Digital Subscriptions"]},
  "Personal Transfer":{icon:"\u{1F4B8}",color:"#78716c",kw:["From DEWA","ADCB","Mls om"]},
  "Fees":{icon:"\u{1F4CB}",color:"#ef4444",kw:["fee","Fees"]},
  "Other":{icon:"\u{1F4E6}",color:"#94a3b8",kw:[]},
};
var INTERNAL = new Set(["Savings Transfer","Family Transfer","Personal Transfer","Partner Contribution"]);
var MNAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
var SK = "finance-hub-data";
var RK = "finance-hub-rules";

// Only these CSV columns are kept. IBAN, account number, card number and
// balance are dropped at import so they are never stored or exported.
var KEEP = ["Date","Amount","Ref. number","Description","Transaction type","Account type"];
function keepFields(r){
  var o={};
  KEEP.forEach(function(k){o[k]=r[k]==null?"":String(r[k]);});
  return o;
}

// "Similar" transactions share the same description once numbers and
// punctuation are removed, e.g. "CAREEM RIDE 48213" and "Careem Ride 99120".
function normDesc(d){
  var n=d.toLowerCase().replace(/[0-9]+/g," ").replace(/[^a-zÀ-ɏ؀-ۿ]+/g," ").replace(/\s+/g," ").trim();
  return n||d.toLowerCase().trim();
}
var PK = "finance-hub-private-keywords";

// Private keywords (people's names) are not in this file. They live on the
// device as {category:[keywords]} and are merged into CATS at startup, so
// categorize() behaves exactly as if they were listed above.
var BASE_KW = {};
Object.keys(CATS).forEach(function(c){BASE_KW[c]=CATS[c].kw.slice();});
var privKw = {};
function applyPrivKw(){
  Object.keys(CATS).forEach(function(c){
    var extra=Array.isArray(privKw[c])?privKw[c].filter(function(k){return typeof k==="string"&&k;}):[];
    CATS[c].kw=BASE_KW[c].concat(extra);
  });
}

// Storage: one IndexedDB key-value store, same keys and data shapes as before.
var dbP=null;
function openDB(){
  if(!dbP)dbP=new Promise(function(res,rej){
    var rq=indexedDB.open("finance-hub",1);
    rq.onupgradeneeded=function(){rq.result.createObjectStore("kv");};
    rq.onsuccess=function(){res(rq.result);};
    rq.onerror=function(){rej(rq.error);};
  });
  return dbP;
}
function idb(mode,fn){
  return openDB().then(function(db){return new Promise(function(res,rej){
    var tx=db.transaction("kv",mode);
    var rq=fn(tx.objectStore("kv"));
    tx.oncomplete=function(){res(rq.result);};
    tx.onerror=tx.onabort=function(){rej(tx.error);};
  });});
}
function load(k){
  return idb("readonly",function(s){return s.get(k);})
    .then(function(v){return v===undefined?null:v;})
    .catch(function(e){console.error("load failed",k,e);return null;});
}
function save(k,v){
  return idb("readwrite",function(s){return s.put(v,k);})
    .catch(function(e){console.error("save failed",k,e);});
}
function remove(k){
  return idb("readwrite",function(s){return s.delete(k);})
    .catch(function(e){console.error("remove failed",k,e);});
}

function categorize(desc,type){
  if(type==="Interest"||desc.includes("Interest")) return "Interest & Cashback";
  if(type==="Cashback"||desc.includes("Cashback")) return "Interest & Cashback";
  if(type==="Salary Credit") return "Salary";
  if(type==="Fees") return "Fees";
  var dl=desc.toLowerCase();
  for(var cat of Object.keys(CATS)){
    if(cat==="Other") continue;
    for(var kw of CATS[cat].kw){ if(dl.includes(kw.toLowerCase())) return cat; }
  }
  return "Other";
}

function parseCSV(text){
  var lines=text.replace(/\r/g,"").split("\n").filter(function(l){return l.trim();});
  var header=lines[0].split(",");
  return lines.slice(1).map(function(line){
    var parts=[],cur="",inQ=false;
    for(var i=0;i<line.length;i++){
      var ch=line[i];
      if(ch==='"'){inQ=!inQ;continue;}
      if(ch===","&&!inQ){parts.push(cur.trim());cur="";continue;}
      cur+=ch;
    }
    parts.push(cur.trim());
    var obj={};
    header.forEach(function(h,i){obj[h.trim()]=parts[i]||"";});
    return obj;
  }).filter(function(r){return r["Date"]&&r["Amount"]&&r["Ref. number"];}).map(keepFields);
}

function dedup(existing,newRows){
  var refs=new Set(existing.map(function(r){return r["Ref. number"];}));
  var added=0,skipped=0;
  for(var row of newRows){
    if(refs.has(row["Ref. number"])){skipped++;}
    else{existing.push(row);refs.add(row["Ref. number"]);added++;}
  }
  existing.sort(function(a,b){return a["Date"].localeCompare(b["Date"]);});
  return {added:added,skipped:skipped};
}

function fmt(n){
  var a=Math.abs(n);
  return (n<0?"-":"")+a.toLocaleString("en-US",{minimumFractionDigits:a>=1000?0:2,maximumFractionDigits:a>=1000?0:2});
}

function fmtMonth(m){ var p=m.split("-"); return MNAMES[parseInt(p[1])-1]+" "+p[0]; }

function el(tag,attrs){
  var e=document.createElement(tag);
  if(attrs){
    if(attrs.className) e.className=attrs.className;
    if(attrs.style) Object.assign(e.style,attrs.style);
    if(attrs.type) e.type=attrs.type;
    if(attrs.accept) e.accept=attrs.accept;
    if(attrs.value!==undefined) e.value=attrs.value;
    if(attrs.placeholder) e.placeholder=attrs.placeholder;
    if(attrs.hidden) e.hidden=true;
    if(attrs.onclick) e.onclick=attrs.onclick;
    if(attrs.oninput) e.oninput=attrs.oninput;
    if(attrs.onchange) e.onchange=attrs.onchange;
  }
  for(var i=2;i<arguments.length;i++){
    var c=arguments[i];
    if(c==null||c===false) continue;
    if(Array.isArray(c)){c.forEach(function(x){if(x)e.appendChild(typeof x==="string"?document.createTextNode(x):x);});}
    else e.appendChild(typeof c==="string"||typeof c==="number"?document.createTextNode(String(c)):c);
  }
  return e;
}

// ===== CASHFLOW =====
// cfRules: {normalizedDescription: category}, learned when a category is moved
// for "all similar". Applies to past transactions and every future upload.
var cfRules={}, cfApplyAll=true;
function saveRules(){save(RK,cfRules);}
var cfData=null, cfOv={}, cfMonth=null, cfFilter="all", cfCatFilter=null, cfExpandedTx=null, cfBanner=null, cfBannerTimer=null;

function initCF(){
  return load(RK).then(function(r){
    if(r)cfRules=r;
    return load(SK);
  }).then(function(saved){
    if(saved){cfData=saved.data||null;cfOv=saved.overrides||{};}
    renderCF();
  });
}
function saveCF(){if(cfData)save(SK,{data:cfData,overrides:cfOv});}

function handleCSV(file){
  var reader=new FileReader();
  reader.onload=function(ev){
    var newRows=parseCSV(ev.target.result);
    if(!cfData||cfData.length===0){
      cfData=newRows;
      cfBanner="Imported "+newRows.length+" transactions";
    } else {
      var r=dedup(cfData,newRows);
      cfBanner="Added "+r.added+" new, skipped "+r.skipped+" duplicates ("+cfData.length+" total)";
    }
    cfMonth=null;saveCF();renderCF();
    if(cfBannerTimer)clearTimeout(cfBannerTimer);
    cfBannerTimer=setTimeout(function(){cfBanner=null;renderCF();},5000);
  };
  reader.readAsText(file);
}

function processTxs(){
  if(!cfData)return[];
  return cfData.map(function(r,i){
    var ref=r["Ref. number"]||String(i);
    var amt=parseFloat(r["Amount"])||0;
    var desc=r["Description"]||"";
    var type=r["Transaction type"]||"";
    var acct=r["Account type"]||"";
    // Priority: choice for this one transaction, then your rule for similar
    // transactions, then the built-in keywords.
    var key=normDesc(desc);
    var cat=cfOv[ref]||cfRules[key]||categorize(desc,type);
    var src=cfOv[ref]?"set for this transaction only":cfRules[key]?"your rule for similar transactions":"automatic";
    var month=r["Date"].slice(0,7);
    var isSpend=acct==="Current"||acct==="Joint Current";
    return {key:key,src:src,id:ref,amt:amt,date:r["Date"],desc:desc,type:type,acct:acct,cat:cat,month:month,isSpend:isSpend};
  });
}

// How one transaction counts toward the totals: [income, expense].
// Internal transfers count as neither. Money received counts as income only
// in an income category; in a spending category it is a refund and reduces
// that category's expenses (so the expense part can be negative).
var INCOME_CATS=new Set(["Salary","Interest & Cashback","Other"]);
var FAMILY_CATS=new Set(["Family Transfer","Partner Contribution"]);
function flow(t){
  if(INTERNAL.has(t.cat))return [0,0];
  if(t.amt>0&&INCOME_CATS.has(t.cat))return [t.amt,0];
  return [0,-t.amt];
}
// Household entity: Emilia's contribution = net of all Family Transfer +
// Partner Contribution across BOTH accounts. Pedro's transfers appear on
// both sides and cancel out; Emilia's appear only once (positive on the
// receiving account) so the net = what she put in.
function calcPartnerContrib(allTxs,rg){
  var net=0;
  allTxs.forEach(function(t){
    if(!t.isSpend)return;
    if(t.month<rg.from||t.month>rg.to)return;
    if(FAMILY_CATS.has(t.cat)) net+=t.amt;
  });
  return Math.max(net,0);
}

// ===== SHARED VIEW: account filter + timeframe =====
// One timeframe is shared by all tabs. Presets count back from the latest
// month that has data; "custom" uses the From/To pickers.
var rgPreset="all", rgFrom=null, rgTo=null, cfShowInfo=false;
var PRESETS=[["all","All"],["1","Latest month"],["3","3 months"],["6","6 months"],["12","12 months"],["ytd","This year"]];

function addMonths(m,n){
  var y=parseInt(m.slice(0,4)),mo=parseInt(m.slice(5,7))-1+n;
  y+=Math.floor(mo/12);mo=((mo%12)+12)%12;
  return y+"-"+(mo<9?"0":"")+(mo+1);
}
function resolveRange(months){
  if(!months.length)return {from:"0000-00",to:"9999-99"};
  var first=months[0],last=months[months.length-1],from=first,to=last;
  if(rgPreset==="custom"&&months.indexOf(rgFrom)>=0&&months.indexOf(rgTo)>=0){from=rgFrom;to=rgTo;}
  else if(rgPreset==="ytd")from=last.slice(0,4)+"-01";
  else if(rgPreset!=="all"&&rgPreset!=="custom")from=addMonths(last,-((parseInt(rgPreset)||1)-1));
  // Snap the start to the first month that actually has data.
  from=months.filter(function(m){return m>=from;})[0]||last;
  return {from:from,to:to};
}
function viewData(useAcct){
  var all=processTxs();
  var spend=all.filter(function(t){return t.isSpend;});
  var seen={},months=[];
  spend.forEach(function(t){if(!seen[t.month]){seen[t.month]=1;months.push(t.month);}});
  months.sort();
  var rg=resolveRange(months);
  var txs=spend.filter(function(t){return t.month>=rg.from&&t.month<=rg.to;});
  if(useAcct&&cfFilter==="personal")txs=txs.filter(function(t){return t.acct==="Current";});
  else if(useAcct&&cfFilter==="joint")txs=txs.filter(function(t){return t.acct==="Joint Current";});
  return {all:all,months:months,rg:rg,txs:txs};
}
// Average monthly rent over ALL uploaded months, not just the selected
// timeframe: cheques land every other month, so a short window would
// otherwise show double rent or none at all.
function avgRentAll(vd,useAcct){
  var tot=0;
  vd.all.forEach(function(t){
    if(!t.isSpend||t.amt>=0||t.cat!=="Rent & Housing")return;
    if(useAcct&&cfFilter==="personal"&&t.acct!=="Current")return;
    if(useAcct&&cfFilter==="joint"&&t.acct!=="Joint Current")return;
    tot-=t.amt;
  });
  return vd.months.length?tot/vd.months.length:0;
}
function periodLabel(rg){return rg.from===rg.to?fmtMonth(rg.from):fmtMonth(rg.from)+" to "+fmtMonth(rg.to);}

function controls(vd,rerender,withAcct){
  var box=el("div");
  if(withAcct){
    var filterRow=el("div",{className:"filter-row"});
    ["all","personal","joint"].forEach(function(f){
      var label=f==="all"?"My Money":f==="personal"?"Current Only":"Joint Only";
      filterRow.appendChild(el("button",{className:"month-chip"+(cfFilter===f?" active":""),onclick:function(){cfFilter=f;rerender();}},label));
    });
    box.appendChild(filterRow);
  }
  var months=vd.months,rg=vd.rg;
  if(!months.length)return box;
  var pRow=el("div",{className:"filter-row",style:{marginBottom:"8px"}});
  PRESETS.forEach(function(p){
    pRow.appendChild(el("button",{className:"month-chip"+(rgPreset===p[0]?" active":""),onclick:function(){rgPreset=p[0];rerender();}},p[1]));
  });
  box.appendChild(pRow);

  function setCustom(from,to){
    if(from>to){var t=from;from=to;to=t;}
    rgPreset="custom";rgFrom=from;rgTo=to;rerender();
  }
  function picker(cur,onpick){
    var s=el("select",{className:"rg-select",onchange:function(e){onpick(e.target.value);}});
    months.forEach(function(m){s.appendChild(el("option",{value:m},fmtMonth(m)));});
    s.value=cur;
    return s;
  }
  var iF=months.indexOf(rg.from),iT=months.indexOf(rg.to);
  var prev=el("button",{className:"rg-step",onclick:function(){setCustom(months[iF-1],months[iT-1]);}},"‹");
  var next=el("button",{className:"rg-step",onclick:function(){setCustom(months[iF+1],months[iT+1]);}},"›");
  prev.disabled=iF<=0;next.disabled=iT>=months.length-1;
  prev.setAttribute("aria-label","Earlier");next.setAttribute("aria-label","Later");
  box.appendChild(el("div",{className:"rg-row"},
    prev,
    picker(rg.from,function(v){setCustom(v,rg.to);}),
    "to",
    picker(rg.to,function(v){setCustom(rg.from,v);}),
    next
  ));
  return box;
}

// Spells out exactly what Real Income and Real Expenses include for the
// current account view and timeframe.
function countedCard(vd,txs,nMo){
  var inc={},exp={},intl={},totI=0,totE=0,refundTot=0;
  txs.forEach(function(t){
    if(INTERNAL.has(t.cat)){
      var o=intl[t.cat]||(intl[t.cat]={inn:0,out:0});
      if(t.amt>0)o.inn+=t.amt;else o.out-=t.amt;
    } else {
      var f=flow(t);
      if(f[0]){inc[t.cat]=(inc[t.cat]||0)+f[0];totI+=f[0];}
      else {exp[t.cat]=(exp[t.cat]||0)+f[1];totE+=f[1];if(f[1]<0)refundTot-=f[1];}
    }
  });
  var emiContrib=calcPartnerContrib(vd.all,vd.rg);
  var otherAccts=vd.all.filter(function(t){return !t.isSpend&&t.month>=vd.rg.from&&t.month<=vd.rg.to;}).length;
  var acctText=cfFilter==="personal"?"Current account only. Joint transactions are left out."
    :cfFilter==="joint"?"Joint account only. Current account transactions are left out."
    :"Household view: your salary + Emilia's contribution in, all spending out.";
  var card=el("div",{className:"card"});
  card.appendChild(el("div",{className:"ct-row"},el("span",null,"Accounts"),el("span",{style:{fontFamily:"inherit",whiteSpace:"normal",textAlign:"right"}},acctText)));
  card.appendChild(el("div",{className:"ct-row"},el("span",null,"Period"),el("span",{style:{fontFamily:"inherit",whiteSpace:"normal",textAlign:"right"}},periodLabel(vd.rg)+" ("+nMo+(nMo===1?" month":" months")+" with data)")));

  function section(title,total,map){
    card.appendChild(el("div",{className:"ct-h"},el("span",null,title),el("span",null,fmt(total))));
    var keys=Object.keys(map).sort(function(a,b){return map[b]-map[a];});
    if(!keys.length)card.appendChild(el("div",{className:"ct-note"},"Nothing in this period."));
    keys.forEach(function(c){
      card.appendChild(el("div",{className:"ct-row"},el("span",null,(CATS[c]||CATS["Other"]).icon+" "+c),el("span",null,fmt(map[c]))));
    });
  }
  section("Real income = money in",totI,inc);
  section("Real expenses = money out",totE,exp);

  card.appendChild(el("div",{className:"ct-h"},el("span",null,"Not counted: internal transfers"),el("span",null,"")));
  var ik=Object.keys(intl);
  if(!ik.length)card.appendChild(el("div",{className:"ct-note"},"None in this period."));
  ik.forEach(function(c){
    card.appendChild(el("div",{className:"ct-row"},el("span",null,(CATS[c]||CATS["Other"]).icon+" "+c),el("span",null,"in "+fmt(intl[c].inn)+" / out "+fmt(intl[c].out))));
  });

  var notes=[];
  notes.push("Household entity model: all money between you, Emilia, and the joint account is under Family Transfer. These are internal — not income, not expenses.");
  if(emiContrib>0) notes.push("Emilia's contribution ("+fmt(emiContrib)+" AED) is calculated automatically: it's the net of all Family Transfers across both accounts. Your transfers show on both sides and cancel out; Emilia's show only once.");
  notes.push("Savings and other non-current accounts are never counted"+(otherAccts?" ("+otherAccts+" transactions in this period).":"."));
  notes.push("Refunds are subtracted from expenses, not counted as income"+(refundTot>0?" ("+fmt(refundTot)+" total offset).":"."));
  notes.push("To recategorize: tap a category, tap a transaction, then pick the right category. The app learns your rules.");
  notes.forEach(function(n){card.appendChild(el("div",{className:"ct-note"},n));});
  return card;
}

function renderCF(){
  var root=document.getElementById("cashflow-view");
  root.innerHTML="";
  if(!cfData){
    var fi=el("input",{type:"file",accept:".csv",style:{display:"none"},onchange:function(e){if(e.target.files[0])handleCSV(e.target.files[0]);}});
    root.appendChild(el("div",{className:"empty"},
      el("div",{className:"empty-icon"},"\u{1F4B8}"),
      el("h2",null,"Family Finance Hub"),
      el("p",null,"Upload your WIO bank statement CSV to get started."),
      fi,
      el("button",{className:"btn",onclick:function(){fi.click();}},"Upload CSV")
    ));
    return;
  }
  var vd=viewData(true);
  var allTxs=vd.all, txs=vd.txs;

  var months=[]; var seen={};
  txs.forEach(function(t){if(!seen[t.month]){seen[t.month]=1;months.push(t.month);}});
  months.sort();

  var monthMap={};
  txs.forEach(function(tx){
    if(!monthMap[tx.month])monthMap[tx.month]={income:0,expenses:0,realInc:0,realExp:0,txs:[],byCat:{}};
    var m=monthMap[tx.month];
    m.txs.push(tx);
    if(tx.amt>0)m.income+=tx.amt;else m.expenses+=Math.abs(tx.amt);
    var isInt=INTERNAL.has(tx.cat);
    var f=flow(tx);m.realInc+=f[0];m.realExp+=f[1];
    if(!m.byCat[tx.cat])m.byCat[tx.cat]=0;
    m.byCat[tx.cat]+=tx.amt;
  });

  var totInc=0,totExp=0,totCat={},nMo=months.length;
  Object.values(monthMap).forEach(function(m){
    totInc+=m.realInc;totExp+=m.realExp;
    Object.entries(m.byCat).forEach(function(e){totCat[e[0]]=(totCat[e[0]]||0)+e[1];});
  });

  var dCat=totCat,dInc=totInc,dExp=totExp;
  var dNet=dInc-dExp;
  var saveRate=dInc>0?((dNet/dInc)*100).toFixed(1):"0";

  var fi2=el("input",{type:"file",accept:".csv",style:{display:"none"},onchange:function(e){if(e.target.files[0]){handleCSV(e.target.files[0]);e.target.value="";}}});
  root.appendChild(fi2);

  if(cfBanner)root.appendChild(el("div",{className:"banner"},cfBanner));

  root.appendChild(el("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"12px",marginBottom:"20px"}},
    el("div",null,
      el("h1",{style:{fontFamily:"'JetBrains Mono',monospace",fontSize:"20px",letterSpacing:"-.5px"}},"\u{1F4CA} Cash Flow"),
      el("p",{style:{color:"var(--muted)",fontSize:"13px",marginTop:"4px"}},txs.length+" transactions \xB7 "+nMo+" months")
    ),
    el("div",{style:{display:"flex",gap:"6px"}},
      el("button",{className:"btn-sm",onclick:function(){fi2.click();}},"↑ Upload CSV"),
      el("button",{className:"btn-sm",style:{color:"var(--red)"},onclick:function(){if(!confirm("Delete all imported transactions? Your category rules are kept."))return;cfData=null;cfOv={};remove(SK);renderCF();}},"Clear")
    )
  ));

  root.appendChild(controls(vd,renderCF,true));

  // Household entity: calculate Emilia's contribution across ALL accounts
  // (Pedro's transfers cancel out; Emilia's show only once = her contribution)
  var emiContrib=calcPartnerContrib(vd.all,vd.rg);

  if(cfFilter==="joint"){
    // Joint view: net funding (deposits minus withdrawals), expenses, balance
    var jIn=0,jOut=0,jExp=0;
    txs.forEach(function(tx){
      if(FAMILY_CATS.has(tx.cat)){
        if(tx.amt>0) jIn+=tx.amt; else jOut-=tx.amt;
      } else {
        var f=flow(tx); jExp+=f[1];
      }
    });
    var jNetFunding=jIn-jOut;
    var jBalance=jNetFunding-jExp;
    root.appendChild(el("div",{className:"stat-row"},
      el("div",{className:"stat"},el("div",{className:"stat-label"},"Net Funding"),el("div",{className:"stat-val",style:{color:"var(--green)"}},fmt(jNetFunding)+" AED")),
      el("div",{className:"stat"},el("div",{className:"stat-label"},"Emilia's Share"),el("div",{className:"stat-val",style:{color:"var(--green)"}},fmt(emiContrib)+" AED")),
      el("div",{className:"stat"},el("div",{className:"stat-label"},"Real Expenses"),el("div",{className:"stat-val",style:{color:"var(--red)"}},fmt(jExp)+" AED")),
      el("div",{className:"stat"},el("div",{className:"stat-label"},"Balance"),el("div",{className:"stat-val",style:{color:jBalance>=0?"var(--green)":"var(--red)"}},fmt(jBalance)+" AED"))
    ));
  } else if(cfFilter==="all"){
    // My Money view: income, Emilia's contribution, real spending, net
    var realSpend=dExp;
    var adjNet=dInc+emiContrib-dExp;
    var adjRate=dInc+emiContrib>0?((adjNet/(dInc+emiContrib))*100).toFixed(1):"0";
    root.appendChild(el("div",{className:"stat-row"},
      el("div",{className:"stat"},el("div",{className:"stat-label"},"Your Income"),el("div",{className:"stat-val",style:{color:"var(--green)"}},fmt(dInc)+" AED")),
      el("div",{className:"stat"},el("div",{className:"stat-label"},"Emilia's Contribution"),el("div",{className:"stat-val",style:{color:"var(--green)"}},fmt(emiContrib)+" AED")),
      el("div",{className:"stat"},el("div",{className:"stat-label"},"Real Spending"),el("div",{className:"stat-val",style:{color:"var(--red)"}},fmt(dExp)+" AED")),
      el("div",{className:"stat"},el("div",{className:"stat-label"},nMo>1?"Net (avg/mo)":"Net"),el("div",{className:"stat-val",style:{color:adjNet>=0?"var(--green)":"var(--red)"}},fmt(nMo>1?adjNet/nMo:adjNet)+" AED"))
    ));
  } else {
    // Current Only view: standard stats (no partner contribution applies)
    root.appendChild(el("div",{className:"stat-row"},
      el("div",{className:"stat"},el("div",{className:"stat-label"},"Real Income"),el("div",{className:"stat-val",style:{color:"var(--green)"}},fmt(dInc)+" AED")),
      el("div",{className:"stat"},el("div",{className:"stat-label"},"Real Expenses"),el("div",{className:"stat-val",style:{color:"var(--red)"}},fmt(dExp)+" AED")),
      el("div",{className:"stat"},el("div",{className:"stat-label"},nMo>1?"Net (avg/mo)":"Net"),el("div",{className:"stat-val",style:{color:dNet>=0?"var(--green)":"var(--red)"}},fmt(nMo>1?dNet/nMo:dNet)+" AED")),
      el("div",{className:"stat"},el("div",{className:"stat-label"},"Savings Rate"),el("div",{className:"stat-val"},saveRate+"%"))
    ));
  }
  root.appendChild(el("button",{className:"btn-sm",style:{marginBottom:"16px"},onclick:function(){cfShowInfo=!cfShowInfo;renderCF();}},
    (cfShowInfo?"▾":"▸")+" What's counted in these numbers"));
  if(cfShowInfo)root.appendChild(countedCard(vd,txs,nMo));

  var catEntries=Object.entries(dCat);
  var expCats=catEntries.filter(function(e){return e[1]<0&&!INTERNAL.has(e[0]);}).sort(function(a,b){return a[1]-b[1];});
  var incCats=catEntries.filter(function(e){return e[1]>0&&!INTERNAL.has(e[0]);}).sort(function(a,b){return b[1]-a[1];});
  var intCats=catEntries.filter(function(e){return INTERNAL.has(e[0]);}).sort(function(a,b){return Math.abs(b[1])-Math.abs(a[1]);});

  function catSection(title,cats,maxVal){
    if(cats.length===0)return document.createTextNode("");
    var card=el("div",{className:"card"},el("h3",{style:{fontSize:"14px",color:"var(--fg2)",marginBottom:"12px",textTransform:"uppercase",letterSpacing:".8px"}},title));
    cats.forEach(function(entry){
      var cat=entry[0],val=entry[1];
      var ci=CATS[cat]||CATS["Other"];
      var pct=Math.min(Math.abs(val)/maxVal*100,100);
      card.appendChild(el("div",{className:"bar-row",onclick:function(){cfCatFilter=cat;renderCF();}},
        el("div",{className:"bar-icon"},ci.icon),
        el("div",{className:"bar-name"},cat),
        el("div",{className:"bar-track"},el("div",{className:"bar-fill",style:{width:pct+"%",background:ci.color}})),
        el("div",{className:"bar-val",style:{color:val>=0?"var(--green)":"var(--red)"}},fmt(Math.abs(val))),
        el("div",{style:{color:"var(--muted)",fontSize:"12px",flexShrink:"0"}},"›")
      ));
    });
    return card;
  }

  var maxE=Math.max.apply(null,expCats.map(function(e){return Math.abs(e[1]);}));
  if(!maxE||maxE===0)maxE=1;
  root.appendChild(catSection("Expenses",expCats,maxE));
  if(incCats.length>0){
    var maxI=Math.max.apply(null,incCats.map(function(e){return e[1];}));
    root.appendChild(catSection("Income",incCats,maxI||1));
  }
  if(intCats.length>0){
    var maxInt=Math.max.apply(null,intCats.map(function(e){return Math.abs(e[1]);}));
    root.appendChild(catSection("Internal Transfers",intCats,maxInt||1));
  }

  // Transactions
  var showTxs=txs;
  if(cfCatFilter) showTxs=showTxs.filter(function(t){return t.cat===cfCatFilter;});
  var txCard=el("div",{className:"card"});
  if(cfCatFilter){
    var cfci=CATS[cfCatFilter]||CATS["Other"];
    txCard.appendChild(el("button",{className:"cat-back",onclick:function(){cfCatFilter=null;renderCF();}},"← All categories"));
    txCard.appendChild(el("h3",{style:{fontSize:"16px",marginBottom:"12px"}},cfci.icon+" "+cfCatFilter+" ("+showTxs.length+")"));
  } else {
    txCard.appendChild(el("h3",{style:{fontSize:"14px",color:"var(--fg2)",marginBottom:"12px",textTransform:"uppercase",letterSpacing:".8px"}},"Transactions ("+showTxs.length+")"));
  }
  var sortedTxs=showTxs.slice().sort(function(a,b){return b.date.localeCompare(a.date);});
  sortedTxs.forEach(function(tx){
    var ci=CATS[tx.cat]||CATS["Other"];
    var isOpen=cfExpandedTx===tx.id;
    var row=el("div",{className:"tx-row",style:isOpen?{background:"rgba(255,255,255,.04)",borderBottom:"none",borderRadius:"8px 8px 0 0"}:{},onclick:function(){cfExpandedTx=isOpen?null:tx.id;renderCF();}},
      el("div",{className:"tx-date"},tx.date.slice(5)),
      el("div",{className:"bar-icon",style:{width:"24px",fontSize:"14px",flexShrink:"0"}},ci.icon),
      el("div",{className:"tx-desc"},tx.desc),
      el("div",{className:"tx-cat"},tx.cat),
      el("div",{className:"tx-amt",style:{color:tx.amt>=0?"var(--green)":"var(--red)"}},fmt(tx.amt))
    );
    txCard.appendChild(row);
    if(isOpen){
      var catGrid=el("div",{className:"tx-cats-grid"});
      var nSim=allTxs.filter(function(t){return t.key===tx.key;}).length;
      var canReset=!!(cfOv[tx.id]||cfRules[tx.key]);
      Object.keys(CATS).forEach(function(cat){
        var isSel=tx.cat===cat;
        catGrid.appendChild(el("div",{className:"tx-cat-btn"+(isSel?" sel":""),onclick:function(e){
          e.stopPropagation();
          if(cfApplyAll){
            // Learn a rule, and drop one-off choices on the similar ones so all of them follow it.
            cfRules[tx.key]=cat;
            allTxs.forEach(function(t){if(t.key===tx.key)delete cfOv[t.id];});
            saveRules();
          } else {
            cfOv[tx.id]=cat;
          }
          saveCF();renderCF();
        }},CATS[cat].icon+" "+cat));
      });
      txCard.appendChild(el("div",{className:"tx-expand"},
        el("div",{className:"tx-full-desc"},tx.desc),
        el("div",{className:"tx-meta"},tx.date+" · "+tx.type+" · "+tx.acct+" · Ref: "+tx.id),
        el("div",{className:"tx-meta"},"Category: "+tx.cat+" ("+tx.src+")"),
        el("div",{style:{fontSize:"11px",color:"var(--muted)",marginBottom:"6px"}},"Move to another category for:"),
        el("div",{className:"filter-row",style:{marginBottom:"8px"}},
          el("button",{className:"month-chip"+(cfApplyAll?" active":""),onclick:function(e){e.stopPropagation();cfApplyAll=true;renderCF();}},"All similar ("+nSim+") + future"),
          el("button",{className:"month-chip"+(!cfApplyAll?" active":""),onclick:function(e){e.stopPropagation();cfApplyAll=false;renderCF();}},"Only this one"),
          canReset?el("button",{className:"month-chip",onclick:function(e){
            e.stopPropagation();delete cfOv[tx.id];delete cfRules[tx.key];saveRules();saveCF();renderCF();
          }},"Reset to automatic"):null
        ),
        catGrid
      ));
    }
  });
  root.appendChild(txCard);
}

// Category picker is now inline in the expanded row

// ===== MONTHLY OVERVIEW =====
var moSmooth=true;
function renderMO(){
  var root=document.getElementById("monthly-view");
  root.innerHTML="";
  if(!cfData){
    root.appendChild(el("div",{className:"empty",style:{padding:"40px"}},
      el("div",{className:"empty-icon"},"\u{1F4CA}"),
      el("p",{style:{color:"var(--muted)"}},"Upload a CSV in the Cash Flow tab first.")
    ));
    return;
  }
  var vd=viewData(false);
  var txs=vd.txs;

  // Build monthly data
  var monthMap={};
  txs.forEach(function(tx){
    if(!monthMap[tx.month]) monthMap[tx.month]={income:0,expenses:0,rent:0,otherExp:0};
    var m=monthMap[tx.month];
    var isInt=INTERNAL.has(tx.cat);
    var f=flow(tx);
    m.income+=f[0];
    m.expenses+=f[1];
    if(tx.cat==="Rent & Housing") m.rent+=f[1];
    else m.otherExp+=f[1];
  });

  var months=Object.keys(monthMap).sort();
  if(months.length===0){
    root.appendChild(el("div",{className:"empty",style:{padding:"40px"}},
      el("p",{style:{color:"var(--muted)"}},"No spending data found.")
    ));
    return;
  }

  // Calculate smoothed rent (average rent per month across all months)
  var avgRent=avgRentAll(vd,false);

  root.appendChild(el("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"12px",marginBottom:"16px"}},
    el("h1",{style:{fontFamily:"'JetBrains Mono',monospace",fontSize:"20px",letterSpacing:"-.5px"}},"\u{1F4C5} Monthly Overview"),
    el("div",null)
  ));
  root.appendChild(controls(vd,renderMO,false));

  // Smooth toggle
  var toggleRow=el("div",{className:"mo-toggle"});
  toggleRow.appendChild(el("button",{className:"month-chip"+(moSmooth?" active":""),onclick:function(){moSmooth=true;renderMO();}},"Rent smoothed"));
  toggleRow.appendChild(el("button",{className:"month-chip"+(!moSmooth?" active":""),onclick:function(){moSmooth=false;renderMO();}},"Actual"));
  root.appendChild(toggleRow);

  if(moSmooth){
    root.appendChild(el("div",{className:"mo-info"},"Rent is smoothed: instead of showing the full cheque in the months it hits, it spreads your average rent ("+fmt(avgRent)+" AED/mo) evenly across all months. This shows your real monthly burn rate."));
  }

  // Compute rows
  var rows=[];
  var cumSavings=0;
  var maxBar=0;
  months.forEach(function(m){
    var d=monthMap[m];
    var exp=moSmooth?(d.otherExp+avgRent):d.expenses;
    var net=d.income-exp;
    cumSavings+=net;
    if(d.income>maxBar)maxBar=d.income;
    if(exp>maxBar)maxBar=exp;
    rows.push({month:m,income:d.income,expenses:exp,actualExp:d.expenses,rent:d.rent,net:net,cum:cumSavings});
  });
  if(!maxBar)maxBar=1;

  // Summary stats
  var totalInc=0,totalExp=0;
  rows.forEach(function(r){totalInc+=r.income;totalExp+=r.expenses;});
  var avgInc=totalInc/rows.length;
  var avgExp=totalExp/rows.length;
  var avgNet=avgInc-avgExp;

  root.appendChild(el("div",{className:"stat-row"},
    el("div",{className:"stat"},el("div",{className:"stat-label"},"Avg Income/mo"),el("div",{className:"stat-val",style:{color:"var(--green)"}},fmt(avgInc))),
    el("div",{className:"stat"},el("div",{className:"stat-label"},"Avg Spend/mo"),el("div",{className:"stat-val",style:{color:"var(--red)"}},fmt(avgExp))),
    el("div",{className:"stat"},el("div",{className:"stat-label"},"Avg Saved/mo"),el("div",{className:"stat-val",style:{color:avgNet>=0?"var(--green)":"var(--red)"}},fmt(avgNet))),
    el("div",{className:"stat"},el("div",{className:"stat-label"},"Cumulative"),el("div",{className:"stat-val",style:{color:cumSavings>=0?"var(--green)":"var(--red)"}},fmt(cumSavings)))
  ));

  // Monthly table
  var table=el("div",{className:"card"});
  table.appendChild(el("div",{className:"mo-row mo-head"},
    el("div",null,"Month"),
    el("div",null,""),
    el("div",{style:{textAlign:"right"}},"In"),
    el("div",{style:{textAlign:"right"}},"Out"),
    el("div",{className:"mo-cum"},"Cumul.")
  ));

  rows.forEach(function(r){
    var incW=(r.income/maxBar)*100;
    var expW=(r.expenses/maxBar)*100;
    var row=el("div",{className:"mo-row"},
      el("div",{style:{fontWeight:"500"}},fmtMonth(r.month)),
      el("div",{className:"mo-bar-wrap"},
        el("div",{className:"mo-bar-inc",style:{width:incW+"%"}}),
        el("div",{className:"mo-bar-exp",style:{width:expW+"%"}})
      ),
      el("div",{className:"mo-val",style:{color:"var(--green)"}},fmt(r.income)),
      el("div",{className:"mo-net",style:{color:"var(--red)"}},fmt(r.expenses)),
      el("div",{className:"mo-cum",style:{color:r.cum>=0?"var(--green)":"var(--red)"}},fmt(r.cum))
    );
    table.appendChild(row);
    // Net line
    table.appendChild(el("div",{style:{textAlign:"right",fontSize:"11px",color:r.net>=0?"var(--green)":"var(--red)",paddingBottom:"4px",fontFamily:"'JetBrains Mono',monospace"}},
      (r.net>=0?"+ ":"- ")+fmt(Math.abs(r.net))+(moSmooth&&r.rent>0?" (actual rent: "+fmt(r.rent)+")":"")
    ));
  });
  root.appendChild(table);
}

// ===== INSIGHTS =====
// Chart colours were checked for colour-blind separation on the card surface.
// Green/red (used for text elsewhere) failed that check, so charts use
// blue = income / saved, orange = spending, red = overspent.
var VIZ={inc:"#3987e5",exp:"#d95926",neg:"#e66767",grid:"rgba(255,255,255,.07)",axis:"rgba(255,255,255,.22)",ink:"#94a3b8"};
var SVGNS="http://www.w3.org/2000/svg";
function sv(tag,attrs,text){
  var e=document.createElementNS(SVGNS,tag);
  for(var k in attrs)e.setAttribute(k,attrs[k]);
  if(text!=null)e.textContent=text;
  return e;
}
function fmtK(n){
  var a=Math.abs(n),s=n<0?"-":"";
  if(a>=1e6)return s+(a/1e6).toFixed(1)+"M";
  if(a>=1000)return s+(a/1000).toFixed(a>=10000?0:1)+"k";
  return s+Math.round(a);
}
function niceMax(v){
  if(v<=0)return 1;
  var p=Math.pow(10,Math.floor(Math.log10(v))),f=v/p;
  return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p;
}

// Vertical bars by month. o = {months, width, series:[{name,color,negColor,values}], readout(i), idle}
function barChart(o){
  var W=o.width,H=190,L=38,R=4,T=8,B=22,n=o.months.length,ns=o.series.length;
  var max=0,min=0;
  o.series.forEach(function(s){s.values.forEach(function(v){if(v>max)max=v;if(v<min)min=v;});});
  var top=niceMax(max),bot=min<0?-niceMax(-min):0,ph=H-T-B;
  function y(v){return T+(top-v)/(top-bot)*ph;}
  var box=el("div");
  if(ns>1){
    var lg=el("div",{className:"viz-legend"});
    o.series.forEach(function(s){lg.appendChild(el("span",null,el("i",{style:{background:s.color}}),s.name));});
    box.appendChild(lg);
  }
  var readout=el("div",{className:"viz-readout"},o.idle);
  box.appendChild(readout);
  var svg=sv("svg",{viewBox:"0 0 "+W+" "+H,width:W,height:H,role:"img"});
  svg.style.display="block";svg.style.maxWidth="100%";svg.style.touchAction="pan-y";
  var ticks=[0,top/2,top];if(bot<0)ticks.unshift(bot);
  ticks.forEach(function(t){
    svg.appendChild(sv("line",{x1:L,x2:W-R,y1:y(t),y2:y(t),stroke:t===0?VIZ.axis:VIZ.grid,"stroke-width":1}));
    svg.appendChild(sv("text",{x:L-6,y:y(t)+3.5,"text-anchor":"end",fill:VIZ.ink,"font-size":10},fmtK(t)));
  });
  var band=(W-L-R)/n,gap=ns>1?2:0;
  var bw=Math.max(2,Math.min(22,(band*0.72-(ns-1)*gap)/ns)),gw=ns*bw+(ns-1)*gap;
  var step=Math.max(1,Math.ceil(n/Math.max(1,Math.floor((W-L-R)/46))));
  var hi=sv("rect",{x:0,y:T,width:band,height:ph,fill:"rgba(255,255,255,.06)",rx:4,visibility:"hidden"});
  svg.appendChild(hi);
  o.months.forEach(function(m,i){
    var gx=L+i*band+(band-gw)/2;
    o.series.forEach(function(s,si){
      var v=s.values[i];if(!v)return;
      var x=gx+si*(bw+gap),y0=y(0),y1=y(v),r=Math.min(3,bw/2,Math.abs(y1-y0)),d;
      if(v>0)d="M"+x+","+y0+"V"+(y1+r)+"Q"+x+","+y1+" "+(x+r)+","+y1+"H"+(x+bw-r)+"Q"+(x+bw)+","+y1+" "+(x+bw)+","+(y1+r)+"V"+y0+"Z";
      else d="M"+x+","+y0+"V"+(y1-r)+"Q"+x+","+y1+" "+(x+r)+","+y1+"H"+(x+bw-r)+"Q"+(x+bw)+","+y1+" "+(x+bw)+","+(y1-r)+"V"+y0+"Z";
      svg.appendChild(sv("path",{d:d,fill:v<0&&s.negColor?s.negColor:s.color}));
    });
    if(i%step===0){
      var lbl=MNAMES[parseInt(m.slice(5,7))-1]+((i===0||m.slice(5,7)==="01")?" '"+m.slice(2,4):"");
      svg.appendChild(sv("text",{x:L+i*band+band/2,y:H-6,"text-anchor":"middle",fill:VIZ.ink,"font-size":10},lbl));
    }
    var hit=sv("rect",{x:L+i*band,y:0,width:band,height:H,fill:"transparent"});
    function show(){hi.setAttribute("x",L+i*band);hi.setAttribute("visibility","visible");readout.textContent=o.readout(i);}
    hit.addEventListener("pointerenter",show);
    hit.addEventListener("click",show);
    svg.appendChild(hit);
  });
  svg.addEventListener("pointerleave",function(e){
    if(e.pointerType==="mouse"){hi.setAttribute("visibility","hidden");readout.textContent=o.idle;}
  });
  box.appendChild(svg);
  return box;
}

function renderIN(){
  var root=document.getElementById("insights-view");
  root.innerHTML="";
  if(!cfData){
    root.appendChild(el("div",{className:"empty",style:{padding:"40px"}},
      el("div",{className:"empty-icon"},"\u{1F4CA}"),
      el("p",{style:{color:"var(--muted)"}},"Upload a CSV in the Cash Flow tab first.")
    ));
    return;
  }
  var vd=viewData(true),txs=vd.txs;
  root.appendChild(el("h1",{style:{fontFamily:"'JetBrains Mono',monospace",fontSize:"20px",letterSpacing:"-.5px",marginBottom:"16px"}},"\u{1F4A1} Insights"));
  root.appendChild(controls(vd,renderIN,true));
  var toggleRow=el("div",{className:"mo-toggle"});
  toggleRow.appendChild(el("button",{className:"month-chip"+(moSmooth?" active":""),onclick:function(){moSmooth=true;renderIN();}},"Rent smoothed"));
  toggleRow.appendChild(el("button",{className:"month-chip"+(!moSmooth?" active":""),onclick:function(){moSmooth=false;renderIN();}},"Actual"));
  root.appendChild(toggleRow);

  // Per-month totals, using the same rules as Real Income / Real Expenses.
  var mm={},merch={};
  txs.forEach(function(t){
    if(INTERNAL.has(t.cat))return;
    var m=mm[t.month]||(mm[t.month]={inc:0,exp:0,rent:0,cat:{}});
    var f=flow(t);
    if(f[0]){m.inc+=f[0];return;}
    var a=f[1];
    m.exp+=a;
    if(t.cat==="Rent & Housing")m.rent+=a;
    m.cat[t.cat]=(m.cat[t.cat]||0)+a;
    var k=merch[t.key]||(merch[t.key]={name:t.desc,total:0,n:0,cat:t.cat});
    k.total+=a;if(a>0)k.n++;
  });
  var months=Object.keys(mm).sort(),n=months.length;
  if(!n){
    root.appendChild(el("div",{className:"card"},el("p",{style:{color:"var(--muted)",fontSize:"14px"}},"No income or spending for this account in the selected period.")));
    return;
  }
  var avgRent=avgRentAll(vd,true);
  // With smoothing on, each month carries the average rent instead of the cheque that landed in it.
  function catVal(m,c){return moSmooth&&c==="Rent & Housing"?avgRent:(mm[m].cat[c]||0);}
  var inc=months.map(function(m){return mm[m].inc;});
  var exp=months.map(function(m){return moSmooth?mm[m].exp-mm[m].rent+avgRent:mm[m].exp;});
  var net=months.map(function(m,i){return inc[i]-exp[i];});
  function sum(a){return a.reduce(function(s,v){return s+v;},0);}
  var tInc=sum(inc),tExp=sum(exp),tNet=tInc-tExp;
  var catTot={};
  months.forEach(function(m){Object.keys(mm[m].cat).forEach(function(c){catTot[c]=(catTot[c]||0)+mm[m].cat[c];});});
  if(moSmooth&&avgRent>0)catTot["Rent & Housing"]=avgRent*n;
  var cats=Object.keys(catTot).sort(function(a,b){return catTot[b]-catTot[a];});
  var last=months[n-1];

  // Headline sentences
  var lines=[];
  if(tInc>0){
    lines.push(tNet>=0
      ?"You kept "+fmt(tNet)+" AED of "+fmt(tInc)+" AED income, a savings rate of "+(tNet/tInc*100).toFixed(0)+"%."
      :"You spent "+fmt(-tNet)+" AED more than the "+fmt(tInc)+" AED you earned.");
  }
  if(cats.length&&tExp>0)lines.push("Biggest spending category: "+cats[0]+", "+fmt(catTot[cats[0]])+" AED ("+(catTot[cats[0]]/tExp*100).toFixed(0)+"% of spending).");
  if(n>=3){
    var up=null,down=null;
    cats.forEach(function(c){
      if(c==="Rent & Housing")return;
      // Only compare categories you spend on regularly; a one-off flight is not a "usual".
      var seenIn=months.slice(0,n-1).filter(function(m){return mm[m].cat[c]>0;}).length;
      if(seenIn<Math.ceil((n-1)/2))return;
      var prior=sum(months.slice(0,n-1).map(function(m){return mm[m].cat[c]||0;}))/(n-1);
      var d=(mm[last].cat[c]||0)-prior;
      if(prior>0&&(!up||d>up.d))up={c:c,d:d,prior:prior};
      if(prior>0&&(!down||d<down.d))down={c:c,d:d,prior:prior};
    });
    if(up&&up.d>0)lines.push(fmtMonth(last)+": "+up.c+" was "+fmt(up.prior+up.d)+" AED, "+(up.d/up.prior*100).toFixed(0)+"% above your usual "+fmt(up.prior)+".");
    if(down&&down.d<0)lines.push(fmtMonth(last)+": "+down.c+" was "+fmt(down.prior+down.d)+" AED, "+(-down.d/down.prior*100).toFixed(0)+"% below your usual "+fmt(down.prior)+".");
    var best=0,worst=0;
    net.forEach(function(v,i){if(v>net[best])best=i;if(v<net[worst])worst=i;});
    if(best!==worst)lines.push("Best month: "+fmtMonth(months[best])+" ("+(net[best]>=0?"saved ":"overspent ")+fmt(Math.abs(net[best]))+"). Toughest: "+fmtMonth(months[worst])+" ("+(net[worst]>=0?"saved ":"overspent ")+fmt(Math.abs(net[worst]))+").");
  }
  var hl=el("div",{className:"card"},el("div",{className:"viz-title"},"In short"),el("div",{className:"viz-sub"},periodLabel(vd.rg)));
  var ul=el("ul",{className:"viz-list"});
  lines.forEach(function(l){ul.appendChild(el("li",null,l));});
  hl.appendChild(ul);
  root.appendChild(hl);

  var W=Math.max(240,root.clientWidth-42);
  var smoothNote=moSmooth?" Rent is spread evenly ("+fmt(avgRent)+"/mo, averaged over all uploaded months).":"";

  root.appendChild(el("div",{className:"card"},
    el("div",{className:"viz-title"},"Income vs spending"),
    el("div",{className:"viz-sub"},"AED per month. Tap a month for its figures."+smoothNote),
    barChart({months:months,width:W,
      series:[{name:"Income",color:VIZ.inc,values:inc},{name:"Spending",color:VIZ.exp,values:exp}],
      idle:"Average: income "+fmt(tInc/n)+", spending "+fmt(tExp/n)+" per month",
      readout:function(i){return fmtMonth(months[i])+": income "+fmt(inc[i])+", spending "+fmt(exp[i]);}})
  ));

  root.appendChild(el("div",{className:"card"},
    el("div",{className:"viz-title"},"Saved each month"),
    el("div",{className:"viz-sub"},"Income minus spending. Above the line you saved, below it you overspent."+smoothNote),
    barChart({months:months,width:W,
      series:[{name:"Saved",color:VIZ.inc,negColor:VIZ.neg,values:net}],
      idle:"Average: "+(tNet>=0?"saved ":"overspent ")+fmt(Math.abs(tNet/n))+" per month",
      readout:function(i){
        return fmtMonth(months[i])+": "+(net[i]>=0?"saved ":"overspent ")+fmt(Math.abs(net[i]))+(inc[i]>0?" ("+(net[i]/inc[i]*100).toFixed(0)+"% of income)":"");
      }})
  ));

  // Small multiples: one tile per category, each scaled to its own tallest month.
  var tiles=el("div",{className:"tiles"});
  cats.slice(0,8).forEach(function(c){
    var vals=months.map(function(m){return catVal(m,c);});
    var mx=Math.max.apply(null,vals)||1,avg=sum(vals)/n,lastV=vals[n-1];
    var spark=el("div",{className:"spark"});
    vals.forEach(function(v,i){
      var b=el("div",{style:{height:Math.max(v>0?4:0,v/mx*100)+"%"}});
      b.title=fmtMonth(months[i])+": "+fmt(v);
      spark.appendChild(b);
    });
    var diff=avg>0?(lastV-avg)/avg*100:0;
    var foot=n>1?fmtMonth(last)+": "+fmt(lastV)+(Math.abs(diff)>=1?" ("+(diff>0?"▲ ":"▼ ")+Math.abs(diff).toFixed(0)+"% vs avg)":""):fmtMonth(last);
    tiles.appendChild(el("div",{className:"tile"},
      el("div",{className:"tile-name"},(CATS[c]||CATS["Other"]).icon+" "+c),
      el("div",{className:"tile-val"},fmt(avg)," ",el("small",null,"/mo")),
      spark,
      el("div",{className:"tile-foot"},foot)
    ));
  });
  root.appendChild(el("div",{className:"card"},
    el("div",{className:"viz-title"},"Spending by category over time"),
    el("div",{className:"viz-sub"},"One bar per month, latest month brightest. Each tile is scaled to its own tallest month, so compare shapes, not heights across tiles."),
    tiles
  ));

  var top=Object.keys(merch).map(function(k){return merch[k];}).filter(function(k){return k.total>0;}).sort(function(a,b){return b.total-a.total;}).slice(0,10);
  var mCard=el("div",{className:"card"},
    el("div",{className:"viz-title"},"Where the money goes"),
    el("div",{className:"viz-sub"},"Top "+top.length+" payees by total spent in this period (actual amounts)."));
  var mMax=top.length?top[0].total:1;
  top.forEach(function(k){
    mCard.appendChild(el("div",{className:"bar-row",style:{cursor:"default"}},
      el("div",{className:"bar-icon"},(CATS[k.cat]||CATS["Other"]).icon),
      el("div",{className:"bar-name"},k.name),
      el("div",{className:"bar-track",style:{minWidth:"24px"}},el("div",{className:"bar-fill",style:{width:(k.total/mMax*100)+"%",background:VIZ.exp}})),
      el("div",{className:"bar-val",style:{color:"var(--fg)"}},fmt(k.total)),
      el("div",{style:{color:"var(--muted)",fontSize:"11px",flexShrink:"0",width:"26px",textAlign:"right"}},"×"+k.n)
    ));
  });
  root.appendChild(mCard);
}
var inResize=null;
window.addEventListener("resize",function(){
  if(document.getElementById("insights-view").hidden)return;
  if(inResize)clearTimeout(inResize);
  inResize=setTimeout(renderIN,150);
});

// ===== TABS =====
document.querySelectorAll(".tab").forEach(function(tab){
  tab.addEventListener("click",function(){
    document.querySelectorAll(".tab").forEach(function(t){t.classList.remove("active");});
    tab.classList.add("active");
    var t=tab.getAttribute("data-tab");
    document.getElementById("cashflow-view").hidden=(t!=="cashflow");
    document.getElementById("monthly-view").hidden=(t!=="monthly");
    document.getElementById("insights-view").hidden=(t!=="insights");
    if(t==="cashflow") renderCF();
    if(t==="monthly") renderMO();
    if(t==="insights") renderIN();
  });
});

// ===== BACKUP (export / import) =====
var backupTimer=null;
function backupMsg(t){
  var m=document.getElementById("backup-msg");
  m.textContent=t;m.hidden=false;
  if(backupTimer)clearTimeout(backupTimer);
  backupTimer=setTimeout(function(){m.hidden=true;},6000);
}
document.getElementById("export-btn").onclick=function(){
  var payload={app:"finance-hub",version:1,exportedAt:new Date().toISOString(),
    transactions:{data:cfData||[],overrides:cfOv},rules:cfRules,privateKeywords:privKw};
  var url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:"application/json"}));
  var a=document.createElement("a");
  a.href=url;a.download="finance-hub-backup-"+payload.exportedAt.slice(0,10)+".json";
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(url);},1000);
};
var importFile=document.getElementById("import-file");
document.getElementById("import-btn").onclick=function(){importFile.click();};
importFile.onchange=function(){
  var f=importFile.files[0];
  importFile.value="";
  if(!f)return;
  var reader=new FileReader();
  reader.onload=function(){
    var p;
    try{p=JSON.parse(reader.result);}catch(e){p=null;}
    // A file may hold any of: transactions, category rules, private keywords.
    // Only the parts present are replaced.
    var hasTx=p&&p.transactions&&Array.isArray(p.transactions.data);
    var hasRules=p&&p.rules&&typeof p.rules==="object"&&Object.keys(p.rules).length>0;
    var hasKw=p&&p.privateKeywords&&typeof p.privateKeywords==="object"&&Object.keys(p.privateKeywords).length>0;
    if(!p||p.app!=="finance-hub"||(!hasTx&&!hasRules&&!hasKw)){
      backupMsg("That file is not a Finance Hub backup.");return;
    }
    var willReplace=hasTx&&cfData&&cfData.length;
    if(willReplace&&!confirm("Replace the data currently in the app with this backup?"))return;
    var parts=[];
    if(hasKw){
      privKw=p.privateKeywords;applyPrivKw();save(PK,privKw);
      parts.push("private keywords");
    }
    if(hasTx){
      cfData=p.transactions.data.length?p.transactions.data.map(keepFields):null;
      cfOv=p.transactions.overrides||{};
      cfMonth=null;cfCatFilter=null;cfExpandedTx=null;
      if(cfData)saveCF();else remove(SK);
      parts.push((cfData?cfData.length:0)+" transactions");
    }
    if(hasRules){
      Object.keys(p.rules).forEach(function(k){if(CATS[p.rules[k]])cfRules[k]=p.rules[k];});
      saveRules();
      parts.push(Object.keys(p.rules).length+" category rules");
    }
    renderCF();
    if(!document.getElementById("monthly-view").hidden)renderMO();
    if(!document.getElementById("insights-view").hidden)renderIN();
    backupMsg("Restored: "+parts.join(", ")+".");
  };
  reader.readAsText(f);
};

// ===== START =====
load(PK).then(function(p){if(p){privKw=p;applyPrivKw();}}).then(initCF);
// Ask the browser not to evict our storage under pressure.
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
if("serviceWorker" in navigator){
  window.addEventListener("load",function(){
    navigator.serviceWorker.register("sw.js").catch(function(e){console.error("SW registration failed",e);});
  });
}
