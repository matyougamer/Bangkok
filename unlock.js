// Decifra l'itinerario con la password, poi avvia l'app.
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function unlock(pw){
  const base=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:bytes(SECRET.salt),iterations:600000,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["decrypt"]);
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes(SECRET.iv)},key,bytes(SECRET.data));
  const d=JSON.parse(new TextDecoder().decode(plain));
  window.DAYS=d.DAYS;window.COORDS=d.COORDS;
  document.getElementById("sub").textContent=d.SUB;
  try{localStorage.setItem("bkk-pw",pw)}catch{}
  document.getElementById("lock").remove();
  document.body.append(Object.assign(document.createElement("script"),{src:"app.js"}));
}
const msg=document.getElementById("lockMsg");
document.getElementById("lockForm").onsubmit=e=>{
  e.preventDefault();msg.textContent="Controllo…";
  unlock(document.getElementById("pw").value.trim()).catch(()=>msg.textContent="Password non corretta. Controlla e riprova.");
};
let saved;try{saved=localStorage.getItem("bkk-pw")}catch{}
if(saved)unlock(saved).catch(()=>{});
