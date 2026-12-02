# Aceitação — leitura principal e identidade visual / 2026-12-02

Marco: ajuste de apresentação sobre F1. Implementação SSA
`117e7ef51aeb55b54b4447df894f8416c58ff699`, branch main publicada.
SSA-K `c3ee6056743abe0a480c94e5cea6b8781c1e75b6` e Studio
`59c1cf674b322f4ff2bc2abad8edbbf518743877`, ambos main limpos e sem mudanças.
Resultado local: **pass**. CI remoto: **pass**, release/sanitizers, inferência CPU e browser reais.

A transcrição completa passa a ser a leitura principal, com texto da revisão
selecionada quando o kernel oferece sua projeção integral. Quando indisponível,
a interface informa que mostra o original e mantém as correções na inspeção.
Segmentos/tempos/vozes ficam recolhidos em “Inspecionar e revisar segmentos”.
Os controles de edição só são criados ao abrir essa inspeção. Original, hashes,
parâmetros e códigos continuam acessíveis em detalhes expansíveis.

A identidade visual segue as cores e a linguagem dos projetos locais Morfo e
Métis: navegação marinho, superfícies claras, títulos azuis e acentos petróleo.
HTML/CSS deste incremento têm implementação própria; não foram introduzidos
framework, fonte remota, CDN ou dependência de runtime.

Acervo apresenta nome real da gravação, duração, data e “Ler transcrição”.
Processamento apresenta estados e fases em português, nome da gravação quando
conhecido, envio e ações disponíveis. A mensagem do último envio acompanha o
estado real observado; concluir uma execução deixa de mostrar que está na fila.
IDs, digests e códigos ficam em detalhes. Falhas e cancelamento permanecem
explícitos. Não há porcentagem ou ETA estimados pelo relógio.

Contratos/ADRs: permanecem as REST públicas e ADR-001–004 de F1. O contrato atual
não fornece nomes/durações nas listagens. SSA consulta os transcritos públicos
sob demanda, deduplica buscas e mantém até 100 resumos em memória. Não persiste
texto ou metadados no navegador. Para jobs ainda sem transcrito, o nome conhecido
no envio só existe nesta sessão; após reload, a data identifica o envio até sua
conclusão. A lacuna foi registrada em
[SSA-K #3](https://github.com/jpereiratrindade/SSA-K/issues/3), para incremento de
resumos no kernel em branch/commit próprio. Nenhum endpoint foi inventado e
nenhum arquivo privado de domínio foi acessado pelo SSA.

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
cmake --install build/release --prefix "$PWD/local/preview"
local/preview/bin/ssa --config "$PWD/local/preview-config.json"
```

A configuração privada da prévia usa porta 8792 e a mesma instância/credencial
autorizada do host existente, com sessão própria e o mesmo código de acesso.
A prévia foi verificada
com login, health e listagem autorizada via REST; nenhuma captura do acervo de
operação faz parte da evidência publicada. Capturas de teste usam somente a
fixture pública PT-BR CML-TTS ground_truth, CC BY 4.0, exclusivamente para ASR,
com hashes/procedência no relatório F1. Não houve identificação vocal humana.

| Critério do incremento | Estado | Evidência |
|---|---|---|
| Leitura integral primeiro e segmentos ausentes do DOM até inspeção | pass | browser real, inspeção inicialmente fechada, zero textareas |
| Revisão integral quando fornecida pelo kernel | pass | leitura comparada à revisão retornada pela REST |
| Acervo e jobs com nome real, duração e rótulos humanos | pass | browser compara nome da fixture e job submetido pela UI |
| Original preservado, concorrência 409 e rascunho protegido | pass | ensaio com duas abas e recusa de descarte |
| Exportação dos cinco formatos e digest | pass | downloads reais e hash conferido pelo browser |
| Navegação por teclado, rótulos e layout móvel | pass | browser, zero overflow em 390 px, zero erros JS |
| Contrato, segurança e cliente | pass | CTest release; quatro testes de cliente/apresentação |
| CI do SHA deste incremento | pass | release/sanitizers, CPU real, navegador e pacote com checksums verificados |

Evidência local em [reading-ui/browser.json](evidence/reading-ui/browser.json),
[execução real](evidence/reading-ui/real-kernel.json),
[desktop](evidence/reading-ui/standalone-desktop.png),
[móvel](evidence/reading-ui/standalone-mobile.png) e
[manifesto do bundle](evidence/reading-ui/web-manifest.json).
Resultado remoto em [ci.json](evidence/reading-ui/ci.json); pacote e hashes
conferidos em [package.json](evidence/reading-ui/package.json).
CI: [117e7ef](https://github.com/jpereiratrindade/SSA/actions/runs/46963254878).

As limitações e critérios F2/F3/avançados do [relatório F1](acceptance-report.md)
permanecem. Acessibilidade foi verificada nos pontos descritos, sem auditoria
WCAG completa. Licença do código original continua pendente de decisão do
mantenedor. Nenhum serviço de produção foi interrompido ou unidade ativada.
Durante a validação, os processos da demonstração em 8790/28788 deixaram de
estar ativos. Após confirmar ausência de processos/portas, a demonstração foi
iniciada novamente pelo launcher existente, com o novo pacote e o mesmo acervo.
HTML/CSS/JS servidos em 8790 foram comparados aos arquivos do repositório; login,
health e acervo foram conferidos pela REST. A versão atual está disponível
no endereço habitual 8790, além do host de prévia em 8792.

Próximo incremento de contrato: resumos em SSA-K #3 para reduzir a transferência
de transcritos completos e recuperar nomes de jobs pendentes após reload.
Rollback visual: utilizar o pacote anterior do SSA com a mesma configuração
autorizada, em porta livre, preservando o kernel e o acervo. A instalação de
pacote requer seguir o procedimento operacional e respeitar sessões em uso.
