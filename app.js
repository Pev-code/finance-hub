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
  "Savings Transfer":{icon:"\u{1F3E6}",color:"#0ea5e9",kw:["FlexiSavings","FlexiSaver","Colchon","Fixed Saving","Interactive Brokers","New house","to Flex","Flex to","to Interest"]},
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

var KEEP = ["Date","Amount","Ref. number","Description","Transaction type","Account type"];
function keepFields(r){
  var o={};
  KEEP.forEach(function(k){o[k]=r[k]==null?"":String(r[k]);});
  return o;
}

function normDesc(d){
  var n=d.toLowerCase().replace(/[0-9]+/g," ").replace(/[^a-zÀ-ɏ؀-ۿ]+/g," ").replace(/\s+/g," ").trim();
  return n||d.toLowerCase().trim();
}
var PK = "finance-hub-private-keywords";

var BASE_KW = {};
Object.keys(CATS).forEach(function(c){BASE_KW[c]=CATS[c].kw.slice();});
var privKw = {};
function applyPrivKw(){
  Object.keys(CATS).forEach(function(c){
    var extra=Array.isArray(privKw[c])?privKw[c].filter(function(k){return typeof k==="string"&&k;}):[];
    CATS[c].kw=BASE_KW[c].concat(extra);
  });
}

// Storage: IndexedDB key-value store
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
  // Check keyword-based categories first so "Interest applied from Fixed Saving Space"
  // matches Savings Transfer (via "Fixed Saving" keyword), not the Interest shortcut.
  var dl=desc.toLowerCase();
  for(var cat of Object.keys(CATS)){
    if(cat==="Other"||cat==="Interest & Cashback") continue;
    for(var kw of CATS[cat].kw){ if(dl.includes(kw.toLowerCase())) return cat; }
  }
  if(type==="Interest"||desc.includes("Interest")) return "Interest & Cashback";
  if(type==="Cashback"||desc.includes("Cashback")) return "Interest & Cashback";
  if(type==="Salary Credit") return "Salary";
  if(type==="Fees") return "Fees";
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
function fmtDate(d){
  var parts=d.split("-");
  var day=parseInt(parts[2]||"1");
  var mon=MNAMES[parseInt(parts[1])-1];
  return day+" "+mon;
}
function fmtDateFull(d){
  var parts=d.split("-");
  var day=parseInt(parts[2]||"1");
  var mon=MNAMES[parseInt(parts[1])-1];
  var dow=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date(d).getDay()];
  return dow+", "+day+" "+mon;
}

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

// ===== STATE =====
var cfRules={}, cfApplyAll=true;
function saveRules(){save(RK,cfRules);}
var cfData=null, cfOv={}, cfMonth=null, cfFilter="all", cfCatFilter=null, cfExpandedTx=null, cfBanner=null, cfBannerTimer=null;
var cfShowAll=false; // show all transactions vs recent only
var cfShowInfo=false;
var OPR_KEY="finance-hub-offplatform-rent";
var oprItems=[]; // off-platform rent: [{amount,from,to}]

function initCF(){
  return load(RK).then(function(r){
    if(r)cfRules=r;
    return load(OPR_KEY);
  }).then(function(opr){
    if(opr)oprItems=opr;
    else{oprItems=[{amount:4250,from:"2026-01",to:"2026-05"}];save(OPR_KEY,oprItems);}
    return load(SK);
  }).then(function(saved){
    if(saved){cfData=saved.data||null;cfOv=saved.overrides||{};}
    renderOV();
  });
}
function saveCF(){if(cfData)save(SK,{data:cfData,overrides:cfOv});}

function importRows(newRows){
  if(!cfData||cfData.length===0){
    cfData=newRows;
    cfBanner="Imported "+newRows.length+" transactions";
  } else {
    var r=dedup(cfData,newRows);
    cfBanner="Added "+r.added+" new, skipped "+r.skipped+" duplicates ("+cfData.length+" total)";
  }
  cfMonth=null;saveCF();renderOV();
  if(cfBannerTimer)clearTimeout(cfBannerTimer);
  cfBannerTimer=setTimeout(function(){cfBanner=null;renderOV();},5000);
}

function handleFile(file){
  if(file.name.toLowerCase().endsWith(".pdf")||file.type==="application/pdf"){
    var reader=new FileReader();
    reader.onload=function(ev){
      cfBanner="Parsing PDF statement…";renderOV();
      import("./pdf-parser.mjs").then(function(mod){
        return mod.parsePDF(ev.target.result);
      }).then(function(rows){
        importRows(rows.map(keepFields));
      }).catch(function(err){
        cfBanner="PDF import failed: "+err.message;renderOV();
        if(cfBannerTimer)clearTimeout(cfBannerTimer);
        cfBannerTimer=setTimeout(function(){cfBanner=null;renderOV();},8000);
      });
    };
    reader.readAsArrayBuffer(file);
  } else {
    var reader2=new FileReader();
    reader2.onload=function(ev){
      importRows(parseCSV(ev.target.result));
    };
    reader2.readAsText(file);
  }
}

function processTxs(){
  if(!cfData)return[];
  return cfData.map(function(r,i){
    var ref=r["Ref. number"]||String(i);
    var amt=parseFloat(r["Amount"])||0;
    var desc=r["Description"]||"";
    var type=r["Transaction type"]||"";
    var acct=r["Account type"]||"";
    var key=normDesc(desc);
    var cat=cfOv[ref]||cfRules[key]||categorize(desc,type);
    var src=cfOv[ref]?"set for this transaction only":cfRules[key]?"your rule for similar transactions":"automatic";
    var month=r["Date"].slice(0,7);
    var isSpend=acct==="Current"||acct==="Joint Current";
    return {key:key,src:src,id:ref,amt:amt,date:r["Date"],desc:desc,type:type,acct:acct,cat:cat,month:month,isSpend:isSpend};
  });
}

function oprSyntheticTxs(){
  var out=[];
  oprItems.forEach(function(item){
    var m=item.from;
    while(m<=item.to){
      out.push({key:"opr-rent",src:"off-platform",id:"opr-"+m,amt:-item.amount,
        date:m+"-15",desc:"Off-platform rent (other bank)",type:"Debit",
        acct:"Current",cat:"Rent & Housing",month:m,isSpend:true,synthetic:true});
      var y=parseInt(m.slice(0,4)),mo=parseInt(m.slice(5,7))+1;
      if(mo>12){mo=1;y++;}
      m=y+"-"+(mo<10?"0":"")+mo;
    }
  });
  return out;
}

