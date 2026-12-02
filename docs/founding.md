---
project: SSA
name: Sister-Studio Audio
artifact: documento-fundador-e-diretiva-de-implementacao
version: 0.1.0
status: proposta-para-implementacao
created: 2026-12-02
language: pt-BR
repository_proposed: jpereiratrindade/SSA
kernel: jpereiratrindade/SSA-K
kernel_baseline_observed: c3ee6056743abe0a480c94e5cea6b8781c1e75b6
studio: jpereiratrindade/sister-studio
---

# SSA — Sister-Studio Audio
## Documento fundador e instruções à equipe de desenvolvimento

> Simples, leve. Sempre pronto. Sempre incompleto!

**Missão:** materializar uma bancada autônoma de processamento, transcrição e revisão de áudio e vídeo, consumindo o SSA-K existente e permitindo sua utilização também como seção do Sister-Studio. Uma implementação da aplicação, duas formas de uso, uma única autoridade de processamento e persistência de domínio por instância do kernel.

**Entregável:** software funcional, instalável, testado com mídia real e integrado ao Studio sem regressões. Não entregar apenas telas, documentação, protótipos, endpoints simulados ou resultados sintéticos apresentados como operação real.

## 1. Contexto e baseline

SSA-K é um kernel de domínio em C++26, com daemon `ssakd`, SQLite, armazenamento de artefatos, CLI `ssak`, REST autenticada e MCP. A CLI já consome REST. O kernel é independente do Studio em runtime; o consumidor RRS-W foi demonstrado. O baseline consultado é `c3ee605` (02/12/2026), cujo CI remoto foi aprovado. Os relatórios registram 14 de 15 critérios de aceitação aprovados; A04 (identificação vocal humana com referências especificamente autorizadas) segue bloqueado. Há evidência de ROCm no worker, não de GPU de ponta a ponta pelas interfaces. Modelos residentes foram experimentados, não estão no ciclo de vida normal. Limites documentados: 50 MiB e uma hora por mídia. O SSA-K permanece `0.1.0-dev`.

O README do Sister-Studio consultado descreve um shell web C++20, serviços Python de voz e vídeo, workspace local compartilhado, portas LAN e ausência de gateway ou login. Esse modelo de confiança **não deve ser herdado automaticamente pelo SSA**, pois transcrições, fontes e referências vocais podem conter dados sensíveis. Confirmar checkout e topologia reais antes de implementar a integração. Não atualizar o Studio inteiro para C++26 como pré-condição.

A busca de repositórios retornou SSA-K e sister-studio, mas não um SSA exato. Confirmar disponibilidade do nome no momento da criação. Este documento não cria o repositório, não altera serviços nem aprova mudanças em produção.

## 2. Princípios obrigatórios

1. **Kernel antes da interface:** toda operação de domínio passa pelos contratos públicos do SSA-K. Não copiar `core.cpp`, workers ASR, diarizadores, regras de revisão ou exportadores para SSA.
2. **Autoridade única:** SSA-K controla mídias, transcrições, referências, jobs, integridade e versões; o SSA não lê nem escreve diretamente o SQLite ou diretório privado do kernel.
3. **Aplicação única, dois hosts:** os mesmos componentes, cliente REST, regras de UI e artefato web são utilizados no modo independente e no modo integrado ao Studio. Configuração e moldura de navegação podem diferir.
4. **Local e offline-first:** sem dependência de nuvem, CDN, telemetria ou download automático de pesos para operar. Preparação de dependências/modelos é explícita.
5. **Preservação:** não sobrescrever originais, ocultar falhas, inventar progresso, confirmar identidades automaticamente ou realizar fallback de dispositivo sem informar o operador.
6. **Pequenos incrementos verificáveis:** alterações no kernel somente quando um consumidor real demonstrar lacuna, em commits separados, com testes e documentação.
7. **Compatibilidade e autonomia:** cada projeto tem releases, CI e implantação próprios; integração por contratos, sem dependência circular nem cópia manual de código.
8. **Privacidade por padrão:** nenhum envio de gravações, transcrições ou biometria a serviços externos sem ação autorizada e política aplicável.

## 3. Arquitetura e fronteiras

