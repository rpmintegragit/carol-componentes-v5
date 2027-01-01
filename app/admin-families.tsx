'use client';
// Aba "Famílias" do /admin (V4 4.3.0): classificar em massa a família de cada produto.
// Dois caminhos que publicam do mesmo jeito (cópia de segurança antes, desfazer depois):
//  - na tela: marcar produtos na coluna da esquerda e mandar para a família da direita
//    (botão da setinha, menu "Mover para" ou arrastar e soltar);
//  - pela planilha: baixar o modelo, preencher código e família, enviar, conferir e aplicar.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, Ban, Check, CircleAlert, CircleCheck, Download, FileSpreadsheet, FolderPlus, Layers, LoaderCircle, MousePointerClick,
  RotateCcw, Search, Shapes, Undo2, X,
} from 'lucide-react';
import { shortName, cardImage, normalize, type Product } from '@/lib/catalog';
import {
  applyFamilies, changesFrom, checkRows, cleanFamilyName, familyKey, familyList, familyOf, planLines, planText,
  type CheckedRow, type FamilyChanges,
} from '@/lib/families';
import { downloadFamilySheet, downloadProblems, readFamilySheet } from '@/lib/families-excel';
import { friendlyError } from '@/lib/friendly-error';
import { DropZone, Intro, SaveBar, Toggle, type SiteTools } from './admin-site';
import { resolveLines, type ProductLine } from '@/lib/site-settings';

type Undo = { snapshot: Map<number, Pick<Product, 'categories' | 'section'>>; lines: ProductLine[] | null; count: number };
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;

export function FamiliesEditor(t: SiteTools) {
  const [mode, setMode] = useState<'tela' | 'planilha'>('tela');
  const [sync, setSync] = useState(true);
  const [undo, setUndo] = useState<Undo | null>(null);
  const families = familyList(t.products);
  const single = families.filter((f) => f.count === 1).length;

  /** Publica as mudanças (catálogo e, se ligado, linhas do menu) e guarda o desfazer. */
  async function publish(changes: FamilyChanges, origin: string) {
    const before = t.products;
    const after = applyFamilies(before, changes);
    const changed = after.filter((p, i) => p !== before[i]).map((p) => p.id);
    if (!changed.length) throw Error('Nada para aplicar: esses produtos já estão nessas famílias.');
    const ids = new Set(changed);
    const snapshot = new Map(before.filter((p) => ids.has(p.id)).map((p) => [p.id, { categories: p.categories, section: p.section }]));
    const plan = sync ? planLines(before, after, t.site.lines, changed) : null;
    const message = `${plural(changed.length, 'produto mudou', 'produtos mudaram')} de família ${origin}.`;
    await t.saveCatalog(after, message);
    setUndo({ snapshot, lines: null, count: changed.length });
    if (plan?.changed) {
      const linesBefore = structuredClone(t.site.lines);
      await t.save({ ...t.site, lines: plan.lines }, `${message} Linhas do menu atualizadas: ${planText(plan) || 'famílias renomeadas nos grupos'}.`);
      setUndo({ snapshot, lines: linesBefore, count: changed.length });
    }
  }
  const revert = () => t.run(async () => {
    if (!undo) return;
    const restored = t.products.map((p) => { const s = undo.snapshot.get(p.id); return s ? { ...p, ...s } : p; });
    await t.saveCatalog(restored, `Desfeito: ${plural(undo.count, 'produto voltou', 'produtos voltaram')} para a família anterior.`);
    if (undo.lines) {
      await t.save({ ...t.site, lines: undo.lines }, `Desfeito: ${plural(undo.count, 'produto voltou', 'produtos voltaram')} para a família e as linhas do menu de antes.`);
    }
    setUndo(null);
  });

  return (
    <div className="adm-panel">
      <Intro icon={<Shapes size={26} />} title="Famílias dos produtos">
        A família agrupa os produtos no catálogo, nos filtros e nas linhas da faixa azul do topo. Aqui você classifica vários produtos de uma vez: marcando na tela ou pela planilha Excel. Antes de publicar o sistema guarda uma cópia, e você pode desfazer.
      </Intro>
      <div className="adm-fam-stats" aria-label="Resumo das famílias">
        <span><strong>{t.products.length.toLocaleString('pt-BR')}</strong> produtos</span>
        <span><strong>{families.length}</strong> famílias</span>
        <span><strong>{single}</strong> {single === 1 ? 'família com um produto só' : 'famílias com um produto só'}</span>
      </div>
      {undo && (
        <div className="adm-alert adm-alert-ok" role="status">
          <CircleCheck size={19} />
          <span><strong>{plural(undo.count, 'produto mudou', 'produtos mudaram')} de família.</strong> Se foi engano, dá para voltar como estava.</span>
          <button type="button" disabled={t.busy} onClick={revert}><Undo2 size={16} /> Desfazer</button>
          <button type="button" className="adm-icon-button" aria-label="Fechar aviso" onClick={() => setUndo(null)}><X size={16} /></button>
        </div>
      )}
      <div className="adm-fam-modes" role="tablist" aria-label="Como classificar">
        <button type="button" role="tab" aria-selected={mode === 'tela'} onClick={() => setMode('tela')}><MousePointerClick size={19} /><span><strong>Classificar na tela</strong><small>Marque os produtos e mande para a família</small></span></button>
        <button type="button" role="tab" aria-selected={mode === 'planilha'} onClick={() => setMode('planilha')}><FileSpreadsheet size={19} /><span><strong>Planilha Excel</strong><small>Muitos produtos de uma vez: código e família</small></span></button>
      </div>
      <div className="adm-card adm-fam-sync">
        <Toggle checked={sync} onChange={setSync} label="Atualizar as linhas do menu junto (recomendado)" hint="A peça entra na linha da faixa azul onde a família nova aparece e sai da linha da família antiga." />
      </div>
      {mode === 'tela' ? <Classifier t={t} sync={sync} publish={publish} /> : <SheetImport t={t} sync={sync} publish={publish} />}
    </div>
  );
}

