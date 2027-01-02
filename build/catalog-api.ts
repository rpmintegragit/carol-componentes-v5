import {applyAdminBootstrap} from '../lib/admin-bootstrap';
import {lookupCompany,contactText,contactHtml,type Contact} from '../lib/company';
import {validCnpj,normalizedPhone} from '../lib/validation';
import type {MeasureTable,Product} from '../lib/catalog';
import {defaultSettings,sanitizeSettings,safeAsset} from '../lib/site-settings';
import {cleanList} from '../lib/brand';
import {podeGravar,registrar,servir,usoR2} from './r2-quota';
import {patchCatalog,LIMITE_CATALOGO} from './catalog-patch';
type Env={BUCKET?:R2Bucket;DB?:D1Database;ADMIN_INITIAL_HASH?:string;ADMIN_BOOTSTRAP?:string;RESEND_API_KEY?:string;EMAIL_FROM?:string;EMAIL_TO?:string};
const origins=new Set(['https://carolcomponentes.com.br','https://www.carolcomponentes.com.br','https://rpmintegragit.github.io','https://ramonpmendesx1707.github.io','https://carol-componentes-v2.safc-conceicao87.chatgpt.site','http://127.0.0.1:4173','http://127.0.0.1:4174','http://127.0.0.1:8787']);
const catalogStateId='catalog_v2';
const siteStateId='site_v4';
const FILE_LIMIT={pdf:40_000_000,image:6_000_000};
const enc=new TextEncoder();
async function digest(s:string){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)))].map(n=>n.toString(16).padStart(2,'0')).join('')}
// Senha do admin (v4.7.1): o plano gratuito da Cloudflare dá 10 ms de CPU por chamada e o PBKDF2 de
// 100 mil iterações gastava uns 25 ms, então o login caía com 503. Hashes novos usam 10 mil iterações
// ("p10000$sal:hash"); o formato antigo "sal:hash" (100 mil) continua aceito e é trocado pelo novo no
// primeiro login certo. O login segue limitado a 5 tentativas erradas a cada 15 minutos por IP.
const PBKDF2_LEGADO=100000,PBKDF2_ATUAL=10000;
function lerHash(stored:string){const m=/^p(\d{4,7})\$(.+)$/.exec(String(stored||''));const[salt,hash]=(m?m[2]:String(stored||'')).split(':');return{iterations:m?Number(m[1]):PBKDF2_LEGADO,salt:salt||'',hash:hash||''}}
async function confereSenha(password:string,stored:string){const h=lerHash(stored);return{ok:!!h.salt&&!!h.hash&&equal(await passwordHash(password,h.salt,h.iterations),h.hash),antigo:h.iterations!==PBKDF2_ATUAL}}
async function novoHash(password:string){const salt=crypto.randomUUID();return 'p'+PBKDF2_ATUAL+'$'+salt+':'+await passwordHash(password,salt,PBKDF2_ATUAL)}
async function passwordHash(password:string,salt:string,iterations=PBKDF2_LEGADO){const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations},key,256);return [...new Uint8Array(bits)].map(n=>n.toString(16).padStart(2,'0')).join('')}
function equal(a:string,b:string){let d=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0}
// Endereço de imagem aceito: caminho canônico (sem o prefixo do GitHub Pages), arquivo guardado no R2
// (/api/media/...), imagem embutida ou https. Fora disso, a foto pendente.
function imageUrl(s:unknown){const v=String(s??'').slice(0,1_400_000).replace(/^\/carol-componentes(?:-v\d+)?\/(images|downloads|videos)\//,'/$1/');if(/^\/images\/[a-zA-Z0-9_.\/-]+$/.test(v)||/^\/api\/media\/(?:files\/)?[a-f0-9-]{36}$/.test(v)||/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(v)||/^https:\/\//.test(v))return v;return '/images/photo-pending.svg'}
// Tabela de medidas (4.8.0): colunas com nome único (no máximo 40), unidade, desenho técnico, fonte e observação.
// Os valores ficam nos atributos de cada medida, já conferidos acima (até 100 por medida).
function cleanMeasures(raw:unknown):MeasureTable|undefined{
 if(!raw||typeof raw!=='object')return undefined;const m=raw as MeasureTable;const one=(v:unknown,max:number)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,max);const names=new Set<string>();
 const columns=(Array.isArray(m.columns)?m.columns:[]).slice(0,40).map(c=>({name:one(c?.name,60),group:one(c?.group,80)})).filter(c=>{if(!c.name||names.has(c.name))return false;names.add(c.name);return true}).map(c=>c.group?{name:c.name,group:c.group}:{name:c.name});
 const drawing=m.drawing?imageUrl(m.drawing):'';const unit=one(m.unit,30),source=one(m.source,300),note=String(m.note??'').trim().slice(0,1000);
 const out:MeasureTable={columns};if(unit)out.unit=unit;if(drawing&&!drawing.endsWith('photo-pending.svg'))out.drawing=drawing;if(source)out.source=source;if(note)out.note=note;
 return columns.length||out.drawing?out:undefined;
}
export function validateCatalog(input:unknown):Product[]{
 if(!Array.isArray(input)||input.length>5000)throw Error('O catálogo deve conter no máximo 5.000 produtos.');const ids=new Set(),slugs=new Set();let variantCount=0;
 // Marca única: o nome antigo nunca é gravado no catálogo (lib/brand.ts).
 const result=cleanList(input as Product[]).map((raw)=>{const p=raw as Product;if(!Number.isSafeInteger(p.id)||p.id<1||ids.has(p.id))throw Error('Há IDs de produto inválidos ou repetidos.');ids.add(p.id);if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug)||slugs.has(p.slug))throw Error('Use endereços (slugs) únicos, em letras minúsculas, números e hífens.');slugs.add(p.slug);
 const text=(v:unknown,max=250)=>String(v??'').slice(0,max);const price=Number(p.price||0);if(!Number.isFinite(price)||price<0||price>99999999)throw Error('Preço inválido.');if(!p.name?.trim()||!p.categories?.length)throw Error('Cada produto precisa de nome e categoria.');
 const attrs=(a:unknown)=>{if(!Array.isArray(a)||a.length>100)throw Error('Atributos inválidos.');return a.map(x=>({name:text(x.name),value:text(x.value,2000)}))};
 const vids=new Set();if(!Array.isArray(p.variations)||p.variations.length>1000)throw Error('Medidas inválidas.');variantCount+=p.variations.length;if(variantCount>20000)throw Error('Limite de 20.000 medidas.');
 // The original sanitized descriptions may contain tables/images. Administrator input is escaped by the UI; strip active markup on the server too.
 const description=text(p.description,100000);if(/<\s*(script|iframe|object|embed|svg|style|form)|\bon\w+\s*=|javascript:|data:text/i.test(description))throw Error('Descrição contém HTML não permitido. Use texto ou tabelas simples.');
 return {id:p.id,slug:p.slug,name:text(p.name),sku:text(p.sku),brand:text(p.brand),type:text(p.type),section:text(p.section),price,homepage:!!p.homepage,summary:text(p.summary,5000),description,weight:text(p.weight),dimensions:text(p.dimensions),categories:p.categories.map(c=>({id:Number(c.id)||1,name:text(c.name),slug:text(c.slug)})),attributes:attrs(p.attributes),image:imageUrl(p.image),images:(p.images||[]).slice(0,60).map(imageUrl)/* limites acima dos dados reais (até 45 fotos e textos de até 534 caracteres): a limpeza não pode cortar o que já existe */,variations:p.variations.map(v=>{if(!Number.isSafeInteger(v.id)||v.id<1||vids.has(v.id)||!v.label?.trim())throw Error('Cada medida precisa de ID único e nome.');vids.add(v.id);return {id:v.id,sku:text(v.sku,600),label:text(v.label,600),weight:text(v.weight),dimensions:text(v.dimensions),attributes:attrs(v.attributes),image:v.image?imageUrl(v.image):null}})};
 });
 const safeUrl=(value:unknown)=>{const url=String(value??'').slice(0,2000);if(/^https:\/\/[^\s"'<>]+$/i.test(url)||/^\/(?:images|downloads|videos)\/[a-zA-Z0-9_.\/-]+(?:#page=\d+)?$/.test(url))return url;throw Error('URL de material técnico inválida.')};
 return result.map((p,i)=>{const raw=input[i] as Product;const documents=(raw.documents||[]).slice(0,30).map(d=>({title:String(d.title||'').slice(0,200),url:safeUrl(d.url),sourceUrl:d.sourceUrl?safeUrl(d.sourceUrl):undefined,kind:['pdf','zip','restricted','other'].includes(d.kind)?d.kind:'other' as const,note:String(d.note||'').slice(0,500)}));const videos=(raw.videos||[]).slice(0,10).map(v=>({title:String(v.title||'').slice(0,200),url:safeUrl(v.url),sourceUrl:v.sourceUrl?safeUrl(v.sourceUrl):undefined,hosted:!!v.hosted,reason:String(v.reason||'').slice(0,300)}));const technicalSections=(raw.technicalSections||[]).slice(0,20).map(s=>({title:String(s.title||'').slice(0,200),columns:(s.columns||[]).slice(0,30).map(x=>String(x).slice(0,200)),rows:(s.rows||[]).slice(0,1000).map(row=>row.slice(0,30).map(x=>String(x).slice(0,600))),items:(s.items||[]).slice(0,100).map(x=>({name:String(x.name||'').slice(0,200),value:String(x.value||'').slice(0,2000)})),images:(s.images||[]).slice(0,20).map(x=>safeUrl(x)),note:String(s.note||'').slice(0,1000)}));const measures=cleanMeasures(raw.measures);return {...p,supplier:String(raw.supplier||raw.brand||'').slice(0,100),sourceUrl:raw.sourceUrl?safeUrl(raw.sourceUrl):undefined,documents,videos,technicalSections,...(measures?{measures}:{})}});
}
// Catálogo inicial (data/catalog.json, 1,5 MB) só para instalar um banco vazio. Desde a 4.7.3 o Worker do domínio
// não leva essa cópia: ela fazia cada instância nova da Cloudflare gastar uns 80 ms de CPU só para partir, e o plano
// gratuito (10 ms por chamada) derrubava chamadas do admin com 503. Quem ainda instala banco novo passa a cópia aqui.
export type CatalogSeed=()=>Promise<{products:Product[]}>;
export async function catalogApi(request:Request,env:Env,ctx?:{waitUntil(p:Promise<unknown>):void},opts:{seed?:CatalogSeed}={}):Promise<Response|null>{
 const url=new URL(request.url),path=url.pathname;if(!['/api/catalog','/api/company','/api/contact','/api/site'].includes(path)&&!path.startsWith('/api/manage/')&&!path.startsWith('/api/media/'))return null;
 const origin=request.headers.get('Origin');const allowed=!origin||origins.has(origin)||origin===url.origin;const headers:Record<string,string>={'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'};
 if(origin&&allowed)headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Headers']='Content-Type, Authorization, X-File-Name';headers['Access-Control-Allow-Methods']='GET, POST, PUT, PATCH, OPTIONS';
 const reply=(data:unknown,status=200)=>Response.json(data,{status,headers});if(!allowed)return reply({error:'Origem não autorizada.'},403);if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 try{
 if(path.startsWith('/api/media/files/')){const id=path.split('/').pop()||'';if(!/^[a-f0-9-]{36}$/.test(id)||!env.BUCKET||!env.DB)return reply({error:'Arquivo não encontrado.'},404);return servir(env.DB,env.BUCKET,request,'files/'+id,{contentType:'application/octet-stream',inline:true},ctx?p=>ctx.waitUntil(p):undefined);/* cache + índice + cotas: build/r2-quota.ts */}
 if(path.startsWith('/api/media/')){if(!/^\/api\/media\/[a-f0-9-]{36}$/.test(path)||!env.BUCKET||!env.DB)return reply({error:'Imagem não encontrada.'},404);return servir(env.DB,env.BUCKET,request,'products/'+path.split('/').pop(),{contentType:'image/webp'},ctx?p=>ctx.waitUntil(p):undefined);}
 if(path==='/api/company'){const cnpj=url.searchParams.get('cnpj')||'';if(!validCnpj(cnpj))return reply({error:'CNPJ inválido.'},400);try{return reply(await lookupCompany(cnpj))}catch{return reply({error:'Consulta indisponível agora. Continue com seus dados.'},503)}}
 const db=env.DB;if(!db)return reply({error:'Servidor de catálogo ainda não configurado.'},503);
 // Plano gratuito: 10 ms de CPU por chamada (v4.7.1). Antes, toda chamada convertia o catálogo embutido
 // (1,5 MB), tentava gravá-lo e lia e convertia duas vezes o catálogo publicado (1,6 MB): uns 35 ms, e a
 // Cloudflare passou a derrubar chamadas com 503. Agora uma consulta leve diz só a revisão; o catálogo inteiro
 // só é lido nas rotas que usam os produtos, e as migrações de instalação (revisão 0 a 2, catálogo quase vazio)
 // só existem onde há catálogo inicial para instalar (opts.seed, fora do domínio desde a 4.7.3).
 let head=await db.prepare('SELECT revision FROM cc_state WHERE id=?').bind(catalogStateId).first<{revision:number}>();
 if(env.ADMIN_INITIAL_HASH)await db.prepare('INSERT OR IGNORE INTO cc_state(id,payload) VALUES (?,?)').bind('admin',JSON.stringify({username:'carol',hash:env.ADMIN_INITIAL_HASH,mustChange:true})).run();
 const poucos=async()=>((await db.prepare("SELECT json_array_length(payload,'$.products') AS total FROM cc_state WHERE id=?").bind(catalogStateId).first<{total:number}>())?.total??0)<10;
 if(opts.seed&&(!head||head.revision<=2||await poucos())){const source=await opts.seed();const seed=JSON.stringify({products:source.products});
 if(!head)await db.prepare('INSERT OR IGNORE INTO cc_state(id,payload) VALUES (?,?)').bind(catalogStateId,seed).run();
 let row=await db.prepare('SELECT payload,revision FROM cc_state WHERE id=?').bind(catalogStateId).first<{payload:string;revision:number}>();
 // The V2 was deliberately initialized empty. Promote the first curated pilot seed
 // only if no administrator has edited that pristine revision; never overwrite a live catalog.
 if(row?.revision===0&&JSON.parse(row.payload).products?.length===0&&source.products.length>0){
  await db.prepare('UPDATE cc_state SET payload=?,revision=revision+1 WHERE id=? AND revision=0 AND payload=?').bind(seed,catalogStateId,row.payload).run();
  row=await db.prepare('SELECT payload,revision FROM cc_state WHERE id=?').bind(catalogStateId).first<{payload:string;revision:number}>();
 }
 // One-time, exact-content migration for the four untouched pilot records.
 // Never replace a catalog edited through the admin UI, even at the same revision.
 const originalPilotSha='c4d29f23c9c47c129bdd421f625d5625c71822f116c147351593dec28891379a';
 if(row?.revision===1&&await digest(row.payload)===originalPilotSha&&row.payload!==seed){
  const updated=await db.batch([
   db.prepare('INSERT INTO cc_backups SELECT ?,payload,? FROM cc_state WHERE id=? AND revision=1').bind(crypto.randomUUID(),Date.now(),catalogStateId),
   db.prepare('UPDATE cc_state SET payload=?,revision=revision+1 WHERE id=? AND revision=1 AND payload=?').bind(seed,catalogStateId,row.payload)
  ]);
  if(updated[1].meta.changes===1)row=await db.prepare('SELECT payload,revision FROM cc_state WHERE id=?').bind(catalogStateId).first<{payload:string;revision:number}>();
 }
 // Apply the owner-requested Kifix schematic and inline Vibra video only to the
 // exact, unedited four-pilot catalog published at revision 2. Preserve a backup.
 const fourPilotRevision2Sha='6f4e29084c42a3e5a896085b06bb673f272e4a4811495b87f006088c7bab8b9b';
 if(row?.revision===2&&await digest(row.payload)===fourPilotRevision2Sha&&row.payload!==seed){
  const updated=await db.batch([
   db.prepare('INSERT INTO cc_backups SELECT ?,payload,? FROM cc_state WHERE id=? AND revision=2').bind(crypto.randomUUID(),Date.now(),catalogStateId),
   db.prepare('UPDATE cc_state SET payload=?,revision=revision+1 WHERE id=? AND revision=2 AND payload=?').bind(seed,catalogStateId,row.payload)
  ]);
  if(updated[1].meta.changes===1)row=await db.prepare('SELECT payload,revision FROM cc_state WHERE id=?').bind(catalogStateId).first<{payload:string;revision:number}>();
 }
 if(row&&(JSON.parse(row.payload).products?.length||0)<10&&source.products.length>=200&&row.payload!==seed){
  const updated=await db.batch([
   db.prepare('INSERT INTO cc_backups SELECT ?,payload,? FROM cc_state WHERE id=? AND revision=?').bind(crypto.randomUUID(),Date.now(),catalogStateId,row.revision),
   db.prepare('UPDATE cc_state SET payload=?,revision=revision+1 WHERE id=? AND revision=?').bind(seed,catalogStateId,row.revision)
  ]);
  if(updated[1].meta.changes===1)row=await db.prepare('SELECT payload,revision FROM cc_state WHERE id=?').bind(catalogStateId).first<{payload:string;revision:number}>();
 }
 head=await db.prepare('SELECT revision FROM cc_state WHERE id=?').bind(catalogStateId).first<{revision:number}>();
 }
 // Catálogo inteiro só quando a rota precisa dele. Leitura pública e do admin: o texto guardado vai
 // direto na resposta, sem converter (o conteúdo é o mesmo de antes, com a revisão junto).
 const catalogRow=async()=>await db.prepare('SELECT payload,revision FROM cc_state WHERE id=?').bind(catalogStateId).first<{payload:string;revision:number}>();
 // Rotas que só precisam de alguns campos de cada produto (nome da peça na cotação; id, endereço e
 // famílias para os valores padrão das configurações): o D1 monta a lista curta, sem o catálogo inteiro.
 const productFields=async<T>(fields:string[])=>{const obj=fields.map(f=>f==='categories'?"'categories',json(COALESCE(json_extract(value,'$.categories'),'[]'))":`'${f}',json_extract(value,'$.${f}')`).join(',');const r=await db.prepare(`SELECT json_group_array(json_object(${obj})) AS lista FROM cc_state, json_each(cc_state.payload,'$.products') WHERE cc_state.id=?`).bind(catalogStateId).first<{lista:string}>();return JSON.parse(r?.lista||'[]') as T[]};
 // Leitura pública e do admin (4.7.3): a resposta de cada revisão fica no cache da Cloudflare, então só a
 // primeira leitura de cada revisão busca 1,6 MB no banco; as demais saem do cache quase sem CPU. Salvar muda a
 // revisão e, com ela, o endereço no cache: ninguém recebe catálogo velho.
 const cacheDoSite=(globalThis as unknown as {caches?:{default?:Cache}}).caches?.default;
 const replyCatalog=async()=>{const rev=head?.revision;const chave=cacheDoSite&&rev!=null?new Request(url.origin+'/api/catalog/__revisao/'+rev):null;const responder=(body:BodyInit|null)=>new Response(body,{status:200,headers:{...headers,'Content-Type':'application/json'}});
  if(chave){const achou=await cacheDoSite!.match(chave);if(achou)return responder(achou.body)}
  const r=await catalogRow();if(!r)return reply({error:'Catálogo ainda não instalado neste servidor.'},503);
  const body=/^\{\s*"/.test(r.payload)?'{"revision":'+Number(r.revision)+','+r.payload.replace(/^\{\s*/,''):JSON.stringify({...JSON.parse(r.payload),revision:r.revision});
  if(chave&&r.revision===rev){const guardar=cacheDoSite!.put(chave,new Response(body,{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=31536000, immutable'}}));if(ctx)ctx.waitUntil(guardar.catch(()=>{}));else await guardar.catch(()=>{})}
  return responder(body)};
 if(path==='/api/catalog')return replyCatalog();
 const siteRow=async()=>db.prepare('SELECT payload,revision FROM cc_state WHERE id=?').bind(siteStateId).first<{payload:string;revision:number}>();
 if(path==='/api/site'){const site=await siteRow();return site?reply({settings:JSON.parse(site.payload),revision:site.revision}):reply({error:'Sem configurações salvas.'},404)}
 if(path!=='/api/manage/file'&&Number(request.headers.get('Content-Length')||0)>16_000_000)return reply({error:'Carga excede 16 MB.'},413);
 if(path==='/api/contact'){const catalog={products:await productFields<Pick<Product,'id'|'name'>>(['id','name'])};
 if(request.method!=='POST')return reply({error:'Método inválido.'},405);const p=await request.json() as Contact&{website?:string};const phone=normalizedPhone(String(p.phone||''));if(!validCnpj(String(p.cnpj||''))||!phone||p.website||!/^[-a-f0-9]{36}$/i.test(p.id||''))return reply({error:'Confira CNPJ e telefone.'},400);
 const old=await db.prepare('SELECT payload FROM cc_contacts WHERE id=?').bind(p.id).first<{payload:string}>();if(old){const data=JSON.parse(old.payload);return reply({id:p.id,simulated:true,whatsappUrl:'https://api.whatsapp.com/send?phone=5547996180088&text='+encodeURIComponent(contactText(data))})}
 const recent=await db.prepare('SELECT count(*) AS n FROM cc_contacts WHERE created>? AND json_extract(payload,\'$.phone\')=?').bind(Date.now()-60000,phone).first<{n:number}>();if((recent?.n||0)>=5)return reply({error:'Aguarde um minuto antes de tentar novamente.'},429);
 let company=null;try{company=await lookupCompany(p.cnpj)}catch{}
 const data:Contact={id:p.id,cnpj:p.cnpj.replace(/[^A-Z0-9]/ig,'').toUpperCase(),phone,name:String(p.name||'').slice(0,100),source:String(p.source||'Contato geral').slice(0,350),message:String(p.message||'').slice(0,2000),company,items:(Array.isArray(p.items)?p.items:[]).slice(0,100).flatMap(i=>{const product=catalog.products.find(x=>x.id===(i as unknown as {id:number}).id);if(!product)return [];return [{name:product.name,variant:String(i.variant||'').slice(0,250),qty:Math.min(9999,Math.max(1,Math.floor(Number(i.qty)||1)))}]})};
 const html=contactHtml(data);await db.prepare('INSERT INTO cc_contacts VALUES (?,?,?,?,?)').bind(p.id,JSON.stringify(data),html,'pending',Date.now()).run();let sent=false;
 if(env.RESEND_API_KEY&&env.EMAIL_FROM){try{const mail=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':p.id},body:JSON.stringify({from:env.EMAIL_FROM,to:[env.EMAIL_TO||'vendas@carolcomponentes.com.br'],subject:'Nova cotação — '+(company?.tradeName||company?.legalName||p.id.slice(0,8)),html,text:contactText(data)})});sent=mail.ok}catch{}}
 await db.prepare('UPDATE cc_contacts SET status=? WHERE id=?').bind(sent?'sent':'pending',p.id).run();return reply({id:p.id,simulated:!sent,emailStatus:sent?'sent':'pending',whatsappUrl:'https://api.whatsapp.com/send?phone=5547996180088&text='+encodeURIComponent(contactText(data))});
 }
 if(path==='/api/manage/login')await applyAdminBootstrap(db,env.ADMIN_BOOTSTRAP);
 const admin=await db.prepare('SELECT payload FROM cc_state WHERE id=?').bind('admin').first<{payload:string}>();if(!admin)return reply({error:'Login ainda não configurado no servidor.'},503);const account=JSON.parse(admin.payload);
 if(path==='/api/manage/login'){
 if(request.method!=='POST')return reply({error:'Método inválido.'},405);const key=await digest(request.headers.get('CF-Connecting-IP')||'local');const attempts=await db.prepare('SELECT attempts,since FROM cc_attempts WHERE id=?').bind(key).first<{attempts:number;since:number}>();if(attempts&&attempts.since>Date.now()-900000&&attempts.attempts>=5)return reply({error:'Muitas tentativas. Aguarde 15 minutos.'},429);
 const p=await request.json() as {username:string;password:string};const senha=String(p.password||'').slice(0,200);const conf=await confereSenha(senha,account.hash);if(p.username!==account.username||!conf.ok){await db.prepare('INSERT INTO cc_attempts VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET attempts=CASE WHEN since<? THEN 1 ELSE attempts+1 END,since=CASE WHEN since<? THEN ? ELSE since END').bind(key,1,Date.now(),Date.now()-900000,Date.now()-900000,Date.now()).run();return reply({error:'Usuário ou senha incorretos.'},401)}await db.prepare('DELETE FROM cc_attempts WHERE id=?').bind(key).run();if(conf.antigo){const atual=account.hash;await db.prepare('UPDATE cc_state SET payload=? WHERE id=? AND json_extract(payload,\'$.hash\')=?').bind(JSON.stringify({...account,hash:await novoHash(senha)}),'admin',atual).run()}const token=crypto.randomUUID()+crypto.randomUUID();await db.prepare('INSERT INTO cc_sessions VALUES (?,?)').bind(await digest(token),Date.now()+4*3600000).run();return reply({token,mustChange:account.mustChange});
 }
 const token=request.headers.get('Authorization')?.replace(/^Bearer /,'')||'';const session=await db.prepare('SELECT expires FROM cc_sessions WHERE id=?').bind(await digest(token)).first<{expires:number}>();if(!session||session.expires<Date.now())return reply({error:'Entre novamente para continuar.'},401);
 if(path==='/api/manage/logout'){await db.prepare('DELETE FROM cc_sessions WHERE id=?').bind(await digest(token)).run();return reply({ok:true})}
 if(path==='/api/manage/password'){if(request.method!=='POST')return reply({error:'Método inválido.'},405);const p=await request.json() as {password:string};if(typeof p.password!=='string'||p.password.length<12||p.password.length>100||!/[A-Z]/.test(p.password)||!/[a-z]/.test(p.password)||!/[0-9]/.test(p.password)||!/[\W_]/.test(p.password))return reply({error:'Use 12 ou mais caracteres, incluindo maiúscula, minúscula, número e símbolo.'},400);if((await confereSenha(p.password,account.hash)).ok)return reply({error:'Escolha uma senha diferente da inicial.'},400);const hash=await novoHash(p.password);await db.batch([db.prepare('UPDATE cc_state SET payload=? WHERE id=?').bind(JSON.stringify({...account,hash,mustChange:false}),'admin'),db.prepare('DELETE FROM cc_sessions WHERE id<>?').bind(await digest(token))]);return reply({ok:true})}
 if(path==='/api/manage/r2')return reply(await usoR2(db));
 if(path==='/api/manage/session')return reply({username:account.username,mustChange:account.mustChange});
 if(account.mustChange)return reply({error:'Troque a senha inicial para administrar o catálogo.'},403);
 if(path==='/api/manage/image'){if(request.method!=='POST')return reply({error:'Método inválido.'},405);if(!env.BUCKET)return reply({error:'Armazenamento de imagens indisponível.'},503);const p=await request.json() as {image:string};if(typeof p.image!=='string'||p.image.length>1400000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.image))return reply({error:'Imagem inválida.'},400);const mime=p.image.slice(5,p.image.indexOf(';'));const bytes=Uint8Array.from(atob(p.image.split(',')[1]),c=>c.charCodeAt(0));const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71,jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255,webp=new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP';if(!(mime==='image/png'&&png||mime==='image/jpeg'&&jpg||mime==='image/webp'&&webp))return reply({error:'O arquivo não corresponde a uma imagem válida.'},400);const trava=await podeGravar(db,bytes.length);if(trava)return reply({error:trava},507);const id=crypto.randomUUID();await env.BUCKET.put('products/'+id,bytes,{httpMetadata:{contentType:mime}});await registrar(db,'products/'+id,bytes.length);return reply({url:'/api/media/'+id});/* endereço relativo: vale no domínio, no www e no workers.dev */}
 if(path==='/api/manage/mail'){const id=url.searchParams.get('id')||'';const mail=await db.prepare('SELECT html FROM cc_contacts WHERE id=?').bind(id).first<{html:string}>();return mail?reply({html:mail.html}):reply({error:'Contato não encontrado.'},404);}
 if(path==='/api/manage/backups'){const r=await db.prepare('SELECT id,payload,created FROM cc_backups ORDER BY created DESC LIMIT 20').all();return reply({backups:r.results});}
 if(path==='/api/manage/contacts'){const contacts=await db.prepare('SELECT id,payload,status,created FROM cc_contacts ORDER BY created DESC LIMIT 100').all();return reply({contacts:contacts.results})}
 if(path==='/api/manage/site'){
 const site=await siteRow();
 if(request.method==='GET')return reply(site?{settings:JSON.parse(site.payload),revision:site.revision,files:{}}:{settings:null,revision:0,files:{}});
 if(request.method!=='PUT')return reply({error:'Método inválido.'},405);
 const p=await request.json() as {settings:unknown;revision:number};
 // Configurações completas (o admin sempre manda tudo) não precisam dos produtos: os valores padrão que dependem
 // deles (linhas do menu e peças da abertura sem imagem) só entram quando falta alguma coisa (4.7.3, plano gratuito).
 const recebido=p.settings as {lines?:unknown;hero?:{pieces?:unknown}}|null;const pecas=Array.isArray(recebido?.hero?.pieces)?recebido!.hero!.pieces as {image?:unknown}[]:null;
 const completo=!!recebido&&Array.isArray(recebido.lines)&&!!pecas&&pecas.length>=3&&pecas.slice(0,3).every(x=>!!safeAsset(x?.image));
 const clean=sanitizeSettings(p.settings,defaultSettings(completo?[]:await productFields<{id:number;slug?:string;categories:{name:string}[]}>(['id','slug','categories'])));const current=site?.revision||0;if((p.revision||0)!==current)return reply({error:'As configurações foram alteradas em outra sessão. Recarregue antes de salvar.'},409);
 const payload=JSON.stringify(clean);
 if(site){const result=await db.batch([db.prepare('INSERT INTO cc_backups VALUES (?,?,?)').bind(crypto.randomUUID(),JSON.stringify({site:JSON.parse(site.payload),revision:site.revision}),Date.now()),db.prepare('UPDATE cc_state SET payload=?,revision=revision+1 WHERE id=? AND revision=?').bind(payload,siteStateId,current)]);if(result[1].meta.changes!==1)return reply({error:'Configurações alteradas em outra sessão. Recarregue.'},409)}
 else{const result=await db.prepare('INSERT OR IGNORE INTO cc_state(id,payload,revision) VALUES (?,?,1)').bind(siteStateId,payload).run();if(result.meta.changes!==1)return reply({error:'Configurações alteradas em outra sessão. Recarregue.'},409)}
 return reply({settings:clean,revision:current+1,files:{}});
 }
 if(path==='/api/manage/file'){
 if(request.method!=='POST')return reply({error:'Método inválido.'},405);if(!env.BUCKET)return reply({error:'Armazenamento de arquivos indisponível.'},503);
 const type=(request.headers.get('Content-Type')||'').split(';')[0].trim();const kind=type==='application/pdf'?'pdf':/^image\/(png|jpeg|webp)$/.test(type)?'image':'';if(!kind)return reply({error:'Envie um PDF ou uma imagem JPG, PNG ou WebP.'},400);
 const length=Number(request.headers.get('Content-Length')||0);if(length>FILE_LIMIT[kind])return reply({error:kind==='pdf'?'O PDF passa de 40 MB.':'A imagem passa de 6 MB.'},413);
 const bytes=new Uint8Array(await request.arrayBuffer());if(!bytes.length||bytes.length>FILE_LIMIT[kind])return reply({error:'Arquivo vazio ou grande demais.'},400);
 const ascii=(a:number,b:number)=>new TextDecoder().decode(bytes.slice(a,b));const isPdf=ascii(0,5)==='%PDF-';const isImage=(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71)||(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)||(ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP');
 if(kind==='pdf'?!isPdf:!isImage)return reply({error:'O conteúdo do arquivo não corresponde ao tipo informado.'},400);
 const name=decodeURIComponent(request.headers.get('X-File-Name')||'').replace(/[\r\n"\\]/g,'').slice(0,160)||(kind==='pdf'?'catalogo.pdf':'imagem');const id=crypto.randomUUID();
 const trava=await podeGravar(db,bytes.length);if(trava)return reply({error:trava},507);
 await env.BUCKET.put('files/'+id,bytes,{httpMetadata:{contentType:type,contentDisposition:`inline; filename*=UTF-8''${encodeURIComponent(name)}`}});await registrar(db,'files/'+id,bytes.length);
 return reply({url:'/api/media/files/'+id,name,size:bytes.length});/* relativo: o site resolve no próprio endereço */
 }
 if(path==='/api/manage/catalog'){
 if(request.method==='GET')return replyCatalog();
 // Só os produtos que mudaram (build/catalog-patch.ts, v4.7.2); o PUT abaixo segue para cargas grandes.
 if(request.method==='PATCH'){const r=await patchCatalog(db,catalogStateId,await request.json(),validateCatalog);return reply(r.data,r.status)}
 if(request.method!=='PUT')return reply({error:'Método inválido.'},405);const p=await request.json() as {products:unknown;revision:number};const products=validateCatalog(p.products);const text=JSON.stringify({products});if(enc.encode(text).length>LIMITE_CATALOGO)return reply({error:'Os dados do catálogo excedem 1,95 MB. Reduza descrições extensas ou divida o acervo antes de importar.'},413);if(p.revision!==head?.revision)return reply({error:'Outro usuário alterou o catálogo. Recarregue antes de salvar.'},409);
 const result=await db.batch([db.prepare('INSERT INTO cc_backups SELECT ?,payload,? FROM cc_state WHERE id=? AND revision=?').bind(crypto.randomUUID(),Date.now(),catalogStateId,p.revision),db.prepare('UPDATE cc_state SET payload=?,revision=revision+1 WHERE id=? AND revision=?').bind(text,catalogStateId,p.revision),db.prepare('DELETE FROM cc_backups WHERE id NOT IN (SELECT id FROM cc_backups ORDER BY created DESC LIMIT 20)')]);if(result[1].meta.changes!==1)return reply({error:'Catálogo alterado em outra sessão. Recarregue.'},409);return reply({products,revision:p.revision+1});
 }
 return reply({error:'Operação não encontrada.'},404);
 }catch(e){return reply({error:e instanceof Error?e.message:'Não foi possível concluir a operação.'},400)}
}
