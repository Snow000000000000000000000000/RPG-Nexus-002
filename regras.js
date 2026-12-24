/* Consulta rápida do Vale Oculto — resumo do documento "Regras Gerais". O PDF é a referência oficial. */
const RULES=[
['Mesa e sessão','Ficha 100% pronta, levada à sessão e enviada ao mestre. Animais não precisam de ficha: entram nos itens do personagem. Não atrapalhe: se não der para fazer silêncio, mute ou saia da call. Se um jogador faltar, o grupo decide se a sessão acontece.'],
['Elos','Poderes sobrenaturais movidos pela energia neural, que corre pelos nervos e vem do cérebro. Criação livre, desde que não comprometa a história. Personagem nocauteado ou desnorteado: o elo pode enfraquecer ou sumir por um tempo. O ambiente pode favorecer ou prejudicar a manifestação.\nSem elo: +4 em todos os atributos e 180 de vida.'],
['Vida e combate','150 de vida base (180 sem elo). Combate por turnos; os dados definem a ordem. Ao morrer, o personagem tem um momento de flashbacks da própria vida.'],
['Pontos neurais e reconciliação','80 P/N base; Vigor e Sabedoria podem aumentar. A Reconciliação recupera P/N, dentro ou fora do combate, e exige teste de Sintonia.\n• Dificuldade 0 — fora de combate: 2d10\n• Dificuldade 1 — combate leve ou com cobertura múltipla: 4 por turno\n• Dificuldade 2 — combate incerto, sem calma: 3 por turno\n• Dificuldade 3 — sem cobertura, nervoso e confuso: 2 por turno\n• Dificuldade 4 — vida ou morte, ou perseguição: 1 por turno'],
['Origem: Humano','Pode repetir um teste de corpo a corpo que falhou. +1 ponto em uma perícia.'],
['Origem: Filho da Natureza','Escolhe um bioma. +1 Percepção em ambientes naturais; percebe alterações incomuns na natureza.'],
['Origem: Experimento Planejado','Criado em laboratório com um propósito. +1 Inteligência ao usar o poder. 1×/missão, mantém uma técnica ativa por mais tempo (regra do mestre).'],
['Origem: Herdeiro','+1 Carisma ao interagir com pessoas. Começa com um item especial herdado, definido com o mestre.'],
['Classe: Lutador','+2 em Corpo a Corpo ou Pontaria. Pressão de Combate: 1×/rodada, +2 em um teste de ataque.'],
['Classe: Suporte','+2 em Medicina. Primeiros Socorros: 1×/rodada, restaura 1d10 de vida e dá +2 de inteligência por um turno a um aliado.'],
['Classe: Infiltrador','+2 em Furtividade. Passo Silencioso: esconde-se em combate, havendo cobertura, sem teste.'],
['Classe: Guardião','+2 em Resistência Física. Interceptar: 1×/rodada, recebe parte do dano no lugar de um aliado próximo.'],
['Classe: Coringa','+1 Percepção e Liderança. Surpresa: ataque fora do turno, sem testes de iniciativa e esquiva, 1×/combate.'],
['Cargos (1d20 + Força)','Teste feito no início da sessão 1.\n• Recruta (5 ou menos) — 3 espaços de habilidade. Linha de frente: escolhe um turno de combate para ser o primeiro.\n• Recruta Treinado (6 a 10) — 4 espaços. Liderança: +1 em combate. Rush: +1 Agilidade ou Atletismo em perseguição ou combate.\n• Chefe (11 a 15, até 2 jogadores; sem vaga vira Recruta Treinado) — 5 espaços. +1 Liderança e +1 Disciplina. Mudança de planos e Escudo humano.\n• Líder da Missão (16+, só 1) — 7 espaços. +2 Liderança, +3 Disciplina, +3 Vontade e Iniciativa, +2 Intimidação. Ordem (1×/campanha), Master attack (1×/sessão) e Sacrifício (toma 70% de dano para dar 60%).'],
['Itens','Até 4 no inventário (os adquiridos na sessão não contam). Prontos: binóculo, cigarro, corda, óculos escuros, máscara, bandana, luvas, barrinha de cereal, biscoito para animais (só com animal) e lanterna.'],
['Armas','Até 3; pode criar ou usar as prontas.\n• Pistola simples 3d10\n• Faquinha 2d8\n• Foice pequena 3d8\n• Foice grande 4d10\n• Katana 3d12\n• Granada 5d12\n• Rifle 5d12\n• Sniper 6d12\n• Revólver 4d10\n• Kunai 2d10\n• Shurikens 1d12'],
['Amuletos e artefatos','Amuletos aumentam vida ou capacidades; você pode criar os seus, desde que não deem dano extra nem criem desvantagem a outro personagem. Artefatos não dão habilidade nem buff e só são concedidos em sessão.']
];
function renderRules(q){
  const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(), t=plain(q.trim());
  const found=RULES.filter(([a,b])=>plain(a+' '+b).includes(t));
  $('rulesList').innerHTML=found.map(([a,b])=>`<details ${t?'open':''}><summary>${esc(a)}</summary><p>${esc(b)}</p></details>`).join('')||'<p class="small muted">Nada encontrado. Tente outra palavra ou abra o PDF.</p>';
}
function openRules(){openModal('rulesModal');$('rulesSearch').focus()}
