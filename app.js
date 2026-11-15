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
var INTERNAL = new Set(["Savings Transfer","Family Transfer","Personal Transfer"]);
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
  var allTxs=processTxs();
  var txs=allTxs.filter(function(t){return t.isSpend;});
  if(cfFilter==="personal")txs=txs.filter(function(t){return t.acct==="Current";});
  else if(cfFilter==="joint")txs=txs.filter(function(t){return t.acct==="Joint Current";});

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
    if(!isInt){if(tx.amt>0)m.realInc+=tx.amt;else m.realExp+=Math.abs(tx.amt);}
    if(!m.byCat[tx.cat])m.byCat[tx.cat]=0;
    m.byCat[tx.cat]+=tx.amt;
  });

  var totInc=0,totExp=0,totCat={},nMo=months.length;
  Object.values(monthMap).forEach(function(m){
    totInc+=m.realInc;totExp+=m.realExp;
    Object.entries(m.byCat).forEach(function(e){totCat[e[0]]=(totCat[e[0]]||0)+e[1];});
  });

  var cur=(cfMonth&&monthMap[cfMonth])?cfMonth:null;
  var dCat=cur?monthMap[cur].byCat:totCat;
  var dInc=cur?monthMap[cur].realInc:totInc;
  var dExp=cur?monthMap[cur].realExp:totExp;
  var dNet=dInc-dExp;
  var saveRate=dInc>0?((dNet/dInc)*100).toFixed(1):"0";

  var fi2=el("input",{type:"file",accept:".csv",style:{display:"none"},onchange:function(e){if(e.target.files[0]){handleCSV(e.target.files[0]);e.target.value="";}}});
  root.appendChild(fi2);

  if(cfBanner)root.appendChild(el("div",{className:"banner"},cfBanner));

  root.appendChild(el("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"12px",marginBottom:"20px"}},
    el("div",null,
      el("h1",{style:{fontFamily:"'Space Mono',monospace",fontSize:"20px",letterSpacing:"-.5px"}},"\u{1F4CA} Cash Flow"),
      el("p",{style:{color:"var(--muted)",fontSize:"13px",marginTop:"4px"}},txs.length+" transactions \xB7 "+nMo+" months")
    ),
    el("div",{style:{display:"flex",gap:"6px"}},
      el("button",{className:"btn-sm",onclick:function(){fi2.click();}},"↑ Upload CSV"),
      el("button",{className:"btn-sm",style:{color:"var(--red)"},onclick:function(){if(!confirm("Delete all imported transactions? Your category rules are kept."))return;cfData=null;cfOv={};remove(SK);renderCF();}},"Clear")
    )
  ));

  var filterRow=el("div",{className:"filter-row"});
  ["all","personal","joint"].forEach(function(f){
    var label=f==="all"?"All Accounts":f==="personal"?"Personal":"Joint";
    filterRow.appendChild(el("button",{className:"month-chip"+(cfFilter===f?" active":""),onclick:function(){cfFilter=f;cfMonth=null;renderCF();}},label));
  });
  root.appendChild(filterRow);

  if(months.length>0){
    var mRow=el("div",{className:"filter-row",style:{marginBottom:"20px"}});
    mRow.appendChild(el("button",{className:"month-chip"+(cur===null?" active":""),onclick:function(){cfMonth=null;renderCF();}},"All"));
    months.forEach(function(m){
      mRow.appendChild(el("button",{className:"month-chip"+(cur===m?" active":""),onclick:function(){cfMonth=m;renderCF();}},fmtMonth(m)));
    });
    root.appendChild(mRow);
  }

  root.appendChild(el("div",{className:"stat-row"},
    el("div",{className:"stat"},el("div",{className:"stat-label"},"Real Income"),el("div",{className:"stat-val",style:{color:"var(--green)"}},fmt(dInc)+" AED")),
    el("div",{className:"stat"},el("div",{className:"stat-label"},"Real Expenses"),el("div",{className:"stat-val",style:{color:"var(--red)"}},fmt(dExp)+" AED")),
    el("div",{className:"stat"},el("div",{className:"stat-label"},cur?"Net":"Net (avg/mo)"),el("div",{className:"stat-val",style:{color:dNet>=0?"var(--green)":"var(--red)"}},fmt(cur?dNet:nMo>0?dNet/nMo:0)+" AED")),
    el("div",{className:"stat"},el("div",{className:"stat-label"},"Savings Rate"),el("div",{className:"stat-val"},saveRate+"%"))
  ));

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
  var showTxs=cur?monthMap[cur].txs:txs;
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
  var allTxs=processTxs();
  var txs=allTxs.filter(function(t){return t.isSpend;});

  // Build monthly data
  var monthMap={};
  txs.forEach(function(tx){
    if(!monthMap[tx.month]) monthMap[tx.month]={income:0,expenses:0,rent:0,otherExp:0};
    var m=monthMap[tx.month];
    var isInt=INTERNAL.has(tx.cat);
    if(!isInt){
      if(tx.amt>0) m.income+=tx.amt;
      else {
        m.expenses+=Math.abs(tx.amt);
        if(tx.cat==="Rent & Housing") m.rent+=Math.abs(tx.amt);
        else m.otherExp+=Math.abs(tx.amt);
      }
    }
  });

  var months=Object.keys(monthMap).sort();
  if(months.length===0){
    root.appendChild(el("div",{className:"empty",style:{padding:"40px"}},
      el("p",{style:{color:"var(--muted)"}},"No spending data found.")
    ));
    return;
  }

  // Calculate smoothed rent (average rent per month across all months)
  var totalRent=0;
  months.forEach(function(m){totalRent+=monthMap[m].rent;});
  var avgRent=months.length>0?totalRent/months.length:0;

  root.appendChild(el("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"12px",marginBottom:"16px"}},
    el("h1",{style:{fontFamily:"'Space Mono',monospace",fontSize:"20px",letterSpacing:"-.5px"}},"\u{1F4C5} Monthly Overview"),
    el("div",null)
  ));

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
    table.appendChild(el("div",{style:{textAlign:"right",fontSize:"11px",color:r.net>=0?"var(--green)":"var(--red)",paddingBottom:"4px",fontFamily:"'Space Mono',monospace"}},
      (r.net>=0?"+ ":"- ")+fmt(Math.abs(r.net))+(moSmooth&&r.rent>0?" (actual rent: "+fmt(r.rent)+")":"")
    ));
  });
  root.appendChild(table);
}

// ===== TABS =====
document.querySelectorAll(".tab").forEach(function(tab){
  tab.addEventListener("click",function(){
    document.querySelectorAll(".tab").forEach(function(t){t.classList.remove("active");});
    tab.classList.add("active");
    var t=tab.getAttribute("data-tab");
    document.getElementById("cashflow-view").hidden=(t!=="cashflow");
    document.getElementById("monthly-view").hidden=(t!=="monthly");
    if(t==="monthly") renderMO();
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
