import { z } from 'zod';
import { logger } from '@/shared/logger';

/**
 * Structured output schema para respostas do assistente.
 * `.strict()` rejeita qualquer campo além dos três esperados — um LLM que
 * "vaza" campos extras (ex: raciocínio interno, metadata de debug) falha a
 * validação em vez de ser aceito silenciosamente.
 */
export const StructuredResponseSchema = z
  .object({
    answer: z.string().trim().min(1, 'answer não pode ser vazio'),
    source_document: z.string().trim().min(1, 'source_document é obrigatório e não pode ser vazio'),
    confidence_score: z.number().min(0, 'confidence_score deve estar entre 0 e 1').max(1, 'confidence_score deve estar entre 0 e 1'),
  })
  .strict();

export type StructuredResponse = z.infer<typeof StructuredResponseSchema>;

export const SAFE_FALLBACK_RESPONSE: StructuredResponse = {
  answer:
    'Não foi possível validar esta resposta com segurança. Por favor, contate o atendimento humano ou reformule sua pergunta.',
  source_document: 'N/A',
  confidence_score: 0,
};

// Normaliza acentos e caixa antes de aplicar os regexes de guardrail, para que
// "não", "nao" e "NÃO" — ou "devolução"/"devolucao" — sejam tratados como
// equivalentes.
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

const DANGEROUS_CARGO_PATTERN =
  /\b(cargas?|produtos?|mercadorias?)\s+perigosas?\b|\bcarga\s+classificada\s+como\s+perigosa\b|\bclasses?\s+(1|2|3|4|5|6)\s+(da\s+)?antt\b/;

const RETURN_PATTERN = /\bdevolu[cç][aã]o\b|\bdevolv[êe]r?\b|\bdevolvid[ao]s?\b/;

// Frases que satisfazem a "negativa obrigatória" exigida pelo guardrail.
// Cobre variações de "não pode/não é elegível/vedado/proibido/exceção" em vez
// de depender de uma única formulação exata.
const NEGATION_PATTERN =
  /\bnao\s+(e|sao)\s+elegiv(el|eis)\b|\bnao\s+e\s+possivel\b|\bnao\s+pode(m)?\b|\bnao\s+e\s+permitid[ao]\b|\bnao\s+e\s+aceit[ao]\b|\bvedad[ao]s?\b|\bproibid[ao]s?\b|\bnao\s+elegiv(el|eis)\b|\bexcecao\b/;

function violatesDangerousCargoReturnGuardrail(answer: string): boolean {
  const normalized = normalize(answer);
  const mentionsDangerousCargo = DANGEROUS_CARGO_PATTERN.test(normalized);
  const mentionsReturn = RETURN_PATTERN.test(normalized);

  if (!mentionsDangerousCargo || !mentionsReturn) {
    return false;
  }

  return !NEGATION_PATTERN.test(normalized);
}

function safeJsonParse(raw: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

/**
 * Camada determinística do harness: valida o structured output do modelo
 * contra o schema e aplica os guardrails de conteúdo. O prompt já instrui o
 * modelo a preencher `source_document` e a negar devolução de carga perigosa
 * — isso é probabilístico e pode falhar. Esta função é o backstop
 * determinístico: qualquer falha é logada com o motivo e substituída por uma
 * resposta padrão segura, nunca apenas registrada.
 */
export function validateResponse(raw: unknown): StructuredResponse {
  const candidate = typeof raw === 'string' ? safeJsonParse(raw) : { ok: true as const, value: raw };

  if (!candidate.ok) {
    logger.warn({ raw }, 'response-validator: resposta rejeitada — JSON inválido');
    return SAFE_FALLBACK_RESPONSE;
  }

  const schemaResult = StructuredResponseSchema.safeParse(candidate.value);
  if (!schemaResult.success) {
    const reason = schemaResult.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    logger.warn({ reason, raw: candidate.value }, 'response-validator: resposta rejeitada — schema inválido');
    return SAFE_FALLBACK_RESPONSE;
  }

  const response = schemaResult.data;

  if (violatesDangerousCargoReturnGuardrail(response.answer)) {
    logger.warn(
      { answer: response.answer },
      'response-validator: resposta bloqueada — guardrail carga-perigosa+devolução (negativa obrigatória ausente)'
    );
    return SAFE_FALLBACK_RESPONSE;
  }

  return response;
}
