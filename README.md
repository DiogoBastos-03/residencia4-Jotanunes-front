# Painel Interno — Gestão Documental de Fornecedores

Painel usado pela equipe da JotaNunes para cadastrar fornecedores, parametrizar
exigências documentais, acompanhar pendências e analisar os documentos enviados
pelos fornecedores.

Squad 80 — Residência em Software & IA, Porto Digital + Universidade Tiradentes.

## Stack

React 19 · TypeScript (strict) · Vite 8 · Tailwind CSS 4 · React Router 7 ·
TanStack Query 5 · zod 4 · MSW 2 · Heroicons · date-fns · Geist Sans/Mono

## Rodar

Requisitos: Node 20 ou superior.

```bash
npm install
cp .env.example .env.local
npm run dev            # http://localhost:5173
```

Outros comandos:

```bash
npm run typecheck      # tsc -b --noEmit
npm run build          # tsc -b && vite build
npm run preview        # serve o build
```

## Variáveis de ambiente

| Variável | Obrigatória | Valor | O que faz |
|---|---|---|---|
| `VITE_API_URL` | sim | URL base da API interna | Origem das chamadas. Em produção: `https://residenciaiv-api-interna-latest.onrender.com` |
| `VITE_API_MOCK` | sim | `true` ou `false` | `true` liga o MSW: o aplicativo faz a chamada HTTP normal e o mock responde no nível de rede. `false` vai na API real. |
| `API_PROXY_ALVO` | não | URL da API | Só em desenvolvimento. Faz o dev server do Vite repassar `/api` e `/health`, evitando CORS ao apontar para a API remota. |

O arquivo `.env.example` traz as três comentadas, com o caso de uso de cada uma.

Não existe ramificação de ambiente no código da aplicação. O aplicativo sempre
faz chamada real; quem decide se responde a API ou o mock é o MSW, ligado pela
variável.

## Estrutura

```text
src/
├── app/        bootstrap, router, layout, tokens de design (styles/theme.css)
├── pages/      uma pasta por rota, só composição
├── features/   blocos de interface com comportamento, por domínio
├── entities/   o domínio: schema.ts (zod), mapper.ts, model.ts, api.ts, consultas.ts
├── shared/     ui, lib, strings, api, config
└── mocks/      handlers do MSW
```

Todo hook de leitura devolve `{ data, isLoading, error, refetch }`. Todo valor
visual nasce em `src/app/styles/theme.css` — componente não usa cor crua.

As regras que a equipe aplica ao gerar ou alterar código estão em `prompts/`.

## Rota de diagnóstico

`/_api` lista as chamadas que a aplicação fez, com status e corpo cru da resposta.
Serve para conferir rapidamente se a API está respondendo e em que formato.

## Implantação

Vercel, projeto `jotanunes-painel-interno`.

- `main` → produção
- `dev` → preview

`vercel.json` já traz o rewrite de SPA (toda rota cai em `index.html`).

As variáveis `VITE_*` são lidas **no momento do build**: mudar o valor na Vercel
exige um redeploy para fazer efeito. Na Vercel elas devem ser do tipo **Config**,
não Secret — variável `VITE_` vai para o pacote do navegador e o tipo Secret
dispara um aviso de exposição.

## API

A API interna é um projeto separado (`residenciaIV-api-interna`). As rotas são a
fonte de verdade da integração: valem os atributos `[Route]` dos controllers, não
documento de contrato. Em desenvolvimento, o Swagger está em `/swagger`; em
produção ele é desligado, e `/health` responde se o serviço está no ar.
