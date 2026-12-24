import * as THREE from "three";
import { generateWorld, isWalkable } from "../shared/world";
import type { Snapshot, ServerMessage, ClientInput } from "../shared/protocol";

const el = (id: string) => document.getElementById(id)!;
const base = new URL(location.href);
base.search = "";
base.hash = "";
const go = (name: string) => {
  if (name) base.searchParams.set("room", name.toLowerCase());
  location.assign(base);
};
const requested = new URLSearchParams(location.search).get("room")?.toLowerCase() || "";
const room = /^[a-z0-9_-]{1,32}$/.test(requested) ? requested : "";
const online = !!room;
const websocket = online && !!import.meta.env.VITE_MULTIPLAYER;
const token = crypto.randomUUID();
const endpoint = "https://pollstack-tinyworld-4hmed-n.ahmed-1353.chatgpt.site/rooms/" + room;
const keys = new Set<string>();
let hint = 0;
function notify(text:string) {
  el("notice").textContent = text;
  clearTimeout(hint);
  hint = window.setTimeout(()=>el("notice").textContent="",4000);
}
if (requested && !room) notify("Invalid code. Use letters, numbers, underscores or hyphens.");
el("create").onclick = () => go(crypto.randomUUID().slice(0,8));
el("join").onsubmit = event => {
  event.preventDefault();
  go((el("code") as HTMLInputElement).value.trim());
};
el("leave").onclick = () => go("");
el("invite").onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); notify("Invite link copied."); }
  catch {notify("Share the page URL or room code " + room);}
};
el("session").hidden = !online;
el("lobby").hidden = online;
if (online) {
  el("mode").textContent="Room " + room;
  el("score").textContent="Connecting…";
}
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x319bc2);
const camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,150);
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
document.body.append(renderer.domElement);
const sun=new THREE.DirectionalLight(0xfff1cf,2);
sun.position.set(-8,15,5);
scene.add(new THREE.HemisphereLight(0xe9ffff,0x96b9bf,1.65),sun);