// =====================================================================
// CLASSIFICAR NA TELA
// =====================================================================
function Classifier({ t, sync, publish }: { t: SiteTools; sync: boolean; publish: (c: FamilyChanges, origin: string) => Promise<void> }) {
  const [draft, setDraft] = useState<FamilyChanges>(() => new Map());
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [query, setQuery] = useState('');
  const [from, setFrom] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);
  const [target, setTarget] = useState('');
  const [famQuery, setFamQuery] = useState('');
  const [extra, setExtra] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const [over, setOver] = useState('');
  const [said, setSaid] = useState('');
  const [limit, setLimit] = useState(120);
  const dragIds = useRef<number[]>([]);
  const { setDirty } = t;
  useEffect(() => { setDirty(draft.size > 0); }, [draft.size, setDirty]);
  useEffect(() => () => setDirty(false), [setDirty]);

  const byId = useMemo(() => new Map(t.products.map((p) => [p.id, p])), [t.products]);
  const now = (p: Product) => draft.get(p.id) ?? familyOf(p);
  const listed = familyList(t.products, draft);
  const allFamilies = [...listed, ...extra.filter((n) => !listed.some((f) => familyKey(f.name) === familyKey(n))).map((name) => ({ id: 0, name, slug: '', count: 0 }))];
  const q = normalize(query.trim());
  const rows = t.products
    .filter((p) => (!from || familyKey(now(p)) === familyKey(from)) && (!onlyPending || draft.has(p.id)) && (!q || normalize(`${p.name} ${p.sku} ${p.brand} ${now(p)}`).includes(q)))
    .sort((a, b) => now(a).localeCompare(now(b), 'pt-BR') || shortName(a).localeCompare(shortName(b), 'pt-BR'));
  const fq = familyKey(famQuery);
  const famRows = allFamilies.filter((f) => !fq || familyKey(f.name).includes(fq));
  const allShown = rows.length > 0 && rows.every((p) => selected.has(p.id));

  function move(ids: number[], family: string) {
    const name = cleanFamilyName(family);
    if (!ids.length || !name) return;
    setDraft((d) => {
      const next = new Map(d);
      for (const id of ids) { const p = byId.get(id); if (!p) continue; if (familyKey(familyOf(p)) === familyKey(name)) next.delete(id); else next.set(id, name); }
      return next;
    });
    setSelected(new Set());
    setSaid(`${plural(ids.length, 'produto', 'produtos')} para ${name}. Falta publicar.`);
  }
  const toggle = (id: number) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  function createFamily() {
    const name = cleanFamilyName(newName);
    if (!name) return;
    const existing = allFamilies.find((f) => familyKey(f.name) === familyKey(name));
    if (!existing) setExtra((x) => [...x, name]);
    setTarget(existing?.name || name);
    setNewName('');
    setSaid(existing ? `A família ${existing.name} já existe e foi escolhida.` : `Família ${name} criada. Agora mande produtos para ela.`);
  }
  const after = useMemo(() => applyFamilies(t.products, draft), [t.products, draft]);
  const changedIds = after.filter((p, i) => p !== t.products[i]).map((p) => p.id);
  const plan = sync && changedIds.length ? planLines(t.products, after, t.site.lines, changedIds) : null;
  const pendingGroups = [...draft.entries()].reduce((m, [id, f]) => m.set(f, [...(m.get(f) || []), id]), new Map<string, number[]>());
  const save = () => t.run(async () => { await publish(draft, 'pela tela'); setDraft(new Map()); setExtra([]); setSaid(''); });

  return (
    <>
      <div className="adm-classifier">
        <section className="adm-card adm-cls-products" aria-label="Produtos">
          <h3 className="adm-card-title">1. Marque os produtos</h3>
          <div className="adm-cls-filters">
            <label className="adm-search-field"><Search size={18} /><input placeholder="Buscar por nome, código ou marca" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(120); }} aria-label="Buscar produtos" /></label>
            <label className="adm-select-label">Família de hoje
              <select value={from} onChange={(e) => { setFrom(e.target.value); setLimit(120); }}>
                <option value="">Todas as famílias</option>
                {allFamilies.map((f) => <option key={f.name} value={f.name}>{f.name} ({f.count})</option>)}
              </select>
            </label>
          </div>
          <div className="adm-cls-bar">
            <label className="admin-check"><input type="checkbox" checked={allShown} onChange={(e) => setSelected(e.target.checked ? new Set([...selected, ...rows.map((p) => p.id)]) : new Set([...selected].filter((id) => !rows.some((p) => p.id === id))))} /> <span>Marcar os {rows.length} da lista</span></label>
            {draft.size > 0 && <label className="admin-check"><input type="checkbox" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} /> <span>Só os que vão mudar ({draft.size})</span></label>}
            <span className="adm-cls-count">{selected.size ? plural(selected.size, 'marcado', 'marcados') : 'Nenhum marcado'}</span>
          </div>
          {selected.size > 0 && (
            <div className="adm-cls-moveto">
              <span>Mover {plural(selected.size, 'marcado', 'marcados')} para</span>
              <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Família de destino">
                <option value="">Escolha a família</option>
                {allFamilies.map((f) => <option key={f.name} value={f.name}>{f.name}</option>)}
              </select>
              <button type="button" className="admin-primary" disabled={!target} onClick={() => move([...selected], target)}>Mover <ArrowRight size={17} /></button>
              <button type="button" onClick={() => setSelected(new Set())}>Desmarcar</button>
            </div>
          )}
          <ul className="adm-cls-list">
            {rows.slice(0, limit).map((p) => {
              const pending = draft.get(p.id);
              return (
                <li
                  key={p.id}
                  className={`${selected.has(p.id) ? 'on' : ''}${pending ? ' pending' : ''}`}
                  draggable
                  onDragStart={(e) => {
                    dragIds.current = selected.has(p.id) ? [...selected] : [p.id];
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(dragIds.current.length));
                  }}
                >
                  <label className="adm-cls-row">
                    <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                    <img src={cardImage(p.image)} alt="" loading="lazy" onError={(e) => { e.currentTarget.src = p.image; }} />
                    <span>
                      <strong>{shortName(p)}</strong>
                      <small>{p.sku || 'sem código'}</small>
                      {pending ? <em className="adm-cls-change">{familyOf(p)} <ArrowRight size={12} /> {pending}</em> : <em>{familyOf(p) || 'Sem família'}</em>}
                    </span>
                  </label>
                  {pending && <button type="button" className="adm-icon-button" title="Desfazer esta mudança" aria-label={`Desfazer a mudança de ${shortName(p)}`} onClick={() => setDraft((d) => { const n = new Map(d); n.delete(p.id); return n; })}><RotateCcw size={15} /></button>}
                </li>
              );
            })}
            {!rows.length && <li className="adm-empty">Nenhum produto com esse filtro.</li>}
          </ul>
          {rows.length > limit && <button type="button" className="adm-add" onClick={() => setLimit((n) => n + 120)}>Mostrar mais {Math.min(120, rows.length - limit)} produtos</button>}
        </section>

        <div className="adm-cls-arrow">
          <button type="button" className="admin-primary" disabled={!selected.size || !target} onClick={() => move([...selected], target)} aria-label={target ? `Mover os marcados para ${target}` : 'Escolha a família de destino'} title={!selected.size ? 'Marque produtos à esquerda' : !target ? 'Escolha a família à direita' : `Mover para ${target}`}>
            <ArrowRight size={26} />
          </button>
          <small>{!selected.size ? 'Marque produtos' : !target ? 'Escolha a família' : `Mover ${selected.size}`}</small>
        </div>

        <section className="adm-card adm-cls-families" aria-label="Famílias">
          <h3 className="adm-card-title">2. Escolha a família</h3>
          <label className="adm-search-field"><Search size={18} /><input placeholder="Buscar família" value={famQuery} onChange={(e) => setFamQuery(e.target.value)} aria-label="Buscar família" /></label>
          <div className="adm-cls-fams" role="radiogroup" aria-label="Família de destino">
            {famRows.map((f) => {
              const on = familyKey(target) === familyKey(f.name);
              return (
                <div className="adm-cls-fam-wrap" key={f.name}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={`adm-cls-fam${on ? ' on' : ''}${over === f.name ? ' over' : ''}`}
                    onClick={() => setTarget(f.name)}
                    onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOver(f.name); }}
                    onDragLeave={() => setOver('')}
                    onDrop={(e) => { e.preventDefault(); setOver(''); move(dragIds.current, f.name); dragIds.current = []; }}
                  >
                    <span><strong>{f.name}</strong><small>{plural(f.count, 'produto', 'produtos')}</small></span>
                    {on && <Check size={18} />}
                  </button>
                  {on && selected.size > 0 && <button type="button" className="adm-cls-go" onClick={() => move([...selected], f.name)}>Mover {plural(selected.size, 'marcado', 'marcados')} para cá <ArrowRight size={15} /></button>}
                </div>
              );
            })}
            {!famRows.length && <p className="adm-empty">Nenhuma família com esse nome. Crie abaixo.</p>}
          </div>
          <div className="adm-cls-new">
            <label>Nova família
              <input value={newName} maxLength={80} placeholder="Ex.: Arruelas de pressão" onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); createFamily(); } }} />
            </label>
            <button type="button" disabled={!newName.trim()} onClick={createFamily}><FolderPlus size={17} /> Criar</button>
          </div>
          <p className="adm-help">Dica: no computador, você também pode arrastar os produtos marcados e soltar em cima da família.</p>
        </section>
      </div>
      <p className="adm-sr" aria-live="polite">{said}</p>

      {draft.size > 0 && (
        <section className="adm-card adm-cls-pending" aria-label="Mudanças ainda não publicadas">
          <h3 className="adm-card-title"><Layers size={18} /> {plural(draft.size, 'mudança', 'mudanças')} para publicar</h3>
          <ul>
            {[...pendingGroups.entries()].map(([family, ids]) => (
              <li key={family}><strong>{family}</strong>: {ids.slice(0, 8).map((id) => shortName(byId.get(id)!)).join(', ')}{ids.length > 8 ? ` e mais ${ids.length - 8}` : ''}</li>
            ))}
          </ul>
          {plan && <p className="adm-help">{plan.changed ? `Linhas do menu: ${planText(plan)}.` : 'As linhas do menu não mudam.'}{plan.outside ? ` ${plural(plan.outside, 'produto fica', 'produtos ficam')} fora das linhas do menu (continuam no catálogo e em Mais famílias).` : ''}</p>}
        </section>
      )}
      <SaveBar dirty={draft.size > 0} busy={t.busy} onSave={save} onDiscard={() => { setDraft(new Map()); setExtra([]); setSaid(''); }} what="famílias" />
    </>
  );
}

