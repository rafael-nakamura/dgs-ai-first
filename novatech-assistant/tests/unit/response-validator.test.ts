import { describe, expect, it, vi } from 'vitest';

import { logger } from '@/shared/logger';
import { SAFE_FALLBACK_RESPONSE, StructuredResponseSchema, validateResponse } from '@/services/response-validator';

describe('StructuredResponseSchema', () => {
  it('accepts a well-formed structured response', () => {
    const result = StructuredResponseSchema.safeParse({
      answer: 'O prazo é de 7 dias úteis.',
      source_document: 'POL-001',
      confidence_score: 0.9,
    });

    expect(result.success).toBe(true);
  });

  it('rejects unknown extra fields', () => {
    const result = StructuredResponseSchema.safeParse({
      answer: 'O prazo é de 7 dias úteis.',
      source_document: 'POL-001',
      confidence_score: 0.9,
      internal_reasoning: 'chain of thought vazado',
    });

    expect(result.success).toBe(false);
  });

  it('rejects a whitespace-only source_document', () => {
    const result = StructuredResponseSchema.safeParse({
      answer: 'O prazo é de 7 dias úteis.',
      source_document: '   ',
      confidence_score: 0.9,
    });

    expect(result.success).toBe(false);
  });

  it('rejects confidence_score outside the 0-1 range', () => {
    const result = StructuredResponseSchema.safeParse({
      answer: 'O prazo é de 7 dias úteis.',
      source_document: 'POL-001',
      confidence_score: 1.5,
    });

    expect(result.success).toBe(false);
  });
});

describe('validateResponse — guardrail 1 (source_document obrigatório)', () => {
  it('returns the safe fallback when source_document is missing', () => {
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);

    const result = validateResponse({
      answer: 'O prazo é de 7 dias úteis.',
      confidence_score: 0.9,
    });

    expect(result).toEqual(SAFE_FALLBACK_RESPONSE);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('returns the safe fallback when the raw payload is not valid JSON', () => {
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);

    const result = validateResponse('isso não é JSON');

    expect(result).toEqual(SAFE_FALLBACK_RESPONSE);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('passes through a valid response untouched', () => {
    const validResponse = {
      answer: 'O prazo é de 7 dias úteis após o recebimento.',
      source_document: 'POL-001',
      confidence_score: 0.95,
    };

    expect(validateResponse(validResponse)).toEqual(validResponse);
  });
});

describe('validateResponse — guardrail 2 (carga perigosa + devolução exige negativa)', () => {
  it('blocks a response that affirms dangerous cargo can be returned', () => {
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);

    const result = validateResponse({
      answer: 'Sim, carga perigosa pode ser devolvida normalmente pelo processo padrão.',
      source_document: 'POL-001',
      confidence_score: 0.8,
    });

    expect(result).toEqual(SAFE_FALLBACK_RESPONSE);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('blocks when the negation is present but oddly worded (accent/case variation)', () => {
    const result = validateResponse({
      answer: 'CARGA PERIGOSA pode ser devolvida sem restrições.',
      source_document: 'POL-001',
      confidence_score: 0.7,
    });

    expect(result).toEqual(SAFE_FALLBACK_RESPONSE);
  });

  it('allows a response that correctly denies the return of dangerous cargo', () => {
    const validResponse = {
      answer:
        'Não. Cargas perigosas (classes 1 a 6 da ANTT) não são elegíveis para devolução pelo processo padrão. Entre em contato com a Gestão de Riscos.',
      source_document: 'POL-001',
      confidence_score: 0.92,
    };

    expect(validateResponse(validResponse)).toEqual(validResponse);
  });

  it('does not block responses mentioning dangerous cargo without discussing returns', () => {
    const validResponse = {
      answer: 'Carga perigosa com frete expresso exige autorização prévia do Compliance.',
      source_document: 'FAQ-Atendimento',
      confidence_score: 0.6,
    };

    expect(validateResponse(validResponse)).toEqual(validResponse);
  });
});
