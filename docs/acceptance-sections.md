# Aceitação — navegação por seções independentes / 2026-12-02

Marco: correção de navegação e organização da área principal sobre F1.
SSA: `0541c6e1dd846857a095350addfc95613ac5436f`, main publicada.
SSA-K: `c3ee6056743abe0a480c94e5cea6b8781c1e75b6`.
Studio: `59c1cf674b322f4ff2bc2abad8edbbf518743877`.
Kernel e Studio sem alterações de código. Resultado local **pass**;
CI remoto **pass**, release/sanitizers e fluxo CPU/browser real.

Os quatro destinos do menu são agora seções independentes do mesmo artefato:
`#/transcricao`, `#/nova`, `#/acervo` e `#/processamento`. Apenas uma seção fica
visível por vez. Menu ativo, breadcrumb, título e foco acompanham a navegação.
Acervo e Processamento ocupam a largura da área principal, com linhas de
informação e ações. A coluna lateral de utilidades foi removida.

Envio confirmado conduz a Processamento; “Ler transcrição” conduz à bancada.
Mudar de seção preserva o rascunho e os controles em memória. Abrir outro
transcrito mantém a confirmação de descarte existente. Histórico do navegador,
links diretos e os links antigos como `#processing-panel` são reconhecidos.
O texto completo continua sendo a leitura principal e a inspeção por segmentos
continua opcional e criada sob demanda.

Mudanças por repositório: somente HTML/CSS/JS e testes/evidência no SSA. Nenhuma
rota REST nova ou mudança de contrato; ADR-001–004 e fronteira de autoridade
permanecem. A leitura e os jobs continuam no SSA-K, independentemente da seção
visível. Não há framework, CDN, fonte remota ou persistência de conteúdo no
armazenamento do navegador. As lacunas SSA-K #1–#3 permanecem independentes.

Comandos executados:

```bash
npm run check
npm test
cmake --build --preset release --parallel 2
ctest --preset release --output-on-failure
SSAK_ROOT="$PWD/../SSA-K" \
SSAK_MODEL="$PWD/../SSA-K/local/cpu-model" \
SSAK_PYTHON="$PWD/../SSA-K/.venv/bin/python" \
SSA_FIXTURES="$PWD/../SSA-K/local/fixtures" \
SSA_CHROMIUM=/var/home/jpereiratrindade/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome \
python3 tests/real_kernel.py
cmake --install build/release --prefix "$PWD/local/sections-preview"
local/sections-preview/bin/ssa --config "$PWD/local/preview-config.json"
```

O harness usa kernel/acervo/prefixos temporários e fixture pública PT-BR real
CML-TTS ground_truth, CC BY 4.0, exclusivamente para ASR. Procedência e hashes
constam em [real-kernel.json](evidence/sections/real-kernel.json) e no relatório
F1. As capturas publicadas contêm somente essa fixture de teste.

O host de prévia criado pelo agente em 8792 foi recarregado com o novo pacote,
com conferência de PID/comando antes do encerramento. O kernel em execução
manteve o mesmo PID, configuração e acervo; o host 8790 não foi alterado.
HTML/CSS/JS servidos em 8792 foram comparados aos arquivos atuais, e o health
foi conferido com sessão autenticada. Login na prévia usa o mesmo código; a
sessão do host recarregado precisa ser aberta novamente. Não houve ativação de
units nem alteração de serviço do Studio.

| Critério do incremento | Estado | Evidência |
|---|---|---|
| Uma seção visível por vez e menu ativo | pass | browser real, contagem e aria-current |
| Acervo/Processamento em área principal ampla | pass | largura >80% do main em desktop; capturas |
| Links diretos, compatibilidade com links antigos e Voltar | pass | browser, rotas diretas e histórico |
| Preservação do rascunho entre seções | pass | valor editado conferido após sair/voltar |
| Navegação por teclado e layout móvel | pass | Tab/Enter no menu, nenhuma largura excedente em 390 px |
| Upload, job CPU, leitura e revisão/409 reais | pass | fluxo completo e duas abas contra SSA-K real |
| Original, exportações e integridade | pass | cinco downloads, digest e verify intact |
| Contrato/segurança/cliente | pass | CTest release e quatro testes JS |
| CI remoto do SHA | pass | release/sanitizers, CPU/browser reais e pacote baixado com checksums conferidos |

Evidências: [browser](evidence/sections/browser.json),
[Acervo desktop](evidence/sections/library-desktop.png),
[Processamento desktop](evidence/sections/processing-desktop.png),
[leitura desktop](evidence/sections/standalone-desktop.png),
[leitura móvel](evidence/sections/standalone-mobile.png),
[manifesto](evidence/sections/web-manifest.json).
Resultado remoto em [ci.json](evidence/sections/ci.json); verificação de
checksum e de todos os assets em [package.json](evidence/sections/package.json).
CI: [0541c6e](https://github.com/jpereiratrindade/SSA/actions/runs/46965414344).

Limitações e decisões abertas do [relatório F1](acceptance-report.md) continuam:
perfil mono-operador local, player e integração Studio pendentes, licença do
código original ainda sem definição. Este incremento não homologa F2/F3,
identificação humana, GPU ou validação científica. Não houve nova decisão sobre
retenção, acesso externo ou compartilhamento.

Próximo incremento condicionado à necessidade do consumidor: resumos de acervo
e jobs no kernel (SSA-K #3), em branch/commit independente. Rollback: usar o
prefixo anterior do host de prévia com a mesma configuração autorizada,
respeitando sessões em uso e preservando o kernel/acervo. O host anterior 8790
permanece disponível na sua versão anterior; não foi reiniciado neste marco.