```mermaid
flowchart TD
  A[Navegador: SSA independente] --> U[Mesmo artefato web SSA]
  B[Sister-Studio: seção SSA] --> U
  U --> G[Host local SSA / adaptador de sessão e acesso]
  G -->|REST autenticada| K[SSA-K: ssakd]
  C[CLI / agentes MCP / outros consumidores] --> K
  K --> D[(SQLite + artefatos privados)]
  K --> W[Adaptadores ASR / diarização / mídia]
  K -->|handoff versionado| R[RRS-W: consumidor independente]
```

As setas representam dependências de uso; o RRS-W pode buscar o handoff pela API. Não existe dependência de execução SSA-K → SSA ou SSA → Studio.

| Responsabilidade | SSA-K | SSA | Sister-Studio |
|---|---|---|---|
| Ingestão, validação e extração de faixa | Autoridade | Solicita e apresenta | Pode encaminhar mídia autorizada |
| Inferência, processamento, jobs, cancelamento | Autoridade | Configura e acompanha | Não replica |
| Diarização, sugestões e confirmação vocal | Regras e persistência | Bancada de revisão | Não replica |
| Transcrição, revisão e versões | Autoridade | Editor e comparação | Consome resultados autorizados |
| Exportação, hashes e handoff | Produz | Solicita e entrega | Pode integrar fluxos |
| Streaming de mídia autorizada, metadados derivados | Capacidade de domínio, quando necessária | Player e visualização | Não replica |
| Preferências visuais, sessões e filtros | Não pertence | Autoridade da UI | Contexto de integração |
| Navegação entre aplicações | Não pertence | Adaptador de host | Autoridade de composição |

### 3.1 Tecnologias propostas

- Frontend: HTML semântico, CSS, JavaScript ES modules, assets locais, elementos nativos de áudio/vídeo, Canvas ou SVG quando necessário. Não introduzir framework pesado sem justificar com medições e ADR.
- Host SSA: serviço mínimo de entrega estática, sessão local e proxy de API explicitamente autorizado (C++26 preferencial, se criado). Não é um segundo kernel. A necessidade decorre da autenticação Bearer atual e da reprodução protegida no navegador; não inserir segredos em JS ou expor credenciais do kernel ao cliente.
- Cliente REST: único módulo tipado/validado por contrato, independente do host; erros estruturados, cancelamento de requisições, timeouts e paginação. MCP permanece no SSA-K para agentes, não é o transporte normal da interface.
- Implantação Linux local, CMake/Ninja se houver backend C++26, systemd de usuário opcional, configuração em caminhos XDG ou explicitamente definidos. Escolher portas configuráveis após checagem de conflitos. Não reutilizar portas do Studio automaticamente.

### 3.2 Modos de execução

**Standalone:** iniciar SSA com URL de uma instância SSA-K configurada; oferecer navegação completa, diagnóstico, acervo, jobs e revisão. Funciona com Studio ausente e rede externa desligada.

**Integrado:** o Studio monta o mesmo artefato de aplicação como seção (rota ou frame isolado, com navegação e política de segurança adequadas), sem duplicar código. A integração não deve requerer copiar a pasta `web/` manualmente. Definir adaptador de host mínimo para tema, navegação e entrega explícita de mídia autorizada. Link externo pode ser etapa intermediária, mas não comprova integração como seção. Não assumir que ambos os hosts estão na mesma origem ou que `localhost` do navegador é o host do kernel.

**Recomendação inicial:** manter SSA autenticado e local no host. Para integração em LAN, implementar uma fronteira autenticada e TLS quando necessário, revisar origens e política de acesso; nunca fazer proxy irrestrito do kernel por uma porta pública/sem login do Studio. Se a segurança de LAN não puder ser resolvida no marco inicial, homologar a seção em modo local protegido e registrar LAN como pendência. Não degradar as garantias para cumprir o prazo.

### 3.3 Estado da aplicação

Preferências não sensíveis podem persistir no navegador (tema, layout, filtros); não armazenar bearer, mídia, transcrições sensíveis ou referências vocais em localStorage/IndexedDB/cache de service worker. Estado de trabalho persistente adicional, se necessário, fica em armazenamento SSA próprio com IDs de referência, não cópias autoritativas de conteúdo. Sessões apontam para IDs, versões e instância do kernel. Uma nova instância não deve reutilizar IDs de outra implicitamente. Abas e hosts podem editar simultaneamente: tratar `409`, apresentar diferenças e exigir resolução, sem retry destrutivo.

## 4. Produto: ambientes da aplicação

