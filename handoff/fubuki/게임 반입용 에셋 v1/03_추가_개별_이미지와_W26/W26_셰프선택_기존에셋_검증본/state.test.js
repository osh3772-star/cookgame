const {test}=require('node:test');
const assert=require('node:assert/strict');
const {roster,initial,update,move}=require('./state.js');
const a=(s,type,values)=>update(s,{type,...values});
test('starts with one player, four visible slots and eight unlocked chefs',()=>{
 const s=initial();assert.equal(s.players.length,4); assert.deepEqual(s.players[0],{chef:1,ready:false}); assert.equal(roster.filter(c=>!c.locked).length,8);
});
test('locked, occupied, and invalid chefs do not alter state',()=>{
 let s=a(initial(),'join',{slot:1}); for(const id of [1,4,0,11,12,13]) assert.equal(a(s,'pick',{id}),s);
 const next=a(s,'pick',{id:3}); assert.equal(next.players[1].chef,3); assert.equal(s.players[1].chef,2);
});
test('up to 4 local slots; join/leave keeps valid active selection',()=>{
 let s=initial(); for(const slot of [1,2,3]) s=a(s,'join',{slot}); assert.equal(new Set(s.players.map(p=>p.chef)).size,4);
 for(const slot of [-1,0,1,4,1.5]) assert.equal(a(s,'join',{slot}),s);
 assert.equal(a(s,'remove',{slot:0}),s);
 s=a(s,'remove',{slot:3}); assert.equal(s.players[3],null); assert.equal(s.active,0);
});
test('changing chef clears ready; everyone must be ready to save',()=>{
 let s=a(initial(),'toggle'); s=a(s,'pick',{id:2}); assert.equal(s.players[0].ready,false);
 s=a(s,'join',{slot:1}); assert.equal(a(s,'save'),s);
 s=a(s,'toggle'); s=a(s,'activate',{slot:0}); s=a(s,'toggle');
 assert.deepEqual(a(s,'save').baseline,s.players);
});
test('cancel restores deep copy of the last save; reset clears all history',()=>{
 const saved=a(a(initial(),'toggle'),'save');
 const edited=a(a(saved,'join',{slot:2}),'pick',{id:3});
 const canceled=a(edited,'cancel'); assert.deepEqual(canceled.players,saved.players);
 assert.notEqual(canceled.players[0],saved.players[0]); assert.equal(canceled.active,0);
 assert.deepEqual(a(edited,'reset'),initial());
 assert.deepEqual(a(a(initial(),'join',{slot:2}),'cancel'),initial());
});
test('roving keyboard navigation respects column and row edges',()=>{
 for(const [start,key,end] of [[4,'ArrowRight',4],[5,'ArrowLeft',5],[8,'ArrowDown',12],[9,'ArrowDown',9],[3,'ArrowUp',3],[9,'ArrowUp',5],[6,'Home',5],[6,'End',8],[6,'Tab',6]]) assert.equal(move(start,key),end);
});