var INCOME_CATS=new Set(["Salary","Interest & Cashback","Other"]);
var FAMILY_CATS=new Set(["Family Transfer","Partner Contribution"]);
function flow(t){
  if(INTERNAL.has(t.cat))return [0,0];
  if(t.amt>0&&INCOME_CATS.has(t.cat))return [t.amt,0];
  return [0,-t.amt];
}
function calcPartnerContrib(allTxs,rg){
  var net=0;
  allTxs.forEach(function(t){
    if(!t.isSpend)return;
    if(t.month<rg.from||t.month>rg.to)return;
    if(FAMILY_CATS.has(t.cat)) net+=t.amt;
  });
  return Math.max(net,0);
}

// ===== SHARED VIEW =====
var rgPreset="1", rgFrom=null, rgTo=null, rgSingleIdx=null;
// Per-tab time range state
var tabRanges={overview:{p:"1",f:null,t:null,si:null},trends:{p:"ytd",f:null,t:null,si:null}};
var activeTab="overview";
function saveTabRange(){tabRanges[activeTab]={p:rgPreset,f:rgFrom,t:rgTo,si:rgSingleIdx};}
function loadTabRange(tab){var r=tabRanges[tab];rgPreset=r.p;rgFrom=r.f;rgTo=r.t;rgSingleIdx=r.si;activeTab=tab;}
var PRESETS=[["1","This month"],["3","3 mo"],["6","6 mo"],["12","12 mo"],["ytd","YTD"],["all","All"]];

