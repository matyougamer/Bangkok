const $=id=>document.getElementById(id);
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem("bkk-"+k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem("bkk-"+k,JSON.stringify(v))}catch{$("err").textContent="Il browser non permette di salvare."}};
let done=load("done",{}),exp=load("exp",[]),rate=load("rate",DEFAULT_RATE),cur=load("day",0);
if(!DAYS[cur])cur=0;
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const directions=q=>"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(q);

// Mappa
let map,layer,pins,pts=[];
const COL=["#a3201d","#a8216b","#9a5b00"];
let showAirport=false,active=null;
const isAirport=p=>p.d===0&&p.j===0;
function tiles(){
  if(CARTO_KEY)return [L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key="+CARTO_KEY,{subdomains:"abcd",maxZoom:20,attribution:"&copy; OpenStreetMap contributors &copy; CARTO"})];
  const esri=n=>L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/"+n+"/MapServer/tile/{z}/{y}/{x}",{maxNativeZoom:16,maxZoom:19,attribution:"Tiles &copy; Esri"});
  return [esri("World_Light_Gray_Base"),esri("World_Light_Gray_Reference")];
}
function popup(p,at){
  const [time,emo,name,,q]=p.s;
  L.popup({offset:[0,-14]}).setLatLng(at).setContent(el("div",{},el("strong",{textContent:(p.j+1)+". "+emo+" "+name}),el("br"),"Giorno "+(p.d+1)+", "+time,el("br"),
    el("a",{textContent:"Indicazioni in Google Maps",href:directions(q),target:"_blank",rel:"noopener"}))).openOn(map);
}
// Allontana i pin che si toccano: un filo sottile indica la posizione vera.
function drawPins(){
  pins.clearLayers();
  const z=map.getZoom(),MIN=36;
  const real=pts.map(p=>map.project(p.c,z));
  const pos=real.map((r,i)=>r.add([Math.cos(i*2.4),Math.sin(i*2.4)]));
  for(let n=0;n<200;n++)for(let i=0;i<pos.length;i++)for(let k=i+1;k<pos.length;k++){
    const v=pos[k].subtract(pos[i]),dist=Math.hypot(v.x,v.y)||1;
    if(dist<MIN){const push=v.multiplyBy((MIN-dist)/dist/2);pos[i]=pos[i].subtract(push);pos[k]=pos[k].add(push)}
  }
  pts.forEach((p,i)=>{
    const at=map.unproject(pos[i],z),on=active&&active.d===p.d&&active.j===p.j;
    p.at=at;
    if(pos[i].distanceTo(real[i])>6){
      L.polyline([p.c,at],{color:COL[p.d],weight:1.5,interactive:false}).addTo(pins);
      L.circleMarker(p.c,{radius:3,color:COL[p.d],fillOpacity:1,interactive:false}).addTo(pins);
    }
    const icon=L.divIcon({className:"",iconSize:[30,30],html:'<div class="pin'+(on?" on":"")+'" style="background:'+COL[p.d]+'">'+(p.j+1)+'</div>'});
    L.marker(at,{icon,title:p.s[2],riseOnHover:true,riseOffset:2000,zIndexOffset:on?1000:0})
      .on("click",()=>{active=p;drawPins();popup(p,at)}).addTo(pins);
  });
}
function drawMap(focus){
  if(!window.L){$("mapMsg").textContent="Mappa non caricata: controlla la connessione e ricarica la pagina.";return}
  if(!map){
    map=L.map("map",{zoomSnap:.25}).setView([13.74,100.53],13);
    tiles().forEach(t=>t.on("tileerror",()=>$("mapMsg").textContent="Lo sfondo non si carica. Controlla la connessione.").addTo(map));
    layer=L.featureGroup().addTo(map);pins=L.layerGroup().addTo(map);
    map.on("zoomend",drawPins);
  }
  setTimeout(()=>{
    map.invalidateSize();map.closePopup();layer.clearLayers();pts=[];
    const days=$("all").checked?[0,1,2]:[cur];
    days.forEach(d=>{
      L.polyline(COORDS[d],{color:COL[d],weight:3,opacity:.75,dashArray:"6 7"}).addTo(layer);
      DAYS[d].stops.forEach((s,j)=>pts.push({d,j,s,c:COORDS[d][j]}));
    });
    $("airport").hidden=!days.includes(0);
    $("airport").textContent=showAirport?"Inquadra il centro":"Mostra aeroporto";
    active=focus?pts.find(p=>p.d===focus.d&&p.j===focus.j):null;
    if(active){
      if(isAirport(active))showAirport=true;
      map.setView(active.c,16,{animate:false});drawPins();popup(active,active.at);
    }else{
      map.fitBounds(L.latLngBounds(pts.filter(p=>showAirport||!isAirport(p)).map(p=>p.c)),{padding:[40,40],maxZoom:15,animate:false});
      drawPins();
    }
  },200);
}

// Sezioni e giorni
const mobile=matchMedia("(max-width:800px)");
const mapVisible=()=>{const v=document.body.dataset.view;return v==="map"||(v==="list"&&!mobile.matches)};
function view(v,focus){
  document.body.dataset.view=v;
  document.querySelectorAll("#views button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===v));
  if(map)map.closePopup();
  if(v==="budget")render();
  if(mapVisible())drawMap(focus);
}
document.querySelectorAll("#views button").forEach(b=>b.onclick=()=>view(b.dataset.v));
DAYS.forEach((d,i)=>$("days").append(el("button",{textContent:"Giorno "+(i+1),onclick:()=>{show(i);view(document.body.dataset.view)}})));
function progress(){
  const n=DAYS[cur].stops.length,k=DAYS[cur].stops.filter((_,j)=>done[cur+"-"+j]).length;
  $("prog").max=n;$("prog").value=k;$("count").textContent=k+" di "+n+" tappe completate";
}
function show(i){
  cur=i;save("day",i);$("day").value=i;
  [...$("days").children].forEach((b,j)=>b.setAttribute("aria-pressed",j===i));
  $("dayTitle").textContent=DAYS[i].t;$("daySub").textContent=DAYS[i].s;
  $("timeline").replaceChildren(...DAYS[i].stops.map(([time,emo,name,desc,q],j)=>{
    const id=i+"-"+j,open=()=>view(mobile.matches?"map":"list",{d:i,j});
    const li=el("li",{className:"stop"+(done[id]?" done":""),onclick:e=>{if(!e.target.closest("a,label"))open()}});
    const box=el("input",{type:"checkbox",checked:!!done[id],onchange:()=>{done[id]=box.checked;li.classList.toggle("done",box.checked);save("done",done);progress()}});
    box.setAttribute("aria-label","Fatto: "+name);
    const link=el("a",{className:"icon",textContent:"↗",title:"Apri in Google Maps",href:directions(q),target:"_blank",rel:"noopener"});
    link.setAttribute("aria-label","Apri in Google Maps: "+name);
    li.append(el("span",{className:"emoji",textContent:emo}),
      el("div",{},el("span",{className:"time",textContent:time}),
        el("h3",{},el("button",{className:"title",textContent:(j+1)+". "+name})),el("p",{textContent:desc})),
      el("div",{className:"acts"},link,el("label",{className:"icon"},box)));
    return li;
  }));
  $("listPane").scrollTop=0;progress();
}
$("all").onchange=()=>drawMap();
$("airport").onclick=()=>{showAirport=!showAirport;drawMap()};
mobile.addEventListener("change",()=>view(document.body.dataset.view));

// Budget e cambio
const num=s=>parseFloat(String(s).replace(",","."));
const fmt=n=>n.toLocaleString("it-IT",{maximumFractionDigits:2});
const conv=(from,to,f)=>{$(from).oninput=()=>{const v=num($(from).value);$(to).value=isFinite(v)?fmt(f(v)):""}};
conv("eur","thb",v=>v*rate);conv("thb","eur",v=>v/rate);
$("rate").value=fmt(rate);
$("rate").onchange=()=>{const v=num($("rate").value);if(v>0){rate=v;save("rate",v)}$("rate").value=fmt(rate);$("eur").value=$("thb").value="";render()};
const baht=e=>e.c==="THB"?e.a:e.a*rate;
const both=b=>"฿ "+fmt(b)+" (€ "+fmt(b/rate)+")";
function render(){
  const d=+$("day").value,sum=a=>a.reduce((s,e)=>s+baht(e),0);
  $("totals").replaceChildren(el("strong",{textContent:"Giorno "+(d+1)+": "+both(sum(exp.filter(e=>e.d===d)))}),el("br"),"Totale viaggio: "+both(sum(exp)));
  const rows=exp.filter(e=>e.d===d).map(e=>el("div",{},el("span",{textContent:e.w+": "+(e.c==="THB"?"฿ ":"€ ")+fmt(e.a)}),el("button",{textContent:"Elimina",onclick:()=>{exp=exp.filter(x=>x!==e);save("exp",exp);render()}})));
  $("list").replaceChildren(...(rows.length?rows:[el("small",{textContent:"Nessuna spesa per questo giorno. Aggiungi la prima qui sopra."})]));
}
$("add").onclick=()=>{
  const a=num($("amt").value);
  if(!(a>0)){$("err").textContent="Inserisci un importo maggiore di zero.";return}
  $("err").textContent="";
  exp.push({d:+$("day").value,w:$("what").value.trim()||"Spesa",a,c:$("cur").value});
  save("exp",exp);$("amt").value=$("what").value="";render();
};
$("day").onchange=render;
show(cur);view("list");

if("serviceWorker" in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});
