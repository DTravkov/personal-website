import type { ReactNode } from "react";

export type DefinitionItem = {
  term: string;
  description: ReactNode;
};

type DefinitionListProps = {
  items: ReadonlyArray<DefinitionItem>;
  className?: string;
};

/** Term/description pairs rendered as a semantic description list. */
export function DefinitionList({ items, className }: DefinitionListProps) {
  return (
    <dl className={className}>
      {items.map((item) => (
        <div key={item.term}>
          <dt>{item.term}</dt>
          <dd>{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}
