# Relatório de aceitação — F1 / 2026-12-02

**Fatia F1 implementada e validada localmente no perfil mono-operador.** Este é
o marco intermediário independente; player e seção no Studio ainda não estão
implementados. A versão permanece `0.1.0-dev`. CI final: **pass**, release e sanitizers verdes, com inferência CPU e browser reais.

SSA de implementação e teste: `043458719a0ca9ac4dff2c09abeb8b358fc7d125`.
SSA-K: `c3ee6056743abe0a480c94e5cea6b8781c1e75b6`.
Studio: `59c1cf674b322f4ff2bc2abad8edbbf518743877`.
Branches: main nos três projetos. Kernel e Studio limpos e sem commits novos.
SSA com commits publicados; o relatório e a evidência remota são acrescentados
em commit documental posterior ao SHA testado. Nenhum serviço de produção foi
parado, reconfigurado ou ativado. Relatório anterior: [F0](acceptance-f0.md).

## Mudanças por repositório e contratos

SSA entrega host C++26, UI HTML/CSS/ES modules local, cliente REST único validado,
configuração por arquivo, sessão HttpOnly/SameSite, CSRF, Host/Origin exatos e
proxy com allowlist. Upload usa spool temporário anônimo e blocos de 64 KiB,
limitado a 50 MiB, sem retenção no SSA. O token de proprietário fica no servidor.
Não há código de ASR, diarizador, exportador ou persistência de domínio copiado.

Operações reais: upload áudio/vídeo, idioma/faixa e diarização quando disponível;
submissão idempotente, jobs paginados, fases reais, cancelamento/retry, acervo,
leitura integral, versões, revisão com base_version e 409, integridade e cinco
exportações verificadas pelo digest. Rascunhos e CSRF ficam em memória; nenhum
conteúdo ou credencial vai a localStorage/IndexedDB. Reinício do host exige novo
login; jobs permanecem no kernel. Perfil de modelo/dispositivo é somente leitura.

O teste descobriu e corrigiu o seletor de versão ao recusar descarte: ele agora
preserva tanto rascunho como versão selecionada. O teste navegador cobre esse
caso, além da concorrência entre abas e da leitura real de v0 e v1.

