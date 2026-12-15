# Rota 50/50 — Controle Online de Faturamento e Divisão

Sistema web completo (React + TypeScript + Vite + Tailwind CSS + Recharts + **Netlify Functions & Netlify Database**) para registrar faturamento, horas trabalhadas, KMs rodados e a divisão **50/50** de um carro alugado em parceria — com **painel online em tempo real para o seu amigo** e **PIN de proteção para o motorista**.

## Como funciona o modo online

- **Modo Leitura para o Amigo (sem login):** ao abrir o link do site, seu amigo vê diretamente o **Dashboard Completo** e o **Histórico (Dias, Semanas e Meses)** sincronizados com o banco Postgres na nuvem, sem conseguir alterar ou apagar nada.
- **Modo Motorista (com PIN):** clique em **Entrar com PIN** para desbloquear o lançamento de turnos, edição, exclusão e configurações. No primeiro acesso, o próprio app pede para você criar o seu PIN (ou você pode definir a variável `DRIVER_PIN` no painel da Netlify).
- **Modo Local automático:** se você abrir o projeto sem o backend da Netlify (ex: `npm run dev` direto), o app funciona normalmente salvando no `localStorage`.

---

## Como publicar grátis na Netlify (tudo-em-um)

### Opção 1 — Via GitHub (mais fácil)
1. Suba esta pasta para um repositório no GitHub.
2. Acesse [app.netlify.com](https://app.netlify.com) > **Add new site** > **Import an existing project**.
3. Conecte seu repositório: a Netlify lê automaticamente o [netlify.toml](netlify.toml), provisiona o **Netlify Database (Postgres)** pelo pacote `@netlify/database` e aplica a tabela inicial em `netlify/database/migrations/20261214224500_init_rota.sql`.
4. (Opcional) Em **Site configuration > Environment variables**, você pode definir `DRIVER_PIN` (com escopo **Functions**) se preferir gerenciar o PIN pelo painel. Caso contrário, crie o PIN diretamente na tela do site no primeiro acesso!

### Opção 2 — Via Netlify CLI (direto do computador)
```bash
npm install -g netlify-cli
netlify login
npm install
npm run build
# Primeiro deploy de preview para provisionar o Netlify Database:
netlify deploy
# Depois publique em produção:
netlify deploy --prod
```

*(Nota: se usar `netlify link` ou `netlify deploy`, certifique-se de que `.netlify` está no `.gitignore`, como já configurado neste projeto.)*

---

## Rodar testes e build localmente

```bash
npm test
npm run build
```
