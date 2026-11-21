import fs from 'node:fs';
import vm from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
const file=process.argv[2]??'Story11KitchenVisual.ts';
let s=fs.readFileSync(file,'utf8').replace(/^import\s+[\s\S]*?;\n/gm,'').replace('export class Story11KitchenVisual','class Story11KitchenVisual');
s=stripTypeScriptTypes(s,{mode:'strip'})+'\nthis.C=Story11KitchenVisual;';
class Vector{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){Object.assign(this,{x,y,z});return this}copy(v){return this.set(v.x,v.y,v.z)}}
class Group{constructor(){this.children=[];this.position=new Vector;this.scale=new Vector(1,1,1);this.rotation=new Vector;this.userData={};this.visible=true;}add(...c){for(const o of c){o.parent=this;this.children.push(o)}}removeFromParent(){if(this.parent){const p=this.parent;p.children=p.children.filter(x=>x!==this);this.parent=null}}clone(){const o=new Group;o.name=this.name;return o}traverse(fn){fn(this);this.children.forEach(c=>c.traverse(fn))}}
class Primitive{constructor(){this.userData={}}dispose(){}}
const tick=()=>new Promise(r=>setImmediate(r)), parts={floorPatch:'floorPatch',drain:'drain',diningSet:'diningSet',bambooPot:'bambooPot',lowRail:'lowRail',wallPanel:'wallPanel'};
const unhandled=[];process.on('unhandledRejection',e=>unhandled.push(e.message));
async function checkLifecycle(leaveBeforeLoad){
 const start=unhandled.length; let yes,no;const p=new Promise((a,b)=>{yes=a;no=b});
 const c=vm.createContext({THREE:{Group,Mesh:Group,Vector3:Vector,BoxGeometry:Primitive,MeshStandardMaterial:Primitive,RingGeometry:Primitive,CircleGeometry:Primitive},RestaurantEnvironmentPart:parts,loadRestaurantEnvironmentAsset:()=>p,STORY11_FLOOR_DRAINS_DEV:[[-2,1],[2,-1]],STORY11_CORNER_COUNTERS_DEV:[],STORY11_PLATE_RETURN_SPOT_XZ_DEV:[0,0],STORY11_ROOM_BOUNDS_DEV:{minX:-3.9,maxX:3.9,minZ:-3.5,maxZ:3.5},console:{error(){}}});
 let released=0, attachedAtRelease;
 vm.runInContext(s,c);const parent=new Group(),m=new c.C;parent.add(m.root);
 const before=m.getEnvironmentLoadStatus();
 if(leaveBeforeLoad)m.dispose();
 yes({dispose(){released++;const list=[];m.root.traverse(o=>list.push(o.name));attachedAtRelease=list.includes('floorPatch')},create(n){const o=new Group;o.name=n;return o}});
 await tick();await tick();
 const afterLoad=m.getEnvironmentLoadStatus();
 m.dispose();m.dispose();await tick();
 return {before,afterLoad,afterDispose:m.getEnvironmentLoadStatus(),released,attachedAtRelease,stillAttached:parent.children.includes(m.root),unhandled:unhandled.length-start};
}
async function check(reject){
 const start=unhandled.length; let yes,no;const p=new Promise((a,b)=>{yes=a;no=b});
 const c=vm.createContext({THREE:{Group,Mesh:Group,Vector3:Vector,BoxGeometry:Primitive,MeshStandardMaterial:Primitive,RingGeometry:Primitive,CircleGeometry:Primitive},RestaurantEnvironmentPart:parts,loadRestaurantEnvironmentAsset:()=>p,STORY11_FLOOR_DRAINS_DEV:[[-2,1],[2,-1]],STORY11_CORNER_COUNTERS_DEV:[],STORY11_PLATE_RETURN_SPOT_XZ_DEV:[0,0],STORY11_ROOM_BOUNDS_DEV:{minX:-3.9,maxX:3.9,minZ:-3.5,maxZ:3.5},console:{error(){}}});
 vm.runInContext(s,c);const m=new c.C;
 const report=()=>{const list=[];m.root.traverse(x=>{if(x.name)list.push(x)});return{status:m.getEnvironmentLoadStatus(),assetFloor:list.filter(x=>x.name==='floorPatch').length,fallbackFloor:list.filter(x=>x.name==='Story11FallbackFloor' && x.visible).length,pots:list.filter(x=>x.name==='bambooPot').map(x=>[x.position.x,x.position.z])}}
 const pending=report();
 if(reject)no(new Error('simulated GLB load failure'));else yes({dispose(){},create(n){const o=new Group;o.name=n;return o}});
 await tick();await tick();return {pending,after:report(),unhandled:unhandled.length-start};
}
const success=await check(false),failure=await check(true),r={scope:'actual visual class + stub GLB loader/scene graph, not game render',file,success,failure};
if(file.includes('candidate')){assert.equal(success.after.status,'loaded');assert.equal(success.after.assetFloor,9);assert.equal(success.after.fallbackFloor,0);assert.equal(failure.after.status,'failed');assert.equal(failure.after.fallbackFloor,1);assert.equal(failure.unhandled,0);assert.deepEqual(success.after.pots,[[5.4,-3.5],[-5.4,-3.5]])}
else{assert.equal(success.after.assetFloor,0);assert.equal(success.after.status,'loading');assert.equal(failure.after.assetFloor,0);assert.equal(failure.after.fallbackFloor,0);assert(failure.unhandled>=1);assert.deepEqual(success.after.pots,[[0,0],[-5.4,-3.5]])}
const lateExit=await checkLifecycle(true),normalExit=await checkLifecycle(false),reentryExit=await checkLifecycle(false);
if(file.includes('candidate-v2')){for(const t of [lateExit,normalExit,reentryExit]){assert.equal(t.released,1);assert.equal(t.attachedAtRelease,false);assert.equal(t.stillAttached,false);assert.equal(t.unhandled,0);assert.equal(t.afterDispose,'disposed');}assert.equal(lateExit.afterLoad,'disposed');assert.equal(normalExit.afterLoad,'loaded');}
console.log(JSON.stringify({...r,lateExit,normalExit,reentryExit,unhandled},null,2));