function addMonths(m,n){
  var y=parseInt(m.slice(0,4)),mo=parseInt(m.slice(5,7))-1+n;
  y+=Math.floor(mo/12);mo=((mo%12)+12)%12;
  return y+"-"+(mo<9?"0":"")+(mo+1);
}
function resolveRange(months){
  if(!months.length)return {from:"0000-00",to:"9999-99"};
  var first=months[0],last=months[months.length-1],from=first,to=last;
  if(rgPreset==="1"&&rgSingleIdx!==null){
    // Single-month navigation: show the month at rgSingleIdx
    var idx=Math.max(0,Math.min(rgSingleIdx,months.length-1));
    return {from:months[idx],to:months[idx]};
  }
  if(rgPreset==="custom"&&months.indexOf(rgFrom)>=0&&months.indexOf(rgTo)>=0){from=rgFrom;to=rgTo;}
  else if(rgPreset==="ytd")from=last.slice(0,4)+"-01";
  else if(rgPreset!=="all"&&rgPreset!=="custom")from=addMonths(last,-((parseInt(rgPreset)||1)-1));
  from=months.filter(function(m){return m>=from;})[0]||last;
  return {from:from,to:to};
}
function viewData(useAcct){
  var all=processTxs().concat(oprSyntheticTxs());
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
function avgRentAll(vd,useAcct){
  var tot=0,firstRentMonth=null;
  vd.all.forEach(function(t){
    if(!t.isSpend||t.amt>=0||t.cat!=="Rent & Housing")return;
    if(useAcct&&cfFilter==="personal"&&t.acct!=="Current")return;
    if(useAcct&&cfFilter==="joint"&&t.acct!=="Joint Current")return;
    tot-=t.amt;
    if(!firstRentMonth||t.month<firstRentMonth)firstRentMonth=t.month;
  });
  if(!firstRentMonth||!vd.months.length)return {avg:0,from:null};
  var rentMonths=vd.months.filter(function(m){return m>=firstRentMonth;});
  return {avg:rentMonths.length?tot/rentMonths.length:0,from:firstRentMonth};
}
function periodLabel(rg){return rg.from===rg.to?fmtMonth(rg.from):fmtMonth(rg.from)+" – "+fmtMonth(rg.to);}

// ===== BOTTOM SHEET =====
var sheetTx=null, sheetCallback=null;
function openSheet(tx,allTxs,onDone){
  sheetTx=tx;
  sheetCallback=onDone;
  var overlay=document.getElementById("sheet-overlay");
  var sheet=document.getElementById("sheet");
  var grid=document.getElementById("sheet-grid");
  var title=document.getElementById("sheet-title");
  title.textContent="Recategorize: "+tx.desc.slice(0,30)+(tx.desc.length>30?"…":"");
  grid.innerHTML="";
  Object.keys(CATS).forEach(function(cat){
    var isSel=tx.cat===cat;
    var opt=el("div",{className:"sheet-opt"+(isSel?" sel":""),onclick:function(){
      if(cfApplyAll){
        cfRules[tx.key]=cat;
        allTxs.forEach(function(t){if(t.key===tx.key)delete cfOv[t.id];});
        saveRules();
      } else {
        cfOv[tx.id]=cat;
      }
      saveCF();closeSheet();if(sheetCallback)sheetCallback();
    }},CATS[cat].icon+" "+cat);
    grid.appendChild(opt);
  });
  // Show scope toggle and reset at bottom of sheet
  var footer=el("div",{style:{padding:"10px 16px 4px",display:"flex",gap:"6px",flexWrap:"wrap"}});
  var nSim=allTxs.filter(function(t){return t.key===tx.key;}).length;
  footer.appendChild(el("button",{className:"tx-scope-btn"+(cfApplyAll?" active":""),onclick:function(){cfApplyAll=true;openSheet(tx,allTxs,onDone);}},"All similar ("+nSim+")"));
  footer.appendChild(el("button",{className:"tx-scope-btn"+(!cfApplyAll?" active":""),onclick:function(){cfApplyAll=false;openSheet(tx,allTxs,onDone);}},"Only this one"));
  var canReset=!!(cfOv[tx.id]||cfRules[tx.key]);
  if(canReset) footer.appendChild(el("button",{className:"tx-scope-btn",onclick:function(){
    delete cfOv[tx.id];delete cfRules[tx.key];saveRules();saveCF();closeSheet();if(sheetCallback)sheetCallback();
  }},"Reset to auto"));
  grid.parentNode.appendChild(footer);
  requestAnimationFrame(function(){
    overlay.classList.add("open");
    sheet.classList.add("open");
  });
}
function closeSheet(){
  document.getElementById("sheet-overlay").classList.remove("open");
  document.getElementById("sheet").classList.remove("open");
  sheetTx=null;
}
document.getElementById("sheet-overlay").onclick=closeSheet;

// ===== CONTROLS =====
function timeBar(vd,rerender){
  var box=el("div");
  var months=vd.months,rg=vd.rg;
  if(!months.length)return box;
  var row=el("div",{className:"time-bar"});
  PRESETS.forEach(function(p){
    var label=p[1];
    row.appendChild(el("button",{className:"time-chip"+(rgPreset===p[0]?" active":""),onclick:function(){
      rgPreset=p[0];
      if(p[0]!=="1")rgSingleIdx=null; // reset single-month nav when picking another preset
      rerender();
    }},label));
  });
  box.appendChild(row);

  // Single-month picker: scrollable row of month chips
  if(rgPreset==="1"){
    var curIdx=rgSingleIdx!==null?Math.max(0,Math.min(rgSingleIdx,months.length-1)):months.length-1;
    var mRow=el("div",{className:"time-bar",style:{paddingTop:"4px",paddingBottom:"12px"}});
    months.forEach(function(m,i){
      var chip=el("button",{className:"time-chip"+(i===curIdx?" active":""),onclick:function(){rgSingleIdx=i;rerender();}},fmtMonth(m));
      if(i===curIdx)chip.id="active-month-chip";
      mRow.appendChild(chip);
    });
    box.appendChild(mRow);
    // Scroll the active month into view
    requestAnimationFrame(function(){
      var ac=document.getElementById("active-month-chip");
      if(ac)ac.scrollIntoView({inline:"center",block:"nearest",behavior:"instant"});
    });
  }

  // Custom pickers (show when preset is custom or always for navigation)
  if(rgPreset==="custom"||rgPreset==="all"){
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
    var prev=el("button",{className:"time-step",onclick:function(){setCustom(months[iF-1],months[iT-1]);}},"‹");
    var next=el("button",{className:"time-step",onclick:function(){setCustom(months[iF+1],months[iT+1]);}},"›");
    prev.disabled=iF<=0;next.disabled=iT>=months.length-1;
    box.appendChild(el("div",{className:"time-custom"},
      prev,picker(rg.from,function(v){setCustom(v,rg.to);})," – ",picker(rg.to,function(v){setCustom(rg.from,v);}),next
    ));
  }
  return box;
}

function acctSeg(rerender){
  var wrap=el("div",{className:"seg-wrap"});
  var seg=el("div",{className:"seg"});
  [["all","All"],["personal","Current"],["joint","Joint"]].forEach(function(f){
    seg.appendChild(el("button",{className:cfFilter===f[0]?"active":"",onclick:function(){cfFilter=f[0];rerender();}},f[1]));
  });
  wrap.appendChild(seg);
  return wrap;
}

// ===== OVERVIEW TAB =====
function renderOV(){
  var root=document.getElementById("overview-view");
  root.innerHTML="";
  try { _renderOV(root); } catch(e) {
    console.error("renderOV error:",e);
    root.innerHTML='<div style="padding:40px 20px;color:#fb7185;font-size:14px;word-break:break-word"><b>Render error:</b><br>'+e.message+'<br><pre style="font-size:11px;color:#a1a1aa;margin-top:8px;white-space:pre-wrap">'+e.stack+'</pre></div>';
  }
}
function _renderOV(root){
  if(!cfData){
    var fi=el("input",{type:"file",accept:".csv,.pdf",style:{display:"none"},onchange:function(e){if(e.target.files[0])handleFile(e.target.files[0]);}});
    root.appendChild(el("div",{className:"empty"},
      el("div",{className:"empty-icon"},"\u{1F4B8}"),
      el("h2",null,"Finance Hub"),
      el("p",null,"Upload your WIO bank statement to get started."),
      fi,
      el("button",{className:"btn",onclick:function(){fi.click();}},"Upload statement")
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
    var f=flow(tx);m.realInc+=f[0];m.realExp+=f[1];
    if(!m.byCat[tx.cat])m.byCat[tx.cat]=0;
    m.byCat[tx.cat]+=tx.amt;
  });

  var totInc=0,totExp=0,totCat={},nMo=months.length;
  Object.values(monthMap).forEach(function(m){
    totInc+=m.realInc;totExp+=m.realExp;
    Object.entries(m.byCat).forEach(function(e){totCat[e[0]]=(totCat[e[0]]||0)+e[1];});
  });
  var dNet=totInc-totExp;
  var emiContrib=calcPartnerContrib(vd.all,vd.rg);

  var fi2=el("input",{type:"file",accept:".csv,.pdf",style:{display:"none"},onchange:function(e){if(e.target.files[0]){handleFile(e.target.files[0]);e.target.value="";}}});
  root.appendChild(fi2);

  if(cfBanner)root.appendChild(el("div",{className:"banner"},cfBanner));

  // Page header — minimal
  root.appendChild(el("div",{className:"page-header"},
    el("div",{className:"page-title"},"Finance Hub"),
    el("div",{className:"page-actions"},
      el("button",{className:"btn-sm",onclick:function(){fi2.click();}},"Upload")
    )
  ));

  // Account segmented control
  root.appendChild(acctSeg(renderOV));

  // Time selector
  root.appendChild(timeBar(vd,renderOV));

  // ===== HERO NUMBER =====
  var hero=el("div",{className:"hero"});

  if(cfFilter==="joint"){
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
    hero.appendChild(el("div",{className:"hero-label"},"Joint Account Balance"));
    hero.appendChild(el("div",{className:"hero-amount",style:{color:jBalance>=0?"var(--green)":"var(--red)"}},fmt(jBalance)+" AED"));
    hero.appendChild(el("div",{className:"hero-sub"},
      el("span",{style:{color:"var(--green)"}},fmt(jNetFunding)+" in"),
      "·",
      el("span",{style:{color:"var(--red)"}},fmt(jExp)+" out")
    ));
    root.appendChild(hero);
    // Quick stats
    root.appendChild(el("div",{className:"qstats"},
      el("div",{className:"qstat"},el("div",{className:"qstat-label"},"Emilia's Share"),el("div",{className:"qstat-val",style:{color:"var(--green)"}},fmt(emiContrib))),
      el("div",{className:"qstat"},el("div",{className:"qstat-label"},"Expenses"),el("div",{className:"qstat-val",style:{color:"var(--red)"}},fmt(jExp))),
      el("div",{className:"qstat"},el("div",{className:"qstat-label"},"Net Funding"),el("div",{className:"qstat-val"},fmt(jNetFunding)))
    ));
  } else if(cfFilter==="all"){
    var adjNet=totInc+emiContrib-totExp;
    var perMo=nMo>1?adjNet/nMo:adjNet;
    hero.appendChild(el("div",{className:"hero-label"},nMo>1?"Net per month":"Net this period"));
    hero.appendChild(el("div",{className:"hero-amount",style:{color:perMo>=0?"var(--green)":"var(--red)"}},fmt(perMo)+" AED"));
    hero.appendChild(el("div",{className:"hero-sub"},
      el("span",{style:{color:"var(--green)"}},fmt(totInc)+" earned"),
      emiContrib>0?el("span",{style:{color:"var(--green)"}},"+"+fmt(emiContrib)+" Emilia"):null,
      "·",
      el("span",{style:{color:"var(--red)"}},fmt(totExp)+" spent")
    ));
    root.appendChild(hero);
    // Quick stats
    var adjRate=(totInc+emiContrib)>0?(adjNet/(totInc+emiContrib)*100).toFixed(0):"0";
    root.appendChild(el("div",{className:"qstats"},
      el("div",{className:"qstat"},el("div",{className:"qstat-label"},"Income"),el("div",{className:"qstat-val",style:{color:"var(--green)"}},fmt(totInc))),
      el("div",{className:"qstat"},el("div",{className:"qstat-label"},"Spending"),el("div",{className:"qstat-val",style:{color:"var(--red)"}},fmt(totExp))),
      el("div",{className:"qstat"},el("div",{className:"qstat-label"},"Savings Rate"),el("div",{className:"qstat-val"},adjRate+"%"))
    ));
  } else {
    // Current Only
    var saveRate=totInc>0?((dNet/totInc)*100).toFixed(0):"0";
    var perMo2=nMo>1?dNet/nMo:dNet;
    hero.appendChild(el("div",{className:"hero-label"},nMo>1?"Net per month":"Net this period"));
    hero.appendChild(el("div",{className:"hero-amount",style:{color:perMo2>=0?"var(--green)":"var(--red)"}},fmt(perMo2)+" AED"));
    hero.appendChild(el("div",{className:"hero-sub"},
      el("span",{style:{color:"var(--green)"}},fmt(totInc)+" in"),
      "·",
      el("span",{style:{color:"var(--red)"}},fmt(totExp)+" out")
    ));
    root.appendChild(hero);
    root.appendChild(el("div",{className:"qstats"},
      el("div",{className:"qstat"},el("div",{className:"qstat-label"},"Income"),el("div",{className:"qstat-val",style:{color:"var(--green)"}},fmt(totInc))),
      el("div",{className:"qstat"},el("div",{className:"qstat-label"},"Expenses"),el("div",{className:"qstat-val",style:{color:"var(--red)"}},fmt(totExp))),
      el("div",{className:"qstat"},el("div",{className:"qstat-label"},"Savings Rate"),el("div",{className:"qstat-val"},saveRate+"%"))
    ));
  }

  // Info hint (replaces the wall of text)
  var hintText=cfFilter==="joint"
    ?"Joint account: deposits minus withdrawals. Internal family transfers excluded from expenses."
    :cfFilter==="all"
    ?"Household view: your salary + Emilia's contributions in, real spending out. Savings and internal transfers excluded."
    :"Current account only. Transfers to joint/savings excluded from spending.";
  root.appendChild(el("div",{className:"hint"},hintText));

  // Expandable breakdown (old countedCard, now collapsed by default)
  root.appendChild(el("button",{className:"btn-sm",style:{marginBottom:"10px",fontSize:"12px",color:"var(--muted)"},onclick:function(){cfShowInfo=!cfShowInfo;renderOV();}},
    (cfShowInfo?"Hide":"Show")+" detailed breakdown"));
  if(cfShowInfo)root.appendChild(countedCard(vd,txs,nMo));

  // ===== CATEGORY BARS =====
  var catEntries=Object.entries(totCat);
  var expCats=catEntries.filter(function(e){return e[1]<0&&!INTERNAL.has(e[0]);}).sort(function(a,b){return a[1]-b[1];});
  var incCats=catEntries.filter(function(e){return e[1]>0&&!INTERNAL.has(e[0]);}).sort(function(a,b){return b[1]-a[1];});

  function catSection(title,cats,maxVal){
    if(cats.length===0)return document.createTextNode("");
    var card=el("div",{className:"card"});
    card.appendChild(el("div",{className:"card-header"},
      el("div",{className:"card-title"},title),
      el("div",{className:"card-action"},cats.length+" categories")
    ));
    cats.forEach(function(entry){
      var cat=entry[0],val=entry[1];
      var ci=CATS[cat]||CATS["Other"];
      var pct=Math.min(Math.abs(val)/maxVal*100,100);
      card.appendChild(el("div",{className:"bar-row",onclick:function(){cfCatFilter=cat;cfShowAll=false;renderOV();}},
        el("div",{className:"bar-icon"},ci.icon),
        el("div",{className:"bar-name"},cat),
        el("div",{className:"bar-track"},el("div",{className:"bar-fill",style:{width:pct+"%",background:ci.color}})),
        el("div",{className:"bar-val",style:{color:val>=0?"var(--green)":"var(--red)"}},fmt(Math.abs(val)))
      ));
    });
    return card;
  }

  var maxE=expCats.length?Math.max.apply(null,expCats.map(function(e){return Math.abs(e[1]);})):1;
  root.appendChild(catSection("Spending",expCats,maxE));
  if(incCats.length>0){
    var maxI=Math.max.apply(null,incCats.map(function(e){return e[1];}));
    root.appendChild(catSection("Income",incCats,maxI||1));
  }

  // ===== TRANSACTIONS — grouped by day =====
  var showTxs=txs;
  if(cfCatFilter) showTxs=showTxs.filter(function(t){return t.cat===cfCatFilter;});

  var txCard=el("div",{className:"card"});
  if(cfCatFilter){
    var cfci=CATS[cfCatFilter]||CATS["Other"];
    txCard.appendChild(el("button",{className:"cat-back",onclick:function(){cfCatFilter=null;renderOV();}},"← All categories"));
    txCard.appendChild(el("div",{className:"card-header"},
      el("div",{className:"card-title"},cfci.icon+" "+cfCatFilter),
      el("div",{className:"card-action"},showTxs.length+" transactions")
    ));
  } else {
    txCard.appendChild(el("div",{className:"card-header"},
      el("div",{className:"card-title"},"Recent transactions"),
      el("div",{className:"card-action"},showTxs.length+" total")
    ));
  }

  var sortedTxs=showTxs.slice().sort(function(a,b){return b.date.localeCompare(a.date);});

  // Group by day
  var dayGroups=[];
  var curDay=null,curGroup=null;
  sortedTxs.forEach(function(tx){
    if(tx.date!==curDay){
      curDay=tx.date;
      curGroup={date:tx.date,txs:[]};
      dayGroups.push(curGroup);
    }
    curGroup.txs.push(tx);
  });

  // Show limited days unless cfShowAll or category filter
  var maxDays=cfCatFilter?999:cfShowAll?999:14;
  var visibleDays=dayGroups.slice(0,maxDays);
  var hiddenCount=dayGroups.length-visibleDays.length;

  visibleDays.forEach(function(day){
    var daySpent=0;
    day.txs.forEach(function(tx){if(tx.amt<0&&!INTERNAL.has(tx.cat))daySpent-=tx.amt;});
    txCard.appendChild(el("div",{className:"tx-day"},
      el("span",null,fmtDateFull(day.date)),
      daySpent>0?el("span",{className:"tx-day-total",style:{color:"var(--red)"}},"-"+fmt(daySpent)):null
    ));
    day.txs.forEach(function(tx){
      var ci=CATS[tx.cat]||CATS["Other"];
      var isOpen=cfExpandedTx===tx.id;
      var row=el("div",{className:"tx-row",style:isOpen?{background:"rgba(255,255,255,.03)",borderRadius:"8px 8px 0 0"}:{},onclick:function(){cfExpandedTx=isOpen?null:tx.id;renderOV();}},
        el("div",{className:"tx-icon"},ci.icon),
        el("div",{className:"tx-desc"},tx.desc),
        el("div",{className:"tx-cat-tag"},tx.cat),
        el("div",{className:"tx-amt",style:{color:tx.amt>=0?"var(--green)":"var(--red)"}},fmt(tx.amt))
      );
      txCard.appendChild(row);
      if(isOpen){
        var expandContent=[
          el("div",{className:"tx-full-desc"},tx.desc),
          el("div",{className:"tx-meta"},tx.date+" · "+tx.type+" · "+tx.acct),
          el("div",{className:"tx-meta"},"Category: "+tx.cat+" ("+tx.src+")")
        ];
        if(!tx.synthetic){
          expandContent.push(el("button",{className:"btn-sm",style:{width:"100%",textAlign:"center",marginTop:"4px"},onclick:function(e){
            e.stopPropagation();
            openSheet(tx,allTxs,renderOV);
          }},"Change category"));
        } else {
          expandContent.push(el("div",{className:"tx-meta",style:{fontStyle:"italic"}},"Managed in Settings → Off-Platform Rent"));
        }
        var expDiv=el("div",{className:"tx-expand"});
        expandContent.forEach(function(c){expDiv.appendChild(c);});
        txCard.appendChild(expDiv);
      }
    });
  });

  if(hiddenCount>0){
    txCard.appendChild(el("div",{className:"show-more"},
      el("button",{onclick:function(){cfShowAll=true;renderOV();}},"Show "+hiddenCount+" more days")
    ));
  }

  root.appendChild(txCard);
}

// Detailed breakdown card (kept for people who want it)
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
  var card=el("div",{className:"card",style:{background:"rgba(255,255,255,0.02)"}});

  function section(title,total,map){
    card.appendChild(el("div",{className:"ct-h"},el("span",null,title),el("span",null,fmt(total))));
    var keys=Object.keys(map).sort(function(a,b){return map[b]-map[a];});
    if(!keys.length)card.appendChild(el("div",{className:"ct-note"},"Nothing in this period."));
    keys.forEach(function(c){
      card.appendChild(el("div",{className:"ct-row"},el("span",null,(CATS[c]||CATS["Other"]).icon+" "+c),el("span",null,fmt(map[c]))));
    });
  }
  section("Income",totI,inc);
  section("Expenses",totE,exp);

  card.appendChild(el("div",{className:"ct-h"},el("span",null,"Internal transfers"),el("span",null,"")));
  var ik=Object.keys(intl);
  if(!ik.length)card.appendChild(el("div",{className:"ct-note"},"None."));
  ik.forEach(function(c){
    card.appendChild(el("div",{className:"ct-row"},el("span",null,(CATS[c]||CATS["Other"]).icon+" "+c),el("span",null,"in "+fmt(intl[c].inn)+" / out "+fmt(intl[c].out))));
  });

  if(emiContrib>0) card.appendChild(el("div",{className:"ct-note"},"Emilia's contribution: "+fmt(emiContrib)+" AED (net of Family Transfers across both accounts)."));
  if(refundTot>0) card.appendChild(el("div",{className:"ct-note"},"Refunds ("+fmt(refundTot)+") subtracted from expenses, not counted as income."));
  return card;
}

// ===== TRENDS TAB =====
var moSmooth=true;

// Chart colours — colour-blind checked
var VIZ={inc:"#3987e5",exp:"#d95926",neg:"#e66767",grid:"rgba(255,255,255,.06)",axis:"rgba(255,255,255,.18)",ink:"#94a3b8"};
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

function barChart(o){
  var W=o.width,H=170,L=36,R=4,T=8,B=20,n=o.months.length,ns=o.series.length;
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
    svg.appendChild(sv("text",{x:L-4,y:y(t)+3.5,"text-anchor":"end",fill:VIZ.ink,"font-size":9},fmtK(t)));
  });
  var band=(W-L-R)/n,gap=ns>1?2:0;
  var bw=Math.max(2,Math.min(20,(band*0.72-(ns-1)*gap)/ns)),gw=ns*bw+(ns-1)*gap;
  var step=Math.max(1,Math.ceil(n/Math.max(1,Math.floor((W-L-R)/44))));
  var hi=sv("rect",{x:0,y:T,width:band,height:ph,fill:"rgba(255,255,255,.05)",rx:3,visibility:"hidden"});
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
      svg.appendChild(sv("text",{x:L+i*band+band/2,y:H-4,"text-anchor":"middle",fill:VIZ.ink,"font-size":9},lbl));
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

