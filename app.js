/* RPG Nexus — navegação, conta, personagens e fichas. */
let authMode='login', selectedModel='vale', activeSheet=null;
const MODELS={
  vale:{system:'Vale Oculto',file:'vale-oculto-ficha.html',prefix:'vale_oculto_ficha_v1_',glyph:'✧'},
  fm:{system:'Feiticeiros & Maldições 2.5',file:'feiticeiros-malicoes-2-5-ficha.html',prefix:'ficha_fm25_v1_',glyph:'呪'}
};
const modelOf=c=>c.system===MODELS.vale.system?'vale':'fm';

function openModal(id){$(id).classList.add('open')}
function closeModal(id){$(id).classList.remove('open')}
function navigate(id){
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id===id));
  const nav={campaignDetail:'campaigns',sheet:'characters'}[id]||id;
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.nav===nav));
  window.scrollTo(0,0);
  if(id==='campaigns')renderCampaigns();
  if(id==='characters')renderCharacters();
  if(id==='home')renderHome();
}
function setTheme(m){
  document.body.classList.toggle('light',m==='light');
  $('lightBtn').classList.toggle('active',m==='light');$('darkBtn').classList.toggle('active',m!=='light');
  localStorage.setItem('nexus-theme',m);
  $('sheetFrame').contentWindow?.postMessage({type:'nexus-theme',theme:m},'*');
}

/* ---------- Conta ---------- */
const userName=()=>{const m=session?.user?.user_metadata||{};return session?(m.username||m.full_name||m.name||'Jogador'):getLocal('nexus-local-user','')};
function updateAccountUI(){
  $('accountBtn').textContent=session?'Minha conta':'Entrar';
  $('userChip').textContent=session?userName():userName()?'Local: '+userName():'';
  $('connectionStatus').textContent=localMode()?'● Modo local — os dados ficam só neste navegador. Configure o config.js para contas e nuvem.':session?'● Conectado. Seus dados são salvos na nuvem.':'● Entre com sua conta Google para salvar na nuvem.';
  $('connectionStatus').className='status '+(session?'online':'offline');
}
function openAccount(){
  authMode='login';updateAuthMode();
  $('loggedBox').hidden=!session;$('loginBox').hidden=!!session;
  if(session){$('accountTitle').textContent='Minha conta';$('loggedName').textContent=userName();$('loggedEmail').textContent=session.user.email?.endsWith('@users.rpgnexus.app')?'Conta por nome de usuário':session.user.email}
  openModal('accountModal');
}
function updateAuthMode(){
  const login=authMode==='login';
  $('accountTitle').textContent=login?'Entrar no RPG Nexus':'Criar conta';
  $('authModeBtn').textContent=login?'Criar conta':'Já tenho conta';
  $('authSubmit').textContent=login?'Entrar':'Criar';
  $('authMessage').textContent='';$('authPassword').value='';
}
async function loginGoogle(){
  if(localMode()){$('authMessage').textContent='O login com Google precisa do Supabase configurado no config.js (veja o LEIA-ME).';return}
  const {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.href.split('#')[0],queryParams:{prompt:'select_account'}}});
  if(error)$('authMessage').textContent=error.message;
}
async function submitAuth(){
  const u=$('authUsername').value.trim(),p=$('authPassword').value;
  if(!/^[a-zA-Z0-9._-]{3,24}$/.test(u)){$('authMessage').textContent='Use de 3 a 24 caracteres: letras, números, ponto, hífen ou sublinhado.';return}
  if(localMode()){putLocal('nexus-local-user',u);closeModal('accountModal');updateAccountUI();notify('Perfil local ativado neste navegador.');return}
  if(p.length<8){$('authMessage').textContent='A senha precisa ter pelo menos 8 caracteres.';return}
  const cred={email:u.toLowerCase()+'@users.rpgnexus.app',password:p};
  const r=authMode==='signup'?await sb.auth.signUp({...cred,options:{data:{username:u}}}):await sb.auth.signInWithPassword(cred);
  if(r.error){$('authMessage').textContent=r.error.message;return}
  if(!r.data.session){$('authMessage').textContent='Contas por usuário e senha exigem a confirmação de e-mail desativada no Supabase. Prefira o Google.';return}
  closeModal('accountModal');
}
async function logout(){
  await flushSaves();
  getLocal('nexus-cloud-cache').forEach(k=>localStorage.removeItem(k));putLocal('nexus-cloud-cache',[]);
  await sb.auth.signOut();closeModal('accountModal');
}
async function onUser(s){
  const changed=uid()!==(s?.user?.id||null);session=s;updateAccountUI();
  if(!changed)return;
  activeSheet=null;$('sheetFrame').src='about:blank';currentCampaign=null;
  if(session)closeModal('accountModal');
  subscribeLive();navigate('home');await checkLocalData();await checkInvite();
}

