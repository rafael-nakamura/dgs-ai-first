import type { SearchDocument } from '@/shared/types';

export const sampleChunks: SearchDocument[] = [
  {
    id: 'chunk-001',
    content:
      'O prazo de entrega para clientes Gold com frete expresso é de 2 dias úteis para capitais e 4 dias úteis para interior.',
    sourceDocument: 'SLA-2024',
    section: 'Seção 3.1 — Prazos por Tier',
    vigente: true,
  },
  {
    id: 'chunk-002',
    content:
      'Cargas perigosas (classes 1–6 ANTT) não são elegíveis para devolução pelo processo padrão. Contate o setor de Compliance.',
    sourceDocument: 'POL-001-politica-devolucao',
    section: 'Seção 5 — Restrições',
    vigente: true,
  },
  {
    id: 'chunk-003',
    content:
      'Frete especial (acima de 500kg) aplica multiplicador regional. Região Nordeste: 1.35x. Região Sul: 1.15x. Região Sudeste: 1.0x.',
    sourceDocument: 'PROC-042-v2-frete-especial-revisado',
    section: 'Seção 2 — Multiplicadores Regionais',
    vigente: true,
  },
];

export const outdatedChunk: SearchDocument = {
  id: 'chunk-004',
  content: 'Frete especial: multiplicador Nordeste 1.25x. (VERSÃO DESATUALIZADA)',
  sourceDocument: 'PROC-042-frete-especial-v1',
  section: 'Seção 2',
  vigente: false,
};