function renderTR(){
  var root=document.getElementById("trends-view");
  root.innerHTML="";
  if(!cfData){
    root.appendChild(el("div",{className:"empty",style:{padding:"40px"}},
      el("div",{className:"empty-icon"},"\u{1F4CA}"),
      el("p",{style:{color:"var(--muted)"}},"Upload a CSV in the Overview tab first.")
    ));
    return;
  }
  root.appendChild(el("div",{className:"page-header"},el("div",{className:"page-title"},"Trends")));

  // Account filter + time range
  root.appendChild(acctSeg(renderTR));
  root.appendChild(timeBar(viewData(true),renderTR));

  // Smooth toggle
  var toggleRow=el("div",{className:"filter-row"});
  toggleRow.appendChild(el("button",{className:"month-chip"+(moSmooth?" active":""),onclick:function(){moSmooth=true;renderTR();}},"Rent smoothed"));
  toggleRow.appendChild(el("button",{className:"month-chip"+(!moSmooth?" active":""),onclick:function(){moSmooth=false;renderTR();}},"Actual"));
  root.appendChild(toggleRow);

  var vd=viewData(true),txs=vd.txs;

  // Build insights data
  var mm={},merch={};
  txs.forEach(function(t){
    if(INTERNAL.has(t.cat))return;
    var m=mm[t.month]||(mm[t.month]={inc:0,exp:0,rent:0,cat:{}});
    var f=flow(t);
    if(f[0]){m.inc+=f[0];return;}
    var a=f[1]; m.exp+=a;
    if(t.cat==="Rent & Housing")m.rent+=a;
    m.cat[t.cat]=(m.cat[t.cat]||0)+a;
    var k=merch[t.key]||(merch[t.key]={name:t.desc,total:0,n:0,cat:t.cat});
    k.total+=a;if(a>0)k.n++;
  });
  var months=Object.keys(mm).sort(),n=months.length;
  if(!n){
    root.appendChild(el("div",{className:"card"},el("p",{style:{color:"var(--muted)",fontSize:"14px"}},"No data for this period.")));
    return;
  }
  var rentInfo=avgRentAll(vd,true),avgRent=rentInfo.avg,rentFrom=rentInfo.from;
  function isRentMonth(m){return rentFrom&&m>=rentFrom;}
  function catVal(m,c){return moSmooth&&c==="Rent & Housing"&&isRentMonth(m)?avgRent:(mm[m].cat[c]||0);}
  var inc=months.map(function(m){return mm[m].inc;});
  var exp=months.map(function(m){return moSmooth&&isRentMonth(m)?mm[m].exp-mm[m].rent+avgRent:mm[m].exp;});
  function sum(a){return a.reduce(function(s,v){return s+v;},0);}
  // Partner contributions per month (All view only, to match Overview)
  var emiByMonth={},emiC=0;
  if(cfFilter==="all"){
    vd.all.forEach(function(t){
      if(!t.isSpend)return;
      if(t.month<vd.rg.from||t.month>vd.rg.to)return;
      if(FAMILY_CATS.has(t.cat)&&t.amt>0){
        emiByMonth[t.month]=(emiByMonth[t.month]||0)+t.amt;
        emiC+=t.amt;
      }
    });
  }
  var tInc=sum(inc),tExp=sum(exp);
  var tNet=tInc+emiC-tExp;
  // Adjust net per month to include partner contributions
  var net=months.map(function(m,i){return inc[i]+(emiByMonth[m]||0)-exp[i];});
  var catTot={};
  months.forEach(function(m){Object.keys(mm[m].cat).forEach(function(c){catTot[c]=(catTot[c]||0)+mm[m].cat[c];});});
  if(moSmooth&&avgRent>0){var nRent=months.filter(isRentMonth).length;catTot["Rent & Housing"]=avgRent*nRent;}
  var cats=Object.keys(catTot).sort(function(a,b){return catTot[b]-catTot[a];});
  var last=months[n-1];

  // Headline insights
  var lines=[];
  var totalIn=tInc+emiC;
  if(totalIn>0){
    lines.push(tNet>=0
      ?"Saved "+fmt(tNet)+" of "+fmt(totalIn)+" income"+(emiC>0?" (incl. Emilia)":"")+" ("+(tNet/totalIn*100).toFixed(0)+"% rate)."
      :"Overspent by "+fmt(-tNet)+" beyond "+fmt(totalIn)+" income"+(emiC>0?" (incl. Emilia)":"")+".");
  }
  if(cats.length&&tExp>0)lines.push("Top category: "+cats[0]+" at "+fmt(catTot[cats[0]])+" ("+(catTot[cats[0]]/tExp*100).toFixed(0)+"%).");
  if(n>=3){
    var best=0,worst=0;
    net.forEach(function(v,i){if(v>net[best])best=i;if(v<net[worst])worst=i;});
    if(best!==worst)lines.push("Best: "+fmtMonth(months[best])+" (+"+fmt(net[best])+"). Toughest: "+fmtMonth(months[worst])+" ("+(net[worst]>=0?"+":"")+fmt(net[worst])+").");
  }
  if(lines.length){
    var hl=el("div",{className:"card"});
    hl.appendChild(el("div",{className:"card-title",style:{marginBottom:"8px"}},"Summary · "+periodLabel(vd.rg)));
    var ul=el("ul",{className:"viz-list"});
    lines.forEach(function(l){ul.appendChild(el("li",null,l));});
    hl.appendChild(ul);
    root.appendChild(hl);
  }

  if(moSmooth)root.appendChild(el("div",{className:"mo-info"},"Rent smoothed to "+fmt(avgRent)+" AED/mo average."));

  var W=Math.max(240,root.clientWidth-40);

  // Income vs Spending chart
  root.appendChild(el("div",{className:"card"},
    el("div",{className:"viz-title"},"Income vs Spending"),
    el("div",{className:"viz-sub"},"Tap a bar for details."),
    barChart({months:months,width:W,
      series:[{name:"Income",color:VIZ.inc,values:inc},{name:"Spending",color:VIZ.exp,values:exp}],
      idle:"Avg: "+fmt(totalIn/n)+" in, "+fmt(tExp/n)+" out",
      readout:function(i){return fmtMonth(months[i])+": "+fmt(inc[i]+(emiByMonth[months[i]]||0))+" in, "+fmt(exp[i])+" out";}})
  ));

  // Net savings chart
  root.appendChild(el("div",{className:"card"},
    el("div",{className:"viz-title"},"Monthly Savings"+(emiC>0?" (incl. Emilia)":"")),
    el("div",{className:"viz-sub"},"Above line = saved. Below = overspent."),
    barChart({months:months,width:W,
      series:[{name:"Saved",color:VIZ.inc,negColor:VIZ.neg,values:net}],
      idle:"Avg: "+(tNet>=0?"+":"")+fmt(tNet/n)+"/mo",
      readout:function(i){return fmtMonth(months[i])+": "+(net[i]>=0?"saved ":"overspent ")+fmt(Math.abs(net[i]));}})
  ));

  // Emilia's contributions chart (All view only)
  if(emiC>0){
    var emiVals=months.map(function(m){return emiByMonth[m]||0;});
    var emiAvg=emiC/n;
    root.appendChild(el("div",{className:"card"},
      el("div",{className:"viz-title"},"Emilia's Contributions"),
      el("div",{className:"viz-sub"},"Partner contributions toward shared expenses."),
      barChart({months:months,width:W,
        series:[{name:"Emilia",color:"#a855f7",values:emiVals}],
        idle:"Avg: "+fmt(emiAvg)+"/mo · Total: "+fmt(emiC),
        readout:function(i){return fmtMonth(months[i])+": "+fmt(emiVals[i]);}})
    ));
  }

  // Category sparklines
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
    var foot=n>1?fmtMonth(last)+": "+fmt(lastV)+(Math.abs(diff)>=1?" ("+(diff>0?"▲":"▼")+Math.abs(diff).toFixed(0)+"%)":""):fmtMonth(last);
    tiles.appendChild(el("div",{className:"tile"},
      el("div",{className:"tile-name"},(CATS[c]||CATS["Other"]).icon+" "+c),
      el("div",{className:"tile-val"},fmt(avg)," ",el("small",null,"/mo")),
      spark,
      el("div",{className:"tile-foot"},foot)
    ));
  });
  root.appendChild(el("div",{className:"card"},
    el("div",{className:"viz-title"},"By Category"),
    el("div",{className:"viz-sub"},"Each tile scaled to its own max. Compare shapes, not heights."),
    tiles
  ));

  // Monthly table
  var monthMap={};
  txs.forEach(function(tx){
    if(!monthMap[tx.month]) monthMap[tx.month]={income:0,expenses:0,rent:0,otherExp:0};
    var m=monthMap[tx.month];
    var f=flow(tx);
    m.income+=f[0]; m.expenses+=f[1];
    if(tx.cat==="Rent & Housing") m.rent+=f[1]; else m.otherExp+=f[1];
  });
  var mMonths=Object.keys(monthMap).sort();
  if(mMonths.length){
    var rows=[],cumSavings=0,maxBar=0;
    mMonths.forEach(function(m){
      var d=monthMap[m];
      var e=moSmooth&&isRentMonth(m)?(d.otherExp+avgRent):d.expenses;
      var mInc=d.income+(emiByMonth[m]||0);
      var net2=mInc-e;
      cumSavings+=net2;
      if(mInc>maxBar)maxBar=mInc;
      if(e>maxBar)maxBar=e;
      rows.push({month:m,income:mInc,expenses:e,net:net2,cum:cumSavings,rent:d.rent});
    });
    if(!maxBar)maxBar=1;

    var table=el("div",{className:"card"});
    table.appendChild(el("div",{className:"viz-title",style:{marginBottom:"8px"}},"Monthly Breakdown"));
    table.appendChild(el("div",{className:"mo-row mo-head"},
      el("div",null,"Month"),el("div",null,""),
      el("div",{style:{textAlign:"right"}},"In"),
      el("div",{style:{textAlign:"right"}},"Out"),
      el("div",{className:"mo-cum"},"Cumul.")
    ));
    rows.forEach(function(r){
      var incW=(r.income/maxBar)*100;
      var expW=(r.expenses/maxBar)*100;
      table.appendChild(el("div",{className:"mo-row"},
        el("div",{style:{fontWeight:"500",fontSize:"12px"}},fmtMonth(r.month)),
        el("div",{className:"mo-bar-wrap"},
          el("div",{className:"mo-bar-inc",style:{width:incW+"%"}}),
          el("div",{className:"mo-bar-exp",style:{width:expW+"%"}})
        ),
        el("div",{className:"mo-val",style:{color:"var(--green)"}},fmt(r.income)),
        el("div",{className:"mo-net",style:{color:"var(--red)"}},fmt(r.expenses)),
        el("div",{className:"mo-cum",style:{color:r.cum>=0?"var(--green)":"var(--red)"}},fmt(r.cum))
      ));
      table.appendChild(el("div",{style:{textAlign:"right",fontSize:"11px",color:r.net>=0?"var(--green)":"var(--red)",paddingBottom:"2px",fontVariantNumeric:"tabular-nums"}},
        (r.net>=0?"+ ":"- ")+fmt(Math.abs(r.net))
      ));
    });
    root.appendChild(table);
  }

  // Top payees
  var top=Object.keys(merch).map(function(k){return merch[k];}).filter(function(k){return k.total>0;}).sort(function(a,b){return b.total-a.total;}).slice(0,8);
  if(top.length){
    var mCard=el("div",{className:"card"});
    mCard.appendChild(el("div",{className:"viz-title",style:{marginBottom:"8px"}},"Top Payees"));
    var mMax=top[0].total;
    top.forEach(function(k){
      mCard.appendChild(el("div",{className:"bar-row",style:{cursor:"default"}},
        el("div",{className:"bar-icon"},(CATS[k.cat]||CATS["Other"]).icon),
        el("div",{className:"bar-name"},k.name),
        el("div",{className:"bar-track"},el("div",{className:"bar-fill",style:{width:(k.total/mMax*100)+"%",background:VIZ.exp}})),
        el("div",{className:"bar-val",style:{color:"var(--fg)"}},fmt(k.total)),
        el("div",{style:{color:"var(--muted)",fontSize:"11px",flexShrink:"0",width:"22px",textAlign:"right"}},"×"+k.n)
      ));
    });
    root.appendChild(mCard);
  }
}

