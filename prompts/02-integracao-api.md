# Prompt de integração com a API interna

## Fonte de verdade

As rotas saem do **código-fonte da API**, nunca de documento de contrato.

1. Ler os atributos `[Route]`, `[HttpGet]`, `[HttpPost]`, `[HttpPatch]`,
   `[HttpPut]` e `[HttpDelete]` dos controllers em
   `residenciaIV-api-interna/src/modules/*/presentation/controllers/`.
2. Ler os DTOs de entrada e de saída desses endpoints.
3. Só então escrever a chamada.

Usar apenas rota que exista no código. Documento de contrato serve de apoio e
pode estar atrasado — já esteve, e o resultado foi 404 em todas as chamadas
geradas.

Observação: a rota embute o nome do módulo. É
`/api/v1/internal/workflow/workflows`, não `/api/v1/internal/workflows`.

## Validação

Toda resposta passa por um schema `zod` estrito antes de virar modelo da
aplicação. Schema frouxo esconde campo inventado; schema estrito quebra na hora e
mostra o erro.

Datas sem fuso (`2026-01-05T09:00:00`) devem ser tratadas como UTC no schema. O
JavaScript interpreta como hora local e desloca o valor.

## Mock

O aplicativo **sempre** faz chamada HTTP de verdade. Quando `VITE_API_MOCK=true`,
o MSW intercepta no nível de rede e responde. Não existe ramificação
`if (usarApi)` no código da aplicação — essa ramificação já existiu e foi
removida, porque espalhava a decisão de ambiente por toda a base.

Os handlers do mock respondem o mesmo formato do contrato real, erros incluídos.

## Erros

O cliente em `shared/api/client.ts` traduz a resposta de erro para `ApiError`. O
tempo limite é alto de propósito (65 s): no plano gratuito do Render a primeira
chamada após um período parado leva até cerca de um minuto.
