
function openAdaptiveRules() {
  const c = currentCampaign;
  if (!c) { openModal('rulesModal'); return; }
  const isFM = c.system && c.system.toLowerCase().includes('feiticeiro');
  if (isFM) {
    openFMRules();
  } else {
    openModal('rulesModal');
    if (typeof renderRules === 'function') renderRules('');
  }
}

/* RPG Nexus — campanhas: escudo do mestre, iniciativa, rolagens, ameaças, descobertas, homebrew. */
let currentCampaign=null, currentTab='overview', editingCampaign=null, editingAsset=null, renderSeq=0;
const STATUS={active:'EM ANDAMENTO',paused:'PAUSADA',completed:'CONCLUÍDA'};
const KINDS={
  discovery:{tab:'Descobertas',icon:'🔎',add:'＋ Nova descoberta',title:'Descoberta',hint:'Pistas e segredos. Cada uma só aparece aos jogadores quando você revelar.'},
  homebrew:{tab:'Homebrew',icon:'✦',add:'＋ Novo homebrew',title:'Homebrew',hint:'Itens, armas, elos, técnicas e habilidades criados para esta mesa.'},
  session:{tab:'Sessões',icon:'▤',add:'＋ Nova sessão',title:'Sessão',hint:'Resumo do que aconteceu e do que vem a seguir.'},
  handout:{tab:'Documentos',icon:'▧',add:'＋ Novo documento',title:'Documento',hint:'Cartas, mapas, arquivos e links para o grupo.'},
  note:{tab:'Anotações',icon:'✎',add:'＋ Nova anotação',title:'Anotação',hint:'Privadas: somente você vê as suas.'},
  npc:{tab:'Ameaças e NPCs',icon:'♟',add:'＋ Adicionar',title:'NPC / ameaça',hint:'Vida e iniciativa para o combate. Ficam ocultos até você revelar.'},
  scene:{tab:'Mapa',icon:'🗺',add:'＋ Criar cena',title:'Cena',hint:''}
};
const tabsFor=master=>[['overview','Visão geral'],['table',master?'Escudo do Mestre':'Mesa'],['rolls','Histórico de Rolagens'],['discovery','Descobertas'],...(master?[['npc','Ameaças e NPCs']]:[['npc','NPCs']]),['homebrew','Homebrew'],['session','Sessões'],['handout','Documentos'],['note','Anotações'],['players','Jogadores'],...(master?[['settings','Configurações']]:[])];

async function renderCampaigns(){
  const list=$('campaignList');
  if(!canUse()){list.innerHTML=emptyBox('🗺️','Entre para ver suas campanhas','Crie mesas e convide o grupo com sua conta.','<button class="primary" data-act="account">Entrar</button>');$('campaignCount').textContent='';return}
  const items=await db.list('campaigns');$('campaignCount').textContent=items.length+' campanha(s)';
  list.innerHTML=items.length?'<div class="item-grid">'+items.map(c=>`<article class="item"><span class="meta">${STATUS[c.status]||STATUS.active} · ${isMaster(c)?'VOCÊ É O MESTRE':'JOGADOR'}</span><h3>${esc(c.name)}</h3><span class="pill">${esc(c.system)}</span><p style="margin-top:10px">${esc(c.description||'Sem descrição.')}</p><div class="item-actions"><button class="primary" data-act="campaign" data-id="${esc(c.id)}">Abrir campanha →</button></div></article>`).join('')+'</div>'
    :emptyBox('🗺️','Nenhuma campanha ainda','Crie sua primeira campanha ou peça o link de convite ao mestre.');
}
function openCampaignModal(c=null){
  if(!canUse()){openAccount();return}
  editingCampaign=c?.id||null;$('campaignModalTitle').textContent=c?'Editar campanha':'Criar campanha';
  $('campName').value=c?.name||'';$('campSystem').value=c?.system||'';$('campDesc').value=c?.description||'';$('campStatus').value=c?.status||'active';
  openModal('campaignModal');
}
function bindCampaignForms(){
  $('campaignForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const data={name:$('campName').value.trim(),system:$('campSystem').value,description:$('campDesc').value.trim(),status:$('campStatus').value};
    let id=editingCampaign;
    if(id)await db.update('campaigns',id,data);else id=(await db.insert('campaigns',data)).id;
    closeModal('campaignModal');await openCampaign(id);
  });
  $('assetForm').addEventListener('submit',saveAsset);
}
async function openCampaign(id,tab){
  const c=await db.one('campaigns',id);if(!c)return notify('Campanha não encontrada.',true);
  currentCampaign=c;currentTab=tab||(currentTab&&$('campaignDetail').classList.contains('active')?currentTab:'overview');
  $('detailSystem').textContent=c.system+' · '+(STATUS[c.status]||STATUS.active);$('detailName').textContent=c.name;$('detailDescription').textContent=c.description||'Sem descrição.';
  const master=isMaster(c);$('masterActions').hidden=!master;$('leaveBtn').hidden=master;
  $('campaignTabs').innerHTML=tabsFor(master).map(([k,l])=>`<button data-act="tab" data-id="${k}">${l}</button>`).join('');
  $('campaignTabContent').innerHTML='';
  navigate('campaignDetail');await showTab(currentTab);
}
async function refreshCampaign(){
  if(!currentCampaign||!$('campaignDetail').classList.contains('active'))return;
  // não apaga o que a pessoa está digitando
  if($('campaignTabContent').contains(document.activeElement)&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){clearTimeout(liveTimer);liveTimer=setTimeout(refreshCampaign,2000);return}
  if(!await db.one('campaigns',currentCampaign.id)){currentCampaign=null;navigate('campaigns');return}
  await showTab(currentTab);
}
async function showTab(tab){
  const c=currentCampaign;if(!c)return;currentTab=tab;const seq=++renderSeq, master=isMaster(c);
  document.querySelectorAll('#campaignTabs button').forEach(b=>b.classList.toggle('active',b.dataset.id===tab));
  const html=tab==='overview'?await viewOverview(c,master):tab==='table'?await viewTable(c,master):tab==='rolls'?await viewRolls(c,master):tab==='players'?await viewPlayers(c,master):tab==='settings'?await viewSettings(c,master):await viewAssets(c,master,tab);
  if(seq!==renderSeq||currentCampaign?.id!==c.id)return;
  const area=$('campaignTabContent'), keep={};
  area.querySelectorAll('[data-keep]').forEach(el=>keep[el.dataset.keep]=el.type==='checkbox'?el.checked:el.value);
  area.innerHTML=html;
  area.querySelectorAll('[data-keep]').forEach(el=>{const v=keep[el.dataset.keep];if(v===undefined)return;if(el.type==='checkbox')el.checked=v;else el.value=v});
}
const assets=kind=>db.list('campaign_assets',kind?{campaign_id:currentCampaign.id,kind}:{campaign_id:currentCampaign.id});