// ===== SETTINGS TAB =====
function renderST(){
  var root=document.getElementById("settings-view");
  root.innerHTML="";
  root.appendChild(el("div",{className:"page-header"},el("div",{className:"page-title"},"Settings")));

  // Data management
  var dCard=el("div",{className:"card"});
  dCard.appendChild(el("div",{className:"card-title",style:{marginBottom:"12px"}},"Data"));
  if(cfData){
    dCard.appendChild(el("div",{style:{fontSize:"13px",color:"var(--fg2)",marginBottom:"12px"}},cfData.length+" transactions loaded"));
  }
  var fi=el("input",{type:"file",accept:".csv,.pdf",style:{display:"none"},onchange:function(e){if(e.target.files[0]){handleFile(e.target.files[0]);e.target.value="";}}});
  dCard.appendChild(fi);
  dCard.appendChild(el("button",{className:"btn-sm",style:{width:"100%",marginBottom:"8px",textAlign:"center"},onclick:function(){fi.click();}},"Upload statement"));
  if(cfData){
    dCard.appendChild(el("button",{className:"btn-sm",style:{width:"100%",marginBottom:"8px",textAlign:"center",color:"var(--red)"},onclick:function(){
      if(!confirm("Delete all transactions? Category rules are kept."))return;
      cfData=null;cfOv={};remove(SK);renderOV();renderST();
    }},"Clear all data"));
  }
  root.appendChild(dCard);

  // Category rules
  var ruleCount=Object.keys(cfRules).length;
  if(ruleCount>0){
    var rCard=el("div",{className:"card"});
    rCard.appendChild(el("div",{className:"card-title",style:{marginBottom:"12px"}},"Category Rules"));
    rCard.appendChild(el("div",{style:{fontSize:"13px",color:"var(--fg2)",marginBottom:"12px"}},ruleCount+" learned rules"));
    rCard.appendChild(el("button",{className:"btn-sm",style:{width:"100%",textAlign:"center",color:"var(--red)"},onclick:function(){
      if(!confirm("Reset all category rules?"))return;
      cfRules={};saveRules();renderOV();renderST();
    }},"Reset rules"));
    root.appendChild(rCard);
  }

  // Private keywords
  var pkCount=Object.values(privKw).reduce(function(s,a){return s+(Array.isArray(a)?a.length:0);},0);
  if(pkCount>0){
    var pCard=el("div",{className:"card"});
    pCard.appendChild(el("div",{className:"card-title",style:{marginBottom:"12px"}},"Private Keywords"));
    pCard.appendChild(el("div",{style:{fontSize:"13px",color:"var(--fg2)",marginBottom:"12px"}},pkCount+" private keywords stored on this device"));
    root.appendChild(pCard);
  }

  // Off-platform rent
  var oprCard=el("div",{className:"card"});
  oprCard.appendChild(el("div",{className:"card-title",style:{marginBottom:"8px"}},"Off-Platform Rent"));
  oprCard.appendChild(el("div",{style:{fontSize:"13px",color:"var(--fg2)",marginBottom:"12px"}},"Rent paid from other accounts (included in rent smoothing)"));
  oprItems.forEach(function(item,idx){
    var row=el("div",{style:{display:"flex",alignItems:"center",gap:"8px",marginBottom:"8px",fontSize:"13px"}});
    row.appendChild(el("span",{style:{flex:"1"}},item.amount+" AED/mo · "+item.from+" → "+item.to));
    row.appendChild(el("button",{className:"btn-sm",style:{color:"var(--red)",padding:"4px 8px"},onclick:function(){
      oprItems.splice(idx,1);save(OPR_KEY,oprItems);renderOV();renderST();
    }},"✕"));
    oprCard.appendChild(row);
  });
  var oprAdd=el("div",{style:{display:"flex",gap:"6px",flexWrap:"wrap",alignItems:"center"}});
  var oprAmt=el("input",{type:"number",placeholder:"Amount",style:{width:"80px",padding:"6px",borderRadius:"8px",border:"1px solid var(--border)",background:"var(--bg2)",color:"var(--fg)",fontSize:"13px"}});
  var oprFrom=el("input",{type:"month",style:{padding:"6px",borderRadius:"8px",border:"1px solid var(--border)",background:"var(--bg2)",color:"var(--fg)",fontSize:"13px"}});
  var oprTo=el("input",{type:"month",style:{padding:"6px",borderRadius:"8px",border:"1px solid var(--border)",background:"var(--bg2)",color:"var(--fg)",fontSize:"13px"}});
  var oprBtn=el("button",{className:"btn-sm",style:{padding:"6px 12px"},onclick:function(){
    var a=parseFloat(oprAmt.value),f=oprFrom.value,t=oprTo.value;
    if(!a||!f||!t||f>t){alert("Fill amount, from and to month");return;}
    oprItems.push({amount:a,from:f,to:t});save(OPR_KEY,oprItems);renderOV();renderST();
  }},"Add");
  oprAdd.appendChild(oprAmt);oprAdd.appendChild(oprFrom);oprAdd.appendChild(oprTo);oprAdd.appendChild(oprBtn);
  oprCard.appendChild(oprAdd);
  root.appendChild(oprCard);

  // About
  var aCard=el("div",{className:"card"});
  aCard.appendChild(el("div",{className:"card-title",style:{marginBottom:"8px"}},"About"));
  aCard.appendChild(el("div",{style:{fontSize:"13px",color:"var(--muted)",lineHeight:"1.6"}},
    "Finance Hub is a private, offline finance tracker. All data is stored on your device using IndexedDB. Nothing is sent to any server."));
  root.appendChild(aCard);
}

