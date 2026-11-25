'use strict';
const {roster,initial,update,move}=ChefState;
const $=id=>document.getElementById(id);
const asset=name=>'assets/'+name+'.svg';
const pad=id=>String(id).padStart(2,'0');
const swatches=['#ffe4a3','#caf0e0','#fed5cc','#e8dcfb','#ccebf7','#f4dcd9'];
let state=initial(), cursor=1;
const communicate=message=>{$('status').textContent=message;};
function action(type,params={},target) {
  const previous=state;
  state=update(state,{type,...params});
  const player=state.players[state.active];
  if (['activate','join','cancel','reset','remove','pick'].includes(type)) cursor=player.chef;
  render();
  if (target==='active-chef') target='#chef-'+player.chef;
  if (typeof target==='string') document.querySelector(target)?.focus();
  if(type==='pick' && previous!==state) communicate('P'+(state.active+1)+' 셰프 '+pad(player.chef)+' 선택');
  if(type==='toggle') communicate('P'+(state.active+1)+(player.ready?' 준비 완료':' 준비 해제'));
  if(type==='save' && previous!==state) communicate('파티를 확정했습니다. 게임은 실행되지 않습니다.');
  if(type==='cancel') communicate(previous.baseline?'마지막으로 확정한 파티로 돌아왔습니다.':'변경을 취소했습니다.');
  if(type==='reset') communicate('파티와 확정 기록을 초기화했습니다.');
  if(type==='join') communicate('P'+(params.slot+1)+' 참가');
  if(type==='remove') communicate('P'+(params.slot+1)+' 나가기 완료');
}
function render(){
  const player=state.players[state.active];
  $('roster').innerHTML=roster.map(c=>{
    const owner=state.players.findIndex(p=>p?.chef===c.id);
    const selected=owner===state.active;
    const unavailable=c.locked||(owner>=0&&!selected);
    return '<button type="button" id="chef-'+c.id+'" class="tile" data-id="'+c.id+'" tabindex="'+(cursor===c.id?0:-1)+'" aria-label="셰프 '+pad(c.id)+(c.locked?', 잠김':owner>=0?', P'+(owner+1)+'의 선택':'')+'" aria-disabled="'+unavailable+'" aria-pressed="'+selected+'" data-locked="'+c.locked+'" data-active="'+selected+'" data-ready="'+(owner>=0&&state.players[owner].ready)+'" style="--swatch:'+swatches[(c.id-1)%swatches.length]+'">'+
    '<span class="art"><img alt="" src="'+asset(c.locked?'lock-icon':'placeholder-portrait')+'"></span><span class="label">'+(c.locked?'잠김':'셰프 '+pad(c.id))+'</span>'+(owner>=0?'<img class="badge" src="'+asset('player-p'+(owner+1))+'" alt="">':'')+'</button>';
  }).join('');
  $('party-count').textContent=state.players.filter(Boolean).length+' / 4';
  $('hero').innerHTML='<img src="'+asset('placeholder-portrait')+'" alt=""><div><p>P'+(state.active+1)+' · '+(player.ready?'준비 완료':'선택 중')+'</p><strong>셰프 '+pad(player.chef)+'</strong></div>';
  $('party').innerHTML=state.players.map((p,i)=>{
    const marker='<img class="marker" src="'+asset('player-p'+(i+1))+'" alt="P'+(i+1)+'">';
    return '<div class="slot">'+(p?'<button type="button" class="'+(i===state.active?'active':'')+'" aria-pressed="'+(i===state.active)+'" data-op="activate" data-slot="'+i+'">'+marker+' 셰프 '+pad(p.chef)+' <span class="slot-state">'+(p.ready?'준비 완료':'선택 중')+'</span></button>'+(i?'<button type="button" data-op="remove" data-slot="'+i+'" aria-label="P'+(i+1)+' 내보내기">나가기</button>':''):'<button class="join" type="button" data-op="join" data-slot="'+i+'">'+marker+' + 참가</button>')+'</div>';
  }).join('');
  $('toggle').textContent=player.ready?'이 플레이어 준비 해제':'이 플레이어 준비';
  $('save').disabled=!state.players.filter(Boolean).every(p=>p.ready);
}
$('roster').addEventListener('focusin', e=>{
  if(!e.target.matches('.tile')) return;
  cursor=Number(e.target.dataset.id);
  $('roster').querySelectorAll('.tile').forEach(b=>b.tabIndex=b===e.target?0:-1);
});
$('roster').addEventListener('keydown', e=>{
  if(!e.target.matches('.tile')||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
  e.preventDefault(); $('chef-'+move(Number(e.target.dataset.id),e.key))?.focus();
});
$('roster').addEventListener('click', e=>{
  const b=e.target.closest('.tile');
  if(!b || b.getAttribute('aria-disabled')==='true') return;
  action('pick',{id:Number(b.dataset.id)},'#'+b.id);
});
$('party').addEventListener('click', e=>{
  const b=e.target.closest('button[data-op]');
  if(!b) return;
  const op=b.dataset.op, slot=Number(b.dataset.slot);
  action(op,{slot},'[data-op="'+(op==='remove'?'join':'activate')+'"][data-slot="'+slot+'"]');
});
for(const button of ['toggle','save','cancel','reset']) $(button).addEventListener('click',()=>action(button,{}, button==='toggle'?'#toggle':button==='cancel'||button==='reset'?'active-chef':undefined));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();action('cancel',{},'active-chef');}});
render();