SSA-K recebeu somente as issues [#1 — mídia/Range](https://github.com/jpereiratrindade/SSA-K/issues/1)
e [#2 — build SHA/contrato](https://github.com/jpereiratrindade/SSA-K/issues/2).
Nenhuma necessidade F1 exigiu alteração de domínio. Implementações dessas issues
ficam para branches/commits independentes no kernel, com contratos e regressões.
Studio não foi modificado; F3 usará o mesmo pacote, sem copiar web/.

Rotas utilizadas: GET health/doctor/capabilities, POST media, POST/GET jobs,
GET jobs/{id}, POST cancel/retry, GET transcripts e transcripts/{id}?version,
POST reviews, GET verify/export. Submissão retorna 202; retry retorna 200 conforme
OpenAPI. Exportação é envelope de conteúdo UTF-8, versão, digest e avisos.
[Contrato e matriz](contracts.md), [ADR-001](adr/001-boundaries.md),
[ADR-002](adr/002-session.md), [ADR-003](adr/003-studio-bundle.md),
[ADR-004](adr/004-compatibility.md).

## Ambiente, mídia e autorização

Fedora 44, GCC/libstdc++ 16.2.1, CMake 4.3.0, OpenSSL 3.5.9, Node 24.19.0,
Python 3.14.10, Chromium 153.0.8010.12. Inferência CPU/int8/2 threads com modelo
CTranslate2 local preparado explicitamente. SHA dos pesos, tamanho do binário e
hash do bundle em [environment.json](evidence/environment.json). Binário nativo:
845112 bytes; dependências de sistema e modelos não estão embutidos.

PT-BR: CML-TTS ground_truth pt-0.wav e pt-1.wav, Frederico Oliveira et al.,
CEIA/UFG, CC BY 4.0. Procedência no script de preparação fixado do kernel:
`audios_demo/portuguese/4067/4067_3313_000002_ground_truth.wav` e
`4067_3313_000033_ground_truth.wav`, repositório público freds0/CML-TTS-Dataset.
Hashes de ambos são conferidos pelo harness antes da execução. Finalidade
exclusiva ASR, sem consentimento presumido para identificação vocal humana.

Vídeo auxiliar: contêiner gerado com áudio público real JFK e offset de áudio;
valida ingestão/extração, não comprova filmagem real ou player. Sem áudio é
recusado explicitamente. Nenhum modelo ou arquivo de mídia foi versionado.
Capturas contêm apenas o texto da fixture pública licenciada.

O ensaio completo também passou em namespace de rede que contém apenas `lo`,
sem rota externa, com o Studio inacessível. Não foi alterada a rede do operador.
[Interfaces](evidence/offline-network.json), [rotas vazias](evidence/offline-routes.json).
Browser exigiu zero pedidos externos e zero erros JS. O CI prepara dependências,
modelo tiny em revisão fixa e fixtures explicitamente antes do teste offline.

## Comandos exatos e evidências

```bash
cmake --preset release
cmake --build --preset release --parallel 2
ctest --preset release --output-on-failure
npm ci
npm run check
npm test
cmake --preset sanitizers
cmake --build --preset sanitizers --parallel 2
ctest --preset sanitizers --output-on-failure
cmake --install build/release --prefix "$PWD/local/install"
SSAK_ROOT="$PWD/../SSA-K" \
SSAK_MODEL="$PWD/../SSA-K/local/cpu-model" \
SSAK_PYTHON="$PWD/../SSA-K/.venv/bin/python" \
SSA_FIXTURES="$PWD/../SSA-K/local/fixtures" \
SSA_CHROMIUM=/var/home/jpereiratrindade/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome \
unshare --user --map-root-user --net sh -c \
  'ip link set lo up && python3 tests/real_kernel.py'
python3 scripts/demo.py --kernel-root ../SSA-K \
  --model ../SSA-K/local/cpu-model --python ../SSA-K/.venv/bin/python
# Encerre somente a demonstração com Ctrl+C antes do teste de rollback:
gh run download 46954118704 --name ssa-linux-dev --dir local/previous-download
(cd local/previous-download && sha256sum -c ssa-linux-dev.tar.gz.sha256)
mkdir -p local/previous-package
tar -xzf local/previous-download/ssa-linux-dev.tar.gz -C local/previous-package
python3 tests/package_recovery.py \
  --old-prefix local/previous-package/package --new-prefix local/install \
  --kernel-prefix local/demo/kernel --kernel-config local/demo/kernel.json \
  --host-config local/demo/ssa.json --evidence local/evidence/package-recovery.json
```

O harness instala SSA e kernel em prefixos temporários e usa acervo próprio.
O launcher foi exercitado com browser real e mantém a demonstração em local/demo;
seus processos foram encerrados, sem ativação de serviço. A demonstração pode ser
reaberta pelo comando acima em http://127.0.0.1:8790, com código no arquivo privado
local/demo/access-code. Configuração detalhada em [operations.md](operations.md).

[CTest release](evidence/ctest-release.log), [sanitizers](evidence/sanitizers.log),
[kernel real](evidence/real-kernel.json), [browser](evidence/browser.json),
[captura desktop](evidence/standalone-desktop.png),
[captura móvel](evidence/standalone-mobile.png),
[rollback do pacote real](evidence/package-recovery.json).

O rollback usou artefato de CI `82139eb`, checksum
`a2ebca18213c89ee89b4639af7b2fa109b78ce886f219283844e02df33310aaa` conferido.
A sequência atual → anterior → atual preservou ID, revisão v1, digest de exportação
e integridade. É rollback do host SSA; não houve migração ou rollback do kernel.

CI de implementação anterior:
[82139eb verde](https://github.com/jpereiratrindade/SSA/actions/runs/46954118704),
[aa7dbf9 verde](https://github.com/jpereiratrindade/SSA/actions/runs/46954873778).
CI final do SHA acima:
[0434587](https://github.com/jpereiratrindade/SSA/actions/runs/46955899147).
O bootstrap teve falha de packaging registrada no relatório F0 e corrigida no
commit de implementação. CI publica pacote instalável, checksums e evidências;
commits somente documentais não repetem a suíte.
Resultado remoto em [ci-final.json](evidence/ci-final.json), execução real em
[ci-real-kernel.json](evidence/ci-real-kernel.json) e verificação do pacote em
[final-package.json](evidence/final-package.json). O pacote final tem SHA-256
`146db2165d5bedc347c5c4a74b948dc755d69b128b661a258a8d43d61b280b9a`;
todos os arquivos web correspondem ao manifesto. Browser remoto Chromium
158.0.8127.88; CPU tiny preparado explicitamente no CI, revisão fixada no script.

## Critérios de aceitação do documento fundador

`blocked` indica que o critério completo não está homologado neste marco.
As partes verificadas são descritas sem transformar aprovação parcial em total.

| ID | Estado | Evidência e limite |
|---|---|---|
| A01 | pass | Instalação isolada, kernel real e browser no namespace sem rede externa/Studio; assets locais |
| A02 | pass | OpenAPI/SHA fixados, incompatibilidade rejeitada em unidade, inspeção sem ligação/acesso ao domínio privado |
| A03 | pass | Upload PT-BR pelo browser, job próprio CPU completed, acervo e digest; browser.json e real-kernel.json |
| A04 | blocked | Ingestão de vídeo derivado com áudio real, offset 1936 ms e NO_AUDIO passam; filmagem real pelo SSA ainda não homologada |
| A05 | pass | Jobs reais, idempotência e conflito, cancel/retry, novo login e recuperação após reiniciar SSA, erro MODEL_UNAVAILABLE 503 |
| A06 | pass | v0 conferida como objeto JSON idêntico antes/depois, v1 real, duas abas/409, rascunho preservado/comparação e descarte recusado |
| A07 | pass | TXT/JSON/SRT/VTT/handoff do kernel baixados pelo browser, versão v1 e SHA-256 conferidos, avisos visíveis, verify intact |
| A08 | blocked | GET de mídia/Range ausente no contrato; SSA-K #1; nenhum player simulado |
| A09 | blocked | Perfil de teste não instala diarização; opção desabilitada conforme capabilities; nenhuma identidade humana reconhecida |
| A10 | blocked | Mesmo bundle identificado por hash, mas seção Studio pertence a F3 |
| A11 | blocked | Isolamento Alice/Bob passa entre dois hosts SSA; acervo em seção Studio ainda não existe |
| A12 | pass | Sessão/CSRF/Host/Origin/traversal/allowlist, credencial insegura/symlink, sessão cruzada e ACL testados; token não entregue ao browser |
| A13 | blocked | Checkouts/serviços existentes preservados e CLI/REST da instância isolada compatíveis; smoke completo do Studio antes/depois/desabilitado e MCP de integração ficam para F3 |
| A14 | pass | Prefixos limpos, demo reinstalável, reinício sem perda de jobs, rollback com pacote CI real e leitura/versão/digest preservados |
| A15 | pass | Browser real, foco/labels/layout responsivo, release/sanitizers locais e remotos verdes; pacote final baixado e conferido |
| A16 | blocked | Nenhuma execução GPU SSA de ponta a ponta neste marco |
| A17 | blocked | Identificação humana não habilitada; autorização/avaliação e A04 do kernel continuam pendentes |
| A18 | blocked | Sem anotação WER/CER/DER e sem validação RRS-W neste marco; handoff exportado não equivale a pesquisa homologada |

A verificação de acessibilidade cobre rótulos, foco por teclado e ausência de
transbordamento móvel; não é auditoria completa WCAG. Os testes unitários do
cliente usam respostas controladas apenas para falhas/contrato; toda evidência
de integração, ASR, revisão e exportação deste relatório usa o kernel real.

## Limitações, decisões e próximo incremento

F1 é mono-operador local. Duas sessões neste host têm o mesmo proprietário;
proprietários diferentes exigem hosts/configurações distintos, validados no
harness. Sem LAN, TLS remoto, framing ou integração Studio homologada. Modelo,
precisão e threads são globais/read-only; limites de 50 MiB/1 h permanecem.
Sem player, waveform, reconhecimento humano validado, modelos residentes ou
promessa de acurácia científica. SHA do kernel não é verificável em runtime
apenas pela string 0.1.0-dev; build fixado e contrato são requisito de instalação.

Licença do código original SSA aguarda decisão do mantenedor; dependências
preservam licenças e avisos no pacote. Não foram escolhidas políticas
institucionais de retenção, autorização LAN ou consentimento biométrico pelo
operador. Nenhuma dessas decisões foi presumida para habilitar recursos.

Próximo incremento: SSA-K #1 em branch independente, com metadados/ACL/Range,
testes 206/416/seek e compatibilidade; então F2/player e vídeo de câmera real.
F3 montará o mesmo artefato autenticado em branch isolada do Studio, com smoke
de regressão e rollback. Condição de rollback: falha de sessão, integridade ou
contrato exige voltar ao pacote SSA anterior; o acervo permanece no kernel.
