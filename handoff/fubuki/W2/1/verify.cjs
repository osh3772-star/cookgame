const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ts=require('../../story45-type-qa/node_modules/typescript');
class Group {
 constructor(){this.children=[];this.visible=true;this.position={set:(x,y,z)=>Object.assign(this.position,{x,y,z})};this.rotation={};}
 add(x){x.removeFromParent();this.children.push(x);x.parent=this;}
 removeFromParent(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}
 clear(){for(const c of [...this.children])c.removeFromParent();}
 traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);}
}
class Resource {count=0;dispose(){this.count++}}
class Mesh extends Group {constructor(geo,mat){super();this.geometry=geo;this.material=mat;}}
const three={Group,Mesh,MeshStandardMaterial:Resource,BoxGeometry:Resource,CylinderGeometry:Resource};
async function run(file, kind){
 let resolve,reject, releases=0;
 const loader=new Promise((res,rej)=>{resolve=res;reject=rej});
 const exported={}; const sandbox={Error,exports:exported,console:{error(){}},require(id){if(id==='three')return three;if(id.includes('RiverAsset'))return {loadStory21RiverAsset:()=>loader};return {RiverEnvironmentVisual:class {root=new Group();dispose(){}}}}};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,sandbox);
 const v=new exported.Story21RiverVisual({x:1,z:2},{glbUrl:'fixture'});
 const p=new Group(),c=new Group(),anchor=new Group();
 v.prepRaftGroup.add(anchor);v.setPrepPose({x:4,z:5});
 if(kind==='late')v.dispose();
 if(kind==='failed')reject(new Error('missing roots'));else resolve({prepRaft:p,cookRaft:c,dispose(){p.removeFromParent();c.removeFromParent();releases++}});
 await new Promise(r=>setImmediate(r)); 
 let result={status:v.getGlbLoadStatus(),error:v.getGlbLoadError(),attached:Number(p.parent===v.prepRaftGroup)+Number(c.parent===v.cookRaftGroup),anchor:anchor.parent===v.prepRaftGroup,prepPose:[v.prepRaftGroup.position.x,v.prepRaftGroup.position.z],hidden:v.prepRaftGroup.children.some(x=>x.visible===false)};
 v.dispose();v.dispose();result.releases=releases;return result;
}
(async()=>{let rows={};for(const file of ['baseline.ts','candidate.ts']){rows[file]={};for(const mode of ['loaded','failed','late'])rows[file][mode]=await run(file,mode);}
const b=rows['baseline.ts'],c=rows['candidate.ts'];
assert.equal(b.loaded.status,'loading');assert.equal(b.loaded.attached,0);assert.equal(b.failed.status,'loading');assert.equal(b.late.releases,0);
assert.deepEqual(c.loaded,{status:'loaded',error:null,attached:2,anchor:true,prepPose:[4,5],hidden:true,releases:1});
assert.deepEqual(c.failed,{status:'failed',error:'missing roots',attached:0,anchor:true,prepPose:[4,5],hidden:false,releases:0});
assert.equal(c.late.status,'disposed');assert.equal(c.late.attached,0);assert.equal(c.late.releases,1);
fs.writeFileSync('proof.json',JSON.stringify(rows,null,2)); console.log('baseline reproduced and candidate 3/3');})().catch(e=>{console.error(e);process.exitCode=1})
