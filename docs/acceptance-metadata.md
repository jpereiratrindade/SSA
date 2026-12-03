# Aceitação — metadados e ajustes visuais / 2026-12-03

Marco retomado do registro work-in-progress-metadata.md. Perfil 0.1.0-dev.
SSA: main, implementação identificada pelo commit que adiciona este relatório;
SHA final e CI registrados em evidence/metadata/ci.json após publicação.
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
| CI remoto/pacote | blocked | aguardando execuções desta publicação |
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
