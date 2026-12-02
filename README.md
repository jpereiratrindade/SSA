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
