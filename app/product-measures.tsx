'use client';
// Aba "Medidas disponíveis" com a tabela de medidas do fabricante (4.8.0, pedido das gestoras em 02/01/2027):
// o desenho técnico grande e nítido (com zoom) e, embaixo, uma linha por referência com as cotas do desenho
// (D, L, L1...). Os valores vêm dos atributos de cada medida (lib/catalog.ts, measureValue). Produtos sem
// tabela de medidas continuam com a lista simples de referências (app/experience.tsx).
import { useState } from 'react';
import { Check, Circle, ZoomIn } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { measureValue, shortName, type MeasureColumn, type Product } from '@/lib/catalog';

/** Colunas vizinhas com o mesmo grupo viram um título só na primeira linha do cabeçalho. */
function groupRuns(columns: MeasureColumn[]) {
  const runs: { group: string; span: number }[] = [];
  for (const c of columns) {
    const g = c.group?.trim() || '';
    const last = runs[runs.length - 1];
    if (last && last.group === g) last.span++;
    else runs.push({ group: g, span: 1 });
  }
  return runs;
}

export function ProductMeasures({ product, variant, onSelect }: { product: Product; variant: string; onSelect: (label: string) => void }) {
  const [zoom, setZoom] = useState(false);
  const [real, setReal] = useState(false);
  const m = product.measures!;
  const columns = m.columns.filter((c) => c.name.trim());
  const rows = product.variations;
  const grouped = columns.some((c) => c.group?.trim());
  const showWeight = rows.some((v) => v.weight?.trim());
  const showShip = rows.some((v) => v.dimensions?.trim());
  const name = shortName(product);
  // Referência única chamada "Padrão" no cadastro: na tabela aparece o código do produto (como no catálogo).
  const ref = (label: string) => (rows.length === 1 && /^padr[aã]o$/i.test(label.trim()) && product.sku ? product.sku : label);
  const note = [m.unit ? `Medidas em ${m.unit}.` : '', m.note?.trim() || '', m.source ? `Fonte: ${m.source}.` : ''].filter(Boolean).join(' ');
  return (
    <div className="measures">
      {m.drawing && (
        <figure className="measure-drawing">
          <button type="button" onClick={() => setZoom(true)} aria-label={`Ampliar o desenho técnico de ${name}`}>
            <img src={m.drawing} alt={`Desenho técnico de ${name}, com as cotas da tabela de medidas`} decoding="async" />
            <span className="measure-zoom" aria-hidden="true"><ZoomIn size={17} /> Ampliar</span>
          </button>
          <figcaption>As letras do desenho são as colunas da tabela abaixo.</figcaption>
        </figure>
      )}
      {rows.length > 0 ? (
        <div className="variant-table-wrap measure-wrap" role="region" aria-label={`Tabela de medidas de ${name}`} tabIndex={0}>
          <table className="spec-table measure-table">
            <thead>
              {grouped && (
                <tr className="measure-groups">
                  <td />
                  {groupRuns(columns).map((g, i) => (
                    <th key={i} colSpan={g.span} scope="colgroup" className={g.group ? '' : 'measure-group-empty'}>{g.group}</th>
                  ))}
                  {showWeight && <td />}
                  {showShip && <td />}
                  <td />
                </tr>
              )}
              <tr>
                <th scope="col" className="measure-ref">Referência</th>
                {columns.map((c) => <th scope="col" key={c.name}>{c.name}</th>)}
                {showWeight && <th scope="col">Peso</th>}
                {showShip && <th scope="col">Dimensões de envio</th>}
                <th scope="col" className="measure-pick"><span className="sr-only">Seleção</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => {
                const chosen = variant === v.label;
                return (
                  <tr key={v.id} className={chosen ? 'chosen-row' : ''} onClick={() => onSelect(v.label)}>
                    <th scope="row" className="measure-ref">{ref(v.label)}</th>
                    {columns.map((c) => <td key={c.name}>{measureValue(v, c.name) || '-'}</td>)}
                    {showWeight && <td>{v.weight || '-'}</td>}
                    {showShip && <td>{v.dimensions || '-'}</td>}
                    <td className="measure-pick">
                      <button type="button" className="text-action" aria-pressed={chosen} aria-label={chosen ? `${ref(v.label)} selecionada` : `Selecionar ${ref(v.label)}`} onClick={(e) => { e.stopPropagation(); onSelect(v.label); }}>
                        {chosen ? <Check size={15} /> : <Circle size={14} className="measure-pick-dot" aria-hidden="true" />}
                        <span className="measure-pick-text">{chosen ? 'Selecionada' : 'Selecionar'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      {note && <p className="micro measure-note">{note}</p>}
      {m.drawing && (
        <Dialog open={zoom} onOpenChange={(o) => { setZoom(o); if (!o) setReal(false); }}>
          <DialogContent className="image-dialog measure-dialog">
            <DialogTitle className="sr-only">Desenho técnico de {name}</DialogTitle>
            <DialogDescription className="sr-only">Desenho técnico ampliado, com as cotas da tabela de medidas.</DialogDescription>
            <div className={`measure-zoom-box${real ? ' real' : ''}`}>
              <img src={m.drawing} alt={`Desenho técnico de ${name}`} onClick={() => setReal((r) => !r)} />
            </div>
            <p className="measure-zoom-hint">{real ? 'Tamanho real: arraste ou role para ver todo o desenho. Toque na imagem para ajustar à tela.' : 'Toque na imagem para ver em tamanho real.'}</p>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
