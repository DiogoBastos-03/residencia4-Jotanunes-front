import { useState } from 'react';
import { BuildingStorefrontIcon, ChevronDownIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import type { FornecedorResumo } from '@/entities';
import { formatCnpj } from '@/shared/lib';
import { strings } from '@/shared/strings';
import { Badge, BadgeGroup, EmptyState, Icon, Mono, Table, type TableColumn } from '@/shared/ui';
import { EnviosDaEmpresa } from './EnviosDaEmpresa';

const t = strings.pages.obra.fornecedores;

type FornecedoresDaObraProps = {
  obraId: string;
  fornecedores: readonly FornecedorResumo[];
  onDesvincular: (f: FornecedorResumo) => void;
};

/** Fornecedores vinculados à obra. A linha abre os formulários já enviados; o botão desvincula. */
export function FornecedoresDaObra({ obraId, fornecedores, onDesvincular }: FornecedoresDaObraProps) {
  const [aberta, setAberta] = useState<string | null>(null);

  function alternar(id: string) {
    setAberta((atual) => (atual === id ? null : id));
  }

  const colunas: readonly TableColumn<FornecedorResumo>[] = [
    {
      key: 'fornecedor',
      header: t.colunas.fornecedor,
      tone: 'strong',
      mobile: 'title',
      cell: (f) => {
        const aberto = aberta === f.id;
        return (
          <button
            type="button"
            aria-expanded={aberto}
            aria-label={aberto ? t.recolher(f.razaoSocial) : t.expandir(f.razaoSocial)}
            onClick={() => alternar(f.id)}
            className="focus-ring inline-flex max-w-full items-center gap-2 rounded-control text-left font-medium text-ink"
          >
            <Icon icon={aberto ? ChevronDownIcon : ChevronRightIcon} size={16} className="row-affordance" />
            <span className="min-w-0">{f.razaoSocial}</span>
          </button>
        );
      },
    },
    { key: 'cnpj', header: t.colunas.cnpj, nowrap: true, cell: (f) => <Mono>{formatCnpj(f.cnpj)}</Mono> },
    { key: 'tipo', header: t.colunas.tipo, cell: (f) => <BadgeGroup statuses={f.tipos} /> },
    { key: 'situacao', header: t.colunas.situacao, mobile: 'badge', cell: (f) => (f.bloqueado ? <Badge status="bloqueado" /> : null) },
  ];

  if (fornecedores.length === 0) return <EmptyState icon={BuildingStorefrontIcon} title={t.vazioTitle} description={t.vazioDescription} />;
  return (
    <Table
      caption={t.caption}
      columns={colunas}
      rows={fornecedores}
      rowKey={(f) => f.id}
      action={{ label: () => t.desvincular, describe: (f) => f.razaoSocial, onClick: onDesvincular }}
      expanded={{
        isExpanded: (f) => aberta === f.id,
        onToggle: (f) => alternar(f.id),
        render: (f) => <EnviosDaEmpresa obraId={obraId} empresaId={f.id} empresaNome={f.razaoSocial} />,
      }}
    />
  );
}
