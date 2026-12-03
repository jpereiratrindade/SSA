# Aceitação — metadados e ajustes visuais / 2026-12-03

Marco retomado do registro work-in-progress-metadata.md. Perfil 0.1.0-dev.
SSA: main, implementação 9714de94e494bf9ba4b62fd62ddfbb6712917a1a.
CI final em evidence/metadata/ci.json; este fechamento é commit documental.
SSA-K: branch feat/transcript-metadata, SHA em contracts/compatibility.json.
Studio: baseline 59c1cf674b322f4ff2bc2abad8edbbf518743877, sem alterações nesta etapa.

SSA entrega formulário de título, projeto, participantes declarados, local,
etiquetas e notas, títulos no acervo, ícones SVG locais e margens menores.
Domínio fica exclusivamente no SSA-K via REST autenticada. Kernel persiste
registro independente de v0/revisões, com ACL, limites UTF-8 e base_version.
ADRs SSA-005 e SSA-K-001 documentam contrato e política de export/backup.
Originais e cinco exports não recebem campos descritivos nem mudam de digest.

| Critério desta etapa | Estado | Evidência |
|---|---|---|
| Metadados reais/ACL/limites/concorrência | pass | real-kernel.json, contrato REST real; 200 + 409 |
| Formulário, título, duas abas e rascunho | pass | browser.json; Chromium real, CPU ASR |
| Original/exports/integridade | pass | comparação v0, cinco digests e verify intact |
| Reinício, backup/restauração e exclusão | pass | real-kernel.json, instâncias descartáveis |
| Release/sanitizers, segurança e JS locais | pass | CTest 3/3 em ambos perfis/repos; quatro testes JS |
| CPU/CLI/MCP kernel | pass | smoke real do kernel, stdio e HTTP |
| CI remoto/pacote | pass | release/sanitizers verdes nos dois repos; pacote baixado e conferido |
| Atualização da demo instalada | blocked | preservada; requer janela sem jobs e backup |
| F2/player, F3/Studio e identificação humana | blocked | fora deste incremento; lacunas anteriores preservadas |

Reprodução, a partir de SSA (modelos/fixtures preparados explicitamente):

```bash
cmake --build --preset release --parallel 2
ctest --preset release --output-on-failure
cmake --build --preset sanitizers --parallel 2
ctest --preset sanitizers --output-on-failure
npm run check
npm test
SSAK_ROOT="$PWD/../SSA-K" \
SSAK_MODEL="$PWD/../SSA-K/local/cpu-model" \
SSAK_PYTHON="$PWD/../SSA-K/.venv/bin/python" \
SSA_FIXTURES="$PWD/../SSA-K/local/fixtures" \
SSA_CHROMIUM=/var/home/jpereiratrindade/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome \
unshare --user --map-root-user --net sh -c \
  'ip link set lo up && python3 tests/real_kernel.py'
# Em SSA-K:
cmake --build --preset release --parallel 2
ctest --preset release --output-on-failure
cmake --build --preset sanitizers --parallel 2
ctest --preset sanitizers --output-on-failure
SSAK_CI_SKIP_PREPARE_FIXTURES=1 SSAK_CI_MODEL_PATH="$PWD/local/cpu-model" \
SSAK_CI_EVIDENCE_PATH=/tmp/ssak-metadata-smoke.json .venv/bin/python scripts/ci_smoke.py
```

Harness instala ambos os produtos em prefixos temporários e encerra somente
seus processos. Fixtures públicas CML-TTS ground_truth pt-0/pt-1 (CC BY 4.0)
conferidas por SHA-256, finalidade ASR, sem consentimento biométrico presumido.
Vídeo derivado com áudio JFK testa offset/ausência de áudio, sem alegar player.
Sem requisições externas no browser e namespace offline com somente loopback.
Nenhuma mídia, segredo, modelo ou transcrito privado é publicado.

Uma regressão adicionada inicialmente falhou ao clicar num painel recolhido;
teste corrigido para expandir painel antes da ação e executado novamente.
Correção funcional preserva rascunho de metadados ao salvar revisão de texto.
Limites e política de rollback em operations.md: manter kernel novo ao voltar
UI; rollback de kernel exige validação própria. Demo 8792 e seus jobs/acervo
preservados. Próximo passo operacional: backup via kernel, janela sem jobs,
atualização coordenada e smoke; nenhuma autorização para alterar produção foi
inferida. Critérios A01–A18 anteriores não são reclassificados por esta etapa.

CI final SSA: [47092822496](https://github.com/jpereiratrindade/SSA/actions/runs/47092822496),
SSA-K: [47092523483](https://github.com/jpereiratrindade/SSA-K/actions/runs/47092523483).
Kernel publicado em [PR #4](https://github.com/jpereiratrindade/SSA-K/pull/4), sem merge
em main. SSA fixa 6db2d4bb76563e911ba575245b7dd999cee09679, contrato e digest atualizados.
[Ensaio local](evidence/metadata/real-kernel.json),
[browser local](evidence/metadata/browser.json),
[ensaio remoto](evidence/metadata/ci-real-kernel.json),
[browser remoto](evidence/metadata/ci-browser.json),
[pacote](evidence/metadata/package.json),
[desktop](evidence/metadata/metadata-desktop.png).
Pacote SHA-256 cea739853278ccc5733f8a5b130b8b9b1d259168a606eaa5777ed9868b87ac6c;
checksum de distribuição, todos os assets e pin de compatibilidade conferidos.
Chromium remoto 158.0.8127.88, local 153.0.8010.12. Árvore de implementação limpa
após publicação; nenhum serviço ativo foi atualizado.

Plano de atualização da demo: identificar instâncias/versões e consultar jobs
pela REST autorizada; aguardar ausência de queued/running/cancelling; produzir
backup pela API administrativa e registrar versões/digests; preparar pacotes em
prefixo novo; somente em janela autorizada trocar kernel/host e verificar login,
acervo, metadados, exportação e integridade. Preservar prefixo anterior e backup.
Falha de sessão/ACL/digest exige retorno do host anterior mantendo kernel novo;
retorno do kernel somente com restauração validada em cópia isolada. Nada desta
sequência operacional foi executado sobre a demo ativa nesta retomada.
