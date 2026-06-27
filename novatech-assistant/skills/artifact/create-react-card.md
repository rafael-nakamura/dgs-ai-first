# Skill: Create React Card

**Nível:** Artifact
**Quando usar:** Ao criar componentes de card de resposta ou feedback para o painel web
**Depende de:** `domain/react-components`, `foundation/typescript-conventions`

---

> A ser detalhado pelo Dev / Tech Lead.

## Quando usar esta skill

- Componente que exibe uma resposta do assistente com fonte e confiança
- Componente de formulário de feedback (resposta incorreta)
- Qualquer card no painel web que consuma dados da API

## Template

```typescript
// Sempre tipar props explicitamente
interface ResponseCardProps {
  answer: string;
  sourceDocument: string;
  confidence: 'high' | 'medium' | 'low';
  warning?: string;
  onFeedback?: (isCorrect: boolean) => void;
}

export function ResponseCard({ answer, sourceDocument, confidence, warning, onFeedback }: ResponseCardProps) {
  // ...
}
```
