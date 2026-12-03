# Compilar, instalar e executar

Dependências de sistema: Linux, GCC/libstdc++ 16 (C++26), CMake 3.30+, Ninja,
OpenSSL 3, nlohmann/json **3.12.0**. Node 24 e Python 3 para testes. Assets locais,
sem npm no runtime, CDN ou download de modelos pelo SSA.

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
```

Use uma instância SSA-K no baseline de contracts/compatibility.json. Copie
somente a credencial REST autorizada para um arquivo privado escolhido pelo
operador (0600); não forneça caminho de banco ou diretório de objetos ao SSA.
Uma credencial de proprietário comum evita o poder administrativo do token
local técnico. O perfil mono-operador mapeia todas as sessões deste host para
essa credencial; outro proprietário requer outro host/configuração/porta.

```bash
mkdir -p local/config
chmod 700 local/config
cp deployments/config.example.json local/config/ssa.json
# Edite os caminhos e a URL loopback; forneça token REST em arquivo 0600.
local/install/bin/ssa --config "$PWD/local/config/ssa.json"
# Abra http://127.0.0.1:8790 (não localhost).
# Leia o arquivo access_file configurado e entre no formulário de acesso.
```

O host gera access_file com código aleatório se ainda não existir. O diretório
pai deve existir e ser privado. O arquivo de token precisa existir e ser regular,
pertencer ao usuário e não permitir acesso de grupo/outros; symlink é recusado.
Não passe credenciais em argumentos ou URLs. Host valida Origin/CSRF e não
permite framing nem LAN. Não há instalação/ativação de systemd automática.
Porta 8790 estava livre no inventário; verifique conflitos na sua instalação.

Rascunhos ficam somente em memória. Há confirmação antes de abandonar edição;
recarregar perde rascunho após confirmação. Jobs ficam no kernel. Após reiniciar
SSA, entre novamente e recupere os jobs pelo acervo/processamento. Quando uma
submissão demora ou perde a resposta, consulte jobs e use a intenção pendente:
mesmo payload, mesma Idempotency-Key, sem upload repetido automático. O botão de
cancelar solicita cancelamento; aguarde estado terminal real. Não há porcentagem
inventada. Polling usa 3 s, com espera progressiva até 30 s nas falhas.

Para revisar, abra transcrição, edite segmentos e salve; original v0 é preservado.
Conflito 409 preserva o rascunho e permite consultar os segmentos atuais lado a
lado, sem rebase automático. Exportar usa a versão selecionada, confere SHA-256
dos bytes UTF-8 e exibe avisos do kernel. Perfil de modelo/dispositivo é somente
leitura. Identificação humana não está habilitada neste marco.

## Teste real reproduzível

O harness instala ambos os projetos em prefixos temporários, usa acervo próprio,
credenciais aleatórias Alice/Bob e encerra somente seus processos. Exige checkout
SSA-K no SHA fixado, build/release existente, modelo preparado explicitamente,
Python com dependências do worker e fixtures públicas do kernel já preparadas.
Fixtures PT são gravações **ground_truth**, CML-TTS (Frederico Oliveira et al.,
CEIA/UFG), CC BY 4.0; finalidade exclusiva ASR, sem identificação biométrica.
Procedência/hashes: docs/evidence/real-kernel.json e script de preparação SSA-K.
O vídeo de teste é derivado com áudio real JFK; não representa filmagem real.

```bash
# Preparação explícita, somente se necessário (usa rede):
python3 ../SSA-K/scripts/prepare_fixtures.py
npm ci
npx playwright install chromium
# Runtime do teste usa HF_HUB_OFFLINE e TRANSFORMERS_OFFLINE:
SSAK_ROOT="$PWD/../SSA-K" \
SSAK_MODEL="$PWD/../SSA-K/local/cpu-model" \
SSAK_PYTHON="$PWD/../SSA-K/.venv/bin/python" \
SSA_FIXTURES="$PWD/../SSA-K/local/fixtures" \
python3 tests/real_kernel.py
```

`SSA_CHROMIUM=/absolute/chrome` seleciona navegador previamente preparado.
O browser aborta qualquer requisição fora da origem SSA e exige zero tentativas
externas. Variáveis offline impedem download por inferência; isso não equivale
a ensaio com interface física de rede desligada. Não desligamos a rede do operador.
Saídas e capturas públicas ficam em local/evidence; revise antes de publicar.
CI faz preparação explícita em scripts/ci_real.sh, fixa o SHA do kernel e a
revisão do modelo tiny, e depois executa o mesmo harness offline.

## Distribuição, remoção e rollback

`share/ssa/web-manifest.json` identifica o bundle por hash e contém hashes dos
arquivos e baseline do kernel. F3 deverá montar esse mesmo pacote no Studio.
Instalação F1 inclui binário, bundle, contrato e documentação; sem kernel/modelos.
Guarde pacote anterior e configuração privada separadamente. Para rollback,
encerre somente seu processo SSA e troque o prefixo pelo pacote anterior;
nenhuma migração de domínio ocorre no SSA. Para desinstalar, encerre o processo
e remova somente os caminhos listados em build/release/install_manifest.txt,
ou o prefixo isolado dedicado. Não remova o acervo/configuração do SSA-K.
Código de acesso e configuração privada SSA são remoção explícita do operador.

## Demonstração persistente isolada

Depois do build, o comando abaixo instala ambos os produtos sob local/demo,
cria credencial de proprietário comum e inicia apenas seus próprios processos.
Não ativa units, não acessa acervo existente e não faz downloads. Diretório
local/demo deve permanecer privado e fora do Git. Ctrl+C encerra a demonstração;
rodar o mesmo comando novamente preserva seu acervo e configuração.

```bash
python3 scripts/demo.py --kernel-root ../SSA-K \
  --model ../SSA-K/local/cpu-model --python ../SSA-K/.venv/bin/python
