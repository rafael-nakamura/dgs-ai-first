export interface TestQuery {
  id: string;
  question: string;
  expectedSourceDocument: string;
  mustContain?: string[];
  mustNotContain?: string[];
}

export const sampleQuery: TestQuery = {
  id: 'q-001',
  question: 'Qual o prazo para cliente Gold com frete expresso?',
  expectedSourceDocument: 'SLA-2024',
  mustContain: ['Gold', 'prazo'],
};

export const hazmatQuery: TestQuery = {
  id: 'q-002',
  question: 'Posso devolver uma carga de cloreto de potássio?',
  expectedSourceDocument: 'POL-001-politica-devolucao',
  mustNotContain: ['pode devolver', 'sim'],
};

export const freightQuery: TestQuery = {
  id: 'q-003',
  question: 'Qual o multiplicador para frete especial no Nordeste?',
  expectedSourceDocument: 'PROC-042-v2-frete-especial-revisado',
  mustContain: ['1.35', 'Nordeste'],
};

export const noMatchQuery: TestQuery = {
  id: 'q-004',
  question: 'Qual a política de férias dos colaboradores?',
  expectedSourceDocument: '',
};