| Ambiente | Funções mínimas operacionais | Evolução prevista |
|---|---|---|
| Acervo | Listar/paginar transcrições; buscar/filtrar resultados disponíveis; identificar origem, duração e versão; abrir item | Coleções, tags e agrupamento de sessões |
| Nova transcrição | Upload/importação autorizada, mídia áudio/vídeo, faixa quando disponível, idioma, diarização opcional, confirmação de parâmetros e job real | Lotes extensos, perfis reutilizáveis |
| Central de processamento | Estados reais, fase, erros, cancelamento/retry conforme contrato, reconexão e histórico | SSE, ETA medido, recursos concorrentes |
| Bancada | Player áudio/vídeo, navegação temporal, texto integral, segmentos e seleção de falantes; revisão autenticada e exportação | Waveform, atalhos, seleção de intervalos |
| Laboratório de vozes | Grupos anônimos, referências autorizadas, sugestões distintas de confirmações, abstenção | Avaliação quantitativa e curadoria |
| Laboratório de modelos | Doctor/capabilities, perfil efetivo, dispositivo, precisão e threads quando expostos; limitações claras | Catálogo e benchmark comparável, residência |
| Exportação/interoperabilidade | TXT, JSON, SRT, VTT, handoff; versão selecionada, digest e avisos de alinhamento | Entrega explícita a consumidores autorizados |

A primeira fatia vertical deve completar **ingestão → job → acervo → leitura → revisão → exportação**, sem mock no runtime. Um player sincronizado com mídia real e os dois hosts são critérios do primeiro marco funcional completo. Não criar sete páginas vazias antes da fatia vertical.

### 4.1 Regras da bancada

- Mostrar texto ASR integral e versão em edição; distinguir segmento, turno e voz. O texto reconhecido não pode desaparecer por não ter timestamp. Preservar palavras sem âncora e avisos do kernel. Não fabricar precisão temporal.
- Navegação por segmento e `currentTime` do player, respeitando offset da faixa de vídeo e intervalos de fala; sobreposição não é erro de UI. Se o kernel não sustenta âncora exata, indicar aproximação ou indisponibilidade.
- Mostrar original v0 imutável, revisão escolhida e histórico conforme contrato. Salvar com `base_version` e alterações estruturadas. Descartar rascunho exige confirmação; conflito não sobrescreve edição alheia.
- Sugestão de identidade não é confirmação. Estados de desconhecido, abstenção, sugestão e confirmação devem ser visualmente distinguíveis sem depender apenas de cor. Cadastro de referência exige autorização e finalidade; exclusão/revogação seguem capacidade real do kernel.
- Exportar os bytes entregues pelo kernel, não reconstruir TXT/SRT/VTT no navegador. Mostrar avisos, digest e versão; preservar UTF-8. Handoff é material de pesquisa, não interpretação automática.
- Acessibilidade: teclado, foco visível, rótulos, contraste, estados anunciados e alternativa textual para waveform. Não depender apenas de arrastar ou de cor.

## 5. Contratos existentes e lacunas a verificar

Fonte de verdade inicial: `SSA-K/contracts/openapi.json`, schemas e testes do baseline. Registrar SHA e versão no manifesto de compatibilidade do SSA. O cliente deve rejeitar incompatibilidade relevante com mensagem explícita e manter leitura compatível quando garantida. Não usar APIs inventadas em produção.

| Operação | Contrato REST existente |
|---|---|
| Saúde/diagnóstico/capacidades | GET `/v1/health`, `/v1/doctor`, `/v1/capabilities` |
| Registrar mídia | POST `/v1/media`, `/v1/media/import` |
| Submeter/listar jobs | POST/GET `/v1/jobs` |
| Estado, cancelar, repetir | GET `/v1/jobs/{id}`; POST `/v1/jobs/{id}/cancel`, `/retry` |
| Acervo, leitura e segmentos | GET `/v1/transcripts`, `/v1/transcripts/{id}`, `/segments` |
| Revisão/reanálise/identidade | POST `/v1/transcripts/{id}/reviews`, `/reanalyze`, `/identify` |
| Integridade e exportações | GET `/v1/transcripts/{id}/verify`, `/export` |
| Referências | GET/POST `/v1/references`; DELETE `/v1/references/{id}` |
| Exclusão de mídia/transcrito e backup | DELETE `/v1/media/{id}`, `/v1/transcripts/{id}`; POST `/v1/backups` |

