# RPG Nexus — Guia para jogar ONLINE com amigos de qualquer lugar

Você quer contas, login, convites e jogar com pessoas em cidades diferentes.  
Para isso o site precisa de um **banco de dados gratuito na nuvem**. O mais simples é usar o **Supabase** (gratuito).

Siga os passos abaixo **uma única vez**. Depois disso, você e seus amigos entram pelo mesmo endereço e jogam juntos.

---

## Passo 1: Colocar o site na internet (gratuito)

A forma mais fácil é usar o **GitHub Pages**:

1. Crie uma conta em [github.com](https://github.com) (se ainda não tiver).
2. Crie um repositório novo (pode ser público).
3. Envie **todos os arquivos** desta pasta para o repositório (arraste e solte no site do GitHub).
4. Vá em **Settings → Pages**.
5. Em “Source” escolha a branch `main` e a pasta `/ (root)`.
6. Salve. Em alguns minutos o site ficará disponível em algo como:  
   `https://SEUUSUARIO.github.io/NOME-DO-REPOSITORIO/`

Anote esse endereço. É o link que você vai mandar para os jogadores.

---

## Passo 2: Criar o banco de dados (Supabase)

1. Acesse [supabase.com](https://supabase.com) e crie uma conta gratuita.
2. Crie um novo projeto.
3. Vá em **SQL Editor**, cole **todo** o conteúdo do arquivo `schema.sql` e clique em **Run**.
4. Vá em **Project Settings → API**.
5. Copie:
   - A **URL** do projeto
   - A chave **anon** / **public** (a pública, nunca a secret)

6. Abra o arquivo `config.js` e cole os valores:

```js
window.NEXUS_CONFIG = {
  SUPABASE_URL: "https://SEU-PROJETO.supabase.co",
  SUPABASE_ANON_KEY: "sua-chave-anon-aqui"
};
```

Salve e envie o `config.js` atualizado para o GitHub (para o site atualizar).

---

## Passo 3: Ativar login com Google (recomendado)

1. No Supabase: **Authentication → Sign In / Providers → Google**. Ative e copie o **Callback URL**.
2. No Google Cloud Console ([console.cloud.google.com](https://console.cloud.google.com)):
   - Crie um projeto.
   - Configure a tela de consentimento.
   - Crie um **OAuth Client ID** do tipo **Web application**.
   - Em “Authorized JavaScript origins” coloque o endereço do seu site (`https://SEUUSUARIO.github.io`).
   - Em “Authorized redirect URIs” cole o Callback URL do Supabase.
3. Copie o Client ID e o Client Secret de volta para o Supabase e salve.
4. No Supabase, em **Authentication → URL Configuration**:
   - Site URL: o endereço do seu site
   - Redirect URLs: `https://SEUUSUARIO.github.io/NOME-DO-REPOSITORIO/**`

Pronto. Agora qualquer pessoa pode entrar com a conta Google.

---

## Passo 4: Usar o site

1. Abra o endereço do seu site.
2. Clique em **Entrar** e faça login com Google.
3. Crie uma campanha e escolha o sistema (**Feiticeiros & Maldições** ou **Vale Oculto**).
4. Dentro da campanha:
   - Aba **Jogadores** → botão **Convidar** → copie o link e mande para os amigos.
   - Aba **Configurações** (só o mestre vê) → regras do sistema, permissões e dicas.
5. As regras e fichas se adaptam automaticamente ao sistema que você escolheu na campanha.

---

## O que o mestre pode fazer

- Ver e ajustar vida/energia das fichas dos jogadores.
- Revelar descobertas, NPCs, documentos e homebrew quando quiser.
- Ver rolagens secretas.
- Remover jogadores.
- Gerar links de convite.

Os jogadores só veem o que você liberar.

---

## Observações importantes

- O plano gratuito do Supabase é suficiente para mesas pequenas.
- Se o login parar de funcionar depois de um tempo sem uso, entre no painel do Supabase e reative o projeto.
- Enquanto o app do Google estiver em modo “Testing”, só entram os e-mails que você adicionar como usuários de teste. Quando quiser liberar para qualquer um, publique o app no Google Cloud.

Se travar em algum passo, me diga exatamente onde parou que eu te ajudo.