/* ---------- Dados criados antes do login ---------- */
const pendingLocal=()=>({camps:getLocal('nexus-campaigns').filter(c=>!c.imported),chars:getLocal('nexus-characters').filter(c=>!c.imported)});
async function checkLocalData(){
  const {camps,chars}=pendingLocal(), n=camps.length+chars.length;
  $('importBanner').hidden=!(session&&n);
  if(n)$('importText').textContent=`Há ${chars.length} personagem(ns) e ${camps.length} campanha(s) salvos só neste aparelho.`;
}
function markImported(key,id){putLocal(key,getLocal(key).map(x=>x.id===id?{...x,imported:true}:x))}
async function importLocal(){
  $('importBtn').disabled=true;
  try{
    const {camps,chars}=pendingLocal(), map=getLocal('nexus-import-map',{});
    for(const c of camps){
      const novo=await db.insert('campaigns',{name:c.name,system:c.system,description:c.description||'',status:c.status||'active'});
      map[c.id]=novo.id;putLocal('nexus-import-map',map);
      for(const a of getLocal('nexus-assets').filter(a=>a.campaign_id===c.id))
        await db.insert('campaign_assets',{campaign_id:novo.id,kind:a.kind,title:a.title,body:a.body||'',data:a.data||{},visible:!!a.visible});
      markImported('nexus-campaigns',c.id);
    }
    for(const c of chars){
      const data=getLocal(MODELS[modelOf(c)].prefix+c.id,null)||c.sheet_data||{};
      await db.insert('characters',{name:c.name,player_name:c.player_name||'',system:c.system,sheet_file:c.sheet_file,sheet_data:data,campaign_id:map[c.campaign_id]||null});
      markImported('nexus-characters',c.id);
    }
    notify('Tudo enviado para sua conta.');
  }finally{$('importBtn').disabled=false;await checkLocalData();renderHome()}
}

/* ---------- Personagens ---------- */
let newCharCampaign='';
async function openCharacterModal(campaign=null){
  if(!canUse()){openAccount();return}
  newCharCampaign=campaign?.id||'';
  $('characterForm').reset();
  chooseModel(campaign?.system===MODELS.fm.system?'fm':'vale');
  const cs=await db.list('campaigns');
  $('charCampaign').innerHTML='<option value="">Sem campanha</option>'+cs.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  $('charCampaign').value=newCharCampaign;
  characterStep(1);openModal('characterModal');
}
function characterStep(n){
  $('charStep1').hidden=n!==1;$('characterForm').hidden=n!==2;
  $('charModalTitle').textContent=n===1?'1 de 2 · Escolha a ficha':'2 de 2 · Seu personagem';
  $('chosenSheet').textContent=MODELS[selectedModel].glyph+' Ficha: '+MODELS[selectedModel].system;
}
function chooseModel(m){selectedModel=m;document.querySelectorAll('.choice').forEach(x=>x.classList.toggle('selected',x.dataset.model===m))}
async function createCharacter(e){
  e.preventDefault();
  const m=MODELS[selectedModel], name=$('charName').value.trim(), player=$('charPlayer').value.trim();
  const sheet_data=selectedModel==='vale'?{nome:name,jogador:player,vidaMax:'150',lists:{atk:[],hab:[]}}:{nomePersonagem:name,nomeJogador:player};
  const c=await db.insert('characters',{name,player_name:player,system:m.system,sheet_file:m.file,campaign_id:$('charCampaign').value||null,sheet_data});
  closeModal('characterModal');await openSheet(c.id);
}
async function renderCharacters(){
  const list=$('characterList');
  if(!canUse()){list.innerHTML=emptyBox('♟','Entre para ver seus personagens','Suas fichas ficam salvas na sua conta.','<button class="primary" data-act="account">Entrar</button>');$('characterCount').textContent='';return}
  const [items,camps]=await Promise.all([db.list('characters'),db.list('campaigns')]);
  const mine=items.filter(c=>localMode()||c.owner_id===uid());
  $('characterCount').textContent=mine.length+' personagem(ns)';
  list.innerHTML=mine.length?'<div class="item-grid">'+mine.map(c=>`<article class="item"><span class="meta">${MODELS[modelOf(c)].glyph} ${esc(c.system)}</span><h3>${esc(c.name)}</h3><p>${c.player_name?'Jogador: '+esc(c.player_name):'Jogador não informado'} · ${esc(camps.find(x=>x.id===c.campaign_id)?.name||'Sem campanha')}</p><div class="item-actions"><button class="primary" data-act="sheet" data-id="${esc(c.id)}">Abrir ficha →</button><button class="secondary" data-act="rename" data-id="${esc(c.id)}">Renomear</button><button class="danger-btn" data-act="delchar" data-id="${esc(c.id)}">Excluir</button></div></article>`).join('')+'</div>'
    :emptyBox('♟','Você ainda não tem personagens','Escolha uma ficha e crie seu primeiro personagem.');
}
const emptyBox=(icon,title,text,extra='')=>`<div class="empty"><div class="big">${icon}</div><h3>${title}</h3><p>${text}</p>${extra?'<div style="margin-top:12px">'+extra+'</div>':''}</div>`;
async function renameCharacter(id){
  const c=await db.one('characters',id);if(!c)return;
  const name=prompt('Novo nome do personagem:',c.name)?.trim();if(!name)return;
  await db.update('characters',id,{name});renderCharacters();
}
async function removeCharacter(id){
  if(!confirm('Excluir este personagem?'))return;
  clearTimeout(saving.get(id)?.timer);saving.delete(id);localStorage.removeItem('nexus-pending-'+id);
  if(activeSheet?.id===id){activeSheet=null;$('sheetFrame').src='about:blank'}
  await db.remove('characters',id);renderCharacters();
}

