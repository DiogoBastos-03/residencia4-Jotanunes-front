# Prompt de veracidade — só dados reais

Regra que vale para qualquer tela deste painel.

**A interface mostra apenas o que a API devolve.**

- Campo que a API não devolve não aparece na tela. Não aparece vazio, não aparece
  com traço, não aparece com valor de exemplo.
- Funcionalidade que o back não suporta é **removida** da interface — não fica
  desabilitada, não fica com aviso "em breve", não fica com botão que não faz nada.
- Contador, total e resumo só existem se houver endpoint que os forneça. Número
  calculado no front a partir de uma página de resultados é número errado.
- Filtro só existe se a API aceitar o parâmetro.

Por quê: tela com campo falso cria expectativa no cliente e vira retrabalho na
demonstração. Tela menor e verdadeira é melhor do que tela completa e mentirosa.

Quando o back passar a suportar algo, o campo volta — com o schema `zod`
correspondente e o teste da chamada feito antes.
