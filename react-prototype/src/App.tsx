import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {parseCatalogManifest,MAX_CATALOG_BYTES,type CatalogMod} from './catalog';
import {serializeDeclaredFavoriteList} from './favorite-list-export';
import {serializeDeclaredBatchSelection} from './batch-selection-export';
import {compareDeclaredCatalogs,declaredCatalogFieldLabels} from './catalog-replacement-diff';
import {serializeDeclaredCatalogDiff} from './catalog-diff-export';
import {summarizeFavoriteCatalogImpact} from './favorite-catalog-impact';
import {summarizeSelectedCatalogImpact} from './selection-catalog-impact';
import {findDeclaredCrossGameIdReuses} from './catalog-cross-game-reuse';
import {compareDeclaredReferenceTargets} from './catalog-reference-changes';
import {compareDeclaredVersionConstraints} from './catalog-version-constraints';
import {summarizeDistinctDeclaredPreflightIds,declaredPreflightGroupLabels} from './catalog-preflight-distinct-ids';
import {serializeDeclaredPreflightOverlaps} from './catalog-preflight-overlap-export';
import {serializeDeclaredPreflightOverview} from './catalog-preflight-overview-export';
import {summarizeDeclaredConstraintDirections,declaredConstraintDirectionLabels} from './catalog-version-direction';
import {serializeDeclaredVersionConstraintChanges} from './catalog-version-constraints-export';
import {serializeDeclaredReferenceChanges} from './catalog-reference-export';
import {summarizeProposedRelationRegressions,declaredBlockingReasonLabels} from './catalog-relation-regressions';
import {serializeDeclaredRelationRegressions} from './catalog-relation-regression-export';
import {serializeDeclaredSelectedImpact} from './selection-impact-export';
import {serializeDeclaredFavoriteImpact} from './favorite-impact-export';
import {parseFavoriteInventory,compareFavoriteInventory,filterFavoriteInventoryEntries,serializeFavoriteInventoryComparison,MAX_FAVORITE_LIST_REVIEW_BYTES,type FavoriteInventoryReview} from './favorite-list-review';
import {matchesCatalogSearch,declaredSearchMatchFields} from './catalog-search';
import {compareModsByDeclaredSize,declaredSizeBytes} from './declared-size-sort';
import {summarizeDeclaredSizes} from './declared-size-summary';
import {analyzeModRelations} from './relation-analysis';
import {analyzeDeclaredBatch} from './batch-declared-analysis';
import {prepareBatchReviewReadiness} from './batch-review-readiness';
import {serializeDeclaredSessionReport,serializeDeclaredSessionArchive} from './session-report-export';
import {compareDeclaredSessionReports,serializeDeclaredSessionComparison} from './session-report-compare';
import {parseDeclaredSessionReview,compareReviewedDeclaredReports,serializeReviewedDeclaredComparison,MAX_SESSION_REVIEW_BYTES,type ReviewedDeclaredFile} from './session-report-review';
import {parseDeclaredComparisonReview,type ReviewedComparisonFile} from './session-comparison-review';
import {explainRelationIssue,summarizeRelationIssues} from './relation-guidance';
import {buildRelationTimeline} from './relation-timeline';
import {collectIncomingDeclaredRelations,indexIncomingDeclaredRelations,summarizeCrossGameIncoming} from './incoming-relations';
import {consolidateDiagnostic} from './diagnostic-report';
import SyntheticDiagnosticPreview from './SyntheticDiagnosticPreview';
import SyntheticGateLab from './SyntheticGateLab';
import SyntheticRuntimeEvidencePreview from './SyntheticRuntimeEvidencePreview';
import FixtureCrossPackageLab from './FixtureCrossPackageLab';
import {summarizeDeclaredStatus,type DeclaredStatusKind} from './library-declared-status';
import type {FolderInspection} from './inspection-types';
import type {LocalObservation} from './local-inventory-comparison.mjs';
import {PremiumDashboard} from './PremiumDashboard';
import {summarizeLocalDiagnostics} from './local-diagnostic-summary.mjs';
import {SimulatorSessionOverview} from './SimulatorSessionOverview';
import {appendLocalActivity,type LocalActivity,type LocalActivityAction} from './local-session-activity.mjs';
import {LocalSessionActivity} from './LocalSessionActivity';
import {LocalDiagnosticCenter} from './LocalDiagnosticCenter';
import {LocalInventoryLibrary} from './LocalInventoryLibrary';
import LocalSoundWorkspace from './LocalSoundWorkspace';
import FixtureLibraryPreview,{type FixtureLibraryContext} from './FixtureLibraryPreview';
import FixtureOmsiCorpusPreview from './FixtureOmsiCorpusPreview';
import FixtureStudioPreview from './FixtureStudioPreview';
import FixtureScsCorpusPreview from './FixtureScsCorpusPreview';
import SharedFixtureDiagnostic from './SharedFixtureDiagnostic';
import {OmsiDependencyPreview} from './OmsiDependencyPreview';
import {approvedArt,approvedArtComplete} from './negresco-art';
import {House,Gamepad2,Grid2X2,Library,FileText,Clock3,History,Settings2,ShieldCheck,Search,ChevronRight,ArrowLeft,LockKeyhole,Download,Trash2,CheckCircle2,AlertTriangle,Menu,Bus,Truck,Map as MapIcon,AudioLines,Sparkles} from 'lucide-react';

type GameId='omsi'|'ets2'|'ats';
type Screen='home'|'games'|'catalog'|'library'|'sound'|'details'|'queue'|'history'|'settings'|'security';
type Category='Todos'|'Ônibus'|'Mapas'|'Caminhões'|'Sons'|'Gráficos';
type Mod=CatalogMod;
const favoriteInventoryFieldNames={
 title:'Nome',game:'Jogo',category:'Categoria',version:'Versão'
} as const;
type PendingCatalogReplacement=
 |{kind:'import';catalog:Mod[];filename:string}
 |{kind:'demo'};
type DependencyLookupContext={
 sourceId:string;sourceTitle:string;targetId:string;
 origin:'home'|'catalog'|'library';
 returnFocus:'relations'|'incoming';
 hypotheticalVersion:string;
 previousGame:GameId|'all';previousCategory:Category;
 previousSearch:string;previousSort:'catalog'|'title'|'game';
};
type SessionBatchRecord={
 id:number;selectedIds:string[];selectedTitles:string[];selectedCount:number;
 games:GameId[];blockers:number;notices:number;
 source:'catalog-declarations';compatibilityVerified:false;installationVerified:false;
};
const games:Record<GameId,{title:string;publisher:string;app:number;color:string}> = {
 omsi:{title:'OMSI 2',publisher:'Aerosoft',app:252530,color:'#607fc8'},
 ets2:{title:'Euro Truck Simulator 2',publisher:'SCS Software',app:227300,color:'#b88c65'},
 ats:{title:'American Truck Simulator',publisher:'SCS Software',app:270880,color:'#c37c5d'}
};
const mods:Mod[]=[
 {id:'omsi-bus',title:'Ônibus Urbano Clássico',game:'omsi',category:'Ônibus',version:'1.0',description:'Veículo fictício usado apenas para validar o catálogo e os estados da interface.',size:'240 MB',safe:true},
 {id:'omsi-map',title:'Serra do Vale',game:'omsi',category:'Mapas',version:'0.9',description:'Mapa de demonstração. Nenhum arquivo real do jogo é acessado.',size:'1,2 GB',safe:true},
 {id:'omsi-sound',title:'Pacote de Sons',game:'omsi',category:'Sons',version:'1.1',description:'Prévia de um pacote de áudio fictício para os cartões.',size:'96 MB',safe:true},
 {id:'ets-truck',title:'Caminhão Rodoviário',game:'ets2',category:'Caminhões',version:'2.0',description:'Conteúdo ilustrativo para a biblioteca ETS2.',size:'320 MB',safe:true},
 {id:'ets-graphic',title:'Iluminação Noturna',game:'ets2',category:'Gráficos',version:'1.2',description:'Efeitos visuais para demonstração de filtros.',size:'76 MB',safe:true},
 {id:'ats-truck',title:'Long Haul Classic',game:'ats',category:'Caminhões',version:'1.4',description:'Caminhão fictício para teste de seleção dinâmica.',size:'410 MB',safe:true},
 {id:'ats-sound',title:'Motor & Estrada',game:'ats',category:'Sons',version:'1.0',description:'Pacote fictício para apresentar metadados.',size:'185 MB',safe:true}
];
const previewArt:Record<string,{glyph:string;first:string;second:string}> = {
 'omsi-bus':{glyph:'BUS',first:'#507ab9',second:'#18283e'},
 'omsi-map':{glyph:'MAP',first:'#729572',second:'#203c34'},
 'omsi-sound':{glyph:'SND',first:'#8c70b8',second:'#2c2446'},
 'ets-truck':{glyph:'TRK',first:'#b98858',second:'#393044'},
 'ets-graphic':{glyph:'FX',first:'#3b8caa',second:'#212f51'},
 'ats-truck':{glyph:'USA',first:'#b86669',second:'#33243b'},
 'ats-sound':{glyph:'V8',first:'#ad9562',second:'#49323c'}
};
function ModArtwork({mod}:{mod:Mod}){
 const palette:[string,string][]= [
  ['#557ab8','#222b45'],['#698778','#253c38'],['#9075bc','#372b53'],
  ['#aa785d','#49352d'],['#508d9e','#243c50'],['#b16f86','#472739']
 ];
 const hash=Array.from(mod.id).reduce((n,ch)=>((n*31+ch.charCodeAt(0))>>>0),0);
 const pair=palette[hash%palette.length];
 const art=previewArt[mod.id]??{glyph:mod.category==='Ônibus'?'BUS':mod.category==='Mapas'?'MAP':mod.category==='Caminhões'?'TRK':mod.category==='Sons'?'SND':'FX',first:pair[0],second:pair[1]};
 const Icon=mod.category==='Ônibus'?Bus:mod.category==='Caminhões'?Truck:mod.category==='Mapas'?MapIcon:mod.category==='Sons'?AudioLines:Sparkles;
 return <div className="mod-cover premium-mod-art" data-game={mod.game} data-kind={mod.category==='Ônibus'||mod.category==='Caminhões'?'vehicle':'other'} style={{'--mod-first':art.first,'--mod-second':art.second} as React.CSSProperties}>
  <span className="mod-cover-glyph" aria-hidden="true">{art.glyph}</span><Icon className="premium-mod-icon" size={56} strokeWidth={1.4} aria-hidden="true"/>
  <div className="mod-cover-caption"><strong>{mod.title}</strong><small>VISUAL ILUSTRATIVO</small></div>
 </div>;
}
const nav:{id:Screen;label:string;icon:typeof House}[]=[
 {id:'home',label:'Início',icon:House},{id:'games',label:'Jogos',icon:Gamepad2},
 {id:'catalog',label:'Catálogo de mods',icon:Grid2X2},{id:'library',label:'Minha biblioteca',icon:Library},{id:'sound',label:'Sound Studio',icon:AudioLines},
 {id:'details',label:'Detalhes',icon:FileText},{id:'queue',label:'Fila de tarefas',icon:Clock3},
 {id:'history',label:'Histórico',icon:History},{id:'settings',label:'Configurações',icon:Settings2},
 {id:'security',label:'Segurança',icon:ShieldCheck}
];
const categories:Category[]=['Todos','Ônibus','Mapas','Caminhões','Sons','Gráficos'];
function GameCover({id,large=false,panoramic=false}:{id:GameId;large?:boolean;panoramic?:boolean}){
 const game=games[id];
 const [loaded,setLoaded]=useState(false);
 return <div className={'game-cover '+(large?'large':'')} data-cover-loaded={loaded?'true':'false'} style={{'--game-color':game.color} as React.CSSProperties}>
  <img className={loaded?'cover-loaded':''} src={`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${game.app}/${panoramic?'library_hero.jpg':'library_600x900.jpg'}`} alt="" aria-hidden="true" loading="lazy" decoding="async" onLoad={e=>setLoaded(e.currentTarget.naturalWidth>0)} onError={()=>setLoaded(false)}/>
  <div className="cover-fallback"><strong>{game.title}</strong><span>{game.publisher}</span></div>
 </div>;
}
type SavedPreferences={favorites:string[];sidebar:boolean;dense:boolean;catalogScope:'demo'};

