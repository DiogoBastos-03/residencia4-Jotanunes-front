# Prompt de sistema — arquitetura do front

Aplicar em toda geração ou alteração de código neste repositório.

## Camadas

```text
src/
├── app/          # bootstrap, router, layout, estilos e tokens
├── pages/        # uma pasta por rota, só composição
├── features/     # blocos de interface com comportamento, por domínio
├── entities/     # o domínio: um diretório por entidade
│   └── <nome>/
│       ├── schema.ts     # schema zod da resposta da API
│       ├── mapper.ts     # resposta validada -> modelo da aplicação
│       ├── model.ts      # os tipos que a interface usa
│       ├── api.ts        # as chamadas
│       └── consultas.ts  # os hooks de leitura
├── shared/       # ui, lib, strings, api, config — sem regra de negócio
└── mocks/        # handlers MSW
```

Regras:

- `pages/` não contém lógica: compõe features. Nada de `fetch` em página.
- `features/` não fala com a rede direto: usa os hooks de `entities/*/consultas.ts`.
- `shared/` não importa de `features/` nem de `entities/`. A dependência é de fora para dentro.
- Texto visível ao usuário fica em `shared/strings`, nunca cravado no componente.

## Contrato dos hooks

Todo hook de leitura devolve exatamente a mesma forma, que é a do TanStack Query:

```ts
{ data, isLoading, error, refetch }
```

Nenhum componente deve precisar saber se o dado veio da API ou do mock.

## Tokens de design

Todo valor visual nasce em `src/app/styles/theme.css`. Componente nunca escreve
cor, raio, sombra ou tamanho de texto cru — usa o token.

- `--color-primary` (`#d60001`) é **identidade, não ação**: logo, item ativo do
  menu, contador da fila. Em nenhum outro lugar.
- Ação é grafite: `--color-action` e suas variações (botão primário, foco,
  controle marcado, progresso).
- `--color-destructive` só no botão que confirma uma ação destrutiva.
- Status sempre em par texto/fundo (`--color-ok` com `--color-ok-bg`, e assim por diante).

## TypeScript

`strict` ligado. Sem `any`, sem `as` para calar o compilador, sem `@ts-ignore`.
`npm run typecheck` tem de passar antes do commit.
