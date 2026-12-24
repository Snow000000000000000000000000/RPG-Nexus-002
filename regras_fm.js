/* Regras principais de Feiticeiros & Maldições (Livro de Regras v2.5)
   Baseado no livro de fãs. O PDF completo é a referência oficial.
   Créditos: Setsugiri, Parker e equipe. Universo original de Gege Akutami. */
const FM_RULES = [
  {
    title: "Os Testes",
    content: `Em situações específicas, um personagem terá de superar obstáculos e colocar suas habilidades à prova. Realiza-se um Teste.

Estrutura básica:
1. Role um d20 e aplique todos os bônus e modificadores aplicáveis.
2. Calcule o resultado total do teste.
3. Compare o resultado com a Classe de Dificuldade (CD).
4. O grau de sucesso e resultado são definidos.

Tipos principais: Testes de Perícia, Testes de Resistência e Jogadas de Ataque.

Quando usar testes?
Pergunte-se:
- É algo complexo de ser feito?
- Um sucesso ou falha trará consequências sérias?
- As habilidades estão sendo testadas ao limite ou sob grande pressão?
- Há algo ou alguém se opondo ou resistindo?

Se nenhuma for "sim", não é necessário teste.`
  },
  {
    title: "Modificadores de Atributo",
    content: `O valor 10 é a média. O máximo natural é 20 (pode ser superado até 30 com habilidades).

Tabela de Modificadores:
Valor 1 → -5
2-3 → -4
4-5 → -3
6-7 → -2
8-9 → -1
10-11 → 0
12-13 → +1
14-15 → +2
16-17 → +3
18-19 → +4
20-21 → +5
22-23 → +6
24-25 → +7
26-27 → +8
28-29 → +9
30 → +10

O modificador é usado em perícias, dano, CDs e habilidades.`
  },
  {
    title: "Testes de Perícia",
    content: `Bônus de Perícia = Modificador do Atributo Chave + Metade do Nível do Personagem + Bônus de Treinamento (se treinado) + Outros Bônus

Se for Mestre na perícia, soma 1,5× o bônus de treinamento (ex.: +2 vira +3).

Dificuldade da Tarefa (CD Base):
- Fácil: 10
- Média: 15
- Difícil: 20
- Muito Difícil: 30
- Lendário: 40
- Quase Impossível: 50

Algumas tarefas têm CD pré-definida (criação de itens, ferramentas etc.).`
  },
  {
    title: "Jogadas de Ataque",
    content: `Ataque Corpo a Corpo = d20 + modificador de Força (ou Destreza se arma tiver Fineza) + metade do nível + bônus de treinamento (se treinado) + outros bônus – penalidades

Ataque a Distância = d20 + modificador de Destreza + metade do nível + bônus de treinamento (se treinado) + outros bônus – penalidades

Ataque Amaldiçoado = d20 + modificador de Atributo (definido na criação) + metade do nível + bônus de treinamento (sempre treinado) + outros bônus – penalidades

Compare com a Defesa do alvo. Se ≥ Defesa, acerta e rola dano.`
  },
  {
    title: "Testes de Resistência",
    content: `Astúcia = d20 + mod. Inteligência + metade nível + bônus treinamento (se treinado)
Fortitude = d20 + mod. Constituição + metade nível + bônus treinamento
Integridade = d20 + mod. Constituição + metade nível + bônus treinamento
Reflexos = d20 + mod. Destreza + metade nível + bônus treinamento
Vontade = d20 + mod. Sabedoria + metade nível + bônus treinamento

CD de Teste de Resistência (quando gerado por personagem):
10 + metade do nível + modificador de um atributo + bônus de treinamento + outros

O atributo varia conforme a habilidade ou o atributo principal de jujutsu.`
  },
  {
    title: "Expansão de Domínio — Confronto",
    content: `A forma mais efetiva de se opor a uma Expansão de Domínio é expandir a sua própria (Confronto de Domínios).

1. Se os dois tiverem o mesmo Nível de Aptidão em Domínio: teste decisivo com 1d10 + metade do nível + nível de aptidão + outros bônus. Quem superar por 5 ou mais vence. Se ninguém vencer, vira Confronto Estendido.

2. Se um tiver Nível de Aptidão superior, vence imediatamente (exceto se o oponente tiver bônus ≥5 no teste e diferença de apenas 1 nível de aptidão).

Em Confronto Estendido: ambos expandem, mas Acerto Garantido e Efeitos de Expansão são cancelados até um domínio ser derrubado.

Dano causado ao usuário (ignorando RD e Resistência) também danifica o domínio.`
  },
  {
    title: "Contestação de Domínio",
    content: `Usada quando não é possível confrontar diretamente (Expansão Incompleta contra domínio ativo, ou Completa com nível de aptidão inferior).

Ao contestar:
- Cria área equivalente à metade do padrão da sua expansão.
- O Acerto Garantido da expansão inimiga é desativado dentro da sua área.
- No início de cada rodada, causa dano na barreira inimiga: Nível de Aptidão × 25 (Incompleta) ou × 50 (Completa).

Quando a vida do domínio chegar a 75%, uma pessoa pode sair/entrar como Ação de Movimento. A 50%, qualquer um pode.

Exige Concentração e mãos livres. Se quebrar, a Contestação acaba e você recebe Exaustão de Técnica.`
  },
  {
    title: "Exaustão de Técnica",
    content: `Após desmanchar o domínio:
- Expansão Incompleta: técnica inutilizável por 1 rodada.
- Expansão Completa: 2 rodadas.
- Expansão Completa (Acerto Garantido): 4 rodadas.
- Expansão sem Barreiras: 5 rodadas.

Enquanto dentro do domínio, a técnica funciona normalmente.`
  },
  {
    title: "Aptidões de Barreira",
    content: `Técnicas de Barreira (Nível de Aptidão em Barreira 1):
Como Ação Comum, cria até 6 paredes (1 PE cada). Cada parede: 1,5 m, vida = 5 + nível de aptidão × metade do nível do personagem.

Paredes Resistentes (Aptidão 2 + Nível 4): vida = 10 + nível de aptidão × nível do personagem.

Barreira Rápida (Aptidão 3 + Nível 6): erguer/manipular vira Ação Bônus.

Cesta Oca de Vime: proteção antiga contra Acerto Garantido (requer condições específicas de época ou Mestre em História).

Cortina: campo de força negro que oculta uma área (1 PE por 9 metros de cobertura).`
  },
  {
    title: "Valores Adicionais Importantes",
    content: `Atenção = 10 + bônus na perícia Percepção + outros bônus
(Atua como percepção passiva.)

Defesa (DEF): representa o quão difícil é acertar o personagem.

Pontos de Vida, Energia Amaldiçoada e outros valores crescem com o nível e atributos.

Consulte o PDF completo para as fórmulas detalhadas de cada valor adicional.`
  }
];

function renderFMRules(query = "") {
  const q = query.toLowerCase().trim();
  const list = document.getElementById("fmRulesList");
  if (!list) return;
  const filtered = q
    ? FM_RULES.filter(r => (r.title + r.content).toLowerCase().includes(q))
    : FM_RULES;
  list.innerHTML = filtered.length
    ? filtered.map(r => `
      <article class="rule-card" tabindex="0">
        <h3>${esc(r.title)}</h3>
        <pre class="rule-text">${esc(r.content)}</pre>
      </article>`).join("")
    : `<p class="muted">Nenhuma regra encontrada para “${esc(q)}”.</p>`;
}
