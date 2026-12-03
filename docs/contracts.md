# Matriz F0 — contratos e capacidades

Baseline completo em contracts/compatibility.json. Rotas confirmadas no OpenAPI,
interfaces/rest/main.cpp, src/core.cpp e testes do kernel. Mesmo formato
health/doctor/capabilities: versão, readiness, asr, limites e diarização disponível.

| Uso F1 | Contrato | Estado |
|---|---|---|
| Diagnóstico | GET health/doctor/capabilities | existente, read-only |
| Upload | POST media octet-stream, X-Filename | existente, máximo 50 MiB/1 h |
| Nova execução | POST jobs, Idempotency-Key | existente, 202 |
| Acompanhamento | GET jobs, jobs/{id}; POST cancel/retry | existente, paginação |
| Leitura | GET transcripts e transcripts/{id}?version | existente, 0 original, -1 atual |
| Revisão | POST transcripts/{id}/reviews | existente, base_version, 409 |
| Exportar/verificar | GET export?format&version, verify | existente, envelope UTF-8/digest |
| Reprodução | GET mídia/metadados/Range | ausente, bloqueador F2 |
| Perfil por job/build SHA | capabilities | global apenas; SHA runtime ausente |
| Seção Studio | host autenticado + mesmo bundle | F3, sem mudanças em produção |

Nenhuma lacuna exige incremento SSA-K para completar F1. O plano F2 requer issue,
branch independente, contrato, testes ACL/Range/seek e compatibilidade CLI/MCP antes
de pin novo; não há alteração antecipada no kernel.

Lacuna de mídia registrada em [SSA-K #1](https://github.com/jpereiratrindade/SSA-K/issues/1).
SHA/build em capabilities registrado em [SSA-K #2](https://github.com/jpereiratrindade/SSA-K/issues/2);
nenhuma mudança de domínio foi necessária neste marco.

Acervo e jobs com nome/duração: [SSA-K #3](https://github.com/jpereiratrindade/SSA-K/issues/3).
O contrato atual lista IDs/data/digest; o SSA consulta transcritos pela REST para
obter metadados humanos, com deduplicação e cache de até 100 resumos em memória.
Jobs pendentes sem nome conhecido nesta sessão mostram a data de envio; o kernel
precisa expor resumos de mídia para recuperar seus nomes antes da conclusão.

## Incremento de metadados — 2026-12-03

Baseline passa à branch SSA-K `feat/transcript-metadata`, SHA completo no manifesto.
GET/POST transcripts/{id}/metadata usa ssak.transcript-metadata/1, fields completos
e base_version; escrita concorrente retorna METADATA_CONFLICT 409. Capability
transcript_metadata indica suporte. GET transcripts passa a incluir source
(filename/duration_ms) e metadata nullable. Sem alteração dos exports ou v0.
ADR-005 e operations.md detalham limites, backup, exclusão e rollback. Os itens
anteriores descrevem F1; este incremento adiciona contexto e resumos ao acervo,
mas nomes de jobs pendentes e GET mídia/Range seguem pendentes.