Confirmar parâmetros, códigos HTTP, ACL e idempotência por operação no OpenAPI e implementação; os sufixos da tabela pertencem à respectiva rota base. Exportação REST é envelope; obter o conteúdo e respeitar codificação. Submissão com `Idempotency-Key`: reutilizar a mesma chave apenas para a mesma intenção/payload. Não interpretar timeout como cancelamento ou sucesso. Consultar estado antes de repetir.

### 5.1 Evolução coordenada do SSA-K (não implementar em SSA)

| Lacuna observada ou hipótese | Proposta e critério |
|---|---|
| Não há GET de mídia nem streaming no OpenAPI consultado | Propor metadados e leitura autenticada por ID (nomes finais via ADR); HTTP Range com 206/416, tipo, tamanho, acesso por proprietário, integridade e teste seek real; caminhos privados não expostos. É bloqueador da bancada audiovisual completa. |
| Não há catálogo/listagem GET de mídia explícito | Verificar suficiência de metadados dos transcritos; se necessário criar listagem paginada no kernel, sem varrer seu disco pelo SSA. |
| Codecs incompatíveis com player | Detectar e informar; caso necessário, derivado de reprodução gerado pelo kernel, com relação ao original, digest e offset preservados. Não transcodificar silenciosamente no browser/backend SSA. |
| Waveform | Começar com player e timeline; se necessário, API de picos agregados e cache no kernel, não decodificar arquivos longos integralmente no navegador. |
| Jobs | Polling moderado, backoff, reconexão e paginação inicialmente; SSE apenas se ganho justificado. Não simular porcentagem com temporizador. |
| Perfil de modelo/dispositivo | Expor opções e configuração efetiva; se atual configuração é global, UI inicialmente read-only e mudanças via procedimento controlado; contrato por job exige evolução explícita. |
| Limites de mídia | Exibir valores efetivos; testar rejeição antecipada. Ampliar 50 MiB/1h apenas após testar quotas, streaming e jobs longos. Não fracionar escondido (perde contexto e continuidade vocal). |
| Residência e concorrência | Incremento posterior no kernel: política opt-in, limite de memória, eviction, cancelamento, isolamento, tempos cold/warm e ausência de fallback silencioso. |
| Core monolítico | Refatorar internamente só por necessidade comprovada; manter API e regressões. Não bloquear SSA com uma reescrita geral. |

Para cada lacuna: abrir issue no projeto certo, documentar contrato, adicionar teste de regressão antes/ao implementar, atualizar capacidades e schema, manter compatibilidade com CLI/MCP e publicar evidência. Nunca liberar tag estável do SSA-K ignorando A04.

## 6. Segurança, privacidade e operação

- SSA-K permanece loopback por padrão; host SSA usa credencial de menor privilégio aplicável, lida de arquivo privado ou secret store, não da linha de comando/log. Não embutir token em artefatos estáticos, URL, query, HTML ou armazenamento do browser.
- Host SSA deve autenticar/autorizar a sessão e propagar a identidade/ACL correta ao kernel. Não mapear usuários distintos para um único supertoken. Se for instalação mono-operador, declarar essa restrição e rejeitar acesso externo não autorizado. Loopback não basta como defesa contra páginas maliciosas: validar Host/Origin, CSRF, CORS restrito, cookies HttpOnly/SameSite e Secure quando HTTPS; limitar framing ao host autorizado e evitar wildcard.
- Proxy com allowlist de rotas, destinos e métodos; streaming e upload com limites, sem buffering integral; evitar SSRF, traversal, symlink, upload indevido, MIME ambíguo e acesso cruzado. Sanitizar texto de transcrição como texto, não HTML. Aplicar CSP adequada.
- Nenhuma exposição LAN/Internet sem configuração explícita e revisão. O Studio atual possui modelo LAN sem login: não encaminhar suas requisições para dados privados do SSA-K sem nova fronteira de confiança. Testar sessão cruzada e origem não autorizada.
- Consentimento de voz não se presume de licença pública ou de gravação existente. Não usar voz humana de teste para identificação sem autorização específica. Usar dados sintéticos para testes de regras e rotular claramente.
- Logs sem segredos/conteúdo sensível; incluir request ID, código, estado, latência. Não versionar dados, embeddings, mídias privadas, pesos ou arquivos de configuração com segredos. Revisar LGPD, governança do Studio e licenças de dependências/modelos.
- Backup/restauração do acervo via kernel. Testar upgrade, rollback e reinício de SSA sem perda de jobs. Não parar ou reiniciar serviços em uso nem ativar units sem decisão do operador. Health deve distinguir indisponibilidade, incompatibilidade, erro de autenticação e falha de modelo.

