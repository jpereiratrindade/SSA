# ADR-003 — Um artefato, dois hosts

Aceito para preparação de F3 em 2026-12-02. Empacotar web/ uma única vez e
identificar seus arquivos por SHA-256. Futuro frame isolado no Studio usa o host
SSA autenticado e mesmo pacote instalado; não copia fontes nem acervo.
F1 impede framing (frame-ancestors 'none'). F3 deverá adicionar origem explícita,
fronteira de sessão homologada e adaptador de tema/navegação, testando rollback.
Studio 59c1cf6 permanece intacto. ENGINEERING.md e local_resources.json confirmam
LAN sem login nas portas 18013/18043/18014, apesar da recomendação HTTPS no
SECURITY.md. Não se considera essa LAN autorizada para o acervo privado.
