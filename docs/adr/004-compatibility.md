# ADR-004 — Compatibilidade e lacunas

Aceito em 2026-12-02. Baseline SSA-K c3ee605, versão 0.1.0-dev e schema
ssak.transcript/1.0. OpenAPI original fixado com digest. Cliente verifica saúde,
estrutura de capacidades, paginação e schema; incompatibilidade impede escrita.
Versão textual dev não atesta SHA em runtime: operador deve instalar baseline
fixado; exposição de build SHA será proposta ao kernel. Revisões usam base_version,
409 não é repetido automaticamente. Export usa envelope e bytes UTF-8 verificados.

F2 bloqueada por ausência de GET mídia/metadados/Range. Incremento futuro SSA-K
em branch própria: GET /v1/media/{id} e /content (nomes sujeitos a contrato), ACL
por proprietário, MIME/tamanho/digest sem caminhos, 206/416, seek e integridade.
Não é necessário modificar SSA-K para F1. Acervo lista somente ID/data/digest;
metadados são obtidos ao abrir o transcrito, sem inventar catálogo de mídias.
Perfil é global/read-only; sem configuração de modelo fictícia por job.
