# Astra Legacy — API do placar

API que guarda os melhores tempos do **Modo Arena** do
[Astra Legacy](../README.md) e devolve o placar (Top 10).

**Node.js + Express 5 + Sequelize + MySQL.** O jogo continua sendo um site
estático (GitHub Pages); esta API roda num serviço à parte.

## Rotas

| Método | Rota | O que faz |
|---|---|---|
| `GET` | `/health` | Confere se a API está no ar: `{ "status": "ok" }` |
| `POST` | `/scores` | Grava um tempo. Corpo: `{ "name": "Astra", "timeMs": 245300, "defeated": 7 }`. Responde `201` com `{ score, rank }` (a posição no placar) ou `400` com `{ errors }` |
| `GET` | `/scores/top?limit=10` | Os melhores tempos, em ordem: `{ scores: [...] }` (padrão 10, máximo 50) |

Ordem do placar: **mais chefes derrotados** primeiro; com o mesmo número,
**menor tempo**; com o mesmo tempo, quem enviou antes. É a mesma regra do
recorde local do jogo.

### Validação

A API não confia no que vem do navegador. Antes de gravar, ela confere:

- `name`: 1 a 16 caracteres; letras (com acento), números, espaço, `.`, `-`, `_`;
- `timeMs`: número inteiro maior que 0 e até 3 horas;
- `defeated`: número inteiro de 0 a 7.

Também recusa JSON malformado ou maior que 2 KB, e só aceita chamadas pelo
navegador vindas dos sites em `CORS_ORIGINS`.

## Como rodar localmente

Na pasta `api/` (PowerShell):

```powershell
cd C:\Users\INTEL\projetos_pessoais\proj_astra_legacy\api
npm install
copy .env.example .env      # depois abra o .env e coloque a senha do MySQL
npm run db:create           # cria o banco "astra_legacy" (uma vez só)
npm run dev                 # API em http://localhost:3000 (reinicia ao salvar)
```

A tabela `scores` é criada sozinha quando a API inicia.

Para testar as rotas pelo PowerShell, com a API rodando:

```powershell
Invoke-RestMethod http://localhost:3000/health
Invoke-RestMethod -Method Post http://localhost:3000/scores -ContentType "application/json" -Body '{"name":"Astra","timeMs":245300,"defeated":7}'
Invoke-RestMethod http://localhost:3000/scores/top
```

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | API com reinício automático ao salvar |
| `npm start` | API normal (é o que o servidor de hospedagem roda) |
| `npm run db:create` | Cria o banco no MySQL, se não existir |
| `npm test` | Testes automatizados (Vitest + Supertest; não precisam de MySQL) |

## Estrutura

```
api/
├── src/
│   ├── server.js                      conecta no MySQL, cria a tabela e inicia
│   ├── app.js                         rotas do Express (recebe o repositório pronto)
│   ├── config.js                      variáveis de ambiente (.env)
│   ├── db.js                          conexão do Sequelize
│   ├── validation.js                  validação do que chega do jogo
│   ├── models/Score.js                tabela "scores"
│   └── repositories/scoreRepository.js  consultas do placar
├── scripts/createDatabase.js          npm run db:create
└── test/                              testes (com um placar em memória no lugar do MySQL)
```

As rotas recebem o repositório de fora: em produção é o do Sequelize; nos
testes, um em memória. Assim os testes rodam rápido e sem banco.