let world=generateWorld(42);
const land=new THREE.InstancedMesh(new THREE.BoxGeometry(2,.65,2),new THREE.MeshLambertMaterial(),1024);
scene.add(land);
function terrain() {
  let n=0;
  for(let z=-32;z<32;z+=2) for(let x=-32;x<32;x+=2){
    if (!isWalkable(world,x,z)) continue;
    land.setMatrixAt(n,new THREE.Matrix4().makeTranslation(x+1,-.325,z+1));
    const height=world.heightmap[(z/2+16)*32+x/2+16];
    land.setColorAt(n++,new THREE.Color(height<.40?0xe7c47a:height<.70?0x82c669:0x65b75d));
  }
  land.count=n;
  land.instanceMatrix.needsUpdate=true;
  if(land.instanceColor)land.instanceColor.needsUpdate=true;
  land.computeBoundingSphere();
}
terrain();
const body=new THREE.CapsuleGeometry(.43,.65,5,10);
const arrow=new THREE.ConeGeometry(.23,.57,5);
function marker(color:number){
  const group=new THREE.Group();
  const shape=new THREE.Mesh(body,new THREE.MeshLambertMaterial({color}));
  const pointer=new THREE.Mesh(arrow,new THREE.MeshBasicMaterial({color:0xffffff}));
  pointer.rotation.x=Math.PI/2;
  pointer.position.set(0,.12,.52);
  group.add(shape,pointer);
  scene.add(group);
  return group;
}
const player=marker(0xf82e36);
const peers=new Map<string,THREE.Group>();
const itemGeo=new THREE.IcosahedronGeometry(.36,1);
const gold=new THREE.MeshStandardMaterial({color:0xffcf16,emissive:0x8c5d00,roughness:.5});
const items=new Map<string,THREE.Mesh>();
function updateItems(list:{x:number;z:number;id:string}[]) {
  const remaining=new Set(list.map(item=>item.id));
  for(const [key,mesh] of items) if(!remaining.has(key)){scene.remove(mesh);items.delete(key);}
  for(const item of list) {
    let mesh=items.get(item.id);
    if(!mesh){mesh=new THREE.Mesh(itemGeo,gold);items.set(item.id,mesh);scene.add(mesh);}
    mesh.position.set(item.x,.44,item.z);
  }
}
let id="",score=0,ready=!online,seq=0;
function place(x:number,z:number,heading:number) {
  player.position.set(x,.78,z);
  player.rotation.y=heading;
  camera.position.set(x,17,z+11);
  camera.lookAt(x,0,z);
}
place(0,0,0);
if(!online){updateItems(world.items);el("score").textContent="Score 0 · Collect the gold orbs";}
type Update=Snapshot & {id:string;seed:number};
function receive(snap:Update, sentX:number, sentZ:number){
  const me=snap.players.find(p=>p.id===snap.id);
  if(!me)return;
  const reset=!ready || id!==me.id || world.seed!==snap.seed || snap.timeLeft>lastTime+1;
  lastTime=snap.timeLeft;
  if(world.seed!==snap.seed){world=generateWorld(snap.seed);terrain();}
  id=me.id;
  ready=true;
  score=me.score;
  // Reconcile with the accepted position, keeping movement made during the request.
  const x=me.pos.x+player.position.x-sentX,z=me.pos.z+player.position.z-sentZ;
  if(reset || websocket || !isWalkable(world,x,z))place(me.pos.x,me.pos.z,me.heading);
  else if(Math.hypot(sentX-me.pos.x,sentZ-me.pos.z)>.08)place(x,z,player.rotation.y);
  for(const [key,mesh] of peers) if(!snap.players.some(p=>p.id===key)){scene.remove(mesh);peers.delete(key);}
  for(const p of snap.players){
    if(p.id===id)continue;
    let mesh=peers.get(p.id);
    if(!mesh){mesh=marker(0x234de1);peers.set(p.id,mesh);mesh.position.set(p.pos.x,.78,p.pos.z);}
    if(reset)mesh.position.set(p.pos.x,.78,p.pos.z);
    const target:THREE.Vector3=mesh.userData.target??=new THREE.Vector3();
    target.set(p.pos.x,.78,p.pos.z);
    mesh.rotation.y=p.heading;
  }
  updateItems(snap.items);
  el("score").textContent="Score "+score+" · "+snap.players.length+"/4 players · "+snap.timeLeft+"s";
  el("roster").textContent=snap.players.filter(p=>p.id!==id).map((p,i)=>"Blue "+(i+1)+" · "+p.score).join("   ");
}
let lastTime=120;
let ws:WebSocket|undefined;
let stopped=false;
const payload=()=>({token,id,seed:world.seed,x:player.position.x,z:player.position.z,heading:player.rotation.y});
async function sync() {
  if(stopped)return;
  const sent=payload();
  let delay=document.hidden?3000:180;
  try{
    const response=await fetch(endpoint,{method:"POST",body:JSON.stringify(sent),credentials:"omit",signal:AbortSignal.timeout(7500)});
    if(stopped)return;
    if(response.status===409){el("score").textContent="Room full. Join another room.";ready=false;return;}
    if(!response.ok)throw Error();
    const snapshot:Update=await response.json();
    if(stopped)return;
    receive(snapshot,sent.x,sent.z);
    if(!document.hidden && snapshot.players.length===1 && !keys.size)delay=900;
  } catch {
    el("score").textContent="Connection lost · Reconnecting…";
    ready=false;
    delay=1200;
  }
  window.setTimeout(sync,delay);
}
// The hosted service keeps one connection per player and acknowledges the
// position it applied. Continue moving locally while the server processes it.
let remote: WebSocket | undefined;
let failures=0;
let wakeSocket:(()=>void)|undefined;
let lastMove=0;
function connect(){
  if(stopped)return;
  const socket=remote=new WebSocket(endpoint.replace("https://","wss://").replace("/rooms/","/ws/"));
  const sent=new Map<number,{x:number;z:number}>();
  let lastReply=performance.now(),timer=0,lastSend=0;
  const watchdog=window.setInterval(()=>{
    if(performance.now()-lastReply>9000)socket.close();
  },1500);
  function transmit(){
    if(stopped || socket.readyState!==WebSocket.OPEN)return;
    clearTimeout(timer);
    const pos=payload();
    if(socket.bufferedAmount<4096 && sent.size<(ready ? 16 : 1)){
      sent.set(++seq,{x:pos.x,z:pos.z});
      socket.send(JSON.stringify({...pos,seq}));
      lastSend=performance.now();
    }
    // A reply carries peer movement even when the local player stands still.
    const active=peers.size>0 || performance.now()-lastMove<300;
    timer=window.setTimeout(transmit,document.hidden?2500:active?100:220);
  }
  wakeSocket=()=>{
    if(socket.readyState!==WebSocket.OPEN)return;
    clearTimeout(timer);
    timer=window.setTimeout(transmit,Math.max(0,lastSend+55-performance.now()));
  }
  socket.onopen=transmit;
  socket.onmessage=event=>{
    const snap:Update & {ack:number;status:number}=JSON.parse(event.data);
    lastReply=performance.now();
    if(snap.status===409){
      el("score").textContent="Room full. Join another room.";
      stopped=true;
      ready=false;
      socket.close();
      return;
    }
    const pos=sent.get(snap.ack);
    for(const key of sent.keys())if(key<=snap.ack)sent.delete(key);
    if(!pos || snap.status!==200 || stopped)return;
    failures=0;
    if(!peers.size && snap.players.length>1)wakeSocket?.();
    el("mode").title="WebSocket connected";
    const mine=snap.players.find(p=>p.id===snap.id);
    // Discard predictions tied to a previous spawn or round.
    if(id!==snap.id || world.seed!==snap.seed || snap.timeLeft>lastTime+1) sent.clear();
    const oldX=player.position.x,oldZ=player.position.z;
    receive(snap,pos.x,pos.z);
    if(mine) for(const later of sent.values()){
      later.x+=player.position.x-oldX;
      later.z+=player.position.z-oldZ;
    }
  };
  socket.onclose=()=>{
    wakeSocket=undefined;
    clearInterval(watchdog);
    clearTimeout(timer);
    if(stopped)return;
    ready=false;
    if(++failures>=3){
      el("mode").title="HTTP fallback";
      notify("WebSocket unavailable. Using HTTP.");
      void sync();
    }else{
      el("score").textContent="Reconnecting…";
      window.setTimeout(connect,400*failures);
    }
  };
}
if(websocket){
  ws=new WebSocket((location.protocol==="https:"?"wss://":"ws://")+location.host+"/ws");
  ws.onopen=()=>ws!.send(JSON.stringify({type:"hello",room,v:1,name:"player"}));
  ws.onmessage=e=>{
    const msg:ServerMessage=JSON.parse(e.data);
    if(msg.type==="welcome"){id=msg.id;world=generateWorld(msg.seed);terrain();}
    if(msg.type==="snap")receive({...msg,id,seed:world.seed},0,0);
  };
  ws.onclose=e=>{ready=false;el("score").textContent=e.reason||"Disconnected. Reload to reconnect.";};
}else if(online){
  connect();
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)keys.clear();
    else wakeSocket?.();
  });
  window.addEventListener("pagehide",()=>{
    stopped=true;
    remote?.close();
    if(id)void fetch(endpoint,{method:"POST",body:JSON.stringify({...payload(),leave:true}),keepalive:true,credentials:"omit"}).catch(()=>{});
  });
  window.addEventListener("pageshow",e=>{if(e.persisted)location.reload();});
}

