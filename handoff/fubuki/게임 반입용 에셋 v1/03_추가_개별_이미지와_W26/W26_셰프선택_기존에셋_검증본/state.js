(function (root) {
  'use strict';
  const roster = Object.freeze(Array.from({length:12},(_,i)=>Object.freeze({id:i+1,locked:[4,8,11,12].includes(i+1)})));
  function initial() { return {players:[{chef:1,ready:false},null,null,null], active:0, baseline:null}; }
  function existing(players,index) { return Number.isInteger(index) && index>=0 && index<4 && players[index]!==null; }
  function update(state, action) {
    const {players,active}=state;
    const slot = action.slot ?? active;
    const copy = () => players.map(x=>x&&({...x}));
    if (action.type==='reset') return initial();
    if (action.type==='cancel') return state.baseline ? {...state,players:state.baseline.map(x=>x&&({...x})),active:Math.max(0,state.baseline.findIndex((p,i)=>p&&i===active))} : initial();
    if (action.type==='save' && players.filter(Boolean).every(p=>p.ready)) return {...state,baseline:copy()};
    if (action.type==='activate' && existing(players,slot)) return {...state,active:slot};
    if (action.type==='join' && Number.isInteger(slot) && slot>0 && slot<4 && !players[slot]) {
      const next=copy(); const chef=roster.find(c=>!c.locked&&!players.some(p=>p?.chef===c.id));
      if (!chef) return state;
      next[slot]={chef:chef.id,ready:false}; return {...state,players:next,active:slot};
    }
    if (action.type==='remove' && slot!==0 && existing(players,slot)) {
      const next=copy(); next[slot]=null; return {...state,players:next,active:active===slot?0:active};
    }
    if (action.type==='pick' && roster.some(c=>c.id===action.id&&!c.locked) && !players.some((p,i)=>i!==active&&p?.chef===action.id) && players[active].chef!==action.id) {
      const next=copy(); next[active]={chef:action.id,ready:false}; return {...state,players:next};
    }
    if (action.type==='toggle') {
      const next=copy(); next[active].ready=!next[active].ready; return {...state,players:next};
    }
    return state;
  }
  function move(id,key) {
    const pos=id-1;
    if (key==='ArrowLeft' && pos%4>0) return id-1;
    if (key==='ArrowRight' && pos%4<3) return id+1;
    if (key==='ArrowUp' && pos>3) return id-4;
    if (key==='ArrowDown' && pos<8) return id+4;
    if (key==='Home') return Math.floor(pos/4)*4+1;
    if (key==='End') return Math.floor(pos/4)*4+4;
    return id;
  }
  const api={roster,initial,update,move};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.ChefState=api;
}(globalThis));
