# Skill: React Components

**Nível:** Domain
**Quando usar:** Ao criar componentes React para o painel web
**Depende de:** `foundation/typescript-conventions`

---

> A ser detalhado pelo Tech Lead / Dev Sênior.

## Regras prescritivas

- Componentes funcionais com TypeScript — sem class components
- Props tipadas com interface dedicada (PascalCase + `Props` sufixo)
- Estilos com CSS Modules ou Tailwind — sem `style` inline
- Sem lógica de negócio em componentes — use custom hooks

## Template básico

```typescript
interface ResponseCardProps {
  answer: string;
  sourceDocument: string;
  confidence: 'high' | 'medium' | 'low';
}

export function ResponseCard({ answer, sourceDocument, confidence }: ResponseCardProps) {
  return (
    <div className={styles.card}>
      <p>{answer}</p>
      <span>{sourceDocument}</span>
    </div>
  );
}
```
