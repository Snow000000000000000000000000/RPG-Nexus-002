/* RPG Nexus — dados: a mesma interface para o modo local (navegador) e a nuvem (Supabase). */
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=d=>d?new Date(d).toLocaleDateString('pt-BR'):'—';
const idgen=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
const getLocal=(k,d=[])=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const putLocal=(k,v)=>localStorage.setItem(k,JSON.stringify(v));

let sb=null, session=null;
const localMode=()=>!sb;
const uid=()=>session?.user?.id||null;
const canUse=()=>localMode()||!!session;
const isMaster=c=>localMode()||c?.owner_id===uid();

const LOCAL_KEYS={campaigns:'nexus-campaigns',characters:'nexus-characters',campaign_assets:'nexus-assets',campaign_rolls:'nexus-rolls'};
const stamp=r=>r.created_at||r.created||'';
const check=({data,error})=>{if(error)throw new Error(error.message);return data};

const db={
  async list(table,eq={},limit){
    if(localMode()){
      const rows=getLocal(LOCAL_KEYS[table]).filter(r=>Object.entries(eq).every(([k,v])=>r[k]===v))
        .sort((a,b)=>stamp(b).localeCompare(stamp(a)));
      return limit?rows.slice(0,limit):rows;
    }
    if(!session)return [];
    let q=sb.from(table).select('*');
    for(const [k,v] of Object.entries(eq))q=q.eq(k,v);
    q=q.order('created_at',{ascending:false});
    if(limit)q=q.limit(limit);
    return check(await q)||[];
  },
  async one(table,id){return (await db.list(table,{id}))[0]||null},
  async insert(table,row){
    if(localMode()){
      const all=getLocal(LOCAL_KEYS[table]), novo={id:idgen(),created_at:new Date().toISOString(),...row};
      all.unshift(novo);putLocal(LOCAL_KEYS[table],table==='campaign_rolls'?all.slice(0,200):all);return novo;
    }
    return check(await sb.from(table).insert(row).select().single());
  },
  async update(table,id,patch){
    if(localMode()){putLocal(LOCAL_KEYS[table],getLocal(LOCAL_KEYS[table]).map(r=>r.id===id?{...r,...patch}:r));return}
    const rows=check(await sb.from(table).update(patch).eq('id',id).select('id'));
    if(!rows?.length)throw new Error('Não foi possível salvar: registro não encontrado ou sem permissão.');
  },
  async remove(table,id){
    if(localMode()){putLocal(LOCAL_KEYS[table],getLocal(LOCAL_KEYS[table]).filter(r=>r.id!==id));return}
    check(await sb.from(table).delete().eq('id',id));
  },
  async clearRolls(cid){
    if(localMode())putLocal('nexus-rolls',getLocal('nexus-rolls').filter(r=>r.campaign_id!==cid));
    else check(await sb.from('campaign_rolls').delete().eq('campaign_id',cid));
  },
  async getState(cid){
    if(localMode())return getLocal('nexus-state',{})[cid]||{tokens:getLocal('nexus-tokens').filter(t=>t.campaign_id===cid)};
    return check(await sb.from('campaign_state').select('data').eq('campaign_id',cid).maybeSingle())?.data||{};
  },
  async setState(cid,data){
    if(localMode()){const all=getLocal('nexus-state',{});all[cid]=data;putLocal('nexus-state',all);return}
    check(await sb.from('campaign_state').upsert({campaign_id:cid,data}));
  }
};

window.addEventListener('unhandledrejection',e=>{console.error(e.reason);notify(e.reason?.message||'Algo deu errado.',true)});
function notify(text,bad){const n=$('notify');n.textContent=text;n.className='show'+(bad?' bad':'');clearTimeout(notify.t);notify.t=setTimeout(()=>n.className='',bad?7000:3500)}
