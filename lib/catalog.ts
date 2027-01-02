import source from '@/data/catalog.json';
export type Variant={id:number;sku:string;label:string;weight:string;dimensions:string;image:string|null;attributes:{name:string;value:string}[]};
export type ProductDocument={title:string;url:string;sourceUrl?:string;kind:'pdf'|'restricted'|'zip'|'other';note?:string};
export type ProductVideo={title:string;url:string;sourceUrl?:string;hosted:boolean;reason?:string};
export type TechnicalSection={title:string;columns?:string[];rows?:string[][];items?:{name:string;value:string}[];images?:string[];note?:string};
/** Tabela de medidas da aba "Medidas disponíveis" (4.8.0): as colunas são as cotas do desenho técnico do
 * fabricante (D, L, L1...); o valor de cada referência fica nos atributos da medida com o mesmo nome da coluna.
 * group junta colunas vizinhas sob um título (ex.: "Ranhura"); drawing é o desenho técnico nítido da família. */
export type MeasureColumn={name:string;group?:string};
export type MeasureTable={columns:MeasureColumn[];unit?:string;drawing?:string;source?:string;note?:string};
export type Product={price?:number;homepage?:boolean;section?:string;supplier?:string;sourceUrl?:string;documents?:ProductDocument[];videos?:ProductVideo[];technicalSections?:TechnicalSection[];measures?:MeasureTable;id:number;slug:string;name:string;sku:string;brand:string;type:string;summary:string;description:string;categories:{id:number;name:string;slug:string}[];image:string;images:string[];attributes:{name:string;value:string}[];weight:string;dimensions:string;variations:Variant[]};
export const products=source.products as Product[];
export const categories=source.categories;
export const families=[{name:'Rolamentos e mancais',page:3,text:'Esferas, eixos, buchas e conjuntos de apoio.'},{name:'Fixação e retenção',page:13,text:'Anéis elásticos, arruelas e pinos.'},{name:'Ferramentaria',page:20,text:'Pinos, punções, molas e chavetas.'},{name:'Grampos e fechos',page:31,text:'Fixação vertical, horizontal e pneumática.'},{name:'Elementos de máquinas',page:41,text:'Manípulos, alavancas, cabos e volantes.'}];
export const pdf='/downloads/catalogo-carol-componentes.pdf';
export const shortName=(p:Product)=>p.name.replace(/\s*\/\s*Merkbak/ig,'').replace(/\s*Merkbak$/i,'');
export const code=(p:Product)=>p.sku||shortName(p).split(/\s*[–—-]\s*/)[0];
export const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const optimizable=(src:string)=>src.includes('/images/products/')&&/\.(png|jpe?g)$/i.test(src);
export const cardImage=(src:string)=>optimizable(src)?src.replace(/\.(png|jpe?g)$/i,'.thumb.webp'):src;
export const largeImage=(src:string)=>optimizable(src)?src.replace(/\.(png|jpe?g)$/i,'.large.webp'):src;
/** Valor de uma cota (coluna da tabela de medidas) numa medida: vazio quando a referência não tem o dado. */
export const measureValue=(v:Pick<Variant,'attributes'>,column:string)=>(v.attributes||[]).find(a=>a.name===column)?.value??'';
/** Há tabela de medidas para mostrar: pelo menos uma coluna com nome. */
export const hasMeasures=(p:Pick<Product,'measures'>)=>!!p.measures?.columns?.some(c=>c.name.trim());
export const isDocScan=(src:string)=>/(^|\/)(visual-)?pagina-\d+[^/]*\.(png|jpe?g|webp)$/i.test(src);
