'use client';
// Tabela de medidas do produto no /admin (4.8.0): a grade que aparece na aba "Medidas disponíveis" do site.
// Cada coluna é uma cota do desenho técnico (D, L, L1...), cada linha é uma referência (medida). Os valores
// ficam nos atributos da medida com o mesmo nome da coluna (lib/catalog.ts, measureValue), então renomear ou
// apagar uma coluna renomeia ou apaga o valor em todas as referências. Colar um bloco copiado do Excel numa
// célula preenche a partir dela, como numa planilha. O desenho técnico é enviado no tamanho original.
import { useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { ArrowLeft, ArrowRight, ClipboardPaste, ImagePlus, Plus, Ruler, Trash2, X } from 'lucide-react';
import { measureValue, type MeasureColumn, type MeasureTable, type Product, type Variant } from '@/lib/catalog';
import type { Uploaded } from './admin-site';

type Props = {
  product: Product;
  update: (change: Partial<Product>) => void;
  upload: (file: Blob, name: string) => Promise<Uploaded>;
  view?: (url: string) => string;
  busy: boolean;
  onError: (message: string) => void;
};
const REF = 'Medida / Referência';
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
const setAttr = (v: Variant, name: string, value: string): Variant => {
  const rest = (v.attributes || []).filter((a) => a.name !== name);
  const at = (v.attributes || []).findIndex((a) => a.name === name);
  if (!value.trim()) return { ...v, attributes: rest };
  const next = [...(v.attributes || [])];
  if (at >= 0) next[at] = { name, value };
  else next.push({ name, value });
  return { ...v, attributes: next };
};
/** Texto copiado do Excel: linhas separadas por quebra e células por tabulação. */
/** Id novo para uma medida: maior que os existentes (o mesmo esquema do botão "+ Incluir medida"). */
const freshId = (rows: Variant[]) => Math.max(Date.now(), ...rows.map((v) => v.id + 1));
const parsePaste = (t: string) => t.replace(/\r/g, '').replace(/\n+$/, '').split('\n').map((l) => l.split('\t').map((c) => c.trim()));

export function MeasuresEditor({ product, update, upload, view = (u) => u, busy, onError }: Props) {
  const m: MeasureTable | undefined = product.measures;
  const columns = m?.columns || [];
  const rows = product.variations;
  const [names, setNames] = useState<Record<number, string>>({});
  const setMeasures = (change: Partial<MeasureTable>) => update({ measures: { columns, ...(m || {}), ...change } });
  const photos = Array.from(new Set([product.image, ...product.images])).filter((u) => u && !u.endsWith('photo-pending.svg'));
  const empty = rows.reduce((n, v) => n + columns.filter((c) => !measureValue(v, c.name)).length, 0);

  function start() {
    const found: string[] = [];
    for (const v of rows) for (const a of v.attributes || []) if (a.name.trim() && a.name !== REF && !/^Col \d+$/.test(a.name) && !found.includes(a.name)) found.push(a.name);
    update({ measures: { columns: (found.length ? found : ['A']).slice(0, 40).map((name) => ({ name })), unit: 'mm' } });
  }
  function renameColumn(i: number, raw: string) {
    const name = clean(raw);
    const old = columns[i].name;
    setNames((n) => { const x = { ...n }; delete x[i]; return x; });
    if (name === old) return;
    if (!name) { onError('Dê um nome para a coluna (a letra da cota no desenho, por exemplo D ou L1).'); return; }
    if (columns.some((c, j) => j !== i && c.name === name)) { onError(`Já existe a coluna ${name}. Use outro nome.`); return; }
    update({
      measures: { ...(m as MeasureTable), columns: columns.map((c, j) => (j === i ? { ...c, name } : c)) },
      variations: rows.map((v) => ({ ...v, attributes: (v.attributes || []).map((a) => (a.name === old ? { ...a, name } : a)) })),
    });
  }
  function setGroup(i: number, group: string) {
    setMeasures({ columns: columns.map((c, j) => (j === i ? (group ? { ...c, group } : { name: c.name }) : c)) });
  }
  function moveColumn(i: number, to: number) {
    if (to < 0 || to >= columns.length) return;
    const next = [...columns];
    const [c] = next.splice(i, 1);
    next.splice(to, 0, c);
    setMeasures({ columns: next });
  }
  function removeColumn(i: number) {
    const c = columns[i];
    const filled = rows.filter((v) => measureValue(v, c.name)).length;
    if (filled && !confirm(`Apagar a coluna ${c.name} e os ${filled} valores dela?`)) return;
    update({
      measures: { ...(m as MeasureTable), columns: columns.filter((_, j) => j !== i) },
      variations: rows.map((v) => ({ ...v, attributes: (v.attributes || []).filter((a) => a.name !== c.name) })),
    });
  }
  function addColumn(name?: string) {
    let n = columns.length + 1;
    let label = name || `Cota ${n}`;
    while (columns.some((c) => c.name === label)) label = `Cota ${++n}`;
    setMeasures({ columns: [...columns, { name: label }] });
  }
  function setCell(r: number, column: string, value: string) {
    update({ variations: rows.map((v, i) => (i === r ? setAttr(v, column, value) : v)) });
  }
  function setLabel(r: number, value: string) {
    update({
      variations: rows.map((v, i) => {
        if (i !== r) return v;
        const ref = (v.attributes || []).find((a) => a.name === REF);
        // a referência gravada nos atributos acompanha o nome da medida quando era igual a ele
        const attributes = ref && ref.value === v.label ? v.attributes.map((a) => (a.name === REF ? { ...a, value } : a)) : v.attributes;
        return { ...v, label: value, attributes };
      }),
    });
  }
  const newRow = (id: number): Variant => ({ id, sku: '', label: '', weight: '', dimensions: '', attributes: [], image: null });
  function addRow() {
    update({ type: 'variable', variations: [...rows, newRow(freshId(rows))] });
  }
  function removeRow(r: number) {
    const v = rows[r];
    if (!confirm(`Apagar a referência ${v.label || r + 1} da tabela e da lista de medidas do produto?`)) return;
    update({ variations: rows.filter((_, i) => i !== r) });
  }
  /** Colar bloco do Excel a partir da célula (r, c): c = -1 é a coluna da referência. */
  function paste(e: ClipboardEvent<HTMLInputElement>, r: number, c: number) {
    const text = e.clipboardData.getData('text/plain');
    if (!/[\t\n]/.test(text.replace(/\n$/, ''))) return;
    e.preventDefault();
    const block = parsePaste(text);
    let cols: MeasureColumn[] = [...columns];
    const width = Math.max(...block.map((l) => l.length));
    while (c + width > cols.length) {
      let n = cols.length + 1, label = `Cota ${n}`;
      while (cols.some((x) => x.name === label)) label = `Cota ${++n}`;
      cols = [...cols, { name: label }];
    }
    let vars = [...rows];
    let nextId = freshId(rows);
    block.forEach((line, dr) => {
      const at = r + dr;
      if (!vars[at]) vars = [...vars, newRow(nextId++)];
      let v = vars[at];
      line.forEach((value, dc) => {
        const col = c + dc;
        if (col === -1) v = { ...v, label: value };
        else v = setAttr(v, cols[col].name, value);
      });
      vars[at] = v;
    });
    update({ type: 'variable', measures: { ...(m || { columns: [] }), columns: cols }, variations: vars });
  }
  /** Enter e setas para cima e para baixo andam na coluna, como no Excel. */
  function keys(e: KeyboardEvent<HTMLInputElement>, r: number, c: number) {
    const to = e.key === 'Enter' || e.key === 'ArrowDown' ? r + 1 : e.key === 'ArrowUp' ? r - 1 : null;
    if (to === null) return;
    const cell = document.querySelector<HTMLInputElement>(`[data-cell="${to}:${c}"]`);
    if (cell) { e.preventDefault(); cell.focus(); cell.select(); }
  }
  async function sendDrawing(file: File) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { onError('Use o desenho em PNG, JPG ou WebP.'); return; }
    if (file.size > 6_000_000) { onError('O desenho passa de 6 MB. Salve em WebP ou PNG menor.'); return; }
    try {
      const up = await upload(file, file.name || 'desenho-tecnico');
      setMeasures({ drawing: up.url });
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Não foi possível enviar o desenho.');
    }
  }

  if (!m) {
    return (
      <section className="adm-measures">
        <h2><Ruler size={20} /> Tabela de medidas</h2>
        <p className="admin-section-help">Mostra na aba “Medidas disponíveis” do site o desenho técnico grande e uma tabela com as cotas de cada referência (D, L, L1...), como no catálogo do fabricante.</p>
        <button type="button" className="admin-primary" onClick={start}><Plus size={18} /> Criar tabela de medidas</button>
      </section>
    );
  }
  return (
    <section className="adm-measures">
      <h2><Ruler size={20} /> Tabela de medidas</h2>
      <p className="admin-section-help">É o que aparece na aba “Medidas disponíveis” do site: o desenho técnico e, embaixo, uma linha por referência. Cada coluna é uma letra do desenho (cota). Dica: copie as células no Excel e cole numa célula da grade; ela se preenche a partir dali. Enter desce para a linha de baixo.</p>
      <div className="adm-measures-top">
        <div className="adm-measures-drawing">
          <strong>Desenho técnico</strong>
          {m.drawing ? (
            <figure>
              <img src={view(m.drawing)} alt="Desenho técnico da tabela de medidas" />
              <button type="button" className="adm-measures-remove" onClick={() => setMeasures({ drawing: undefined })}><X size={15} /> Tirar o desenho</button>
            </figure>
          ) : <p className="adm-measures-empty">Sem desenho. Escolha uma das fotos do produto ou envie o desenho em boa resolução.</p>}
          {photos.length > 0 && (
            <div className="adm-measures-photos" aria-label="Usar uma foto do produto como desenho">
              {photos.map((u, i) => (
                <button type="button" key={u} aria-pressed={m.drawing === u} title={`Usar a foto ${i + 1}`} onClick={() => setMeasures({ drawing: u })}>
                  <img src={view(u)} alt={`Foto ${i + 1}`} />
                </button>
              ))}
            </div>
          )}
          <label className="adm-measures-upload">
            <ImagePlus size={17} /> {busy ? 'Enviando…' : 'Enviar desenho (PNG, JPG ou WebP até 6 MB, no tamanho original)'}
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void sendDrawing(f); e.target.value = ''; }} />
          </label>
        </div>
        <div className="adm-measures-meta">
          <label>Unidade das medidas<input value={m.unit || ''} placeholder="mm" maxLength={30} onChange={(e) => setMeasures({ unit: e.target.value })} /></label>
          <label>Fonte<input value={m.source || ''} placeholder="Ex.: Catálogo Merkbak 2026, página 66" maxLength={300} onChange={(e) => setMeasures({ source: e.target.value })} /></label>
          <label>Observação (opcional)<textarea rows={2} value={m.note || ''} maxLength={1000} onChange={(e) => setMeasures({ note: e.target.value })} /></label>
          <p className="adm-measures-count">{rows.length} referência(s) · {columns.length} coluna(s){empty ? ` · ${empty} célula(s) vazia(s)` : ' · tudo preenchido'}</p>
        </div>
      </div>
      <div className="adm-measures-wrap">
        <table className="adm-measures-grid">
          <thead>
            <tr>
              <th className="adm-measures-ref">Referência</th>
              {columns.map((c, i) => (
                <th key={i}>
                  <input aria-label={`Nome da coluna ${i + 1}`} className="adm-col-name" value={names[i] ?? c.name} onChange={(e) => setNames((n) => ({ ...n, [i]: e.target.value }))} onBlur={(e) => renameColumn(i, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />
                  <input aria-label={`Grupo da coluna ${c.name} (opcional)`} className="adm-col-group" placeholder="grupo" value={c.group || ''} maxLength={80} onChange={(e) => setGroup(i, e.target.value)} />
                  <span className="adm-col-actions">
                    <button type="button" aria-label={`Mover ${c.name} para a esquerda`} disabled={i === 0} onClick={() => moveColumn(i, i - 1)}><ArrowLeft size={14} /></button>
                    <button type="button" aria-label={`Mover ${c.name} para a direita`} disabled={i === columns.length - 1} onClick={() => moveColumn(i, i + 1)}><ArrowRight size={14} /></button>
                    <button type="button" aria-label={`Apagar a coluna ${c.name}`} onClick={() => removeColumn(i)}><Trash2 size={14} /></button>
                  </span>
                </th>
              ))}
              <th className="adm-measures-add"><button type="button" onClick={() => addColumn()}><Plus size={15} /> Coluna</button></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((v, r) => (
              <tr key={v.id}>
                <th className="adm-measures-ref"><input aria-label={`Referência da linha ${r + 1}`} data-cell={`${r}:-1`} value={v.label} onChange={(e) => setLabel(r, e.target.value)} onPaste={(e) => paste(e, r, -1)} onKeyDown={(e) => keys(e, r, -1)} /></th>
                {columns.map((c, i) => (
                  <td key={i}><input aria-label={`${c.name} de ${v.label || 'linha ' + (r + 1)}`} data-cell={`${r}:${i}`} value={measureValue(v, c.name)} onChange={(e) => setCell(r, c.name, e.target.value)} onPaste={(e) => paste(e, r, i)} onKeyDown={(e) => keys(e, r, i)} /></td>
                ))}
                <td className="adm-measures-add"><button type="button" aria-label={`Apagar a referência ${v.label || r + 1}`} onClick={() => removeRow(r)}><Trash2 size={15} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="adm-measures-actions">
        <button type="button" onClick={addRow}><Plus size={16} /> Referência</button>
        <span className="adm-measures-hint"><ClipboardPaste size={16} /> Para trazer uma tabela inteira, copie no Excel as referências e as cotas e cole na primeira célula da coluna Referência.</span>
        <button type="button" className="adm-measures-drop" onClick={() => { if (confirm('Tirar a tabela de medidas deste produto? Os valores continuam guardados nas medidas; só a tabela e o desenho saem da aba.')) update({ measures: undefined }); }}><Trash2 size={15} /> Tirar a tabela do site</button>
      </div>
    </section>
  );
}