// ===== TABS =====
document.querySelectorAll(".tab").forEach(function(tab){
  tab.addEventListener("click",function(){
    document.querySelectorAll(".tab").forEach(function(t){t.classList.remove("active");});
    tab.classList.add("active");
    var t=tab.getAttribute("data-tab");
    document.getElementById("overview-view").hidden=(t!=="overview");
    document.getElementById("trends-view").hidden=(t!=="trends");
    document.getElementById("settings-view").hidden=(t!=="settings");
    saveTabRange();
    if(t==="overview"||t==="trends")loadTabRange(t);
    if(t==="overview") renderOV();
    if(t==="trends") renderTR();
    if(t==="settings") renderST();
  });
});

// ===== BACKUP =====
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
    renderOV();
    if(!document.getElementById("trends-view").hidden)renderTR();
    if(!document.getElementById("settings-view").hidden)renderST();
    backupMsg("Restored: "+parts.join(", ")+".");
  };
  reader.readAsText(f);
};

// ===== RESIZE =====
var inResize=null;
window.addEventListener("resize",function(){
  if(!document.getElementById("trends-view").hidden){
    if(inResize)clearTimeout(inResize);
    inResize=setTimeout(renderTR,150);
  }
});

// ===== START =====
load(PK).then(function(p){if(p){privKw=p;applyPrivKw();}}).then(initCF).catch(function(err){
  console.error("Startup error:",err);
  var root=document.getElementById("overview-view");
  if(root){root.innerHTML='<div style="padding:40px 20px;color:#fb7185;font-size:14px;word-break:break-word"><b>Error loading app:</b><br>'+String(err)+'<br><br>Try clearing site data in Safari Settings → Advanced → Website Data, then reload.</div>';}
});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
if("serviceWorker" in navigator){
  window.addEventListener("load",function(){
    navigator.serviceWorker.register("sw.js").then(function(reg){reg.update();}).catch(function(e){console.error("SW registration failed",e);});
  });
}
