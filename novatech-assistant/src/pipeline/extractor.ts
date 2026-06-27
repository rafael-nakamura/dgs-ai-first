// Extrai texto de PDFs, DOCX e HTML para o pipeline de ingestão
// TODO: implementar com pdf-parse, mammoth, cheerio

export interface ExtractedDocument {
  id: string;
  filename: string;
  content: string;
  mimeType: string;
  extractedAt: string;
}

export async function extractText(_filePath: string): Promise<ExtractedDocument> {
  throw new Error('Not implemented');
}
