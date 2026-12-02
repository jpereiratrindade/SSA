# ADR-002 — Host C++26 mono-operador

Aceito em 2026-12-02. Loopback IPv4, porta configurável (padrão 8790), Host
exato e Origin exata. Código de acesso separado do token SSA-K em arquivo 0600,
entrada manual em formulário, sessão aleatória HttpOnly/SameSite=Strict, expiração
8 h e CSRF por sessão. Código não aparece na URL nem no log. Cookies sem Secure
somente no perfil HTTP loopback; LAN/TLS e múltiplos usuários não homologados.
Sessões deste host representam o mesmo proprietário SSA-K; outro proprietário
exige outra instância/configuração do host. Proxy com métodos/rotas restritos.
Upload passa por arquivo temporário anônimo 0600, limitado a 50 MiB, em blocos;
não é mantido após a requisição. Sem cópia persistente de mídia no SSA. Decisão
simplifica contrapressão entre duas conexões HTTP; há latência de spool antes
do envio ao kernel. Não há buffering integral em RAM. JSON limitado a 1 MiB.
