'use client';
// Aba "Catálogo técnico" do /admin (4.5.0): a seção "Detalhes que ajudam a decidir" da página
// inicial, com os quadros "Consultar tabelas". A gestora vê a seção como no site, clica num quadro
// para editar, arrasta para mudar a ordem, esconde sem apagar e testa a página do PDF que o quadro abre.
import { Fragment, useEffect, useRef, useState, type DragEvent } from 'react';
import { BookOpen, Eye, EyeOff, GripVertical, Info, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { DEFAULT_CHAPTERS, DEFAULT_TECHNICAL, type TechnicalChapter, type TechnicalTexts } from '@/lib/site-settings';
import { Intro, Mover, SaveBar, Toggle, moveItem, useDraft, type SiteTools } from './admin-site';
import { ChapterViewer } from './admin-catalog-pages';

type Draft = { technical: TechnicalTexts; chapters: TechnicalChapter[] };
const MAX_BOXES = 12;
const pad = (n: number) => String(n).padStart(2, '0');
const shown = (c: TechnicalChapter) => c.visible !== false;

function Counter({ value, max }: { value: string; max: number }) {
  const left = max - value.length;
  return <small className={`adm-count${left < 10 ? ' low' : ''}`} aria-hidden="true">{value.length}/{max}</small>;
}

export function TechnicalEditor(t: SiteTools) {
  const [d, setD, dirty, reset] = useDraft<Draft>({ technical: t.site.technical, chapters: t.site.catalog.chapters }, t.setDirty);
  const [sel, setSel] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [test, setTest] = useState<number | null>(null);
  const title = useRef<HTMLInputElement>(null);
  const focusTitle = useRef(false);
  const pdfUrl = t.view(t.site.catalog.pdf.url);
  const boxes = d.chapters;
  const current = boxes[Math.min(sel, boxes.length - 1)];
  const index = Math.min(sel, boxes.length - 1);
  const visibleCount = boxes.filter(shown).length;

  useEffect(() => {
    if (focusTitle.current) { focusTitle.current = false; title.current?.focus(); title.current?.select(); }
  }, [sel, boxes.length]);

  const setTexts = (change: Partial<TechnicalTexts>) => setD((x) => ({ ...x, technical: { ...x.technical, ...change } }));
  const setBox = (i: number, change: Partial<TechnicalChapter>) => setD((x) => ({ ...x, chapters: x.chapters.map((c, j) => (j === i ? { ...c, ...change } : c)) }));
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= boxes.length) return;
    setD((x) => ({ ...x, chapters: moveItem(x.chapters, from, to) }));
    setSel(to);
  };
  function add() {
    if (boxes.length >= MAX_BOXES) return;
    setD((x) => ({ ...x, chapters: [...x.chapters, { name: 'Novo quadro', text: '', page: 1, visible: true }] }));
    focusTitle.current = true;
    setSel(boxes.length);
  }
  function remove(i: number) {
    const c = boxes[i];
    if (!confirm(`Excluir o quadro “${c.name || 'sem título'}”? Se quiser só tirar do site por um tempo, use “Aparece no site”.`)) return;
    setD((x) => ({ ...x, chapters: x.chapters.filter((_, j) => j !== i) }));
    setSel(Math.max(0, i - 1));
  }
  function restore() {
    if (!confirm('Voltar a seção ao padrão do site (textos e quadros originais, sem Químicos industriais)? Nada é publicado até você clicar em “Salvar e publicar no site”.')) return;
    setD({ technical: { ...DEFAULT_TECHNICAL }, chapters: DEFAULT_CHAPTERS.map((c) => ({ ...c })) });
    setSel(0);
  }
  const save = () => t.run(async () => {
    const empty = boxes.findIndex((c) => !c.name.trim());
    if (empty >= 0) { setSel(empty); throw Error(`Dê um título para o quadro ${empty + 1} antes de publicar.`); }
    await t.save(
      { ...t.site, technical: d.technical, catalog: { ...t.site.catalog, chapters: boxes } },
      visibleCount ? 'Seção Catálogo técnico publicada. Os quadros “Consultar tabelas” do site já estão assim.' : 'Seção publicada sem quadros visíveis: no site aparecem só os textos e o botão do catálogo.',
    );
  });

  // Arrastar e soltar (com o mouse). Pelo teclado ou no celular, use as setas do quadro escolhido.
  const onDragStart = (i: number) => (e: DragEvent) => { setDrag(i); setSel(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); };
  const onDragOver = (i: number) => (e: DragEvent) => { if (drag === null) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== i) setOver(i); };
  const onDrop = (i: number) => (e: DragEvent) => { e.preventDefault(); if (drag !== null) move(drag, i); setDrag(null); setOver(null); };
  const onDragEnd = () => { setDrag(null); setOver(null); };

  let n = 0;
  return (
    <div className="adm-panel">
      <Intro icon={<BookOpen size={26} />} title="Catálogo técnico">
        É a seção “{d.technical.title.replace(/\n/g, ' ')}” da página inicial. Cada quadro abre o catálogo PDF direto na página da família. Clique num quadro para editar, arraste para mudar a ordem e use “Ver a página” para conferir o que o visitante vai ver.
      </Intro>

      <section className="adm-tec-preview" aria-label="Prévia da seção no site">
        <div className="adm-tec-preview-top">
          <span className="adm-preview-label">Como aparece no site</span>
          <span className="adm-tec-legend"><GripVertical size={14} /> arraste para mudar a ordem (ou use as setas do quadro escolhido) · quadro apagado = escondido do site</span>
        </div>
        <div className="adm-tec-site">
          <div className="adm-tec-head">
            {d.technical.eyebrow && <small>{d.technical.eyebrow}</small>}
            <h3>{d.technical.title.split('\n').map((l, i) => <Fragment key={i}>{i > 0 && <br />}{l}</Fragment>)}</h3>
            {d.technical.text && <p>{d.technical.text}</p>}
          </div>
          <ol className="adm-tec-grid">
            {boxes.map((c, i) => {
              const on = i === index;
              const num = shown(c) ? pad(++n) : '';
              return (
                <li
                  key={i}
                  className={`${on ? 'on' : ''}${shown(c) ? '' : ' off'}${drag === i ? ' dragging' : ''}${over === i && drag !== null && drag !== i ? (drag < i ? ' drop-after' : ' drop-before') : ''}`}
                  draggable
                  onDragStart={onDragStart(i)}
                  onDragOver={onDragOver(i)}
                  onDrop={onDrop(i)}
                  onDragEnd={onDragEnd}
                >
                  <button type="button" aria-pressed={on} aria-label={`Editar o quadro ${c.name || 'sem título'}${shown(c) ? '' : ' (escondido do site)'}`} onClick={() => setSel(i)}>
                    <span className="adm-tec-top">
                      <GripVertical className="adm-tec-grip" size={16} aria-hidden="true" />
                      {shown(c) ? <span className="adm-tec-num">{num}</span> : <span className="adm-tec-hidden"><EyeOff size={13} /> Escondido</span>}
                      <span className="adm-tec-page">pág. {c.page}</span>
                    </span>
                    <strong>{c.name || 'Sem título'}</strong>
                    <span className="adm-tec-text">{c.text || <i>Sem descrição</i>}</span>
                    <span className="adm-tec-cta">{d.technical.cta} <Plus size={16} /></span>
                  </button>
                </li>
              );
            })}
            {boxes.length < MAX_BOXES && (
              <li className="adm-tec-new">
                <button type="button" onClick={add}><Plus size={22} /><strong>Novo quadro</strong><span>Título, descrição e página do PDF</span></button>
              </li>
            )}
          </ol>
          {d.technical.note && <small className="adm-tec-note">{d.technical.note}</small>}
        </div>
        {!visibleCount && <p className="adm-note"><Info size={16} /> Nenhum quadro visível: no site aparecem só os textos e o botão de baixar o catálogo.</p>}
      </section>

      <div className="adm-tec-layout">
        {current ? (
          <section className="adm-card adm-tec-box" aria-label={`Editar o quadro ${current.name}`}>
            <div className="adm-tec-box-head">
              <h3 className="adm-card-title">Quadro {index + 1} de {boxes.length}</h3>
              <Mover index={index} total={boxes.length} label={current.name || 'quadro'} onMove={(to) => move(index, to)} />
            </div>
            <label>Título do quadro
              <input ref={title} value={current.name} maxLength={80} placeholder="Ex.: Rolamentos e mancais" onChange={(e) => setBox(index, { name: e.target.value })} />
              <Counter value={current.name} max={80} />
            </label>
            <label>Descrição curta
              <textarea rows={2} value={current.text} maxLength={200} placeholder="Ex.: Esferas, eixos, buchas e conjuntos de apoio." onChange={(e) => setBox(index, { text: e.target.value })} />
              <Counter value={current.text} max={200} />
            </label>
            <div className="adm-tec-page-row">
              <label>Página do PDF que o quadro abre
                <input type="number" inputMode="numeric" min={1} max={2000} value={current.page} onChange={(e) => setBox(index, { page: Math.min(2000, Math.max(1, Math.round(Number(e.target.value) || 1))) })} />
              </label>
              <button type="button" className="admin-primary" onClick={() => setTest(current.page)}><Eye size={17} /> Ver a página</button>
            </div>
            <p className="adm-help">Use o número da página no leitor de PDF (a contagem do arquivo, começando pela capa), e não o número impresso na folha.</p>
            <Toggle checked={shown(current)} onChange={(v) => setBox(index, { visible: v })} label={shown(current) ? 'Aparece no site' : 'Escondido do site'} hint="Desligue para tirar do site sem apagar" />
            <button type="button" className="adm-danger adm-wide" onClick={() => remove(index)}><Trash2 size={16} /> Excluir este quadro</button>
          </section>
        ) : (
          <section className="adm-card adm-tec-box adm-tec-empty">
            <h3 className="adm-card-title">Nenhum quadro</h3>
            <p className="adm-help">A seção está sem quadros. Clique em “Novo quadro” na prévia para criar o primeiro.</p>
            <button type="button" className="admin-primary" onClick={add}><Plus size={18} /> Novo quadro</button>
          </section>
        )}

        <section className="adm-card adm-tec-texts" aria-label="Textos da seção">
          <h3 className="adm-card-title">Textos da seção</h3>
          <label>Frase pequena acima do título
            <input value={d.technical.eyebrow} maxLength={60} placeholder="Ex.: Para quem projeta, compra e mantém" onChange={(e) => setTexts({ eyebrow: e.target.value })} />
          </label>
          <label>Título
            <textarea rows={2} value={d.technical.title} maxLength={90} onChange={(e) => setTexts({ title: e.target.value })} />
            <small className="adm-hint">Use Enter para quebrar a linha (até 3 linhas).</small>
          </label>
          <label>Texto de apoio
            <textarea rows={3} value={d.technical.text} maxLength={240} onChange={(e) => setTexts({ text: e.target.value })} />
            <Counter value={d.technical.text} max={240} />
          </label>
          <label>Texto do botão de cada quadro
            <input value={d.technical.cta} maxLength={28} placeholder="Consultar tabelas" onChange={(e) => setTexts({ cta: e.target.value })} />
          </label>
          <label>Observação no fim da seção
            <input value={d.technical.note} maxLength={180} placeholder="Ex.: Precisa de CAD ou ficha atualizada? Solicite à equipe." onChange={(e) => setTexts({ note: e.target.value })} />
          </label>
          <button type="button" className="adm-link-button adm-tec-restore" onClick={restore}><RotateCcw size={16} /> Voltar ao padrão do site</button>
        </section>
      </div>

      <SaveBar dirty={dirty} busy={t.busy} onSave={save} onDiscard={reset} what="catálogo técnico" />
      {/* V5: o mesmo visualizador do site (página certa, códigos destacados) */}
      {test !== null && current && <ChapterViewer url={pdfUrl} name={t.site.catalog.pdf.name} page={test} onClose={() => setTest(null)} />}
    </div>
  );
}