const PREFS_KEY='omsi-manager-preview:prefs:v1';
function readPreferences():SavedPreferences{
 const defaults:SavedPreferences={favorites:[],sidebar:true,dense:false,catalogScope:'demo'};
 try{
  const parsed:unknown=JSON.parse(window.localStorage.getItem(PREFS_KEY)??'null');
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return defaults;
  const obj=parsed as Partial<SavedPreferences>;
  const allowed=new Set(mods.map(m=>m.id));
  // Legacy entries lack provenance: their IDs may have come from an imported
  // catalog with IDs reused by the demo. Drop ambiguous favorites fail-closed.
  return {
   favorites:obj.catalogScope==='demo'&&Array.isArray(obj.favorites)?
    Array.from(new Set(obj.favorites.filter((id):id is string=>
     typeof id==='string'&&allowed.has(id)))):[],
   sidebar:typeof obj.sidebar==='boolean'?obj.sidebar:true,
   dense:obj.dense===true,
   catalogScope:'demo'
  };
 }catch{return defaults}
}
function DeclaredSearchEvidence({mod,query}:{mod:Mod;query:string}){
 const matches=declaredSearchMatchFields(mod,query);
 if(!matches.id&&!matches.version)return null;
 return <span className="mod-search-evidence" role="note" aria-label="Campos declarados que coincidem com a busca">
  {matches.id&&<span>ID declarado: <strong>{mod.id}</strong></span>}
  {matches.version&&<span>Versão declarada: <strong>{mod.version}</strong></span>}
 </span>;
}
export default function App(){
 const [screen,setScreen]=useState<Screen>('home');
 const [sharedFixtureSnapshot,setSharedFixtureSnapshot]=useState<string|null>(null);
 const [fixtureLibraryContext,setFixtureLibraryContext]=useState<FixtureLibraryContext|null>(null);
 const [fixtureCorpusVariant,setFixtureCorpusVariant]=useState<string|null>(null);
 const [fixtureScsRoot,setFixtureScsRoot]=useState<string|null>(null);
 const [selectedGame,setSelectedGame]=useState<GameId|'all'>('all');
 const [catalogSort,setCatalogSort]=useState<'catalog'|'title'|'game'>('catalog');
 const [featuredGame,setFeaturedGame]=useState<GameId>('omsi');
 const [libraryGame,setLibraryGame]=useState<GameId|'all'>('all');
 const [libraryCategory,setLibraryCategory]=useState<Category>('Todos');
 const [libraryDeclaredStatus,setLibraryDeclaredStatus]=useState<DeclaredStatusKind|'all'>('all');
 const [librarySizeFilter,setLibrarySizeFilter]=useState<'all'|'known'|'unknown'>('all');
 const [libraryIncomingFilter,setLibraryIncomingFilter]=useState<'all'|'with'|'without'|'cross-game'>('all');
 const [libraryOnlySelected,setLibraryOnlySelected]=useState(false);
 const [librarySearch,setLibrarySearch]=useState('');
 const [librarySort,setLibrarySort]=useState<'catalog'|'title'|'game'|'alerts'|'size-desc'|'size-asc'|'incoming'>('catalog');
 const [detailOrigin,setDetailOrigin]=useState<'home'|'catalog'|'library'>('catalog');
 const [detailFocus,setDetailFocus]=useState<'overview'|'relations'|'incoming'>('overview');
 const [dependencyLookup,setDependencyLookup]=useState<DependencyLookupContext|null>(null);
 const [category,setCategory]=useState<Category>('Todos');
 const [search,setSearch]=useState('');
 const [selectedMod,setSelectedMod]=useState(mods[0].id);
 const focusDetailsTitleAfterStep=useRef(false);
 const [hypotheticalGameVersion,setHypotheticalGameVersion]=useState('');
 const [incomingView,setIncomingView]=useState<{
  modId:string;kind:'all'|'requires'|'conflicts';scope:'all'|'same-game'|'cross-game'
 }>({modId:mods[0].id,kind:'all',scope:'all'});
 const [catalogMods,setCatalogMods]=useState<Mod[]>(mods);
 const [catalogSource,setCatalogSource]=useState('Demonstração');
 const [catalogError,setCatalogError]=useState('');
 const [pendingCatalogReplacement,setPendingCatalogReplacement]=useState<PendingCatalogReplacement|null>(null);
 const [inspections,setInspections]=useState<Partial<Record<GameId,FolderInspection>>>({});
 const localSummary=useMemo(()=>summarizeLocalDiagnostics(inspections),[inspections]);
 const [localReference,setLocalReference]=useState<LocalObservation|null>(null);
 const [localActivity,setLocalActivity]=useState<LocalActivity[]>([]);
 function recordLocalActivity(game:GameId,action:LocalActivityAction){
  setLocalActivity(previous=>appendLocalActivity(previous,game,action));
 }
 function acceptLocalInspection(game:GameId,report:FolderInspection){
  recordLocalActivity(game,report.status==='ok'?'inspection-observed':report.status==='cancelled'?'inspection-cancelled':'inspection-unavailable');
  if(report.status!=='cancelled')setInspections(old=>({...old,[game]:report}));
 }
 function changeLocalReference(next:LocalObservation|null){
  if(next)recordLocalActivity(next.game,'reference-saved');
  else if(localReference)recordLocalActivity(localReference.game,'reference-discarded');
  setLocalReference(next);
 }
 const [inspecting,setInspecting]=useState<GameId|null>(null);
 const [discovering,setDiscovering]=useState(false);
 const discoveryBusy=useRef(false);
 const startupDiscoveryRan=useRef(false);
 const [discoverAtStartup,setDiscoverAtStartup]=useState(()=>{
  try{return window.localStorage.getItem('omsi-preview-steam-discovery-at-startup-v1')==='true';}
  catch{return false;}
 });
 const [startupDiscoveryError,setStartupDiscoveryError]=useState('');
 const [steamResults,setSteamResults]=useState<Partial<Record<GameId,string>>>({});
 const [steamOptions,setSteamOptions]=useState<Partial<Record<GameId,{id:string;label:string;steamBuildId?:string|null}[]>>>({});
 const [chosenSteam,setChosenSteam]=useState<Partial<Record<GameId,string>>>({});
 const [preferredSteam,setPreferredSteam]=useState<Partial<Record<GameId,string>>>(()=> {
  const saved:Partial<Record<GameId,string>>={};
  try{for(const id of Object.keys(games) as GameId[]){
   const v=window.localStorage.getItem('omsi-preview-preferred-steam-v1-'+id);
   if(v&&/^[0-9a-f]{64}$/.test(v))saved[id]=v;
  }}catch{}
  return saved;
 });
 const [preferredSteamIds,setPreferredSteamIds]=useState<Partial<Record<GameId,string|null>>>({});
 const [steamSearchState,setSteamSearchState]=useState<Partial<Record<GameId,'complete'|'inconclusive'>>>({});
 const [preferenceErrors,setPreferenceErrors]=useState<Partial<Record<GameId,string>>>({});
 const [customResults,setCustomResults]=useState<Partial<Record<GameId,string>>>({});
 const inspectorAvailable=typeof window.omsiPreview?.inspectGame==='function';
 const runtime=window.omsiPreview?.runtime;
 const osLabel=runtime?.operatingSystem==='windows'?'Windows':
  runtime?.operatingSystem==='linux'?'Linux':
  runtime?.operatingSystem==='unsupported'?'Sistema não homologado':
  'Prévia no navegador';
 const initialPrefs=useMemo(readPreferences,[]);
 const [favorites,setFavorites]=useState<string[]>(initialPrefs.favorites);
 const [batchSelected,setBatchSelected]=useState<string[]>([]);
 const [batchOpen,setBatchOpen]=useState(false);
 const [batchHistory,setBatchHistory]=useState<SessionBatchRecord[]>([]);
 const [reviewedFile,setReviewedFile]=useState<ReviewedDeclaredFile|null>(null);
 const [reviewedComparisonFile,setReviewedComparisonFile]=useState<ReviewedComparisonFile|null>(null);
 const [reviewError,setReviewError]=useState('');
 const [reviewReading,setReviewReading]=useState(false);
 const [favoriteInventoryReview,setFavoriteInventoryReview]=useState<FavoriteInventoryReview|null>(null);
 const [favoriteInventoryError,setFavoriteInventoryError]=useState('');
 const [favoriteInventoryReading,setFavoriteInventoryReading]=useState(false);
 const [favoriteInventorySearch,setFavoriteInventorySearch]=useState('');
 const [favoriteInventoryVisibleLimits,setFavoriteInventoryVisibleLimits]=useState({
  exact:20,changed:20,missing:20
 });
 const [reviewBeforeId,setReviewBeforeId]=useState<number|null>(null);
 const [reviewAfterId,setReviewAfterId]=useState<number|null>(null);
 // Reviewed exports are never promoted to the session history.
 const reviewedAfterReport=reviewedFile?.reports.find(r=>r.reportId===reviewAfterId)??reviewedFile?.reports[1];
 const reviewedBeforeReport=reviewedFile?.reports.find(r=>r.reportId===reviewBeforeId&&r.reportId!==reviewedAfterReport?.reportId)??
  reviewedFile?.reports.find(r=>r.reportId!==reviewedAfterReport?.reportId);
 const reviewedComparison=useMemo(()=>reviewedBeforeReport&&reviewedAfterReport?
  compareReviewedDeclaredReports(reviewedBeforeReport,reviewedAfterReport):null,
  [reviewedBeforeReport,reviewedAfterReport]);
 const [compareBeforeId,setCompareBeforeId]=useState<number|null>(null);
 const [compareAfterId,setCompareAfterId]=useState<number|null>(null);
 const [lastRemovedReport,setLastRemovedReport]=useState<SessionBatchRecord|null>(null);
 const nextSessionReportId=useRef(1);
 const focusCatalogReplacementPrompt=useRef(false);
 const focusAfterCatalogReplacement=useRef(false);
 // Invalidate stale asynchronous File.text() completions after a new choice/reset.
 const reviewReadGeneration=useRef(0);
 const favoriteInventoryReadGeneration=useRef(0);
 const catalogReadGeneration=useRef(0);
 // Automatically choose the two most recent *distinct* stored reports.
 // Explicit selections remain stable while their reports exist.
 const compareAfterReport=batchHistory.find(r=>r.id===compareAfterId)??batchHistory[0];
 const compareBeforeReport=batchHistory.find(r=>
  r.id===compareBeforeId&&r.id!==compareAfterReport?.id)??
  batchHistory.find(r=>r.id!==compareAfterReport?.id);
 const reportComparison=useMemo(()=>compareAfterReport&&compareBeforeReport?
  compareDeclaredSessionReports(compareBeforeReport,compareAfterReport):null,
  [compareBeforeReport,compareAfterReport]);
 const [sidebar,setSidebar]=useState(initialPrefs.sidebar);
 const [dense,setDense]=useState(initialPrefs.dense);
 const [toast,setToast]=useState('');
 useEffect(()=>{
  // Persist only demo-bound favorites: imported catalogs are intentionally
  // memory-only and may reuse the same ID with unrelated declared metadata.
  try{window.localStorage.setItem(PREFS_KEY,JSON.stringify({
   favorites:catalogSource==='Demonstração'?favorites:[],
   sidebar,dense,catalogScope:'demo'
  }));}
  catch{/* private-mode storage can be unavailable; keep session state */}
 },[favorites,sidebar,dense,catalogSource]);
 const selected=catalogMods.find(m=>m.id===selectedMod)??catalogMods[0];
 const selectedDeclaredBytes=declaredSizeBytes(selected.size);
 const selectedDeclaredLabel=selectedDeclaredBytes===null?'Formato não reconhecido':
  selectedDeclaredBytes===0?'Zero declarado':'Tamanho reconhecido';
 const selectedDeclaredDisplay=selectedDeclaredBytes!==null?
  summarizeDeclaredSizes([selected]).subtotal:null;
 const relationAnalysis=useMemo(()=>analyzeModRelations(catalogMods,selected.id,hypotheticalGameVersion),[catalogMods,selected.id,hypotheticalGameVersion]);
 const relationSummary=summarizeRelationIssues(relationAnalysis.issues);
 const relationTimeline=useMemo(()=>buildRelationTimeline(relationAnalysis,selected.id),[relationAnalysis,selected.id]);
 // Build a single index of direct incoming edges for the whole JSON catalog.
 // The selected record, Library cards, filters and sort share that same index.
 const incomingById=useMemo(()=>indexIncomingDeclaredRelations(catalogMods),[catalogMods]);
 const incomingRelations=incomingById.get(selected.id)??
  collectIncomingDeclaredRelations(catalogMods,selected.id);
 // This view is scoped to the current catalog entry, never another mod.
 const incomingKind=incomingView.modId===selected.id?incomingView.kind:'all';
 const incomingScope=incomingView.modId===selected.id?incomingView.scope:'all';
 const sourceVisible=(differentGame:boolean)=>incomingScope==='all'||
  (incomingScope==='cross-game'?differentGame:!differentGame);
 const incomingRequires=(incomingKind==='conflicts'?[]:incomingRelations.requiredBy)
  .filter(source=>sourceVisible(source.differentGame));
 const incomingConflicts=(incomingKind==='requires'?[]:incomingRelations.conflictDeclaredBy)
  .filter(source=>sourceVisible(source.differentGame));
 const incomingVisibleTotal=incomingRequires.length+incomingConflicts.length;
 // One catalog record can mention the same target twice (requires + conflicts).
 // The count of originating IDs must not be confused with the number of edges.
 const incomingOriginCount=new Set([
  ...incomingRelations.requiredBy,...incomingRelations.conflictDeclaredBy
 ].map(source=>source.id)).size;
 const incomingCrossGameSummary=summarizeCrossGameIncoming(incomingRelations);
 const diagnostic=useMemo(()=>consolidateDiagnostic(selected.game,selected.id,catalogSource,relationAnalysis,inspections[selected.game],hypotheticalGameVersion),[selected.game,selected.id,catalogSource,relationAnalysis,inspections,hypotheticalGameVersion]);
 const filtered=useMemo(()=>{
  // Exact target ID for a dependency jump; editing the query restores fuzzy search.
  const targetId=dependencyLookup?.targetId===search?dependencyLookup.targetId:null;
  const matching=catalogMods.filter(m=>
   (selectedGame==='all'||m.game===selectedGame)&&
   (category==='Todos'||m.category===category)&&
   (targetId!==null?m.id===targetId:matchesCatalogSearch(m,games[m.game].title,search)));
  if(catalogSort==='catalog')return matching;
  if(catalogSort==='title')return [...matching].sort((a,b)=>
   a.title.localeCompare(b.title,'pt-BR')||a.id.localeCompare(b.id));
  const order:Record<GameId,number>={omsi:0,ets2:1,ats:2};
  return [...matching].sort((a,b)=>
   order[a.game]-order[b.game]||
   a.title.localeCompare(b.title,'pt-BR')||a.id.localeCompare(b.id));
 },[catalogMods,selectedGame,category,search,catalogSort,dependencyLookup]);
 const favoriteMods=useMemo(()=>catalogMods.filter(m=>favorites.includes(m.id)),[catalogMods,favorites]);
 const favoriteInventoryComparison=useMemo(()=>favoriteInventoryReview?
  compareFavoriteInventory(favoriteInventoryReview.entries,catalogMods):null,
  [favoriteInventoryReview,catalogMods]);
 const favoriteInventoryVisible=useMemo(()=>favoriteInventoryComparison?
  filterFavoriteInventoryEntries(favoriteInventoryComparison,catalogMods,favoriteInventorySearch):null,
  [favoriteInventoryComparison,catalogMods,favoriteInventorySearch]);
 const favoriteInventoryVisibleCount=favoriteInventoryVisible?
  favoriteInventoryVisible.exact.length+favoriteInventoryVisible.changed.length+
  favoriteInventoryVisible.missing.length:0;
 const favoriteIncomingCounts=useMemo(()=>favoriteMods.reduce((counts,mod)=>{
  const links=incomingById.get(mod.id);
  if((links?.requiredBy.length??0)+(links?.conflictDeclaredBy.length??0)>0)
   counts.withReferences++;
  else counts.withoutReferences++;
  // Cross-game mentions are JSON metadata, never a compatibility verdict.
  if(summarizeCrossGameIncoming(links).total>0)counts.crossGame++;
  return counts;
 },{withReferences:0,withoutReferences:0,crossGame:0}),[favoriteMods,incomingById]);
 const activeBatch=useMemo(()=>batchSelected.filter(id=>
  favorites.includes(id)&&catalogMods.some(m=>m.id===id)),[batchSelected,favorites,catalogMods]);
 // Group counts are computed cheaply; dependency analysis is on demand.
 const selectionByGame=useMemo(()=>{
  const ids=new Set(activeBatch);
  return (['omsi','ets2','ats'] as const)
   .map(game=>({game,count:catalogMods.filter(m=>m.game===game&&ids.has(m.id)).length}))
   .filter(group=>group.count>0);
 },[catalogMods,activeBatch]);
 const batchReport=useMemo(()=>batchOpen&&activeBatch.length?
  analyzeDeclaredBatch(catalogMods,activeBatch):null,[catalogMods,activeBatch,batchOpen]);
 const batchReadiness=useMemo(()=>batchReport?
  prepareBatchReviewReadiness(batchReport):null,[batchReport]);
 const declaredStatuses=useMemo(()=>new Map(catalogMods.map(mod=>[mod.id,summarizeDeclaredStatus(catalogMods,mod.id)])),[catalogMods]);
 const libraryAlerts=useMemo(()=>favoriteMods.reduce((counts,mod)=>{
  const status=declaredStatuses.get(mod.id);
  if(status?.kind==='blocking')counts.blocking++;
  if(status?.kind==='attention')counts.attention++;
  return counts;
 },{blocking:0,attention:0}),[favoriteMods,declaredStatuses]);
 const libraryMods=useMemo(()=>{
  // Search never changes the underlying favorites or declared status.
  const matchesIncomingFilter=(id:string)=>{
   if(libraryIncomingFilter==='all')return true;
   const links=incomingById.get(id);
   if(libraryIncomingFilter==='cross-game')
    return summarizeCrossGameIncoming(links).total>0;
   const hasIncoming=(links?.requiredBy.length??0)+(links?.conflictDeclaredBy.length??0)>0;
   return hasIncoming===(libraryIncomingFilter==='with');
  };
  const list=favoriteMods.filter(m=>
   (libraryGame==='all'||m.game===libraryGame)&&
   (libraryCategory==='Todos'||m.category===libraryCategory)&&
   (libraryDeclaredStatus==='all'||declaredStatuses.get(m.id)?.kind===libraryDeclaredStatus)&&
    (librarySizeFilter==='all'||(declaredSizeBytes(m.size)!==null)===(librarySizeFilter==='known'))&&
   matchesIncomingFilter(m.id)&&
   (!libraryOnlySelected||activeBatch.includes(m.id))&&
   matchesCatalogSearch(m,games[m.game].title,librarySearch)
  );
  if(librarySort==='incoming'){
   // Count direct incoming edges across the whole validated catalog;
   // not popularity, severity, compatibility or installed state.
   const count=(id:string)=>{
    const entry=incomingById.get(id);
    return {total:(entry?.requiredBy.length??0)+(entry?.conflictDeclaredBy.length??0),
     required:entry?.requiredBy.length??0};
   };
   return [...list].sort((a,b)=>{
    const x=count(a.id),y=count(b.id);
    return y.total-x.total||y.required-x.required||
     a.title.localeCompare(b.title,'pt-BR')||a.id.localeCompare(b.id);
   });
  }
  if(librarySort==='alerts'){
   // Priority is based on declared metadata only: it never authenticates mod state.
   const rank:Record<DeclaredStatusKind,number>={blocking:0,attention:1,'no-issues':2};
   return [...list].sort((a,b)=>{
    const level=(rank[declaredStatuses.get(a.id)?.kind??'no-issues']-
     rank[declaredStatuses.get(b.id)?.kind??'no-issues']);
    return level||a.title.localeCompare(b.title,'pt-BR')||a.id.localeCompare(b.id);
   });
  }
  if(librarySort==='size-desc'||librarySort==='size-asc')
   return [...list].sort((a,b)=>compareModsByDeclaredSize(a,b,
    librarySort==='size-asc'?'asc':'desc'));
  if(librarySort==='title')return [...list].sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
  if(librarySort==='game'){
   const order:Record<GameId,number>={omsi:0,ets2:1,ats:2};
   return [...list].sort((a,b)=>order[a.game]-order[b.game]||a.title.localeCompare(b.title,'pt-BR'));
  }
  return list;
 },[favoriteMods,libraryGame,libraryCategory,libraryDeclaredStatus,libraryOnlySelected,activeBatch,librarySearch,librarySort,librarySizeFilter,libraryIncomingFilter,declaredStatuses,incomingById]);
 const librarySizeSummary=useMemo(()=>summarizeDeclaredSizes(libraryMods),[libraryMods]);
 const allFavoritesSizeSummary=useMemo(()=>summarizeDeclaredSizes(favoriteMods),[favoriteMods]);
 const libraryGameSummary=useMemo(()=>(['omsi','ets2','ats'] as GameId[])
  .map(game=>{
   const items=favoriteMods.filter(mod=>mod.game===game);
   return {game,count:items.length,size:summarizeDeclaredSizes(items)};
  }).filter(group=>group.count>0),[favoriteMods]);
 const visibleLibraryAlerts=useMemo(()=>libraryMods.reduce((counts,mod)=>{
  const kind=declaredStatuses.get(mod.id)?.kind;
  if(kind==='blocking')counts.blocking++;
  if(kind==='attention')counts.attention++;
  return counts;
 },{blocking:0,attention:0}),[libraryMods,declaredStatuses]);
 // A batch selection survives filtering; reveal selections outside the current view.
 const detailCandidates=detailOrigin==='library'?libraryMods:
  detailOrigin==='home'?catalogMods.slice(0,4):filtered;
 const detailPosition=detailCandidates.findIndex(mod=>mod.id===selectedMod);
 const detailPrev=detailPosition>0?detailCandidates[detailPosition-1]:null;
 const detailNext=detailPosition>=0&&detailPosition<detailCandidates.length-1?
  detailCandidates[detailPosition+1]:null;
 const visibleLibraryIds=new Set(libraryMods.map(mod=>mod.id));
 const hiddenSelectedMods=favoriteMods.filter(mod=>activeBatch.includes(mod.id)&&!visibleLibraryIds.has(mod.id));
 const hiddenBatchCount=hiddenSelectedMods.length;
 const visibleBatchCount=activeBatch.length-hiddenBatchCount;
 const activeLibraryControlCount=[
  libraryGame!=='all',libraryCategory!=='Todos',
  libraryDeclaredStatus!=='all',librarySizeFilter!=='all',libraryIncomingFilter!=='all',libraryOnlySelected,librarySearch.trim().length>0,
  librarySort!=='catalog'
 ].filter(Boolean).length;
 function resetLibraryControls(){
  setLibraryGame('all');setLibraryCategory('Todos');
  setLibraryDeclaredStatus('all');setLibrarySizeFilter('all');setLibraryIncomingFilter('all');
  setLibraryOnlySelected(false);setLibrarySearch('');setLibrarySort('catalog');
 }
 function saveBatchToSession(){
  if(!batchReport||!batchOpen)return;
  const selectedTitles=activeBatch.map(id=>catalogMods.find(m=>m.id===id)?.title)
   .filter((title):title is string=>typeof title==='string');
  if(selectedTitles.length!==batchReport.selectedCount)return;
  const reportId=nextSessionReportId.current++;
  setLastRemovedReport(null);
  setBatchHistory(existing=>[{
   id:reportId,selectedIds:[...activeBatch],selectedTitles,
   selectedCount:batchReport.selectedCount,
   games:batchReport.groups.map(g=>g.game),
   blockers:batchReport.blockers,notices:batchReport.notices,
   source:'catalog-declarations' as const,compatibilityVerified:false as const,
   installationVerified:false as const
  },...existing].slice(0,10));
  setToast('Resumo declarado guardado somente nesta sessão. Não representa instalação.');
 }
 function removeSessionReport(record:SessionBatchRecord){
  // The clicked History button disappears, so move focus to the undo action.
  focusHistoryAfterReportChange.current='undo';
  setBatchHistory(existing=>existing.filter(item=>item.id!==record.id));
  setLastRemovedReport(record);
 }
 function undoRemovedSessionReport(){
  if(!lastRemovedReport)return;
  const report=lastRemovedReport;
  // Undo removes its own button. Return focus to the restored report.
  focusHistoryAfterReportChange.current=report.id;
  setBatchHistory(existing=>existing.some(item=>item.id===report.id)?
   existing:[...existing,report].sort((a,b)=>b.id-a.id).slice(0,10));
  setLastRemovedReport(null);
 }
 function clearAllSessionReports(){
  // Clear means discard, not stash a hidden snapshot for later restoration.
  // The old clear button disappears; move keyboard focus to History heading.
  focusHistoryAfterReportChange.current='cleared';
  setBatchHistory([]);
  setLastRemovedReport(null);
  setToast('Resumos temporários desta sessão limpos. Nenhum arquivo de jogo foi alterado.');
 }
 function downloadDeclaredJson(json:string,filename:string){
  // Only this user click may start a local browser download.
  let url:string|null=null;
  try{
   const blob=new Blob([json],{type:'application/json;charset=utf-8'});
   url=URL.createObjectURL(blob);
   const link=document.createElement('a');
   link.href=url;link.download=filename;
   document.body.appendChild(link);
   try{link.click();}finally{link.remove();}
   const urlToRevoke=url;
   // Keep the Blob available while the browser acquires the download.
   window.setTimeout(()=>URL.revokeObjectURL(urlToRevoke),10000);
   url=null;
  }catch{
   if(url)URL.revokeObjectURL(url);
   throw Error('DECLARED_SESSION_DOWNLOAD_FAILED');
  }
 }
 async function reviewFavoriteInventoryFile(event:React.ChangeEvent<HTMLInputElement>){
  const file=event.currentTarget.files?.[0];
  event.currentTarget.value='';
  if(!file)return;
  const generation=++favoriteInventoryReadGeneration.current;
  setFavoriteInventoryReview(null);
  setFavoriteInventorySearch('');
  setFavoriteInventoryVisibleLimits({exact:20,changed:20,missing:20});
  setFavoriteInventoryError('');
  setFavoriteInventoryReading(true);
  try{
   if(file.size>MAX_FAVORITE_LIST_REVIEW_BYTES)throw Error('INVENTORY_TOO_LARGE');
   const raw=await file.text();
   if(generation!==favoriteInventoryReadGeneration.current)return;
   setFavoriteInventoryReview(parseFavoriteInventory(raw));
  }catch(error){
   if(generation!==favoriteInventoryReadGeneration.current)return;
   setFavoriteInventoryError(error instanceof Error&&error.message==='INVENTORY_TOO_LARGE'?
    'Arquivo excede o limite de 128 KiB. Nenhum favorito foi alterado.':
    'Lista de favoritos incompatível ou adulterada. Nenhum favorito foi alterado.');
  }finally{
   if(generation===favoriteInventoryReadGeneration.current)setFavoriteInventoryReading(false);
  }
 }
 function discardFavoriteInventoryReview(){
  ++favoriteInventoryReadGeneration.current;
  setFavoriteInventoryReading(false);
  setFavoriteInventoryReview(null);
  setFavoriteInventorySearch('');
  setFavoriteInventoryVisibleLimits({exact:20,changed:20,missing:20});
  setFavoriteInventoryError('');
  document.querySelector<HTMLInputElement>(
   'input[aria-label="Arquivo JSON da lista de favoritos"]'
  )?.focus({preventScroll:true});
 }
 function exportFavoriteInventoryComparison(){
  if(!favoriteInventoryComparison||!favoriteInventoryReview)return;
  try{
   downloadDeclaredJson(serializeFavoriteInventoryComparison(favoriteInventoryComparison),
    'OMSI-Manager-Conferencia-de-Favoritos.json');
  }catch{setToast('Não foi possível exportar a conferência declarativa de favoritos.');}
 }
 function exportFavoriteInventory(){
  if(favoriteMods.length===0)return;
  try{
   downloadDeclaredJson(serializeDeclaredFavoriteList(favoriteMods),
    'OMSI-Manager-Lista-de-Favoritos.json');
  }catch{setToast('Não foi possível exportar a lista de favoritos declarados.');}
 }
 function exportPendingPreflightOverview(){
  if(!pendingCatalogReplacement||!catalogReplacementDiff||
   !catalogPreflightDistinctIds||!catalogReferenceChanges||
   !catalogVersionConstraints||!catalogRelationRegressions)return;
  try{
   downloadDeclaredJson(serializeDeclaredPreflightOverview({
    diff:catalogReplacementDiff,
    summary:catalogPreflightDistinctIds,
    groups:{
     'cross-game':catalogCrossGameReuse.length,
     blockers:catalogRelationRegressionCount,
     references:catalogReferenceChanges.changed.length,
     versions:catalogVersionConstraints.changed.length
    }
   }),'OMSI-Manager-Resumo-do-Pre-voo.json');
  }catch{setToast('Não foi possível exportar o resumo declarativo do pré-voo.');}
 }
 function exportPendingPreflightOverlaps(){
  if(!pendingCatalogReplacement||!catalogPreflightDistinctIds||
   catalogPreflightDistinctIds.overlappingIds<1)return;
  try{
   downloadDeclaredJson(serializeDeclaredPreflightOverlaps(catalogPreflightDistinctIds),
    'OMSI-Manager-IDs-Sobrepostos.json');
  }catch{setToast('Não foi possível exportar os IDs declarados sobrepostos.');}
 }
 function exportPendingVersionConstraints(){
  if(!pendingCatalogReplacement||!catalogVersionConstraints||
   catalogVersionConstraints.changed.length<1)return;
  try{
   downloadDeclaredJson(serializeDeclaredVersionConstraintChanges(catalogVersionConstraints),
    'OMSI-Manager-Exigencias-de-Versao.json');
  }catch{setToast('Não foi possível exportar as exigências declaradas de versão.');}
 }
 function exportPendingReferenceChanges(){
  if(!pendingCatalogReplacement||!catalogReferenceChanges||
   catalogReferenceChanges.changed.length<1)return;
  try{
   downloadDeclaredJson(serializeDeclaredReferenceChanges(catalogReferenceChanges),
    'OMSI-Manager-Alvos-de-Referencias.json');
  }catch{setToast('Não foi possível exportar os alvos declarados de dependências e conflitos.');}
 }
 function exportPendingRelationRegressions(){
  if(!pendingCatalogReplacement||!catalogRelationRegressions||catalogRelationRegressionCount<1)return;
  try{
   downloadDeclaredJson(serializeDeclaredRelationRegressions(catalogRelationRegressions),
    'OMSI-Manager-Bloqueios-Declarados.json');
  }catch{setToast('Não foi possível exportar a comparação declarativa dos bloqueios.');}
 }
 function exportPendingSelectedImpact(){
  if(!pendingCatalogReplacement||!catalogSelectedImpact||catalogSelectedImpact.total<1)return;
  try{
   downloadDeclaredJson(serializeDeclaredSelectedImpact(catalogSelectedImpact),
    'OMSI-Manager-Impacto-da-Selecao.json');
  }catch{setToast('Não foi possível exportar o impacto declarativo da seleção ativa.');}
 }
 function exportPendingFavoriteImpact(){
  if(!pendingCatalogReplacement||!catalogFavoriteImpact||catalogFavoriteImpact.total<1)return;
  try{
   downloadDeclaredJson(serializeDeclaredFavoriteImpact(catalogFavoriteImpact),
    'OMSI-Manager-Impacto-nos-Favoritos.json');
  }catch{setToast('Não foi possível exportar o impacto declarativo sobre favoritos.');}
 }
 function exportPendingCatalogDiff(){
  if(!pendingCatalogReplacement||!catalogReplacementDiff)return;
  try{
   downloadDeclaredJson(serializeDeclaredCatalogDiff(catalogReplacementDiff),
    'OMSI-Manager-Comparacao-de-Catalogos.json');
  }catch{setToast('Não foi possível exportar a comparação declarativa dos catálogos.');}
 }
 function exportBatchSelection(){
  if(activeBatch.length===0)return;
  const items=activeBatch.map(id=>catalogMods.find(mod=>mod.id===id))
   .filter((mod):mod is Mod=>mod!==undefined);
  if(items.length!==activeBatch.length)return;
  try{
   downloadDeclaredJson(serializeDeclaredBatchSelection(items),
    'OMSI-Manager-Selecao-Declarada.json');
  }catch{setToast('Não foi possível exportar a seleção declarada.');}
 }
 function exportSessionReport(record:SessionBatchRecord){
  try{
   downloadDeclaredJson(serializeDeclaredSessionReport(record),
    `OMSI-Manager-Resumo-${record.id}.json`);
  }catch{setToast('Não foi possível exportar este resumo declarativo.');}
 }
 function exportSessionArchive(){
  try{
   downloadDeclaredJson(serializeDeclaredSessionArchive(batchHistory),
    'OMSI-Manager-Resumos-da-sessao.json');
  }catch{setToast('Não foi possível exportar os resumos desta sessão.');}
 }
 function exportSessionComparison(){
  if(!compareBeforeReport||!compareAfterReport)return;
  try{
   const json=serializeDeclaredSessionComparison(compareBeforeReport,compareAfterReport);
   downloadDeclaredJson(json,
    `OMSI-Manager-Comparacao-${compareBeforeReport.id}-${compareAfterReport.id}.json`);
  }catch{setToast('Não foi possível exportar esta comparação declarativa.');}
 }
 function exportReviewedComparison(){
  if(!reviewedBeforeReport||!reviewedAfterReport)return;
  try{
   const json=serializeReviewedDeclaredComparison(reviewedBeforeReport,reviewedAfterReport);
   downloadDeclaredJson(json,
    `OMSI-Manager-Comparacao-Externa-${reviewedBeforeReport.reportId}-${reviewedAfterReport.reportId}.json`);
  }catch{setToast('Não foi possível exportar esta comparação externa de metadados.');}
 }
 async function openDeclaredExport(event:React.ChangeEvent<HTMLInputElement>){
  const file=event.currentTarget.files?.[0];
  event.currentTarget.value='';
  if(!file)return;
  const generation=++reviewReadGeneration.current;
  // A new selection supersedes the prior untrusted JSON preview immediately.
  // If this file is malformed, oversized or unsupported, never display the
  // previous file's data next to the rejection message.
  setReviewedFile(null);setReviewedComparisonFile(null);
  setReviewBeforeId(null);setReviewAfterId(null);setReviewError('');
  setReviewReading(true);
  try{
   if(file.size>MAX_SESSION_REVIEW_BYTES)throw Error('SESSION_REVIEW_TOO_LARGE');
   const raw=await file.text();
   if(generation!==reviewReadGeneration.current)return;
   let parsed:unknown;
   try{parsed=JSON.parse(raw);}catch{throw Error('SESSION_REVIEW_INVALID_JSON');}
   const schema=parsed!==null&&typeof parsed==='object'&&!Array.isArray(parsed)?
    (parsed as Record<string,unknown>).schema:null;
   if(schema==='omsi-manager-declared-comparison-v1'||
      schema==='omsi-manager-external-declared-comparison-v1'){
    setReviewedComparisonFile(parseDeclaredComparisonReview(raw));
    setReviewedFile(null);
   }else{
    setReviewedFile(parseDeclaredSessionReview(raw));
    setReviewedComparisonFile(null);
   }
   setReviewBeforeId(null);setReviewAfterId(null);
   setReviewError('');
  }catch(error){
   if(generation!==reviewReadGeneration.current)return;
   const code=error instanceof Error?error.message:'SESSION_REVIEW_INVALID';
   setReviewError(code==='SESSION_REVIEW_TOO_LARGE'?
    'Arquivo excede o limite de 128 KiB.':
    'Arquivo incompatível ou adulterado. Apenas resumos, coleções e comparações JSON declarativas são aceitos.');
  }finally{
   if(generation===reviewReadGeneration.current)setReviewReading(false);
  }
 }
 function cancelPendingReviewRead(){
  // Never resurrect an obsolete read, even if its File.text() resolves later.
  ++reviewReadGeneration.current;
  setReviewReading(false);
  document.querySelector<HTMLInputElement>(
   'input[aria-label="Arquivo JSON de resumos exportados"]'
  )?.focus({preventScroll:true});
 }
 function discardReviewedHistoryFile(kind:'reports'|'comparison'){
  // The discard button unmounts; the file picker is a stable keyboard
  // destination to continue the read-only review workflow.
  ++reviewReadGeneration.current;
  setReviewReading(false);
  if(kind==='reports'){
   setReviewedFile(null);
   setReviewBeforeId(null);
   setReviewAfterId(null);
  }else{
   setReviewedComparisonFile(null);
  }
  setReviewError('');
  document.querySelector<HTMLInputElement>(
   'input[aria-label="Arquivo JSON de resumos exportados"]'
  )?.focus({preventScroll:true});
 }
 function revisitSessionReport(record:SessionBatchRecord){
  // Metadata only. Reuse existing favorites, never re-add removed mods.
  const eligible=record.selectedIds.filter(id=>
   favorites.includes(id)&&catalogMods.some(mod=>mod.id===id));
  const skipped=record.selectedIds.length-eligible.length;
  setBatchSelected(eligible);
  setBatchOpen(eligible.length>0);
  // The History button unmounts as Library mounts. Restore keyboard context
  // to the read-only batch section, or to its empty-state action.
  focusLibraryBatchAfterNavigation.current=true;
  goto('library');
  setToast(eligible.length?
   `Seleção declarada restaurada: ${eligible.length} favorito(s)${skipped?` · ${skipped} indisponível(is)`:''}. Nada foi instalado.`:
   'Nenhum favorito deste resumo está disponível na biblioteca. Nenhum mod foi instalado.');
 }
 const focusMainAfterNavigation=useRef(false);
 const premiumDiagnosticJump=useRef(false);
 const focusCardAfterDetails=useRef<string|null>(null);
 const focusFirstLibraryCardAfterReset=useRef(false);
 // Removing a visible favorite unmounts its button. Restore focus after React
 // updates the filtered cards instead of leaving keyboard users on <body>.
 const focusAfterFavoriteRemoval=useRef<{nextId:string|null}|null>(null);
 const focusLibraryBatchAfterNavigation=useRef(false);
 const focusHistoryAfterReportChange=useRef<'undo'|'cleared'|number|null>(null);
 const focusCatalogSearchAfterDependencyJump=useRef(false);
 const focusFirstCatalogCardAfterReset=useRef(false);
 const focusCatalogChipIndexAfterRemoval=useRef<number|null>(null);
 const focusLibraryChipIndexAfterRemoval=useRef<number|null>(null);
 function removeCatalogFilterChip(event:React.MouseEvent<HTMLButtonElement>,reset:()=>void){
  // Retain keyboard position when an active chip disappears from the DOM.
  const siblings=event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('button');
  focusCatalogChipIndexAfterRemoval.current=siblings?
   Math.max(0,Array.from(siblings).indexOf(event.currentTarget)):0;
  reset();
 }
 function removeLibraryFilterChip(event:React.MouseEvent<HTMLButtonElement>,reset:()=>void){
  // A removed chip unmounts immediately; preserve the keyboard position.
  const siblings=event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('button');
  focusLibraryChipIndexAfterRemoval.current=siblings?
   Math.max(0,Array.from(siblings).indexOf(event.currentTarget)):0;
  reset();
 }
 function resetLibraryFiltersWithFocus(){
  focusFirstLibraryCardAfterReset.current=true;
  resetLibraryControls();
 }
 function jumpToDetailSection(id:'detail-verification-checklist'|'relacoes-declaradas'|'relacoes-recebidas'|'relatorio-consolidado'){
  if(screen!=='details')return;
  document.getElementById(id)?.focus();
 }
 function jumpToLibraryFilters(){
  if(screen!=='library'||favoriteMods.length===0)return;
  // The filter toolbar is below the inventory review; reach it without
  // changing any selected favorite, active filter or catalog metadata.
  document.querySelector<HTMLSelectElement>(
   '.library-toolbar select[aria-label="Filtrar jogo na biblioteca"]'
  )?.focus();
 }
 function jumpToLibraryResults(){
  if(screen!=='library')return;
  const first=libraryMods[0];
  const target=first?
   document.getElementById('mod-title-'+first.id):
   document.querySelector<HTMLButtonElement>(
    '.library-empty-filter button, .library-empty button'
   );
  if(target instanceof HTMLElement)target.focus();
 }
 function resetCatalogFiltersWithFocus(){
  // A search/category/game combination can hide all examples without removing data.
  focusFirstCatalogCardAfterReset.current=true;
  setSelectedGame('all');setCategory('Todos');setSearch('');
 }
 function goto(id:Screen,preserveInputFocus=false){
  if(screen==='library'&&id!=='library'){
   ++favoriteInventoryReadGeneration.current;
   setFavoriteInventoryReview(null);
   setFavoriteInventorySearch('');
  setFavoriteInventoryVisibleLimits({exact:20,changed:20,missing:20});
   setFavoriteInventoryError('');
   setFavoriteInventoryReading(false);
  }
  if(screen==='catalog'&&id!=='catalog'){
   // Consent and file reads are scoped to the catalog screen. Leaving it
   // cancels unconfirmed proposals and makes late File.text() results inert.
   ++catalogReadGeneration.current;
   setPendingCatalogReplacement(null);
   focusCatalogReplacementPrompt.current=false;
  }
  if(id!==screen&&!preserveInputFocus)focusMainAfterNavigation.current=true;
  setScreen(id);setToast('');
 }
 function detail(id:string){setIncomingView({modId:id,kind:'all',scope:'all'});setHypotheticalGameVersion('');setDetailFocus('overview');setDetailOrigin(screen==='library'?'library':screen==='home'?'home':'catalog');setSelectedMod(id);goto('details')}
 function returnFromDetails(){
  // Restore the exact card when possible; filtered-out cards fall back to main.
  focusCardAfterDetails.current=selected.id;
  goto(detailOrigin);
 }
 function reviewLibrarySelectionFromDetails(){
  if(detailOrigin!=='library'||activeBatch.length===0)return;
  focusLibraryBatchAfterNavigation.current=true;
  goto('library');
 }
 function restoreCatalogBeforeDependencyLookup(context:DependencyLookupContext){
  setSelectedGame(context.previousGame);setCategory(context.previousCategory);
  setSearch(context.previousSearch);setCatalogSort(context.previousSort);
 }
 function returnToOriginalDependencyDiagnostic(){
  if(!dependencyLookup)return;
  const context=dependencyLookup;
  setDependencyLookup(null);
  restoreCatalogBeforeDependencyLookup(context);
  if(!catalogMods.some(mod=>mod.id===context.sourceId))return;
  setSelectedMod(context.sourceId);setDetailOrigin(context.origin);
  setIncomingView({modId:context.sourceId,kind:'all',scope:'all'});
  setHypotheticalGameVersion(context.hypotheticalVersion);
  setDetailFocus(context.returnFocus);goto('details');
 }
 function dismissDependencyLookup(){
  if(!dependencyLookup)return;
  restoreCatalogBeforeDependencyLookup(dependencyLookup);
  setDependencyLookup(null);
  document.querySelector<HTMLInputElement>('input[aria-label="Buscar mods"]')?.focus({preventScroll:true});
 }
 function locateDeclaredDependencyInCatalog(modId:string,returnFocus:'relations'|'incoming'='relations'){
  // Only local validated catalog records, never actual installed files.
  if(!catalogMods.some(mod=>mod.id===modId))return;
  setDependencyLookup({
   sourceId:selected.id,sourceTitle:selected.title,targetId:modId,origin:detailOrigin,
   returnFocus,hypotheticalVersion:hypotheticalGameVersion,
   previousGame:selectedGame,previousCategory:category,
   previousSearch:search,previousSort:catalogSort
  });
  setSelectedGame('all');setCategory('Todos');
  setSearch(modId);setCatalogSort('catalog');
  focusCatalogSearchAfterDependencyJump.current=true;
  goto('catalog');
 }
 function stepDetails(nextId:string){
  if(!detailCandidates.some(mod=>mod.id===nextId))return;
  focusDetailsTitleAfterStep.current=true;
  setSelectedMod(nextId);
  setIncomingView({modId:nextId,kind:'all',scope:'all'});
  setHypotheticalGameVersion('');
  setDetailFocus('overview');
 }
 function openDeclaredDiagnostic(id:string){setIncomingView({modId:id,kind:'all',scope:'all'});setHypotheticalGameVersion('');setDetailOrigin('library');setSelectedMod(id);setDetailFocus('relations');goto('details')}
 function openIncomingFromLibrary(id:string){
  if(!catalogMods.some(mod=>mod.id===id))return;
  setIncomingView({modId:id,kind:'all',scope:'all'});
  setHypotheticalGameVersion('');
  setDetailOrigin('library');setSelectedMod(id);setDetailFocus('incoming');
  goto('details');
 }
 function notice(){setToast('Operação bloqueada: protótipo sem acesso a arquivos ou ao instalador.')}
 // Snapshot values are derived from current in-memory metadata, not files on
 // disk. A stored undoable report also disappears when replacing the catalog.
 const catalogReplacementDiff=useMemo(()=>pendingCatalogReplacement?
  compareDeclaredCatalogs(catalogMods,pendingCatalogReplacement.kind==='demo'?
   mods:pendingCatalogReplacement.catalog):null,
  [catalogMods,pendingCatalogReplacement]);
 const catalogCrossGameReuse=useMemo(()=>pendingCatalogReplacement?
  findDeclaredCrossGameIdReuses(catalogMods,pendingCatalogReplacement.kind==='demo'?
   mods:pendingCatalogReplacement.catalog,favorites,activeBatch):[],
  [catalogMods,pendingCatalogReplacement,favorites,activeBatch]);
 const catalogReferenceChanges=useMemo(()=>pendingCatalogReplacement?
  compareDeclaredReferenceTargets(catalogMods,pendingCatalogReplacement.kind==='demo'?
   mods:pendingCatalogReplacement.catalog):null,
  [catalogMods,pendingCatalogReplacement]);
 const catalogVersionConstraints=useMemo(()=>pendingCatalogReplacement?
  compareDeclaredVersionConstraints(catalogMods,pendingCatalogReplacement.kind==='demo'?
   mods:pendingCatalogReplacement.catalog):null,
  [catalogMods,pendingCatalogReplacement]);
 const catalogVersionDirections=useMemo(()=>catalogVersionConstraints?
  summarizeDeclaredConstraintDirections(catalogVersionConstraints,
   catalogCrossGameReuse.map(entry=>entry.id)):null,
  [catalogVersionConstraints,catalogCrossGameReuse]);
 const catalogRelationRegressions=useMemo(()=>pendingCatalogReplacement?
  summarizeProposedRelationRegressions(catalogMods,pendingCatalogReplacement.kind==='demo'?
   mods:pendingCatalogReplacement.catalog,favorites,activeBatch):null,
  [catalogMods,pendingCatalogReplacement,favorites,activeBatch]);
 const catalogRelationRegressionCount=catalogRelationRegressions?
  catalogRelationRegressions.newlyBlocked.length+
  catalogRelationRegressions.worsened.length+
  catalogRelationRegressions.changedReasons.length+
  catalogRelationRegressions.addedBlocked.length:0;
 const catalogPreflightDistinctIds=useMemo(()=>
  catalogRelationRegressions&&catalogReferenceChanges&&catalogVersionConstraints?
   summarizeDistinctDeclaredPreflightIds(catalogCrossGameReuse,catalogRelationRegressions,
    catalogReferenceChanges,catalogVersionConstraints):null,
  [catalogCrossGameReuse,catalogRelationRegressions,catalogReferenceChanges,catalogVersionConstraints]);
 const catalogFavoriteImpact=useMemo(()=>catalogReplacementDiff?
  summarizeFavoriteCatalogImpact(catalogMods,favorites,catalogReplacementDiff):null,
  [catalogMods,favorites,catalogReplacementDiff]);
 const catalogSelectedImpact=useMemo(()=>catalogReplacementDiff&&activeBatch.length>0?
  summarizeSelectedCatalogImpact(catalogMods,activeBatch,catalogReplacementDiff):null,
  [catalogMods,activeBatch,catalogReplacementDiff]);
 const catalogReplacementImpact={
  favorites:favorites.length,
  selected:batchSelected.length,
  reports:batchHistory.length+(lastRemovedReport===null?0:1),
  externalReviews:Number(reviewedFile!==null)+Number(reviewedComparisonFile!==null),
  pendingRead:Number(reviewReading)
 };
 const catalogReplacementWouldDiscardData=
  favorites.length>0||batchSelected.length>0||batchHistory.length>0||
  lastRemovedReport!==null||reviewedFile!==null||
  reviewedComparisonFile!==null||reviewReading;
 // File.text() resolves asynchronously. Consult the latest committed UI state,
 // not the stale boolean captured when the user first selected a file.
 const catalogReplacementRiskRef=useRef(catalogReplacementWouldDiscardData);
 useLayoutEffect(()=>{
  catalogReplacementRiskRef.current=catalogReplacementWouldDiscardData;
 },[catalogReplacementWouldDiscardData]);
 function applyCatalogReplacement(next:Mod[],source:string){
  // This is the only place allowed to discard local catalog-bound state.
  // It is called immediately only when nothing would be lost, or from an
  // explicit confirmation of a previously validated replacement.
  ++catalogReadGeneration.current;
  ++reviewReadGeneration.current;
  ++favoriteInventoryReadGeneration.current;
  setFavoriteInventoryReview(null);
  setFavoriteInventorySearch('');
  setFavoriteInventoryVisibleLimits({exact:20,changed:20,missing:20});
  setFavoriteInventoryError('');
  setFavoriteInventoryReading(false);
  setReviewReading(false);
  setPendingCatalogReplacement(null);
  focusAfterCatalogReplacement.current=true;
  setCatalogMods(next);setHypotheticalGameVersion('');setDependencyLookup(null);
  setCatalogSource(source);setCatalogError('');
  setSelectedMod(next[0].id);setSelectedGame('all');setCategory('Todos');setSearch('');setCatalogSort('catalog');
  setFavorites([]);setBatchSelected([]);setBatchOpen(false);setBatchHistory([]);setLastRemovedReport(null);setReviewedFile(null);setReviewedComparisonFile(null);setReviewBeforeId(null);setReviewAfterId(null);setReviewError('');setLibraryGame('all');setLibraryCategory('Todos');setLibraryDeclaredStatus('all');setLibrarySizeFilter('all');setLibraryIncomingFilter('all');setLibraryOnlySelected(false);setLibrarySearch('');setLibrarySort('catalog');
  setToast(source==='Demonstração'?'Catálogo demonstrativo restaurado. Somente metadados.':
   next.length+' mods carregados somente como metadados. Nenhum arquivo de jogo foi alterado.');
 }
 function cancelCatalogReplacement(){
  const origin=pendingCatalogReplacement?.kind;
  setPendingCatalogReplacement(null);
  const target=origin==='demo'?
   document.querySelector<HTMLButtonElement>('.catalog-import-actions button'):
   document.querySelector<HTMLInputElement>('input[aria-label="Arquivo JSON do catálogo"]');
  target?.focus({preventScroll:true});
 }
 function confirmCatalogReplacement(){
  const pending=pendingCatalogReplacement;
  if(!pending)return;
  applyCatalogReplacement(pending.kind==='demo'?mods:pending.catalog,
   pending.kind==='demo'?'Demonstração':'Importado: '+pending.filename);
 }
 async function importCatalogFile(event:React.ChangeEvent<HTMLInputElement>){
  const file=event.currentTarget.files?.[0];
  event.currentTarget.value='';
  if(!file)return;
  const generation=++catalogReadGeneration.current;
  // A newer choice replaces any unconfirmed proposal, never the active data.
  setPendingCatalogReplacement(null);
  try{
   if(file.size>MAX_CATALOG_BYTES)throw new Error('Arquivo excede 1 MB.');
   const raw=await file.text();
   if(generation!==catalogReadGeneration.current)return;
   const next=parseCatalogManifest(raw);
   setCatalogError('');
   if(catalogReplacementRiskRef.current){
    focusCatalogReplacementPrompt.current=true;
    setPendingCatalogReplacement({kind:'import',catalog:next,filename:file.name.slice(0,85)});
   }else applyCatalogReplacement(next,'Importado: '+file.name.slice(0,85));
  }catch(error){
   if(generation!==catalogReadGeneration.current)return;
   const message=error instanceof Error?error.message:'Falha ao importar catálogo.';
   setCatalogError(message.slice(0,240));
  }
 }
 async function detectSteam(){
  const bridge=window.omsiPreview;
  if(discoveryBusy.current||inspecting||!bridge?.discoverSteam)return;
  const discover=bridge.discoverSteam;
  discoveryBusy.current=true;
  setDiscovering(true);setSteamResults({});setSteamOptions({});setChosenSteam({});setPreferredSteamIds({});setSteamSearchState({});
  try{
   for(const id of Object.keys(games) as GameId[]){
    let label='Busca inconclusiva';
    let state:'complete'|'inconclusive'='inconclusive';
    try{
     if(bridge.listSteam){
      const list=await bridge.listSteam(id,preferredSteam[id]);
      if(list.status==='candidate-list'){
       state='complete';
       const count=list.candidates.length;
       label=count>0?count+' instalação(ões) candidata(s)':'Nenhuma candidata nos locais consultados';
       setSteamOptions(old=>({...old,[id]:list.candidates}));
       setPreferredSteamIds(old=>({...old,[id]:list.preferredId??null}));
      }
     }else{
      const result=await discover(id);
      if(result.status==='discovery')label=result.count>0?result.count+' instalação(ões) candidata(s)':'Nenhuma candidata nos locais consultados';
     }
    }catch{}
    setSteamResults(old=>({...old,[id]:label}));
    setSteamSearchState(old=>({...old,[id]:state}));
   }
  }finally{discoveryBusy.current=false;setDiscovering(false);}
 }
 function updateStartupDiscovery(enabled:boolean){
  try{
   window.localStorage.setItem('omsi-preview-steam-discovery-at-startup-v1',String(enabled));
   setDiscoverAtStartup(enabled);setStartupDiscoveryError('');
  }catch{setStartupDiscoveryError('Não foi possível salvar a preferência de busca automática.');}
 }
 // Once per live document. Preference is opt-in and stores only a boolean.
 // No paths are saved, no picker is launched, and no inspection grant is issued.
 useEffect(()=>{
  if(startupDiscoveryRan.current)return;
  startupDiscoveryRan.current=true;
  if(discoverAtStartup&&typeof window.omsiPreview?.discoverSteam==='function')
   void detectSteam();
 },[]);
 function forgetSteamPreference(gameId:GameId){
  try{
   window.localStorage.removeItem('omsi-preview-preferred-steam-v1-'+gameId);
   setPreferredSteam(old=>({...old,[gameId]:undefined}));
   setPreferredSteamIds(old=>({...old,[gameId]:undefined}));
   setPreferenceErrors(old=>({...old,[gameId]:undefined}));
  }catch{setPreferenceErrors(old=>({...old,[gameId]:'Não foi possível esquecer a preferência.'}));}
 }
 async function chooseSteamCandidate(gameId:GameId,id:string,remember=false){
  const bridge=window.omsiPreview;
  if(discoveryBusy.current||discovering||inspecting||!bridge?.chooseSteam||(remember&&!bridge.rememberSteam))return;
  setInspecting(gameId);
  try{
   const reply=remember?await bridge.rememberSteam!(gameId,id):await bridge.chooseSteam(gameId,id);
   if(reply.status==='cancelled')return;
   if(reply.status==='remembered-selection'){
    try{
     if(!/^[0-9a-f]{64}$/.test(reply.preference))throw Error('Preferência inválida');
     window.localStorage.setItem('omsi-preview-preferred-steam-v1-'+gameId,reply.preference);
     setPreferredSteam(old=>({...old,[gameId]:reply.preference}));
     setPreferredSteamIds(old=>({...old,[gameId]:id}));
     setPreferenceErrors(old=>({...old,[gameId]:undefined}));
    }catch{setPreferenceErrors(old=>({...old,[gameId]:'Não foi possível salvar a preferência.'}));}
   }
   const result=reply.status==='remembered-selection'?reply.selection:reply;
   if(result.status==='installation-selected'){
    setChosenSteam(old=>({...old,[gameId]:'Pasta candidata confirmada nesta sessão. Mods não verificados.'}));
   }else{
    acceptLocalInspection(gameId,result);
    if(result.status==='ok')setChosenSteam(old=>({...old,[gameId]:'Pasta candidata confirmada nesta sessão.'}));
    else setChosenSteam(old=>({...old,[gameId]:undefined}));
   }
  }catch{
   acceptLocalInspection(gameId,{status:'error',message:'Seleção indisponível. Detecte novamente.'});
  }finally{setInspecting(null);}
 }
 async function detectCustomTruck(gameId:'ets2'|'ats'){
  if(discoveryBusy.current||discovering||inspecting||!window.omsiPreview?.discoverCustomTruck)return;
  setInspecting(gameId);
  try{
   const report=await window.omsiPreview.discoverCustomTruck(gameId);
   if(report.status==='cancelled')return;
   const label=report.status==='custom-discovery'
    ? 'Busca em pasta escolhida: '+report.count+' candidata(s)'+(report.limited?' · busca parcial':'')+'. Pasta de mods não verificada.'
    : report.message;
   setCustomResults(old=>({...old,[gameId]:label}));
  }catch{setCustomResults(old=>({...old,[gameId]:'Busca personalizada inconclusiva.'}));}
  finally{setInspecting(null);}
 }
 async function locateTruckModFolder(gameId:'ets2'|'ats'){
  const bridge=window.omsiPreview;
  if(discoveryBusy.current||discovering||inspecting||!bridge?.locateTruckMod)return;
  setInspecting(gameId);
  try{
   const report=await bridge.locateTruckMod(gameId);
   acceptLocalInspection(gameId,report);
  }catch{acceptLocalInspection(gameId,{status:'error',message:'Busca de pasta de mods indisponível.'});}
  finally{setInspecting(null);}
 }
 async function inspectGame(gameId:GameId,autoLocate=false,customLocate=false){
  const bridge=window.omsiPreview;
  if(discoveryBusy.current||discovering||inspecting||!bridge?.inspectGame||(autoLocate&&(gameId!=='omsi'||!bridge.locateOmsi))||(customLocate&&(gameId!=='omsi'||!bridge.locateCustomOmsi)))return;
  setInspecting(gameId);
  try {
   const report=customLocate?await bridge.locateCustomOmsi!():autoLocate?await bridge.locateOmsi!():await bridge.inspectGame(gameId);
   acceptLocalInspection(gameId,report);
  }catch{
   acceptLocalInspection(gameId,{status:'error',message:'Inspeção não autorizada ou indisponível.'});
  }finally{setInspecting(null)}
 }
 function restoreDemo(){
  // A new restore intent invalidates any prior pending imported file read.
  ++catalogReadGeneration.current;
  setPendingCatalogReplacement(null);
  if(catalogReplacementWouldDiscardData){
   focusCatalogReplacementPrompt.current=true;
   setPendingCatalogReplacement({kind:'demo'});
  }else applyCatalogReplacement(mods,'Demonstração');
 }
 function toggleFavorite(modId:string){
  // The last focused card disappears on removal in the Library. Prefer the
  // following visible card; otherwise the previous one or the empty-state CTA.
  if(screen==='library'&&favorites.includes(modId)){
   const index=libraryMods.findIndex(mod=>mod.id===modId);
   if(index>=0)focusAfterFavoriteRemoval.current={
    nextId:(libraryMods[index+1]??libraryMods[index-1])?.id??null
   };
  }
  // A removed favorite must not silently rejoin an earlier batch if favorited again.
  if(favorites.includes(modId)){
   setBatchSelected(ids=>ids.filter(id=>id!==modId));
   if(activeBatch.includes(modId))setBatchOpen(false);
  }
  setFavorites(ids=>ids.includes(modId)?ids.filter(id=>id!==modId):[...ids,modId]);
 }
 const modCards=(list:Mod[])=><div className={'mod-grid '+(dense?'compact':'')}>{list.map(m=><article className="mod-card" key={m.id}><button className="mod-art" onClick={()=>detail(m.id)} aria-label={`Ver ${m.title}`}><span>{m.category}</span><ModArtwork mod={m}/></button><div className="mod-info"><span className="meta">{games[m.game].title} · {m.category}</span>{screen==='library'&&(()=>{const status=declaredStatuses.get(m.id);return <><span className={'library-mod-status '+(status?.kind??'no-issues')} title="Metadados do catálogo, não arquivos do mod ou jogo instalado">{status?.label??'Não analisado'} · não verificado</span>{status&&status.issueCount>0&&<button type="button" className="library-diagnostic-link" aria-label={'Ver diagnóstico de '+m.title} onClick={()=>openDeclaredDiagnostic(m.id)}><AlertTriangle size={13}/><span>Consultar {status.issueCount} {status.issueCount===1?'alerta declarado':'alertas declarados'}</span><ChevronRight size={13}/></button>}
 {(()=>{const incoming=incomingById.get(m.id);const dependents=incoming?.requiredBy.length??0;const conflicts=incoming?.conflictDeclaredBy.length??0;
 const crossGame=summarizeCrossGameIncoming(incoming);
 return dependents+conflicts>0?<div className="library-incoming-references" role="note">
 <small>Outros registros do JSON mencionam este ID:</small>
 <span>{dependents} dependência(s) recebida(s) · {conflicts} conflito(s) declarado(s) por outros</span>
 {crossGame.total>0&&<small className="library-cross-game-warning">
  <strong>{crossGame.total} referência(s) de outro simulador no JSON.</strong>
  <span>Origem declarada: {crossGame.byGame.map(source=>games[source.game].title+
   ' ('+source.dependencies+' dependência(s), '+source.conflicts+' conflito(s))').join(' · ')}</span>
  <span>Não comprova conversão nem compatibilidade.</span>
 </small>}
 <button type="button" className="library-incoming-button" aria-label={'Consultar referências recebidas de '+m.title} onClick={()=>openIncomingFromLibrary(m.id)}>
 Ver referências recebidas <ChevronRight size={13} aria-hidden="true"/>
 </button>
 </div>:null;})()}</>})()}<button className="text-button" id={`mod-title-${m.id}`} onClick={()=>detail(m.id)}>{m.title}</button>{(screen==='catalog'||screen==='library')&&<DeclaredSearchEvidence mod={m} query={screen==='library'?librarySearch:search}/>}{screen==='library'&&<label className="library-batch-select"><input type="checkbox" aria-label={'Selecionar '+m.title+' para análise conjunta'} checked={activeBatch.includes(m.id)} onChange={e=>{setBatchSelected(ids=>e.target.checked?[...ids,m.id]:ids.filter(id=>id!==m.id));setBatchOpen(false)}}/>Incluir na análise conjunta</label>}<div className="mod-bottom"><small>v{m.version} · {m.size}</small><button className="icon-btn" aria-label={favorites.includes(m.id)?'Retirar dos favoritos':'Favoritar'} aria-describedby={`mod-title-${m.id}`} onClick={()=>toggleFavorite(m.id)}>{favorites.includes(m.id)?'♥':'♡'}</button></div></div></article>)}</div>;
 useEffect(()=>{
  if(!focusMainAfterNavigation.current)return;
  focusMainAfterNavigation.current=false;
  // Keep keyboard/screen reader context in the new screen after prior buttons unmount.
  // Native search focus is exempt so it remains typeable when activating Catalog.
  const cardId=focusCardAfterDetails.current;
  focusCardAfterDetails.current=null;
  if(cardId!==null){
   const card=document.getElementById('mod-title-'+cardId);
   if(card instanceof HTMLButtonElement){card.focus({preventScroll:true});return;}
   // Details can remove the favorite or filters can hide it. Never leave
   // keyboard focus on a vanished card or send the user to the wrong screen.
   if(screen==='library'){
    const fallback=libraryMods[0]&&document.getElementById('mod-title-'+libraryMods[0].id);
    if(fallback instanceof HTMLButtonElement){
     fallback.focus({preventScroll:true});return;
    }
    const emptyAction=document.querySelector<HTMLButtonElement>(
     '.library-empty-filter button, .library-empty button'
    );
    if(emptyAction){emptyAction.focus({preventScroll:true});return;}
   }
  }
  if(screen==='library'&&premiumDiagnosticJump.current){
   premiumDiagnosticJump.current=false;
   const heading=document.getElementById('premium-diagnostic-heading');
   if(heading){heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});return;}
  }
  document.getElementById('conteudo-principal')?.focus({preventScroll:true});
 },[screen]);
 useEffect(()=>{
  if(!pendingCatalogReplacement||!focusCatalogReplacementPrompt.current||screen!=='catalog')return;
  focusCatalogReplacementPrompt.current=false;
  document.getElementById('catalog-replacement-confirm-title')?.focus({preventScroll:true});
 },[screen,pendingCatalogReplacement]);
 useEffect(()=>{
  if(!focusAfterCatalogReplacement.current||screen!=='catalog')return;
  focusAfterCatalogReplacement.current=false;
  document.querySelector<HTMLButtonElement>('.mod-grid .mod-card .text-button')?.focus({preventScroll:true});
 },[screen,catalogMods]);
 useEffect(()=>{
  if(screen!=='history'||focusHistoryAfterReportChange.current===null)return;
  const restore=focusHistoryAfterReportChange.current;
  focusHistoryAfterReportChange.current=null;
  if(restore==='cleared'){
   document.getElementById('history-heading')?.focus({preventScroll:true});
   return;
  }
  const target=restore==='undo'?
   document.querySelector<HTMLButtonElement>(
    '.session-history-undo button[aria-label="Desfazer exclusão do último resumo"]'
   ):
   document.querySelector<HTMLButtonElement>(
    '.session-history-reopen[aria-label="Rever seleção do resumo '+restore+'"]'
   );
  if(target){target.focus({preventScroll:true});return;}
  document.getElementById('conteudo-principal')?.focus({preventScroll:true});
 },[screen,batchHistory,lastRemovedReport]);
 useEffect(()=>{
  if(screen!=='library'||!focusLibraryBatchAfterNavigation.current)return;
  focusLibraryBatchAfterNavigation.current=false;
  const batch=document.getElementById('library-batch');
  if(batch){batch.focus({preventScroll:true});return;}
  const emptyAction=document.querySelector<HTMLButtonElement>(
   '.library-empty-filter button, .library-empty button'
  );
  if(emptyAction){emptyAction.focus({preventScroll:true});return;}
  document.getElementById('conteudo-principal')?.focus({preventScroll:true});
 },[screen]);
 useEffect(()=>{
  if(screen!=='catalog'||!focusCatalogSearchAfterDependencyJump.current)return;
  focusCatalogSearchAfterDependencyJump.current=false;
  document.querySelector<HTMLInputElement>('input[aria-label="Buscar mods"]')?.focus({preventScroll:true});
 },[screen]);
 useEffect(()=>{
  if(!focusFirstCatalogCardAfterReset.current||screen!=='catalog'||filtered.length===0)return;
  focusFirstCatalogCardAfterReset.current=false;
  document.getElementById('mod-title-'+filtered[0].id)?.focus({preventScroll:true});
 },[screen,filtered]);
 useEffect(()=>{
  if(focusCatalogChipIndexAfterRemoval.current===null||screen!=='catalog')return;
  const removedIndex=focusCatalogChipIndexAfterRemoval.current;
  focusCatalogChipIndexAfterRemoval.current=null;
  const chips=document.querySelectorAll<HTMLButtonElement>('.catalog-active-filters button');
  const next=chips[Math.min(removedIndex,chips.length-1)];
  if(next){next.focus({preventScroll:true});return;}
  const first=filtered[0]&&document.getElementById('mod-title-'+filtered[0].id);
  if(first instanceof HTMLButtonElement){first.focus({preventScroll:true});return;}
  document.querySelector<HTMLInputElement>('.topbar .search input')?.focus({preventScroll:true});
 },[screen,selectedGame,category,search,catalogSort,filtered]);
 useEffect(()=>{
  if(!focusFirstLibraryCardAfterReset.current||screen!=='library'||libraryMods.length===0)return;
  focusFirstLibraryCardAfterReset.current=false;
  document.getElementById('mod-title-'+libraryMods[0].id)?.focus({preventScroll:true});
 },[screen,libraryMods]);
 useEffect(()=>{
  if(screen!=='library'||focusAfterFavoriteRemoval.current===null)return;
  const {nextId}=focusAfterFavoriteRemoval.current;
  focusAfterFavoriteRemoval.current=null;
  const nextCard=(nextId&&document.getElementById('mod-title-'+nextId))||
   (libraryMods[0]&&document.getElementById('mod-title-'+libraryMods[0].id));
  if(nextCard instanceof HTMLButtonElement){
   nextCard.focus({preventScroll:true});
   return;
  }
  const emptyAction=document.querySelector<HTMLButtonElement>(
   '.library-empty-filter button, .library-empty button'
  );
  if(emptyAction){emptyAction.focus({preventScroll:true});return;}
  document.querySelector<HTMLSelectElement>('.library-toolbar select')?.focus({preventScroll:true});
 },[screen,libraryMods]);
 useEffect(()=>{
  if(focusLibraryChipIndexAfterRemoval.current===null||screen!=='library')return;
  const priorIndex=focusLibraryChipIndexAfterRemoval.current;
  focusLibraryChipIndexAfterRemoval.current=null;
  const remaining=document.querySelectorAll<HTMLButtonElement>('.library-active-filters button');
  const successor=remaining[Math.min(priorIndex,remaining.length-1)];
  if(successor){successor.focus({preventScroll:true});return;}
  const card=libraryMods[0]&&document.getElementById('mod-title-'+libraryMods[0].id);
  if(card instanceof HTMLButtonElement){card.focus({preventScroll:true});return;}
  document.querySelector<HTMLSelectElement>('.library-toolbar select')?.focus({preventScroll:true});
 },[screen,libraryGame,libraryCategory,libraryDeclaredStatus,libraryOnlySelected,librarySearch,librarySort,libraryMods]);
 useEffect(()=>{
  if(screen!=='details'||!focusDetailsTitleAfterStep.current)return;
  focusDetailsTitleAfterStep.current=false;
  document.getElementById('detail-mod-title')?.focus({preventScroll:true});
 },[screen,selectedMod]);
 useEffect(()=>{
  if(screen!=='details'||detailFocus==='overview')return;
  const target=document.getElementById(detailFocus==='incoming'?
   'relacoes-recebidas':'relacoes-declaradas');
  if(target){target.scrollIntoView({block:'start'});target.focus({preventScroll:true})}
  setDetailFocus('overview');
 },[screen,detailFocus,selectedMod]);
 const title=nav.find(n=>n.id===screen)?.label??'Início';
 return <><a className="skip-link" href="#conteudo-principal">Pular para o conteúdo principal</a><div className="shell gamer-premium negresco-tools">
  <aside className={'sidebar '+(!sidebar?'collapsed':'')}>
   <div className="brand"><span className="brand-mark" aria-hidden="true">{approvedArt.mark?<img src={approvedArt.mark} alt=""/>:<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.3"><rect x="6" y="8" width="36" height="28" rx="6"/><path d="M6 24h36M15 9v15m18-15v15M9 36v5m30-5v5M13 30h4m14 0h4"/></svg>}</span><div><strong>Negresco <span>Tools</span></strong><small>GERENCIADOR DE SIMULADORES</small></div></div>
   <p className="nav-caption">EXPLORAR</p><nav aria-label="Navegação principal">{nav.map(({id,label,icon:Icon})=><button key={id} className={'nav-link '+(screen===id?'active':'')} aria-label={label} aria-current={screen===id?'page':undefined} onClick={()=>goto(id)} title={label}><Icon size={19}/><span>{label}</span></button>)}</nav>
   {approvedArt.sidebarBus&&<img className="negresco-sidebar-art" src={approvedArt.sidebarBus} alt=""/>}<div className="sidebar-bottom"><div className="safety-status"><ShieldCheck size={17}/><span>Modo seguro ativo</span></div><small>Sem leitura de conteúdo ou alterações nos jogos</small></div>
  </aside>
  <div className="workspace"><header className="topbar"><div className="top-left"><button className="icon-btn menu-btn" aria-label="Alternar menu" onClick={()=>setSidebar(v=>!v)}><Menu size={20}/></button><div className="breadcrumb">Negresco Tools <ChevronRight size={13}/> <strong>{title}</strong></div></div><div className="top-actions"><label className="search"><Search size={17}/><input placeholder={screen==='library'?'Buscar favoritos...':'Buscar mods...'} aria-label={screen==='library'?'Buscar favoritos':'Buscar mods'} value={screen==='library'?librarySearch:search} onChange={e=>screen==='library'?setLibrarySearch(e.target.value.slice(0,100)):setSearch(e.target.value.slice(0,100))} onFocus={()=>screen!=='catalog'&&screen!=='library'&&goto('catalog',true)}/></label><span className="mode-indicator"><LockKeyhole size={13}/> Protótipo</span></div></header>
   <main id="conteudo-principal" tabIndex={-1} className="content" data-screen={screen}>
    {screen==='home'&&<>
     {!approvedArtComplete&&<p className="negresco-art-pending" role="note">Prévia visual — as seis artes aprovadas ainda não estão integradas.</p>}
     <section className="hero hero-spotlight premium-hero" aria-label="Destaque de simuladores" style={{'--spotlight':games[featuredGame].color} as React.CSSProperties}>
      <div className="premium-hero-main" data-game={featuredGame} data-approved-art={!!approvedArt.hero}>
       {approvedArt.hero&&<img className="negresco-banner" src={approvedArt.hero} alt="Arte conceitual: ônibus e caminhões dos três simuladores"/>}
       <div className="hero-art hero-spotlight-art" aria-hidden="true"><GameCover key={featuredGame} id={featuredGame} panoramic large/></div>
       <PremiumDashboard heroControls={<div className="hero-copy">
        <div className="eyebrow">SIMULADOR EM DESTAQUE</div>
        <h1>Seu universo de simulação, organizado.</h1>
        <h2 className="featured-game-name">{games[featuredGame].title}</h2>
        <p>Explore veículos, mapas e conteúdos. Organize as observações locais sem modificar nenhuma instalação.</p>
        <div className="hero-actions">
         <button className="btn primary" onClick={()=>goto('library')}><Library size={17}/> Abrir biblioteca</button>
         <button className="btn secondary" onClick={()=>{premiumDiagnosticJump.current=true;goto('library')}}>Revisar diagnóstico</button>
        </div>
        <div className="hero-actions premium-hero-secondary">
         <button className="btn secondary" onClick={()=>{setSelectedGame(featuredGame);setCategory('Todos');setSearch('');goto('catalog')}}>Ver mods de {games[featuredGame].title} <ChevronRight size={15}/></button>
         <button className="btn secondary" onClick={()=>goto('games')}>Explorar jogos</button>
        </div>
       </div>} simulatorCards={<div className="featured-selector premium-selector" role="group" aria-label="Escolher simulador em destaque">
       {(Object.keys(games) as GameId[]).map(id=>{
        const state=localSummary.rows.find(row=>row.game===id)?.state??'unknown';
        const status={unknown:'Não inspecionado',unavailable:'Inspeção indisponível',unrecognized:'Estrutura não reconhecida',partial:'Observação parcial',observed:'Estrutura observada'}[state];
        return <button type="button" key={id} aria-label={'Mostrar '+games[id].title+' no destaque'} aria-pressed={featuredGame===id} className={'featured-choice premium-choice '+(featuredGame===id?'selected':'')} data-game={id} onClick={()=>setFeaturedGame(id)}>{approvedArt[id]&&<img src={approvedArt[id]} alt="" className="negresco-simulator-art"/>}<span>{games[id].title}</span><span className="negresco-simulator-status" data-state={state}><span className="negresco-state-dot" aria-hidden="true"/><small>{status}</small><small className="negresco-select-label">{featuredGame===id?'Selecionado':'Selecionar'}</small></span><ChevronRight size={18}/></button>;
       })}
      </div>} inspections={inspections} events={localActivity} busy={inspecting!==null||discovering} onLibrary={()=>goto('library')} onDiagnostic={()=>{premiumDiagnosticJump.current=true;goto('library')}} onHistory={()=>goto('history')} onGames={()=>goto('games')}/>
      </div>
     </section>
     <div className="section-title"><h2>Descobrir mods</h2><button className="link" onClick={()=>goto('games')}>Ver jogos <ChevronRight size={14}/></button></div>{modCards(catalogMods.slice(0,4))}
    </>}
    {screen==='games'&&<><div className="page-heading"><span className="eyebrow">BIBLIOTECA DE JOGOS</span><h1>Escolha seu simulador</h1><p>Capas online quando disponíveis; cartões identificados mesmo sem internet. A inspeção é opcional. Detecte candidatos na Steam ou selecione uma pasta manualmente.</p></div><div className="game-grid game-grid-large">{(Object.keys(games) as GameId[]).map(id=><button className="game-tile" key={id} onClick={()=>{setSelectedGame(id);goto('catalog')}}><GameCover id={id} large/><strong>{games[id].title}</strong><small>Ver mods <ChevronRight size={13}/></small></button>)}</div>
     <SimulatorSessionOverview inspections={inspections} inspecting={inspecting} available={!!inspectorAvailable} onReview={id=>{
      const heading=document.getElementById('simulator-inspection-'+id);
      heading?.focus({preventScroll:true});heading?.scrollIntoView({block:'start'});
     }}/>
     <section className="inspection-panel" aria-label="Inspeção de pastas de jogos">
      <div className="inspection-header"><div><h2>Inspeção local · somente leitura</h2><p>Escolha a pasta ou procure instalações Steam. A localização de jogos não equivale à inspeção de mods. O app distingue pastas, arquivos e possíveis pacotes de mods apenas pelos nomes, sem abrir conteúdo nem alterar nada.</p></div><span className="pill">{inspectorAvailable?'Seletor nativo disponível':'Disponível apenas no Electron'}</span></div>
      {typeof window.omsiPreview?.discoverSteam==='function'&&<div>
       <button className="btn secondary" disabled={discovering||inspecting!==null} onClick={()=>void detectSteam()}>{discovering?'Procurando na Steam...':'Detectar jogos automaticamente'}</button>
       <label className="inspection-note"><input type="checkbox" checked={discoverAtStartup} onChange={e=>updateStartupDiscovery(e.target.checked)}/> Detectar jogos ao iniciar</label>
       <p className="inspection-note">Quando ativado, consulta os locais Steam conhecidos na próxima abertura. Nenhuma pasta pessoal é vasculhada recursivamente; não abre seletores nem modifica jogos.</p>
       {startupDiscoveryError&&<p className="inspection-error" role="alert">{startupDiscoveryError}</p>}
      </div>}
      <div className="inspection-grid">{(Object.keys(games) as GameId[]).map(id=><div className="inspection-game" key={id}><strong id={'simulator-inspection-'+id} tabIndex={-1}>{games[id].title}</strong>{steamResults[id]&&<small role="status">{steamResults[id]}</small>}{(steamOptions[id]??[]).map(option=><div key={option.id} className="inspection-group">
       {preferredSteamIds[id]===option.id&&<small role="status">Instalação preferida</small>}
       <small>{option.steamBuildId?'Build Steam declarado: '+option.steamBuildId:'Build Steam não identificado'}</small>
       <small>Versão comercial e compatibilidade não verificadas.</small>
       <button type="button" className="btn secondary" disabled={discovering||inspecting!==null} onClick={()=>void chooseSteamCandidate(id,option.id)}>{option.label} · confirmar pasta</button>
       {typeof window.omsiPreview?.rememberSteam==='function'&&<button type="button" className="btn secondary" disabled={discovering||inspecting!==null} onClick={()=>void chooseSteamCandidate(id,option.id,true)}>{option.label} · confirmar e lembrar</button>}
      </div>)}{preferredSteam[id]&&<><small>{preferredSteamIds[id]?'Preferência encontrada nesta busca':discovering&&!steamSearchState[id]?'Verificando preferência...':steamSearchState[id]==='complete'?'Preferência não localizada nesta busca':steamSearchState[id]==='inconclusive'?'Não foi possível verificar a preferência':'Preferência salva; detecte novamente'}</small>{!preferredSteamIds[id]&&steamSearchState[id]==='complete'&&<div className="inspection-assessment">
       <strong>Localização preferida não encontrada</strong>
       <p>A instalação pode ter sido movida, removida ou estar em um disco indisponível. Não foi possível determinar a causa.</p>
       <p>{(steamOptions[id]?.length??0)>0?'Para substituir a preferência, confirme e lembre uma das candidatas acima. Nenhuma substituição é automática.':'Verifique se a unidade está conectada e a biblioteca está cadastrada na Steam. Você também pode procurar em outra pasta.'}</p>
       <button type="button" className="btn secondary" disabled={discovering||inspecting!==null} onClick={()=>void detectSteam()}>Buscar novamente na Steam</button>
      </div>}
      {!preferredSteamIds[id]&&steamSearchState[id]==='inconclusive'&&<div className="inspection-assessment"><p>Busca inconclusiva; a preferência foi preservada. Não é possível afirmar que a instalação desapareceu.</p><button type="button" className="btn secondary" disabled={discovering||inspecting!==null} onClick={()=>void detectSteam()}>Tentar verificar novamente</button></div>}
      <button type="button" className="btn secondary" disabled={discovering||inspecting!==null} onClick={()=>forgetSteamPreference(id)}>Esquecer instalação preferida</button></>}{preferenceErrors[id]&&<p role="alert">{preferenceErrors[id]}</p>}{chosenSteam[id]&&<small role="status">{chosenSteam[id]}</small>}{customResults[id]&&<small role="status">{customResults[id]}</small>}<button className="btn secondary" disabled={!inspectorAvailable||discovering||inspecting!==null} onClick={()=>void inspectGame(id)}>{inspecting===id?'Inspecionando...':'Selecionar pasta e inspecionar'}</button>{id==='omsi'&&typeof window.omsiPreview?.locateOmsi==='function'&&<button type="button" className="btn secondary" disabled={discovering||inspecting!==null} onClick={()=>void inspectGame(id,true)}>Localizar automaticamente</button>}{id==='omsi'&&typeof window.omsiPreview?.locateCustomOmsi==='function'&&<button type="button" className="btn secondary" disabled={discovering||inspecting!==null} onClick={()=>void inspectGame(id,false,true)}>Procurar em outra pasta</button>}{id!=='omsi'&&typeof window.omsiPreview?.discoverCustomTruck==='function'&&<button type="button" className="btn secondary" disabled={discovering||inspecting!==null} onClick={()=>void detectCustomTruck(id)}>Procurar instalação em outra pasta</button>}{id!=='omsi'&&typeof window.omsiPreview?.locateTruckMod==='function'&&<button type="button" className="btn secondary" disabled={discovering||inspecting!==null} onClick={()=>void locateTruckModFolder(id)}>Localizar pasta de mods padrão</button>}
       {inspections[id]?.status==='ok'&&(()=>{const report=inspections[id];if(!report||report.status!=='ok')return null;return <div className="inspection-result"><p><strong>Pasta:</strong> {report.folderName} · {report.recognized?'Pastas esperadas encontradas':'Nenhuma pasta conhecida encontrada'}</p>
       <div className="inspection-assessment" role="status"><strong>Compatibilidade não verificada</strong><span>{report.assessment.summary}</span>{report.selectionMode==='direct-mod-folder'&&<small>Selecionada diretamente: pasta mod</small>}{report.provenance&&<small>Leitura por metadados de diretório. Enumeração por handle nativo: {report.provenance.nativeDirectoryEnumeration==='not-connected'?'não integrada':'somente observação auxiliar de teste'}. Proteção total contra trocas de pasta não comprovada.</small>}</div>
       <section className="inspection-overview" aria-label="Resumo da inspeção de estrutura">
        <h4>Resumo da observação</h4>
        <dl className="inspection-overview-grid">
         <div><dt>Grupos encontrados</dt><dd>{report.groups.filter(g=>g.found).length} de {report.groups.length}</dd></div>
         <div><dt>Entradas classificadas</dt><dd>{report.groups.reduce((n,g)=>n+g.count,0)}{report.limited?'+':''}</dd></div>
         <div><dt>Nomes candidatos exibíveis</dt><dd>{report.groups.some(g=>g.inventory!==undefined)?report.groups.reduce((n,g)=>n+(g.inventory?.length??0),0):'Não coletados'}</dd></div>
         <div><dt>Links ignorados</dt><dd>{report.groups.reduce((n,g)=>n+g.linksSkipped,0)}{report.limited?'+':''}</dd></div>
        </dl>
        <p>{report.limited?'Observação parcial: outras entradas podem existir.':'Observação limitada ao primeiro nível dos grupos verificados.'} Essas contagens não representam mods instalados ou validados.</p>
       </section>
       {report.groups.map(g=><div className="inspection-group" key={g.key}>
        <div className="inspection-stat"><span>{g.name}</span><strong>{g.found?g.count+(g.limited?'+':''):'Não encontrada'}</strong></div>
        {g.found&&<div className="inspection-breakdown"><span>{g.directories} pastas</span><span>{g.files} arquivos</span>{id!=='omsi'&&<span>{g.packageCandidates} candidatos .scs/.zip</span>}{g.linksSkipped>0&&<span>{g.linksSkipped} links ignorados</span>}</div>}
        {g.found&&g.inventory!==undefined&&<details className="inspection-inventory">
         <summary>Inventário local — {g.inventory.length} de {g.directories+g.packageCandidates} candidatos observados</summary>
         <small>Somente nomes de pastas e arquivos candidatos. Conteúdo, ativação e compatibilidade não verificados.</small>
         {g.inventory.length<g.directories+g.packageCandidates&&<p>Alguns nomes foram omitidos por segurança ou pelo limite de 100 por grupo.</p>}
         {g.limited&&<p>Inspeção parcial: outras entradas podem existir.</p>}
         {g.inventory.length>0?<ul>{g.inventory.map(item=><li key={item.label} style={{overflowWrap:'anywhere'}}><bdi>{item.label}</bdi> — {item.kind==='directory'?'Pasta candidata':'Pacote candidato'}</li>)}</ul>:<p>Nenhum nome candidato disponível.</p>}
        </details>}
       </div>)}
       {report.notices.length>0&&<ul className="inspection-notices">{report.notices.map(n=><li key={n.code} className={n.level}>{n.message}</li>)}</ul>}</div>})()}
       {inspections[id]?.status==='error'&&<p className="inspection-error" role="alert">{inspections[id]?.status==='error'?inspections[id].message:''}</p>}</div>)}</div>
      <p className="inspection-note">No ETS2/ATS, escolha a própria pasta mod ou a pasta acima dela, geralmente nos Documentos do jogo, não necessariamente na Steam. Contagens são apenas pistas de estrutura, nunca prova de instalação, ativação ou compatibilidade. Exibimos somente nomes locais de candidatos, sem caminhos completos; este inventário não é o catálogo de demonstração. Instalar e remover seguem bloqueados.</p>
     </section></>}
    {screen==='catalog'&&<>{dependencyLookup&&<section className="catalog-dependency-return"
 aria-label="Consulta de dependência declarada">
  <div>
   <strong>Consulta temporária de ID declarado</strong>
   <p>Você veio do diagnóstico de <b>{dependencyLookup.sourceTitle}</b>.
    A pesquisa foi ajustada para localizar um registro do catálogo, sem
    verificar arquivos nem instalações.</p>
   {search===dependencyLookup.targetId&&<small className="catalog-lookup-exact" role="status">
    Correspondência exata do ID declarado: <strong>{dependencyLookup.targetId}</strong>.
    Edite a pesquisa para voltar à busca comum.
   </small>}
  </div>
  <div className="catalog-dependency-return-actions">
   <button type="button" className="btn secondary"
    onClick={returnToOriginalDependencyDiagnostic}>
    Voltar ao diagnóstico original
   </button>
   <button type="button" className="btn secondary"
    onClick={dismissDependencyLookup}>Restaurar filtros do Catálogo</button>
  </div>
 </section>}<div className="page-heading premium-catalog-heading"><span className="eyebrow">EXPLORAR CONTEÚDO</span><h1>Catálogo de mods</h1><p>Explore os exemplos ou importe um JSON de metadados. Instalação desativada.</p><div className="premium-catalog-summary" aria-label="Indicadores do catálogo" role="group"><span><strong>{catalogMods.length}</strong> registros declarados</span><span><strong>{new Set(catalogMods.map(m=>m.game)).size}</strong> simuladores representados</span><span><LockKeyhole size={15} aria-hidden="true"/> Somente metadados</span></div></div><div className="toolbar premium-catalog-toolbar"><div className="tabs" role="group" aria-label="Simuladores do catálogo">{(['all','omsi','ets2','ats'] as const).map(id=><button type="button" key={id} data-game={id} aria-pressed={selectedGame===id} className={selectedGame===id?'selected':''} onClick={()=>setSelectedGame(id)}>{id==='all'?'Todos os jogos':games[id].title}</button>)}</div><select value={category} onChange={e=>setCategory(e.target.value as Category)} aria-label="Filtrar categoria">{categories.map(c=><option key={c}>{c}</option>)}</select><label className="catalog-sort-control">Ordenar<select aria-label="Ordenar catálogo" value={catalogSort} onChange={e=>setCatalogSort(e.target.value as 'catalog'|'title'|'game')}><option value="catalog">Ordem do catálogo</option><option value="title">Nome (A–Z)</option><option value="game">Jogo e nome</option></select></label></div><div className="catalog-import-bar"><div className="catalog-source"><strong>Origem: {catalogSource}</strong><span>Somente metadados JSON. Sem varredura ou instalação.</span>
 {(favorites.length>0||batchHistory.length>0||lastRemovedReport!==null||batchSelected.length>0||reviewedFile!==null||reviewedComparisonFile!==null)&&
  <span className="catalog-replacement-warning" role="note" aria-label="Aviso sobre substituir o catálogo">
   Atenção: importar outro catálogo ou restaurar a demonstração descarta favoritos, seleções, resumos temporários e consultas JSON desta sessão. Salve uma lista declarativa de favoritos antes de trocar e exporte os resumos importantes pelo Histórico. A lista de favoritos não é um backup restaurável. Um JSON inválido não substitui os dados existentes.
  </span>}</div><div className="catalog-import-actions"><label className="btn secondary import-control">Importar catálogo JSON<input type="file" accept=".json,application/json" aria-label="Arquivo JSON do catálogo" onChange={importCatalogFile}/></label>{catalogSource!=='Demonstração'&&<button className="btn secondary" onClick={restoreDemo}>Restaurar demonstração</button>}</div></div>
 {pendingCatalogReplacement&&<section className="catalog-replacement-confirm" role="region" aria-labelledby="catalog-replacement-confirm-title">
  <h2 id="catalog-replacement-confirm-title" tabIndex={-1}>Confirmar substituição do catálogo</h2>
  <p>{pendingCatalogReplacement.kind==='demo'?'Restaurar a demonstração':`Importar ${pendingCatalogReplacement.catalog.length} registro(s) do JSON validado`} apaga os favoritos, seleções, resumos temporários e consultas JSON anteriores desta sessão. Nenhum arquivo de jogo será alterado.</p>
  <div className="catalog-replacement-impact" role="group" aria-label="Dados da sessão que serão descartados">
   <strong>Impacto nos dados temporários</strong>
   <ul>
    <li>Favoritos declarados: <strong>{catalogReplacementImpact.favorites}</strong></li>
    <li>Mods selecionados para análise conjunta: <strong>{catalogReplacementImpact.selected}</strong></li>
    <li>Resumos temporários, incluindo desfazer: <strong>{catalogReplacementImpact.reports}</strong></li>
    <li>Consultas externas carregadas: <strong>{catalogReplacementImpact.externalReviews}</strong></li>
    {catalogReplacementImpact.pendingRead>0&&<li>Leitura externa em andamento: <strong>1</strong></li>}
   </ul>
   <small>Contagem da sessão atual. Nenhum mod foi verificado ou instalado; o catálogo ainda não foi substituído.</small>
  </div>
  <section className="catalog-preflight-overview" role="group"
   aria-label="Resumo das diferenças declaradas">
   <strong>Resumo para revisar a proposta</strong>
   <p>Comparação informativa entre o catálogo atual e a proposta, sem acessar mods instalados.</p>
   <ul>
    <li>IDs reutilizados entre simuladores: <strong>{catalogCrossGameReuse.length}</strong></li>
    <li>Registros com bloqueios declarados novos ou alterados: <strong>{catalogRelationRegressionCount}</strong></li>
    <li>IDs com dependências ou conflitos de destino alterados: <strong>{catalogReferenceChanges?.changed.length??0}</strong></li>
    <li>IDs com exigências declaradas de versão alteradas: <strong>{catalogVersionConstraints?.changed.length??0}</strong></li>
   </ul>
   <p>IDs distintos nos quatro grupos: <strong>{catalogPreflightDistinctIds?.distinctIds??0}</strong>.
    {' '}IDs presentes em mais de um grupo: <strong>{catalogPreflightDistinctIds?.overlappingIds??0}</strong>.</p>
   {catalogReplacementDiff&&<p className="catalog-preflight-scope" role="note">
    Cobertura do catálogo completo, separada dos quatro grupos:
    {' '}IDs adicionados: <strong>{catalogReplacementDiff.added.length}</strong>;
    {' '}IDs removidos: <strong>{catalogReplacementDiff.removed.length}</strong>;
    {' '}IDs mantidos com metadados alterados: <strong>{catalogReplacementDiff.changed.length}</strong>.
    {' '}Estes totais podem se sobrepor aos alertas acima e não devem ser somados.
    {catalogPreflightDistinctIds?.distinctIds===0&&
     (catalogReplacementDiff.added.length>0||catalogReplacementDiff.removed.length>0||
      catalogReplacementDiff.changed.length>0)&&
     <strong> Zero alertas nos quatro grupos não significa catálogos iguais.</strong>}
    {catalogReplacementDiff.changed.length===0&&
     catalogReplacementDiff.added.length===0&&
     catalogReplacementDiff.removed.length===0&&
     <strong> Nenhuma diferença nos metadados declarados dos dois catálogos.
      Isso não comprova igualdade dos arquivos instalados.</strong>}
   </p>}
   <button type="button" className="btn secondary catalog-preflight-reports"
    onClick={exportPendingPreflightOverview}><Download size={16} aria-hidden="true"/>
    Baixar resumo do pré-voo em JSON</button>
   {catalogPreflightDistinctIds&&catalogPreflightDistinctIds.overlappingIds>0&&
    <details className="catalog-preflight-overlap-examples">
     <summary>Ver IDs presentes em mais de um grupo ({catalogPreflightDistinctIds.overlappingIds})</summary>
     <ul>{catalogPreflightDistinctIds.overlapExamples.map(entry=><li key={entry.id}>
      <strong>{entry.id}</strong>: {entry.groups.map(group=>declaredPreflightGroupLabels[group]).join(' · ')}
     </li>)}</ul>
     {catalogPreflightDistinctIds.overlapExamplesOmitted>0&&<small>
      Outros {catalogPreflightDistinctIds.overlapExamplesOmitted} IDs não exibidos.
     </small>}
     <small>Somente IDs dos metadados declarados; os mesmos nomes não provam arquivos iguais.</small>
     <button type="button" className="btn secondary catalog-preflight-reports"
      onClick={exportPendingPreflightOverlaps}><Download size={16} aria-hidden="true"/>
      Baixar todos os IDs sobrepostos em JSON</button>
    </details>}
   <small>Os grupos podem incluir o mesmo ID mais de uma vez. Estes números não são
    uma nota de segurança, um teste de compatibilidade ou aprovação para instalar.
    A contagem distinta não inclui outras alterações de campos nem IDs removidos.
    Os detalhes de cada grupo continuam disponíveis abaixo. Nada foi aplicado.</small>
  </section>
  {catalogCrossGameReuse.length>0&&<aside className="catalog-cross-game-warning"
   role="note" aria-label="Alerta de IDs reutilizados entre jogos">
   <strong>IDs reaproveitados entre jogos: {catalogCrossGameReuse.length}</strong>
   <p>O mesmo ID declarado aparece associado a jogos diferentes nos dois catálogos.
    Isso não comprova identidade, migração nem compatibilidade entre simuladores.
    Confira antes de confirmar a substituição; nada foi instalado.</p>
   <ul>{catalogCrossGameReuse.slice(0,5).map(entry=><li key={entry.id}>
    <strong>{entry.id}</strong>: {entry.oldTitle} ({games[entry.oldGame].title})
    {' → '}{entry.newTitle} ({games[entry.newGame].title})
    {(entry.inFavorites||entry.inActiveSelection)&&<small>
     {entry.inFavorites?'Favorito atual':''}
     {entry.inFavorites&&entry.inActiveSelection?' · ':''}
     {entry.inActiveSelection?'Na seleção ativa':''}
    </small>}
   </li>)}</ul>
   {catalogCrossGameReuse.length>5&&<small>Outros {catalogCrossGameReuse.length-5} IDs reaproveitados não exibidos.</small>}
   <small>O aviso compara apenas metadados JSON e não preserva favoritos ou seleções automaticamente.</small>
  </aside>}
  {catalogRelationRegressions&&catalogRelationRegressionCount>0&&
   <details className="catalog-relation-regressions">
    <summary>Ver mudanças nos bloqueios declarados ({catalogRelationRegressionCount})</summary>
    <div role="group" aria-label="Mudanças de bloqueios declarados">
     <ul className="catalog-relation-regression-counts">
      <li>Novos bloqueios em IDs mantidos: <strong>{catalogRelationRegressions.newlyBlocked.length}</strong></li>
      <li>Bloqueios agravados em IDs mantidos: <strong>{catalogRelationRegressions.worsened.length}</strong></li>
      <li>Tipos de bloqueio alterados, sem aumento: <strong>{catalogRelationRegressions.changedReasons.length}</strong></li>
      <li>Registros novos com bloqueios: <strong>{catalogRelationRegressions.addedBlocked.length}</strong></li>
     </ul>
     {([
      {label:'IDs mantidos que passaram a ter bloqueios',items:catalogRelationRegressions.newlyBlocked},
      {label:'IDs mantidos com mais bloqueios declarados',items:catalogRelationRegressions.worsened},
      {label:'IDs mantidos com tipos de bloqueio diferentes',items:catalogRelationRegressions.changedReasons},
      {label:'Novos registros que já declaram bloqueios',items:catalogRelationRegressions.addedBlocked}
     ]).map(group=>group.items.length>0&&<div key={group.label}>
      <b>{group.label}</b>
      <ul>{group.items.slice(0,5).map(entry=><li key={entry.id}>
       <strong>{entry.title}</strong> <small>ID: {entry.id} · {games[entry.game].title}</small>
       <span>Bloqueios antes: {entry.previousBlockers} · Na proposta: {entry.proposedBlockers}</span>
       {entry.previousBlockingCodes.length>0&&<small>
        Motivos anteriores: {entry.previousBlockingCodes.map(code=>declaredBlockingReasonLabels[code]).join('; ')}
       </small>}
       <small>Motivos na proposta: {entry.proposedBlockingCodes.map(code=>declaredBlockingReasonLabels[code]).join('; ')}</small>
       {(entry.favoriteNow||entry.selectedNow)&&<small>
        {entry.favoriteNow?'Favorito atual':''}
        {entry.favoriteNow&&entry.selectedNow?' · ':''}
        {entry.selectedNow?'Na seleção ativa':''}
       </small>}
      </li>)}</ul>
      {group.items.length>5&&<small>Outros {group.items.length-5} registros com alterações não exibidos.</small>}
     </div>)}
     <p>A análise compara somente dependências e conflitos declarados nos dois catálogos,
      sem verificar nenhum arquivo instalado. Uma troca de tipo pode ocorrer sem aumentar
      a quantidade de bloqueios, mesmo quando o total diminui. Uma redução numérica
      não é garantia de melhoria da compatibilidade. Este painel não detecta troca de causas individuais
      quando o tipo permanece igual. Bloqueios lógicos não comprovam incompatibilidade
      real; ausência de alertas não comprova compatibilidade. A proposta não foi aplicada.</p>
     <button type="button" className="btn secondary catalog-preflight-reports"
      onClick={exportPendingRelationRegressions}><Download size={16} aria-hidden="true"/>
      Baixar comparação completa de bloqueios declarados em JSON</button>
    </div>
   </details>}
  {catalogReferenceChanges&&catalogReferenceChanges.changed.length>0&&
   <details className="catalog-reference-changes">
    <summary>Ver alvos de dependências e conflitos alterados ({catalogReferenceChanges.changed.length})</summary>
    <div role="group" aria-label="Mudanças de alvos declarados">
     <p>{catalogReferenceChanges.changed.length} de {catalogReferenceChanges.comparedIds} IDs mantidos
      mudaram as referências declaradas. A ordem das listas não conta como mudança.</p>
     <ul>{catalogReferenceChanges.changed.slice(0,5).map(entry=><li key={entry.id}>
      <strong>{entry.oldTitle}</strong> <small>ID: {entry.id}</small>
      {entry.requiresRemoved.length>0&&<small>Dependências retiradas: {entry.requiresRemoved.join(', ')}</small>}
      {entry.requiresAdded.length>0&&<small>Dependências adicionadas: {entry.requiresAdded.join(', ')}</small>}
      {entry.conflictsRemoved.length>0&&<small>Conflitos retirados: {entry.conflictsRemoved.join(', ')}</small>}
      {entry.conflictsAdded.length>0&&<small>Conflitos adicionados: {entry.conflictsAdded.join(', ')}</small>}
     </li>)}</ul>
     {catalogReferenceChanges.changed.length>5&&
      <small>Outros {catalogReferenceChanges.changed.length-5} IDs alterados não exibidos.</small>}
     <p>Este painel compara apenas listas de IDs em metadados JSON e não comprova arquivos instalados,
      identidade de pacotes ou compatibilidade real. Mesmo que o tipo e a quantidade de bloqueios
      permaneçam iguais, os IDs de referência podem ter mudado.
      A proposta não foi aplicada; cancelar preserva os dados locais.</p>
     <button type="button" className="btn secondary catalog-preflight-reports"
      onClick={exportPendingReferenceChanges}><Download size={16} aria-hidden="true"/>
      Baixar alvos alterados de dependências e conflitos em JSON</button>
    </div>
   </details>}
  {catalogVersionConstraints&&catalogVersionConstraints.changed.length>0&&
   <details className="catalog-version-constraints">
    <summary>Ver exigências de versão alteradas ({catalogVersionConstraints.changed.length})</summary>
    <div role="group" aria-label="Mudanças nas exigências de versão">
     <p>{catalogVersionConstraints.changed.length} de {catalogVersionConstraints.comparedIds} IDs
      mantidos tiveram limites de versão alterados nos metadados.</p>
     {catalogVersionDirections&&<ul className="catalog-version-direction-counts"
      aria-label="Direções das exigências declaradas">
      <li>Mais restritivas: <strong>{catalogVersionDirections.counts['more-restrictive']}</strong></li>
      <li>Menos restritivas: <strong>{catalogVersionDirections.counts['less-restrictive']}</strong></li>
      <li>Mistas: <strong>{catalogVersionDirections.counts['mixed-directions']}</strong></li>
      <li>Numericamente equivalentes: <strong>{catalogVersionDirections.counts['numerically-equivalent']}</strong></li>
      <li>Jogos diferentes: <strong>{catalogVersionDirections.counts['different-games-not-comparable']}</strong></li>
     </ul>}
     <ul>{catalogVersionConstraints.changed.slice(0,5).map(entry=><li key={entry.id}>
      <strong>{entry.title}</strong> <small>ID: {entry.id} · {games[entry.game].title}</small>
      {catalogVersionDirections&&<small className="catalog-version-direction-label">
       Direção: {declaredConstraintDirectionLabels[
        catalogVersionDirections.items.find(item=>item.id===entry.id)?.direction??'numerically-equivalent']}
      </small>}
      {entry.oldGameMin!==entry.newGameMin&&<small>
       Mínimo do jogo: {entry.oldGameMin??'não declarado'} → {entry.newGameMin??'não declarado'}
      </small>}
      {entry.oldGameMax!==entry.newGameMax&&<small>
       Máximo do jogo: {entry.oldGameMax??'não declarado'} → {entry.newGameMax??'não declarado'}
      </small>}
      {entry.addedFloors.map(floor=><small key={'add-'+floor.id}>
       Versão mínima adicionada: {floor.id}: {floor.minVersion}
      </small>)}
      {entry.removedFloors.map(floor=><small key={'remove-'+floor.id}>
       Versão mínima retirada: {floor.id}: {floor.minVersion}
      </small>)}
      {entry.changedFloors.map(floor=><small key={'change-'+floor.id}>
       Versão mínima alterada: {floor.id}: {floor.oldMinVersion} → {floor.newMinVersion}
      </small>)}
     </li>)}</ul>
     {catalogVersionConstraints.changed.length>5&&<small>
      Outros {catalogVersionConstraints.changed.length-5} registros alterados não exibidos.
     </small>}
     <p>A direção classifica apenas limites numéricos declarados: elevar mínimos ou reduzir
      máximos é mais restritivo; reduzir mínimos ou elevar máximos é menos restritivo.
      Um mesmo ID de mod ou dependência declarada também pode mudar de simulador;
      nesses casos, as versões não são comparáveis. Não é um teste de compatibilidade.</p>
     <p>São somente requisitos declarados no JSON; as versões instaladas não foram verificadas.
      O mesmo ID não comprova identidade, segurança ou compatibilidade do pacote.
      A proposta não foi aplicada; cancelar preserva os dados locais.</p>
     <button type="button" className="btn secondary catalog-preflight-reports"
      onClick={exportPendingVersionConstraints}><Download size={16} aria-hidden="true"/>
      Baixar comparação completa de versões declaradas em JSON</button>
    </div>
   </details>}
  {catalogFavoriteImpact&&catalogFavoriteImpact.total>0&&
   <section className="catalog-favorite-impact" role="group"
    aria-label="Impacto da proposta nos favoritos">
    <strong>O que muda nos seus favoritos?</strong>
    <ul className="catalog-favorite-impact-counts">
     <li>Mesmo ID e dados iguais: <strong>{catalogFavoriteImpact.unchanged.length}</strong></li>
     <li>Mesmo ID com dados alterados: <strong>{catalogFavoriteImpact.changed.length}</strong></li>
     <li>Favoritos ausentes na proposta: <strong>{catalogFavoriteImpact.removed.length}</strong></li>
    </ul>
    {catalogFavoriteImpact.changed.length>0&&<div>
     <b>Favoritos com registros alterados</b>
     <ul>{catalogFavoriteImpact.changed.slice(0,5).map(entry=>
      <li key={entry.id}><strong>{entry.oldTitle}</strong> → {entry.newTitle}
       <small>ID: {entry.id} · Campos alterados: {entry.fields.map(field=>declaredCatalogFieldLabels[field]).join(', ')}.</small>
      </li>)}</ul>
     {catalogFavoriteImpact.changed.length>5&&
      <small>Outros {catalogFavoriteImpact.changed.length-5} favoritos alterados não exibidos.</small>}
    </div>}
    {catalogFavoriteImpact.removed.length>0&&<div>
     <b>Favoritos sem registro correspondente</b>
     <ul>{catalogFavoriteImpact.removed.slice(0,5).map(entry=>
      <li key={entry.id}>{entry.title} <small>ID: {entry.id}</small></li>)}</ul>
     {catalogFavoriteImpact.removed.length>5&&
      <small>Outros {catalogFavoriteImpact.removed.length-5} favoritos ausentes não exibidos.</small>}
    </div>}
    {catalogFavoriteImpact.unchanged.length>0&&<div>
     <b>Favoritos com metadados iguais</b>
     <ul>{catalogFavoriteImpact.unchanged.slice(0,5).map(entry=>
      <li key={entry.id}>{entry.title} <small>ID: {entry.id}</small></li>)}</ul>
     {catalogFavoriteImpact.unchanged.length>5&&
      <small>Outros {catalogFavoriteImpact.unchanged.length-5} favoritos iguais não exibidos.</small>}
    </div>}
    <p>Todos os {catalogFavoriteImpact.total} favoritos serão descartados ao confirmar,
     inclusive os que têm o mesmo ID e metadados iguais. IDs iguais não comprovam
     que sejam os mesmos arquivos. Cancelar mantém seus favoritos; nenhum mod foi
     instalado, removido ou validado.</p>
    <button type="button" className="btn secondary catalog-preflight-favorites"
     onClick={exportPendingFavoriteImpact}><Download size={16} aria-hidden="true"/>
     Baixar impacto completo nos favoritos em JSON</button>
   </section>}
  {catalogSelectedImpact&&catalogSelectedImpact.total>0&&
   <details className="catalog-selection-impact">
    <summary>Ver impacto da seleção ativa ({catalogSelectedImpact.total})</summary>
    <div role="group" aria-label="Impacto da proposta na seleção ativa">
     <ul className="catalog-selection-impact-counts">
      <li>Mesmo ID e dados iguais: <strong>{catalogSelectedImpact.unchanged.length}</strong></li>
      <li>Mesmo ID com dados alterados: <strong>{catalogSelectedImpact.changed.length}</strong></li>
      <li>Selecionados ausentes na proposta: <strong>{catalogSelectedImpact.removed.length}</strong></li>
     </ul>
     {catalogSelectedImpact.changed.length>0&&<div>
      <b>Selecionados com registros alterados</b>
      <ul>{catalogSelectedImpact.changed.slice(0,5).map(entry=>
       <li key={entry.id}><strong>{entry.oldTitle}</strong> → {entry.newTitle}
        <small>ID: {entry.id} · Campos alterados: {entry.fields.map(field=>declaredCatalogFieldLabels[field]).join(', ')}.</small>
       </li>)}</ul>
      {catalogSelectedImpact.changed.length>5&&<small>Outros {catalogSelectedImpact.changed.length-5} selecionados alterados não exibidos.</small>}
     </div>}
     {catalogSelectedImpact.removed.length>0&&<div>
      <b>Selecionados sem registro correspondente</b>
      <ul>{catalogSelectedImpact.removed.slice(0,5).map(entry=>
       <li key={entry.id}>{entry.title} <small>ID: {entry.id}</small></li>)}</ul>
      {catalogSelectedImpact.removed.length>5&&<small>Outros {catalogSelectedImpact.removed.length-5} selecionados ausentes não exibidos.</small>}
     </div>}
     {catalogSelectedImpact.unchanged.length>0&&<div>
      <b>Selecionados com metadados iguais</b>
      <ul>{catalogSelectedImpact.unchanged.slice(0,5).map(entry=>
       <li key={entry.id}>{entry.title} <small>ID: {entry.id}</small></li>)}</ul>
      {catalogSelectedImpact.unchanged.length>5&&<small>Outros {catalogSelectedImpact.unchanged.length-5} selecionados iguais não exibidos.</small>}
     </div>}
     <p>Toda a seleção ativa ({catalogSelectedImpact.total} mods) será descartada ao confirmar,
      mesmo se os registros tiverem ID e metadados iguais. Este recorte não
      comprova identidade, compatibilidade ou instalação; cancelar preserva a seleção.</p>
     <button type="button" className="btn secondary catalog-preflight-reports"
      onClick={exportPendingSelectedImpact}><Download size={16} aria-hidden="true"/>
      Baixar impacto completo da seleção ativa em JSON</button>
    </div>
   </details>}
  {catalogReplacementDiff&&<section className="catalog-replacement-diff" role="group"
   aria-label="Comparação declarativa entre catálogos">
   <strong>O que muda nos registros do catálogo?</strong>
   <ul className="catalog-replacement-diff-counts">
    <li>Registros sem mudanças declaradas: <strong>{catalogReplacementDiff.unchanged}</strong></li>
    <li>ID mantido com metadados alterados: <strong>{catalogReplacementDiff.changed.length}</strong></li>
    <li>IDs removidos: <strong>{catalogReplacementDiff.removed.length}</strong></li>
    <li>IDs adicionados: <strong>{catalogReplacementDiff.added.length}</strong></li>
   </ul>
   {catalogReplacementDiff.changed.length>0&&<div>
    <b>IDs reutilizados com dados diferentes</b>
    <ul>{catalogReplacementDiff.changed.slice(0,5).map(entry=>
     <li key={entry.id}><strong>{entry.id}</strong>: {entry.oldTitle} → {entry.newTitle}
      <small>Campos alterados: {entry.fields.map(field=>declaredCatalogFieldLabels[field]).join(', ')}.</small>
     </li>)}</ul>
    {catalogReplacementDiff.changed.length>5&&<small>Outros {catalogReplacementDiff.changed.length-5} IDs alterados não exibidos.</small>}
   </div>}
   {catalogReplacementDiff.removed.length>0&&<div>
    <b>IDs ausentes na proposta</b>
    <ul>{catalogReplacementDiff.removed.slice(0,5).map(entry=>
     <li key={entry.id}>{entry.title} <small>ID: {entry.id}</small></li>)}</ul>
    {catalogReplacementDiff.removed.length>5&&<small>Outros {catalogReplacementDiff.removed.length-5} IDs removidos não exibidos.</small>}
   </div>}
   {catalogReplacementDiff.added.length>0&&<div>
    <b>IDs novos da proposta</b>
    <ul>{catalogReplacementDiff.added.slice(0,5).map(entry=>
     <li key={entry.id}>{entry.title} <small>ID: {entry.id}</small></li>)}</ul>
    {catalogReplacementDiff.added.length>5&&<small>Outros {catalogReplacementDiff.added.length-5} IDs adicionados não exibidos.</small>}
   </div>}
   <small>Novos IDs são registros do JSON, não mods instalados. Um ID igual não comprova que seja o mesmo pacote. Esta prévia não representa comparação de arquivos instalados nem preserva favoritos automaticamente.</small>
   <button type="button" className="btn secondary catalog-preflight-reports"
    onClick={exportPendingCatalogDiff}><Download size={16} aria-hidden="true"/> Baixar comparação completa em JSON</button>
  </section>}
  <p>{favoriteMods.length>0?
   'Baixe a lista declarativa de favoritos abaixo antes de confirmar, caso queira guardar os IDs e versões. Ela não é um backup restaurável.':
   'Nenhum favorito do catálogo atual para exportar.'}
   {' '}{batchHistory.length>0||lastRemovedReport!==null?
    'Baixe também os resumos declarativos abaixo. O último resumo removido, ainda disponível para Desfazer, exige um download separado.':
    'Nenhum resumo temporário disponível para exportação.'}
   {' '}{activeBatch.length>0?'A seleção ativa também pode ser salva como referência declarativa de IDs e versões.':''}
   {' '}Os JSONs de resumos podem ser consultados posteriormente pelo Histórico; os arquivos exportados não restauram automaticamente a seleção, os favoritos ou a sessão. Esta substituição não possui desfazer automático.</p>
  {favoriteMods.length>0&&<button type="button" className="btn secondary catalog-preflight-favorites"
   onClick={exportFavoriteInventory}><Download size={16} aria-hidden="true"/> Baixar lista de favoritos antes de substituir</button>}
  {activeBatch.length>0&&<button type="button" className="btn secondary catalog-preflight-reports"
   onClick={exportBatchSelection}><Download size={16} aria-hidden="true"/> Baixar seleção ativa antes de substituir</button>}
  {batchHistory.length>0&&<button type="button" className="btn secondary catalog-preflight-reports"
   onClick={exportSessionArchive}><Download size={16} aria-hidden="true"/> Baixar resumos da sessão antes de substituir</button>}
  {lastRemovedReport!==null&&<button type="button" className="btn secondary catalog-preflight-reports"
   onClick={()=>exportSessionReport(lastRemovedReport)}><Download size={16} aria-hidden="true"/> Baixar último resumo removido antes de substituir</button>}
  <div className="catalog-replacement-confirm-actions">
   <button type="button" className="btn secondary" onClick={cancelCatalogReplacement}>Cancelar substituição do catálogo</button>
   <button type="button" className="btn primary" onClick={confirmCatalogReplacement}>Confirmar e descartar dados locais</button>
  </div>
 </section>}
 {catalogError&&<div className="catalog-error" role="alert">{catalogError}</div>}<div className="result-count">{filtered.length} {filtered.length===1?'resultado':'resultados'}</div>
 { (selectedGame!=='all'||category!=='Todos'||search.trim().length>0||catalogSort!=='catalog')&&<div className="catalog-active-filters" role="group" aria-label="Filtros ativos do catálogo">
  <span>Filtros ativos:</span>
  {selectedGame!=='all'&&<button type="button" aria-label="Remover filtro de jogo do catálogo" onClick={event=>removeCatalogFilterChip(event,()=>setSelectedGame('all'))}>Jogo: {games[selectedGame].title} <span aria-hidden="true">×</span></button>}
  {category!=='Todos'&&<button type="button" aria-label="Remover filtro de categoria do catálogo" onClick={event=>removeCatalogFilterChip(event,()=>setCategory('Todos'))}>Categoria: {category} <span aria-hidden="true">×</span></button>}
  {search.trim().length>0&&<button type="button" aria-label="Remover filtro de pesquisa do catálogo" onClick={event=>removeCatalogFilterChip(event,()=>setSearch(''))}>Busca: {search.trim()} <span aria-hidden="true">×</span></button>}
  {catalogSort!=='catalog'&&<button type="button" aria-label="Remover ordenação do catálogo" onClick={event=>removeCatalogFilterChip(event,()=>setCatalogSort('catalog'))}>Ordem: {catalogSort==='title'?'Nome (A–Z)':'Jogo e nome'} <span aria-hidden="true">×</span></button>}
 </div>}
 {filtered.length?modCards(filtered):<div className="empty catalog-empty-filter"><Search size={28}/><h3>Nenhum mod corresponde aos filtros.</h3><p>Os metadados do catálogo continuam disponíveis. Limpe a pesquisa, o jogo e a categoria para vê-los novamente.</p><button type="button" className="btn secondary" onClick={resetCatalogFiltersWithFocus}>Mostrar todos os mods</button></div>}</>}
    {screen==='library'&&<><div className="page-heading premium-library-heading"><span className="eyebrow">COLEÇÃO PESSOAL</span><h1>Minha biblioteca</h1><p>{catalogSource==='Demonstração'?
  'Favoritos da demonstração ficam salvos neste navegador.':
  'Favoritos do catálogo importado duram apenas esta sessão e não voltam ao reiniciar.'}
  {' '}Filtre por simulador e categoria. São apenas metadados: não detectamos instalação nem compatibilidade real.</p>
  <div className="library-quick-navigation" role="group" aria-label="Atalhos da Biblioteca">
   <button type="button" className="btn secondary library-jump-results"
    onClick={jumpToLibraryResults}>
    {libraryMods.length>0?
     `Ir aos favoritos exibidos (${libraryMods.length})`:
     favoriteMods.length>0?'Ir ao resultado vazio dos filtros':'Ir à biblioteca vazia'}
    <ChevronRight size={15} aria-hidden="true"/>
   </button>
   {favoriteMods.length>0&&<button type="button" className="btn secondary library-jump-results"
    onClick={jumpToLibraryFilters}>
    Ir aos filtros da biblioteca <ChevronRight size={15} aria-hidden="true"/>
   </button>}
  </div>
 </div>
 <section className="library-summary premium-library-summary" aria-label="Resumo da biblioteca"><div><Library size={22} aria-hidden="true"/><small>Favoritos</small><strong>{favoriteMods.length}</strong></div><div><Gamepad2 size={22} aria-hidden="true"/><small>Simuladores nos favoritos</small><strong>{new Set(favoriteMods.map(m=>m.game)).size}</strong></div><div className="library-trust"><LockKeyhole size={20} aria-hidden="true"/><span>Arquivos dos mods não inspecionados. Status real desconhecido.</span></div></section>
 <div className="premium-library-shortcuts" role="group" aria-label="Atalhos de conteúdo e diagnóstico">
  <button type="button" className="btn secondary" onClick={()=>document.getElementById('premium-diagnostic-heading')?.focus()}><ShieldCheck size={18} aria-hidden="true"/> Ir ao diagnóstico local <ChevronRight size={15} aria-hidden="true"/></button>
  {inspectorAvailable&&<button type="button" className="btn secondary" onClick={()=>document.getElementById('local-inventory-heading')?.focus()}><Library size={18} aria-hidden="true"/> Ir ao conteúdo local <ChevronRight size={15} aria-hidden="true"/></button>}
  <button type="button" className="btn secondary" onClick={()=>goto('games')}><Gamepad2 size={18} aria-hidden="true"/> Abrir inspeções de jogos <ChevronRight size={15} aria-hidden="true"/></button>
 </div>
 <LocalDiagnosticCenter inspections={inspections} available={!!inspectorAvailable} busy={inspecting!==null||discovering} onGames={()=>goto('games')}/>
 {inspectorAvailable&&<LocalInventoryLibrary inspections={inspections} busy={inspecting!==null||discovering} onOpenGames={()=>goto('games')} reference={localReference} onReference={changeLocalReference} onClear={()=>{setInspections({});setLocalReference(null);setLocalActivity([]);}}/>}
 <OmsiDependencyPreview hasLocalInventory={!!inspectorAvailable}/>
 <section className="premium-panel" aria-label="Acesso ao Sound Studio"><h2>Negresco Sound Studio Pro</h2><p>Edite arquivos de áudio locais no espaço de trabalho dedicado.</p><button className="btn secondary" onClick={()=>goto('sound')}>Abrir Sound Studio</button></section>
 <FixtureLibraryPreview initialContext={fixtureLibraryContext} onDiagnostic={(id,context)=>{setFixtureScsRoot(null);setFixtureCorpusVariant(null);setFixtureLibraryContext(context);setSharedFixtureSnapshot(id);goto('history');}}/>
 <FixtureOmsiCorpusPreview initialVariant={fixtureCorpusVariant} onDiagnostic={(id,variant)=>{setFixtureScsRoot(null);setFixtureCorpusVariant(variant);setFixtureLibraryContext(null);setSharedFixtureSnapshot(id);goto('history');}}/>
 <FixtureStudioPreview/>
 <FixtureScsCorpusPreview initialRoot={fixtureScsRoot} onDiagnostic={(id,root)=>{setFixtureScsRoot(root);setFixtureCorpusVariant(null);setFixtureLibraryContext(null);setSharedFixtureSnapshot(id);goto('history');}}/>
 
 {favoriteMods.length>0&&<section className="library-by-game" aria-label="Resumo de favoritos por simulador">
   <div className="library-by-game-heading">
    <strong>Favoritos por simulador</strong>
    <span>Contagem de toda a coleção, independente dos filtros. Tamanhos apenas declarados.</span>
   </div>
   <div className="library-by-game-grid">
    {libraryGameSummary.map(group=><button key={group.game} type="button" data-game={group.game}
     aria-label={'Filtrar favoritos de '+games[group.game].title}
     aria-pressed={libraryGame===group.game}
     onClick={()=>setLibraryGame(current=>current===group.game?'all':group.game)}>
     <span className="library-by-game-title">{games[group.game].title}</span>
     <strong>{group.count} {group.count===1?'favorito':'favoritos'}</strong>
     <small>{group.size.known>0?'Subtotal declarado: '+group.size.subtotal:'Sem tamanho interpretável'}
      {group.size.unknown>0?' · '+group.size.unknown+' tamanho(s) desconhecido(s)':''}</small>
     <span className="library-by-game-hint">{libraryGame===group.game?'Mostrar todos os simuladores':'Ver apenas este simulador'}</span>
    </button>)}
   </div>
  </section>}
  {favoriteMods.length>0&&<div className="library-inventory-export" role="region" aria-label="Exportação de favoritos declarados">
   <div><strong>Guardar referência dos favoritos</strong><p>Baixe apenas IDs, títulos, simuladores, categorias e versões declaradas, de toda a coleção, mesmo com filtros ativos. Não inclui arquivos dos jogos, não prova instalação e não pode ser restaurado automaticamente neste protótipo.</p></div>
   <button type="button" className="btn secondary" onClick={exportFavoriteInventory}><Download size={16} aria-hidden="true"/> Exportar lista de favoritos em JSON</button>
  </div>}
  <section className="library-inventory-review" aria-label="Conferir lista de favoritos exportada">
   <strong>Conferir uma lista de favoritos exportada</strong>
   <p>Compare metadados do JSON exportado com o catálogo aberto. A consulta não altera favoritos e não restaura arquivos ou instalações.</p>
   <label className="session-import-picker">Arquivo JSON da lista de favoritos<input type="file" aria-label="Arquivo JSON da lista de favoritos" accept=".json,application/json" onChange={reviewFavoriteInventoryFile}/></label>
   {favoriteInventoryReading&&<div role="status">Lendo a lista de favoritos… <button type="button" className="btn secondary" onClick={discardFavoriteInventoryReview}>Cancelar leitura da lista</button></div>}
   {favoriteInventoryError&&<p className="session-import-error" role="alert">{favoriteInventoryError}</p>}
   {favoriteInventoryComparison&&<div className="library-inventory-result" role="region" aria-label="Resultado da conferência de favoritos">
    <strong>Resultado da conferência: {favoriteInventoryReview?.entries.length??0} registro(s) declarado(s)</strong>
    <p>{favoriteInventoryComparison.exact.length} coincidem · {favoriteInventoryComparison.changed.length} mudaram · {favoriteInventoryComparison.missing.length} ausentes no catálogo atual.</p>
    <p>Coincidência significa somente mesmos ID, título, jogo, categoria e versão no JSON. Não comprova instalação, integridade nem compatibilidade.</p>
    <label className="library-inventory-search">Buscar por nome ou ID na conferência
     <input type="search" aria-label="Buscar registros na conferência" value={favoriteInventorySearch} maxLength={120}
      onChange={e=>{setFavoriteInventorySearch(e.target.value);
       setFavoriteInventoryVisibleLimits({exact:20,changed:20,missing:20});}}
      placeholder="Nome ou ID, exportado ou atual"/>
    </label>
    {favoriteInventorySearch.trim()&&<p className="library-inventory-search-status" role="status">
     {favoriteInventoryVisibleCount} de {favoriteInventoryReview?.entries.length??0} registro(s) correspondem à busca.
    </p>}
    {favoriteInventorySearch.trim()&&favoriteInventoryVisibleCount===0&&
     <p className="library-inventory-search-empty">Nenhum registro corresponde à busca nesta conferência. O relatório completo continua disponível para exportação.</p>}
    {([
      ['Coincidem',favoriteInventoryVisible?.exact??[]],
      ['Mudaram',favoriteInventoryVisible?.changed??[]],
      ['Ausentes',favoriteInventoryVisible?.missing??[]]
     ] as const).map(([name,entries])=>{
      const groupKey=name==='Coincidem'?'exact':name==='Mudaram'?'changed':'missing';
      const displayed=Math.min(entries.length,favoriteInventoryVisibleLimits[groupKey]);
      return <div key={name} className="library-inventory-result-group">
       <strong>{name}: {favoriteInventoryComparison[groupKey].length}</strong>
       {favoriteInventorySearch.trim()&&<small>Encontrados na busca: {entries.length}</small>}
       {entries.length>0&&<ul>{entries.slice(0,displayed).map(item=>
        <li key={item.id}>{item.title} ({item.id}) · {games[item.game].title} · {item.version}
         {name==='Mudaram'&&favoriteInventoryComparison.changedDetails
          .find(change=>change.id===item.id)?.differences.map(difference=>
          <div className="library-inventory-change" key={difference.field}>
           <strong>{favoriteInventoryFieldNames[difference.field]}:</strong>
           <span>Exportado: {difference.exported}</span>
           <span>Atual: {difference.current}</span>
          </div>)}
        </li>)}</ul>}
       {entries.length>20&&<>
        <small>Exibindo {displayed} de {entries.length} registro(s) desta categoria.</small>
        <button type="button" className="btn secondary library-inventory-more"
         onClick={()=>setFavoriteInventoryVisibleLimits(previous=>({
          ...previous,[groupKey]:displayed<entries.length?
           Math.min(entries.length,previous[groupKey]+20):20
         }))}>
         {displayed<entries.length?
          `Mostrar mais ${name.toLowerCase()} (${entries.length-displayed} restantes)`:
          `Mostrar menos ${name.toLowerCase()} (voltar a 20)`}
        </button>
       </>}
      </div>;
     })}
    <p>O relatório JSON é apenas documental: não é backup, instalador nem confirmação de compatibilidade.</p>
    <div className="library-inventory-result-actions">
     <button type="button" className="btn secondary" onClick={exportFavoriteInventoryComparison}><Download size={16} aria-hidden="true"/> Exportar conferência em JSON</button>
     <button type="button" className="btn secondary" onClick={discardFavoriteInventoryReview}>Descartar conferência da lista</button>
    </div>
   </div>}
  </section>
  {favoriteMods.length>0&&<div className="library-toolbar" aria-label="Filtros da biblioteca"><label>Jogo<select aria-label="Filtrar jogo na biblioteca" value={libraryGame} onChange={e=>setLibraryGame(e.target.value as GameId|'all')}><option value="all">Todos os jogos</option>{(Object.keys(games) as GameId[]).map(id=><option key={id} value={id}>{games[id].title}</option>)}</select></label><label>Categoria<select aria-label="Filtrar categoria na biblioteca" value={libraryCategory} onChange={e=>setLibraryCategory(e.target.value as Category)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Alertas<select aria-label="Filtrar alertas declarados" value={libraryDeclaredStatus} onChange={e=>setLibraryDeclaredStatus(e.target.value as DeclaredStatusKind|'all')}><option value="all">Todos os estados do catálogo</option><option value="blocking">Bloqueios declarados</option><option value="attention">Avisos declarados</option><option value="no-issues">Sem alertas declarados</option></select></label><label>Ordenação<select aria-label="Ordenar biblioteca" value={librarySort} onChange={e=>setLibrarySort(e.target.value as 'catalog'|'title'|'game'|'alerts'|'size-desc'|'size-asc'|'incoming')}><option value="catalog">Ordem do catálogo</option><option value="title">Nome (A–Z)</option><option value="game">Jogo e nome</option><option value="alerts">Alertas declarados (bloqueios primeiro)</option><option value="incoming">Referências recebidas no JSON (mais primeiro)</option><option value="size-desc">Tamanho declarado (maior primeiro)</option><option value="size-asc">Tamanho declarado (menor primeiro)</option></select></label><label className="library-selected-only"><input type="checkbox" aria-label="Mostrar apenas selecionados para análise" checked={libraryOnlySelected} onChange={e=>setLibraryOnlySelected(e.target.checked)}/>Só selecionados</label><div className="library-filter-results" role="status">{libraryMods.length} {libraryMods.length===1?'favorito exibido':'favoritos exibidos'}</div>{activeLibraryControlCount>0&&<button className="btn secondary library-clear-filters" type="button" aria-label="Limpar filtros da biblioteca" onClick={resetLibraryFiltersWithFocus}>Limpar filtros ({activeLibraryControlCount})</button>}</div>}
 {favoriteMods.length>0&&activeLibraryControlCount>0&&<div className="library-active-filters" role="group" aria-label="Filtros ativos da biblioteca">
  <span>Filtros ativos:</span>
  {libraryGame!=='all'&&<button type="button" aria-label="Remover filtro de jogo" onClick={event=>removeLibraryFilterChip(event,()=>setLibraryGame('all'))}>Jogo: {games[libraryGame].title} <span aria-hidden="true">×</span></button>}
  {libraryCategory!=='Todos'&&<button type="button" aria-label="Remover filtro de categoria" onClick={event=>removeLibraryFilterChip(event,()=>setLibraryCategory('Todos'))}>Categoria: {libraryCategory} <span aria-hidden="true">×</span></button>}
  {libraryDeclaredStatus!=='all'&&<button type="button" aria-label="Remover filtro de alertas" onClick={event=>removeLibraryFilterChip(event,()=>setLibraryDeclaredStatus('all'))}>Alertas: {{blocking:'Bloqueios declarados',attention:'Avisos declarados','no-issues':'Sem alertas declarados'}[libraryDeclaredStatus]} <span aria-hidden="true">×</span></button>}
  {librarySizeFilter!=='all'&&<button type="button" aria-label="Remover filtro de tamanho declarado" onClick={event=>removeLibraryFilterChip(event,()=>setLibrarySizeFilter('all'))}>Tamanho: {librarySizeFilter==='known'?'reconhecido':'desconhecido'} <span aria-hidden="true">×</span></button>}
  {libraryIncomingFilter!=='all'&&<button type="button" aria-label="Remover filtro de referências recebidas" onClick={event=>removeLibraryFilterChip(event,()=>setLibraryIncomingFilter('all'))}>Referências recebidas: {libraryIncomingFilter==='cross-game'?'de outro simulador':libraryIncomingFilter==='with'?'com referências':'sem referências'} <span aria-hidden="true">×</span></button>}
   {libraryOnlySelected&&<button type="button" aria-label="Remover filtro de selecionados" onClick={event=>removeLibraryFilterChip(event,()=>setLibraryOnlySelected(false))}>Seleção: só marcados <span aria-hidden="true">×</span></button>}
  {librarySearch.trim().length>0&&<button type="button" aria-label="Remover filtro de pesquisa" onClick={event=>removeLibraryFilterChip(event,()=>setLibrarySearch(''))}>Busca: {librarySearch.trim()} <span aria-hidden="true">×</span></button>}
  {librarySort!=='catalog'&&<button type="button" aria-label="Remover filtro de ordenação" onClick={event=>removeLibraryFilterChip(event,()=>setLibrarySort('catalog'))}>Ordem: {librarySort==='title'?'Nome (A–Z)':librarySort==='game'?'Jogo e nome':librarySort==='alerts'?'Alertas declarados':librarySort==='incoming'?'Referências recebidas no JSON':librarySort==='size-desc'?'Tamanho declarado (maior primeiro)':'Tamanho declarado (menor primeiro)'} <span aria-hidden="true">×</span></button>}
 </div>}
 {(librarySort==='size-asc'||librarySort==='size-desc')&&favoriteMods.length>0&&<p className="library-size-sort-note" role="note">Ordem baseada apenas no tamanho declarado do catálogo, não em espaço ocupado no disco. Unidades desconhecidas ficam por último. Nenhum mod foi inspecionado.</p>}
  {librarySort==='incoming'&&favoriteMods.length>0&&<p className="library-size-sort-note library-incoming-sort-note" role="note">Ordenação pelas referências diretas recebidas no JSON inteiro, mesmo quando o registro que cita não é favorito. Empates: dependências recebidas primeiro e depois nome. Não mede popularidade, instalação, qualidade nem compatibilidade real.</p>}
 {favoriteMods.length>0&&<div className="library-declared-size-summary" role="note" aria-label="Resumo dos tamanhos declarados dos favoritos exibidos">
   <strong>{librarySizeSummary.known>0?(librarySizeSummary.unknown>0?'Subtotal declarado':'Soma declarada')+' dos exibidos: '+librarySizeSummary.subtotal:'Nenhum tamanho reconhecido nos favoritos exibidos'}</strong>
   <span>{librarySizeSummary.known} de {libraryMods.length} com tamanho interpretável.{librarySizeSummary.unknown>0?' '+librarySizeSummary.unknown+' tamanho(s) desconhecido(s) não somado(s).':''} São apenas metadados do catálogo: não é espaço ocupado no disco, nem prova de instalação.</span>
  </div>}
  {favoriteMods.length>0&&<div className="library-size-quick-filters" role="group" aria-label="Filtrar por tamanho declarado">
    <div><strong>Confiabilidade do tamanho declarado</strong><small>Em todos os favoritos: {allFavoritesSizeSummary.known} reconhecido(s) e {allFavoritesSizeSummary.unknown} desconhecido(s). Não é espaço real no disco.</small></div>
    <div className="library-size-filter-actions">
     <button type="button" aria-pressed={librarySizeFilter==='known'} disabled={allFavoritesSizeSummary.known===0}
      onClick={()=>setLibrarySizeFilter(value=>value==='known'?'all':'known')}>Só tamanhos reconhecidos</button>
     <button type="button" aria-pressed={librarySizeFilter==='unknown'} disabled={allFavoritesSizeSummary.unknown===0}
      onClick={()=>setLibrarySizeFilter(value=>value==='unknown'?'all':'unknown')}>Só tamanhos desconhecidos</button>
    </div>
   </div>}
   {favoriteMods.length>0&&<div className="library-size-quick-filters library-incoming-quick-filters" role="group" aria-label="Filtrar por referências recebidas">
    <div><strong>Referências recebidas no catálogo</strong>
     <small>Entre todos os {favoriteMods.length} {favoriteMods.length===1?'favorito':'favoritos'}: {favoriteIncomingCounts.withReferences} mencionado(s) e {favoriteIncomingCounts.withoutReferences} sem referências diretas de outros registros do JSON; {favoriteIncomingCounts.crossGame} com menção de outro simulador. Não demonstra conversão, instalação ou compatibilidade.</small>
    </div>
    <div className="library-size-filter-actions">
     <button type="button" aria-pressed={libraryIncomingFilter==='with'}
      disabled={favoriteIncomingCounts.withReferences===0}
      onClick={()=>setLibraryIncomingFilter(v=>v==='with'?'all':'with')}>Só favoritos com referências recebidas</button>
     <button type="button" aria-pressed={libraryIncomingFilter==='without'}
      disabled={favoriteIncomingCounts.withoutReferences===0}
      onClick={()=>setLibraryIncomingFilter(v=>v==='without'?'all':'without')}>Só favoritos sem referências recebidas</button>
     <button type="button" aria-pressed={libraryIncomingFilter==='cross-game'}
      disabled={favoriteIncomingCounts.crossGame===0}
      onClick={()=>setLibraryIncomingFilter(v=>v==='cross-game'?'all':'cross-game')}>Só favoritos mencionados por outro simulador</button>
    </div>
   </div>}
   {favoriteMods.length>0&&<div className="library-declared-alerts" role="note"><AlertTriangle size={16}/><div className="library-alert-content"><span><strong>{libraryAlerts.blocking} com bloqueios</strong> · {libraryAlerts.attention} com avisos no catálogo entre todos os {favoriteMods.length} favoritos.{libraryMods.length!==favoriteMods.length&&<span className="library-visible-alerts">Na visualização filtrada: bloqueios {visibleLibraryAlerts.blocking} · avisos {visibleLibraryAlerts.attention}.</span>} Ausência de alertas declarados não comprova compatibilidade nem instalação.</span><div className="library-alert-actions" role="group" aria-label="Atalhos de alertas declarados"><button type="button" aria-pressed={libraryDeclaredStatus==='blocking'} disabled={libraryAlerts.blocking===0} onClick={()=>setLibraryDeclaredStatus(current=>current==='blocking'?'all':'blocking')}>Ver bloqueios declarados</button><button type="button" aria-pressed={libraryDeclaredStatus==='attention'} disabled={libraryAlerts.attention===0} onClick={()=>setLibraryDeclaredStatus(current=>current==='attention'?'all':'attention')}>Ver avisos declarados</button></div></div></div>}
 {favoriteMods.length>0&&<section id="library-batch" tabIndex={-1} className="library-batch" aria-label="Análise conjunta declarativa">
 <div><h2>Analisar vários mods</h2><p>Escolha os favoritos nos cartões. A análise cruza dependências e conflitos do catálogo, separando OMSI 2, ETS2 e ATS. Nenhum pacote é aberto ou instalado.</p></div>
 <div className="library-batch-actions"><span role="status">{activeBatch.length} selecionado(s){hiddenBatchCount>0?` · ${hiddenBatchCount} fora dos filtros atuais`:''}</span><button className="btn secondary" disabled={libraryMods.length===0||libraryMods.every(m=>activeBatch.includes(m.id))} onClick={()=>{setBatchSelected(ids=>[...new Set([...ids,...libraryMods.map(m=>m.id)])]);setBatchOpen(false)}}>Marcar favoritos exibidos</button>{visibleBatchCount>0&&<button className="btn secondary" type="button" onClick={()=>{setBatchSelected(ids=>ids.filter(id=>!visibleLibraryIds.has(id)));setBatchOpen(false)}}>Desmarcar exibidos ({visibleBatchCount})</button>}{hiddenBatchCount>0&&<button className="btn secondary" type="button" onClick={()=>{setBatchSelected(ids=>ids.filter(id=>visibleLibraryIds.has(id)));setBatchOpen(false)}}>Desmarcar ocultos ({hiddenBatchCount})</button>}<button className="btn primary" disabled={activeBatch.length===0} onClick={()=>setBatchOpen(true)}>Analisar seleção</button><button className="btn secondary" disabled={activeBatch.length===0} onClick={()=>{setBatchSelected([]);setBatchOpen(false)}}>Limpar seleção</button></div>
  {selectionByGame.length>0&&<div className="library-batch-selection-summary" role="status" aria-label="Seleção por simulador">
   <strong>Seleção por simulador</strong>
   {selectionByGame.map(({game,count})=><span key={game}>{games[game].title}: {count}</span>)}
   <small>Somente favoritos marcados. Dependências teóricas não entram nesta contagem.</small>
  </div>}
  {hiddenBatchCount>0&&<p className="library-batch-hidden-note" role="note">A análise conjunta também incluirá {hiddenBatchCount} {hiddenBatchCount===1?'favorito selecionado que não aparece':'favoritos selecionados que não aparecem'} nos filtros atuais. Desmarque os ocultos para analisar apenas o que está visível.</p>}
  {hiddenBatchCount>0&&<details className="library-batch-hidden-list">
   <summary>Ver selecionados ocultos ({hiddenBatchCount})</summary>
   <p>Somente títulos e informações declaradas no catálogo. Nenhum arquivo de mod foi inspecionado.</p>
   <ul>{hiddenSelectedMods.map(mod=><li key={mod.id}>
    <div><strong>{mod.title}</strong><small>{games[mod.game].title} · {mod.category} · ID {mod.id}</small></div>
    <button type="button" className="btn secondary" aria-label={`Desmarcar ${mod.title} (${games[mod.game].title}, ID ${mod.id}) da análise conjunta`} onClick={()=>{setBatchSelected(ids=>ids.filter(id=>id!==mod.id));setBatchOpen(false)}}>Desmarcar</button>
   </li>)}</ul>
  </details>}
 {batchOpen&&batchReport&&<div className="library-batch-results" role="region" aria-label="Resultado da análise conjunta"><h3>Análise conjunta · apenas metadados declarados</h3>
 <p role="status">{batchReport.selectedCount} mod(s) selecionado(s) · {batchReport.blockers} bloqueio(s) lógico(s) · {batchReport.notices} aviso(s)</p>
 {batchReport.groups.map(group=><div key={group.game} className="library-batch-game"><h4>{games[group.game].title} · {group.requested} selecionado(s)</h4><p>Sequência teórica de dependências declaradas (não executável):</p><ol>{group.sequence.map(m=><li key={m.id}>{m.title} <small>v{m.version} (declarada) · {activeBatch.includes(m.id)?'selecionado':'dependência adicionada somente ao relatório'}</small></li>)}</ol></div>)}
 {batchReport.issues.length>0?<ul className="library-batch-issues">{batchReport.issues.map((issue,i)=><li key={i} className={issue.severity}><strong>{issue.severity==='blocking'?'Bloqueio declarado':'Aviso declarado'} · {games[issue.game].title}:</strong> {issue.message}</li>)}</ul>:<p>Nenhuma inconsistência encontrada no catálogo selecionado. Isso não comprova compatibilidade.</p>}
 {batchReadiness&&<details className="library-cooperative-review"><summary>O que o analisador cooperativo precisará verificar?</summary><p>Nenhum especialista executado. Esta é uma lista das verificações necessárias, não um diagnóstico dos arquivos.</p><ol aria-label="Verificações cooperativas pendentes">{batchReadiness.specialists.map(step=><li key={step.id}><strong>{step.label}</strong><span>{step.purpose}</span><small>Não executado · {step.phase==='gate'?'antes de qualquer leitura':'após aprovação do gate de segurança'}</small></li>)}</ol><p>Sem hash real, conteúdo lido, compatibilidade confirmada ou autorização para instalar.</p></details>}
 <p className="library-batch-disclaimer"><LockKeyhole size={15}/> Não verificado: arquivos reais, versões instaladas, integridade e funcionamento dos mods. Instalação e remoção continuam bloqueadas.</p><button className="btn secondary" type="button" onClick={saveBatchToSession}>Guardar resumo nesta sessão</button></div>}
 </section>}
 {favoriteMods.length===0?<div className="empty library-empty"><Library size={32}/><h3>Biblioteca vazia</h3><p>Adicione mods aos favoritos no catálogo. Eles aparecerão aqui, separados por jogo e categoria.</p><button className="btn secondary" onClick={()=>goto('catalog')}>Explorar catálogo</button></div>:libraryMods.length?modCards(libraryMods):<div className="empty library-empty-filter"><Library size={28}/><h3>Nenhum favorito nesses filtros</h3><p>Seus favoritos continuam salvos. Ajuste os filtros ou mostre a coleção completa.</p><button type="button" className="btn secondary" onClick={resetLibraryFiltersWithFocus}>Mostrar todos os favoritos</button></div>}
 <SyntheticGateLab/>
 <SyntheticRuntimeEvidencePreview/>
 <FixtureCrossPackageLab/>
 </>}
    {screen==='details'&&<><button className="back" onClick={returnFromDetails}><ArrowLeft size={17}/> {detailOrigin==='library'?'Voltar à biblioteca':detailOrigin==='home'?'Voltar ao início':'Voltar ao catálogo'}</button><div className="detail-layout premium-detail-layout"><div className="detail-art"><ModArtwork mod={selected}/><p className="detail-image-note">Arte ilustrativa do catálogo, não é uma imagem extraída deste mod.</p></div><div className="detail-copy"><span className="eyebrow premium-detail-kicker">{games[selected.game].title} / {selected.category}</span><h1 id="detail-mod-title" tabIndex={-1}>{selected.title}</h1><p>{selected.description}</p><nav className="detail-neighbors" aria-label="Navegar pelos mods da lista atual">
  <button type="button" className="btn secondary" disabled={!detailPrev} aria-label={detailPrev?`Mod anterior: ${detailPrev.title}`:'Sem mod anterior'} onClick={()=>detailPrev&&stepDetails(detailPrev.id)}>Anterior</button>
  <span aria-live="polite">{detailPosition>=0?`${detailPosition+1} de ${detailCandidates.length}`:'Fora dos filtros atuais'} · {detailOrigin==='library'?'Biblioteca':detailOrigin==='home'?'Destaques':'Catálogo'}</span>
  <button type="button" className="btn secondary" disabled={!detailNext} aria-label={detailNext?`Próximo mod: ${detailNext.title}`:'Sem próximo mod'} onClick={()=>detailNext&&stepDetails(detailNext.id)}>Próximo</button>
 </nav>
 <nav className="detail-section-jumps" aria-label="Atalhos dos detalhes do mod">
  <button type="button" onClick={()=>jumpToDetailSection('detail-verification-checklist')}>
   Estado da análise <ChevronRight size={14} aria-hidden="true"/>
  </button>
  <button type="button" onClick={()=>jumpToDetailSection('relacoes-declaradas')}>
   <span className="detail-section-jump-copy"><strong>Dependências e conflitos</strong>
    <small>Bloqueios: {relationSummary.blocking} · Avisos: {relationSummary.attention} (JSON)</small></span>
   <ChevronRight size={14} aria-hidden="true"/>
  </button>
  <button type="button" onClick={()=>jumpToDetailSection('relacoes-recebidas')}>
   <span className="detail-section-jump-copy"><strong>Referências recebidas</strong>
    <small>{incomingOriginCount} registro(s) que mencionam este ID (JSON)</small>
    <small>Dependências: {incomingRelations.requiredBy.length} · Conflitos: {incomingRelations.conflictDeclaredBy.length}</small></span>
   <ChevronRight size={14} aria-hidden="true"/>
  </button>
  <button type="button" onClick={()=>jumpToDetailSection('relatorio-consolidado')}>
   <span className="detail-section-jump-copy"><strong>Relatório consolidado</strong>
    <small>Consultar evidências e limitações da prévia</small></span>
   <ChevronRight size={14} aria-hidden="true"/>
  </button>
 </nav>
 <div className="detail-verification-status"><AlertTriangle size={17}/><span><strong>Compatibilidade não verificada</strong> · Instalação e atualização reais indisponíveis nesta prévia.</span></div><div className="properties"><div><span>ID declarado no catálogo</span><strong className="mod-declared-id">{selected.id}</strong></div><div><span>Versão declarada</span><strong>{selected.version}</strong></div><div><span>Tamanho declarado</span><strong>{selected.size}</strong></div><div><span>Origem</span><strong>{catalogSource==='Demonstração'?'Catálogo demonstrativo':'JSON importado'}</strong></div></div>
  <div className="detail-size-evidence" role="note" aria-label="Qualidade do tamanho declarado">
   <div className="detail-size-evidence-head">
    <strong>{selectedDeclaredLabel}</strong>
    <span>{catalogSource==='Demonstração'?'Exemplo fictício':'Informado no JSON importado'}</span>
   </div>
   <p>{selectedDeclaredBytes===null?
    'Não foi possível converter este formato para comparação. Desconhecido não significa 0 B.':
    selectedDeclaredBytes===0?
    'O catálogo declarou 0 B. Isso não comprova que o pacote esteja vazio ou instalado.':
    'Equivalência decimal aproximada informada pelo catálogo: '+selectedDeclaredDisplay+'.'}</p>
   <small>Sem medição de disco, abertura de pacote, verificação de integridade ou instalação.</small>
  </div>
 <section id="detail-verification-checklist" tabIndex={-1}
  className="detail-checklist" aria-label="Etapas de verificação do mod">
  <div className="detail-checklist-heading"><div><span className="eyebrow">ESTADO DA ANÁLISE</span><h2>O que já sabemos sobre este mod</h2></div><span className="detail-checklist-mode"><LockKeyhole size={14}/> Somente leitura</span></div>
  <div className="detail-checklist-grid">
   <div className="detail-check-item"><span className="detail-check-icon neutral"><CheckCircle2 size={17}/></span><div><strong>Metadados do catálogo</strong><p>{catalogSource==='Demonstração'?'Exemplo demonstrativo, não extraído do mod.':'JSON fornecido pelo usuário, sem validação contra o mod.'}</p></div></div>
   <div className="detail-check-item"><span className="detail-check-icon neutral"><Library size={17}/></span><div><strong>Pasta do jogo</strong><p>{diagnostic.directoryStatus==='inspected'?'Nomes de entradas examinados manualmente.':diagnostic.directoryStatus==='error'?'Inspeção de pasta falhou ou não foi autorizada.':'Nenhuma inspeção de pasta realizada.'}</p></div></div>
   <div className="detail-check-item"><span className="detail-check-icon pending"><AlertTriangle size={17}/></span><div><strong>Conteúdo do mod</strong><p>Arquivos internos, modelos, texturas e sons não analisados.</p></div></div>
   <div className="detail-check-item"><span className="detail-check-icon pending"><LockKeyhole size={17}/></span><div><strong>Compatibilidade com o jogo</strong><p>Não verificada. {diagnostic.blockers>0?diagnostic.blockers+' inconsistência(s) declarada(s) no catálogo.':'Sem comprovação de funcionamento no simulador.'}</p></div></div>
  </div>
  <div className="detail-checklist-actions"><a className="detail-report-link" href="#relatorio-consolidado">Consultar evidências e limitações <ChevronRight size={15}/></a><button className="btn secondary" type="button" onClick={()=>goto('games')}>Inspecionar pasta manualmente <ChevronRight size={15}/></button></div>
 </section><div className="detail-actions"><button className="btn disabled-action" disabled title="Instalação desativada"><Download size={17}/> Instalar (bloqueado)</button><button className="btn disabled-action" disabled title="Desinstalação desativada"><Trash2 size={17}/> Remover (bloqueado)</button><button className="btn secondary" onClick={()=>toggleFavorite(selected.id)}>{favorites.includes(selected.id)?'Remover dos favoritos':'Adicionar aos favoritos'}</button></div>
  {detailOrigin==='library'&&favorites.includes(selected.id)&&<section
   className="detail-batch-selection" aria-label="Seleção declarativa nos Detalhes">
    <div className="detail-batch-heading">
     <strong>Seleção para análise conjunta</strong>
     <span>{activeBatch.length} {activeBatch.length===1?'favorito selecionado':'favoritos selecionados'} nesta sessão</span>
    </div>
    <label className="detail-batch-checkbox">
     <input type="checkbox" aria-label={'Selecionar '+selected.title+' para análise conjunta nos Detalhes'}
      checked={activeBatch.includes(selected.id)}
      onChange={event=>{
       const checked=event.target.checked;
       setBatchSelected(ids=>checked?
        (ids.includes(selected.id)?ids:[...ids,selected.id]):
        ids.filter(id=>id!==selected.id));
       setBatchOpen(false);
      }}/>
     Incluir este favorito na análise conjunta
    </label>
    {activeBatch.length>0&&<button type="button" className="btn secondary detail-review-selection"
     onClick={reviewLibrarySelectionFromDetails}>Revisar seleção na Biblioteca ({activeBatch.length})</button>}
    <p>Somente metadados declarados do catálogo. Marcar não lê nem instala mods.
     Se o filtro "Só selecionados" estiver ativo, desmarcar pode ocultar este mod da lista.</p>
   </section>}
  <p className="lock-note"><LockKeyhole size={16}/> Nenhum mod será aplicado enquanto o pipeline de testes não estiver liberado.</p>
 <section id="relacoes-declaradas" tabIndex={-1} className="relation-panel" aria-label="Simulação de dependências">
  <h2>Dependências e conflitos · simulação</h2>
  <label className="version-simulator"><strong>Versão hipotética do jogo</strong><input aria-label="Versão hipotética do jogo" placeholder="Ex.: 1.52.0 (opcional)" value={hypotheticalGameVersion} onChange={e=>setHypotheticalGameVersion(e.target.value.slice(0,30))}/><small>Valor digitado por você. Não detectamos a versão instalada no computador.</small></label>
  <p>Somente metadados declarados no catálogo. Não é uma análise dos arquivos do jogo.</p>
  <div className="relation-verdict" role="status">{relationAnalysis.logicalBlockers?'Inconsistências lógicas encontradas':'Nenhum bloqueio lógico encontrado no JSON'}</div>
  <div className="relation-overview" aria-label="Resumo das relações declaradas">
   <div><small>Bloqueios no catálogo</small><strong>{relationSummary.blocking}</strong></div>
   <div><small>Avisos no catálogo</small><strong>{relationSummary.attention}</strong></div>
   <div><small>Etapas teóricas</small><strong>{relationAnalysis.sequence.length}</strong></div>
  </div>
  {relationAnalysis.issues.length>0&&<nav className="relation-alert-index" aria-label="Índice dos alertas declarados">
   <div className="relation-alert-index-heading"><strong>Ir direto a um alerta</strong><small>Orientações baseadas apenas no JSON, sem modificar jogos ou mods.</small></div>
   <ol>{relationAnalysis.issues.map((issue,index)=>{
    const guide=explainRelationIssue(issue);
    return <li key={issue.code+index}><button type="button" aria-label={'Abrir orientação do alerta '+(index+1)+': '+guide.heading} onClick={()=>{
      const explanation=document.getElementById('relation-guide-'+index) as HTMLDetailsElement|null;
      if(!explanation)return;
      explanation.open=true;
      explanation.scrollIntoView({block:'center'});
      explanation.querySelector('summary')?.focus({preventScroll:true});
     }}>
      <span className={'relation-alert-index-severity '+issue.severity}>{issue.severity==='blocking'?'Bloqueio':'Aviso'} {index+1}</span>
      <span className="relation-alert-index-name">{guide.heading}</span>
      <ChevronRight size={14} aria-hidden="true"/>
     </button></li>;
   })}</ol>
  </nav>}
  <h3>Sequência teórica de dependências</h3>
  {relationTimeline.hasCycle&&<p className="relation-sequence-warning" role="alert">O catálogo declara uma dependência circular. A ordem abaixo é apenas ilustrativa e não representa uma sequência válida de instalação.</p>}
  {relationTimeline.hasMissingOrCrossGameDependency&&<p className="relation-sequence-warning" role="note">Existe dependência ausente ou declarada para outro jogo. A lista abaixo não inclui esses componentes e está incompleta.</p>}
  {relationTimeline.noDeclaredDependencies&&<p className="relation-no-deps">Este mod não declara dependências. Isso não comprova que funcione sozinho.</p>}
  <ol className="relation-order relation-timeline" aria-label="Etapas declaradas do mod">{relationTimeline.stages.map(stage=><li key={stage.id} data-stage-role={stage.role}>
    <div className="relation-stage-number" aria-hidden="true">{stage.step}</div>
    <div className="relation-stage-body">
      <span className="relation-stage-role">{stage.role==='selected'?'MOD SELECIONADO':stage.role==='direct'?'DEPENDÊNCIA DIRETA':'DEPENDÊNCIA INDIRETA'}</span>
      <strong>{stage.title}</strong>
      <small>{stage.id}</small>
      <details className="relation-stage-detail">
       <summary>Ver dados declarados</summary>
       <p>Categoria: {stage.category} · Versão declarada: {stage.version} · Jogo: {games[stage.game as GameId].title}.</p>
       <p>Presença, versão instalada, ativação e integridade deste componente não verificadas.</p>
       {stage.role!=='selected'&&catalogMods.some(mod=>mod.id===stage.id)&&
        <button type="button" className="relation-stage-catalog-jump"
         aria-label={'Localizar dependência '+stage.title+' (ID '+stage.id+') no Catálogo'}
         onClick={()=>locateDeclaredDependencyInCatalog(stage.id)}>
         Localizar ID no Catálogo <ChevronRight size={14} aria-hidden="true"/>
        </button>}
      </details>
    </div>
   </li>)}</ol>
  <section id="relacoes-recebidas" tabIndex={-1} className="relation-incoming" aria-label="Referências recebidas no catálogo">
   <h3>Quem menciona este mod no catálogo?</h3>
   <p>São declarações diretas do JSON. Não inclui dependências indiretas,
    não comprova compatibilidade, instalação nem conflito real.</p>
   {incomingCrossGameSummary.total>0&&<div className="relation-cross-game-summary" role="note"
    aria-label="Resumo de referências recebidas de outros simuladores">
    <strong>{incomingCrossGameSummary.total} referência(s) diretas recebidas de outros simuladores no JSON</strong>
    <div className="relation-cross-game-breakdown">
     {incomingCrossGameSummary.byGame.map(source=><div key={source.game}>
      <span>{games[source.game].title}</span>
      <small>{source.dependencies} dependência(s) · {source.conflicts} conflito(s) declarado(s)</small>
     </div>)}
    </div>
    <small>Resumo de declarações entre jogos, não de mods instalados nem de compatibilidade ou conversão confirmada.</small>
   </div>}
   {incomingRelations.requiredBy.length+incomingRelations.conflictDeclaredBy.length>0&&
    <div className="relation-incoming-filter">
     <label>Exibir referências por tipo
      <select aria-label="Filtrar tipo de referência recebida" value={incomingKind}
       onChange={event=>setIncomingView({
        modId:selected.id,kind:event.target.value as 'all'|'requires'|'conflicts',
        scope:incomingScope
       })}>
       <option value="all">Todas as referências</option>
       <option value="requires">Somente dependências</option>
       <option value="conflicts">Somente conflitos</option>
      </select>
     </label>
     <label>Origem declarada
      <select aria-label="Filtrar origem das referências recebidas" value={incomingScope}
       disabled={incomingCrossGameSummary.total===0}
       onChange={event=>setIncomingView({
        modId:selected.id,kind:incomingKind,
        scope:event.target.value as 'all'|'same-game'|'cross-game'
       })}>
       <option value="all">Todos os simuladores</option>
       <option value="same-game">Somente mesmo simulador</option>
       <option value="cross-game">Somente outros simuladores</option>
      </select>
     </label>
     {(incomingKind!=='all'||incomingScope!=='all')&&
      <button type="button" className="relation-incoming-reset"
       onClick={event=>{
        // Keep keyboard focus in the filter area when this reset button unmounts.
        event.currentTarget.parentElement
         ?.querySelector<HTMLSelectElement>('select')?.focus({preventScroll:true});
        setIncomingView({modId:selected.id,kind:'all',scope:'all'});
       }}>
       Limpar filtros de referências
      </button>}
     <span role="status">Exibindo {incomingVisibleTotal} de {
      incomingRelations.requiredBy.length+incomingRelations.conflictDeclaredBy.length
     } referência(s) declaradas. Filtros apenas visuais, sem verificar compatibilidade nem modificar o catálogo.</span>
    </div>}
   {incomingRelations.requiredBy.length+incomingRelations.conflictDeclaredBy.length===0?
    <p className="relation-incoming-empty">Nenhuma referência recebida nesses campos do catálogo.</p>:
    incomingVisibleTotal===0?
    <p className="relation-incoming-empty" role="status">Nenhuma referência corresponde à combinação de tipo e origem selecionada. Os registros do JSON continuam intactos.</p>:
    <div className="relation-incoming-groups">
     {incomingRequires.length>0&&<div>
      <h4>Declara dependência direta deste ID ({incomingRequires.length})</h4>
      <ul>{incomingRequires.map(mod=><li key={mod.id}>
       <span><strong>{mod.title}</strong><small>{games[mod.game].title} · {mod.category} · ID {mod.id}</small>
        {mod.differentGame&&<small className="relation-incoming-context">Referência entre jogos diferentes · somente JSON</small>}</span>
       <button className="relation-stage-catalog-jump" type="button"
        aria-label={'Localizar mod que declara depender '+mod.title+' (ID '+mod.id+') no Catálogo'}
        onClick={()=>locateDeclaredDependencyInCatalog(mod.id,'incoming')}>
        Localizar ID no Catálogo <ChevronRight size={14} aria-hidden="true"/>
       </button>
      </li>)}</ul>
     </div>}
     {incomingConflicts.length>0&&<div>
      <h4>Outros registros que declaram conflito com este ID ({incomingConflicts.length})</h4>
      <ul>{incomingConflicts.map(mod=><li key={mod.id}>
       <span><strong>{mod.title}</strong><small>{games[mod.game].title} · {mod.category} · ID {mod.id}</small>
        <small className="relation-incoming-context">{mod.reciprocalDeclaration?
         'Ambos os registros declaram conflito no JSON':
         'Declaração unilateral: apenas este outro registro indica conflito'}</small>
        {mod.differentGame&&<small className="relation-incoming-context">Referência entre jogos diferentes · somente JSON</small>}</span>
       <button className="relation-stage-catalog-jump" type="button"
        aria-label={'Localizar mod que declara conflito '+mod.title+' (ID '+mod.id+') no Catálogo'}
        onClick={()=>locateDeclaredDependencyInCatalog(mod.id,'incoming')}>
        Localizar ID no Catálogo <ChevronRight size={14} aria-hidden="true"/>
       </button>
      </li>)}</ul>
     </div>}
    </div>}
   <small>Declarações de outros registros do catálogo atual. Não foram inspecionados arquivos ou versões instaladas.</small>
  </section>
  {relationAnalysis.issues.length>0?<><h3>O que significam os alertas</h3><ul className="relation-issues">{relationAnalysis.issues.map((issue,index)=>{
   const guide=explainRelationIssue(issue);
   return <li key={issue.code+index} className={issue.severity}>
    <div className="relation-issue-title"><span className="relation-issue-category">{guide.group}</span><strong>{guide.heading}</strong></div>
    <p><strong>{issue.severity==='blocking'?'Bloqueio no catálogo':'Atenção'}:</strong> {issue.message}</p>
    <details id={'relation-guide-'+index} className="relation-guide"><summary>Entender e conferir este alerta</summary><p>{guide.meaning}</p><p><strong>Próxima verificação:</strong> {guide.nextStep}</p></details>
   </li>;
  })}</ul></>:<p className="relation-clean">Nenhuma relação inconsistente declarada para este mod.</p>}
  <p className="relation-scope-note"><LockKeyhole size={14}/> Estes alertas usam apenas registros declarados. Nenhum aviso resolvido ou ausente comprova que o mod funciona.</p>
  <p className="relation-disclaimer"><LockKeyhole size={15}/> A versão informada é hipotética. Compatibilidade real, versão instalada, integridade dos mods e instalação NÃO verificadas. Nenhuma ação é executada.</p>
 </section></div></div>
 <section id="relatorio-consolidado" tabIndex={-1} className="diagnostic-report" aria-label="Relatório consolidado">
  <div className="report-heading"><div><span className="eyebrow">DIAGNÓSTICO SOMENTE LEITURA</span><h2>Relatório consolidado</h2><p>Reúne metadados declarados e, se realizada, a inspeção manual de pastas deste jogo. Nenhuma operação é executada.</p></div><strong className="report-verdict">{diagnostic.title}</strong></div>
  <div className="report-summary">
   <div><small>Bloqueios declarados</small><strong>{diagnostic.blockers}</strong></div>
   <div><small>Avisos</small><strong>{diagnostic.warnings}</strong></div>
   <div><small>Etapas teóricas</small><strong>{diagnostic.declaredSequenceCount}</strong></div>
   <div><small>Inspeção de pasta</small><strong>{diagnostic.directoryStatus==='inspected'?'Manual':diagnostic.directoryStatus==='error'?'Falhou':'Não realizada'}</strong></div>
  </div>
  <p className="report-origin">Origem do catálogo: {diagnostic.catalogOrigin} · Jogo: {games[diagnostic.game].title} · Versão hipotética: {diagnostic.hypotheticalVersion??'não informada'}</p>
  {diagnostic.directoryStatus==='inspected'&&<p className="report-origin">Entradas diretas contabilizadas: {diagnostic.inspectedEntries}{diagnostic.hasPartialCounts?' (contagem parcial)':''}. Não equivale a quantidade de mods instalados.</p>}
  <h3>Constatações e avisos</h3>
  <ul className="report-findings">{diagnostic.findings.map((finding,index)=><li key={finding.origin+'-'+finding.code+'-'+index} className={finding.severity}><span>{finding.origin==='catalog'?'Catálogo':'Pastas'}</span><p>{finding.description}</p></li>)}</ul>
  <h3>O que não foi verificado</h3>
  <ul className="report-limits">{diagnostic.limitations.map((reason,index)=><li key={index}>{reason}</li>)}</ul>
  <p className="report-footnote"><LockKeyhole size={16}/> Este relatório é informativo. Compatibilidade não verificada. Instalar e remover continuam bloqueados.</p>
 </section></>}
    {screen==='queue'&&<><div className="page-heading premium-admin-heading"><span className="eyebrow">CONTROLE DE OPERAÇÕES</span><h1>Fila de tarefas</h1><p>Execução de tarefas permanentemente desabilitada neste protótipo.</p></div><div className="empty premium-queue-empty"><span className="premium-admin-emblem"><Clock3 size={38} aria-hidden="true"/></span><h3>Nenhuma tarefa em execução</h3><p>Não há processos em andamento ou tarefas pendentes.</p><span className="pill">Fila bloqueada por segurança</span><button type="button" className="btn secondary" onClick={()=>goto('security')}><ShieldCheck size={16} aria-hidden="true"/> Consultar proteções da fila</button></div></>}
    {screen==='history'&&<><div className="page-heading premium-admin-heading"><span className="eyebrow">ATIVIDADES</span><h1 id="history-heading" tabIndex={-1}>Histórico</h1><p>A interface não gera registros de instalação nem simula operações como concluídas.</p></div>
 <SharedFixtureDiagnostic snapshotId={sharedFixtureSnapshot} onReturn={()=>goto('library')}/>
 <section className="premium-history-summary" aria-label="Indicadores do histórico"><div><History size={23} aria-hidden="true"/><small>Atividades locais da sessão</small><strong>{localActivity.length}</strong></div><div><FileText size={23} aria-hidden="true"/><small>Resumos declarados da sessão</small><strong>{batchHistory.length}</strong></div><p><LockKeyhole size={18} aria-hidden="true"/> Registros temporários, separados de consultas externas. Não são operações de instalação.</p></section>
 <LocalSessionActivity events={localActivity} onClear={()=>{setLocalActivity([]);document.getElementById('history-heading')?.focus({preventScroll:true});}} onLibrary={()=>goto('library')}/>
 <section className="session-import-review" aria-label="Consulta de arquivos exportados">
  <h2>Consultar JSON exportado</h2>
  <p>Abra um resumo, coleção ou comparação JSON exportada anteriormente. Consulta local e temporária: não importa para o Histórico, não altera favoritos nem verifica instalações.</p>
  <label className="session-import-picker">Arquivo JSON de resumos exportados<input type="file" aria-label="Arquivo JSON de resumos exportados" accept=".json,application/json" onChange={openDeclaredExport}/></label>
  {reviewReading&&<div className="session-import-reading" role="status">Lendo arquivo JSON selecionado… <button type="button" className="btn secondary" onClick={cancelPendingReviewRead}>Cancelar leitura de JSON</button></div>}
  {reviewError&&<p role="alert" className="session-import-error">{reviewError}</p>}
  {reviewedComparisonFile&&<section className="session-comparison-review" aria-label="Consulta de comparação JSON exportada">
   <div className="session-import-summary">
    <strong>Comparação JSON consultada: resumo {reviewedComparisonFile.beforeReportId} → resumo {reviewedComparisonFile.afterReportId}</strong>
    <button type="button" className="btn secondary" onClick={()=>discardReviewedHistoryFile('comparison')}>Descartar comparação consultada</button>
   </div>
   <p>Origem {reviewedComparisonFile.source==='external-json-unverified'?'comparação externa':'exportação de sessão'} não autenticada. Ordem cronológica não verificada. Não comprova instalação nem compatibilidade.</p>
   <div className="session-import-compare-stats" role="group" aria-label="Diferenças da comparação JSON">
    <span>Entraram na seleção: <strong>{reviewedComparisonFile.addedSelectedMods.length}</strong></span>
    <span>Saíram da seleção: <strong>{reviewedComparisonFile.removedSelectedMods.length}</strong></span>
    <span>Permaneceram: <strong>{reviewedComparisonFile.unchangedSelectedCount}</strong></span>
    <span>Bloqueios declarados: <strong>{reviewedComparisonFile.declaredBlockers.before} → {reviewedComparisonFile.declaredBlockers.after}</strong></span>
    <span>Avisos declarados: <strong>{reviewedComparisonFile.declaredWarnings.before} → {reviewedComparisonFile.declaredWarnings.after}</strong></span>
   </div>
   <div className="session-import-compare-diff">
    <div><h3>Adicionados</h3>{reviewedComparisonFile.addedSelectedMods.length?<ul>{reviewedComparisonFile.addedSelectedMods.map(mod=><li key={mod.id}>{mod.title}</li>)}</ul>:<p>Nenhum mod adicionado.</p>}</div>
    <div><h3>Removidos</h3>{reviewedComparisonFile.removedSelectedMods.length?<ul>{reviewedComparisonFile.removedSelectedMods.map(mod=><li key={mod.id}>{mod.title}</li>)}</ul>:<p>Nenhum mod removido.</p>}</div>
   </div>
   <small>Arquivo tratado apenas como dados declarados. Nenhum histórico real, favorito, instalação ou mod foi alterado.</small>
  </section>}
  {reviewedFile&&<div className="session-import-results">
   <div className="session-import-summary"><strong>Arquivo consultado: {reviewedFile.reports.length} resumo(s) declarado(s)</strong><button type="button" className="btn secondary" onClick={()=>discardReviewedHistoryFile('reports')}>Descartar consulta</button></div>
   <p>Origem externa não autenticada. Instalação e compatibilidade não verificadas. Estes dados não são atividades do sistema.</p>
   <ol>{reviewedFile.reports.map((record,index)=><li key={index}><strong>Resumo {record.reportId} · {record.selectedCount} mod(s) declarados</strong><span>{record.declaredGames.map(game=>games[game].title).join(' · ')} · {record.declaredBlockers} bloqueio(s) · {record.declaredWarnings} aviso(s)</span><ul>{record.selectedMods.map(mod=><li key={mod.id}>{mod.title}</li>)}</ul></li>)}</ol>
   {reviewedComparison&&<section className="session-import-comparison" aria-label="Comparação de resumos do arquivo consultado">
    <h3>Comparar resumos do arquivo consultado</h3>
    <p>Diferenças entre duas seleções declaradas neste arquivo externo. A ordem é escolhida manualmente e não comprova uma linha do tempo.</p>
    <div className="session-import-compare-filters">
     <label>Resumo base<select aria-label="Resumo base do arquivo consultado" value={reviewedComparison.beforeId} onChange={e=>setReviewBeforeId(Number(e.target.value))}>
      {reviewedFile.reports.filter(r=>r.reportId!==reviewedComparison.afterId).map(r=><option key={r.reportId} value={r.reportId}>Resumo {r.reportId}</option>)}
     </select></label>
     <label>Resumo comparado<select aria-label="Resumo comparado do arquivo consultado" value={reviewedComparison.afterId} onChange={e=>setReviewAfterId(Number(e.target.value))}>
      {reviewedFile.reports.filter(r=>r.reportId!==reviewedComparison.beforeId).map(r=><option key={r.reportId} value={r.reportId}>Resumo {r.reportId}</option>)}
     </select></label>
    </div>
    <div className="session-import-compare-actions">
     <button type="button" className="btn secondary session-import-compare-swap" onClick={()=>{
      setReviewBeforeId(reviewedComparison.afterId);setReviewAfterId(reviewedComparison.beforeId);
     }}>Inverter comparação do arquivo</button>
     <button type="button" className="btn secondary" onClick={exportReviewedComparison}>Exportar comparação externa JSON</button>
    </div>
    <div className="session-import-compare-stats" role="group" aria-label="Diferenças do arquivo consultado">
     <span>Entraram na seleção: <strong>{reviewedComparison.added.length}</strong></span>
     <span>Saíram da seleção: <strong>{reviewedComparison.removed.length}</strong></span>
     <span>Permaneceram: <strong>{reviewedComparison.unchangedCount}</strong></span>
     <span>Bloqueios declarados: <strong>{reviewedComparison.blockersBefore} → {reviewedComparison.blockersAfter}</strong></span>
     <span>Avisos declarados: <strong>{reviewedComparison.noticesBefore} → {reviewedComparison.noticesAfter}</strong></span>
    </div>
    <div className="session-import-compare-diff">
     <div><h4>Adicionados</h4>{reviewedComparison.added.length?<ul>{reviewedComparison.added.map(mod=><li key={mod.id}>{mod.title}</li>)}</ul>:<p>Nenhum mod adicionado.</p>}</div>
     <div><h4>Removidos</h4>{reviewedComparison.removed.length?<ul>{reviewedComparison.removed.map(mod=><li key={mod.id}>{mod.title}</li>)}</ul>:<p>Nenhum mod removido.</p>}</div>
    </div>
    <small>Origem externa não autenticada. Não altera favoritos, atividades, arquivos dos jogos nem prova instalação ou compatibilidade.</small>
   </section>}
  </div>}
 </section>
 {lastRemovedReport&&<div className="session-history-undo" role="status"><span>Resumo temporário excluído desta sessão.</span><button type="button" className="btn secondary" aria-label="Desfazer exclusão do último resumo" onClick={undoRemovedSessionReport}>Desfazer exclusão</button></div>}
 {batchHistory.length>0&&<section className="session-batch-history" aria-label="Análises declarativas desta sessão"><div className="session-history-header"><div><h2>Resumos de metadados desta sessão</h2><p>Até 10 relatórios temporários. Não persistem ao fechar ou recarregar a aplicação; não comprovam instalação ou compatibilidade.</p></div><div className="session-history-header-actions"><button className="btn secondary" type="button" aria-label="Exportar todos os resumos em JSON" onClick={exportSessionArchive}>Exportar todos JSON</button><button className="btn secondary" type="button" onClick={clearAllSessionReports}>Limpar resumos da sessão</button></div></div>
 <ol>{batchHistory.map(record=><li key={record.id}><strong>{record.selectedCount} mod(s) declarados · {record.blockers} bloqueio(s) · {record.notices} aviso(s)</strong><span>{record.games.map(id=>games[id].title).join(' · ')}</span><p>{record.selectedTitles.join(' · ')}</p><small>Somente metadados de catálogo. Instalação e compatibilidade não verificadas.</small><button type="button" className="btn secondary session-history-export" aria-label={`Exportar resumo ${record.id} em JSON`} onClick={()=>exportSessionReport(record)}>Exportar JSON</button><button type="button" className="btn secondary session-history-reopen" aria-label={`Rever seleção do resumo ${record.id}`} onClick={()=>revisitSessionReport(record)}>Rever seleção</button><button type="button" className="btn secondary session-history-remove" aria-label={`Excluir resumo ${record.id} desta sessão`} onClick={()=>removeSessionReport(record)}>Excluir este resumo</button></li>)}</ol></section>}
 {reportComparison&&<section className="session-comparison" aria-label="Comparar resumos declarados da sessão">
  <h2>Comparar resumos declarados</h2>
  <p>Compare apenas os mods selecionados e os alertas registrados no catálogo. Não mostra instalação, versão atual nem compatibilidade real.</p>
  <div className="session-comparison-filters">
   <label>Resumo anterior<select aria-label="Resumo anterior para comparação" value={reportComparison.beforeId} onChange={e=>setCompareBeforeId(Number(e.target.value))}>{batchHistory.filter(r=>r.id!==reportComparison.afterId).map(r=><option key={r.id} value={r.id}>Resumo {r.id} · {r.selectedCount} mod(s)</option>)}</select></label>
   <label>Resumo posterior<select aria-label="Resumo posterior para comparação" value={reportComparison.afterId} onChange={e=>setCompareAfterId(Number(e.target.value))}>{batchHistory.filter(r=>r.id!==reportComparison.beforeId).map(r=><option key={r.id} value={r.id}>Resumo {r.id} · {r.selectedCount} mod(s)</option>)}</select></label>
  </div>
  <div className="session-comparison-actions"><button className="btn secondary session-comparison-swap" type="button" onClick={()=>{setCompareBeforeId(reportComparison.afterId);setCompareAfterId(reportComparison.beforeId)}}>Inverter ordem da comparação</button><button className="btn secondary" type="button" aria-label="Exportar comparação em JSON" onClick={exportSessionComparison}>Exportar comparação JSON</button></div>
  <div className="session-comparison-stats" role="group" aria-label="Mudanças nos metadados">
   <div><small>Entraram na seleção</small><strong>{reportComparison.added.length}</strong></div>
   <div><small>Saíram da seleção</small><strong>{reportComparison.removed.length}</strong></div>
   <div><small>Permaneceram</small><strong>{reportComparison.unchangedCount}</strong></div>
   <div><small>Bloqueios declarados</small><strong>{reportComparison.blockersBefore} → {reportComparison.blockersAfter}</strong></div>
   <div><small>Avisos declarados</small><strong>{reportComparison.noticesBefore} → {reportComparison.noticesAfter}</strong></div>
  </div>
  <div className="session-comparison-diff">
   <div><h3>Adicionados na seleção</h3>{reportComparison.added.length?<ul>{reportComparison.added.map(mod=><li key={mod.id}>{mod.title}</li>)}</ul>:<p>Nenhum mod adicionado.</p>}</div>
   <div><h3>Removidos da seleção</h3>{reportComparison.removed.length?<ul>{reportComparison.removed.map(mod=><li key={mod.id}>{mod.title}</li>)}</ul>:<p>Nenhum mod removido.</p>}</div>
  </div>
  <small className="session-comparison-note">Somente metadados salvos nesta sessão. Alterações nos alertas declarados não demonstram melhora ou piora real da instalação.</small>
 </section>}
 <div className="empty premium-operation-history"><History size={32}/><h3>Sem atividades registradas</h3><p>Histórico de operações de instalação e remoção: indisponível nesta prévia. Observações locais e resumos declarados ficam nos painéis acima.</p></div><SyntheticDiagnosticPreview/></>}
    {screen==='settings'&&<>
     <div className="page-heading premium-admin-heading"><span className="eyebrow">PERSONALIZAÇÃO</span><h1>Configurações</h1><p>Organize a aparência e as preferências disponíveis. O acesso aos jogos permanece restrito à prévia somente leitura.</p></div>
     <div className="settings-section-grid">
      <section className="settings-panel settings-section" aria-label="Aparência">
       <h3 className="premium-settings-title"><Settings2 size={21} aria-hidden="true"/> Aparência</h3><p>Preferências visuais deste dispositivo.</p>
       <label className="switch-row"><span><strong>Cards compactos</strong><small>Exibir mais itens por linha</small></span><input type="checkbox" checked={dense} onChange={e=>setDense(e.target.checked)}/></label>
       <label className="switch-row"><span><strong>Barra lateral expandida</strong><small>Mostrar nomes das seções</small></span><input type="checkbox" checked={sidebar} onChange={e=>setSidebar(e.target.checked)}/></label>
      </section>
      <section className="settings-panel settings-section" aria-label="Simuladores e descoberta">
       <h3 className="premium-settings-title"><Gamepad2 size={21} aria-hidden="true"/> Simuladores e descoberta</h3><p>OMSI 2, Euro Truck Simulator 2 e American Truck Simulator.</p>
       {typeof window.omsiPreview?.discoverSteam==='function'?<>
        <label className="switch-row"><span><strong>Detectar jogos ao iniciar</strong><small>Consultar locais conhecidos da Steam na próxima abertura, sem inspecionar conteúdo.</small></span><input type="checkbox" checked={discoverAtStartup} onChange={e=>updateStartupDiscovery(e.target.checked)}/></label>
        {startupDiscoveryError&&<p role="alert">{startupDiscoveryError}</p>}
       </>:<p>Detecção Steam disponível apenas no aplicativo desktop compatível.</p>}
       <button type="button" className="btn secondary" onClick={()=>goto('games')}>Gerenciar simuladores em Jogos</button>
      </section>
      <section className="settings-panel settings-section" aria-label="Plataforma">
       <h3 className="premium-settings-title"><ShieldCheck size={21} aria-hidden="true"/> Plataforma</h3>
       <div className="disabled-integration"><ShieldCheck size={18}/><div><strong>Sistema detectado automaticamente: {osLabel}</strong><small>{runtime?.platformSelection==='automatic'?'Aplicativo portátil com recursos específicos da plataforma, sem configuração manual.':'Somente prévia visual: a identificação nativa exige o aplicativo desktop.'} Instalação e remoção de mods permanecem bloqueadas.</small></div></div>
      </section>
      <section className="settings-panel settings-section" aria-label="Privacidade e dados">
       <h3 className="premium-settings-title"><FileText size={21} aria-hidden="true"/> Privacidade e dados</h3>
       <dl className="settings-data-scope">
        <div><dt>Preferências locais</dt><dd>Aparência, favoritos da demonstração e, no desktop compatível, opções de descoberta e preferência Steam.</dd></div>
        <div><dt>Somente na sessão</dt><dd>Inventários locais, referências de comparação e resultados de inspeção.</dd></div>
       </dl>
       <p>As observações locais não são exportadas nem persistidas. Os recursos de exportação declarativa existentes não incluem esse inventário.</p>
       <button type="button" className="btn secondary" onClick={()=>goto('library')}>Rever dados da sessão na Biblioteca</button>
      </section>
      <section className="settings-panel settings-section" aria-label="Integrações e segurança">
       <h3 className="premium-settings-title"><LockKeyhole size={21} aria-hidden="true"/> Integrações e segurança</h3>
       <div className="disabled-integration"><LockKeyhole size={18}/><div><strong>Integração somente leitura</strong><small>Inspeção manual de pastas na tela Jogos, sem instalação ou exclusão</small></div></div>
       <p>Leitura do conteúdo, reparo, instalação e remoção de mods reais continuam bloqueados. Não há opção para desativar essas proteções.</p>
       <button type="button" className="btn secondary" onClick={()=>goto('security')}>Abrir central de segurança</button>
      </section>
     </div>
    </>}
    {screen==='security'&&<><div className="page-heading premium-admin-heading premium-security-heading"><span className="eyebrow">PROTEÇÃO DO AMBIENTE</span><h1>Central de segurança</h1><p>As ações destrutivas estão inacessíveis por projeto.</p></div><div className="security-grid"><div className="security-card"><CheckCircle2 size={25}/><h3>Modo somente leitura</h3><p>A inspeção local é manual e só conta entradas diretas de pastas conhecidas, sem ler conteúdo de arquivos.</p></div><div className="security-card"><LockKeyhole size={25}/><h3>Instalação bloqueada</h3><p>Não existe comando de instalação nem execução em segundo plano.</p></div><div className="security-card"><ShieldCheck size={25}/><h3>Desinstalação bloqueada</h3><p>Não há mecanismo capaz de apagar arquivos de jogos.</p></div><div className="security-card warning"><AlertTriangle size={25}/><h3>Testes pendentes</h3><p>Restam validações de integridade, backup, rollback, limites de caminho e permissões.</p></div></div><button className="btn secondary" onClick={notice}>Verificar disponibilidade das operações</button></>}
    {screen==='sound'&&<div className="page-heading"><span className="eyebrow">NEGRESCO AUDIO WORKSTATION</span><h1>Sound Studio Pro</h1><p>Edição de áudio local, efeitos, análise espectral e mixagem.</p></div>}
    <div hidden={screen!=='sound'&&screen!=='library'} style={screen!=='sound'&&screen!=='library'?{display:'none'}:undefined}><LocalSoundWorkspace active={screen==='sound'||screen==='library'} dedicated={screen==='sound'}/></div>
   </main><footer className="footer"><span>Negresco Tools · Prévia de simuladores</span><div className="negresco-footer-facts" aria-label="Resumo da sessão"><span>{localSummary.rows.length} simuladores suportados</span><span>{localSummary.observedGames} observados</span><span>{localSummary.rows.reduce((total,row)=>total+row.names,0)} nomes locais</span></div><span><ShieldCheck size={13}/> Modo demonstração seguro</span></footer>
  </div>{toast&&<div className="toast" role="status"><LockKeyhole size={16}/>{toast}<button aria-label="Fechar aviso" onClick={()=>setToast('')}>×</button></div>}
 </div></>;
}
