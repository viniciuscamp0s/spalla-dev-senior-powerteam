# Referências por domínio fixadas da Cloudflare

Cópia fixada, sem alteração, de 8 arquivos de `skills/security-audit/` do repositório
[`cloudflare/security-audit-skill`](https://github.com/cloudflare/security-audit-skill) (licença MIT, arquivo
`LICENSE` ao lado), commit `c1c8a8c1471069fb0e188eeaff69b8e8db6564a8` (14/09/2026).

Uso: só na varredura ampla da skill `checagem-de-seguranca`, e só o arquivo do domínio que o sistema tem.
Nunca carregar no início da sessão.

| Arquivo | Quando ler |
|---|---|
| `AI-AND-LLM.md` | O sistema tem IA com ferramenta, memória, MCP ou subagente (agente de atendimento, assistente que age, sessão autônoma) |
| `SUPPLY-CHAIN-AND-RELEASE.md` | Repositório público, CI, imagem Docker, publicação de pacote |
| `DATA-ISOLATION-AND-LIFECYCLE.md` | Várias orgs no mesmo banco (sistema multiempresa), exportação, exclusão |
| `RESOURCE-EXHAUSTION-AND-AVAILABILITY.md` | Rota que gasta IA, mensagem paga ou pagamento; fila; cota |
| `WEB-PROTOCOL-AND-AUTH.md` | Login, sessão, convite, OAuth, chave de API |
| `CLIENT-SIDE.md` | Página com dado de terceiro, `postMessage`, service worker |
| `CLOUD-AND-DEPLOYMENT.md` | VPS, painel de deploy, proxy reverso, container, segredo em runtime |
| `PROTOCOLS-RPC-AND-MESSAGING.md` | Webhook (WhatsApp, Meta, pagamento), fila, reenvio e ordem de mensagens |

Onde divergimos: o texto deles fala em sandbox e artefatos do modo de auditoria completa, que não adotamos. Vale o
conteúdo das classes de ataque e as regras de validação; a forma de entregar é a do `SKILL.md` (porteira, severidade
e tabela do passo 3).
