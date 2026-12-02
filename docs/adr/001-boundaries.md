# ADR-001 — Autoridade do kernel

Aceito em 2026-12-02. SSA acessa somente REST autenticada do SSA-K. Não liga
ssak_core, não abre SQLite, não enumera objetos e não executa inferência.
O host serve assets e adapta autenticação; rascunhos ficam em memória no browser.
O harness de testes provisiona uma instância isolada e sua credencial, sem
acessar conteúdo persistido do kernel. O runtime recebe apenas arquivo de token
explicitamente fornecido pelo operador.
