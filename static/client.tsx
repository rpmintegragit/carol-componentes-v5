import {Component,lazy,Suspense,type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {GET as shipping} from '../app/api/frete/route';
import '../app/globals.css';
import '../app/movement.css';
import '../app/harvest.css';
import '../app/v4.css';
import '../app/v4-tema.css';
import '../app/hero.css';
import '../app/v44.css';
import '../app/v45.css';
import '../app/measures.css';

// GitHub Pages has no Worker/D1. Keep this preview adapter out of server builds.
const base=import.meta.env.BASE_URL;
const originalFetch=window.fetch.bind(window);
window.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,location.href);
 if(url.origin===location.origin&&url.pathname==='/api/frete')return shipping(new Request(url));
 return originalFetch(input,init);
};
// Code-split: o catálogo (dados + experiência) carrega como chunk separado,
// permitindo primeira pintura imediata do shell.
const Experience=lazy(()=>import('../app/experience'));
const pathname=decodeURIComponent(location.pathname.slice(base.length));
const slug=pathname.startsWith('produto/')?pathname.slice(8).replace(/\/$/,''):undefined;
const boot=<div className="boot-splash" aria-live="polite"><p>Carol Componentes</p></div>;
// Falha ao baixar uma parte da página (rede instável ou versão nova publicada):
// mensagem em português com opção de recarregar, nunca a tela em branco.
const failure=(what:string)=><main className="boot-splash boot-failure" role="alert"><p>Carol Componentes</p><h1>Não foi possível abrir {what}.</h1><span>Confira sua conexão e recarregue a página.</span><button type="button" onClick={()=>location.reload()}>Recarregar página</button></main>;
class LoadBoundary extends Component<{children:ReactNode},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true}}render(){return this.state.failed?failure('o catálogo'):this.props.children}}
const root=createRoot(document.getElementById('root')!);
if(pathname.replace(/\/$/,'')==='admin'){import('../app/admin-client').then(({default:Admin})=>root.render(<Admin/>)).catch(()=>root.render(failure('a área da equipe')))}else root.render(<LoadBoundary><Suspense fallback={boot}><Experience initialProduct={slug}/></Suspense></LoadBoundary>);