/* ---------- Ficha e salvamento ---------- */
const saving=new Map();
const sheetStatus=t=>{$('syncStatus').textContent=t};
const time=v=>v?new Date(v).getTime():0;
async function openSheet(id){
  await flushSaves();
  const c=await db.one('characters',id);if(!c)return notify('Ficha não encontrada.',true);
  const model=modelOf(c), key=MODELS[model].prefix+id, ro=!localMode()&&c.owner_id!==uid();
  const pend=localStorage.getItem('nexus-pending-'+id);
  let useLocal=false;
  if(!ro&&pend!==null&&localStorage.getItem(key)){
    useLocal=Number(pend)===time(c.updated_at)||confirm('Há alterações desta ficha que não chegaram à nuvem, mas ela também mudou em outro lugar.\n\nOK: usar a versão deste aparelho.\nCancelar: usar a versão da nuvem.');
    if(!useLocal)localStorage.removeItem('nexus-pending-'+id);
  }
  if(!useLocal){
    if(Object.keys(c.sheet_data||{}).length)localStorage.setItem(key,JSON.stringify(c.sheet_data));
    else if(ro)localStorage.removeItem(key);
  }
  if(!localMode())putLocal('nexus-cloud-cache',[...new Set([...getLocal('nexus-cloud-cache'),key])]);
  activeSheet={id,key,ro,model,name:c.name,campaign_id:c.campaign_id,base:time(c.updated_at),mestre:c.sheet_data?._mestre?.em||''};
  $('sheetLabel').textContent=c.name+' · '+c.system+(ro?' · somente leitura':'');
  sheetStatus(ro?'Visão do mestre':localMode()?'Salvo neste navegador':'');
  $('sheetCampaignBtn').hidden=!c.campaign_id;
  const frame=$('sheetFrame');
  frame.onload=()=>frame.contentWindow.postMessage({type:'nexus-theme',theme:document.body.classList.contains('light')?'light':'dark'},'*');
  frame.src=MODELS[model].file+'?character='+encodeURIComponent(id)+(ro?'&ro=1':'');
  navigate('sheet');
}
function queueSave(sheet,data){
  const {id}=sheet, old=saving.get(id);clearTimeout(old?.timer);
  if(!localMode()&&localStorage.getItem('nexus-pending-'+id)===null)localStorage.setItem('nexus-pending-'+id,sheet.base);
  const job={sheet,data};job.timer=setTimeout(()=>runSave(id),700);saving.set(id,job);
  sheetStatus('Salvando…');
}
async function runSave(id){
  const job=saving.get(id);if(!job)return;saving.delete(id);clearTimeout(job.timer);
  const now=new Date().toISOString();
  try{
    await db.update('characters',id,{sheet_data:job.data,updated_at:now});
    job.sheet.base=time(now);
    if(!saving.has(id))localStorage.removeItem('nexus-pending-'+id);else localStorage.setItem('nexus-pending-'+id,job.sheet.base);
    sheetStatus(localMode()?'✓ Salvo neste navegador':'✓ Salvo na nuvem');
  }catch(e){console.warn(e);sheetStatus('⚠ Sem nuvem agora — guardado neste aparelho')}
}
const flushSaves=()=>Promise.all([...saving.keys()].map(runSave));
window.addEventListener('pagehide',flushSaves);
window.addEventListener('message',async e=>{
  const s=activeSheet;
  if(!s||s.ro||e.source!==$('sheetFrame').contentWindow)return;
  if(e.data?.type==='nexus-sheet-save'&&e.data.key===s.key)queueSave(s,e.data.data);
  if(e.data?.type==='nexus-roll'&&s.campaign_id){
    await db.insert('campaign_rolls',{campaign_id:s.campaign_id,character_id:s.id,who:s.name,label:String(e.data.label).slice(0,300),total:String(e.data.total).slice(0,40),secret:false});
  }
});

