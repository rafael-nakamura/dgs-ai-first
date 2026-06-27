export interface QueryRequest {
  question: string;
  conversationHistory?: ConversationTurn[];
}

export interface QueryResponse {
  answer: string;
  source_document: string;
  confidence: 'high' | 'medium' | 'low';
  warning: string | null;
}

export interface ConversationTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface SearchDocument {
  id: string;
  content: string;
  sourceDocument: string;
  section: string;
  vigente: boolean;
  contentVector?: number[];
}

export interface FeedbackRequest {
  queryId: string;
  isCorrect: boolean;
  comment?: string;
}

export interface FeedbackResponse {
  id: string;
  recorded: boolean;
}

export type CustomerTier = 'Gold' | 'Silver' | 'Standard';
