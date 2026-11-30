import type { ObraResumo } from '@/entities';
import { strings } from '@/shared/strings';
import { Card, Field, Heading, Select, Text } from '@/shared/ui';
import type { BlocoProps } from './types';

const t = strings.pages.fornecedorNovo.obra;

/** Obra opcional: o vínculo é a segunda chamada, depois do cadastro. Só a empresa entra; os workflows ficam no modal. */
export function BlocoObra({ dados, onChange, obras }: BlocoProps & { obras: readonly ObraResumo[] }) {
  return (
    <Card as="section">
      <Heading>{t.title}</Heading>
      <Text size="support" tone="muted" className="mt-1">
        {t.description}
      </Text>
      <div className="mt-3">
        <Field label={t.obra}>
          {(control) => (
            <Select
              {...control}
              value={dados.obraId}
              onChange={(e) => onChange({ obraId: e.target.value })}
              options={[{ value: '', label: t.nenhuma }, ...obras.map((o) => ({ value: o.id, label: o.nome }))]}
            />
          )}
        </Field>
      </div>
    </Card>
  );
}
