const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
test('browser script mounts and wires join, pick, locked tap, ready, save, cancel and reset',()=>{
 const nodes=new Map();
 let focus='', rosterButtons=[];
 const doc={
  getElementById(id){
   if(!nodes.has(id)){
    const n={events:{},addEventListener(name,fn){n.events[name]=fn;},querySelectorAll(){return rosterButtons;},focus(){focus=id;}};
    nodes.set(id,n);
   }
   return nodes.get(id);
  },
  querySelector(sel){return {focus(){focus=sel;}};},
  addEventListener(name,fn){doc[name]=fn;}
 };
 const vmctx=vm.createContext({document:doc});
 for(const src of ['state.js','app.js']) vm.runInContext(fs.readFileSync(__dirname+'/'+src,'utf8'),vmctx);
 const el=id=>doc.getElementById(id);
 const click=id=>el(id).events.click();
 const slot=(op,id)=>el('party').events.click({target:{closest:()=>({dataset:{op,slot:id}})}});
 const pick=(id,disabled)=>el('roster').events.click({target:{closest:()=>({id:'chef-'+id,dataset:{id},getAttribute:()=>String(disabled)})}});
 assert.equal((el('roster').innerHTML.match(/class="tile"/g)||[]).length,12);
 assert.equal(el('party-count').textContent,'1 / 4');
 slot('join',1); assert.equal(el('party-count').textContent,'2 / 4');
 pick(4,true); assert.match(el('hero').innerHTML,/셰프 02/);
 pick(5,false); assert.match(el('hero').innerHTML,/셰프 05/); assert.equal(focus,'#chef-5');
 click('toggle'); slot('activate',0); pick(3,false); click('toggle'); assert.equal(el('save').disabled,false);
 slot('activate',1);
 click('save'); slot('remove',1); assert.equal(el('party-count').textContent,'1 / 4');
 click('cancel'); assert.equal(el('party-count').textContent,'2 / 4'); assert.equal(el('save').disabled,false);
 assert.equal(focus,'#chef-3');
 doc.keydown({key:'Escape',preventDefault(){}}); assert.equal(focus,'#chef-3');
 click('reset'); assert.equal(el('party-count').textContent,'1 / 4'); assert.equal(el('save').disabled,true);
});
