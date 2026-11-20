import fs from 'node:fs';
import vm from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
const file=process.argv[2]??'Story13KitchenVisual.ts';
let s=fs.readFileSync(file,'utf8').replace(/^import\s+[\s\S]*?;\n/gm,'').replace('export class Story13KitchenVisual','class Story13KitchenVisual');
if(!file.includes("candidate")) { assert.throws(()=>new vm.Script(stripTypeScriptTypes(s,{mode:"strip"})),/plantMat.*already been declared/); s=s.replace("const plantMat = this._makeMaterial(0x6a9a3a","const bambooPotMat = this._makeMaterial(0x6a9a3a").replace("makeMesh(potGeo, plantMat","makeMesh(potGeo, bambooPotMat"); }
s=stripTypeScriptTypes(s,{mode:'strip'})+'\nthis.C=Story13KitchenVisual;';
class Vector{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){Object.assign(this,{x,y,z});return this}copy(v){return this.set(v.x,v.y,v.z)}}
class Group{constructor(){this.children=[];this.position=new Vector;this.scale=new Vector(1,1,1);this.rotation=new Vector;this.userData={};this.visible=true;}add(...c){for(const o of c){o.parent=this;this.children.push(o)}}removeFromParent(){if(this.parent){const p=this.parent;p.children=p.children.filter(x=>x!==this);this.parent=null}}clone(){const o=new Group;o.name=this.name;return o}traverse(fn){fn(this);this.children.forEach(c=>c.traverse(fn))}}
const tick=()=>new Promise(r=>setImmediate(r));
class Primitive{constructor(){this.userData={}}dispose(){}}
const parts={floorPatch:'floorPatch',drain:'drain',bambooPot:'bambooPot'};
async function check(mode){
 let ok,bad;const pending=new Promise((x,y)=>{ok=x;bad=y});
 const c=vm.createContext({THREE:{Group,Vector3:Vector},RestaurantEnvironmentPart:parts,loadRestaurantEnvironmentAsset:()=>pending,STORY13_FLOOR_DRAINS_DEV:[[0,0]],STORY13_PLANTERS_DEV:[[0,0]],console:{error(){}}});
 vm.runInContext(s,c);
 for(const [method,name] of [['_createFallbackFloor','fallbackFloor'],['_createFallbackDrains','fallbackDrain'],['_createFallbackPlanters','fallbackPlanter'],['_createFallbackSignage','sign'],['_createFallbackExtinguisher','extinguisher']]) c.C.prototype[method]=function(){const o=new Group;o.name=name;(name==='sign'||name==='extinguisher'?this.persistentDetails??this.fallbackGroup:this.fallbackGroup).add(o)};
 for(const m of ['_createNorthBackground','_createLowerCurb','_createLeftRightCorridors','_createExternalTablesAndPlants'])c.C.prototype[m]=()=>{};
 const m=new c.C({includeFallbackExtinguisher:false});
 const collect=(o)=>o.visible?[o.name,...o.children.flatMap(collect)]:[];
 const before=collect(m.root);
 if(mode==='late')m.dispose();
 let disposed=0,attached=false;
 if(mode==='failed')bad(new Error('controlled failure'));else ok({create(n){if(n==='floorPatch'&&mode==='missing-floor')return null;const o=new Group;o.name=n;return o},dispose(){disposed++;attached=collect(m.root).includes('floorPatch')}});
 await tick();await tick();
 const after=collect(m.root),status=m.getEnvironmentLoadStatus();m.dispose();m.dispose();
 return {beforeSign:before.includes('sign'),afterSign:after.includes('sign'),floor:after.filter(x=>x==='floorPatch').length,fallback:after.includes('fallbackFloor'),status,disposed,attachedAtRelease:attached};
}
const result={success:await check('success'),failed:await check('failed'),missingFloor:await check('missing-floor'),late:await check('late')};
if(file.includes('candidate')){
 assert.deepEqual(result.success,{beforeSign:true,afterSign:true,floor:9,fallback:false,status:'loaded',disposed:1,attachedAtRelease:false});
 for(const k of ['failed','missingFloor']){assert(result[k].fallback&&result[k].afterSign);assert.equal(result[k].status,'failed')}
 assert.equal(result.late.disposed,1);assert.equal(result.late.floor,0);assert.equal(result.late.status,'disposed');
}else{assert(!result.success.afterSign);assert.equal(result.success.status,'loading');assert.equal(result.success.floor,9);assert.equal(result.success.disposed,0);assert(!result.missingFloor.fallback);}
console.log(JSON.stringify(result,null,2));