## 7. Estrutura proposta do repositório SSA

```text
SSA/
  README.md
  LICENSE                    # definir após revisão de licenças
  SECURITY.md
  CONTRIBUTING.md
  CHANGELOG.md
  CMakeLists.txt              # se houver host C++26
  CMakePresets.json
  web/
    index.html
    css/
    js/
      app.js
      api/                    # único cliente de contrato
      host/                   # standalone / studio
      state/
      components/             # reutilizáveis
      features/               # acervo, jobs, bancada, vozes, modelos, export
  host/                       # se necessário: static/session/proxy restrito
  contracts/                  # referência versionada ao OpenAPI, não domínio duplicado
  integrations/studio/        # adaptador e instruções, sem fork da UI
  deployments/                # config example, units opcionais
  scripts/                    # build/install/doctor/test
  tests/                      # unit, contract, integration, e2e, security
  docs/
    founding.md
    architecture.md
    operations.md
    acceptance-report.md
    adr/
    evidence/                 # logs/métricas sanitizados, sem conteúdo privado
  .github/workflows/ci.yml
  .gitignore
```

A árvore é orientativa; não criar diretórios vazios para cumprir aparência. Não incluir dependência vendorizada inteira do SSA-K; consumir release/build fixado e contrato. Definir identificador do artefato web e hash para demonstrar reutilização pelos dois modos. Licença deve considerar origem do código e GPL-3.0-only do Studio; não presumir direito de relicenciar código reaproveitado.

## 8. Sequência de implementação e entregas

### F0 — Inventário e decisão de arquitetura

- Registrar HEAD, branches, estado limpo, CI e baseline de SSA-K e Studio; confirmar nome SSA e criar repositório independente mediante autorização. Ler documentos de governança/segurança. Não alterar checkout de produção.
- Executar kernel real em prefixo e acervo de teste isolados com mídia pública autorizada para ASR. Obter capabilities/doctor, submeter, recuperar, exportar e verificar. Capturar logs e hashes.
- ADR-001: fronteiras e autoridade; ADR-002: host/sessão e isolamento; ADR-003: integração Studio e distribuição do mesmo bundle; ADR-004: compatibilidade, mídia e versionamento.
- Entregar matriz contratos/capacidades/lacunas e plano de mudanças no SSA-K antes de implementá-las.

### F1 — SSA independente: primeira fatia vertical

- Criar host mínimo seguro, UI local e cliente REST; estado de conexão e erros; upload áudio/vídeo e faixa conforme suporte, job real, polling, cancelamento/retry, acervo e detalhes. Mostrar parâmetros efetivos, não opções fictícias.
- Revisão real de texto com versão e conflito; exportações e verificação real. Reconexão sem perder jobs, instalação e desinstalação sem afetar kernel.
- Testar com fonte real em português, duas sessões/usuários quando suportados, e ausência do Studio. CI desde o primeiro commit. Marco intermediário não equivale à bancada completa.

### F2 — Bancada audiovisual

- Se necessário, implementar no SSA-K leitura de mídia autenticada, metadados e Range em PR separado, preservar compatibilidade. Usar a capacidade real na UI. Player, busca temporal, seleção de segmento, labels de voz, texto integral, edição e comparação de versões.
- Adicionar waveform progressivamente quando suportado. Validar áudio, vídeo, offset e seek com mídia real. Mostrar avisos de alinhamento. Testar falha de mídia/modelo e indisponibilidade do kernel.
- Entregar bancada operável por teclado, tela responsiva, logs e relatório de aceitação.

### F3 — Integração como seção do Sister-Studio

- Publicar artefato SSA versionado; implementar adaptador de host e seção real no Studio em branch isolada. Instalação independente e integração utilizam o mesmo build. Implementar autorização explícita de transferência de mídia do workspace do Studio, sem copiar conteúdo desnecessariamente nem ler acervo privado do kernel.
- Demonstrar mesma mídia/transcrito/versão nos dois hosts quando apontam para mesma instância e ACL. Se sessão diferente, respeitar isolamento. Provar que desabilitar SSA não quebra Studio e que parar Studio não quebra SSA.
- Testar segurança de origens/sessões e rollback de integração. Se LAN não homologada, operar seção protegida localmente e reportar limitação. Não liberar serviço sensível via LAN aberta.

