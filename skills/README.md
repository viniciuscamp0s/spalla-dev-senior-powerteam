# As nossas skills

Criadas por nós, em versão universal (sem nada do nosso negócio dentro). Instale copiando cada pasta para
`.claude/skills/` do seu projeto, ou `~/.claude/skills/` para valer em todos.

| Skill | Função | Como chamar |
|---|---|---|
| [`route`](route/SKILL.md) | Executar com outro modelo: o Claude planeja e revisa, o Codex (ou o Gemini) escreve o código | `/route "<tarefa>"` |
| [`execucao-enxuta`](execucao-enxuta/SKILL.md) | Executar: código mínimo só na fase de execução, sem cortar escopo | entra sozinha no prompt do executor da `route`; ou "implemente o plano com execução enxuta" |
| [`checagem-de-seguranca`](checagem-de-seguranca/SKILL.md) | Segurança: 20 riscos + infra, com varredor sem IA (`scripts/varrer.py`) | "checagem de segurança" no fim de toda implementação |
| [`diagnostico-de-bug`](diagnostico-de-bug/SKILL.md) | Depurar: comando vermelho antes da hipótese, repro mínimo, hipóteses ranqueadas, log marcado e limpeza | junto da `superpowers:systematic-debugging`, em bug difícil ou intermitente |
| [`analise-de-inovacao`](analise-de-inovacao/SKILL.md) | Orquestrar: método para avaliar repositório ou ferramenta nova e detector diário sem IA | link de repositório ou skill para avaliar |
| [`checkpoint-de-raciocinio`](checkpoint-de-raciocinio/SKILL.md) | Orquestrar: transforma um "sempre/nunca" em regra permanente no arquivo certo | `/checkpoint-de-raciocinio` ou "aprenda esse modo de pensar" |

As de terceiros (superpowers, plugins oficiais, impeccable e as demais) não são copiadas aqui: a instalação baixa
cada uma do repositório original. Lista, autores e licenças em [`../CREDITOS.md`](../CREDITOS.md); quando usar cada
uma em [`../docs/02-guia-das-habilidades.md`](../docs/02-guia-das-habilidades.md).
