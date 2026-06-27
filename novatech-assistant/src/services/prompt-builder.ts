import { readFileSync } from 'fs';
import { join } from 'path';
import type { SearchDocument, ConversationTurn } from '@/shared/types';
import { ContextBudgetError } from '@/shared/errors';

const SYSTEM_PROMPT_PATH = join(__dirname, '../../../prompts/system-prompt.md');
const MAX_TOKENS = 12500;
const TOKENS_PER_CHAR = 0.25;

function estimateTokens(text: string): number {
  return Math.ceil(text.length * TOKENS_PER_CHAR);
}

export function buildPrompt(
  question: string,
  chunks: SearchDocument[],
  history: ConversationTurn[] = []
): string {
  const systemPrompt = readFileSync(SYSTEM_PROMPT_PATH, 'utf-8');
  const chunksText = chunks.map((c) => `[${c.sourceDocument}, ${c.section}]\n${c.content}`).join('\n\n---\n\n');
  const historyText = history.map((t) => `${t.role}: ${t.content}`).join('\n');

  const full = `${systemPrompt}\n\n## Documentação relevante\n\n${chunksText}\n\n## Histórico\n${historyText}\n\n## Pergunta\n${question}`;

  if (estimateTokens(full) > MAX_TOKENS) {
    throw new ContextBudgetError(`Prompt exceeds context budget (~${MAX_TOKENS} tokens)`);
  }

  return full;
}
