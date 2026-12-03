# ADR-005 — Contexto descritivo no kernel

Aceito 2026-12-03. Título, projeto, participantes declarados, local, etiquetas e
notas são domínio SSA-K, em branch feat/transcript-metadata separada. SSA usa
GET/POST `/v1/transcripts/{id}/metadata`, base_version independente da revisão
do texto e 409 sem retry automático. Capability ssak.transcript-metadata/1
controla disponibilidade; kernel anterior exibe formulário indisponível.

Não altera original ou exportações. Backup/restauração e exclusão pertencem ao
kernel. UI preserva rascunhos em memória, inclusive ao salvar revisão textual,
e exige confirmação para descartá-los. Campos renderizados como texto. Limites
UTF-8 e ACL aplicados pelo kernel, com validação antecipada na UI. Não há
migração nem cópia de armazenamento de domínio no SSA. F2/F3 permanecem blocked.
