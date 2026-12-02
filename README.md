# SSA — Sister-Studio Audio

Aplicação local independente que consome exclusivamente a REST autenticada do
SSA-K. F0/F1 em desenvolvimento; bancada audiovisual e integração Studio são
marcos posteriores. Simples, leve. Sempre pronto. Sempre incompleto!

Diretiva: [documento fundador](docs/founding.md). Contrato fixado em
[compatibility.json](contracts/compatibility.json). Não há processamento ASR,
banco de domínio nem acesso ao armazenamento privado do kernel neste projeto.

Compilação C++26: `cmake --preset release`, `cmake --build --preset release`,
`ctest --preset release --output-on-failure`. Dependências: GCC 16, CMake 3.30+,
Ninja, OpenSSL 3, nlohmann/json 3.12.0 e Python 3 para testes.

A licença do código original aguarda decisão do mantenedor; não se presume
relicenciamento do Studio. Dependências têm licenças em THIRD_PARTY_NOTICES.md.

A fatia F1 oferece upload real, idioma/faixa e diarização conforme capabilities,
jobs com polling/cancelamento/retry, acervo paginado, leitura integral, revisão
versionada com conflito e TXT/JSON/SRT/VTT/handoff com digest verificado.
Host nativo restrito a loopback com sessão e CSRF; token do kernel fica no servidor.
[Instalação, execução e teste real](docs/operations.md),
[ADRs](docs/adr/001-boundaries.md), [matriz de contratos](docs/contracts.md).
Player/Range e seção Studio aguardam F2/F3; não são recursos implementados.

Relatórios de aceitação: [F0](docs/acceptance-f0.md) e [F1](docs/acceptance-report.md),
com comandos reproduzíveis, SHAs, CI e evidências sanitizadas.

Ajuste de leitura e identidade visual: [relatório de aceitação](docs/acceptance-reading-ui.md).

Navegação por seções independentes: [relatório de aceitação](docs/acceptance-sections.md).