window.addEventListener("keydown",e=>{
  if(e.target instanceof HTMLInputElement)return;
  keys.add(e.key.toLowerCase());
});
window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
window.addEventListener("blur",()=>keys.clear());
document.querySelectorAll<HTMLButtonElement>("[data-key]").forEach(button=>{
  const key=button.dataset.key!;
  button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);keys.add(key);};
  button.onlostpointercapture=()=>keys.delete(key);
});
setInterval(()=>{
  if(!ready)return;
  const ax=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"));
  const az=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"));
  if(!ax&&!az)return;
  if(ws){
    if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:"in",seq:++seq,ax,az} satisfies ClientInput));
    return;
  }
  const step=5/(30*Math.hypot(ax,az));
  const x=player.position.x+ax*step,z=player.position.z+az*step;
  if(!isWalkable(world,x,z))return;
  place(x,z,Math.atan2(ax,az));
  const now=performance.now();
  if(now-lastMove>120)wakeSocket?.();
  lastMove=now;
  if(!online) for(const [key,mesh] of items) {
    if(Math.hypot(x-mesh.position.x,z-mesh.position.z)<1){
      scene.remove(mesh);items.delete(key);
      el("score").textContent="Score "+(++score)+(items.size?" · "+items.size+" remaining":" · All collected!");
    }
  }
},1000/30);

const clock=new THREE.Clock();
renderer.setAnimationLoop(()=>{
  const amount=1-Math.exp(-16*clock.getDelta());
  // Offset only the drawn markers when players share a spot. Scores stay in world coordinates.
  let index=0;
  for(const mesh of peers.values()){
    const target=mesh.userData.target as THREE.Vector3;
    const distance=target.distanceTo(player.position);
    const angle=(index++ / peers.size)*Math.PI*2;
    const offset=Math.max(0,1.1-distance);
    const dx=distance>.05?(target.x-player.position.x)/distance:Math.cos(angle);
    const dz=distance>.05?(target.z-player.position.z)/distance:Math.sin(angle);
    mesh.position.x+=(target.x+dx*offset-mesh.position.x)*amount;
    mesh.position.z+=(target.z+dz*offset-mesh.position.z)*amount;
  }
  renderer.render(scene,camera);
});
window.addEventListener("resize",()=>{
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
});
