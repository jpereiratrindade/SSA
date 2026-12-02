# Relatório de aceitação — F0 / 2026-12-02

**Resultado: pass para o inventário, decisões e ensaio real F0.** Não representa
aceitação da bancada audiovisual completa nem release estável.

SSA de implementação: `82139ebb67aeeb4a5dfb02cdec6ba1f3a2b68654`;
bootstrap/CI inicial: `046035b58c085a18dd479d4b97af0f5046f2d333`.
SSA-K: `c3ee6056743abe0a480c94e5cea6b8781c1e75b6`.
Studio: `59c1cf674b322f4ff2bc2abad8edbbf518743877`.
Branches: main nos três projetos. SSA iniciou vazio e sem Git; kernel e Studio
limpos, sem modificações de runtime ou checkout. Inventário detalhado em
[evidence/inventory.json](evidence/inventory.json).

O repositório SSA público já existia vazio no destino fornecido. Não foi criado
outro repositório nem alterada a visibilidade. Mudanças SSA: contrato fixado,
host/cliente consumidor em sequência F1, quatro ADRs e ensaio reproduzível.
SSA-K: somente issue [#1](https://github.com/jpereiratrindade/SSA-K/issues/1)
para metadados/leitura/Range em F2; nenhum commit de domínio necessário para F1.
Studio: nenhuma mudança. Política LAN real confirmada em ENGINEERING.md e
local_resources.json; recomendação de gateway HTTPS no SECURITY.md não é prova
de gateway ativo. Serviços existentes não foram interrompidos.

Contratos utilizados: health/capabilities, POST media octet-stream, POST/GET jobs,
GET transcripts, export e verify. OpenAPI fixado em contracts/compatibility.json;
parâmetros/códigos conferidos também na implementação. ADR-001 autoridade,
ADR-002 sessão, ADR-003 mesmo bundle e ADR-004 compatibilidade/mídia. Matriz e
plano de incremento em [contracts.md](contracts.md). Sem acesso de runtime SSA
a SQLite ou objetos privados, sem processamento copiado.

Comandos exatos de build/install/test do ensaio:

```bash
cmake --preset release
cmake --build --preset release --parallel 2
ctest --preset release --output-on-failure
SSAK_ROOT="$PWD/../SSA-K" \
SSAK_MODEL="$PWD/../SSA-K/local/cpu-model" \
SSAK_PYTHON="$PWD/../SSA-K/.venv/bin/python" \
SSA_FIXTURES="$PWD/../SSA-K/local/fixtures" \
SSA_CHROMIUM=/var/home/jpereiratrindade/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome \
python3 tests/real_kernel.py
```

O harness executa `cmake --install` dos dois projetos para prefixos temporários,
configura acervo isolado e executa o kernel real com CPU/int8/2 threads. Modelo
local CTranslate2 small preparado anteriormente; pesos não são distribuídos.
Fixtures: CML-TTS português ground_truth (Frederico Oliveira et al., CEIA/UFG),
CC BY 4.0, usadas exclusivamente para ASR. Nenhuma identificação humana foi
solicitada. Fonte/hashes, IDs, digest e resultado em
[evidence/real-kernel.json](evidence/real-kernel.json); log de daemon sem conteúdo
em [evidence/kernel.log](evidence/kernel.log). Modelo e mídia não foram versionados.

| Verificação do marco | Estado | Evidência |
|---|---|---|
| Inventário, governança, nome e fronteiras | pass | inventory.json e ADRs |
| Instância real isolada, capabilities/doctor | pass | real-kernel.json, kernel.log |
| Upload PT-BR, job CPU terminal, recuperação | pass | real-kernel.json: f0 |
| Export TXT/JSON/SRT/VTT/handoff, digest e verify | pass | f0.exports, verify intact |
| Matriz de contratos e lacuna F2 antes de implementação | pass | contracts.md, SSA-K #1 |
| CI desde o primeiro commit | pass para configuração | execução inicial falhou no packaging; correção em F1 |

CI de baseline:
[kernel verde](https://github.com/jpereiratrindade/SSA-K/actions/runs/46931235214),
[Studio verde](https://github.com/jpereiratrindade/sister-studio/actions/runs/46874803566).
O [CI inicial SSA](https://github.com/jpereiratrindade/SSA/actions/runs/46951900973)
falhou ao empacotar web/ ainda ausente no bootstrap. O commit de implementação
inclui o bundle e suíte real; resultado remoto é consolidado no relatório F1.

Limites: versão dev do kernel não expõe build SHA em runtime; o pin é garantido
pelo checkout/provisionamento e hash de contrato. Flags offline e browser sem
pedidos externos foram testados; não desligamos a rede física do operador.
A04 de identificação humana do kernel continua fora de aprovação. Licença do
código original SSA aguarda decisão do mantenedor. LAN e retenção institucional
exigem decisão antes de ampliar o perfil mono-operador local.

Demonstração: ensaio direto standalone, sem dependência de execução do Studio.
Integração como seção ainda não implementada. Próximo marco: F1 com host seguro,
UI e teste navegador, seguido de F2/SSA-K #1 e F3. Rollback: remover apenas
prefixos de teste/SSA; nenhum dado ou serviço existente foi migrado.
