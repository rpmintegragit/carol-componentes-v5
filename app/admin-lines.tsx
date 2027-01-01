'use client';
// Aba "Linhas do menu" do /admin (4.5.0): os grupos da faixa azul do topo, com as famílias que
// pertencem a cada grupo (todas as peças da família, inclusive as cadastradas depois) e as peças
// avulsas (entram sem a família inteira). A gestora vê o menu como no site enquanto edita.
import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Layers, Plus, Search, Shapes, Trash2, TriangleAlert, X } from 'lucide-react';
import { shortName, cardImage, normalize, type Product } from '@/lib/catalog';
import { familyKey, lineFamilies, lineMembers, type ProductLine } from '@/lib/site-settings';
import { cleanFamilyName } from '@/lib/families';
import { Intro, Mover, SaveBar, Toggle, moveItem, useDraft, type SiteTools } from './admin-site';

const EMPTY_LINE_MESSAGE = 'Linha disponível sob consulta. Fale com a nossa equipe para conhecer as opções e medidas.';
const familyOf = (p: Product) => p.categories[0]?.name || 'Outros';
const plural = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

/** Grupo salvo antes da 4.5.0 (só peças): as famílias que estão inteiras nele passam a ser vínculo. */
function migrate(l: ProductLine, products: Product[]): ProductLine {
  if (l.families) return l;
  const ids = new Set(l.productIds);
  const byFam = new Map<string, Product[]>();
  for (const p of products) byFam.set(familyOf(p), [...(byFam.get(familyOf(p)) || []), p]);
  const whole = [...byFam.entries()].filter(([, list]) => list.length && list.every((p) => ids.has(p.id))).map(([name]) => name).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const keys = new Set(whole.map(familyKey));
  return { ...l, families: whole, productIds: l.productIds.filter((id) => { const p = products.find((x) => x.id === id); return !p || !keys.has(familyKey(familyOf(p))); }) };
}

function Thumb({ p }: { p: Product }) {
  return <img src={cardImage(p.image)} alt="" loading="lazy" onError={(e) => { e.currentTarget.src = p.image; }} />;
}

