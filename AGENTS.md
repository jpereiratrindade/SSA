# SSA — contrato de engenharia

Leia docs/founding.md e os ADRs. SSA consome exclusivamente a REST autenticada
do SSA-K; não copie processamento nem abra banco/objetos privados. Backend nativo
em C++26. Mantenha assets locais e UI única para standalone e futura seção Studio.
Não altere serviços de produção. Evoluções de domínio exigem repositório/branch
SSA-K separados, contrato e regressões. Não publique segredos, pesos ou mídia.
Antes de commit, execute os checks afetados e registre evidência real; mocks
unitários nunca são prova de integração. Relatórios usam pass/fail/blocked sem
reinterpretar pendências de F2/F3 como concluídas. Preserve o perfil dev.
