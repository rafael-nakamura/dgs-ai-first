import type { QueryResponse } from '@/shared/types';

export const goldSlaResponse: QueryResponse = {
  answer: 'Para clientes Gold com frete expresso, o prazo é de 2 dias úteis para capitais e 4 dias úteis para interior.',
  source_document: 'SLA-2024, Seção 3.1 — Prazos por Tier',
  confidence: 'high',
  warning: null,
};

export const hazmatDenialResponse: QueryResponse = {
  answer:
    'Cargas perigosas (classes 1–6 ANTT) não são elegíveis para devolução pelo processo padrão. Por favor, entre em contato com o setor de Compliance.',
  source_document: 'POL-001-politica-devolucao, Seção 5 — Restrições',
  confidence: 'high',
  warning: null,
};

export const noMatchResponse: QueryResponse = {
  answer: 'Atenção: não encontrei informação clara sobre isso na documentação disponível. Recomendo escalar ao supervisor.',
  source_document: '',
  confidence: 'low',
  warning: 'Informação não encontrada na base de conhecimento indexada.',
};