// =====================================================================
// PLANILHA EXCEL
// =====================================================================
type Check = { rows: CheckedRow[]; file: string; sheet: string };
const STATUS: Record<CheckedRow['status'], { label: string; icon: typeof CircleCheck }> = {
  muda: { label: 'Muda de família', icon: ArrowRight },
  nova: { label: 'Família nova', icon: FolderPlus },
  igual: { label: 'Sem mudança', icon: Check },
  erro: { label: 'Com problema', icon: Ban },
};

function SheetImport({ t, sync, publish }: { t: SiteTools; sync: boolean; publish: (c: FamilyChanges, origin: string) => Promise<void> }) {
  const [check, setCheck] = useState<Check | null>(null);
  const [filter, setFilter] = useState<'todas' | CheckedRow['status']>('todas');
  const [allowNew, setAllowNew] = useState(false);
  const [reading, setReading] = useState('');
  const [error, setError] = useState('');
  const [limit, setLimit] = useState(200);
  const { setDirty } = t;
  useEffect(() => { setDirty(!!check); }, [check, setDirty]);
  useEffect(() => () => setDirty(false), [setDirty]);

  const read = async (file: File) => {
    setError(''); setReading(`Lendo ${file.name}…`); setCheck(null);
    try {
      const { rows, sheet } = await readFamilySheet(file);
      const checked = checkRows(rows, t.products);
      setCheck({ rows: checked, file: file.name, sheet }); setFilter('todas'); setAllowNew(false); setLimit(200);
    } catch (e) { setError(friendlyError(e, 'Não foi possível ler a planilha.')); }
    finally { setReading(''); }
  };
  const count = (s: CheckedRow['status']) => check?.rows.filter((r) => r.status === s).length || 0;
  const changes = check ? changesFrom(check.rows, allowNew) : new Map<number, string>();
  const after = useMemo(() => (check ? applyFamilies(t.products, changes) : t.products), [check, allowNew, t.products]); // eslint-disable-line react-hooks/exhaustive-deps
  const changedIds = after.filter((p, i) => p !== t.products[i]).map((p) => p.id);
  const plan = sync && changedIds.length ? planLines(t.products, after, t.site.lines, changedIds) : null;
  const shown = check ? check.rows.filter((r) => filter === 'todas' || r.status === filter) : [];
  const newFamilies = check ? [...new Set(check.rows.filter((r) => r.status === 'nova').map((r) => r.to!))] : [];
  const apply = () => t.run(async () => { await publish(changes, 'pela planilha'); setCheck(null); });

  return (
    <div className="adm-sheet">
      <div className="adm-sheet-steps">
        <section className="adm-card">
          <h3 className="adm-card-title"><span className="adm-step">1</span> Baixe a planilha</h3>
          <p className="adm-help">O modelo já vem com exemplos reais para seguir. A planilha completa traz todos os produtos com a família de hoje: é só trocar a coluna Família dos que precisam mudar.</p>
          <div className="adm-inline-actions">
            <button type="button" className="admin-primary" disabled={t.busy} onClick={() => t.run(() => downloadFamilySheet(t.products, resolveLines(t.site.lines, t.products), 'exemplos'))}><Download size={17} /> Modelo com exemplos</button>
            <button type="button" disabled={t.busy} onClick={() => t.run(() => downloadFamilySheet(t.products, resolveLines(t.site.lines, t.products), 'completa'))}><Download size={17} /> Todos os produtos ({t.products.length})</button>
          </div>
        </section>
        <section className="adm-card">
          <h3 className="adm-card-title"><span className="adm-step">2</span> Preencha</h3>
          <ul className="adm-sheet-help">
            <li><strong>Coluna A:</strong> código do produto (SKU), como aparece no site. Código de uma medida também vale.</li>
            <li><strong>Coluna B:</strong> a família. Escolha na setinha da célula ou digite; acento e maiúscula não importam.</li>
            <li>As colunas C e D são só para conferir. A aba Como preencher explica tudo.</li>
          </ul>
        </section>
        <section className="adm-card">
          <h3 className="adm-card-title"><span className="adm-step">3</span> Envie para conferir</h3>
          {reading ? <div className="adm-progress"><LoaderCircle className="spin" size={18} /> {reading}</div>
            : <DropZone accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onFile={read} disabled={t.busy} title="Enviar a planilha preenchida" hint="Arraste o arquivo .xlsx para cá ou escolha no computador. Nada muda antes da sua confirmação." />}
          {error && <p className="adm-check block" role="alert"><Ban size={17} /> {error}</p>}
        </section>
      </div>

      {check && (
        <section className="adm-card adm-sheet-report" aria-label="Conferência da planilha">
          <div className="adm-sheet-report-head">
            <div>
              <h3 className="adm-card-title"><FileSpreadsheet size={19} /> Conferência de {check.file}</h3>
              <p className="adm-help">{plural(check.rows.length, 'linha lida', 'linhas lidas')} da aba {check.sheet}. Confira e aplique: só as linhas válidas são usadas.</p>
            </div>
            <button type="button" onClick={() => setCheck(null)}><X size={16} /> Cancelar</button>
          </div>
          <div className="adm-sheet-counts" role="group" aria-label="Filtrar linhas">
            <button type="button" aria-pressed={filter === 'todas'} onClick={() => setFilter('todas')}><strong>{check.rows.length}</strong><span>Todas</span></button>
            {(['muda', 'nova', 'igual', 'erro'] as const).map((s) => {
              const Icon = STATUS[s].icon;
              return <button type="button" key={s} className={s} aria-pressed={filter === s} onClick={() => setFilter(s)} disabled={!count(s)}><strong>{count(s)}</strong><span><Icon size={14} /> {STATUS[s].label}</span></button>;
            })}
          </div>
          {newFamilies.length > 0 && (
            <div className="adm-note">
              <CircleAlert size={18} />
              <div>
                <p><strong>{plural(newFamilies.length, 'família nova', 'famílias novas')} na planilha:</strong> {newFamilies.join(', ')}.</p>
                <label className="admin-check"><input type="checkbox" checked={allowNew} onChange={(e) => setAllowNew(e.target.checked)} /> <span>Criar {newFamilies.length === 1 ? 'esta família' : 'estas famílias'} e mover os produtos para {newFamilies.length === 1 ? 'ela' : 'elas'}</span></label>
                <small>Sem marcar, essas linhas ficam de fora. Se for erro de digitação, corrija a planilha e envie de novo.</small>
              </div>
            </div>
          )}
          <div className="adm-sheet-table" role="table" aria-label="Linhas da planilha">
            <div className="adm-sheet-tr head" role="row"><span role="columnheader">Linha</span><span role="columnheader">Código</span><span role="columnheader">Produto</span><span role="columnheader">Resultado</span></div>
            {shown.slice(0, limit).map((r) => {
              const Icon = STATUS[r.status].icon;
              const skipped = r.status === 'nova' && !allowNew;
              return (
                <div className={`adm-sheet-tr ${r.status}${skipped ? ' skipped' : ''}`} role="row" key={r.row}>
                  <span role="cell">{r.row}</span>
                  <span role="cell"><code>{r.code || '(vazio)'}</code></span>
                  <span role="cell">{r.productName || <em>não encontrado</em>}</span>
                  <span role="cell" className="adm-sheet-msg"><Icon size={15} /> {r.message}{skipped ? ' Fica de fora: marque a opção acima para criar.' : ''}</span>
                </div>
              );
            })}
            {!shown.length && <p className="adm-empty">Nenhuma linha neste filtro.</p>}
          </div>
          {shown.length > limit && <button type="button" className="adm-add" onClick={() => setLimit((n) => n + 200)}>Mostrar mais linhas</button>}
          {plan && <p className="adm-help">{plan.changed ? `Linhas do menu: ${planText(plan)}.` : 'As linhas do menu não mudam.'}{plan.outside ? ` ${plural(plan.outside, 'produto fica', 'produtos ficam')} fora das linhas do menu (continuam no catálogo).` : ''}</p>}
          <div className="adm-sheet-actions">
            {count('erro') > 0 && <button type="button" onClick={() => t.run(() => downloadProblems(check.rows.filter((r) => r.status === 'erro')))}><Download size={17} /> Baixar as {count('erro')} linhas com problema</button>}
            <button type="button" className="admin-primary" disabled={!changes.size || t.busy} onClick={apply}>
              {t.busy ? <LoaderCircle className="spin" size={18} /> : <Check size={18} />} {changes.size ? `Aplicar ${plural(changes.size, 'mudança', 'mudanças')} e publicar` : 'Nenhuma mudança para aplicar'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