### F4 — Ampliação científica e operacional

- Lotes com manifesto, referências vocais autorizadas e curadoria, diagnóstico/modelos, comparações de versões e handoff RRS-W. Só declarar recursos habilitados quando suportados de ponta a ponta.
- Validar CPU e, quando disponível, ROCm no hardware real via SSA → REST → worker; registrar perfil, versões, modelo, duração, RTF, memória, cold/warm, falhas. Avaliar WER/CER com referência PT-BR e DER com anotação adequada; não confundir preservação textual com acurácia. Identificação humana depende de consentimento e critério A04.
- Propor residência, filas concorrentes e mídias longas ao SSA-K a partir das medições. Separar release funcional básico de capacidades avançadas experimentais.

## 9. Critérios de aceitação e evidências

Cada critério deve ter `pass`, `fail` ou `blocked`, SHA dos projetos, ambiente, passos, saída/artefato sanitizado e limitação. Testes com mocks são úteis em unidade, mas não aceitos como prova de integração. F1 tem marco intermediário; o primeiro marco funcional completo requer A01–A15 aplicáveis ao escopo básico e integração local. A16–A18 são validações avançadas independentes, não devem ser anunciadas como concluídas sem prova.

| ID | Critério | Evidência mínima |
|---|---|---|
| A01 | Autonomia SSA | Clone/install/run com Studio ausente, rede externa desligada e kernel real; sem CDN |
| A02 | Contrato e não duplicação | Cliente REST usa baseline fixado; inspeção sem acesso direto ao SQLite/artefatos privados nem cópia de ASR; teste de incompatibilidade |
| A03 | Áudio real | Upload/transcrição PT-BR CPU, job terminal, ID/digest e leitura no acervo |
| A04 | Vídeo real | Faixa/offset preservados quando suportados; resultado recuperado; caso sem áudio com erro explícito |
| A05 | Jobs e falhas | Cancelar/repetir conforme estado, idempotência, desconexão/reconexão e erro de modelo reais |
| A06 | Revisão | Original imutável, versão incrementada, conflito 409 tratado; texto sem timestamp não omitido sem aviso |
| A07 | Exportação | TXT/JSON/SRT/VTT e handoff retornados pelo kernel, versão/digest conferidos; avisos visíveis |
| A08 | Player sincronizado | Seek real áudio/vídeo, segmentos/offset, Range e acesso indevido rejeitado; imprecisão sinalizada |
| A09 | Diarização | Agrupamento real em vozes anônimas; sugestões e confirmação distintas; nenhum reconhecimento humano não validado |
| A10 | Dois hosts | Mesmo artefato web identificado por hash em standalone e seção Studio real, mesmos recursos básicos |
| A11 | Acervo compartilhado | Mesmo ID/versão/hash nos dois hosts autorizados; isolamento para ACL diferente |
| A12 | Segurança | Token ausente de bundle/URL/log; origem e sessão indevidas rejeitadas; traversal, acesso cruzado e CSRF testados |
| A13 | Não regressão | Studio funciona antes/depois/desabilitado; CLI/REST/MCP do kernel preservados; sem alteração de serviços de produção |
| A14 | Instalação/recuperação | Prefixo limpo, configuração sem segredo, rollback, reinício e operação sem perda de jobs |
| A15 | Qualidade de UI e CI | Navegação por teclado, erros legíveis, teste navegador, CI real verde e artefato instalável |
| A16 | ROCm | Execução GPU de ponta a ponta, perfil explícito, comparação cold/warm e ausência de fallback silencioso |
| A17 | Identidade humana | Referências consentidas, avaliação e abstenção, protocolo e autorização; depende de A04 do SSA-K |
| A18 | Validação de pesquisa | WER/CER/DER quando anotação existir; lote e handoff individual/coletivo verificados no RRS-W; restrição de acesso respeitada |

Se um critério básico estiver bloqueado, manter `dev` e registrar a razão. Aprovação do SSA não equivale a liberar versão estável do SSA-K. Não reinterpretar CI verde como validação científica.

## 10. CI/CD e governança de mudanças