async function viewRolls(c, master) {
  const rolls = await db.list('campaign_rolls', {campaign_id: c.id}, 200);
  const visible = master ? rolls : rolls.filter(r => !r.secret);
  return `
    <div class="toolbar">
      <p class="desc">Todas as rolagens desta campanha (mais recentes primeiro).</p>
      ${master && rolls.length ? '<button class="secondary" data-act="clearrolls">Limpar histórico</button>' : ''}
    </div>
    <div class="log" style="max-height:none">
      ${visible.length ? visible.map(r => `
        <div class="log-line" style="padding:10px 0;border-bottom:1px solid var(--line)">
          <b class="total">${esc(r.total)}</b> 
          <b>${esc(r.who)}</b>
          ${r.secret ? ' 🔒' : ''}
          <span class="small muted">${new Date(r.created_at).toLocaleString('pt-BR')}</span>
          <br>${esc(r.label)}
        </div>`).join('') : '<p class="small muted">Nenhuma rolagem ainda.</p>'}
    </div>
  `;
}


async function viewOverview(c,master){
  const [all,chars]=await Promise.all([assets(),db.list('characters',{campaign_id:c.id})]);
  const n=k=>all.filter(a=>a.kind===k).length, last=all.find(a=>a.kind==='session');
  return `<div class="stat-grid"><div class="stat"><strong>${master?chars.length:chars.filter(x=>x.owner_id===uid()||localMode()).length}</strong><span>${master?'FICHAS NA MESA':'SEUS PERSONAGENS'}</span></div><div class="stat"><strong>${n('session')}</strong><span>SESSÕES</span></div><div class="stat"><strong>${n('discovery')}</strong><span>DESCOBERTAS</span></div><div class="stat"><strong>${n('homebrew')}</strong><span>HOMEBREW</span></div></div>
  <div class="item-grid"><div class="item"><span class="meta">SEU PERSONAGEM</span><h3>Quem vai para esta mesa?</h3><p>Escolha um personagem que já existe ou crie um novo, começando pela ficha.</p><div class="item-actions"><button class="primary" data-act="pick">Escolher personagem</button></div></div>
  <div class="item"><span class="meta">HORA DO JOGO</span><h3>${master?'Escudo do Mestre':'Mesa'}</h3><p>${master?'Vida e energia do grupo, ordem de iniciativa e rolagens ao vivo.':'Iniciativa e rolagens do grupo ao vivo.'}</p><div class="item-actions"><button class="primary" data-act="tab" data-id="table">Abrir →</button></div></div>
  <div class="item"><span class="meta">ÚLTIMA SESSÃO</span><h3>${esc(last?.title||'Nenhuma registrada')}</h3><p>${esc(last?.body||'O resumo da sessão aparece aqui.')}</p></div>
  ${master?'<div class="item"><span class="meta">GRUPO</span><h3>Convide os jogadores</h3><p>Gere um link para eles entrarem na campanha.</p><div class="item-actions"><button class="primary" data-act="invite">Criar convite ↗</button></div></div>':''}
  <div class="item"><span class="meta">REGRAS</span><h3>Consulta do sistema</h3><p>Abre as regras adaptadas ao sistema desta campanha (${esc(c.system)}).</p><div class="item-actions"><button class="secondary" onclick="openAdaptiveRules()">Abrir regras</button></div></div>
  </div>`;
}