export function LinesEditor(t: SiteTools) {
  const start = useMemo(() => t.site.lines.map((l) => migrate(l, t.products)), [t.site.lines, t.products]);
  const [lines, setLines, dirty, reset] = useDraft(start, t.setDirty);
  const [selected, setSelected] = useState(start[0]?.id || '');
  const [open, setOpen] = useState<string[]>([]);
  const [picker, setPicker] = useState<'' | 'familia' | 'peca' | 'soltas'>('');
  const [q, setQ] = useState('');
  const [newFam, setNewFam] = useState('');
  const [previewFam, setPreviewFam] = useState('');
  const current = lines.find((l) => l.id === selected) || lines[0];
  const byFam = useMemo(() => {
    const m = new Map<string, Product[]>();
    for (const p of t.products) m.set(familyOf(p), [...(m.get(familyOf(p)) || []), p]);
    return m;
  }, [t.products]);
  const familyNames = useMemo(() => [...byFam.keys()].sort((a, b) => a.localeCompare(b, 'pt-BR')), [byFam]);
  const productsOfFamily = (name: string) => byFam.get(familyNames.find((f) => familyKey(f) === familyKey(name)) || name) || [];
  const membersOf = (l: ProductLine) => lineMembers(l, t.products);
  const inAny = new Set(lines.flatMap(membersOf));
  const loose = t.products.filter((p) => !inAny.has(p.id));
  const linkedIn = (name: string) => lines.filter((l) => (l.families || []).some((f) => familyKey(f) === familyKey(name)));

  const patch = (id: string, change: Partial<ProductLine>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...change } : l)));
  /** Vincula a família ao grupo (e tira as peças avulsas dela, que passam a vir pela família). */
  function linkFamily(l: ProductLine, name: string) {
    const k = familyKey(name);
    if ((l.families || []).some((f) => familyKey(f) === k)) return;
    const famIds = new Set(productsOfFamily(name).map((p) => p.id));
    patch(l.id, { families: [...(l.families || []), name], productIds: l.productIds.filter((id) => !famIds.has(id)) });
  }
  function unlinkFamily(l: ProductLine, name: string) {
    const n = productsOfFamily(name).length;
    if (n && !confirm(`Tirar a família “${name}” de ${l.name}? ${plural(n, 'peça deixa', 'peças deixam')} de aparecer neste grupo (continuam no catálogo).`)) return;
    patch(l.id, { families: (l.families || []).filter((f) => familyKey(f) !== familyKey(name)) });
  }
  function moveFamily(l: ProductLine, from: number, to: number) {
    patch(l.id, { families: moveItem(l.families || [], from, to) });
  }
  const addLoose = (l: ProductLine, p: Product) => patch(l.id, { productIds: [...new Set([...l.productIds, p.id])] });
  const removeLoose = (l: ProductLine, id: number) => patch(l.id, { productIds: l.productIds.filter((x) => x !== id) });
  function createFamily(l: ProductLine) {
    const name = cleanFamilyName(newFam);
    if (!name) return;
    const existing = familyNames.find((f) => familyKey(f) === familyKey(name));
    linkFamily(l, existing || name);
    setNewFam('');
    setPicker('');
  }
  function addLine() {
    const id = 'linha-' + Date.now().toString(36);
    setLines((ls) => [...ls, { id, name: 'Nova linha', visible: true, families: [], productIds: [], emptyMessage: EMPTY_LINE_MESSAGE }]);
    setSelected(id);
  }
  function removeLine(l: ProductLine) {
    if (!confirm(`Remover a linha “${l.name}” do menu? As peças continuam no catálogo.`)) return;
    const rest = lines.filter((x) => x.id !== l.id);
    setLines(rest);
    setSelected(rest[0]?.id || '');
  }
  const save = () => t.run(async () => {
    const empty = lines.findIndex((l) => !l.name.trim());
    if (empty >= 0) { setSelected(lines[empty].id); throw Error(`Dê um nome para a linha ${empty + 1} do menu antes de publicar.`); }
    await t.save({ ...t.site, lines }, 'Linhas do menu publicadas. Abra o site e passe o mouse na faixa azul para conferir.');
  });

  const fams = current ? lineFamilies(current, t.products) : [];
  const memberCount = current ? membersOf(current).length : 0;
  const previewActive = fams.find((f) => f.name === previewFam) || fams[0];
  const byId = new Map(t.products.map((p) => [p.id, p]));
  const linked = current?.families || [];
  const looseHere = current ? current.productIds.map((id) => byId.get(id)).filter((p): p is Product => !!p) : [];
  const looseByFam = new Map<string, Product[]>();
  for (const p of looseHere) looseByFam.set(familyOf(p), [...(looseByFam.get(familyOf(p)) || []), p]);
  const nq = normalize(q.trim());
  const famResults = familyNames.filter((f) => !linked.some((x) => familyKey(x) === familyKey(f)) && (!nq || normalize(f).includes(nq)));
  const pieceResults = current ? t.products.filter((p) => !membersOf(current).includes(p.id) && (!nq || normalize(`${p.name} ${p.sku} ${familyOf(p)} ${p.brand}`).includes(nq))).slice(0, 30) : [];
  const toggleOpen = (k: string) => setOpen((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]));

  return (
    <div className="adm-panel">
      <Intro icon={<Layers size={26} />} title="Linhas do menu">
        São os grupos da faixa azul do topo do site. Em cada grupo você escolhe as famílias que pertencem a ele: todas as peças da família aparecem, inclusive as que forem cadastradas depois. Também dá para colocar uma peça avulsa, sem a família inteira. Use as setas para mudar a ordem.
      </Intro>
      <div className="adm-preview-bar" aria-label="Pré-visualização da faixa do topo">
        {lines.filter((l) => l.visible).map((l) => (
          <button type="button" key={l.id} className={l.id === current?.id ? 'on' : ''} onClick={() => setSelected(l.id)}>{l.name} <ChevronDown size={13} /></button>
        ))}
        {!lines.some((l) => l.visible) && <span>Nenhuma linha visível: a faixa não aparece no site.</span>}
      </div>
      {loose.length > 0 && (
        <div className="adm-alert">
          <TriangleAlert size={19} />
          <span><strong>{plural(loose.length, 'peça não aparece', 'peças não aparecem')} em nenhuma linha.</strong> Elas continuam no catálogo e em “Mais famílias” no fim da página.</span>
          <button type="button" onClick={() => { setPicker('soltas'); setQ(''); }}>Mostrar quais são</button>
        </div>
      )}
      <div className="adm-lines">
        <aside className="adm-lines-list" aria-label="Linhas">
          <ol>
            {lines.map((l, i) => {
              const n = membersOf(l).length, f = lineFamilies(l, t.products).length;
              return (
                <li key={l.id} className={`${l.id === current?.id ? 'on' : ''}${l.visible ? '' : ' hidden-line'}`}>
                  <button type="button" className="adm-line-pick" onClick={() => { setSelected(l.id); setPicker(''); setPreviewFam(''); }}>
                    <span className="adm-line-num">{i + 1}</span>
                    <span><strong>{l.name || 'Sem nome'}</strong><small>{n ? `${plural(n, 'peça', 'peças')} · ${plural(f, 'família', 'famílias')}` : 'Sem peças · mostra convite para consulta'}{l.visible ? '' : ' · oculta'}</small></span>
                  </button>
                  <Mover index={i} total={lines.length} label={l.name} onMove={(to) => setLines(moveItem(lines, i, to))} />
                </li>
              );
            })}
          </ol>
          <button type="button" className="adm-add" onClick={addLine}><Plus size={18} /> Adicionar linha</button>
        </aside>
        {current && (
          <section className="adm-card adm-line-editor" aria-label={`Editar linha ${current.name}`}>
            <div className="adm-line-head">
              <label className="adm-grow">Nome da linha no menu<input value={current.name} maxLength={80} onChange={(e) => patch(current.id, { name: e.target.value })} /></label>
              <Toggle checked={current.visible} onChange={(v) => patch(current.id, { visible: v })} label={current.visible ? 'Aparece no site' : 'Oculta no site'} hint="Desligue para esconder sem apagar" />
            </div>

            {/* como o visitante vê ao passar o mouse na linha */}
            <div className="adm-grp-preview" aria-label="Como aparece no menu do site">
              <span className="adm-preview-label">Como aparece no menu do site</span>
              {fams.length ? (
                <div className="adm-grp-menu">
                  <div className="adm-grp-menu-side">
                    <small>Linha de produtos</small>
                    <strong>{current.name}</strong>
                    <span>{plural(memberCount, 'peça', 'peças')} em {plural(fams.length, 'família', 'famílias')}</span>
                    <ul>
                      {fams.map((f) => (
                        <li key={f.name}>
                          <button type="button" className={previewActive?.name === f.name ? 'on' : ''} onMouseEnter={() => setPreviewFam(f.name)} onFocus={() => setPreviewFam(f.name)} onClick={() => setPreviewFam(f.name)}>
                            <span>{f.name}</span><b>{f.productIds.length}</b><ChevronRight size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="adm-grp-menu-main">
                    <strong>{previewActive?.name}</strong>
                    <div className="adm-grp-cards">
                      {previewActive?.productIds.slice(0, 6).map((id) => byId.get(id)).filter((p): p is Product => !!p).map((p) => (
                        <span key={p.id} className="adm-grp-card"><Thumb p={p} /><small>{shortName(p)}</small></span>
                      ))}
                    </div>
                    {previewActive && previewActive.productIds.length > 6 && <em>+ {previewActive.productIds.length - 6} no botão “Ver as {previewActive.productIds.length} peças”</em>}
                  </div>
                </div>
              ) : (
                <div className="adm-grp-empty-preview"><strong>{current.name}</strong><p>{current.emptyMessage || EMPTY_LINE_MESSAGE}</p><small>Sem peças: o site mostra este convite e o botão do WhatsApp.</small></div>
              )}
            </div>

            {!memberCount && (
              <label>Mensagem mostrada enquanto a linha não tiver peças
                <textarea rows={2} maxLength={300} value={current.emptyMessage} onChange={(e) => patch(current.id, { emptyMessage: e.target.value })} />
              </label>
            )}

            {/* famílias do grupo */}
            <div className="adm-grp-block">
              <h3 className="adm-subtitle"><Shapes size={18} /> Famílias desta linha</h3>
              <p className="adm-help">Todas as peças da família aparecem nesta linha, inclusive as que forem cadastradas depois. A ordem aqui é a ordem do menu.</p>
              {linked.length ? (
                <ol className="adm-grp-fams">
                  {linked.map((name, i) => {
                    const list = productsOfFamily(name);
                    const also = linkedIn(name).filter((l) => l.id !== current.id).map((l) => l.name);
                    const k = 'f:' + name;
                    return (
                      <li key={name} className={list.length ? '' : 'empty'}>
                        <div className="adm-grp-fam">
                          <Mover index={i} total={linked.length} label={name} onMove={(to) => moveFamily(current, i, to)} />
                          <button type="button" className="adm-grp-fam-name" aria-expanded={open.includes(k)} onClick={() => toggleOpen(k)}>
                            <strong>{name}</strong>
                            <small>{list.length ? plural(list.length, 'peça', 'peças') : 'sem peças ainda: aparece no site quando a primeira peça entrar nela'}{also.length ? ` · também em ${also.join(', ')}` : ''}</small>
                            <ChevronRight size={17} className={open.includes(k) ? 'rot' : ''} />
                          </button>
                          <button type="button" className="adm-icon-button" aria-label={`Tirar a família ${name} desta linha`} title="Tirar desta linha" onClick={() => unlinkFamily(current, name)}><X size={16} /></button>
                        </div>
                        {open.includes(k) && (
                          <ul className="adm-grp-products">
                            {list.map((p) => (
                              <li key={p.id}><Thumb p={p} /><span><strong>{shortName(p)}</strong><small>{[p.sku, p.supplier || p.brand].filter(Boolean).join(' · ')}</small></span></li>
                            ))}
                            {!list.length && <li className="adm-grp-hint">Nenhuma peça nesta família ainda. Coloque peças nela pela aba Famílias ou ao editar o produto.</li>}
                            <li className="adm-grp-hint">Para trocar a família de uma peça, use a aba Famílias.</li>
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ol>
              ) : <p className="adm-note"><TriangleAlert size={16} /> Nenhuma família nesta linha ainda.</p>}
              <div className="adm-grp-actions">
                <button type="button" className={picker === 'familia' ? 'admin-primary' : ''} onClick={() => { setPicker(picker === 'familia' ? '' : 'familia'); setQ(''); }}><Plus size={17} /> Adicionar família</button>
              </div>
              {picker === 'familia' && (
                <div className="adm-grp-picker">
                  <label className="adm-search-field"><Search size={18} /><input autoFocus placeholder="Buscar família" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar família" /></label>
                  <ul>
                    {famResults.map((f) => {
                      const also = linkedIn(f).map((l) => l.name);
                      return (
                        <li key={f}>
                          <span><strong>{f}</strong><small>{plural(productsOfFamily(f).length, 'peça', 'peças')}{also.length ? ` · já está em ${also.join(', ')}` : ''}</small></span>
                          <button type="button" className="admin-primary" onClick={() => linkFamily(current, f)}><Plus size={16} /> Adicionar</button>
                        </li>
                      );
                    })}
                    {!famResults.length && <li className="adm-grp-hint">Nenhuma família com esse nome fora desta linha.</li>}
                  </ul>
                  <div className="adm-grp-new">
                    <label>Ou crie uma família nova (as peças entram nela pela aba Famílias)
                      <input value={newFam} maxLength={80} placeholder="Ex.: Chavetas paralelas DIN 6885" onChange={(e) => setNewFam(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); createFamily(current); } }} />
                    </label>
                    <button type="button" disabled={!cleanFamilyName(newFam)} onClick={() => createFamily(current)}><Plus size={16} /> Criar e adicionar</button>
                  </div>
                </div>
              )}
            </div>

            {/* peças avulsas */}
            <div className="adm-grp-block">
              <h3 className="adm-subtitle">Peças avulsas</h3>
              <p className="adm-help">Peças que entram nesta linha sem a família inteira (por exemplo, uma peça de outra família que combina com esta linha).</p>
              {looseHere.length ? (
                <div className="adm-grp-loose">
                  {[...looseByFam.entries()].map(([fam, list]) => (
                    <div key={fam} className="adm-grp-loose-fam">
                      <div className="adm-grp-loose-head">
                        <span><strong>{fam}</strong><small>{plural(list.length, 'peça avulsa', 'peças avulsas')} de {plural(productsOfFamily(fam).length, 'peça', 'peças')} da família</small></span>
                        <button type="button" onClick={() => linkFamily(current, fam)}><Shapes size={15} /> Trazer a família inteira</button>
                      </div>
                      <ul className="adm-grp-products">
                        {list.map((p) => (
                          <li key={p.id}><Thumb p={p} /><span><strong>{shortName(p)}</strong><small>{[p.sku, p.supplier || p.brand].filter(Boolean).join(' · ')}</small></span>
                            <button type="button" className="adm-icon-button" aria-label={`Tirar ${shortName(p)} desta linha`} title="Tirar desta linha" onClick={() => removeLoose(current, p.id)}><X size={15} /></button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : <p className="adm-help adm-grp-none">Nenhuma peça avulsa nesta linha.</p>}
              <div className="adm-grp-actions">
                <button type="button" className={picker === 'peca' ? 'admin-primary' : ''} onClick={() => { setPicker(picker === 'peca' ? '' : 'peca'); setQ(''); }}><Plus size={17} /> Adicionar peça avulsa</button>
              </div>
              {(picker === 'peca' || picker === 'soltas') && (
                <div className="adm-grp-picker">
                  {picker === 'soltas' && <p className="adm-note"><TriangleAlert size={16} /> Peças que não aparecem em nenhuma linha. Adicione a peça a esta linha, ou a família inteira.</p>}
                  <label className="adm-search-field"><Search size={18} /><input autoFocus placeholder="Buscar peça por nome, código ou família" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar peça" /></label>
                  <ul>
                    {(picker === 'soltas' ? loose.filter((p) => !nq || normalize(`${p.name} ${p.sku} ${familyOf(p)}`).includes(nq)) : pieceResults).slice(0, 40).map((p) => (
                      <li key={p.id}>
                        <Thumb p={p} />
                        <span><strong>{shortName(p)}</strong><small>{familyOf(p)} · {[p.sku, p.supplier || p.brand].filter(Boolean).join(' · ')}</small></span>
                        <button type="button" className="admin-primary" onClick={() => addLoose(current, p)}><Plus size={16} /> Peça</button>
                        <button type="button" title={`Adicionar a família ${familyOf(p)} inteira`} onClick={() => linkFamily(current, familyOf(p))}><Shapes size={15} /> Família</button>
                      </li>
                    ))}
                    {(picker === 'soltas' ? loose.length === 0 : pieceResults.length === 0) && <li className="adm-grp-hint">Nada encontrado.</li>}
                  </ul>
                </div>
              )}
            </div>

            <div className="adm-danger-zone">
              <button type="button" className="adm-danger" onClick={() => removeLine(current)}><Trash2 size={17} /> Remover esta linha do menu</button>
            </div>
          </section>
        )}
      </div>
      <SaveBar dirty={dirty} busy={t.busy} onSave={save} onDiscard={reset} what="linhas do menu" />
    </div>
  );
}