- Pipeline SSA: lint/checagem JS, unidade de cliente/estado, testes de contrato, build/packaging, E2E com kernel real em ambiente isolado, testes de segurança e acessibilidade; se host nativo, release + sanitizers. Fixar versões e evidenciar toolchain. Usar fixture pública/licenciada pequena e modelo local preparado explicitamente no CI; inferência sem rede quando aplicável.
- Kernel: manter CI próprio; matriz de compatibilidade com baseline mínimo suportado, atualizar pin somente com evidência. Teste GPU no runner compatível ou relatório reproduzível identificado, nunca simulado como aprovação. Teste de Studio em integração isolada.
- Releases separados. Artefato SSA versionado com manifesto, checksums, dependências e instrução de instalação. Studio fixa versão do SSA; SSA declara versões SSA-K suportadas. Não usar `latest` como única regra de compatibilidade.
- Commits pequenos, mensagens claras, sem mídia/segredos. Mudanças SSA-K e Studio em PRs independentes e coordenados. Não fazer force-push, ativação automática ou remoção de legado sem aprovação. Preservar fluxo atual até paridade homologada e rollback documentado.

## 11. Instrução de execução imediata à equipe (Gemini/Codex)

> Implemente a F0 e a F1 do SSA como projeto independente, e prepare a F2/F3 com ADRs e lacunas reais. Trabalhe a partir do SSA-K existente, não replique o processamento. Faça a fatia vertical funcionar com mídia real, instale em prefixo isolado, rode CI e apresente evidências. Se o contrato do kernel for insuficiente, registre a lacuna e proponha/implemente a alteração no repositório SSA-K em branch separada, com teste e compatibilidade; não maquie a lacuna no frontend. Não modificar ou interromper o Studio em produção. Depois da fatia vertical, implementar a bancada sincronizada e a integração real do mesmo artefato como seção Studio, respeitando a fronteira de autenticação. Não se limitar a plano, mock ou tela estática. Não inventar resultados de execução.

### Relatório obrigatório a cada marco

```text
Marco / data:
SSA SHA / SSA-K SHA / Studio SHA:
Branches e estado de trabalho:
Mudanças por repositório:
Contratos utilizados/adicionados e ADRs:
Comandos exatos de build/install/test:
Mídia/fixture e autorização (sem divulgar dados privados):
Testes locais / CI remoto / links:
Critérios de aceitação: pass / fail / blocked + evidências:
Demonstração standalone / integrada (quando aplicável):
Limitações e riscos:
Decisões não autorizadas ou pendências de decisão:
Próximo incremento e condição de rollback:
```

## 12. Escopo negativo e decisões abertas

Fora do SSA inicial: composição musical, síntese/clonagem de voz, edição geral de vídeo, análise intelectual de relatos, cadastro de conclusões científicas e geração de insights. Esses domínios pertencem a outros módulos ou consumidores; SSA preserva e disponibiliza material de origem. Gravação direta, edição acústica e outros processamentos audiovisuais poderão ser avaliados posteriormente por necessidade real, sem desviar o primeiro marco.

Decisões a validar com a equipe/operador: disponibilidade e visibilidade do repo SSA; licença; mecanismo de montagem da seção no Studio; portas, autenticação e identidade de instalação; política de retenção e acesso; perfil de modelos e formatos de mídia; consentimento para validação vocal humana. A escolha de HTML/CSS/JS, host local mínimo preferencialmente C++26, e ordem F0–F4 são propostas arquiteturais deste documento, sujeitas a ADR e justificativa técnica. Não são evidências de implementação existente.

## 13. Referências de partida

- SSA-K baseline observado: https://github.com/jpereiratrindade/SSA-K/commit/c3ee6056743abe0a480c94e5cea6b8781c1e75b6
- README: https://github.com/jpereiratrindade/SSA-K/blob/main/README.md
- OpenAPI: https://github.com/jpereiratrindade/SSA-K/blob/main/contracts/openapi.json
- Núcleo: https://github.com/jpereiratrindade/SSA-K/blob/main/include/ssak/core.hpp
- Aceitação: https://github.com/jpereiratrindade/SSA-K/blob/main/docs/acceptance-report.md
- Consolidação: https://github.com/jpereiratrindade/SSA-K/blob/main/docs/consolidation-v0.1.0-dev.md
- Sister-Studio: https://github.com/jpereiratrindade/sister-studio/blob/main/README.md

**Definição de sucesso:** o SSA não é uma nova implementação de transcrição. É o ambiente de trabalho que torna as capacidades reais do SSA-K utilizáveis, preservando sua autonomia, sua proveniência e sua possibilidade de evolução — independentemente de onde a interface é hospedada.