/* ---------- Escudo do Mestre ---------- */
const num=v=>Number(v)||0;
function vitals(c){
  const d=c.sheet_data||{};
  if(modelOf(c)==='vale'){
    const bonus=d.semElo?4:0, attr=k=>num(d['a_'+k])+bonus, pnMax=80+10*(attr('VIG')+attr('SAB')), vidaMax=num(d.vidaMax)||150;
    return {hp:['vidaAt',num(d.vidaAt??vidaMax),vidaMax,'Vida'],en:['pnAt',num(d.pnAt??pnMax),pnMax,'P/N'],def:14+attr('SAB')};
  }
  const lvl=num(d.nivel)||1, des=Math.floor((num(d.atributos?.des??10)-10)/2);
  return {hp:['pvAtual',num(d.pvAtual),num(d.pvMax),'PV'],en:['peAtual',num(d.peAtual),num(d.peMax),'PE'],def:10+Math.floor(lvl/2)+des+num(d.defEquipo)+num(d.defOutros)};
}
function bar(c,[field,now,max,label],editable){
  const pct=max?Math.max(0,Math.min(100,now/max*100)):0;
  return `<div class="vital"><div class="vital-top"><span>${label}</span><b>${now} / ${max}</b></div><div class="meter ${field.startsWith('pn')||field.startsWith('pe')?'energy':''}"><i style="width:${pct}%"></i></div>${editable?`<div class="vital-btns">${[-10,-5,-1,1,5,10].map(v=>`<button class="mini" data-act="vital" data-id="${esc(c.id)}" data-field="${field}" data-v="${v}">${v>0?'+':''}${v}</button>`).join('')}</div>`:''}</div>`;
}
async function setVital(id,field,delta){
  // lê a ficha de novo antes de somar, para não usar um número velho da tela
  const c=await db.one('characters',id);if(!c)return;
  const v=vitals(c), [ ,now]=v.hp[0]===field?v.hp:v.en, value=Math.max(0,now+delta);
  if(localMode()){
    const data={...c.sheet_data,[field]:String(value)};
    await db.update('characters',id,{sheet_data:data});localStorage.setItem(MODELS[modelOf(c)].prefix+id,JSON.stringify(data));
    if(activeSheet?.id===id)$('sheetFrame').contentWindow.postMessage({type:'nexus-patch',fields:{[field]:value}},'*');
  }else{
    const {error}=await sb.rpc('master_set_vital',{cid:id,field,value});if(error)throw new Error(error.message);
  }
  await showTab(currentTab);
}
function initiative(state,rolls){
  const i={manual:[],ignore:[],order:[],turn:0,round:1,...state.init}, seen=new Set(), list=[...i.manual];
  for(const r of rolls){ // mais recentes primeiro: vale a última rolagem de cada um
    if(!r.label.startsWith('Iniciativa')||i.ignore.includes(r.id))continue;
    const key=r.character_id||r.who;if(seen.has(key))continue;seen.add(key);
    list.push({id:'r:'+key,name:r.who,value:parseInt(r.total)||0});
  }
  const pos=id=>{const p=i.order.indexOf(id);return p<0?Infinity:p};
  list.sort((a,b)=>(pos(a.id)===pos(b.id)?b.value-a.value:pos(a.id)-pos(b.id)));
  return {...i,list,turn:list.length?i.turn%list.length:0};
}
async function viewTable(c,master){
  const [chars,rolls,state,party]=await Promise.all([db.list('characters',{campaign_id:c.id}),db.list('campaign_rolls',{campaign_id:c.id},60),db.getState(c.id),master?[]:partyData(c)]);
  const init=initiative(state,rolls), mine=x=>localMode()||x.owner_id===uid();
  const cards=chars.map(x=>{const v=vitals(x);return `<div class="item"><span class="meta">${MODELS[modelOf(x)].glyph} ${esc(x.player_name||x.system)}</span><h3>${esc(x.name)} <span class="pill">Defesa ${v.def}</span></h3>${bar(x,v.hp,master)}${bar(x,v.en,master)}<div class="item-actions"><button class="secondary" data-act="sheet" data-id="${esc(x.id)}">${mine(x)?'Abrir ficha →':'Ver ficha'}</button></div></div>`}).join('');
  const group=master?'':`<p class="small muted">Grupo: ${party.map(p=>esc(p.characters||p.username)).join(' · ')||'—'}</p>`;
  return `<h3 class="block-title">${master?'Fichas do grupo':'Seus personagens nesta mesa'}</h3>${group}
  ${cards?`<div class="item-grid">${cards}</div>`:emptyBox('♟','Nenhuma ficha na mesa',master?'Os jogadores precisam escolher um personagem para esta campanha.':'Escolha o personagem que você vai jogar.','<button class="primary" data-act="pick">Escolher personagem</button>')}
  <div class="item-grid" style="margin-top:14px">
  <div class="item"><span class="meta">INICIATIVA · RODADA ${init.round}</span><p>Quem rola Iniciativa na ficha entra aqui automaticamente.</p>
   <ol class="init">${init.list.map((e,i)=>`<li class="${i===init.turn?'turn':''}"><b>${e.value}</b><span>${esc(e.name)}</span>${master?`<button class="mini" data-act="up" data-id="${esc(e.id)}" title="Subir">↑</button><button class="mini" data-act="outinit" data-id="${esc(e.id)}" title="Tirar">×</button>`:''}</li>`).join('')||'<li class="muted">Ninguém na ordem ainda.</li>'}</ol>
   ${master?`<div class="inline"><input data-keep="iname" id="iname" placeholder="Nome (NPC, ameaça)"><input data-keep="ivalue" id="ivalue" type="number" placeholder="Valor"><button class="secondary" data-act="addinit">Adicionar</button></div><div class="item-actions"><button class="primary" data-act="next">Próximo turno →</button><button class="secondary" data-act="resetinit">Novo combate</button></div>`:''}</div>
  <div class="item"><span class="meta">ROLAGENS DA MESA</span>
   <div class="inline"><input data-keep="expr" id="expr" placeholder="1d20+5"><input data-keep="elabel" id="elabel" placeholder="Para quê?"><button class="primary" data-act="roll">Rolar</button></div>
   ${master?'<label class="check"><input type="checkbox" data-keep="secret" id="secret"> Rolagem secreta (só você vê)</label>':''}
   <div class="log">${rolls.map(r=>`<div class="log-line"><b class="total">${esc(r.total)}</b> <b>${esc(r.who)}</b>${r.secret?' 🔒':''}<br>${esc(r.label)}</div>`).join('')||'<p class="small muted">As rolagens das fichas aparecem aqui.</p>'}</div>
   ${master&&rolls.length?'<button class="secondary" data-act="clearrolls">Limpar histórico</button>':''}</div></div>`;
}
function rollExpr(x){
  const s=String(x).replace(/\s/g,'').toLowerCase();
  if(!/^(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(s))return null;
  let total=0;const parts=[];
  for(const t of s.match(/[+-]?(\d*d\d+|\d+)/g)){
    const g=t[0]==='-'?-1:1, b=t.replace(/^[+-]/,''), m=b.match(/^(\d*)d(\d+)$/);
    if(m){const q=m[1]===''?1:+m[1], f=+m[2];if(q<1||q>100||f<2||f>1000)return null;const r=Array.from({length:q},()=>1+Math.floor(Math.random()*f));total+=g*r.reduce((a,n)=>a+n,0);parts.push(`${g<0?'−':''}${q}d${f} [${r.join(', ')}]`)}
    else{total+=g*+b;parts.push((g<0?'−':'+')+b)}
  }
  return {total,detail:parts.join(' ')};
}
async function tableRoll(){
  const x=$('expr').value.trim()||'1d20', r=rollExpr(x);if(!r)return notify('Use algo como 1d20+5 ou 3d10.',true);
  const label=$('elabel').value.trim();
  await db.insert('campaign_rolls',{campaign_id:currentCampaign.id,who:userName()||'Mestre',label:`${label?label+': ':''}${x} → ${r.detail}`,total:String(r.total),secret:!!$('secret')?.checked});
  await showTab('table');
}
async function editState(fn){
  const c=currentCampaign, state=await db.getState(c.id), rolls=await db.list('campaign_rolls',{campaign_id:c.id},60);
  fn(state,initiative(state,rolls),rolls);
  await db.setState(c.id,state);await showTab(currentTab);
}
const saveInit=(state,i)=>{const {list,...rest}=i;state.init=rest};
function addInit(name,value){return editState((s,i)=>{i.manual.push({id:idgen(),name,value});i.order=[];saveInit(s,i)})}
const nextTurn=()=>editState((s,i)=>{if(!i.list.length)return;i.turn++;if(i.turn>=i.list.length){i.turn=0;i.round++}saveInit(s,i)});
const resetInit=()=>editState((s,i,rolls)=>{s.init={manual:[],order:[],turn:0,round:1,ignore:rolls.filter(r=>r.label.startsWith('Iniciativa')).map(r=>r.id)}});
const moveUp=id=>editState((s,i)=>{const o=i.list.map(e=>e.id), p=o.indexOf(id);if(p>0)[o[p-1],o[p]]=[o[p],o[p-1]];i.order=o;saveInit(s,i)});
const outInit=id=>editState((s,i,rolls)=>{
  i.manual=i.manual.filter(e=>e.id!==id);
  if(id.startsWith('r:'))i.ignore=[...i.ignore,...rolls.filter(r=>'r:'+(r.character_id||r.who)===id).map(r=>r.id)];
  saveInit(s,i);
});

/* ---------- Registros (descobertas, homebrew, NPCs, sessões, documentos, anotações) ---------- */
const safeUrl=u=>/^https?:\/\//i.test(u||'')?u:'';
async function viewAssets(c,master,kind){
  const k=KINDS[kind], all=await assets(kind);
  const list=all.filter(a=>kind==='note'?(localMode()||a.created_by===uid()):(master||a.visible));
  const canAdd=master||kind==='note';
  const rows=list.map(a=>{const d=a.data||{}, edit=kind==='note'||master;
    return `<div class="asset-row"><div class="asset-icon">${k.icon}</div><div class="asset-body"><strong>${esc(a.title)}</strong>${master&&kind!=='note'?` <span class="pill ${a.visible?'':'hidden-pill'}">${a.visible?'Revelado':'Oculto'}</span>`:''}${d.role?`<p><em>${esc(d.role)}</em></p>`:''}${d.date?`<p>${esc(d.date.split('-').reverse().join('/'))}</p>`:''}<p>${esc(a.body||'')}</p>${safeUrl(d.url)?`<p><a href="${esc(d.url)}" target="_blank" rel="noopener">Abrir link ↗</a></p>`:''}
    ${kind==='npc'&&master&&num(d.hpMax)?`${bar(a,['npc',num(d.hp),num(d.hpMax),'Vida'],false)}<div class="vital-btns">${[-10,-5,-1,1,5,10].map(v=>`<button class="mini" data-act="npchp" data-id="${esc(a.id)}" data-v="${v}">${v>0?'+':''}${v}</button>`).join('')}</div>`:''}</div>
    <div class="asset-tools">${kind==='npc'&&master?`<button class="mini" data-act="npcinit" data-id="${esc(a.id)}">🎲 Iniciativa</button>`:''}${master&&kind!=='note'?`<button class="mini" data-act="reveal" data-id="${esc(a.id)}">${a.visible?'Ocultar':'Revelar'}</button>`:''}${edit?`<button class="mini" data-act="editasset" data-id="${esc(a.id)}">Editar</button><button class="mini" data-act="delasset" data-id="${esc(a.id)}">×</button>`:''}</div></div>`}).join('');
  return `<p class="small muted">${k.hint}</p><div class="toolbar">${canAdd?`<button class="primary" data-act="newasset" data-id="${kind}">${k.add}</button>`:''}<span class="small muted">${list.length} registro(s)</span></div>${rows?'<div class="item">'+rows+'</div>':emptyBox(k.icon,'Nada por aqui ainda',master||kind==='note'?'Adicione o primeiro registro.':'O mestre ainda não revelou nada aqui.')}`;
}
function openAssetModal(kind,a=null){
  editingAsset=a;const d=a?.data||{};
  const field=(id,label,value,type='text',ph='')=>`<div class="field"><label>${label}</label><input id="${id}" type="${type}" value="${esc(value??'')}" placeholder="${ph}"></div>`;
  $('assetModalTitle').textContent=(a?'Editar · ':'Novo · ')+KINDS[kind].title;
  $('assetTitle').value=a?.title||'';$('assetBody').value=a?.body||'';
  $('assetExtra').innerHTML=kind==='session'?field('xDate','Data',d.date,'date')
    :kind==='npc'?field('xRole','Função',d.role,'text','Aliado, antagonista…')+field('xHp','Vida máxima',d.hpMax,'number')+field('xIni','Bônus de iniciativa',d.ini,'number')
    :kind==='scene'?field('xImage','Imagem de fundo (URL)',d.image,'url','https://…')
    :['handout','discovery','homebrew'].includes(kind)?field('xUrl','Link (opcional)',d.url,'url','https://…'):'';
  $('assetForm').dataset.kind=kind;openModal('assetModal');
}
async function saveAsset(e){
  e.preventDefault();
  const kind=$('assetForm').dataset.kind, data={...editingAsset?.data};
  const v=id=>$(id)?.value.trim();
  if($('xDate'))data.date=v('xDate');if($('xRole'))data.role=v('xRole');if($('xUrl'))data.url=v('xUrl');if($('xImage'))data.image=v('xImage');
  if($('xHp')){const max=num(v('xHp'));data.hp=data.hpMax===max?data.hp??max:max;data.hpMax=max;data.ini=num(v('xIni'))}
  const rec={title:$('assetTitle').value.trim(),body:$('assetBody').value.trim(),data};
  if(editingAsset)await db.update('campaign_assets',editingAsset.id,rec);
  else{const novo=await db.insert('campaign_assets',{campaign_id:currentCampaign.id,kind,...rec,visible:false,...(localMode()?{}:{created_by:uid()})});
    if(kind==='scene')await editState(s=>{s.scene=novo.id})}
  closeModal('assetModal');editingAsset=null;await showTab(currentTab);
}
async function assetAction(act,id,v){
  const a=await db.one('campaign_assets',id);if(!a)return;
  if(act==='editasset')return openAssetModal(a.kind,a);
  if(act==='delasset'){if(!confirm('Excluir este registro?'))return;await db.remove('campaign_assets',id)}
  if(act==='reveal')await db.update('campaign_assets',id,{visible:!a.visible});
  if(act==='npchp')await db.update('campaign_assets',id,{data:{...a.data,hp:Math.max(0,num(a.data.hp)+v)}});
  if(act==='npcinit'){const value=1+Math.floor(Math.random()*20)+num(a.data?.ini);await addInit(a.title,value);return notify(`${a.title}: iniciativa ${value}`)}
  await showTab(currentTab);
}

/* ---------- Mapa ---------- */
async function viewScene(c,master){
  const [scenes,state]=await Promise.all([assets('scene'),db.getState(c.id)]);
  const list=scenes.filter(s=>master||s.visible), scene=list.find(s=>s.id===state.scene)||list[0];
  const image=safeUrl(scene?.data?.image).replace(/["\\()\s]/g,encodeURIComponent);
  return `${master?'<div class="toolbar"><button class="primary" data-act="newasset" data-id="scene">＋ Criar cena</button><button class="secondary" data-act="token">＋ Token</button><button class="secondary" data-act="cleartokens">Limpar tokens</button></div>':''}
  <div class="board" id="virtualBoard" ${image?`style="background-image:linear-gradient(#08061455,#08061455),url(&quot;${esc(image)}&quot;)"`:''}>${(state.tokens||[]).map(t=>`<div class="token" data-id="${esc(t.id)}" style="left:${num(t.x)}%;top:${num(t.y)}%"><div class="avatar">${esc((t.name||'?')[0].toUpperCase())}</div><span>${esc(t.name)}</span></div>`).join('')}</div>
  <div class="item" style="margin-top:14px"><h3>${esc(scene?.title||'Sem cena')}</h3>${list.map(s=>`<div class="asset-row"><div class="asset-body"><strong>${esc(s.title)}</strong><p>${esc(s.body)}</p></div>${master?`<div class="asset-tools"><button class="mini" data-act="usescene" data-id="${esc(s.id)}">Usar</button><button class="mini" data-act="reveal" data-id="${esc(s.id)}">${s.visible?'Ocultar':'Revelar'}</button><button class="mini" data-act="editasset" data-id="${esc(s.id)}">Editar</button><button class="mini" data-act="delasset" data-id="${esc(s.id)}">×</button></div>`:''}</div>`).join('')||'<p>Nenhuma cena disponível.</p>'}</div>`;
}
function bindBoard(master){
  if(!master)return;const board=$('virtualBoard');
  board.querySelectorAll('.token').forEach(el=>el.onpointerdown=e=>{
    el.setPointerCapture(e.pointerId);let pos=null;
    el.onpointermove=ev=>{const r=board.getBoundingClientRect();pos={x:Math.max(0,Math.min(94,(ev.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(84,(ev.clientY-r.top)/r.height*100))};el.style.left=pos.x+'%';el.style.top=pos.y+'%'};
    el.onpointerup=()=>{el.onpointermove=el.onpointerup=null;if(pos)editState(s=>{s.tokens=(s.tokens||[]).map(t=>t.id===el.dataset.id?{...t,...pos}:t)})};
  });
}
function addToken(){const name=prompt('Nome do token:')?.trim();if(name)editState(s=>{s.tokens=[...(s.tokens||[]),{id:idgen(),name,x:10+Math.random()*65,y:12+Math.random()*65}]})}

/* ---------- Jogadores, convites e escolha do personagem ---------- */
async function partyData(c){
  if(localMode())return [{role:'owner',username:userName()||'Mestre',characters:(await db.list('characters',{campaign_id:c.id})).map(x=>x.name).join(', ')}];
  const {data,error}=await sb.rpc('campaign_party',{cid:c.id});if(error)throw new Error(error.message);return data||[];
}

async function viewSettings(c, master) {
  if (!master) return '<p>Apenas o mestre pode acessar as configurações.</p>';
  const isFM = (c.system || '').toLowerCase().includes('feiticeiro');
  return `
    <div class="item">
      <span class="meta">SISTEMA DA CAMPANHA</span>
      <h3>${esc(c.system)}</h3>
      <p>As regras, fichas e referências se adaptam automaticamente a este sistema.</p>
      <div class="item-actions">
        <button class="primary" onclick="openAdaptiveRules()">Abrir regras deste sistema</button>
        <button class="secondary" data-act="editcamp">Editar nome / descrição / status</button>
      </div>
    </div>
    <div class="item">
      <span class="meta">PERMISSÕES E ACESSO</span>
      <h3>Controle do mestre</h3>
      <ul style="margin:10px 0;padding-left:18px;line-height:1.6">
        <li>Você vê e edita todas as fichas (vida e energia dos jogadores).</li>
        <li>Jogadores só veem suas próprias fichas.</li>
        <li>Descobertas, NPCs, documentos e homebrew ficam ocultos até você clicar em <strong>Revelar</strong>.</li>
        <li>Rolagens secretas só aparecem para você.</li>
        <li>Você pode remover jogadores na aba Jogadores.</li>
      </ul>
      <p class="hint">Para convidar alguém, use o botão Convidar na aba Jogadores ou na Visão geral.</p>
    </div>
    <div class="item">
      <span class="meta">DICAS</span>
      <h3>Como organizar a mesa</h3>
      <p>Use <strong>Documentos</strong> para handouts, <strong>Descobertas</strong> para informações que os jogadores vão descobrindo, e <strong>Sessões</strong> para resumos. Tudo pode começar oculto e ser revelado no momento certo.</p>
    </div>
  `;
}

async function viewPlayers(c,master){
  const party=await partyData(c);
  return `${localMode()?'<div class="notice">No modo local não há jogadores em outros aparelhos. Configure a nuvem para convidar o grupo.</div>':''}${master?'<div class="toolbar"><button class="primary" data-act="invite">＋ Convidar jogador</button></div>':''}<div class="item-grid">${party.map(p=>`<div class="item"><span class="meta">${p.role==='owner'?'MESTRE':'JOGADOR'}</span><h3>${esc(p.username)}</h3><p>${esc(p.characters||'Sem personagem escolhido')}</p>${master&&p.role!=='owner'?`<button class="danger-btn" data-act="kick" data-id="${esc(p.user_id)}">Remover</button>`:''}</div>`).join('')}</div>`;
}
async function removeMember(userId,self){
  if(!confirm(self?'Sair desta campanha? Seus personagens continuam salvos.':'Remover este jogador da campanha?'))return;
  if(localMode())return;
  const {error}=await sb.from('campaign_members').delete().eq('campaign_id',currentCampaign.id).eq('user_id',userId);if(error)throw new Error(error.message);
  if(self){currentCampaign=null;navigate('campaigns')}else await showTab(currentTab);
}
async function pickCharacter(){
  const c=currentCampaign, mine=(await db.list('characters')).filter(x=>localMode()||x.owner_id===uid());
  $('pickList').innerHTML=mine.map(x=>{const here=x.campaign_id===c.id;return `<div class="asset-row"><div class="asset-body"><strong>${esc(x.name)}</strong><p>${esc(x.system)}${x.system!==c.system?' · ficha diferente do sistema da mesa':''}${x.campaign_id&&!here?' · está em outra campanha':''}</p></div><button class="mini" data-act="${here?'unlink':'link'}" data-id="${esc(x.id)}">${here?'Tirar da mesa':'Levar para a mesa'}</button></div>`}).join('')||'<p class="small muted">Você ainda não tem personagens.</p>';
  openModal('pickModal');
}
async function linkCharacter(id,campaign_id){await db.update('characters',id,{campaign_id});if(activeSheet?.id===id)activeSheet.campaign_id=campaign_id;await pickCharacter();await showTab(currentTab)}
async function invite(){
  const url=new URL(location.href);url.search='';url.hash='';
  if(localMode()){url.searchParams.set('convite',currentCampaign.id);$('inviteHint').textContent='Modo local: este link só funciona neste navegador. Configure a nuvem para convidar o grupo.'}
  else{const i=await db.insert('campaign_invites',{campaign_id:currentCampaign.id});url.searchParams.set('convite',i.token);$('inviteHint').textContent='Válido por 14 dias, para até 20 pessoas. Elas entram com a conta Google.'}
  $('inviteLink').value=url.href;openModal('inviteModal');
}
async function copyInvite(){try{await navigator.clipboard.writeText($('inviteLink').value)}catch{$('inviteLink').select();document.execCommand('copy')}notify('Link copiado!')}
async function checkInvite(){
  const fromUrl=new URLSearchParams(location.search).get('convite');
  if(fromUrl)sessionStorage.setItem('nexus-invite',fromUrl);
  const token=fromUrl||sessionStorage.getItem('nexus-invite');if(!token)return;
  const btn=$('joinButton');btn.disabled=false;btn.hidden=false;
  const done=()=>{sessionStorage.removeItem('nexus-invite');history.replaceState({},'',location.pathname);closeModal('joinModal')};
  $('joinLater').onclick=done;
  if(localMode()){$('joinInfo').textContent='Este convite precisa da nuvem configurada.';btn.hidden=true;openModal('joinModal');return}
  if(!session){$('joinInfo').textContent='Você recebeu um convite para uma campanha. Entre com sua conta para aceitar.';btn.textContent='Entrar';btn.onclick=()=>{closeModal('joinModal');openAccount()};openModal('joinModal');return}
  const {data,error}=await sb.rpc('preview_campaign_invite',{invite_token:token}), inv=data?.[0];
  if(error||!inv){$('joinInfo').textContent='Este convite é inválido, expirou ou atingiu o limite.';btn.hidden=true;openModal('joinModal');return}
  $('joinInfo').innerHTML=`<p>Você foi convidado para:</p><h3>${esc(inv.campaign_name)}</h3><span class="pill">${esc(inv.campaign_system)}</span><p class="desc">${esc(inv.campaign_description)}</p>`;
  btn.textContent='Aceitar convite';
  btn.onclick=async()=>{const r=await sb.rpc('accept_campaign_invite',{invite_token:token});if(r.error)return notify(r.error.message,true);done();await openCampaign(r.data,'overview');await pickCharacter()};
  openModal('joinModal');
}

/* ---------- Um único ouvinte de cliques ---------- */
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const {act,id,field}=b.dataset, v=Number(b.dataset.v);
  switch(act){
    case 'account':return openAccount();
    case 'campaign':return openCampaign(id,'overview');
    case 'sheet':return openSheet(id);
    case 'rename':return renameCharacter(id);
    case 'delchar':return removeCharacter(id);
    case 'tab':return showTab(id);
    case 'pick':return pickCharacter();
    case 'link':return linkCharacter(id,currentCampaign.id);
    case 'unlink':return linkCharacter(id,null);
    case 'vital':return setVital(id,field,v);
    case 'roll':return tableRoll();
    case 'clearrolls':if(confirm('Limpar o histórico da mesa?')){await db.clearRolls(currentCampaign.id);return showTab(currentTab)}return;
    case 'addinit':{const name=$('iname').value.trim();if(!name)return;const value=num($('ivalue').value);$('iname').value=$('ivalue').value='';return addInit(name,value)}
    case 'next':return nextTurn();
    case 'resetinit':return resetInit();
    case 'up':return moveUp(id);
    case 'outinit':return outInit(id);
    case 'newasset':return openAssetModal(id);
    case 'editasset':case 'delasset':case 'reveal':case 'npchp':case 'npcinit':return assetAction(act,id,v);
    case 'usescene':return editState(s=>{s.scene=id});
    case 'token':return addToken();
    case 'cleartokens':if(confirm('Remover todos os tokens?'))return editState(s=>{s.tokens=[]});return;
    case 'invite':return invite();
    case 'kick':return removeMember(id,false);
    case 'leave':return removeMember(uid(),true);
    case 'editcampaign':return openCampaignModal(currentCampaign);
    case 'delcampaign':
      if(!confirm('Excluir esta campanha e seus conteúdos? Os personagens continuam salvos.'))return;
      if(localMode())putLocal('nexus-characters',getLocal('nexus-characters').map(c=>c.campaign_id===currentCampaign.id?{...c,campaign_id:null}:c));
      await db.remove('campaigns',currentCampaign.id);currentCampaign=null;return navigate('campaigns');
  }
});