# Abra http://127.0.0.1:8790 e use o código de local/demo/access-code.
```

O ensaio local também passou em namespace sem interfaces externas nem rota,
sem Studio acessível. Reprodução em Linux com user namespaces e iproute2:

```bash
SSAK_ROOT="$PWD/../SSA-K" \
SSAK_MODEL="$PWD/../SSA-K/local/cpu-model" \
SSAK_PYTHON="$PWD/../SSA-K/.venv/bin/python" \
SSA_FIXTURES="$PWD/../SSA-K/local/fixtures" \
SSA_CHROMIUM=/var/home/jpereiratrindade/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome \
unshare --user --map-root-user --net sh -c \
  'ip link set lo up && python3 tests/real_kernel.py'
```

Rollback foi testado com pacote real baixado do CI `82139eb`, checksum conferido:

```bash
python3 tests/package_recovery.py \
  --old-prefix local/previous-package/package --new-prefix local/install \
  --kernel-prefix local/demo/kernel --kernel-config local/demo/kernel.json \
  --host-config local/demo/ssa.json --evidence local/evidence/package-recovery.json
```

Esse teste exige a demonstração previamente alimentada e encerrada, e recusa
portas ocupadas. Ele inicia apenas os processos próprios, compara leitura/revisão,
exportação e integridade na sequência atual/anterior/atual e encerra os processos.

## Informações por transcrição

Kernel com capability `transcript_metadata: ssak.transcript-metadata/1` permite
salvar título, projeto, participantes declarados, local, etiquetas e notas.
São contexto declarado, sem confirmação de identidade vocal. Campos ficam no
kernel; rascunhos somente na memória da aba. Versão dos metadados é independente
da revisão textual. Em 409, copie o rascunho desejado antes de recarregar.
Salvar revisão textual preserva rascunho de informações ainda não salvo.

Os cinco exports mantêm conteúdo e digest: não incluem estes campos. Leia-os
pelo endpoint `/v1/transcripts/{id}/metadata` para consumo separado. Backup do
kernel inclui os registros; restauração segue procedimento SSA-K com instância
parada e credenciais separadas. Exclusão do transcrito remove seus metadados.
Rollback da UI pode manter kernel novo; rollback do kernel exige validação
própria antes de abrir acervo com novos tipos de registro. Não reiniciar demo
ativa para aplicar somente assets; atualizar pacote/kernel após CI e janela
sem jobs, preservando acervo e backup.
