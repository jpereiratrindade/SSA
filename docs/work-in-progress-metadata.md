# Ponto de retomada — 2026-12-02

Registro histórico. Retomado em 2026-12-03; resultado atual em
[acceptance-metadata.md](acceptance-metadata.md).

Trabalho interrompido a pedido do usuário para continuar amanhã.
A versão instalada em 8792 e o kernel da demonstração não foram atualizados.
Nenhum commit ou push desta etapa foi realizado. As alterações estão no disco.

SSA (main): ícones SVG para navegação e princípios (folha, confirmação e ciclo
aberto), redução de margens/cabeçalhos e formulário de informações por transcrição:
título, projeto, participantes declarados, local, etiquetas e notas.
O formulário consome REST do kernel, sem persistência de domínio no SSA.

SSA-K (branch `feat/transcript-metadata`, criada a partir de c3ee605):
GET/POST `/v1/transcripts/{id}/metadata`, controle por proprietário e versão,
validação de limites UTF-8, registro separado do original, dependência e limpeza
na exclusão. Listagem de transcritos inclui resumo de origem e metadados.
Contrato OpenAPI ampliado. Nenhuma migração de schema SQLite proposta.

Validação parcial: builds release dos dois repositórios, CTest release dos dois,
`npm run check` e quatro testes JS passaram. A integração com mídia real foi
iniciada e interrompida no teste de navegador para encerrar o dia; não constitui
aceitação desta etapa. Os processos de teste são isolados e descartáveis.
Logs locais: /tmp/ssa-metadata-real.log, /tmp/ssa-k-metadata-build.log,
/tmp/ssa-k-metadata-ctest.log, /tmp/ssa-metadata-build.log.
Não publicar local/evidence como evidência atual antes de execução completa.

Retomada:

- Revisar alterações dos dois repositórios e regressões de metadados.
- Concluir teste real/browser, incluindo conflitos, limites, preservação do
  original/exportações, reinício do kernel isolado e limpeza na exclusão.
- Documentar contrato e tratamento dos metadados no backup/exportação/retomada.
- Fazer commit SSA-K separado, publicar branch e fixar o novo SHA no consumidor
  (compatibility.json, snapshot OpenAPI/digest, scripts CI/demo e testes).
- Rodar novamente com SHA fixado, finalizar evidências e relatório de aceitação.
- Publicar commits e conferir CI antes de atualizar a demonstração.
- Planejar atualização do kernel de demonstração preservando acervo e trabalhos;
  não reiniciar serviços ou interromper jobs ativos para atualizar somente UI.

Não considerar F2/F3, player, identificação vocal ou metadados desta etapa como
homologados. Preservar a versão funcional atual durante a retomada.