/* ---------- Atualização ao vivo ---------- */
let channel=null, liveTimer=null;
function subscribeLive(){
  if(!sb)return;
  if(channel){sb.removeChannel(channel);channel=null}
  if(!session)return;
  channel=sb.channel('nexus-'+uid());
  for(const table of ['characters','campaign_rolls','campaign_state','campaign_assets','campaign_members'])
    channel.on('postgres_changes',{event:'*',schema:'public',table},p=>onLive(table,p.new||{}));
  channel.subscribe();
}
function onLive(table,row){
  const s=activeSheet;
  if(table==='characters'&&s&&row.id===s.id){
    const m=row.sheet_data?._mestre;
    if(!s.ro&&m&&m.em!==s.mestre){s.mestre=m.em;s.base=time(row.updated_at);$('sheetFrame').contentWindow.postMessage({type:'nexus-patch',fields:{[m.campo]:m.valor}},'*');notify('O mestre ajustou sua ficha.')}
  }
  clearTimeout(liveTimer);liveTimer=setTimeout(refreshCampaign,350);
}
window.addEventListener('storage',e=>{if(localMode()&&e.key?.startsWith('nexus-'))refreshCampaign()});

/* ---------- Início ---------- */
async function renderHome(){
  const box=$('homeRecent');
  const [camps,chars]=canUse()?await Promise.all([db.list('campaigns'),db.list('characters')]):[[],[]];
  const all=[...camps.slice(0,2).map(c=>({type:'Campanha',act:'campaign',...c})),...chars.filter(c=>localMode()||c.owner_id===uid()).slice(0,2).map(c=>({type:'Personagem',act:'sheet',...c}))];
  box.innerHTML=all.length?all.map(x=>`<div class="item"><span class="meta">${x.type}</span><h3>${esc(x.name)}</h3><p>${esc(x.system)}</p><button class="secondary" data-act="${x.act}" data-id="${esc(x.id)}">Abrir →</button></div>`).join(''):'<div class="item"><h3>Seu espaço está pronto</h3><p>Quando criar campanhas e personagens, seus acessos recentes aparecerão aqui.</p></div>';
}

/* ---------- Partida ---------- */
async function init(){
  setTheme(localStorage.getItem('nexus-theme')||'dark');
  $('lightBtn').onclick=()=>setTheme('light');$('darkBtn').onclick=()=>setTheme('dark');
  document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m&&m.id!=='joinModal')m.classList.remove('open')}));
  $('characterForm').addEventListener('submit',createCharacter);
  bindCampaignForms();renderRules('');
  const cfg=window.NEXUS_CONFIG||{};
  const authError=new URLSearchParams(location.search).get('error_description')||new URLSearchParams(location.hash.slice(1)).get('error_description');
  if(cfg.SUPABASE_URL&&cfg.SUPABASE_ANON_KEY){
    if(!window.supabase){notify('Não foi possível carregar o serviço de nuvem. Verifique a internet e recarregue.',true);$('connectionStatus').textContent='● Nuvem indisponível. Recarregue a página.';return}
    sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY,{auth:{flowType:'pkce'}});
    session=(await sb.auth.getSession()).data.session;
    // setTimeout: o Supabase não permite novas consultas dentro deste aviso
    sb.auth.onAuthStateChange((_e,s)=>setTimeout(()=>onUser(s),0));
    subscribeLive();
  }
  updateAccountUI();
  if(authError){openAccount();$('authMessage').textContent='Falha no login: '+authError}
  await renderHome();await checkLocalData();await checkInvite();
}
