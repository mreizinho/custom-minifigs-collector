/* Google Sheet ID is already configured. The first row should contain headers. */
const DEFAULT_SHEET_ID = '1rDpFScTbHWIG3TEUatUNFVX7E68CoOmcgoDRQmrlwZE';
const SECRET_DEMO_SHEET_ID = '1rZx6B94LOAUbwpgrLJmNTmWSzvE3DGOaMTR4GXFzoMo';
const SECRET_DEMO_MODE = new URLSearchParams(location.search).has('realDB');
const hasPersistedFirebaseUser = !!localStorage.getItem('minifig-firebase-user-id');
const restoredFirebaseSheetId = sessionStorage.getItem('collector-restored-spreadsheet-id') || '';
const GUEST_COLLECTIONS = ['Star Wars'];
const RESERVED_CATALOGUE_TABS = new Set(['wishlist minifigs', 'wishlist sets', 'storage minifigs', 'storage sets']);
const isReservedCatalogueTab = name => typeof name === 'string' && RESERVED_CATALOGUE_TABS.has(name.trim().toLowerCase());
function canReadBricksetCollection(){return !SECRET_DEMO_MODE&&window.collectorFirebaseServices?.auth.currentUser?.uid==='rh8WrITlLTXrsDj5mbJHzA1D4Bk2'}
function isBricksetCollection(name=activeCollection){return name==='Brickset'&&canReadBricksetCollection()}
let SHEET_ID = SECRET_DEMO_MODE ? SECRET_DEMO_SHEET_ID : restoredFirebaseSheetId || (hasPersistedFirebaseUser ? localStorage.getItem('minifig-spreadsheet-id') || DEFAULT_SHEET_ID : DEFAULT_SHEET_ID);
const isDemoMode = () => !SECRET_DEMO_MODE && SHEET_ID === DEFAULT_SHEET_ID;
// Google Sheets does not allow cross-origin fetches. JSONP lets this static
// file read a public sheet, including when it is opened directly from disk.
let COLLECTIONS = !SECRET_DEMO_MODE&&(hasPersistedFirebaseUser || restoredFirebaseSheetId) ? (()=>{try{const saved=JSON.parse(localStorage.getItem('minifig-collections')||'null');const names=Array.isArray(saved)?saved.filter(name=>!isReservedCatalogueTab(name)):[];return names.length?names:GUEST_COLLECTIONS}catch{return GUEST_COLLECTIONS}})() : [...GUEST_COLLECTIONS];
let activeCollection = localStorage.getItem('minifig-collection') || COLLECTIONS[0];
if(!COLLECTIONS.includes(activeCollection))activeCollection=COLLECTIONS[0];
const endpoint = (sheet,callback) => `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json;responseHandler:${callback}&headers=1&sheet=${encodeURIComponent(sheet)}`;
const $ = (s) => document.querySelector(s);
const premiumDialog=document.createElement('dialog');
premiumDialog.id='premiumDialog';premiumDialog.className='premium-dialog';premiumDialog.setAttribute('aria-labelledby','premiumDialogTitle');premiumDialog.innerHTML='<button type="button" class="close" data-premium-close aria-label="Close"><span class="material-symbols-rounded">close</span></button><div class="premium-dialog-copy"><span class="material-symbols-rounded premium-dialog-icon" aria-hidden="true">workspace_premium</span><h2 id="premiumDialogTitle">Unlock the full collector</h2><p data-premium-message>This feature is available with a one-time premium licence.</p><ul><li>Manage your complete private catalogue</li><li>Add minifigs, photos, tags, and collections</li><li>Sync securely with Google Sheets and Drive</li></ul><button type="button" data-premium-upgrade>Upgrade to premium</button><button type="button" class="premium-not-now" data-premium-close>Not now</button></div>';document.body.append(premiumDialog);
function showPremiumPrompt(feature='This feature'){premiumDialog.querySelector('[data-premium-message]').textContent=`${feature} is available with a one-time premium licence.`;if(!premiumDialog.open)premiumDialog.showModal()}
premiumDialog.addEventListener('click',event=>{if(event.target===premiumDialog||event.target.closest('[data-premium-close]'))premiumDialog.close();if(!event.target.closest('[data-premium-upgrade]'))return;premiumDialog.close();settingsDialog.showModal();if(typeof activateSettingsTab==='function')activateSettingsTab('about')});
// Modal dialogs close only through their explicit controls or keyboard behavior.
// Stop backdrop clicks before legacy per-dialog light-dismiss handlers receive them.
document.addEventListener('click',event=>{if(event.target instanceof HTMLDialogElement)event.stopPropagation()},{capture:true});
const resultCount=$('#resultCount'),catalogueToolbar=$('.toolbar'),catalogueStatusToast=document.createElement('div');
catalogueStatusToast.className='catalogue-status-toast';catalogueStatusToast.setAttribute('aria-hidden','true');catalogueStatusToast.setAttribute('popover','manual');catalogueStatusToast.hidden=true;document.body.append(catalogueStatusToast);
let catalogueToolbarVisible=true,catalogueStatusToastTimer=0,dismissedCatalogueStatus='';
const isRoutineCatalogueSummary = message => /^(?:.+: Showing \d+(?:\.\d{3})* of \d+(?:\.\d{3})* minifigs|(?:\d+ of )?\d+ items?)$/.test(message);
function syncCatalogueStatusToast(promote=false){const message=resultCount.textContent.trim(),visible=!catalogueToolbarVisible&&!!message&&!isRoutineCatalogueSummary(message)&&dismissedCatalogueStatus!==message;catalogueStatusToast.textContent=message;if(!visible){if(catalogueStatusToast.matches(':popover-open'))catalogueStatusToast.hidePopover();catalogueStatusToast.hidden=true;return}catalogueStatusToast.hidden=false;if(promote&&catalogueStatusToast.matches(':popover-open'))catalogueStatusToast.hidePopover();if(!catalogueStatusToast.matches(':popover-open'))catalogueStatusToast.showPopover()}
function handleCatalogueStatusChange(){const message=resultCount.textContent.trim();clearTimeout(catalogueStatusToastTimer);dismissedCatalogueStatus='';syncCatalogueStatusToast(true);if(!message||isRoutineCatalogueSummary(message))return;catalogueStatusToastTimer=setTimeout(()=>{if(resultCount.textContent.trim()!==message)return;dismissedCatalogueStatus=message;syncCatalogueStatusToast()},4500)}
new IntersectionObserver(entries=>{catalogueToolbarVisible=entries[0]?.isIntersecting??true;syncCatalogueStatusToast()}).observe(catalogueToolbar);
new MutationObserver(handleCatalogueStatusChange).observe(resultCount,{childList:true,characterData:true,subtree:true});handleCatalogueStatusChange();
const demoBadge=$('#demoBadge');demoBadge.title='Go to settings to configure your spreadsheet';function updateDemoBadge(){demoBadge.hidden=!SECRET_DEMO_MODE&&SHEET_ID!==DEFAULT_SHEET_ID}updateDemoBadge();
window.collectorCatalogue.setupFilterPin($('#filters'));
$('#sortMenu [data-sort-field="value"]').insertAdjacentHTML('afterend','<button data-sort-field="id">ID</button>');
document.addEventListener('pointerdown',()=>document.body.classList.add('pointer-focus'));
document.addEventListener('keydown',event=>{if(event.key==='Tab')document.body.classList.remove('pointer-focus')});
const updateHeaderShadow=()=>$('.topbar').classList.toggle('is-scrolled',window.scrollY>0);window.addEventListener('scroll',updateHeaderShadow,{passive:true});updateHeaderShadow();
const brandHome=$('.brand-icon');brandHome.setAttribute('role','button');brandHome.setAttribute('tabindex','0');brandHome.setAttribute('aria-label','Back to top');brandHome.setAttribute('title','Back to top');const scrollCatalogueToTop=()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});brandHome.addEventListener('click',scrollCatalogueToTop);brandHome.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();scrollCatalogueToTop()}});
document.addEventListener('click',event=>{if(!event.target.closest('.detail-custom-tag'))document.querySelectorAll('.detail-custom-tag.remove-visible').forEach(tag=>tag.classList.remove('remove-visible'));if(!event.target.closest('.detail-tag-suggestions'))document.querySelectorAll('.detail-tag-suggestions').forEach(list=>list.hidden=true)});
let figures = [], sortField = ['name','brand','value','id'].includes(localStorage.getItem('minifig-sort-field'))?localStorage.getItem('minifig-sort-field'):'name', sortDirection = ['asc','desc'].includes(localStorage.getItem('minifig-sort-direction'))?localStorage.getItem('minifig-sort-direction'):'asc', exchangeRates = {EUR:1}, ratesReady = false, totalCurrency = localStorage.getItem('minifig-total-currency') || 'EUR', selected = new Set(JSON.parse(localStorage.getItem('minifig-owned') || '[]')), wished = new Set(JSON.parse(localStorage.getItem('minifig-wished') || '[]')), removedOwned = new Set(JSON.parse(localStorage.getItem('minifig-not-owned') || '[]')), removedWished = new Set(JSON.parse(localStorage.getItem('minifig-not-wished') || '[]'));
let customTagsByFigure=JSON.parse(localStorage.getItem('minifig-custom-tags')||'{}');
let customTagVocabularyByCollection=(()=>{const stored=JSON.parse(localStorage.getItem('minifig-custom-tag-vocabulary')||'{}');return stored&&!Array.isArray(stored)?stored:{}})();
const clean = v => String(v ?? '').trim();
const column = (row, names) => { for (const name of names) { const key = Object.keys(row).find(k => k.toLowerCase().replace(/[^a-z0-9]/g,'') === name); if(key && row[key] != null) return clean(row[key]); } return ''; };
const trueValue = value => ['1','true','yes','hidden','hide'].includes(clean(value).toLowerCase());
const num = value => Number(String(value).replace(/[^0-9.,]/g,'').replace(',','.')) || 0;
const optionalNumericValue=value=>{const text=String(value??'').trim();if(!text)return'';const parsed=Number(text.replace(',','.'));return Number.isFinite(parsed)?parsed:''};
const currencyCode = value => {const currency=clean(value).toUpperCase();return ({EURO:'EUR','€':'EUR',DOLLAR:'USD',DOLLARS:'USD','US DOLLAR':'USD','$':'USD',POUND:'GBP',POUNDS:'GBP','£':'GBP',YEN:'JPY','¥':'JPY',RMB:'CNY'})[currency] || currency || 'EUR';};
const currencySymbol = value => ({EUR:'€',USD:'$',GBP:'£',JPY:'¥',CNY:'¥',CAD:'C$',AUD:'A$',CHF:'CHF'})[currencyCode(value)] || currencyCode(value);
function imageSource(url){const fileId=drivePhotoId(url);if(!fileId)return url;let storedRefresh='';try{storedRefresh=new URL(url).searchParams.get('collectorRefresh')||''}catch{}const refresh=storedRefresh;return`https://lh3.googleusercontent.com/d/${fileId}=w1000${refresh?`?v=${encodeURIComponent(refresh)}`:''}`;}
const FALLBACK_IMAGES={filled:{light:'lego-figure.svg?v=15',dark:'lego-figure-dark.svg?v=7'},outline:{light:'lego-figure-outline.svg?v=4',dark:'lego-figure-outline-dark.svg?v=4'}};
const preferredPlaceholderStyle=()=>localStorage.getItem('minifig-placeholder-style')==='outline'?'outline':'filled';
function fallbackImageSource() {
  const style = preferredPlaceholderStyle();
  const { classList } = document.body;
  const useDarkAsset = classList.contains('dark') && (style === 'outline' || !classList.contains('dark-white-photos'));
  return FALLBACK_IMAGES[style][useDarkAsset ? 'dark' : 'light'];
}
function isFallbackImageSource(source=''){return Object.values(FALLBACK_IMAGES).some(theme=>Object.values(theme).some(file=>source.includes(file.split('?')[0])))}
function applyPlaceholderPreference(){document.body.dataset.placeholderStyle=preferredPlaceholderStyle();const detailFallback=$('.detail-image img.fallback-image');if(detailFallback)detailFallback.src=fallbackImageSource()}
function mapRows(rows){ return rows.map((r,i) => { const valueText=column(r,['value','price','worth','estimatedvalue','estvalue']); const collection=column(r,['owned','collectionstatus','collection','availability']).toLowerCase(); const currency=currencyCode(column(r,['currency','currencycode','curr']) || (valueText.toLowerCase().includes('usd')||valueText.includes('$')?'USD':'EUR')); const baseId=column(r,['id','number','setnumber','figureid']) || clean(r['#']) || clean(Object.values(r)[0]) || `figure-${i}`; return { id:activeCollection===COLLECTIONS[0]?baseId:`${activeCollection}::${baseId}`, sheetRow:i+2, name:column(r,['name','figurname','title']) || `Untitled minifig ${i+1}`, character:column(r,['character']), brand:column(r,['brand','maker','company','theme']) || 'Unbranded', origin:column(r,['origin','seller','source']), value:num(valueText), currencyCode:currency, currency:currencySymbol(currency), condition:column(r,['condition','status']).toLowerCase(), collection, hidden:trueValue(column(r,['hidden','hide'])), tags:column(r,['tags','tag','category','categories']).split(/[,;|]/).map(clean).filter(Boolean), image:column(r,['imageurl','photourl','thumbnail','thumb','picture']), altImage:column(r,['altphotourl','altimageurl','alternatephotourl']), notes:column(r,['notes','description','details','comments']), raw:r }; }); }
function googleRows(payload){if(!payload?.table||!Array.isArray(payload.table.cols))throw Error(payload?.errors?.[0]?.detailed_message||payload?.errors?.[0]?.message||'Google Sheet data is unavailable. Check access and try again.');const labels=payload.table.cols.map(c=>c.label||c.id),rows=Array.isArray(payload.table.rows)?payload.table.rows:[];return rows.map(row=>Object.fromEntries(labels.map((name,i)=>[name,row.c?.[i]?.v??''])));}
function showLoadError(err){if(!document.body.classList.contains('wishlist-source')){$('#resultCount').textContent='Could not load the Google Sheet';$('#empty').hidden=false;$('#empty h2').textContent='Catalogue unavailable';$('#empty p').textContent='Check that the sheet is public and its first row has column headings.';$('#resetEmpty').hidden=true}window.collectorSplash?.ready();console.error(err)}
function load(){updateDemoBadge();if(!SECRET_DEMO_MODE&&(hasPersistedFirebaseUser||restoredFirebaseSheetId))return;if(isDemoMode()){activeCollection='Star Wars';COLLECTIONS=['Star Wars'];figures=mapRows(window.DEMO_CATALOGUE||[]);renderFilters();render();window.collectorSplash?.ready();loadExchangeRates();return}const callback=`sheetCallback${Date.now()}`;const script=document.createElement('script');window[callback]=json=>{try{figures=mapRows(googleRows(json));renderFilters();render();window.collectorSplash?.ready();loadExchangeRates();}catch(err){showLoadError(err)}finally{delete window[callback];script.remove()}};script.src=endpoint(activeCollection,callback);script.onerror=()=>{delete window[callback];script.remove();showLoadError(new Error('Sheet request failed'))};document.head.append(script);}
async function loadExchangeRates(){const codes=[...new Set(figures.map(f=>f.currencyCode).concat('USD',totalCurrency))].filter(code=>code!=='EUR');const cached=JSON.parse(localStorage.getItem('minifig-exchange-rates')||'null');if(cached?.rates){exchangeRates={EUR:1,...cached.rates};ratesReady=true;updateStats()}if(!codes.length)return;try{const response=await fetch(`https://api.frankfurter.dev/v2/rates?base=EUR&quotes=${codes.join(',')}`);if(!response.ok)throw Error('Exchange-rate request failed');const data=await response.json();exchangeRates={EUR:1,...Object.fromEntries(data.map(item=>[item.quote,item.rate]))};ratesReady=true;localStorage.setItem('minifig-exchange-rates',JSON.stringify({rates:exchangeRates,updated:Date.now()}));updateStats()}catch(err){console.warn('Using cached or unconverted currency values',err)}}
function formatFigureCount(value){return Number(value||0).toLocaleString('de-DE',{maximumFractionDigits:0})}
function money(n,c='€'){if(!n)return '—';const value=n.toLocaleString('de-DE',{maximumFractionDigits:0});if(c==='€')return `${value}€`;if(c==='$'||c==='£')return `${c}${value}`;return `${value} ${c}`;}
function persist(){localStorage.setItem('minifig-owned',JSON.stringify([...selected]));localStorage.setItem('minifig-wished',JSON.stringify([...wished]));localStorage.setItem('minifig-not-owned',JSON.stringify([...removedOwned]));localStorage.setItem('minifig-not-wished',JSON.stringify([...removedWished]));}
function spreadsheetId(value){const input=clean(value);const match=input.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);return match?match[1]:/^[a-zA-Z0-9_-]{20,}$/.test(input)?input:''}
const APP_NAME='Custom Minifigs Collector',LEGACY_APP_NAMES=[['Custom','Figure'+'s','Collector'].join(' '),['Custom','Minifig','Collector'].join(' ')];
function exportAppSettings(){const settings={};for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith('minifig-')&&key!=='minifig-google-user-id')settings[key]=localStorage.getItem(key)}return{app:APP_NAME,version:1,exportedAt:new Date().toISOString(),settings}}
async function saveAppSettingsFile(){const filename=`custom-figures-settings-${new Date().toISOString().slice(0,10)}.json`,contents=JSON.stringify(exportAppSettings(),null,2);try{const canPick=location.protocol==='https:'&&window.top===window&&typeof window.showSaveFilePicker==='function';if(canPick){const handle=await window.showSaveFilePicker({suggestedName:filename,types:[{description:'JSON settings file',accept:{'application/json':['.json']}}]}),writable=await handle.createWritable();await writable.write(contents);await writable.close();const saved=await handle.getFile();if(saved.size!==new Blob([contents]).size)throw Error('The saved file is incomplete. Please export it again.');settingsStatus.textContent='Settings exported.';return}const blob=new Blob([contents],{type:'application/json;charset=utf-8'}),link=document.createElement('a'),url=URL.createObjectURL(blob);link.href=url;link.download=filename;link.hidden=true;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);settingsStatus.textContent='Settings exported using your browser download settings.'}catch(error){if(error.name!=='AbortError')settingsStatus.textContent=`Could not export settings: ${error.message}`}}
function restoreAppSettings(data){if(!data||![APP_NAME,...LEGACY_APP_NAMES].includes(data.app)||!data.settings||typeof data.settings!=='object')throw Error(`This is not a valid ${APP_NAME} settings file.`);Object.entries(data.settings).forEach(([key,value])=>{if(key.startsWith('minifig-')&&key!=='minifig-google-user-id'&&typeof value==='string')localStorage.setItem(key,value)})}
const GOOGLE_BACKUP_NAME='custom-figures-collector-settings.json',GOOGLE_DRIVE_SCOPE='https://www.googleapis.com/auth/drive.appdata';let googleAccessToken='';function googleClientId(){return clean(localStorage.getItem('minifig-google-client-id'))}function requestGoogleAccess(){return new Promise((resolve,reject)=>{if(!googleClientId())return reject(Error('Enter and save a Google OAuth Client ID first.'));if(location.protocol==='file:')return reject(Error('Google sign-in requires the HTTPS website or localhost; it cannot run from file://.'));if(!window.google?.accounts?.oauth2)return reject(Error('Google sign-in is still loading. Please try again.'));const client=google.accounts.oauth2.initTokenClient({client_id:googleClientId(),scope:GOOGLE_DRIVE_SCOPE,callback:response=>{if(response.error)return reject(Error(response.error_description||response.error));googleAccessToken=response.access_token;resolve(googleAccessToken)},error_callback:error=>reject(Error(error.message||error.type||'Google sign-in failed'))});client.requestAccessToken({prompt:googleAccessToken?'':'consent'})})}async function driveRequest(url,options={}){const token=googleAccessToken||await requestGoogleAccess(),response=await fetch(url,{...options,headers:{Authorization:`Bearer ${token}`,...options.headers}});if(response.status===401){googleAccessToken='';throw Error('Google session expired. Connect again.')}if(!response.ok){let message=`Google Drive request failed (${response.status})`;try{message=(await response.json()).error?.message||message}catch{}throw Error(message)}return response}async function findGoogleBackup(){const q=encodeURIComponent(`name='${GOOGLE_BACKUP_NAME}' and trashed=false`),response=await driveRequest(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc`);return(await response.json()).files?.[0]||null}async function saveSettingsOnline(){await requestGoogleAccess();let file=await findGoogleBackup();if(!file){const created=await driveRequest('https://www.googleapis.com/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:GOOGLE_BACKUP_NAME,parents:['appDataFolder'],mimeType:'application/json'})});file=await created.json()}await driveRequest(`https://www.googleapis.com/upload/drive/v3/files/${file.id}?uploadType=media`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(exportAppSettings(),null,2)});return file.id}async function loadSettingsOnline(){await requestGoogleAccess();const file=await findGoogleBackup();if(!file)throw Error('No online settings backup was found for this account.');const response=await driveRequest(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`),data=await response.json();restoreAppSettings(data)}
const customTagsFor=f=>customTagsByFigure[f.id]||[];const figureTags=f=>[...new Set([...f.tags,...customTagsFor(f)])];const tagIdBelongsToActiveCollection=id=>activeCollection===COLLECTIONS[0]?!id.includes('::'):id.startsWith(`${activeCollection}::`);const customTagSuggestions=()=>[...new Set(figures.flatMap(customTagsFor))].sort((a,b)=>a.localeCompare(b));function persistCustomTags(){customTagVocabularyByCollection[activeCollection]=customTagSuggestions();localStorage.setItem('minifig-custom-tags',JSON.stringify(customTagsByFigure));localStorage.setItem('minifig-custom-tag-vocabulary',JSON.stringify(customTagVocabularyByCollection))}
const wishlistStateLabel=document.querySelector('.state-filter[value="wishlist"]')?.closest('label');if(wishlistStateLabel){const preorderStateLabel=document.createElement('label');preorderStateLabel.innerHTML='<input type="checkbox" value="preordered" class="state-filter"> Pre-ordered';wishlistStateLabel.before(preorderStateLabel)}
function renderFilters(){const checkedBrands=new Set([...document.querySelectorAll('.brand-filter:checked')].map(input=>input.value));const checkedTags=new Set([...document.querySelectorAll('.tag-filter:checked')].map(input=>input.value));const brands=[...new Set(figures.map(f=>f.brand))].sort();const tags=[...new Set(figures.flatMap(figureTags))].sort();$('#brandFilters').innerHTML=brands.map(b=>`<label><input type="checkbox" class="brand-filter" value="${escapeHtml(b)}"${checkedBrands.has(b)?' checked':''}> ${escapeHtml(b)}</label>`).join('');$('#tagFilters').innerHTML=tags.map(t=>`<label><input type="checkbox" class="tag-filter" value="${escapeHtml(t)}"${checkedTags.has(t)?' checked':''}> ${escapeHtml(t)}</label>`).join('');document.querySelectorAll('.filters input').forEach(i=>i.addEventListener('change',render));}
function escapeHtml(s){const d=document.createElement('div');d.textContent=s;return d.innerHTML;}
function isOwned(f){if(window.collectorFirebaseUser)return['owned','purchased'].includes(f.collection);return selected.has(f.id)||(!removedOwned.has(f.id)&&['owned','purchased'].includes(f.collection))}
function isPreordered(f){return['pre-ordered','preordered','pre ordered'].includes(f.collection)}
function isHidden(f){return f.hidden===true}
function isWished(f){if(isOwned(f)||isPreordered(f))return false;if(window.collectorFirebaseUser)return f.collection==='wishlist';return wished.has(f.id)||(!removedWished.has(f.id)&&f.collection==='wishlist')}
function statusLabel(f){return f.condition ? f.condition.replace(/\b\w/g,c=>c.toUpperCase()) : 'Unknown'}
function askConfirmation(message, action = 'Confirm', alternative = '') {
  const dialog = $('#confirmDialog');
  const accept = $('#acceptConfirm');
  $('#confirmMessage').textContent = message;
  accept.textContent = action;
  const alternate = $('#alternateConfirm');
  alternate.hidden = !alternative;
  alternate.textContent = alternative;
  dialog.showModal();
  return new Promise(resolve => {
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      alternate.hidden = true;
      dialog.close();
      resolve(value);
    };
    $('#cancelConfirm').onclick = () => finish(false);
    accept.onclick = () => finish(true);
    alternate.onclick = () => finish('alternative');
    dialog.oncancel = event => { event.preventDefault(); finish(false); };
    dialog.onclose = () => finish(false);
  });
}
const statusUpdatesInFlight=new Set();
const setMembership=(set,id,present)=>present?set.add(id):set.delete(id);
function collectionStateSnapshot(f){const rawStatusKey=Object.keys(f.raw).find(key=>['owned','collectionstatus','collection','availability'].includes(normalizedHeader(key)));return{selected:selected.has(f.id),wished:wished.has(f.id),removedOwned:removedOwned.has(f.id),removedWished:removedWished.has(f.id),collection:f.collection,rawStatusKey,rawStatusValue:rawStatusKey?f.raw[rawStatusKey]:undefined}}
function restoreCollectionState(f,state){setMembership(selected,f.id,state.selected);setMembership(wished,f.id,state.wished);setMembership(removedOwned,f.id,state.removedOwned);setMembership(removedWished,f.id,state.removedWished);f.collection=state.collection;if(state.rawStatusKey)f.raw[state.rawStatusKey]=state.rawStatusValue;persist();render()}
function setOptimisticCollectionStatus(f,status){f.collection=status.toLowerCase();const rawStatusKey=Object.keys(f.raw).find(key=>['owned','collectionstatus','collection','availability'].includes(normalizedHeader(key)));if(rawStatusKey)f.raw[rawStatusKey]=status}
async function toggleOwned(f){if(statusUpdatesInFlight.has(f.id))return false;const active=isOwned(f);if(!await askConfirmation(`${active?'Remove':'Mark'} “${f.name}” ${active?'from':'as'} owned?`,active?'Remove':'Mark owned'))return false;const previous=collectionStateSnapshot(f),status=active?'':'Owned';statusUpdatesInFlight.add(f.id);if(active){selected.delete(f.id);removedOwned.add(f.id)}else{removedOwned.delete(f.id);selected.add(f.id);wished.delete(f.id);removedWished.add(f.id)}setOptimisticCollectionStatus(f,status);persist();render();try{await updateFigureStatusInSheet(f,status);return true}catch(error){restoreCollectionState(f,previous);reportStatusWriteError(error);return false}finally{statusUpdatesInFlight.delete(f.id)}}
async function toggleWished(f){if(statusUpdatesInFlight.has(f.id))return false;const active=isWished(f),owned=isOwned(f),preordered=isPreordered(f),previousLabel=owned?'Owned':preordered?'Pre-ordered':'';if(!active&&previousLabel&&!await askConfirmation(`Move “${f.name}” from ${previousLabel} to Wishlist? This will remove it from ${previousLabel}.`,'Move to wishlist'))return false;const previous=collectionStateSnapshot(f),status=active?'':'Wishlist';statusUpdatesInFlight.add(f.id);if(active){wished.delete(f.id);removedWished.add(f.id)}else{removedWished.delete(f.id);wished.add(f.id);selected.delete(f.id);removedOwned.add(f.id)}setOptimisticCollectionStatus(f,status);persist();render();try{await updateFigureStatusInSheet(f,status);return true}catch(error){restoreCollectionState(f,previous);reportStatusWriteError(error);return false}finally{statusUpdatesInFlight.delete(f.id)}}
function filtered(){const searchTerms=$('#search').value.toLowerCase().trim().split(/\s+/).filter(Boolean),noPhoto=searchTerms.includes('nophoto'),animated=searchTerms.includes('anim'),hiddenOnly=searchTerms.includes('hide'),cleanState=searchTerms.includes('nostatus'),preorderOnly=searchTerms.includes('preorder'),secretSearchActive=noPhoto||animated||cleanState||preorderOnly,query=searchTerms.filter(term=>term!=='nophoto'&&term!=='anim'&&term!=='hide'&&term!=='nostatus'&&term!=='preorder').join(' ');const brands=[...document.querySelectorAll('.brand-filter:checked')].map(x=>x.value);const tags=[...document.querySelectorAll('.tag-filter:checked')].map(x=>x.value);const states=[...document.querySelectorAll('.state-filter:checked')].map(x=>x.value);const conditions=[...document.querySelectorAll('.condition-filter:checked')].map(x=>x.value);let out=figures.filter(f=>{const allTags=figureTags(f);const hay=[f.name,f.character,f.brand,f.origin,...allTags].join(' ').toLowerCase();const conditionMatch=!conditions.length||(conditions.includes('new')&&f.condition==='new')||(conditions.includes('used')&&!!f.condition&&f.condition!=='new');return(hiddenOnly?isHidden(f):secretSearchActive||!isHidden(f))&&(!noPhoto||!f.image)&&(!animated||(!!f.image&&!!f.altImage))&&(!cleanState||(!isOwned(f)&&!isPreordered(f)&&!isWished(f)))&&(!preorderOnly||isPreordered(f))&&(!query||hay.includes(query))&&(!brands.length||brands.includes(f.brand))&&(!tags.length||tags.some(t=>allTags.includes(t)))&&conditionMatch&&(!states.length||(states.includes('owned')&&isOwned(f))||(states.includes('preordered')&&isPreordered(f))||(states.includes('wishlist')&&isWished(f)));});return out.sort((a,b)=>{const name=a.name.localeCompare(b.name),id=String(a.id).split('::').pop().localeCompare(String(b.id).split('::').pop(),undefined,{numeric:true,sensitivity:'base'});if(sortField==='name')return sortDirection==='desc'?-name:name;const primary=sortField==='brand'?a.brand.localeCompare(b.brand):sortField==='id'?id:(a.value/(exchangeRates[a.currencyCode]||1))-(b.value/(exchangeRates[b.currencyCode]||1));return primary?(sortDirection==='desc'?-primary:primary):name});}
function useCardFallback(root,image,imageWrap){
  image.onerror=null;
  image.removeAttribute('src');
  image.removeAttribute('alt');
  image.hidden=true;
  imageWrap.querySelectorAll('.alternate-image').forEach(alternate=>alternate.remove());
  imageWrap.classList.remove('has-alternate-images');
  imageWrap.classList.add('fallback-placeholder');
  root.classList.add('fallback-card');
}
let privateCataloguePhotoObserver=null;
function setCatalogueImageSource(image,url){image.classList.toggle('bricklink-photo',/^https?:\/\/img\.bricklink\.com\//i.test(clean(url)));image.src=imageSource(url)}
function bricklinkCatalogueUrl(imageUrl){try{const url=new URL(imageUrl);if(url.hostname.toLowerCase()!=='img.bricklink.com'||!['https:','http:'].includes(url.protocol))return '';const filename=decodeURIComponent(url.pathname.split('/').pop()),code=filename.replace(/\.(png|jpe?g|gif|webp)$/i,'').replace(/\.t\d+$/i,'');if(code===filename||!code||!/^[a-z0-9_-]+$/i.test(code))return '';return `https://www.bricklink.com/v2/catalog/catalogitem.page?M=${encodeURIComponent(code)}`}catch{return ''}}
const collectionPager = document.createElement('nav');
collectionPager.className = 'brickset-pagination brickset-pagination-bottom wishlist-pagination';
collectionPager.hidden = true;
collectionPager.setAttribute('aria-label', 'Collection pages');
$('#catalogue').after(collectionPager);
window.collectorCatalogue.installMobilePageSwipe($('#catalogue'), () => window.collectorCatalogue.source ? null : collectionPager, step => {
  const size = window.collectorCatalogue.pageSize;
  const start = (collectionPage + step) * size;
  return filtered().slice(start, start + size).map(collectionCard);
}, step => changeCollectionPage(step, false));
let collectionPage = 0, collectionResultKey = '', visibleCollectionItems = [];
const topCollectionPager = $('#cataloguePageIndicator');
window.collectorCatalogue.setupPageSize(topCollectionPager, () => render());
function changeCollectionPage(step, scroll) {
    collectionPage += step;
    render();
    if (scroll) $('#catalogue').scrollIntoView({ block: 'start' });
}
function paginateCollection(items) {
  const pageSize = window.collectorCatalogue.pageSize;
  const key = JSON.stringify([activeCollection, pageSize, items.map(item => item.id)]);
  if (key !== collectionResultKey) {
    collectionResultKey = key;
    collectionPage = 0;
  }
  const start = collectionPage * pageSize;
  const end = Math.min(start + pageSize, items.length);
  const pages = Math.ceil(items.length / pageSize);
  const { renderPagination } = window.collectorCatalogue;
  renderPagination(collectionPager, collectionPage, pages, step => changeCollectionPage(step, true));
  renderPagination(topCollectionPager, collectionPage, pages, step => changeCollectionPage(step, false));
  return items.slice(start, end);
}
function collectionCard(f) {
    const {card:root,image,imageWrap,imageButton,actions}=window.collectorCatalogue.createCard({
      name:f.name,metadata:f.brand,badge:f.condition?statusLabel(f):'',open:()=>openDetail(f)
    });
    const hasImage=!!f.image;
    root.querySelector('.price').textContent=money(f.value,f.currency);
    if(hasImage){
      setCatalogueImageSource(image,f.image);
      image.alt=f.name;
      image.onerror=()=>useCardFallback(root,image,imageWrap);
      if(f.altImage){
        const alternate=document.createElement('img');
        image.classList.add('primary-image');
        alternate.className='alternate-image';
        alternate.loading='lazy';
        alternate.referrerPolicy='no-referrer';
        setCatalogueImageSource(alternate,f.altImage);
        alternate.alt=`${f.name}, alternate view`;
        imageWrap.classList.add('has-alternate-images');
        alternate.onerror=()=>{alternate.remove();image.classList.remove('primary-image');imageWrap.classList.remove('has-alternate-images')};
        imageWrap.append(alternate);
      }
    }else{
      useCardFallback(root,image,imageWrap);
      const photoAction=document.createElement('span');
      photoAction.className='add-photo-overlay material-symbols-rounded';
      photoAction.setAttribute('role','button');
      photoAction.setAttribute('tabindex','0');
      photoAction.setAttribute('aria-label',`Add photo for ${f.name}`);
      photoAction.setAttribute('title','Add photo');
      photoAction.textContent='add_a_photo';
      const activate=event=>{event.preventDefault();event.stopPropagation();openAddPhoto(f)};
      photoAction.onclick=activate;
      photoAction.onkeydown=event=>{if(event.key==='Enter'||event.key===' ')activate(event)};
      imageButton.append(photoAction);
    }
    const catalogueUrl=bricklinkCatalogueUrl(f.image);
    if(catalogueUrl){const link=document.createElement('a');link.className='collection-preorder-jump bricklink-catalogue-link';link.href=catalogueUrl;link.target='_blank';link.rel='noopener noreferrer';link.title=`Open ${f.character||f.name} on BrickLink`;link.setAttribute('aria-label',link.title);link.innerHTML='<span class="collection-preorder-jump-icon material-symbols-rounded" aria-hidden="true">exit_to_app</span>';link.addEventListener('click',event=>event.stopPropagation());root.append(link)}
    const wished=isWished(f);
    const own=window.collectorCatalogue.statusButton('own','check'),wish=window.collectorCatalogue.statusButton('wish',wished?'favorite':'heart_plus');
    actions.append(own,wish);
    const preordered=isPreordered(f),owned=isOwned(f);own.classList.toggle('selected',owned||preordered);own.classList.toggle('preordered',preordered);wish.classList.toggle('selected',wished);
    own.querySelector('.material-symbols-rounded').textContent=preordered?'deployed_code_history':'check';own.title=preordered?'Pre-ordered':'Owned';own.setAttribute('aria-label',preordered?'Pre-ordered; click to mark as owned':'Toggle owned status');
    const wishLabel=wished?'Remove from wishlist':'Add to wishlist';wish.title=wishLabel;wish.setAttribute('aria-label',wishLabel);
    own.setAttribute('aria-pressed',owned||preordered);wish.setAttribute('aria-pressed',wished);
    own.onclick=event=>{event.stopPropagation();toggleOwned(f)};
    wish.onclick=event=>{event.stopPropagation();toggleWished(f)};
    return root;
}
function render(){
  const items=filtered(),catalogue=$('#catalogue');
  catalogue.replaceChildren();
  visibleCollectionItems = paginateCollection(items);
  catalogue.append(...visibleCollectionItems.map(collectionCard));
  const hiddenView=$('#search').value.toLowerCase().trim().split(/\s+/).includes('hide'),catalogueTotal=figures.filter(figure=>hiddenView?isHidden(figure):!isHidden(figure)).length;
  $('#resultCount').textContent=`${activeCollection.toUpperCase()}: Showing ${formatFigureCount(items.length)} of ${formatFigureCount(catalogueTotal)} minifigs`;
  const emptyState=$('#empty'),emptyAction=$('#resetEmpty'),emptyCollection=figures.length===0;
  emptyState.hidden=!!items.length;
  if(!items.length&&emptyCollection){
    emptyState.querySelector('.material-symbols-rounded').textContent='person_add';
    emptyState.querySelector('h2').textContent='Add your first minifig';
    emptyState.querySelector('p').textContent=`Your ${activeCollection} collection is ready. Add your first minifig to get started.`;
    emptyAction.hidden=false;
    emptyAction.textContent='Add first minifig';
    emptyAction.onclick=()=>$('#addFigure').click();
  }else{
    emptyState.querySelector('.material-symbols-rounded').textContent='search_off';
    emptyState.querySelector('h2').textContent='No minifigs found';
    emptyState.querySelector('p').textContent='Try a different search or clear the active filters.';
    emptyAction.hidden=false;
    emptyAction.textContent='Clear filters';
    emptyAction.onclick=clearFilters;
  }
  updateStats();
  const filters=document.querySelectorAll('.filters input:checked').length;
  $('#filterCount').textContent=filters?`(${filters})`:'';$('#clearFilters').hidden=!filters;
}
const renderWithoutListCustomTags=render;render=()=>{renderWithoutListCustomTags();const items=visibleCollectionItems;document.querySelectorAll('#catalogue .card').forEach((card,index)=>{const tags=customTagsFor(items[index]);if(!tags.length)return;const container=document.createElement('div');container.className='card-custom-tags';container.setAttribute('aria-label','Custom tags');container.innerHTML=`<i class="material-symbols-rounded card-custom-tags-icon" aria-hidden="true">sell</i>${tags.map(tag=>`<span title="${escapeHtml(tag)}">${escapeHtml(tag)}</span>`).join('')}`;card.querySelector('.card-body').insertBefore(container,card.querySelector('h2'))})};
function updateStats(){const visible=figures.filter(f=>!isHidden(f)),hidden=figures.filter(isHidden),owned=visible.filter(isOwned),preordered=visible.filter(isPreordered),needsRates=owned.some(f=>f.currencyCode!=='EUR')||totalCurrency!=='EUR',hasRates=!!exchangeRates[totalCurrency]&&owned.every(f=>!!exchangeRates[f.currencyCode]);let value='—';if(!needsRates||ratesReady&&hasRates){const totalEur=owned.reduce((total,f)=>{const rate=exchangeRates[f.currencyCode];return rate?total+(f.value/rate)*(f.source==='brickset'?(f.ownedQuantity||1):1):total},0);const converted=totalEur*(exchangeRates[totalCurrency]||1);value=money(converted,currencySymbol(totalCurrency))}else value='Converting…';$('#totalCount').textContent=formatFigureCount(visible.length);$('#hiddenStat').textContent=formatFigureCount(hidden.length);$('#ownedStat').textContent=formatFigureCount(owned.length);$('#preorderedStat').textContent=formatFigureCount(preordered.length);$('#wishStat').textContent=formatFigureCount(visible.filter(isWished).length);$('#ownedValue').textContent=value+(value==='Converting…'?'':' estimated');$('#brandStat').textContent=new Set(visible.map(f=>f.brand)).size;document.querySelectorAll('.currency-toggle button').forEach(button=>{const active=button.dataset.currency===totalCurrency;button.classList.toggle('active',active);button.setAttribute('aria-pressed',active)})}
function openDetail(f){const hasImage=!!f.image;const image=`<img class="${hasImage?'':'fallback-image'}" src="${escapeHtml(hasImage?imageSource(f.image):fallbackImageSource())}" alt="${escapeHtml(hasImage?f.name:'No minifig photo available')}">`;const rawId=column(f.raw,['id','number','setnumber','figureid'])||clean(f.raw['#'])||f.id.split('::').pop();const displayId=String(rawId).replace(/^#/,'');const notes=f.notes?`<p class="detail-meta">${escapeHtml(f.notes)}</p>`:'';const customTags=customTagsFor(f);const tagChips=customTags.map(tag=>`<span class="detail-custom-tag"><span class="detail-custom-tag-label">${escapeHtml(tag)}</span><button type="button" data-remove-tag="${escapeHtml(tag)}" title="Remove Tag" aria-label="Remove Tag"><span class="material-symbols-rounded">close</span></button></span>`).join('');const suggestions=customTagSuggestions().map(tag=>`<button type="button" data-tag-suggestion="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`).join('');$('#detail').classList.remove('image-zoomed');$('#detailContent').innerHTML=`<div class="detail-grid"><div class="detail-image">${image}<div id="detailInfo" class="detail-info-overlay" hidden><p><b>Origin</b><span>${escapeHtml(f.origin||'—')}</span></p><p><b>Condition</b><span>${escapeHtml(statusLabel(f))}</span></p><p><b>Value</b><span>${money(f.value,f.currency)}</span></p></div><span id="detailId" class="detail-id">${f.source==='brickset'?'':'ID #'}${escapeHtml(displayId)}</span></div><div class="detail-copy"><div class="detail-heading"><h2><span class="detail-figure-title" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</span></h2><p class="detail-character">${escapeHtml(f.character || '')}</p></div><div class="detail-actions"><button id="detailOwn"><span class="material-symbols-rounded">thumb_up</span>${isOwned(f)?'Owned':'Mark owned'}</button><button id="detailWish"><span class="material-symbols-rounded">favorite</span>${isWished(f)?'Wishlisted':'Add to wishlist'}</button><button id="detailInfoToggle" class="detail-secondary-action" aria-expanded="false"><span class="material-symbols-rounded">info</span>Info</button><button id="detailTagToggle" class="detail-secondary-action" aria-expanded="false"><span class="material-symbols-rounded">new_label</span>Add tag</button></div><div class="detail-tags">${f.tags.map(t=>`<span>${escapeHtml(t)}</span>`).join('')}</div>${notes}<div id="detailTagEditor" class="detail-tag-editor" hidden><label for="detailTagInput">Custom tag</label><div><input id="detailTagInput" maxlength="40" autocomplete="off" placeholder="Type or choose a tag"><button id="detailTagAdd" type="button">Add</button></div><div id="detailTagSuggestions" class="detail-tag-suggestions" hidden>${suggestions}</div></div><div id="detailCustomTags" class="detail-custom-tags">${tagChips}</div></div></div>`;if(!$('#detail').open)$('#detail').showModal();$('.detail-image img').onclick=()=>{if(!$('#detailInfo').hidden){$('#detailInfo').hidden=true;$('#detailId').hidden=false;if($('#detailAddPhoto'))$('#detailAddPhoto').hidden=false;$('#detailInfoToggle').setAttribute('aria-expanded','false')}if(window.matchMedia('(max-width: 600px)').matches)return;$('#detail').classList.toggle('image-zoomed')};$('#detailOwn').onclick=async()=>{if(await toggleOwned(f)){$('#detail').close();openDetail(f)}};$('#detailWish').onclick=()=>{if(toggleWished(f)){$('#detail').close();openDetail(f)}};$('#detailInfoToggle').onclick=()=>{const open=$('#detailInfo').hidden;$('#detailInfo').hidden=!open;$('#detailId').hidden=open;if($('#detailAddPhoto'))$('#detailAddPhoto').hidden=open;$('#detailInfoToggle').setAttribute('aria-expanded',open)};$('#detailTagToggle').onclick=()=>{const open=$('#detailTagEditor').hidden;$('#detailTagEditor').hidden=!open;$('#detailTagToggle').setAttribute('aria-expanded',open);if(open)$('#detailTagInput').focus()};const refreshTags=()=>{persistCustomTags();renderFilters();render();$('#detail').close();openDetail(f)};const addTag=()=>{const input=$('#detailTagInput');let tag=clean(input.value);if(!tag)return;const existing=customTagSuggestions().find(value=>value.toLowerCase()===tag.toLowerCase());tag=existing||tag;if(!customTagsFor(f).some(value=>value.toLowerCase()===tag.toLowerCase()))customTagsByFigure[f.id]=[...customTagsFor(f),tag];const collectionVocabulary=customTagVocabularyByCollection[activeCollection]||[];if(!collectionVocabulary.some(value=>value.toLowerCase()===tag.toLowerCase()))customTagVocabularyByCollection[activeCollection]=[...collectionVocabulary,tag];refreshTags()};$('#detailTagAdd').onclick=addTag;$('#detailTagInput').onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();addTag()}};const updateTagSuggestions=()=>{const list=$('#detailTagSuggestions'),query=$('#detailTagInput').value.trim().toLowerCase();let visible=0;list.querySelectorAll('[data-tag-suggestion]').forEach(button=>{const match=!query||button.dataset.tagSuggestion.toLowerCase().includes(query);button.hidden=!match;if(match)visible++});list.hidden=!visible};const openTagSuggestions=()=>{updateTagSuggestions();if(!$('#detailTagSuggestions').querySelector('[data-tag-suggestion]:not([hidden])'))$('#detailTagSuggestions').hidden=true};$('#detailTagInput').ondblclick=event=>{event.preventDefault();openTagSuggestions()};let lastTagInputTap=0;$('#detailTagInput').onpointerup=event=>{if(event.pointerType!=='touch')return;const now=Date.now();if(now-lastTagInputTap<350){event.preventDefault();setTimeout(openTagSuggestions,0)}lastTagInputTap=now};$('#detailTagInput').oninput=()=>{if(!$('#detailTagSuggestions').hidden)updateTagSuggestions()};document.querySelectorAll('[data-tag-suggestion]').forEach(button=>button.onclick=()=>{$('#detailTagInput').value=button.dataset.tagSuggestion;$('#detailTagSuggestions').hidden=true;$('#detailTagInput').focus()});document.querySelectorAll('[data-remove-tag]').forEach(button=>button.onclick=event=>{event.stopPropagation();customTagsByFigure[f.id]=customTagsFor(f).filter(tag=>tag!==button.dataset.removeTag);if(!customTagsByFigure[f.id].length)delete customTagsByFigure[f.id];refreshTags()});document.querySelectorAll('.detail-custom-tag').forEach(tag=>tag.onclick=event=>{if(!window.matchMedia('(hover: none)').matches||event.target.closest('[data-remove-tag]'))return;event.stopPropagation();const reveal=!tag.classList.contains('remove-visible');document.querySelectorAll('.detail-custom-tag.remove-visible').forEach(item=>item.classList.remove('remove-visible'));tag.classList.toggle('remove-visible',reveal)});}
const mobilePinchZoomStates=new WeakMap();
function enableMobilePinchZoom(pane){const controller=new AbortController(),pointers=new Map(),state={controller,scale:1,startScale:1,startDistance:0,translateX:0,translateY:0,moved:false,pinching:false};mobilePinchZoomStates.set(pane,state);const clampPosition=()=>{const maxX=Math.max(0,(state.scale-1)*pane.clientWidth/2),maxY=Math.max(0,(state.scale-1)*pane.clientHeight/2);state.translateX=Math.max(-maxX,Math.min(maxX,state.translateX));state.translateY=Math.max(-maxY,Math.min(maxY,state.translateY))};const renderTransform=()=>{clampPosition();pane.style.setProperty('--mobile-photo-scale',state.scale.toFixed(3));pane.style.setProperty('--mobile-photo-x',`${state.translateX.toFixed(1)}px`);pane.style.setProperty('--mobile-photo-y',`${state.translateY.toFixed(1)}px`)};const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)};renderTransform();pane.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse'||!event.target.closest('img'))return;if(!pointers.size){state.moved=false;state.pinching=false}pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});pane.setPointerCapture?.(event.pointerId);if(pointers.size===2){state.pinching=true;state.startDistance=Math.max(1,distance());state.startScale=state.scale}},{signal:controller.signal});pane.addEventListener('pointermove',event=>{const previous=pointers.get(event.pointerId);if(!previous)return;event.preventDefault();pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});if(pointers.size===2){if(!state.startDistance){state.startDistance=Math.max(1,distance());state.startScale=state.scale}state.scale=Math.max(1,Math.min(4,state.startScale*(distance()/state.startDistance)));state.moved=true;renderTransform();return}if(state.pinching)return;state.translateX+=event.clientX-previous.x;state.translateY+=event.clientY-previous.y;state.moved=true;renderTransform()},{signal:controller.signal});const release=event=>{pointers.delete(event.pointerId);if(state.moved)pane.dataset.suppressZoomClickUntil=String(Date.now()+450);if(pointers.size<2)state.startDistance=0;if(!pointers.size)state.pinching=false};pane.addEventListener('pointerup',release,{signal:controller.signal});pane.addEventListener('pointercancel',release,{signal:controller.signal})}
function clearMobileImageZoom(){const detail=$('#detail'),pane=detail.querySelector('.detail-image'),pinchState=pane&&mobilePinchZoomStates.get(pane);pinchState?.controller.abort();if(pane){mobilePinchZoomStates.delete(pane);pane.style.removeProperty('--mobile-photo-scale');pane.style.removeProperty('--mobile-photo-x');pane.style.removeProperty('--mobile-photo-y');delete pane.dataset.suppressZoomClickUntil}detail.classList.remove('image-zoomed')}
$('#detail').addEventListener('click',event=>{if(!window.matchMedia('(max-width: 600px)').matches||!event.target.closest('.detail-image img'))return;const pane=event.target.closest('.detail-image');event.preventDefault();event.stopImmediatePropagation();if(Date.now()<Number(pane.dataset.suppressZoomClickUntil||0))return;if($('#detail').classList.contains('image-zoomed')){clearMobileImageZoom();return}$('#detail').classList.add('image-zoomed');enableMobilePinchZoom(pane)},{capture:true});
$('#detail').addEventListener('close',clearMobileImageZoom);
function clearFilters(){const source=window.collectorCatalogue.source;if(source)source.clearFilters();else document.querySelectorAll('.filters input').forEach(i=>i.checked=false);$('#search').value='';render()}
function setView(view){const list=view==='list';$('#catalogue').classList.toggle('list',list);$('#listView').classList.toggle('active',list);$('#gridView').classList.toggle('active',!list);$('#listView').setAttribute('aria-pressed',list);$('#gridView').setAttribute('aria-pressed',!list);localStorage.setItem('minifig-view',view)}
function storedColorMap(key){try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return {}}}
function usesWishlistAccent(){return document.body.classList.contains('wishlist-source')}
function saveCollectionColor(key,color){
  if(usesWishlistAccent()){localStorage.setItem('wishlist-'+key,color);return}
  const colors=storedColorMap(key);colors[activeCollection]=color;localStorage.setItem(key,JSON.stringify(colors))
}
const savedAccent=()=>usesWishlistAccent()
  ? localStorage.getItem('wishlist-minifig-collection-accents')||'#ff5a35'
  : storedColorMap('minifig-collection-accents')[activeCollection]||localStorage.getItem(`minifig-accent-${activeCollection}`)||localStorage.getItem('minifig-accent')||'#ff5a35';
const savedCustomAccent=()=>usesWishlistAccent()
  ? localStorage.getItem('wishlist-minifig-collection-custom-accents')||'#d29b00'
  : storedColorMap('minifig-collection-custom-accents')[activeCollection]||localStorage.getItem(`minifig-custom-accent-${activeCollection}`)||localStorage.getItem('minifig-custom-accent')||'#d29b00';
function applyAccent(color){document.documentElement.style.setProperty('--accent',color);saveCollectionColor('minifig-collection-accents',color);document.querySelectorAll('[data-accent]').forEach(button=>{const active=button.dataset.accent.toLowerCase()===color.toLowerCase();button.classList.toggle('active',active);button.setAttribute('aria-pressed',active)})}
function hsvToHex(h,s,v){s/=100;v/=100;const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;let rgb=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return '#'+rgb.map(channel=>Math.round((channel+m)*255).toString(16).padStart(2,'0')).join('')}
function hexToHsv(hex){const [r,g,b]=hex.slice(1).match(/../g).map(value=>parseInt(value,16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;let h=delta===0?0:max===r?60*(((g-b)/delta)%6):max===g?60*((b-r)/delta+2):60*((r-g)/delta+4);if(h<0)h+=360;return {h,s:max?delta/max*100:0,v:max*100}}
function hexToRgb(hex){const channels=hex.slice(1).match(/../g).map(value=>parseInt(value,16));return {r:channels[0],g:channels[1],b:channels[2]}}
function rgbToHex(r,g,b){return '#'+[r,g,b].map(value=>Math.round(Math.max(0,Math.min(255,value))).toString(16).padStart(2,'0')).join('')}
let pickerHue=10,pickerSaturation=80,pickerValue=100;
function drawColorCanvas(){const canvas=$('#colorCanvas'),ctx=canvas.getContext('2d');ctx.fillStyle=`hsl(${pickerHue} 100% 50%)`;ctx.fillRect(0,0,canvas.width,canvas.height);const white=ctx.createLinearGradient(0,0,canvas.width,0);white.addColorStop(0,'#fff');white.addColorStop(1,'#fff0');ctx.fillStyle=white;ctx.fillRect(0,0,canvas.width,canvas.height);const black=ctx.createLinearGradient(0,0,0,canvas.height);black.addColorStop(0,'#0000');black.addColorStop(1,'#000');ctx.fillStyle=black;ctx.fillRect(0,0,canvas.width,canvas.height)}
function updateCustomPreview(){const color=hsvToHex(pickerHue,pickerSaturation,pickerValue),rgb=hexToRgb(color);$('#customHex').value=color;$('#customColorPreview').style.setProperty('--picker-color',color);$('#customRed').value=rgb.r;$('#customGreen').value=rgb.g;$('#customBlue').value=rgb.b;$('#customHueValue').value=Math.round(pickerHue);$('#customSaturation').value=Math.round(pickerSaturation);$('#customBrightness').value=Math.round(pickerValue);return color}
function stageCustomColor(color){const hsv=hexToHsv(color);pickerHue=hsv.h;pickerSaturation=hsv.s;pickerValue=hsv.v;$('#colorHue').value=Math.round(pickerHue);drawColorCanvas();updateCustomPreview()}
function setRecentCustom(color){const swatch=$('#recentCustomSwatch');swatch.dataset.accent=color;swatch.style.setProperty('--swatch',color);saveCollectionColor('minifig-collection-custom-accents',color)}
function closeAccentPicker(){$('#accentPicker').hidden=true;$('#customColorPanel').hidden=true;$('#accentPickerToggle').setAttribute('aria-expanded','false')}
const savedCustom=savedCustomAccent();setRecentCustom(savedCustom);$('#accentPickerToggle').onclick=event=>{event.stopPropagation();const open=$('#accentPicker').hidden;$('#accentPicker').hidden=!open;$('#accentPickerToggle').setAttribute('aria-expanded',open)};document.querySelectorAll('[data-accent]').forEach(button=>button.onclick=()=>{applyAccent(button.dataset.accent);markAccentPreferenceChanged();closeAccentPicker()});$('#openCustomAccent').onclick=()=>{stageCustomColor(savedCustomAccent());$('#customColorPanel').hidden=false};$('#cancelCustomAccent').onclick=()=>$('#customColorPanel').hidden=true;$('#applyCustomAccent').onclick=()=>{const color=updateCustomPreview();setRecentCustom(color);applyAccent(color);markAccentPreferenceChanged();closeAccentPicker()};$('#colorHue').addEventListener('input',event=>{pickerHue=Number(event.target.value);drawColorCanvas();updateCustomPreview()});$('#customHex').addEventListener('input',event=>{if(/^#[0-9a-f]{6}$/i.test(event.target.value))stageCustomColor(event.target.value)});const colorCanvas=$('#colorCanvas');const pickColor=event=>{const rect=colorCanvas.getBoundingClientRect();pickerSaturation=Math.max(0,Math.min(100,(event.clientX-rect.left)/rect.width*100));pickerValue=100-Math.max(0,Math.min(100,(event.clientY-rect.top)/rect.height*100));updateCustomPreview()};colorCanvas.addEventListener('pointerdown',event=>{colorCanvas.setPointerCapture(event.pointerId);pickColor(event)});colorCanvas.addEventListener('pointermove',event=>{if(colorCanvas.hasPointerCapture(event.pointerId))pickColor(event)});document.addEventListener('click',event=>{if(!event.target.closest('.brand'))closeAccentPicker()});document.addEventListener('keydown',event=>{if(event.key==='Escape')closeAccentPicker()});applyAccent(savedAccent());
const accentEyeDropper=document.createElement('button');accentEyeDropper.id='accentEyeDropper';accentEyeDropper.type='button';accentEyeDropper.title='Pick a colour from the screen';accentEyeDropper.setAttribute('aria-label','Pick a colour from the screen');accentEyeDropper.innerHTML='<img src="color-picker-24.png" alt="" aria-hidden="true">';$('#customHex').after(accentEyeDropper);if(!window.EyeDropper)accentEyeDropper.hidden=true;accentEyeDropper.onclick=async()=>{try{const result=await new window.EyeDropper().open();if(result?.sRGBHex)stageCustomColor(result.sRGBHex)}catch(error){if(error.name!=='AbortError')console.warn('Could not pick a screen colour.',error)}};
const britishInterfaceText=new Map([['Accent color','Accent colour'],['Custom color','Custom colour'],['Changes take effect after applying and reload the selected collection.','Changes take effect after applying and reload the selected collection.'],['Export your custom tags, collection status, colors, theme, and other locally saved preferences.','Export your custom tags, collection status, colours, theme, and other locally saved preferences.']]);document.querySelectorAll('#accentPicker span,.settings-copy p').forEach(element=>{const replacement=britishInterfaceText.get(element.textContent.trim());if(replacement)element.textContent=replacement});[['#accentPickerToggle','Change Colour'],['#recentCustomSwatch','Recent custom colour'],['#customHex','Hex colour']].forEach(([selector,label])=>{const element=$(selector);element?.setAttribute('aria-label',label);if(element?.hasAttribute('title'))element.title=label});
function stageRgbInputs(){const values=['customRed','customGreen','customBlue'].map(id=>Number($('#'+id).value));if(values.every(Number.isFinite))stageCustomColor(rgbToHex(...values))}
function stageHsbInputs(){const values=['customHueValue','customSaturation','customBrightness'].map(id=>Number($('#'+id).value));if(values.every(Number.isFinite)){pickerHue=Math.max(0,Math.min(360,values[0]));pickerSaturation=Math.max(0,Math.min(100,values[1]));pickerValue=Math.max(0,Math.min(100,values[2]));$('#colorHue').value=Math.round(pickerHue);drawColorCanvas();updateCustomPreview()}}
['customRed','customGreen','customBlue'].forEach(id=>$('#'+id).addEventListener('change',stageRgbInputs));['customHueValue','customSaturation','customBrightness'].forEach(id=>$('#'+id).addEventListener('change',stageHsbInputs));
document.querySelectorAll('[data-step-target]').forEach(button=>button.onclick=()=>{const input=$('#'+button.dataset.stepTarget),minimum=Number(input.min),maximum=Number(input.max);input.value=Math.max(minimum,Math.min(maximum,Number(input.value)+Number(button.dataset.step)));if(['customRed','customGreen','customBlue'].includes(input.id))stageRgbInputs();else stageHsbInputs()});
const ownedValueLabel=$('#ownedValue'),ownedValueCycle=document.createElement('button'),displayCurrencies=['EUR','USD','GBP'];ownedValueCycle.type='button';ownedValueCycle.className='owned-value-cycle';ownedValueLabel.replaceWith(ownedValueCycle);ownedValueCycle.append(ownedValueLabel);function updateOwnedValueCycleLabel(){const next=displayCurrencies[(displayCurrencies.indexOf(totalCurrency)+1)%displayCurrencies.length];ownedValueCycle.setAttribute('aria-label',`Estimated owned value in ${totalCurrency}. Show ${next}`);ownedValueCycle.title=`Show value in ${next}`}updateOwnedValueCycleLabel();ownedValueCycle.addEventListener('click',()=>{const currentIndex=displayCurrencies.indexOf(totalCurrency);totalCurrency=displayCurrencies[(currentIndex+1)%displayCurrencies.length];localStorage.setItem('minifig-total-currency',totalCurrency);displayCurrencyBaseline=totalCurrency;stagedDisplayCurrency=totalCurrency;syncDisplayCurrency();updateOwnedValueCycleLabel();updateStats();if(totalCurrency!=='EUR'&&!exchangeRates[totalCurrency])loadExchangeRates()});
async function checkLatestGithubVersion(){const latest=$('#latestAppVersion'),status=$('#aboutVersionStatus');if(!latest||!status)return;latest.textContent='Checking…';status.textContent='Checking GitHub for the latest version…';const sources=[`https://raw.githubusercontent.com/mreizinho/custom-minifigs-collector/main/index.html?_versionCheck=${Date.now()}`,new URL(`./index.html?_versionCheck=${Date.now()}`,location.href).href];let lastError;for(const source of sources){try{const response=await fetch(source,{cache:'no-store',headers:{'Cache-Control':'no-cache','Pragma':'no-cache'}});if(!response.ok)throw Error(`Version check failed (${response.status})`);const html=await response.text(),match=html.match(/app\.js\?v=([^"'&<]+)/);if(!match)throw Error('Latest version could not be identified.');const githubVersion=decodeURIComponent(match[1]);latest.textContent=formatAppVersion(githubVersion);const newer=githubVersion.localeCompare(loadedAppVersion,undefined,{numeric:true})>0;status.textContent=githubVersion===loadedAppVersion?'You are using the latest version.':newer?'A newer version is available.':'This loaded version is newer than GitHub main.';return}catch(error){lastError=error}}latest.textContent='Unavailable';status.textContent=lastError?.message||'Latest version could not be checked.'}setTimeout(()=>{const button=$('#aboutToggle'),dialog=$('#aboutDialog');if(!button||!dialog)return;button.onclick=()=>{closeHeaderMenu();dialog.showModal();checkLatestGithubVersion()}},0);
async function checkAboutVersionWithoutUpdating(){const latest=$('#latestAppVersion'),status=$('#aboutVersionStatus'),refresh=$('#refreshLatestVersion');if(!latest||!status||!refresh)return;latest.textContent='Checking…';status.textContent='Checking GitHub for the latest version…';refresh.disabled=true;try{const url=`https://raw.githubusercontent.com/mreizinho/custom-minifigs-collector/main/index.html?_versionCheck=${Date.now()}`,response=await fetch(url,{cache:'no-store'});if(!response.ok)throw Error(`GitHub version check failed (${response.status})`);const html=await response.text(),match=html.match(/app\.js\?v=([^"'&<]+)/);if(!match)throw Error('The version in GitHub could not be identified.');const githubVersion=decodeURIComponent(match[1]);latest.textContent=formatAppVersion(githubVersion);const newer=githubVersion.localeCompare(loadedAppVersion,undefined,{numeric:true})>0;status.textContent=githubVersion===loadedAppVersion?'You are using the latest GitHub version.':newer?'A newer GitHub version is available. Press the button below to update.':'This loaded version is newer than GitHub main.'}catch(error){latest.textContent='Unavailable';status.textContent=error.message}finally{refresh.disabled=false}}setTimeout(()=>{const aboutButton=$('#aboutToggle'),aboutPanel=$('#aboutDialog'),refresh=$('#refreshLatestVersion');if(!aboutButton||!aboutPanel||!refresh)return;refresh.querySelector('span:last-child').textContent='Refresh to the latest version';aboutButton.onclick=()=>{closeHeaderMenu();aboutPanel.showModal();checkAboutVersionWithoutUpdating()}},0);
const loadedAppVersion=new URL(document.currentScript?.src||location.href).searchParams.get('v')||'development';const formatAppVersion=version=>{const match=String(version).match(/^(\d{4})(\d{2})(\d{2})-(\d+)$/);return match?`${match[1]}.${match[2]}.${match[3]}.${match[4]}`:version};function initializeAboutPanel(){const aboutToggle=document.createElement('button');aboutToggle.id='aboutToggle';aboutToggle.type='button';aboutToggle.setAttribute('aria-label','Open About');aboutToggle.setAttribute('title','Open About');aboutToggle.setAttribute('data-menu-label','About');aboutToggle.innerHTML='<span class="material-symbols-rounded">info</span>';settingsToggle.after(aboutToggle);const aboutDialog=document.createElement('dialog');aboutDialog.id='aboutDialog';aboutDialog.className='about-dialog';aboutDialog.innerHTML=`<button type="button" class="close" id="closeAbout" aria-label="Close About"><span class="material-symbols-rounded">close</span></button><div class="about-copy"><h2>About</h2><p class="about-product">Custom Minifigs Collector</p><dl class="about-versions"><div><dt>Loaded version</dt><dd>${formatAppVersion(loadedAppVersion)}</dd></div><div><dt>Latest version</dt><dd id="latestAppVersion">Checking…</dd></div></dl><p id="aboutVersionStatus" class="about-version-status" role="status" aria-live="polite"></p><button type="button" id="refreshLatestVersion" class="about-refresh"><span class="material-symbols-rounded">refresh</span><span>Refresh latest version</span></button><p class="about-data-note">Your saved collection data and settings will not be removed.</p></div>`;document.body.append(aboutDialog);const latestAppVersion=$('#latestAppVersion'),aboutVersionStatus=$('#aboutVersionStatus'),refreshLatestVersion=$('#refreshLatestVersion');async function checkLatestAppVersion(){latestAppVersion.textContent='Checking…';aboutVersionStatus.textContent='';try{const url=new URL('./index.html',location.href);url.searchParams.set('_versionCheck',Date.now());const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw Error(`Version check failed (${response.status})`);const html=await response.text(),match=html.match(/app\.js\?v=([^"'&<]+)/);if(!match)throw Error('Latest version could not be identified.');const latest=decodeURIComponent(match[1]);latestAppVersion.textContent=formatAppVersion(latest);aboutVersionStatus.textContent=latest===loadedAppVersion?'You are using the latest version.':'A newer version is available.'}catch(error){latestAppVersion.textContent='Unavailable';aboutVersionStatus.textContent=error.message}}async function forceLatestVersion(){refreshLatestVersion.disabled=true;aboutVersionStatus.textContent='Refreshing application files…';const tasks=[];if('caches'in window)tasks.push(caches.keys().then(keys=>Promise.all(keys.map(key=>caches.delete(key)))));if('serviceWorker'in navigator)tasks.push(navigator.serviceWorker.getRegistrations().then(registrations=>Promise.all(registrations.map(registration=>registration.unregister()))));await Promise.allSettled(tasks);const url=new URL(location.href);url.searchParams.set('_refresh',Date.now());location.replace(url.href)}aboutToggle.onclick=()=>{closeHeaderMenu();aboutDialog.showModal();checkLatestAppVersion()};$('#closeAbout').onclick=()=>aboutDialog.close();refreshLatestVersion.onclick=forceLatestVersion}queueMicrotask(initializeAboutPanel);
const privacyPolicyLink=document.createElement('a');privacyPolicyLink.id='privacyPolicyLink';privacyPolicyLink.href='privacy.html';privacyPolicyLink.setAttribute('aria-label','Privacy Policy');privacyPolicyLink.setAttribute('title','Privacy Policy');privacyPolicyLink.setAttribute('data-menu-label','Privacy Policy');privacyPolicyLink.innerHTML='<span class="privacy-policy-icon" aria-hidden="true"></span>';privacyPolicyLink.addEventListener('click',closeHeaderMenu);$('#theme').before(privacyPolicyLink);const settingsToggle=document.createElement('button');settingsToggle.id='settingsToggle';settingsToggle.type='button';settingsToggle.setAttribute('aria-label','Open Settings');settingsToggle.setAttribute('title','Open Settings');settingsToggle.setAttribute('data-menu-label','Settings');settingsToggle.innerHTML='<span class="settings-menu-icon" aria-hidden="true"></span>';$('.header-actions').append(settingsToggle);const settingsDialog=$('#settingsDialog'),settingsStatus=$('#settingsStatus');function openSettings(){closeHeaderMenu();$('#spreadsheetUrl').value=localStorage.getItem('minifig-spreadsheet-url')||`https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`;settingsStatus.textContent='';settingsDialog.showModal()}settingsToggle.onclick=openSettings;$('#closeSettings').onclick=()=>settingsDialog.close();settingsDialog.addEventListener('click',event=>{if(event.target===settingsDialog)settingsDialog.close()});$('#saveSpreadsheet').onclick=()=>{const value=$('#spreadsheetUrl').value,id=spreadsheetId(value);if(!id){settingsStatus.textContent='Enter a valid Google Spreadsheet URL or spreadsheet ID.';return}SHEET_ID=id;localStorage.setItem('minifig-spreadsheet-id',id);localStorage.setItem('minifig-spreadsheet-url',value);settingsStatus.textContent='Spreadsheet saved. Loading the selected collection…';figures=[];collectionPager.hidden=true;collectionResultKey='';$('#catalogue').replaceChildren();load()};$('#exportSettings').onclick=()=>{const blob=new Blob([JSON.stringify(exportAppSettings(),null,2)],{type:'application/json'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`custom-figures-settings-${new Date().toISOString().slice(0,10)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),0);settingsStatus.textContent='Settings exported.'};$('#importSettings').onclick=()=>$('#settingsFile').click();$('#settingsFile').onchange=async event=>{const file=event.target.files[0];if(!file)return;try{restoreAppSettings(JSON.parse(await file.text()));settingsStatus.textContent='Settings imported. Reloading…';setTimeout(()=>location.reload(),350)}catch(error){settingsStatus.textContent=error.message}finally{event.target.value=''}};
function updateSortMenu(){const labels={name:'Name',brand:'Brand',value:window.collectorCatalogue.source?'Price':'Value',id:'ID'};$('#sortLabel').textContent=labels[sortField];document.querySelectorAll('[data-sort-field]').forEach(button=>button.classList.toggle('active',button.dataset.sortField===sortField));document.querySelectorAll('[data-sort-direction]').forEach(button=>button.classList.toggle('active',button.dataset.sortDirection===sortDirection))}
function saveCatalogueSort(){
  const source=window.collectorCatalogue.source;
  if(source){source.setSort(sortField,sortDirection);return}
  localStorage.setItem('minifig-sort-field',sortField);
  localStorage.setItem('minifig-sort-direction',sortDirection);
}
function closeSortMenu(){$('#sortMenu').hidden=true;$('#sortMenuToggle').setAttribute('aria-expanded','false')}
$('.results-controls').append($('.view-buttons'));
function alignMobileFilter(){const button=$('#filterToggle');button.style.width='';if(window.innerWidth>560)return;const gap=button.getBoundingClientRect().left-$('.search').getBoundingClientRect().left;if(gap>=0&&gap<=30)button.style.width=`${button.getBoundingClientRect().width+gap}px`}
window.addEventListener('resize',alignMobileFilter);new MutationObserver(alignMobileFilter).observe($('#filterCount'),{childList:true,characterData:true,subtree:true});if(document.fonts)document.fonts.ready.then(alignMobileFilter);alignMobileFilter();
$('#sortMenuToggle').onclick=event=>{event.stopPropagation();if(event.target.closest('.sort-icon')){sortDirection=sortDirection==='asc'?'desc':'asc';saveCatalogueSort();updateSortMenu();closeSortMenu();render();return}const open=$('#sortMenu').hidden;$('#sortMenu').hidden=!open;$('#sortMenuToggle').setAttribute('aria-expanded',open)};document.querySelectorAll('[data-sort-field]').forEach(button=>button.onclick=()=>{sortField=button.dataset.sortField;saveCatalogueSort();updateSortMenu();closeSortMenu();render()});document.querySelectorAll('[data-sort-direction]').forEach(button=>button.onclick=()=>{sortDirection=button.dataset.sortDirection;saveCatalogueSort();updateSortMenu();closeSortMenu();render()});document.addEventListener('click',event=>{if(!event.target.closest('.sort-control'))closeSortMenu()});
const mobileHeaderQuery=window.matchMedia('(max-width: 600px)');function setControlTitle(control,label){if(mobileHeaderQuery.matches)control.removeAttribute('title');else control.title=label}
const themeModes=[
  {id:'light',label:'Light Mode',icon:'light_mode'},
  {id:'dark',label:'Dark Mode',icon:'dark_mode'},
  {id:'dark-white-photos',label:'Dark Mode with White Photos',menuLabel:'Dark Mode\nwith White Photos',icon:'contrast'}
];
function nextTheme(current){return themeModes[(themeModes.findIndex(mode=>mode.id===current)+1)%themeModes.length]}
function updateThemeTooltip(theme){
  const next=nextTheme(theme),button=$('#theme'),label='Switch to '+next.label;
  button.setAttribute('aria-label',label);
  button.setAttribute('data-menu-label',next.menuLabel ?? next.label);
  setControlTitle(button,label);
  button.querySelector('.material-symbols-rounded').textContent=next.icon;
}
function setStatsVisible(visible){const label=visible?'Hide Info':'Show Info';$('.stats').hidden=!visible;$('#statsToggle').setAttribute('aria-pressed',visible);$('#statsToggle').setAttribute('aria-label',label);$('#statsToggle').setAttribute('data-menu-label',visible?'Hide info':'Show info');setControlTitle($('#statsToggle'),label);$('#statsToggle').querySelector('.material-symbols-rounded').textContent=visible?'visibility_off':'visibility'}
const collectionControl=document.createElement('div');collectionControl.className='collection-control';collectionControl.innerHTML=`<button id="collectionToggle" type="button" aria-label="Change collection" aria-expanded="false" data-menu-label="Collection: ${escapeHtml(activeCollection)}"><span class="material-symbols-rounded">collections_bookmark</span></button><div id="collectionMenu" class="collection-menu" hidden>${COLLECTIONS.map(name=>`<button type="button" data-collection="${escapeHtml(name)}">${escapeHtml(name)}</button>`).join('')}</div>`;$('#wishlistLink').after(collectionControl);function closeCollectionMenu(){$('#collectionMenu').hidden=true;$('#collectionToggle').setAttribute('aria-expanded','false')}function updateCollectionMenu(){$('#collectionToggle').setAttribute('data-menu-label',`Collection: ${activeCollection}`);document.querySelectorAll('[data-collection]').forEach(button=>button.classList.toggle('active',button.dataset.collection===activeCollection))}function selectCollection(name){if(name===activeCollection)return closeCollectionMenu();saveCollectionColor('minifig-collection-accents',document.documentElement.style.getPropertyValue('--accent').trim()||savedAccent());activeCollection=name;localStorage.setItem('minifig-collection',name);setRecentCustom(savedCustomAccent());applyAccent(savedAccent());document.querySelectorAll('.filters input').forEach(input=>input.checked=false);$('#search').value='';figures=[];$('#catalogue').replaceChildren();$('#empty').hidden=true;$('#resultCount').textContent=`Loading ${name}…`;updateCollectionMenu();closeCollectionMenu();closeHeaderMenu();load()}$('#collectionToggle').onclick=event=>{event.stopPropagation();const open=$('#collectionMenu').hidden;$('#collectionMenu').hidden=!open;$('#collectionToggle').setAttribute('aria-expanded',open)};document.querySelectorAll('[data-collection]').forEach(button=>button.onclick=()=>selectCollection(button.dataset.collection));document.addEventListener('click',event=>{if(!event.target.closest('.collection-control'))closeCollectionMenu()});updateCollectionMenu();
setControlTitle($('#collectionToggle'),'Open Collection');
function rebuildCollectionChoices(){$('#collectionMenu').innerHTML=COLLECTIONS.map(name=>`<button type="button" data-collection="${escapeHtml(name)}">${escapeHtml(name)}</button>`).join('');updateCollectionMenu()}
const googleSection=document.createElement('section');googleSection.className='google-settings';googleSection.innerHTML='<h3>Google account</h3><label for="googleClientId">OAuth Client ID</label><input id="googleClientId" type="text" spellcheck="false" autocomplete="off" placeholder="…apps.googleusercontent.com"><p>Uses your private Google Drive application-data folder to synchronise settings.</p><div class="google-settings-actions"><button type="button" id="saveGoogleClient">Save Client ID</button><button type="button" id="connectGoogle"><span class="material-symbols-rounded">account_circle</span>Connect Google</button><button type="button" id="saveOnline" hidden><span class="material-symbols-rounded">cloud_upload</span>Save online</button><button type="button" id="loadOnline" hidden><span class="material-symbols-rounded">cloud_download</span>Load online</button><button type="button" id="disconnectGoogle">Disconnect</button></div><p id="googleStatus" class="settings-status" role="status" aria-live="polite"></p>';$('.settings-copy section:last-of-type').before(googleSection);const googleStatus=$('#googleStatus');settingsToggle.addEventListener('click',()=>{$('#googleClientId').value=googleClientId();googleStatus.textContent=googleAccessToken?'Connected to Google.':''});$('#saveGoogleClient').onclick=()=>{const id=clean($('#googleClientId').value);if(id&&!id.endsWith('.apps.googleusercontent.com')){googleStatus.textContent='Enter a valid Web OAuth Client ID ending in .apps.googleusercontent.com.';return}localStorage.setItem('minifig-google-client-id',id);googleAccessToken='';googleStatus.textContent='Google Client ID saved.'};$('#connectGoogle').onclick=async()=>{try{await requestGoogleAccess();googleStatus.textContent='Connected to Google.'}catch(error){googleStatus.textContent=error.message}};$('#saveOnline').onclick=async()=>{try{googleStatus.textContent='Saving settings online…';await saveSettingsOnline();googleStatus.textContent='Settings saved securely to Google Drive.'}catch(error){googleStatus.textContent=error.message}};$('#loadOnline').onclick=async()=>{try{googleStatus.textContent='Loading settings from Google Drive…';await loadSettingsOnline();googleStatus.textContent='Online settings loaded. Reloading…';setTimeout(()=>location.reload(),500)}catch(error){googleStatus.textContent=error.message}};$('#disconnectGoogle').onclick=()=>{if(googleAccessToken&&window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(googleAccessToken,()=>{});googleAccessToken='';googleStatus.textContent='Disconnected from Google.'};
const APP_GOOGLE_CLIENT_ID='725550496124-u8ofih3mkl5mcq1r7vp270r6ulk7algb.apps.googleusercontent.com',GOOGLE_SHEETS_SCOPE='https://www.googleapis.com/auth/spreadsheets',SETTINGS_SHEET='_CollectorSettings';let sheetsAccessToken='';localStorage.setItem('minifig-google-client-id',APP_GOOGLE_CLIENT_ID);function requestSheetsAccess(){return new Promise((resolve,reject)=>{if(location.protocol==='file:')return reject(Error('Google sign-in requires the HTTPS website or localhost.'));if(!window.google?.accounts?.oauth2)return reject(Error('Google sign-in is still loading. Please try again.'));const client=google.accounts.oauth2.initTokenClient({client_id:APP_GOOGLE_CLIENT_ID,scope:GOOGLE_SHEETS_SCOPE,callback:response=>{if(response.error)return reject(Error(response.error_description||response.error));sheetsAccessToken=response.access_token;resolve(sheetsAccessToken)},error_callback:error=>reject(Error(error.message||error.type||'Google sign-in failed'))});client.requestAccessToken({prompt:sheetsAccessToken?'':'consent'})})}async function sheetsRequest(url,options={}){const token=sheetsAccessToken||await requestSheetsAccess(),response=await fetch(url,{...options,headers:{Authorization:`Bearer ${token}`,...options.headers}});if(response.status===401){sheetsAccessToken='';throw Error('Google session expired. Sign in again.')}if(!response.ok){let message=`Google Sheets request failed (${response.status})`;try{message=(await response.json()).error?.message||message}catch{}throw Error(message)}return response}googleSection.innerHTML='<h3>Google account</h3><input id="googleClientId" type="hidden"><button id="saveGoogleClient" type="button" hidden></button><p>Sign in to sync settings with your Google account.</p><div class="google-settings-actions"><button type="button" id="connectGoogle"><span class="material-symbols-rounded">account_circle</span>Sign in with Google</button><button type="button" id="saveOnline" hidden><span class="material-symbols-rounded">cloud_upload</span>Save online</button><button type="button" id="loadOnline" hidden><span class="material-symbols-rounded">cloud_download</span>Load online</button><button type="button" id="disconnectGoogle">Sign out</button></div><p id="googleStatus" class="settings-status" role="status" aria-live="polite"></p>';const simpleGoogleStatus=$('#googleStatus');$('#connectGoogle').onclick=async()=>{try{await requestSheetsAccess();simpleGoogleStatus.textContent='Signed in to Google.'}catch(error){simpleGoogleStatus.textContent=error.message}};$('#disconnectGoogle').onclick=()=>{if(sheetsAccessToken&&window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(sheetsAccessToken,()=>{});sheetsAccessToken='';simpleGoogleStatus.textContent='Signed out of Google.'};settingsToggle.addEventListener('click',()=>{simpleGoogleStatus.textContent=sheetsAccessToken?'Signed in to Google.':''});
let workbookSyncTimer=0,workbookSyncPromise=null,workbookSyncQueued=false;
function pendingAccentKey(uid,spreadsheetId){return 'collector-pending-accents-'+uid+'-'+spreadsheetId}
const wishlistAccentScope='\u0000wishlist';
function markAccentPreferenceChanged(){
  const uid=window.collectorFirebaseUser;
  if(!uid||SHEET_ID===DEFAULT_SHEET_ID)return;
  const key=pendingAccentKey(uid,SHEET_ID),pending=storedColorMap(key);
  const scope=usesWishlistAccent()?wishlistAccentScope:activeCollection;
  pending[scope]={accent:savedAccent(),customAccent:savedCustomAccent(),updatedAt:Date.now()};
  localStorage.setItem(key,JSON.stringify(pending));
  queueWorkbookPreferencesSync();
}
async function synchronizeWorkbookPreferences(){
  const context=workbookPreferencesContext();
  const initial=await context.update();
  const sheets=await context.sheets();
  const tabs={...workbookAccentTabs(sheets),[wishlistAccentScope]:'wishlist'};
  const ids=new Set(sheets.map(sheet=>String(sheet.properties.sheetId)));
  const stale=Object.fromEntries(Object.entries(initial.photoFolders).filter(([id])=>!ids.has(id)));
  const key=pendingAccentKey(context.uid,context.spreadsheetId),pending=storedColorMap(key);
  const accents=Object.fromEntries(Object.entries(pending).filter(([name])=>Object.hasOwn(tabs,name)).map(([name,value])=>[tabs[name],value]));
  if(!initial.accents?.wishlist&&!accents.wishlist){
    const accent=localStorage.getItem('wishlist-minifig-collection-accents');
    const customAccent=localStorage.getItem('wishlist-minifig-collection-custom-accents');
    if(accent||customAccent)accents.wishlist={accent:accent||'',customAccent:customAccent||'',updatedAt:0};
  }
  const preferences=Object.keys(stale).length||Object.keys(accents).length
    ?await context.update({stale,accents})
    :initial;
  context.assertCurrent();
  const currentPending=storedColorMap(key);
  const accentMap=storedColorMap('minifig-collection-accents'),customMap=storedColorMap('minifig-collection-custom-accents');
  for(const [name,id] of Object.entries(tabs)){
    if(currentPending[name]?.updatedAt!==pending[name]?.updatedAt)continue;
    const value=preferences.accents[id];
    if(name===wishlistAccentScope){
      if(/^#[a-f0-9]{6}$/i.test(value?.accent))localStorage.setItem('wishlist-minifig-collection-accents',value.accent);
      if(/^#[a-f0-9]{6}$/i.test(value?.customAccent))localStorage.setItem('wishlist-minifig-collection-custom-accents',value.customAccent);
    }else{
      if(/^#[a-f0-9]{6}$/i.test(value?.accent))accentMap[name]=value.accent;
      if(/^#[a-f0-9]{6}$/i.test(value?.customAccent))customMap[name]=value.customAccent;
    }
    delete currentPending[name];
  }
  localStorage.setItem(key,JSON.stringify(currentPending));
  localStorage.setItem('minifig-collection-accents',JSON.stringify(accentMap));
  localStorage.setItem('minifig-collection-custom-accents',JSON.stringify(customMap));
  setRecentCustom(savedCustomAccent());
  applyAccent(savedAccent());
}
function queueWorkbookPreferencesSync(){
  if(SECRET_DEMO_MODE||!window.collectorFirebaseUser||!sheetsAccessToken||SHEET_ID===DEFAULT_SHEET_ID)return;
  clearTimeout(workbookSyncTimer);
  workbookSyncTimer=setTimeout(()=>{
    if(workbookSyncPromise){workbookSyncQueued=true;return}
    workbookSyncPromise=synchronizeWorkbookPreferences().catch(error=>console.warn('Could not sync collection settings.',error)).finally(()=>{
      workbookSyncPromise=null;
      if(workbookSyncQueued){workbookSyncQueued=false;queueWorkbookPreferencesSync()}
    });
  },250);
}
window.addEventListener('collector-google-auth',()=>queueMicrotask(queueWorkbookPreferencesSync));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')queueWorkbookPreferencesSync()});
window.addEventListener('online',queueWorkbookPreferencesSync);
settingsToggle.addEventListener('click',()=>{$('#collectionNames').value=COLLECTIONS.join('\n')});$('#saveCollections').onclick=()=>{const names=[...new Set($('#collectionNames').value.split(/[\n,;]+/).map(clean).filter(name=>name&&!isReservedCatalogueTab(name)))];if(!names.length){settingsStatus.textContent='Enter at least one collection sheet name.';return}COLLECTIONS=names;localStorage.setItem('minifig-collections',JSON.stringify(COLLECTIONS));rebuildCollectionChoices();const changed=!COLLECTIONS.includes(activeCollection);if(changed){activeCollection=COLLECTIONS[0];localStorage.setItem('minifig-collection',activeCollection);figures=[];$('#catalogue').replaceChildren();load()}settingsStatus.textContent=`Saved ${COLLECTIONS.length} collection${COLLECTIONS.length===1?'':'s'}.`};document.addEventListener('click',event=>{const button=event.target.closest('#collectionMenu [data-collection]');if(button)selectCollection(button.dataset.collection)});
function forgetGoogleUser(){localStorage.removeItem('minifig-google-user-id');if(typeof applyDeviceTheme==='function')applyDeviceTheme()}$('#disconnectGoogle').hidden=true;function updateGoogleAuthControl(){const button=$('#connectGoogle'),signedIn=!!sheetsAccessToken;button.innerHTML=`<span class="material-symbols-rounded">${signedIn?'logout':'account_circle'}</span>${signedIn?'Sign out':'Sign in with Google'}`;button.setAttribute('aria-pressed',signedIn)}updateGoogleAuthControl();$('#connectGoogle').onclick=async()=>{if(sheetsAccessToken){if(window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(sheetsAccessToken,()=>{});sheetsAccessToken='';forgetGoogleUser();simpleGoogleStatus.textContent='Signed out of Google.';updateGoogleAuthControl();return}try{await requestSheetsAccess();simpleGoogleStatus.textContent='Signed in to Google.'}catch(error){simpleGoogleStatus.textContent=error.message}updateGoogleAuthControl()};settingsToggle.addEventListener('click',updateGoogleAuthControl);
const GOOGLE_PICKER_API_KEY='AIzaSyD7WFKUmvtU64IrnzMRNbzzz5p6kPQ2DYU',GOOGLE_CLOUD_PROJECT_NUMBER='725550496124',GOOGLE_DRIVE_FILE_SCOPE='https://www.googleapis.com/auth/drive.file',GOOGLE_DRIVE_READONLY_SCOPE='https://www.googleapis.com/auth/drive.readonly',GOOGLE_IDENTITY_SCOPE='openid';async function rememberGoogleUser(token){try{const response=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:`Bearer ${token}`}});if(!response.ok)return;const profile=await response.json();if(profile.sub){localStorage.setItem('minifig-google-user-id',profile.sub);if(typeof applyDeviceTheme==='function')applyDeviceTheme()}}catch(error){console.warn('Could not identify the signed-in Google profile',error)}}requestSheetsAccess=()=>new Promise((resolve,reject)=>{if(location.protocol==='file:')return reject(Error('Google sign-in requires the HTTPS website or localhost.'));if(!window.google?.accounts?.oauth2)return reject(Error('Google sign-in is still loading. Please try again.'));const client=google.accounts.oauth2.initTokenClient({client_id:APP_GOOGLE_CLIENT_ID,scope:`${GOOGLE_DRIVE_FILE_SCOPE} ${GOOGLE_DRIVE_READONLY_SCOPE} ${GOOGLE_SHEETS_SCOPE} ${GOOGLE_IDENTITY_SCOPE}`,include_granted_scopes:true,callback:async response=>{if(response.error)return reject(Error(response.error_description||response.error));sheetsAccessToken=response.access_token;await rememberGoogleUser(sheetsAccessToken);resolve(sheetsAccessToken)},error_callback:error=>reject(Error(error.message||error.type||'Google sign-in failed'))});client.requestAccessToken({prompt:sheetsAccessToken?'':'select_account'})});function waitForGoogleApi(){return new Promise((resolve,reject)=>{let attempts=0;const check=()=>{if(window.gapi)return resolve();if(++attempts>50)return reject(Error('Google Picker could not load. Please refresh and try again.'));setTimeout(check,100)};check()})}async function loadPickerLibrary(){await waitForGoogleApi();if(window.google?.picker)return;await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Google Picker took too long to load.')),10000);gapi.load('picker',{callback:()=>{clearTimeout(timer);resolve()},onerror:()=>{clearTimeout(timer);reject(Error('Google Picker could not load.'))}})})}async function chooseGoogleSpreadsheet(){if(!sheetsAccessToken)await requestSheetsAccess();await loadPickerLibrary();return new Promise((resolve,reject)=>{const view=new google.picker.DocsView(google.picker.ViewId.SPREADSHEETS);view.setMode(google.picker.DocsViewMode.LIST);const picker=new google.picker.PickerBuilder().addView(view).enableFeature(google.picker.Feature.NAV_HIDDEN).setOAuthToken(sheetsAccessToken).setDeveloperKey(GOOGLE_PICKER_API_KEY).setAppId(GOOGLE_CLOUD_PROJECT_NUMBER).setOrigin(location.origin).setTitle('Choose collection spreadsheet').setCallback(data=>{if(data.action===google.picker.Action.PICKED){const document=data[google.picker.Response.DOCUMENTS][0],id=document[google.picker.Document.ID];resolve({id,name:document[google.picker.Document.NAME]})}else if(data.action===google.picker.Action.CANCEL)resolve(null)}).build();picker.setVisible(true)})}const chooseSpreadsheetButton=document.createElement('button');chooseSpreadsheetButton.id='chooseSpreadsheet';chooseSpreadsheetButton.type='button';chooseSpreadsheetButton.innerHTML='<span class="material-symbols-rounded">table_view</span>Choose spreadsheet';$('#saveSpreadsheet').after(chooseSpreadsheetButton);chooseSpreadsheetButton.onclick=async()=>{try{settingsStatus.textContent='Opening Google Drive…';const chosen=await chooseGoogleSpreadsheet();if(!chosen){settingsStatus.textContent='Spreadsheet selection cancelled.';return}SHEET_ID=chosen.id;const url=`https://docs.google.com/spreadsheets/d/${chosen.id}/edit`;$('#spreadsheetUrl').value=url;localStorage.setItem('minifig-spreadsheet-id',chosen.id);localStorage.setItem('minifig-spreadsheet-url',url);settingsStatus.textContent=`Using “${chosen.name}”. Loading ${activeCollection}…`;figures=[];$('#catalogue').replaceChildren();load();updateGoogleAuthControl()}catch(error){settingsStatus.textContent=error.message}};
chooseSpreadsheetButton.onclick=async()=>{settingsStatus.textContent='Opening Google Drive…';settingsDialog.close();try{const chosen=await chooseGoogleSpreadsheet();if(!chosen){settingsStatus.textContent='Spreadsheet selection cancelled.';return}SHEET_ID=chosen.id;const url=`https://docs.google.com/spreadsheets/d/${chosen.id}/edit`;$('#spreadsheetUrl').value=url;localStorage.setItem('minifig-spreadsheet-id',chosen.id);localStorage.setItem('minifig-spreadsheet-url',url);settingsStatus.textContent=`Using “${chosen.name}”. Loading ${activeCollection}…`;figures=[];$('#catalogue').replaceChildren();load();updateGoogleAuthControl()}catch(error){settingsStatus.textContent=error.message}finally{setTimeout(()=>{if(!settingsDialog.open)settingsDialog.showModal()},150)}};
const mobileMenuToggle=document.createElement('button');mobileMenuToggle.id='mobileMenuToggle';mobileMenuToggle.className='mobile-menu-toggle';mobileMenuToggle.type='button';mobileMenuToggle.setAttribute('aria-label','Open menu');mobileMenuToggle.setAttribute('aria-expanded','false');mobileMenuToggle.innerHTML='<span class="material-symbols-rounded">menu</span>';$('.topbar').insertBefore(mobileMenuToggle,$('.header-actions'));function closeHeaderMenu(){$('.topbar').classList.remove('menu-open');mobileMenuToggle.setAttribute('aria-expanded','false');mobileMenuToggle.setAttribute('aria-label','Open menu');mobileMenuToggle.querySelector('.material-symbols-rounded').textContent='menu';closeCollectionMenu()}mobileMenuToggle.onclick=event=>{event.stopPropagation();const open=$('.topbar').classList.toggle('menu-open');mobileMenuToggle.setAttribute('aria-expanded',open);mobileMenuToggle.setAttribute('aria-label',open?'Close menu':'Open menu');mobileMenuToggle.querySelector('.material-symbols-rounded').textContent=open?'close':'menu'};document.addEventListener('click',event=>{if(!event.target.closest('.topbar'))closeHeaderMenu()});document.addEventListener('keydown',event=>{if(event.key==='Escape')closeHeaderMenu()});$('#statsToggle').addEventListener('click',closeHeaderMenu);$('#theme').addEventListener('click',closeHeaderMenu);$('#wishlistLink').addEventListener('click',closeHeaderMenu);
const savedStatsVisibility=sessionStorage.getItem('minifig-stats-visible');const sessionStatsVisible=savedStatsVisibility===null||savedStatsVisibility==='true';setStatsVisible(sessionStatsVisible);$('#statsToggle').onclick=()=>{const visible=$('.stats').hidden;setStatsVisible(visible);sessionStorage.setItem('minifig-stats-visible',visible)};
$('#exportSettings').onclick=saveAppSettingsFile;
$('#settingsFile').onchange=async event=>{const file=event.target.files[0];if(!file)return;try{if(!file.size)throw Error('The selected backup is empty. Export a new settings file and try again.');const text=(await file.text()).trim();if(!text)throw Error('The selected backup is empty. Export a new settings file and try again.');let data;try{data=JSON.parse(text)}catch{throw Error('The selected backup is incomplete or is not valid JSON. Export it again and retry.')}restoreAppSettings(data);settingsStatus.textContent='Settings imported. Reloading…';setTimeout(()=>location.reload(),350)}catch(error){settingsStatus.textContent=error.message}finally{event.target.value=''}};
const localBackupSection=$('#exportSettings')?.closest('section');if(localBackupSection)localBackupSection.remove();$('#saveOnline').innerHTML='<span class="material-symbols-rounded">cloud_upload</span>Backup';$('#loadOnline').innerHTML='<span class="material-symbols-rounded">cloud_download</span>Restore';
$('.filter-collection h3').textContent='Catalogue';
function applyDeviceTheme(){
  const theme=window.collectorTheme.read();
  document.body.classList.toggle('dark',window.collectorTheme.isDark(theme));
  document.body.classList.toggle('dark-white-photos',theme==='dark-white-photos');
  updateThemeTooltip(theme);
  applyPlaceholderPreference();
}
$('#theme').onclick=()=>{
  const theme=window.collectorTheme;
  theme.save(nextTheme(theme.read()).id);
  applyDeviceTheme();
};
mobileHeaderQuery.addEventListener('change',()=>{applyDeviceTheme();setStatsVisible(!$('.stats').hidden);setControlTitle($('#collectionToggle'),'Open Collection')});
const catalogueSearch=$('#search');catalogueSearch.enterKeyHint='search';catalogueSearch.addEventListener('input',()=>render());const dismissCatalogueSearchKeyboard=()=>{catalogueSearch.blur();if(navigator.virtualKeyboard?.hide)navigator.virtualKeyboard.hide();$('#filterToggle').focus({preventScroll:true});setTimeout(()=>{if(document.activeElement===catalogueSearch)$('#filterToggle').focus({preventScroll:true});if(navigator.virtualKeyboard?.hide)navigator.virtualKeyboard.hide()},50)};catalogueSearch.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();dismissCatalogueSearchKeyboard()}},true);catalogueSearch.addEventListener('search',dismissCatalogueSearchKeyboard,true);$('#filterToggle').onclick=()=>{const open=$('#filters').classList.toggle('open');$('#filterToggle').classList.toggle('active',open);$('#filterToggle').setAttribute('aria-expanded',open)};$('#clearFilters').onclick=clearFilters;$('#resetEmpty').onclick=clearFilters;$('#gridView').onclick=selectCatalogueGrid;$('#listView').onclick=()=>setView('list');$('#closeDetail').onclick=()=>$('#detail').close();$('#detail').addEventListener('click',e=>{if(e.target===$('#detail'))$('#detail').close()});applyDeviceTheme();updateSortMenu();setView(localStorage.getItem('minifig-view')||'grid');load();
document.querySelectorAll('[data-stat-filter]').forEach(button=>button.addEventListener('click',()=>{const state=button.dataset.statFilter;if(state==='all')return clearFilters();document.querySelectorAll('.state-filter').forEach(input=>{input.checked=input.value===state});render()}));
document.querySelectorAll('[data-stat-search]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('.filters input').forEach(input=>input.checked=false);const search=$('#search');search.value=button.dataset.statSearch;search.dispatchEvent(new Event('input',{bubbles:true}))}));
const spreadsheetPickerButtons=[...document.querySelectorAll('#chooseSpreadsheet')];if(spreadsheetPickerButtons.length>1){const pickerIconButton=spreadsheetPickerButtons[0],generatedPickerButton=spreadsheetPickerButtons[spreadsheetPickerButtons.length-1];pickerIconButton.onclick=generatedPickerButton.onclick;generatedPickerButton.remove()}
const openSpreadsheetButton=$('#chooseSpreadsheet'),spreadsheetAccessInput=$('#spreadsheetUrl'),spreadsheetAccessSection=openSpreadsheetButton.closest('section');spreadsheetAccessInput.type='hidden';spreadsheetAccessSection.hidden=true;openSpreadsheetButton.setAttribute('aria-label','Open Spreadsheet');openSpreadsheetButton.title='Open Spreadsheet';function updateOpenSpreadsheetButton(){const activeSpreadsheetId=spreadsheetId(localStorage.getItem('minifig-spreadsheet-id')||SHEET_ID||''),canOpen=Boolean(window.collectorFirebaseUser&&activeSpreadsheetId&&activeSpreadsheetId!==DEFAULT_SHEET_ID);openSpreadsheetButton.disabled=!canOpen;openSpreadsheetButton.dataset.spreadsheetId=canOpen?activeSpreadsheetId:''}openSpreadsheetButton.onclick=()=>{const activeSpreadsheetId=openSpreadsheetButton.dataset.spreadsheetId;if(!activeSpreadsheetId)return;window.open(`https://docs.google.com/spreadsheets/d/${activeSpreadsheetId}/edit`,'_blank','noopener')};settingsToggle.addEventListener('click',()=>queueMicrotask(updateOpenSpreadsheetButton));window.addEventListener('collector-google-auth',updateOpenSpreadsheetButton);window.addEventListener('collector-onboarding-complete',updateOpenSpreadsheetButton);updateOpenSpreadsheetButton();
const applySettingsButton=$('#applySettings'),spreadsheetSettingsInput=$('#spreadsheetUrl'),collectionSettingsInput=$('#collectionNames');let editableSettingsBaseline={spreadsheet:'',collections:''};const editableSettings=()=>({spreadsheet:spreadsheetSettingsInput.value,collections:collectionSettingsInput.value});const updateApplySettingsState=()=>{const current=editableSettings();applySettingsButton.disabled=current.spreadsheet===editableSettingsBaseline.spreadsheet&&current.collections===editableSettingsBaseline.collections};settingsToggle.addEventListener('click',()=>queueMicrotask(()=>{editableSettingsBaseline=editableSettings();updateApplySettingsState()}));[spreadsheetSettingsInput,collectionSettingsInput].forEach(input=>input.addEventListener('input',updateApplySettingsState));applySettingsButton.addEventListener('click',()=>{const spreadsheetValue=spreadsheetSettingsInput.value.trim(),spreadsheetIsValid=/\/spreadsheets\/d\/[a-zA-Z0-9_-]+/.test(spreadsheetValue)||/^[a-zA-Z0-9_-]{20,}$/.test(spreadsheetValue),collectionNames=collectionSettingsInput.value.split(/[\n,;]+/).map(clean).filter(Boolean);if(!spreadsheetIsValid){settingsStatus.textContent='Enter a valid Google Spreadsheet URL or ID.';return}if(!collectionNames.length){settingsStatus.textContent='Enter at least one collection sheet name.';return}$('#saveSpreadsheet').click();$('#saveCollections').click();editableSettingsBaseline=editableSettings();updateApplySettingsState();settingsStatus.textContent='Settings applied. Changes will synchronise automatically.'})

const addFigureDialog=$('#addFigureDialog'),addFigureForm=$('#addFigureForm'),addFigureStatus=$('#addFigureStatus'),addFigureButton=$('#addFigure'),searchControl=$('.search');let addFigureAlreadySaved=false;
const secretSearchTooltip=$('.search-secret-tooltip'),clearSecretSearchHover=()=>secretSearchTooltip.querySelectorAll('.is-pointer-over').forEach(item=>item.classList.remove('is-pointer-over'));secretSearchTooltip.addEventListener('pointermove',event=>{clearSecretSearchHover();event.target.closest('[data-secret-search]')?.classList.add('is-pointer-over')});secretSearchTooltip.addEventListener('pointerleave',clearSecretSearchHover);secretSearchTooltip.addEventListener('click',event=>{const option=event.target.closest('[data-secret-search]');if(document.body.classList.contains("wishlist-source")||!option||!option.getClientRects().length)return;event.preventDefault();event.stopPropagation();const search=$('#search');search.value=option.dataset.secretSearch;search.dispatchEvent(new Event('input',{bubbles:true}));search.focus()});
const quickSearch=document.createElement('div');
quickSearch.id='quickSearch';
quickSearch.className='quick-search';
quickSearch.innerHTML='<input type="search" aria-label="Quick search"><button type="button" aria-label="Open quick search" title="Quick search" aria-expanded="false"><span class="material-symbols-rounded" aria-hidden="true">search</span></button>';
document.body.append(quickSearch);
const quickSearchInput=quickSearch.querySelector('input'),quickSearchButton=quickSearch.querySelector('button');
const searchTopbar=$('.topbar');
let activeSearchControl,activeSearchInput,activeSearchObserver,searchControlVisible=true;
function setQuickSearchOpen(open){
  quickSearch.classList.toggle('is-open',open);
  quickSearchButton.firstElementChild.textContent = open && quickSearch.classList.contains('in-selection') ? 'close' : 'search';
  quickSearchButton.setAttribute('aria-expanded',String(open));
  quickSearchButton.setAttribute('aria-label',open?'Close quick search':'Open quick search');
  if(open){
    quickSearchInput.value=activeSearchInput.value;
    requestAnimationFrame(()=>quickSearchInput.focus());
  }
}
function submitQuickSearch(){
  if(!activeSearchInput)return;
  activeSearchInput.value=quickSearchInput.value;
  activeSearchInput.dispatchEvent(new Event('input',{bubbles:true}));
}
function finishQuickSearch(){
  submitQuickSearch();
  quickSearchInput.blur();
  if(navigator.virtualKeyboard?.hide)navigator.virtualKeyboard.hide();
  quickSearchButton.focus({preventScroll:true});
  setQuickSearchOpen(false);
}
quickSearchButton.onclick=()=>{
  if(quickSearch.classList.contains('is-open'))finishQuickSearch();
  else if(activeSearchInput && (!searchControlVisible || quickSearch.classList.contains('in-selection')))setQuickSearchOpen(true);
};
quickSearchInput.enterKeyHint='search';
quickSearchInput.addEventListener('input',submitQuickSearch);
quickSearchInput.addEventListener('keydown',event=>{
  if(event.key==='Enter'){event.preventDefault();finishQuickSearch()}
  else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setQuickSearchOpen(false);quickSearchButton.focus()}
});
quickSearchInput.addEventListener('search',finishQuickSearch);
document.addEventListener('pointerdown',event=>{
  if(quickSearch.classList.contains('is-open')&&!event.target.closest('#quickSearch'))setQuickSearchOpen(false);
});
function updateFloatingSearch(visible){
  searchControlVisible=visible;
  const floating=!!activeSearchInput&&!visible;
  addFigureButton.classList.toggle('is-floating',activeSearchControl===searchControl&&floating);
  if(!floating && !quickSearch.classList.contains('in-selection')){
    const hadFocus=quickSearch.contains(document.activeElement);
    setQuickSearchOpen(false);
    if(hadFocus)activeSearchInput?.focus({preventScroll:true});
  }
  quickSearch.classList.toggle('is-visible',floating);
}
function observeActiveSearch(){
  const target=searchControl;
  const input=target?.querySelector('input[type="search"]');
  const top=Math.max(0,Math.ceil(searchTopbar.getBoundingClientRect().bottom));
  quickSearch.style.setProperty('--quick-search-top',(top+10)+'px');
  activeSearchObserver?.disconnect();
  activeSearchObserver=undefined;
  if(target!==activeSearchControl)setQuickSearchOpen(false);
  activeSearchControl=target;
  activeSearchInput=input;
  if(!input){updateFloatingSearch(true);return}
  quickSearchInput.placeholder=input.placeholder;
  const bounds=target.getBoundingClientRect();
  updateFloatingSearch(bounds.bottom>top&&bounds.top<window.innerHeight);
  const observer=new IntersectionObserver(([entry])=>{
    if(activeSearchObserver===observer)updateFloatingSearch(entry.isIntersecting&&entry.intersectionRect.height>0);
  },{rootMargin:'-'+top+'px 0px 0px 0px'});
  activeSearchObserver=observer;
  observer.observe(target);
}
const currencySelect=$('#newFigureCurrency');currencySelect.classList.add('custom-select-native');const currencyControl=document.createElement('div');currencyControl.className='custom-currency-control';currencyControl.innerHTML='<button type="button" class="custom-currency-toggle" aria-label="Currency" aria-expanded="false"><span class="custom-currency-label"></span><span class="material-symbols-rounded select-arrow" aria-hidden="true">expand_more</span></button><div class="custom-currency-menu" role="menu" hidden></div>';currencySelect.after(currencyControl);const currencyToggle=currencyControl.querySelector('.custom-currency-toggle'),currencyLabel=currencyControl.querySelector('.custom-currency-label'),currencyMenu=currencyControl.querySelector('.custom-currency-menu');currencyMenu.innerHTML=[...currencySelect.options].map(option=>`<button type="button" role="menuitem" data-currency="${escapeHtml(option.value)}">${escapeHtml(option.textContent)}</button>`).join('');function syncCurrencyControl(){const selected=currencySelect.selectedOptions[0];currencyLabel.textContent=selected?.textContent||currencySelect.value;currencyMenu.querySelectorAll('[data-currency]').forEach(button=>button.classList.toggle('selected',button.dataset.currency===currencySelect.value))}function closeCurrencyMenu(){currencyMenu.hidden=true;currencyToggle.setAttribute('aria-expanded','false')}currencyToggle.onclick=event=>{event.stopPropagation();const open=currencyMenu.hidden;currencyMenu.hidden=!open;currencyToggle.setAttribute('aria-expanded',String(open))};currencyMenu.addEventListener('click',event=>{const option=event.target.closest('[data-currency]');if(!option)return;currencySelect.value=option.dataset.currency;currencySelect.dispatchEvent(new Event('change',{bubbles:true}));syncCurrencyControl();closeCurrencyMenu()});document.addEventListener('click',event=>{if(!event.target.closest('.custom-currency-control'))closeCurrencyMenu()});document.addEventListener('keydown',event=>{if(event.key==='Escape')closeCurrencyMenu()});syncCurrencyControl();
const brandInput=$('#newFigureBrand'),brandSuggestions=$('#brandSuggestions'),brandSuggestionChoices=$('#brandSuggestionChoices'),brandSuggestionsToggle=$('#brandSuggestionsToggle');
brandSuggestionChoices.classList.add('suggestion-choices');
const conditionField=document.createElement('label');conditionField.innerHTML='Condition<span class="brand-picker-field"><input id="newFigureCondition" name="condition" value="New" required autocomplete="off" aria-controls="conditionSuggestions"><button type="button" id="conditionSuggestionsToggle" aria-label="Show conditions" title="Show conditions" aria-expanded="false"><span class="material-symbols-rounded" aria-hidden="true">expand_more</span></button></span>';
const conditionSuggestions=document.createElement('div');conditionSuggestions.id='conditionSuggestions';conditionSuggestions.className='brand-suggestions';conditionSuggestions.role='listbox';conditionSuggestions.ariaLabel='Available conditions';conditionSuggestions.hidden=true;conditionSuggestions.innerHTML='<strong>Condition</strong><button type="button" id="conditionSuggestionsClose" class="brand-suggestions-close" aria-label="Close condition suggestions"><span class="material-symbols-rounded" aria-hidden="true">close</span></button><div id="conditionSuggestionChoices" class="suggestion-choices"></div>';
const brandConditionRow=document.createElement('div'),brandField=brandInput.closest('label');brandConditionRow.className='add-figure-pair';brandField.before(brandConditionRow);brandConditionRow.append(brandField,conditionField);brandSuggestions.after(conditionSuggestions);
const conditionInput=$('#newFigureCondition'),conditionSuggestionChoices=$('#conditionSuggestionChoices'),conditionSuggestionsToggle=$('#conditionSuggestionsToggle');
function closeBrandSuggestions({refocus=false}={}){brandSuggestions.hidden=true;brandSuggestionsToggle.setAttribute('aria-expanded','false');if(refocus)brandInput.focus({preventScroll:true})}
function closeConditionSuggestions({refocus=false}={}){conditionSuggestions.hidden=true;conditionSuggestionsToggle.setAttribute('aria-expanded','false');if(refocus)conditionInput.focus({preventScroll:true})}
function openBrandSuggestions(){if(!brandSuggestionChoices.childElementCount)return;closeConditionSuggestions();brandInput.blur();brandSuggestions.hidden=false;brandSuggestionsToggle.setAttribute('aria-expanded','true')}
function openConditionSuggestions(){updateConditionSuggestions();closeBrandSuggestions();conditionInput.blur();conditionSuggestions.hidden=false;conditionSuggestionsToggle.setAttribute('aria-expanded','true')}
function closeAddFigure(){if(!$('#submitAddFigure').disabled){closeBrandSuggestions();closeConditionSuggestions();addFigureDialog.close()}}
function updateBrandSuggestions(){const brands=[...new Map(figures.map(figure=>clean(figure.brand)).filter(Boolean).map(brand=>[brand.toLowerCase(),brand])).values()].sort((a,b)=>a.localeCompare(b));brandSuggestionChoices.replaceChildren(...brands.map(brand=>{const button=document.createElement('button');button.type='button';button.role='option';button.dataset.brandSuggestion=brand;button.textContent=brand;return button}));brandSuggestionsToggle.hidden=!brands.length}
function updateConditionSuggestions(){const standard=['New','Used','B-Grade'],used=figures.map(figure=>column(figure.raw||{},['condition','status'])||clean(figure.condition)).filter(Boolean),conditions=[...new Map([...standard,...used].map(condition=>[condition.toLowerCase(),condition])).values()];const standardKeys=new Set(standard.map(condition=>condition.toLowerCase()));conditions.sort((a,b)=>{const aStandard=standardKeys.has(a.toLowerCase()),bStandard=standardKeys.has(b.toLowerCase());return aStandard!==bStandard?(aStandard?-1:1):a.localeCompare(b)});const buttons=conditions.map(condition=>{const button=document.createElement('button');button.type='button';button.role='option';button.dataset.conditionSuggestion=condition;button.textContent=condition;return button}),add=document.createElement('button');add.type='button';add.dataset.newCondition='true';add.className='add-new-suggestion';add.textContent='+ Add new…';conditionSuggestionChoices.replaceChildren(...buttons,add)}
function openAddFigure(){addFigureAlreadySaved=false;addFigureForm.reset();conditionInput.value='New';updateBrandSuggestions();updateConditionSuggestions();closeBrandSuggestions();closeConditionSuggestions();$('#newFigureCurrency').value=localStorage.getItem('minifig-total-currency')||'EUR';syncCurrencyControl();closeCurrencyMenu();$('#addFigureCollection').textContent=activeCollection;addFigureStatus.textContent='';addFigureDialog.showModal();$('#newFigureName').focus()}
brandSuggestionsToggle.onclick=event=>{event.stopPropagation();brandSuggestions.hidden?openBrandSuggestions():closeBrandSuggestions({refocus:true})};
brandInput.ondblclick=event=>{if(!window.matchMedia('(min-width: 601px)').matches)return;event.preventDefault();openBrandSuggestions()};
$('#brandSuggestionsClose').onclick=()=>closeBrandSuggestions({refocus:true});
brandSuggestionChoices.onclick=event=>{const option=event.target.closest('[data-brand-suggestion]');if(!option)return;brandInput.value=option.dataset.brandSuggestion;closeBrandSuggestions({refocus:true})};
conditionSuggestionsToggle.onclick=event=>{event.stopPropagation();conditionSuggestions.hidden?openConditionSuggestions():closeConditionSuggestions({refocus:true})};
conditionInput.ondblclick=event=>{if(!window.matchMedia('(min-width: 601px)').matches)return;event.preventDefault();openConditionSuggestions()};
$('#conditionSuggestionsClose').onclick=()=>closeConditionSuggestions({refocus:true});
conditionSuggestionChoices.onclick=event=>{const option=event.target.closest('[data-condition-suggestion]');if(option){conditionInput.value=option.dataset.conditionSuggestion;closeConditionSuggestions({refocus:true});return}if(event.target.closest('[data-new-condition]')){conditionInput.value='';closeConditionSuggestions({refocus:true})}};
addFigureDialog.addEventListener('focusin',event=>{
  if(!window.matchMedia('(max-width: 600px)').matches)return;
  if(!brandSuggestions.hidden&&event.target!==brandInput&&event.target!==brandSuggestionsToggle&&!brandSuggestions.contains(event.target))closeBrandSuggestions();
  if(!conditionSuggestions.hidden&&event.target!==conditionInput&&event.target!==conditionSuggestionsToggle&&!conditionSuggestions.contains(event.target))closeConditionSuggestions();
});
addFigureButton.onclick=openAddFigure;$('#closeAddFigure').onclick=closeAddFigure;$('#cancelAddFigure').onclick=closeAddFigure;
addFigureDialog.addEventListener('click',event=>{if(event.target===addFigureDialog)closeAddFigure()});
observeActiveSearch();
window.addEventListener('collector-wishlist-route',observeActiveSearch);
new ResizeObserver(observeActiveSearch).observe(searchTopbar);
function normalizedHeader(value){const header=clean(value);return header==='#'?'id':header.toLowerCase().replace(/[^a-z0-9]/g,'')}
function headerIndex(headers,names){return headers.findIndex(header=>names.includes(normalizedHeader(header)))}
function sheetColumn(index){let label='';for(let number=index+1;number;number=Math.floor((number-1)/26))label=String.fromCharCode(65+(number-1)%26)+label;return label}
function comparableFigureId(value){return clean(value).replace(/^#/,'').toLowerCase()}
async function resolveFigureSheetRow(figure,{withHeaders=false}={}){
  if(!figure)throw Error('No minifig was selected.');
  const collection=figure.sheetCollection||activeCollection,spreadsheetId=SHEET_ID,user=window.collectorFirebaseUser;
  if(collection!==activeCollection||figure.photoUploadSpreadsheet&&figure.photoUploadSpreadsheet!==spreadsheetId)throw Error(`The collection changed while this minifig was open. Reload ${collection} and try again.`);
  const escapedCollection=collection.replace(/'/g,"''"),range=encodeURIComponent(`'${escapedCollection}'!A:ZZ`),response=await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?majorDimension=ROWS`),values=(await response.json()).values||[],headers=values[0]||[],idIndex=headerIndex(headers,['id','number','setnumber','figureid']);
  if(idIndex<0)throw Error(`The ${collection} sheet is missing an ID column.`);
  const figureId=figureNumber(figure),expectedId=comparableFigureId(figureId),matches=[];
  values.slice(1).forEach((row,index)=>{if(comparableFigureId(row[idIndex])===expectedId)matches.push(index+2)});
  if(!expectedId||matches.length!==1)throw Error(matches.length>1?`ID #${figureId} appears more than once in ${collection}. The change was stopped to protect your data.`:`ID #${figureId} could not be found in ${collection}. Reload the collection and try again.`);
  if(spreadsheetId!==SHEET_ID||collection!==activeCollection||user!==window.collectorFirebaseUser)throw Error('The catalogue changed. Reload the collection and try again.');
  figure.sheetRow=matches[0];figure.sheetCollection=collection;
  return withHeaders?{row:matches[0],headers,spreadsheetId,escapedCollection}:matches[0]
}
function nextSequentialFigureId(rows,idIndex,hidden=false){const direction=hidden?-1:1,usedIds=new Set(rows.slice(1).map(row=>Number(clean(row[idIndex]).replace(/^#/,''))).filter(id=>Number.isSafeInteger(id)&&id*direction>0));let nextId=direction;while(usedIds.has(nextId))nextId+=direction;if(!Number.isSafeInteger(nextId))throw Error('No safe minifig ID is available.');return nextId}
function lastFigureSheetRow(rows,idIndex){let lastRow=1;rows.slice(1).forEach((row,index)=>{if(comparableFigureId(row[idIndex]))lastRow=index+2});return lastRow}
function loadImageFile(file){return new Promise((resolve,reject)=>{const image=new Image(),url=URL.createObjectURL(file);image.onload=()=>{URL.revokeObjectURL(url);resolve(image)};image.onerror=()=>{URL.revokeObjectURL(url);reject(Error('The selected photo could not be read.'))};image.src=url})}
async function photoAsPng(file){if(!file?.type.startsWith('image/'))throw Error('Choose a PNG, JPEG, or WebP image.');const image=await loadImageFile(file),canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;if(!canvas.width||!canvas.height)throw Error('The selected photo has no usable image data.');canvas.getContext('2d').drawImage(image,0,0);return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('The selected photo could not be converted to PNG.')),'image/png'))}
const PHOTO_FOLDER_REGISTRY_SHEET='_CollectorPhotoFolders';
let photoFolderDialogResolve=null;
function driveFolderId(value){const text=clean(value),match=text.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/);return match?.[1]||(/^[a-zA-Z0-9_-]{10,}$/.test(text)?text:'')}
function workbookTabs(sheets){
  return Object.fromEntries(sheets.map(sheet=>sheet.properties)
    .filter(({title,hidden,sheetType})=>!hidden&&sheetType==='GRID'&&!title.startsWith('_'))
    .map(({title,sheetId})=>[title,String(sheetId)]));
}
function workbookAccentTabs(sheets){
  const tabs=workbookTabs(sheets);
  return canReadBricksetCollection()&&!Object.hasOwn(tabs,'Brickset')?{...tabs,Brickset:'brickset'}:tabs;
}
function workbookPreferencesContext(){
  const spreadsheetId=SHEET_ID,uid=window.collectorFirebaseUser;
  const base='https://sheets.googleapis.com/v4/spreadsheets/'+spreadsheetId;
  let metadata;
  const assertCurrent=()=>{
    if(SHEET_ID!==spreadsheetId||window.collectorFirebaseUser!==uid)throw Error('The spreadsheet or Google account changed. Try again.');
  };
  const sheets=()=>metadata??=(async()=>{
    assertCurrent();
    const response=await sheetsRequest(base+'?fields=sheets.properties(sheetId,title,hidden,sheetType)');
    return (await response.json()).sheets||[];
  })();
  const update=async options=>{
    assertCurrent();
    const preferences=await window.collectorWorkbookPreferences.update(uid,spreadsheetId,{
      readLegacy:async()=>readLegacyWorkbookPreferences(base,await sheets()),
      includeBrickset:canReadBricksetCollection(),
      ...options
    });
    assertCurrent();
    return preferences;
  };
  return {uid,spreadsheetId,sheets,update,assertCurrent};
}
async function readLegacyWorkbookPreferences(base,sheets){
  const tabs=workbookTabs(sheets),names=new Map(Object.keys(tabs).map(name=>[name.toLowerCase(),name]));
  const read=async (title,columns)=>{
    if(!sheets.some(sheet=>sheet.properties.title===title))return [];
    const range=encodeURIComponent("'"+title+"'!"+columns);
    const response=await sheetsRequest(base+'/values/'+range+'?majorDimension=ROWS');
    return (await response.json()).values||[];
  };
  const [folderRows,settingsRows]=await Promise.all([read(PHOTO_FOLDER_REGISTRY_SHEET,'A2:B'),read(SETTINGS_SHEET,'A:B')]);
  const photoFolders={},accents={};
  for(const [name,folder] of folderRows){
    const title=names.get(clean(name).toLowerCase()),folderId=driveFolderId(folder);
    if(title&&folderId&&!Object.hasOwn(photoFolders,tabs[title]))photoFolders[tabs[title]]=folderId;
  }
  const accentTabs=workbookAccentTabs(sheets);
  const accentNames=new Map(Object.keys(accentTabs).map(name=>[name.toLowerCase(),name]));
  const saved=JSON.parse(settingsRows.map(row=>row[0]||'').join('')||'{}');
  const savedAccents=JSON.parse(settingsRows[0]?.[1]||'{}');
  for(const [name,value] of Object.entries(savedAccents.collections||{})){
    const title=accentNames.get(name.toLowerCase());
    if(!title||!value)continue;
    accents[accentTabs[title]]={accent:value.accent||'',customAccent:value.customAccent||'',updatedAt:Number(value.updatedAt)||0};
  }
  return {tabs:accentTabs,photoFolders,accents,settings:saved.settings||{}};
}
async function loadPhotoFolderRegistry(){
  const context=workbookPreferencesContext();
  const {photoFolders}=await context.update();
  const tabs=workbookTabs(await context.sheets());
  context.assertCurrent();
  return Object.fromEntries(Object.entries(tabs).filter(([,id])=>photoFolders[id]).map(([name,id])=>[name,photoFolders[id]]));
}
async function savePhotoFolderRegistration(collection,folderId){
  const context=workbookPreferencesContext(),tabs=workbookTabs(await context.sheets());
  if(!Object.hasOwn(tabs,collection))throw Error('This collection no longer exists. Refresh the collection menu.');
  await context.update({folder:{tabId:tabs[collection],folderId}});
}
const photoFolderDialog=$('#photoFolderDialog'),photoFolderForm=$('#photoFolderForm'),photoFolderChoices=$('#photoFolderChoices'),photoFolderUrl=$('#photoFolderUrl'),photoFolderStatus=$('#photoFolderStatus');
function finishPhotoFolderDialog(folderId=''){if(photoFolderDialog.open)photoFolderDialog.close();const resolve=photoFolderDialogResolve;photoFolderDialogResolve=null;resolve?.(folderId)}
async function chooseRegisteredPhotoFolder(registry){$('#photoFolderCollection').textContent=activeCollection;photoFolderUrl.value='';photoFolderStatus.textContent='';photoFolderChoices.replaceChildren(...Object.entries(registry).sort(([a],[b])=>a.localeCompare(b)).map(([name,id])=>{const button=document.createElement('button');button.type='button';button.dataset.folderId=id;button.textContent=name;return button}));photoFolderDialog.showModal();return new Promise(resolve=>{photoFolderDialogResolve=resolve})}
photoFolderChoices.onclick=event=>{const button=event.target.closest('[data-folder-id]');if(button)finishPhotoFolderDialog(button.dataset.folderId)};
photoFolderForm.onsubmit=async event=>{event.preventDefault();const folderId=driveFolderId(photoFolderUrl.value);if(!folderId){photoFolderStatus.textContent='Enter a valid Google Drive folder URL or ID.';return}const save=$('#savePhotoFolder');save.disabled=true;photoFolderStatus.textContent='Saving folder registration…';try{await savePhotoFolderRegistration(activeCollection,folderId);finishPhotoFolderDialog(folderId)}catch(error){photoFolderStatus.textContent=error.message}finally{save.disabled=false}};
$('#closePhotoFolder').onclick=()=>finishPhotoFolderDialog();$('#cancelPhotoFolder').onclick=()=>finishPhotoFolderDialog();photoFolderDialog.addEventListener('click',event=>{if(event.target===photoFolderDialog)finishPhotoFolderDialog()});
async function spreadsheetRootFolderId(){const response=await sheetsRequest(`https://www.googleapis.com/drive/v3/files/${SHEET_ID}?fields=parents&supportsAllDrives=true`),folderId=(await response.json()).parents?.[0];if(!folderId)throw Error('The connected spreadsheet must be inside a Google Drive folder before photos can be uploaded.');return folderId}
async function validRegisteredPhotoFolder(registry){const registered=Object.entries(registry).find(([name])=>name.toLowerCase()===activeCollection.toLowerCase())?.[1];if(!registered)return'';try{const rootFolderId=await spreadsheetRootFolderId(),response=await sheetsRequest(`https://www.googleapis.com/drive/v3/files/${registered}?fields=id,mimeType,parents,trashed&supportsAllDrives=true`),folder=await response.json();return!folder.trashed&&folder.mimeType==='application/vnd.google-apps.folder'&&folder.parents?.includes(rootFolderId)?folder.id:''}catch(error){console.warn(`Ignoring the stale ${activeCollection} photo folder registration.`,error);return''}}
async function inferPhotoFolderFromExistingImages(){const rootFolderId=await spreadsheetRootFolderId(),fileIds=[...new Set(figures.map(figure=>drivePhotoId(figure.image)).filter(Boolean))];for(const fileId of fileIds){try{const response=await sheetsRequest(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=parents,trashed&supportsAllDrives=true`),file=await response.json(),folderId=file.trashed?'':file.parents?.[0];if(!folderId)continue;const folderResponse=await sheetsRequest(`https://www.googleapis.com/drive/v3/files/${folderId}?fields=id,mimeType,parents,trashed&supportsAllDrives=true`),folder=await folderResponse.json();if(!folder.trashed&&folder.mimeType==='application/vnd.google-apps.folder'&&folder.parents?.includes(rootFolderId))return folder.id}catch(error){console.warn(`Could not infer the ${activeCollection} primary photo folder from file ${fileId}.`,error)}}return''}
async function chooseRootPhotoSubfolder(){const rootFolderId=await spreadsheetRootFolderId();await loadPickerLibrary();return new Promise((resolve,reject)=>{const folderMimeType='application/vnd.google-apps.folder',view=new google.picker.DocsView(google.picker.ViewId.FOLDERS);view.setParent(rootFolderId);view.setIncludeFolders(true);view.setSelectFolderEnabled(true);view.setMimeTypes(folderMimeType);view.setMode(google.picker.DocsViewMode.LIST);const picker=new google.picker.PickerBuilder().addView(view).enableFeature(google.picker.Feature.NAV_HIDDEN).setOAuthToken(sheetsAccessToken).setDeveloperKey(GOOGLE_PICKER_API_KEY).setAppId(GOOGLE_CLOUD_PROJECT_NUMBER).setOrigin(location.origin).setTitle(`Choose the ${activeCollection} photo folder`).setCallback(async data=>{if(data.action===google.picker.Action.CANCEL){resolve(null);return}if(data.action!==google.picker.Action.PICKED)return;try{const document=data[google.picker.Response.DOCUMENTS]?.[0],folderId=document?.[google.picker.Document.ID];if(!folderId)throw Error('Google Drive did not return the selected folder ID.');const response=await sheetsRequest(`https://www.googleapis.com/drive/v3/files/${folderId}?fields=id,name,mimeType,parents,trashed&supportsAllDrives=true`),folder=await response.json();if(folder.trashed||folder.mimeType!==folderMimeType||!folder.parents?.includes(rootFolderId))throw Error('Choose a folder directly inside the spreadsheet root folder.');resolve({id:folder.id,name:folder.name||activeCollection})}catch(error){reject(error)}}).build();picker.setVisible(true)})}
async function collectionPhotoFolder(figure){const registry=await loadPhotoFolderRegistry(),registered=await validRegisteredPhotoFolder(registry);if(registered)return registered;const inferred=await inferPhotoFolderFromExistingImages();if(inferred){await savePhotoFolderRegistration(activeCollection,inferred);return inferred}const number=Number.parseInt(figureNumber(figure),10),hasAnyCollectionPhoto=figures.some(item=>item.image||item.altImage),createCollectionFolder=number===1&&!figure.image&&!figure.altImage&&!hasAnyCollectionPhoto;if(createCollectionFolder){const rootFolderId=await spreadsheetRootFolderId(),created=await sheetsRequest('https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:activeCollection,mimeType:'application/vnd.google-apps.folder',parents:[rootFolderId]})}),folderId=(await created.json()).id;await savePhotoFolderRegistration(activeCollection,folderId);return folderId}const chosen=await chooseRootPhotoSubfolder();if(!chosen)throw Error('Photo upload cancelled because no folder was selected.');await savePhotoFolderRegistration(activeCollection,chosen.id);return chosen.id}
async function deleteDriveFileStrict(fileId){if(!fileId)return;await sheetsRequest(`https://www.googleapis.com/drive/v3/files/${fileId}?supportsAllDrives=true`,{method:'DELETE'})}
async function deleteDriveFile(fileId){if(!fileId)return;try{await deleteDriveFileStrict(fileId)}catch(error){console.warn('Could not remove the incomplete minifig photo upload.',error)}}
function drivePhotoId(url){const text=clean(url),pathMatch=text.match(/(?:drive\.google\.com\/file\/d\/|googleusercontent\.com\/d\/|cmcollector-reminders\.mreizinho\.workers\.dev\/image\/)([a-zA-Z0-9_-]+)/);if(pathMatch)return pathMatch[1];try{return new URL(text).searchParams.get('id')||''}catch{return''}}
async function uploadFigurePhoto(file,figure,target='primary'){
  const spreadsheetId=SHEET_ID,collection=activeCollection,user=window.collectorFirebaseUser;
  await resolveFigureSheetRow(figure);
  const png=await photoAsPng(file);
  const folderId=await collectionPhotoFolder(figure);
  if(SHEET_ID!==spreadsheetId||activeCollection!==collection||window.collectorFirebaseUser!==user)throw Error('The catalogue changed during the upload. Please try again.');
  const filename=`${figureNumber(figure)}${target==='alternate'?'b':''}.png`;
  // A filename or an existing sheet link can belong to another figure. Only
  // upload bytes to the new Drive file ID returned by this request.
  let driveFile;
  try{
    const created=await sheetsRequest('https://www.googleapis.com/drive/v3/files?fields=id,webViewLink&supportsAllDrives=true',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:filename,mimeType:'image/png',parents:[folderId]})});
    driveFile=await created.json();
    await sheetsRequest(`https://www.googleapis.com/upload/drive/v3/files/${driveFile.id}?uploadType=media&supportsAllDrives=true`,{method:'PATCH',headers:{'Content-Type':'image/png'},body:png});
    if(SHEET_ID!==spreadsheetId||activeCollection!==collection||window.collectorFirebaseUser!==user)throw Error('The catalogue changed during the upload. Please try again.');
    figure.photoUploadSpreadsheet=spreadsheetId;
    return{fileId:driveFile.id,url:canonicalDrivePhotoUrl(driveFile.webViewLink,driveFile.id)};
  }catch(error){
    await deleteDriveFile(driveFile?.id);
    throw error;
  }
}
async function appendFigureToActiveSheet(entry){
  const collection=activeCollection,spreadsheetId=SHEET_ID,googleUser=window.collectorFirebaseUser,escapedCollection=collection.replace(/'/g,"''"),range=encodeURIComponent(`'${escapedCollection}'!A:ZZ`);
  const uncertainAddError=message=>Object.assign(Error(message),{mayHaveAdded:true});
  let appendStarted=false;
  const assertContext=()=>{if(activeCollection!==collection||SHEET_ID!==spreadsheetId||window.collectorFirebaseUser!==googleUser){const error=Error('The collection or Google account changed while adding this minifig. Reload the collection and check the spreadsheet before trying again.');error.mayHaveAdded=appendStarted;throw error}};
  const base=`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}`,readRows=async()=>{const response=await sheetsRequest(`${base}/values/${range}?majorDimension=ROWS`);return(await response.json()).values||[]};
  const before=await readRows();assertContext();
  const headers=before[0]||[],idIndex=headerIndex(headers,['id','number','setnumber','figureid']);
  if(!headers.length)throw Error(`The ${collection} sheet needs a header row before figures can be added.`);
  if(idIndex<0)throw Error(`The ${collection} sheet is missing an ID column.`);
  if(entry.bricklink){
    const extraHeaders=['BrickLink Code','BL Price Basis','BL Price Updated','Photo URL'];
    const missing=extraHeaders.filter(header=>!headers.some(existing=>normalizedHeader(existing)===normalizedHeader(header)));
    if(missing.length){const start=headers.length;headers.push(...missing);assertContext();await sheetsRequest(`${base}/values/${encodeURIComponent(`'${escapedCollection}'!${sheetColumn(start)}1:${sheetColumn(headers.length-1)}1`)}?valueInputOption=RAW`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({values:[missing]})});assertContext()}
    const blIndex=headerIndex(headers,['bricklinkcode']);
    if(before.slice(1).some(row=>clean(row[blIndex]).toLowerCase()===entry.bricklink.bricklinkCode))throw Error('This BrickLink code already exists in this collection.');
  }
  const currencyIndex=headerIndex(headers,['currency','currencycode','curr']),lastExistingFigureRow=lastFigureSheetRow(before,idIndex),nextId=nextSequentialFigureId(before,idIndex),fields=[{names:['id','number','setnumber','figureid'],value:nextId,required:true},{names:['name','figurname','title'],value:entry.name,required:true},{names:['character'],value:entry.character},{names:['brand','maker','company','theme'],value:entry.brand,required:true},{names:['value','price','worth','estimatedvalue','estvalue'],value:entry.value&&currencyIndex<0?`${entry.value} ${entry.currency}`:entry.value},{names:['currency','currencycode','curr'],value:entry.currency},{names:['condition','status'],value:entry.condition||'New'},{names:['origin','seller','source'],value:entry.origin}],row=Array(headers.length).fill('');
  for(const field of fields){const index=headerIndex(headers,field.names);if(index<0){if(field.required)throw Error(`The ${collection} sheet is missing a ${field.names[0]} column.`);continue}row[index]=field.value}
  if(entry.bricklink){const bl=entry.bricklink;for(const [names,value] of [[['bricklinkcode'],bl.bricklinkCode],[['blpricebasis'],bl.priceBasis],[['blpriceupdated'],bl.retrievedAt],[['imageurl','photourl','thumbnail','thumb','picture'],bl.photoUrl]]){const index=headerIndex(headers,names);if(index>=0)row[index]=value}}
  const appendRange=encodeURIComponent(`'${escapedCollection}'!A:${sheetColumn(headers.length-1)}`);
  assertContext();
  appendStarted=true;
  const appendResponse=await sheetsRequest(`${base}/values/${appendRange}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[row]})}).catch(error=>{error.mayHaveAdded=true;throw error}),appendResult=await appendResponse.json().catch(()=>{throw uncertainAddError('Google Sheets did not confirm whether the new row was inserted. Check the spreadsheet before trying again.')});
  const updatedRange=appendResult.updates?.updatedRange||'',writtenRow=Number(updatedRange.match(/!A(\d+)(?::|$)/)?.[1]);
  if(!Number.isSafeInteger(writtenRow)||writtenRow<=lastExistingFigureRow||appendResult.updates?.updatedRows!==1)throw uncertainAddError('Google Sheets did not confirm a new row after the existing figures. Check the spreadsheet before trying again.');
  const after=await readRows().catch(()=>{throw uncertainAddError('The new row could not be checked. Check the spreadsheet before trying again.')});assertContext();
  const matches=after.flatMap((candidate,index)=>index>0&&comparableFigureId(candidate[idIndex])===String(nextId)?[index+1]:[]);
  if(matches.length!==1||matches[0]!==writtenRow||clean(after[writtenRow-1]?.[headerIndex(headers,['name','figurname','title'])])!==entry.name)throw uncertainAddError(`The new minifig could not be verified at row ${writtenRow}. Check the spreadsheet before trying again; no photo was uploaded.`);
  try{const metadataResponse=await sheetsRequest(`${base}?fields=sheets.properties(sheetId,title)`),sheets=(await metadataResponse.json()).sheets||[],sheetId=sheets.find(sheet=>sheet.properties?.title===collection)?.properties?.sheetId;assertContext();if(sheetId!=null)await sheetsRequest(`${base}:batchUpdate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requests:[{repeatCell:{range:{sheetId,startRowIndex:writtenRow-1,endRowIndex:writtenRow,startColumnIndex:0,endColumnIndex:headers.length},cell:{userEnteredFormat:{textFormat:{bold:false}}},fields:'userEnteredFormat.textFormat.bold'}}]})})}catch(error){console.warn('The minifig was saved, but its row formatting could not be updated.',error)}
  assertContext();
  return{id:nextId,sheetRow:writtenRow,sheetCollection:collection};
}
addFigureForm.addEventListener('submit',async event=>{event.preventDefault();const submit=$('#submitAddFigure'),entry={name:clean($('#newFigureName').value),character:clean($('#newFigureCharacter').value),brand:clean($('#newFigureBrand').value),value:$('#newFigureValue').value,currency:$('#newFigureCurrency').value,origin:clean($('#newFigureOrigin').value)};if(!entry.name||!entry.brand)return;submit.disabled=true;addFigureStatus.textContent=`Adding to ${activeCollection}…`;try{await appendFigureToActiveSheet(entry);addFigureStatus.textContent='Minifig added. Refreshing the collection…';figures=[];$('#catalogue').replaceChildren();load();setTimeout(()=>addFigureDialog.close(),500)}catch(error){addFigureStatus.textContent=error.message}finally{submit.disabled=false}})

const addPhotoDialog=$('#addPhotoDialog'),addPhotoForm=$('#addPhotoForm'),addPhotoStatus=$('#addPhotoStatus'),desktopFigurePhoto=$('#desktopFigurePhoto');let photoFigure=null;function closeAddPhoto(){if(!$('#savePhoto').disabled)addPhotoDialog.close()}function figureNumber(figure){return column(figure.raw,['id','number','setnumber','figureid'])||clean(figure.raw['#'])||clean(Object.values(figure.raw)[0])||String(figure.id).split('::').pop()}function openAddPhoto(figure){photoFigure=figure;const mobile=window.matchMedia('(max-width: 600px)').matches;desktopFigurePhoto.value='';if(mobile)desktopFigurePhoto.setAttribute('capture','environment');else desktopFigurePhoto.removeAttribute('capture');desktopFigurePhoto.click()}$('#closeAddPhoto').onclick=closeAddPhoto;$('#cancelAddPhoto').onclick=closeAddPhoto;addPhotoDialog.addEventListener('click',event=>{if(event.target===addPhotoDialog)closeAddPhoto()});async function saveFigurePhoto(figure,url){return saveFigurePhotoTarget(figure,url)}
desktopFigurePhoto.onchange=async()=>{const file=desktopFigurePhoto.files[0],figure=photoFigure,counter=$('#resultCount');if(!file||!figure)return;counter.classList.add('photo-uploading');counter.textContent=`Uploading photo for ${figure.name}…`;let uploadedPhoto=null;try{uploadedPhoto=await uploadFigurePhoto(file,figure);await saveFigurePhoto(figure,uploadedPhoto.url);figure.image=uploadedPhoto.url;counter.textContent='Photo saved.';render()}catch(error){counter.textContent=`Photo upload failed: ${error.message}`;console.error(error)}finally{counter.classList.remove('photo-uploading');desktopFigurePhoto.value=''}};addPhotoForm.addEventListener('submit',async event=>{event.preventDefault();if(!photoFigure)return;const save=$('#savePhoto'),url=clean($('#addPhotoUrl').value);save.disabled=true;addPhotoStatus.textContent='Saving photo…';try{await saveFigurePhoto(photoFigure,url);photoFigure.image=url;addPhotoStatus.textContent='Photo saved.';render();setTimeout(()=>addPhotoDialog.close(),400)}catch(error){addPhotoStatus.textContent=error.message}finally{save.disabled=false}})

const renderDetailWithoutPhotoAction=openDetail;openDetail=figure=>{renderDetailWithoutPhotoAction(figure);$('#detailWish').onclick=async()=>{if(await toggleWished(figure)){$('#detail').close();openDetail(figure)}};const button=document.createElement('button'),action=figure.image?'Replace photo':'Add photo';button.type='button';button.id='detailAddPhoto';button.className='detail-add-photo';button.title=action;button.setAttribute('aria-label',`${action} for ${figure.name}`);button.innerHTML='<svg class="detail-camera-icon" viewBox="0 0 38 38" aria-hidden="true"><defs><mask id="detailCameraCutout"><rect width="38" height="38" fill="white"/><g transform="translate(7 7)" fill="black"><path fill-rule="evenodd" d="M8.2 5 9.5 3.5h5L15.8 5H19a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h3.2ZM12 8a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z"/><circle cx="12" cy="12.5" r="2.35"/></g></mask></defs><circle cx="19" cy="19" r="19" fill="currentColor" opacity=".45" mask="url(#detailCameraCutout)"/></svg>';button.onclick=event=>{event.stopPropagation();$('#detail').close();openAddPhoto(figure)};$('.detail-image').append(button)}

async function updateFigureStatusInSheet(figure,status){if(!figure.sheetRow)throw Error('This minifig is missing its spreadsheet row reference.');const escapedCollection=activeCollection.replace(/'/g,"''"),headerRange=encodeURIComponent(`'${escapedCollection}'!1:1`),response=await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${headerRange}?majorDimension=ROWS`),headers=(await response.json()).values?.[0]||[],statusIndex=headerIndex(headers,['owned','collectionstatus','collection','availability']);if(statusIndex<0)throw Error(`The ${activeCollection} sheet needs an Owned, Collection Status, Collection, or Availability column.`);const cell=encodeURIComponent(`'${escapedCollection}'!${sheetColumn(statusIndex)}${figure.sheetRow}`);await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${cell}?valueInputOption=RAW`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[[status]]})});figure.collection=status.toLowerCase();const rawStatusKey=Object.keys(figure.raw).find(key=>['owned','collectionstatus','collection','availability'].includes(normalizedHeader(key)));if(rawStatusKey)figure.raw[rawStatusKey]=status}

async function renamePhotosForFigureId(rows,row,nextId,isCurrentCatalogue){
  const headers=rows[0];
  const photos=[
    [headerIndex(headers,['imageurl','photourl','thumbnail','thumb','picture']),''],
    [headerIndex(headers,['altphotourl','altimageurl','alternatephotourl']),'b']
  ].map(([column,suffix])=>[drivePhotoId(rows[row-1][column]),suffix]).filter(([id])=>id);
  let incomplete=false;
  for(const [id,suffix] of photos){
    const shared=photos.filter(([otherId])=>otherId===id).length>1||
      rows.some((cells,index)=>index>0&&index!==row-1&&cells.some(value=>drivePhotoId(value)===id));
    if(shared||!isCurrentCatalogue()){incomplete=true;continue}
    try{
      const fileUrl=`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}`;
      const response=await sheetsRequest(`${fileUrl}?fields=name,mimeType,trashed&supportsAllDrives=true`);
      const file=await response.json(),name=`${nextId}${suffix}.png`;
      if(file.trashed||file.mimeType!=='image/png'||!/^-?\d+(?:b|-alt)?\.png$/i.test(file.name)||file.name===name)continue;
      if(!isCurrentCatalogue()){incomplete=true;continue}
      await sheetsRequest(`${fileUrl}?supportsAllDrives=true`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})});
    }catch(error){
      incomplete=true;
      console.warn('Could not rename the minifig photo.',error);
    }
  }
  return incomplete;
}
async function updateFigureHiddenInSheet(figure,hidden){
  if(SECRET_DEMO_MODE)throw Error('This secret demo view is read-only.');
  if(!window.collectorFirebaseUser)throw Error('Sign in with Google before hiding figures in your spreadsheet.');
  await resolveFigureSheetRow(figure);
  await restoreSheetsAccess();
  const collection=activeCollection,spreadsheetId=SHEET_ID,googleUser=window.collectorFirebaseUser,escapedCollection=collection.replace(/'/g,"''"),range=encodeURIComponent(`'${escapedCollection}'!A:ZZ`),response=await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?majorDimension=ROWS`),rows=(await response.json()).values||[],headers=rows[0]||[],idIndex=headerIndex(headers,['id','number','setnumber','figureid']);
  const isCurrentCatalogue=()=>activeCollection===collection&&SHEET_ID===spreadsheetId&&window.collectorFirebaseUser===googleUser;
  if(!isCurrentCatalogue())throw Error('The collection or Google account changed. Reload the collection and try again.');
  if(idIndex<0)throw Error(`The ${collection} sheet is missing an ID column.`);
  const matches=rows.flatMap((row,index)=>index>0&&comparableFigureId(row[idIndex])===comparableFigureId(figureNumber(figure))?[index+1]:[]);
  if(matches.length!==1)throw Error('The minifig ID is missing or duplicated. Reload the collection and try again.');
  figure.sheetRow=matches[0];
  const nextId=nextSequentialFigureId(rows,idIndex,hidden);
  let hiddenIndex=headerIndex(headers,['hidden','hide']);
  if(hiddenIndex<0){
    hiddenIndex=headers.length;
  }
  const cell=column=>`'${escapedCollection}'!${sheetColumn(column)}${figure.sheetRow}`,data=[{range:cell(idIndex),values:[[nextId]]},{range:cell(hiddenIndex),values:[[hidden?'TRUE':'']]}];
  if(hiddenIndex===headers.length)data.push({range:`'${escapedCollection}'!${sheetColumn(hiddenIndex)}1`,values:[['Hidden']]});
  await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({valueInputOption:'RAW',data})});
  const oldId=figure.id,newId=collection===COLLECTIONS[0]?String(nextId):`${collection}::${nextId}`;
  for(const set of [selected,wished,removedOwned,removedWished])if(set.delete(oldId))set.add(newId);
  if(Object.hasOwn(customTagsByFigure,oldId)){customTagsByFigure[newId]=customTagsByFigure[oldId];delete customTagsByFigure[oldId]}
  figure.id=newId;
  figure.raw[headers[idIndex]]=String(nextId);
  figure.hidden=hidden;
  const rawHiddenKey=Object.keys(figure.raw).find(key=>['hidden','hide'].includes(normalizedHeader(key)));
  if(rawHiddenKey)figure.raw[rawHiddenKey]=hidden?'TRUE':'';else figure.raw.Hidden=hidden?'TRUE':'';
  persist();persistCustomTags();
  return renamePhotosForFigureId(rows,matches[0],nextId,isCurrentCatalogue);
}

async function toggleFigureHidden(figure,trigger){
  if(!figure||trigger?.disabled)return false;
  const hidden=!isHidden(figure);
  if(trigger)trigger.disabled=true;
  try{
    const photoRenameIncomplete=await updateFigureHiddenInSheet(figure,hidden);
    const photo=$('#detail .detail-photo-stage')||$('#detail .detail-image img'),reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(hidden){
      if(photo?.animate&&!reducedMotion){
        const animation=photo.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.975)'}],{duration:240,easing:'ease-in',fill:'forwards'});
        try{await animation.finished}catch{}
        photo.style.opacity='0';
        photo.style.transform='scale(.975)';
        animation.cancel();
      }else if(photo){
        photo.style.opacity='0';
        photo.style.transform='scale(.975)';
      }
    }else if(photo){
      if(photo.animate&&!reducedMotion){
        const animation=photo.animate([{opacity:0,transform:'scale(.975)'},{opacity:1,transform:'scale(1)'}],{duration:200,easing:'ease-out'});
        try{await animation.finished}catch{}
      }
      photo.style.removeProperty('opacity');
      photo.style.removeProperty('transform');
    }
    renderFilters();
    render();
    if(trigger){
      trigger.title=hidden?'Unhide minifig':'Hide minifig';
      trigger.setAttribute('aria-label',trigger.title);
      trigger.setAttribute('aria-pressed',String(hidden));
      const icon=trigger.querySelector('.material-symbols-rounded');
      if(icon)icon.textContent=hidden?'visibility':'visibility_off';
    }
    $('#resultCount').textContent=hidden?`${figure.name} hidden. Search for “hide” to show hidden minifigs.`:`${figure.name} is visible in the catalogue again.`;
    if(photoRenameIncomplete)$('#resultCount').textContent+=' Some Drive photo filenames could not be updated.';
    return true;
  }catch(error){
    const message=$('#detail .detail-edit-message');
    if(message)message.textContent=`Could not ${hidden?'hide':'unhide'} this minifig: ${error.message}`;
    console.error(error);
    return false;
  }finally{if(trigger)trigger.disabled=false}
}
function reportStatusWriteError(error){const counter=$('#resultCount');counter.textContent=`Could not update spreadsheet: ${error.message}`;setTimeout(()=>{if(counter.textContent.startsWith('Could not update spreadsheet:'))render()},4500)}

const appendFigureWithNumericValue=appendFigureToActiveSheet;
appendFigureToActiveSheet=entry=>appendFigureWithNumericValue({...entry,value:optionalNumericValue(entry.value)});
function updateEditingAccess(){document.body.classList.toggle('guest-mode',!sheetsAccessToken);$('#addFigure').title='Add New'}
const updateGoogleAuthDisplay=updateGoogleAuthControl;updateGoogleAuthControl=()=>{updateGoogleAuthDisplay();updateEditingAccess()};async function restoreSheetsAccess(){if(!window.collectorFirebaseUser)return false;if(!sheetsAccessToken)await requestSheetsAccess();return!!sheetsAccessToken}const appendFigureWithAuthentication=appendFigureToActiveSheet;appendFigureToActiveSheet=async entry=>{if(!window.collectorFirebaseUser)throw Error('Sign in with Google before adding figures to your spreadsheet.');await restoreSheetsAccess();const result=await appendFigureWithAuthentication(entry);updateGoogleAuthControl();return result};const savePhotoWithAuthentication=saveFigurePhoto;saveFigurePhoto=async(figure,url)=>{if(!await restoreSheetsAccess())return;const result=await savePhotoWithAuthentication(figure,url);updateGoogleAuthControl();return result};const updateStatusWithAuthentication=updateFigureStatusInSheet;updateFigureStatusInSheet=async(figure,status)=>{if(!await restoreSheetsAccess())return;const result=await updateStatusWithAuthentication(figure,status);updateGoogleAuthControl();return result};const openAuthenticatedDetail=openDetail;openDetail=figure=>{openAuthenticatedDetail(figure);updateEditingAccess()};window.addEventListener('collector-google-auth',event=>{window.collectorFirebaseUser=event.detail?.uid||'';if(event.detail?.accessToken)sheetsAccessToken=event.detail.accessToken;if(event.detail?.uid)localStorage.setItem('minifig-google-user-id',event.detail.uid);else{sheetsAccessToken='';forgetGoogleUser()}updateGoogleAuthControl()});requestSheetsAccess=()=>new Promise((resolve,reject)=>{if(!window.collectorFirebaseUser)return reject(Error('Sign in with Google in Settings first.'));if(location.protocol==='file:')return reject(Error('Google sign-in requires the HTTPS website or localhost.'));if(!window.google?.accounts?.oauth2)return reject(Error('Google authorisation is still loading. Please try again.'));const client=google.accounts.oauth2.initTokenClient({client_id:APP_GOOGLE_CLIENT_ID,scope:`${GOOGLE_DRIVE_FILE_SCOPE} ${GOOGLE_SHEETS_SCOPE} ${GOOGLE_IDENTITY_SCOPE}`,include_granted_scopes:true,callback:async response=>{if(response.error)return reject(Error(response.error_description||response.error));sheetsAccessToken=response.access_token;await rememberGoogleUser(sheetsAccessToken);resolve(sheetsAccessToken)},error_callback:error=>reject(Error(error.message||error.type||'Google authorisation failed'))});client.requestAccessToken({prompt:''})});updateEditingAccess()
window.addEventListener('collector-google-auth',updateStats)

const SHEETS_SESSION_TOKEN_KEY='collector-sheets-access-token';
function cachedSheetsAccessToken(){try{const cached=JSON.parse(sessionStorage.getItem(SHEETS_SESSION_TOKEN_KEY)||'null');if(cached?.token&&cached.expiresAt>Date.now()+60000)return cached.token}catch{}sessionStorage.removeItem(SHEETS_SESSION_TOKEN_KEY);return''}
function cacheSheetsAccessToken(token,expiresIn=3600){if(!token)return;sessionStorage.setItem(SHEETS_SESSION_TOKEN_KEY,JSON.stringify({token,expiresAt:Date.now()+Math.max(60,Number(expiresIn)||3600)*1000}))}
function clearCachedSheetsAccessToken(){sessionStorage.removeItem(SHEETS_SESSION_TOKEN_KEY)}
const restoredSheetsAccessToken=cachedSheetsAccessToken();if(restoredSheetsAccessToken){sheetsAccessToken=restoredSheetsAccessToken;updateGoogleAuthControl()}
window.addEventListener('collector-google-auth',event=>{if(event.detail?.accessToken)cacheSheetsAccessToken(event.detail.accessToken);if(!event.detail?.uid)clearCachedSheetsAccessToken()});
const requestSheetsAccessWithoutSessionCache=requestSheetsAccess;requestSheetsAccess=async()=>{const token=await requestSheetsAccessWithoutSessionCache();cacheSheetsAccessToken(token);queueWorkbookPreferencesSync();return token};
const sheetsRequestWithoutSessionCleanup=sheetsRequest;
let sheetsRenewalPromise=null;
window.addEventListener('collector-google-auth',event=>{const uid=event.detail?.uid||'',previousUid=localStorage.getItem('minifig-google-user-id')||'';if(uid&&uid!==previousUid){localStorage.setItem('minifig-google-user-id',uid);queueMicrotask(applyDeviceTheme)}},{capture:true});
rememberGoogleUser=async token=>{try{const response=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:`Bearer ${token}`}});if(!response.ok)return;const profile=await response.json(),stableUserId=window.collectorFirebaseUser||profile.sub;if(stableUserId)localStorage.setItem('minifig-google-user-id',stableUserId)}catch(error){console.warn('Could not identify the signed-in Google profile',error)}};
function acquireSheetsToken(prompt='',interactive=false){const splashFinished=interactive&&window.collectorSplash?.beforeInteraction();if(splashFinished)return splashFinished.then(()=>acquireSheetsToken(prompt,interactive));if(!window.collectorFirebaseUser)return Promise.reject(Error('Sign in with Google in Settings first.'));const request=interactive?window.collectorGoogleAccess.connect():window.collectorGoogleAccess.refresh({force:prompt==='refresh'});return request.then(async response=>{sheetsAccessToken=response.access_token;cacheSheetsAccessToken(sheetsAccessToken,response.expires_in);queueWorkbookPreferencesSync();await rememberGoogleUser(sheetsAccessToken);return sheetsAccessToken})}
requestSheetsAccess=()=>acquireSheetsToken('');
async function renewSheetsAccess(){if(sheetsRenewalPromise)return sheetsRenewalPromise;sheetsRenewalPromise=acquireSheetsToken('refresh').finally(()=>{sheetsRenewalPromise=null});return sheetsRenewalPromise}
sheetsRequest=async(url,options={})=>{try{return await sheetsRequestWithoutSessionCleanup(url,options)}catch(error){if(error.code?.startsWith('google_'))throw error;const insufficientScope=/insufficient authentication scopes|insufficient.*scope/i.test(error.message||'');if(sheetsAccessToken&&!insufficientScope)throw error;sheetsAccessToken='';clearCachedSheetsAccessToken();await renewSheetsAccess();return sheetsRequestWithoutSessionCleanup(url,options)}};

// Restoring a private collection must never start an interactive OAuth flow.
restoreSheetsAccess=async()=>{if(!window.collectorFirebaseUser)return false;const cached=cachedSheetsAccessToken();if(cached){sheetsAccessToken=cached;return true}await requestSheetsAccess();return true};
window.collectorReconnectGoogleAccess=async()=>{await acquireSheetsToken('',true);updateGoogleAuthControl();load()};

let activeDetailFigure=null;
const openDetailWithDeleteTracking=openDetail;openDetail=figure=>{activeDetailFigure=figure;return openDetailWithDeleteTracking(figure)};
async function deleteFigureFromActiveSheet(figure){if(!window.collectorFirebaseUser)throw Error('Sign in with Google before deleting figures from your spreadsheet.');if(!figure?.sheetRow)throw Error('This minifig is missing its spreadsheet row reference.');await restoreSheetsAccess();const collection=activeCollection,photoFileIds=[...new Set([drivePhotoId(figure.image),drivePhotoId(figure.altImage)].filter(Boolean))],metadataResponse=await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}?fields=sheets.properties(sheetId,title)`),sheets=(await metadataResponse.json()).sheets||[],sheet=sheets.find(item=>item.properties?.title===collection);if(!sheet)throw Error(`The ${collection} sheet could not be found.`);const deletedRow=figure.sheetRow;await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}:batchUpdate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requests:[{deleteDimension:{range:{sheetId:sheet.properties.sheetId,dimension:'ROWS',startIndex:deletedRow-1,endIndex:deletedRow}}}]})});figures=figures.filter(item=>item!==figure);figures.forEach(item=>{if(item.sheetRow>deletedRow)item.sheetRow--});[selected,wished,removedOwned,removedWished].forEach(set=>set.delete(figure.id));delete customTagsByFigure[figure.id];persist();persistCustomTags();renderFilters();render();const photoCleanupFailures=[];for(const fileId of photoFileIds)try{await deleteDriveFileStrict(fileId)}catch(error){photoCleanupFailures.push(error);console.warn(`Could not delete photo file ${fileId} for figure ${figure.id}.`,error)}const counter=$('#resultCount');if(photoCleanupFailures.length)counter.textContent=`Minifig deleted, but ${photoCleanupFailures.length} linked photo${photoCleanupFailures.length===1?' was':'s were'} not deleted from Google Drive.`;else counter.textContent=photoFileIds.length?`Figure and ${photoFileIds.length===1?'photo':'photos'} deleted.`:'Minifig deleted.'}
if(SECRET_DEMO_MODE){appendFigureToActiveSheet=async()=>{throw Error('This secret demo view is read-only.')};saveFigurePhoto=async()=>undefined;updateFigureStatusInSheet=async()=>undefined;deleteFigureFromActiveSheet=async()=>{throw Error('This secret demo view is read-only.')};$('#saveSpreadsheet').onclick=()=>{SHEET_ID=SECRET_DEMO_SHEET_ID;settingsStatus.textContent='Secret demo mode is read-only.'};$('#saveCollections').onclick=()=>{COLLECTIONS=[...GUEST_COLLECTIONS];settingsStatus.textContent='Secret demo mode uses the demo collections.'};settingsToggle.addEventListener('click',()=>queueMicrotask(()=>{$('#spreadsheetUrl').value='';$('#collectionNames').value=GUEST_COLLECTIONS.join('\n');editableSettingsBaseline=editableSettings()}));applySettingsButton.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();totalCurrency=stagedDisplayCurrency;localStorage.setItem('minifig-total-currency',totalCurrency);displayCurrencyBaseline=totalCurrency;localStorage.setItem('minifig-placeholder-style',stagedPlaceholderStyle);placeholderStyleBaseline=stagedPlaceholderStyle;applyPlaceholderPreference();updateStats();loadExchangeRates();localStorage.setItem('minifig-max-columns',stagedDesktopColumns);applyPhotoCutoutPreference();localStorage.setItem('minifig-photo-animations',String(stagedPhotoAnimationToggle.checked));localStorage.setItem('minifig-photo-display-seconds',String(stagedPhotoAnimationSeconds()));desktopColumnsBaseline=stagedDesktopColumns;photoAnimationBaselineEnabled=stagedPhotoAnimationToggle.checked;photoAnimationBaselineSeconds=stagedPhotoAnimationSeconds();downloadedConfigPending=false;applyDesktopColumns();applyPhotoAnimationPreference();settingsDialog.close()},{capture:true})}
async function requestDeleteFigure(figure,trigger){if(!figure)return false;const confirmed=await askConfirmation(`Permanently delete “${figure.name}” from the ${activeCollection} spreadsheet? This removes the entire row and cannot be undone.`,'Delete minifig');if(!confirmed)return false;if(trigger)trigger.disabled=true;try{await deleteFigureFromActiveSheet(figure);activeDetailFigure=null;$('#detail').close();return true}catch(error){const counter=$('#resultCount');counter.textContent=`Delete failed: ${error.message}`;counter.scrollIntoView({block:'nearest'});console.error(error);return false}finally{if(trigger)trigger.disabled=false}}
$('#closeDetail').onclick=async event=>{const deleteGesture=window.matchMedia('(min-width: 601px)').matches&&$('#detail').classList.contains('image-zoomed')&&event.ctrlKey&&event.shiftKey;if(!deleteGesture){$('#detail').close();return}event.preventDefault();await requestDeleteFigure(activeDetailFigure,$('#closeDetail'))};

const catalogueGrid = $('#catalogue');
function preferredDesktopColumns() {
  const value = Number(localStorage.getItem('minifig-max-columns') || 4);
  return Math.max(3, Math.min(5, Number.isFinite(value) ? value : 4));
}
function applyDesktopColumns() {
  const available = catalogueGrid.clientWidth || 0;
  const fit = available ? Math.max(1, Math.floor((available + 16) / 176)) : preferredDesktopColumns();
  catalogueGrid.style.setProperty('--catalogue-columns', Math.min(preferredDesktopColumns(), fit));
}
new ResizeObserver(applyDesktopColumns).observe(catalogueGrid);
applyDesktopColumns();

const photoCutoutSetting = document.createElement('section');
photoCutoutSetting.className = 'display-photo-cutout-setting';
photoCutoutSetting.innerHTML = '<h3 id="photoCutoutLabel">Photo cutout (Beta)</h3><p id="photoCutoutHelp">Removes near-white backgrounds from grid photos in Dark Theme.</p><label class="settings-switch settings-switch-with-caption"><input type="checkbox" role="switch" aria-labelledby="photoCutoutLabel" aria-describedby="photoCutoutHelp"><span class="settings-switch-track" aria-hidden="true"><span class="settings-switch-on">On</span><span class="settings-switch-off">Off</span></span></label>';
const photoCutoutToggle = photoCutoutSetting.querySelector('input');
const photoCutoutEnabled = () => localStorage.getItem('minifig-photo-cutout') === 'true';
function applyPhotoCutoutPreference() {
  localStorage.setItem('minifig-photo-cutout', String(photoCutoutToggle.checked));
  document.documentElement.classList.toggle('grid-photo-cutouts-enabled', photoCutoutToggle.checked);
}
photoCutoutToggle.checked = photoCutoutEnabled();
photoCutoutToggle.addEventListener('change', updateApplySettingsWithPhotoAnimation);
function selectCatalogueGrid() {
  const alreadyInGrid = !catalogueGrid.classList.contains('list');
  setView('grid');
  if (!alreadyInGrid || !window.matchMedia('(min-width: 851px)').matches) return;
  const current = preferredDesktopColumns();
  const next = current === 3 ? 4 : current === 4 ? 5 : 3;
  localStorage.setItem('minifig-max-columns', String(next));
  applyDesktopColumns();
}
let displayCurrencyBaseline=totalCurrency,stagedDisplayCurrency=totalCurrency;const displayCurrencySetting=document.createElement('section');displayCurrencySetting.className='display-currency-setting';displayCurrencySetting.innerHTML='<h3>Currency</h3><p data-mobile-copy="Choose the default currency.">Choose the default currency for the estimated collection value.</p><div class="settings-currency-choices" role="group" aria-label="Default currency"><button type="button" data-display-currency="EUR">EUR (€)</button><button type="button" data-display-currency="USD">USD ($)</button><button type="button" data-display-currency="GBP">GBP (£)</button></div>';function syncDisplayCurrency(){displayCurrencySetting.querySelectorAll('[data-display-currency]').forEach(button=>{const selected=button.dataset.displayCurrency===stagedDisplayCurrency;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected))})}displayCurrencySetting.addEventListener('click',event=>{const button=event.target.closest('[data-display-currency]');if(!button)return;stagedDisplayCurrency=button.dataset.displayCurrency;syncDisplayCurrency();updateApplySettingsWithPhotoAnimation()});syncDisplayCurrency();
let placeholderStyleBaseline=preferredPlaceholderStyle(),stagedPlaceholderStyle=placeholderStyleBaseline;const placeholderStyleSetting=document.createElement('section');placeholderStyleSetting.className='display-placeholder-setting';placeholderStyleSetting.innerHTML='<h3>Figure placeholder</h3><p data-mobile-copy="Style to shown when no photo available.">Choose the style to shown when a minifig has no photo.</p><div class="settings-placeholder-choices" role="group" aria-label="Missing photo placeholder style"><button type="button" data-placeholder-style="filled">Solid</button><button type="button" data-placeholder-style="outline">Outline</button></div>';function syncPlaceholderStyle(){placeholderStyleSetting.querySelectorAll('[data-placeholder-style]').forEach(button=>{const selected=button.dataset.placeholderStyle===stagedPlaceholderStyle;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected))})}placeholderStyleSetting.addEventListener('click',event=>{const button=event.target.closest('[data-placeholder-style]');if(!button)return;stagedPlaceholderStyle=button.dataset.placeholderStyle;syncPlaceholderStyle();updateApplySettingsWithPhotoAnimation()});syncPlaceholderStyle();
const photoAnimationSetting=document.createElement('section');photoAnimationSetting.className='display-photo-animation-setting';photoAnimationSetting.innerHTML='<h3>Photo animations <span class="mobile-setting-description">Alternate photos</span></h3><p>Automatically alternate between primary and alternate minifig photos.</p><div class="photo-animation-controls"><label class="settings-switch settings-switch-with-caption" for="photoAnimationsEnabled"><input id="photoAnimationsEnabled" type="checkbox"><span class="settings-switch-track" aria-hidden="true"><span class="settings-switch-on">On</span><span class="settings-switch-off">Off</span></span></label><label class="settings-photo-duration" for="photoDisplaySeconds"><strong>Timer</strong><span class="settings-photo-duration-field"><input id="photoDisplaySeconds" type="number" min="1" max="60" step="1" inputmode="numeric"><span class="settings-photo-stepper"><button type="button" data-photo-step="1" aria-label="Increase timer"><span class="material-symbols-rounded">keyboard_arrow_up</span></button><button type="button" data-photo-step="-1" aria-label="Decrease timer"><span class="material-symbols-rounded">keyboard_arrow_down</span></button></span></span><span class="settings-photo-seconds">sec.</span></label></div>';const photoAnimationToggle=photoAnimationSetting.querySelector('#photoAnimationsEnabled'),photoDisplaySeconds=photoAnimationSetting.querySelector('#photoDisplaySeconds'),photoAnimationsEnabled=()=>localStorage.getItem('minifig-photo-animations')!=='false',preferredPhotoDisplaySeconds=()=>{const value=Number(localStorage.getItem('minifig-photo-display-seconds')||2);return Number.isFinite(value)?Math.max(1,Math.min(60,value)):2};function applyPhotoAnimationPreference(){const enabled=photoAnimationsEnabled(),seconds=preferredPhotoDisplaySeconds();document.body.classList.toggle('photo-animations-disabled',!enabled);document.documentElement.style.setProperty('--photo-cycle-duration',`${seconds*2}s`);photoAnimationToggle.checked=enabled;photoAnimationToggle.setAttribute('aria-checked',String(enabled));photoDisplaySeconds.value=String(seconds);photoDisplaySeconds.disabled=!enabled}function savePhotoDisplaySeconds(){const seconds=Math.max(1,Math.min(60,Number(photoDisplaySeconds.value)||2));localStorage.setItem('minifig-photo-display-seconds',String(seconds));applyPhotoAnimationPreference()}photoAnimationToggle.addEventListener('change',()=>{localStorage.setItem('minifig-photo-animations',String(photoAnimationToggle.checked));applyPhotoAnimationPreference()});photoDisplaySeconds.addEventListener('change',savePhotoDisplaySeconds);photoAnimationSetting.querySelectorAll('[data-photo-step]').forEach(button=>button.addEventListener('click',()=>{photoDisplaySeconds.value=String(Math.max(1,Math.min(60,Number(photoDisplaySeconds.value)+Number(button.dataset.photoStep))));savePhotoDisplaySeconds()}));applyPhotoAnimationPreference();
photoAnimationSetting.querySelector('p').textContent='Automatically switch between alternate minifig photos. Use timer value to select the display duration of each photo.';if(localStorage.getItem('minifig-photo-display-seconds')===null){localStorage.setItem('minifig-photo-display-seconds','3');applyPhotoAnimationPreference()}photoDisplaySeconds.max='9';function enforcePhotoTimerRange(){const seconds=Math.max(1,Math.min(9,Number(photoDisplaySeconds.value)||3));photoDisplaySeconds.value=String(seconds);localStorage.setItem('minifig-photo-display-seconds',String(seconds));document.documentElement.style.setProperty('--photo-cycle-duration',`${seconds*2}s`)}if(preferredPhotoDisplaySeconds()>9)enforcePhotoTimerRange();photoDisplaySeconds.addEventListener('input',()=>{if(Number(photoDisplaySeconds.value)>9)enforcePhotoTimerRange()});photoDisplaySeconds.addEventListener('change',enforcePhotoTimerRange);photoAnimationSetting.querySelectorAll('[data-photo-step]').forEach(button=>button.addEventListener('click',enforcePhotoTimerRange));
let desktopColumnsBaseline=String(preferredDesktopColumns()),stagedDesktopColumns=desktopColumnsBaseline,downloadedConfigPending=false;function updateApplySettingsWithColumns(){const current=editableSettings(),otherSettingsChanged=current.spreadsheet!==editableSettingsBaseline.spreadsheet||current.collections!==editableSettingsBaseline.collections,columnsChanged=stagedDesktopColumns!==desktopColumnsBaseline;applySettingsButton.disabled=!downloadedConfigPending&&!otherSettingsChanged&&!columnsChanged}[spreadsheetSettingsInput,collectionSettingsInput].forEach(input=>input.addEventListener('input',updateApplySettingsWithColumns));settingsToggle.addEventListener('click',()=>{downloadedConfigPending=false;queueMicrotask(()=>{desktopColumnsBaseline=String(preferredDesktopColumns());stagedDesktopColumns=desktopColumnsBaseline;updateApplySettingsWithColumns()})});window.addEventListener('collector-config-staged',event=>{const settings=event.detail?.settings||{},spreadsheetId=settings['minifig-spreadsheet-id']||'';downloadedConfigPending=true;spreadsheetSettingsInput.value=settings['minifig-spreadsheet-url']||(spreadsheetId?`https://docs.google.com/spreadsheets/d/${spreadsheetId}/`:spreadsheetSettingsInput.value);try{const collections=JSON.parse(settings['minifig-collections']||'[]');if(Array.isArray(collections)&&collections.length)collectionSettingsInput.value=collections.join('\n')}catch{}if(['3','4','5'].includes(settings['minifig-max-columns']))stagedDesktopColumns=settings['minifig-max-columns'];if(settings['minifig-photo-cutout']==='true'||settings['minifig-photo-cutout']==='false')photoCutoutToggle.checked=settings['minifig-photo-cutout']==='true';updateApplySettingsWithPhotoAnimation()});applySettingsButton.addEventListener('click',()=>{const spreadsheetValue=spreadsheetSettingsInput.value.trim(),spreadsheetIsValid=/\/spreadsheets\/d\/[a-zA-Z0-9_-]+/.test(spreadsheetValue)||/^[a-zA-Z0-9_-]{20,}$/.test(spreadsheetValue),collectionNames=collectionSettingsInput.value.split(/[\n,;]+/).map(clean).filter(Boolean);if(!spreadsheetIsValid||!collectionNames.length)return;localStorage.setItem('minifig-max-columns',stagedDesktopColumns);desktopColumnsBaseline=stagedDesktopColumns;downloadedConfigPending=false;applyDesktopColumns();settingsDialog.close();queueMicrotask(updateApplySettingsWithColumns)},{capture:true});
const originalPhotoAnimationControls=photoAnimationSetting.querySelector('.photo-animation-controls'),stagedPhotoAnimationControls=originalPhotoAnimationControls.cloneNode(true);originalPhotoAnimationControls.replaceWith(stagedPhotoAnimationControls);const stagedPhotoAnimationToggle=stagedPhotoAnimationControls.querySelector('#photoAnimationsEnabled'),stagedPhotoDisplaySeconds=stagedPhotoAnimationControls.querySelector('#photoDisplaySeconds');let photoAnimationBaselineEnabled=photoAnimationsEnabled(),photoAnimationBaselineSeconds=Math.min(9,preferredPhotoDisplaySeconds());function syncStagedPhotoAnimationControls(){stagedPhotoAnimationToggle.checked=photoAnimationBaselineEnabled;stagedPhotoDisplaySeconds.value=String(photoAnimationBaselineSeconds);stagedPhotoDisplaySeconds.disabled=!stagedPhotoAnimationToggle.checked}function stagedPhotoAnimationSeconds(){return Math.max(1,Math.min(9,Number(stagedPhotoDisplaySeconds.value)||3))}function photoAnimationSettingsChanged(){return stagedPhotoAnimationToggle.checked!==photoAnimationBaselineEnabled||stagedPhotoAnimationSeconds()!==photoAnimationBaselineSeconds}function displayChoiceSettingsChanged(){return stagedDisplayCurrency!==displayCurrencyBaseline||stagedPlaceholderStyle!==placeholderStyleBaseline}function updateApplySettingsWithPhotoAnimation(){updateApplySettingsWithColumns();if(photoAnimationSettingsChanged()||displayChoiceSettingsChanged()||photoCutoutToggle.checked!==photoCutoutEnabled())applySettingsButton.disabled=false}stagedPhotoAnimationToggle.addEventListener('change',()=>{stagedPhotoDisplaySeconds.disabled=!stagedPhotoAnimationToggle.checked;updateApplySettingsWithPhotoAnimation()});stagedPhotoDisplaySeconds.addEventListener('input',()=>{if(Number(stagedPhotoDisplaySeconds.value)>9)stagedPhotoDisplaySeconds.value='9';updateApplySettingsWithPhotoAnimation()});stagedPhotoDisplaySeconds.addEventListener('change',()=>{stagedPhotoDisplaySeconds.value=String(stagedPhotoAnimationSeconds());updateApplySettingsWithPhotoAnimation()});stagedPhotoAnimationControls.querySelectorAll('[data-photo-step]').forEach(button=>button.addEventListener('click',()=>{stagedPhotoDisplaySeconds.value=String(Math.max(1,Math.min(9,stagedPhotoAnimationSeconds()+Number(button.dataset.photoStep))));updateApplySettingsWithPhotoAnimation()}));settingsToggle.addEventListener('click',()=>queueMicrotask(()=>{displayCurrencyBaseline=totalCurrency;stagedDisplayCurrency=displayCurrencyBaseline;placeholderStyleBaseline=preferredPlaceholderStyle();stagedPlaceholderStyle=placeholderStyleBaseline;syncDisplayCurrency();syncPlaceholderStyle();photoCutoutToggle.checked=photoCutoutEnabled();photoAnimationBaselineEnabled=photoAnimationsEnabled();photoAnimationBaselineSeconds=Math.min(9,preferredPhotoDisplaySeconds());syncStagedPhotoAnimationControls();updateApplySettingsWithPhotoAnimation()}));[spreadsheetSettingsInput,collectionSettingsInput].forEach(control=>{control.addEventListener('input',()=>queueMicrotask(updateApplySettingsWithPhotoAnimation));control.addEventListener('change',()=>queueMicrotask(updateApplySettingsWithPhotoAnimation))});applySettingsButton.addEventListener('click',()=>{totalCurrency=stagedDisplayCurrency;localStorage.setItem('minifig-total-currency',totalCurrency);if(totalCurrency!=='EUR'&&!exchangeRates[totalCurrency])ratesReady=false;displayCurrencyBaseline=totalCurrency;localStorage.setItem('minifig-placeholder-style',stagedPlaceholderStyle);placeholderStyleBaseline=stagedPlaceholderStyle;applyPlaceholderPreference();updateStats();loadExchangeRates();applyPhotoCutoutPreference();localStorage.setItem('minifig-photo-animations',String(stagedPhotoAnimationToggle.checked));localStorage.setItem('minifig-photo-display-seconds',String(stagedPhotoAnimationSeconds()));photoAnimationBaselineEnabled=stagedPhotoAnimationToggle.checked;photoAnimationBaselineSeconds=stagedPhotoAnimationSeconds();applyPhotoAnimationPreference()});syncStagedPhotoAnimationControls();
applySettingsButton.classList.add('settings-header-apply');function updateApplyButtonPresentation(){const enabled=!applySettingsButton.disabled;applySettingsButton.classList.toggle('has-changes',enabled);applySettingsButton.setAttribute('aria-label',enabled?'Apply Changes and Close':'Apply settings');applySettingsButton.setAttribute('title','Apply Changes and Close');applySettingsButton.innerHTML=`<span class="material-symbols-rounded" aria-hidden="true">check</span>${enabled?'<span class="apply-label">Apply and Close</span>':''}`}new MutationObserver(updateApplyButtonPresentation).observe(applySettingsButton,{attributes:true,attributeFilter:['disabled']});updateApplyButtonPresentation();const closeSettingsButton=$('#closeSettings');closeSettingsButton.setAttribute('title','Close Settings');settingsDialog.insertBefore(applySettingsButton,closeSettingsButton);
const openDetailWithConfirmedTagSuggestions=openDetail;openDetail=figure=>{openDetailWithConfirmedTagSuggestions(figure);document.querySelectorAll('[data-tag-suggestion]').forEach(button=>button.onclick=event=>{event.stopPropagation();const suggestedTag=clean(button.dataset.tagSuggestion);if(!suggestedTag)return;if(!customTagsFor(figure).some(tag=>tag.toLowerCase()===suggestedTag.toLowerCase()))customTagsByFigure[figure.id]=[...customTagsFor(figure),suggestedTag];const vocabulary=customTagVocabularyByCollection[activeCollection]||[];if(!vocabulary.some(tag=>tag.toLowerCase()===suggestedTag.toLowerCase()))customTagVocabularyByCollection[activeCollection]=[...vocabulary,suggestedTag];persistCustomTags();renderFilters();render();$('#detail').close();openDetail(figure)})};
const openDetailWithPhotoAnimation=openDetail;openDetail=figure=>{openDetailWithPhotoAnimation(figure);if(!figure.image||!figure.altImage)return;const pane=$('.detail-image'),primary=pane?.querySelector('img');if(!pane||!primary)return;primary.classList.add('detail-primary-image');const alternate=document.createElement('img');alternate.className='detail-alternate-image';alternate.src=imageSource(figure.altImage);alternate.alt=`${figure.name}, alternate view`;alternate.referrerPolicy='no-referrer';alternate.setAttribute('aria-hidden','true');const toggle=document.createElement('button');toggle.type='button';toggle.className='detail-add-photo detail-animation-toggle';toggle.title='Pause photo animation';toggle.setAttribute('aria-label','Pause photo animation');toggle.setAttribute('aria-pressed','false');toggle.innerHTML='<svg class="detail-media-icon" viewBox="0 0 38 38" aria-hidden="true"><defs><mask id="detailMediaCutout"><rect width="38" height="38" fill="white"/><g class="detail-media-icon-position" transform="translate(7 7)"><path class="detail-media-icon-shape" fill="black" d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z"/></g></mask></defs><circle cx="19" cy="19" r="19" fill="currentColor" opacity=".45" mask="url(#detailMediaCutout)"/></svg>';toggle.onclick=event=>{event.preventDefault();event.stopPropagation();const paused=pane.classList.toggle('animation-paused');toggle.setAttribute('aria-pressed',String(paused));toggle.title=paused?'Resume photo animation':'Pause photo animation';toggle.setAttribute('aria-label',toggle.title);toggle.querySelector('.detail-media-icon-shape').setAttribute('d',paused?'M8 5.7c0-.8.9-1.3 1.6-.8l8.1 5.3c.7.4.7 1.4 0 1.8l-8.1 5.3c-.7.5-1.6 0-1.6-.8V5.7z':'M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z');toggle.querySelector('.detail-media-icon-position').setAttribute('transform',paused?'translate(6.5 7.5) scale(1.0417)':'translate(7 7)')};const stage=document.createElement('div');stage.className='detail-photo-stage';primary.before(stage);stage.append(primary,alternate);alternate.onerror=()=>{alternate.remove();toggle.remove();primary.classList.remove('detail-primary-image');pane.classList.remove('has-alternate-images','animation-paused')};pane.classList.add('has-alternate-images');pane.append(toggle)};

const settingsTabs=document.createElement('div');settingsTabs.className='settings-tabs';settingsTabs.setAttribute('role','tablist');settingsTabs.setAttribute('aria-label','Settings sections');settingsTabs.innerHTML='<button type="button" id="settingsTabAccount" role="tab" aria-controls="settingsPanelAccount" data-settings-tab="account"><span class="material-symbols-rounded" aria-hidden="true">cloud</span><span>Backup/Restore</span></button><button type="button" id="settingsTabDisplay" role="tab" aria-controls="settingsPanelDisplay" data-settings-tab="display"><span class="material-symbols-rounded" aria-hidden="true">grid_view</span><span>Display</span></button>';
function makeSettingsPanel(id,labelledBy,name){const panel=document.createElement('div');panel.id=id;panel.className='settings-tab-panel';panel.dataset.settingsPanel=name;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',labelledBy);panel.tabIndex=0;return panel}
const accountSettingsPanel=makeSettingsPanel('settingsPanelAccount','settingsTabAccount','account'),displaySettingsPanel=makeSettingsPanel('settingsPanelDisplay','settingsTabDisplay','display');
const spreadsheetSettingsSection=spreadsheetSettingsInput.closest('section'),collectionNamesSettingsSection=collectionSettingsInput.closest('section');accountSettingsPanel.append(spreadsheetSettingsSection,googleSection,collectionNamesSettingsSection);displaySettingsPanel.append(photoCutoutSetting,displayCurrencySetting,placeholderStyleSetting,photoAnimationSetting);$('#settingsTitle').after(settingsTabs,accountSettingsPanel,displaySettingsPanel);setTimeout(()=>{const standaloneAbout=$('#aboutDialog'),aboutContent=standaloneAbout?.querySelector('.about-copy');$('#aboutToggle')?.remove();if(!aboutContent)return;const versionSection=document.createElement('section'),versionHeading=document.createElement('div'),versions=aboutContent.querySelector('.about-versions'),versionStatus=aboutContent.querySelector('.about-version-status'),refresh=aboutContent.querySelector('#refreshLatestVersion');versionSection.className='settings-version-setting';versionHeading.className='settings-version-heading';versionHeading.innerHTML='<h3>Version</h3>';refresh.replaceChildren(Object.assign(document.createElement('span'),{className:'material-symbols-rounded',textContent:'sync'}));refresh.setAttribute('aria-label','Refresh version');refresh.title='Refresh version';versionHeading.append(refresh);versionSection.append(versionHeading,versions,versionStatus);accountSettingsPanel.append(versionSection);standaloneAbout.remove();if(settingsDialog.open){checkAboutVersionWithoutUpdating();queueMicrotask(syncSettingsDialogHeight)}},0);
let activeSettingsTab='account';function activateSettingsTab(name=activeSettingsTab){activeSettingsTab=name;settingsTabs.style.setProperty('--settings-tab-index',String({account:0,display:1}[name]));settingsTabs.querySelectorAll('[role="tab"]').forEach(button=>{const selected=button.dataset.settingsTab===name;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1});document.querySelectorAll('.settings-tab-panel').forEach(panel=>panel.hidden=panel.dataset.settingsPanel!==name);if(name==='display')queueMicrotask(()=>{syncDesktopColumnsWidth();syncDesktopChoiceWidth();syncDisplayCurrency();syncPlaceholderStyle();applyPhotoAnimationPreference()})}
const settingsSwipeTabs=['account','display'];function animateSettingsTab(nextTab,direction){if(nextTab===activeSettingsTab)return;if(!matchMedia('(max-width: 600px)').matches){activateSettingsTab(nextTab);return}activateSettingsTab(nextTab);const panel=document.querySelector(`[data-settings-panel="${nextTab}"]`);panel?.animate([{transform:`translateX(${direction>0?'100%':'-100%'})`,opacity:.35},{transform:'translateX(0)',opacity:1}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'})}settingsTabs.addEventListener('click',event=>{const button=event.target.closest('[data-settings-tab]');if(!button)return;const currentIndex=settingsSwipeTabs.indexOf(activeSettingsTab),nextIndex=settingsSwipeTabs.indexOf(button.dataset.settingsTab);animateSettingsTab(button.dataset.settingsTab,nextIndex>currentIndex?1:-1)});settingsTabs.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;const tabs=[...settingsTabs.querySelectorAll('[role="tab"]')].filter(button=>getComputedStyle(button).display!=='none'),current=tabs.indexOf(document.activeElement);if(current<0)return;event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(current+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[next].focus();activateSettingsTab(tabs[next].dataset.settingsTab)});settingsToggle.addEventListener('click',()=>queueMicrotask(()=>activateSettingsTab(activeSettingsTab)));window.matchMedia('(max-width: 600px)').addEventListener('change',()=>activateSettingsTab(activeSettingsTab));activateSettingsTab();
let settingsSwipe=null;function finishSettingsSwipe(event){if(!settingsSwipe||event.pointerId!==settingsSwipe.pointerId)return;const swipe=settingsSwipe;settingsSwipe=null;const deltaX=event.clientX-swipe.startX,deltaY=event.clientY-swipe.startY;if(Math.abs(deltaX)<55||Math.abs(deltaX)<=Math.abs(deltaY)*1.2)return;const currentIndex=settingsSwipeTabs.indexOf(activeSettingsTab),nextIndex=currentIndex+(deltaX<0?1:-1);if(nextIndex<0||nextIndex>=settingsSwipeTabs.length)return;const nextTab=settingsSwipeTabs[nextIndex];animateSettingsTab(nextTab,deltaX<0?1:-1);settingsTabs.querySelector(`[data-settings-tab="${nextTab}"]`)?.focus({preventScroll:true})}document.querySelector('.settings-copy').addEventListener('pointerdown',event=>{if(!matchMedia('(max-width: 600px)').matches||event.pointerType==='mouse'||event.target.closest('button,input,select,textarea,a'))return;settingsSwipe={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY}});document.querySelector('.settings-copy').addEventListener('pointerup',finishSettingsSwipe);document.querySelector('.settings-copy').addEventListener('pointercancel',()=>{settingsSwipe=null});
function syncSettingsDialogHeight(){settingsDialog.classList.remove('is-scrollable');if(window.matchMedia('(max-width: 600px)').matches){settingsDialog.style.removeProperty('height');return}const selected=activeSettingsTab;settingsDialog.style.removeProperty('height');let naturalHeight=0;['account','display'].forEach(tab=>{activateSettingsTab(tab);naturalHeight=Math.max(naturalHeight,settingsDialog.scrollHeight+2)});naturalHeight+=24;const maxHeight=window.innerHeight-32;settingsDialog.classList.toggle('is-scrollable',naturalHeight>maxHeight);settingsDialog.style.height=`${Math.min(naturalHeight,maxHeight)}px`;activateSettingsTab(selected)}settingsToggle.addEventListener('click',()=>queueMicrotask(()=>{syncSettingsDialogHeight();checkAboutVersionWithoutUpdating()}));window.addEventListener('resize',()=>{if(settingsDialog.open)syncSettingsDialogHeight()});window.addEventListener('collector-google-auth',()=>{if(settingsDialog.open)queueMicrotask(syncSettingsDialogHeight)});

/* Collections are derived from the spreadsheet tabs; the textarea remains hidden for settings-sync compatibility. */
const INTERNAL_COLLECTION_SHEETS=new Set([SETTINGS_SHEET,PHOTO_FOLDER_REGISTRY_SHEET]);
const collectionManagerSection=document.createElement('section');
collectionManagerSection.className='collection-manager-setting';
collectionManagerSection.innerHTML='<div><h3>Collections</h3><p>Visible spreadsheet tabs are available automatically.</p></div><div><div id="detectedCollections" class="detected-collections" aria-live="polite"></div><button type="button" id="newCollectionButton"><span class="material-symbols-rounded" aria-hidden="true">add</span>New collection</button><p id="collectionManagerStatus" class="settings-status" role="status" aria-live="polite"></p></div>';
collectionNamesSettingsSection.hidden=true;
collectionNamesSettingsSection.append(collectionManagerSection);
const detectedCollections=$('#detectedCollections'),collectionManagerStatus=$('#collectionManagerStatus'),newCollectionButton=$('#newCollectionButton');
function updateCollectionManager(){detectedCollections.replaceChildren(...COLLECTIONS.map(name=>{const item=document.createElement('span');item.textContent=name;item.className=name===activeCollection?'active':'';return item}));newCollectionButton.disabled=SECRET_DEMO_MODE;newCollectionButton.title=SECRET_DEMO_MODE?'The demo is read-only.':''}
rebuildCollectionChoices=()=>{$('#collectionMenu').innerHTML=orderedCollectionMenuNames().map(name=>`<button type="button" draggable="${window.matchMedia('(min-width: 601px) and (pointer: fine)').matches}" data-collection="${escapeHtml(name)}"><span class="collection-edit-slot"><span class="material-symbols-rounded collection-current-check" aria-hidden="true">check</span><span class="material-symbols-rounded collection-rename" data-rename-collection="${escapeHtml(name)}" role="button" tabindex="0" aria-label="Rename ${escapeHtml(name)}" title="Rename collection">edit</span></span><span class="collection-name">${escapeHtml(name)}</span><span class="material-symbols-rounded collection-delete" data-delete-collection="${escapeHtml(name)}" role="button" tabindex="0" aria-label="Delete ${escapeHtml(name)}" title="Delete collection">close</span><span class="material-symbols-rounded collection-swipe-feedback collection-swipe-trash" aria-hidden="true">delete</span><span class="material-symbols-rounded collection-swipe-feedback collection-swipe-edit" aria-hidden="true">edit</span></button>`).join('')+'<button type="button" class="collection-menu-new" data-new-collection><span class="material-symbols-rounded" aria-hidden="true">add</span><span class="collection-name">New Collection</span></button>';updateCollectionMenu();updateCollectionManager()};
async function spreadsheetCollectionSheets(){const response=await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}?fields=sheets.properties(sheetId,title,index,hidden,sheetType,gridProperties(columnCount,rowCount))`),sheets=(await response.json()).sheets||[];return sheets.filter(sheet=>{const properties=sheet.properties||{};return properties.sheetType==='GRID'&&!properties.hidden&&!INTERNAL_COLLECTION_SHEETS.has(properties.title)&&!isReservedCatalogueTab(properties.title)&&!properties.title.startsWith('_')}).sort((a,b)=>a.properties.index-b.properties.index)}
async function discoverSpreadsheetCollections({switchIfNeeded=true}={}){const sheets=await spreadsheetCollectionSheets(),names=sheets.map(sheet=>sheet.properties.title);if(canReadBricksetCollection()&&!names.includes('Brickset'))names.push('Brickset');if(!names.length)throw Error('This spreadsheet has no visible collection sheets.');COLLECTIONS=names;localStorage.setItem('minifig-collections',JSON.stringify(names));collectionSettingsInput.value=names.join('\n');const needsSwitch=!names.includes(activeCollection);if(needsSwitch){activeCollection=names[0];localStorage.setItem('minifig-collection',activeCollection)}rebuildCollectionChoices();if(needsSwitch&&switchIfNeeded){figures=[];$('#catalogue').replaceChildren();load()}return sheets}
const newCollectionDialog=$('#newCollectionDialog'),newCollectionForm=$('#newCollectionForm'),newCollectionName=$('#newCollectionName'),newCollectionStatus=$('#newCollectionStatus'),createNewCollection=$('#createNewCollection');let newCollectionTemplateSheet=null;
function closeNewCollection(){if(!createNewCollection.disabled)newCollectionDialog.close()}
async function cloneCollectionSheet(templateSheetId,name,columnCount){const base=`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`,copyResponse=await sheetsRequest(`${base}/sheets/${templateSheetId}:copyTo`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({destinationSpreadsheetId:SHEET_ID})}),createdSheet=await copyResponse.json();if(createdSheet?.sheetId==null)throw Error('Google Sheets did not return the copied sheet ID.');await sheetsRequest(`${base}:batchUpdate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requests:[{updateSheetProperties:{properties:{sheetId:createdSheet.sheetId,title:name},fields:'title'}}]})});const escapedName=name.replace(/'/g,"''"),lastColumn=sheetColumn(columnCount-1);await sheetsRequest(`${base}/values/${encodeURIComponent(`'${escapedName}'!A2:${lastColumn}`)}:clear`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});return createdSheet}
const normalizedCollectionName=name=>clean(name).replace(/\s+/g,' ').toLocaleLowerCase();
async function assertCollectionNameAvailable(name){const wanted=normalizedCollectionName(name),metadataResponse=await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}?fields=sheets.properties.title`),sheets=(await metadataResponse.json()).sheets||[],matchingSheet=sheets.find(sheet=>normalizedCollectionName(sheet.properties?.title)===wanted);if(matchingSheet)throw Error(`A spreadsheet sheet named “${matchingSheet.properties.title}” already exists.`);}
async function openNewCollection(){closeCollectionMenu();closeHeaderMenu();if(SECRET_DEMO_MODE){collectionManagerStatus.textContent='The demo is read-only.';return}newCollectionStatus.textContent='';newCollectionName.value='';try{const sheets=await discoverSpreadsheetCollections({switchIfNeeded:false});newCollectionTemplateSheet=sheets[0];newCollectionDialog.showModal();newCollectionName.focus()}catch(error){collectionManagerStatus.textContent=error.message}}
newCollectionButton.onclick=openNewCollection;
document.addEventListener('click',event=>{if(event.target.closest('[data-new-collection]'))openNewCollection()});
$('#closeNewCollection').onclick=closeNewCollection;$('#cancelNewCollection').onclick=closeNewCollection;newCollectionDialog.addEventListener('click',event=>{if(event.target===newCollectionDialog)closeNewCollection()});
newCollectionForm.onsubmit=async event=>{event.preventDefault();const name=clean(newCollectionName.value),existing=COLLECTIONS.find(item=>normalizedCollectionName(item)===normalizedCollectionName(name)),templateSheetId=newCollectionTemplateSheet?.properties?.sheetId,columnCount=newCollectionTemplateSheet?.properties?.gridProperties?.columnCount||26;if(!name){newCollectionStatus.textContent='Enter a collection name.';return}if(templateSheetId==null){newCollectionStatus.textContent='No existing collection sheet is available to provide the header structure.';return}if(name.length>100||/[\[\]:*?\/\\]/.test(name)){newCollectionStatus.textContent='Use a name of up to 100 characters without [ ] : * ? / or \\.';return}if(existing){newCollectionStatus.textContent=`${existing} already exists.`;return}createNewCollection.disabled=true;newCollectionStatus.textContent='Checking collection name…';let newSheetId='',folderId='';try{await assertCollectionNameAvailable(name);newCollectionStatus.textContent='Creating spreadsheet tab…';const createdSheet=await cloneCollectionSheet(templateSheetId,name,columnCount);newSheetId=createdSheet.sheetId;newCollectionStatus.textContent='Creating photo folder…';const rootFolderId=await spreadsheetRootFolderId(),folderResponse=await sheetsRequest('https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,mimeType:'application/vnd.google-apps.folder',parents:[rootFolderId]})});folderId=(await folderResponse.json()).id;if(!folderId)throw Error('Google Drive did not return the new folder ID.');await savePhotoFolderRegistration(name,folderId);COLLECTIONS=[...COLLECTIONS,name];localStorage.setItem('minifig-collections',JSON.stringify(COLLECTIONS));collectionSettingsInput.value=COLLECTIONS.join('\n');rebuildCollectionChoices();newCollectionDialog.close();selectCollection(name);collectionManagerStatus.textContent=`Created ${name} and its photo folder.`}catch(error){if(folderId)await deleteDriveFile(folderId);if(newSheetId!=='')try{await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}:batchUpdate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requests:[{deleteSheet:{sheetId:newSheetId}}]})})}catch(rollbackError){console.warn('Could not remove the incomplete collection sheet.',rollbackError)}newCollectionStatus.textContent=error.message}finally{createNewCollection.disabled=false}};
settingsToggle.addEventListener('click',async()=>{updateCollectionManager();if(!sheetsAccessToken)return;collectionManagerStatus.textContent='Reading spreadsheet tabs…';try{await discoverSpreadsheetCollections();collectionManagerStatus.textContent=`Found ${COLLECTIONS.length} collection${COLLECTIONS.length===1?'':'s'}.`}catch(error){collectionManagerStatus.textContent=error.message}queueMicrotask(syncSettingsDialogHeight)});
window.addEventListener('collector-google-auth',event=>{if(!event.detail?.accessToken)return;queueMicrotask(()=>refreshCollectionsFromSpreadsheet())});
rebuildCollectionChoices();
let collectionRefreshPromise=null,lastCollectionRefresh=0;
function refreshCollectionsFromSpreadsheet(){if(collectionRefreshPromise)return collectionRefreshPromise;if(!sheetsAccessToken)return Promise.resolve();collectionRefreshPromise=(async()=>{await discoverSpreadsheetCollections();lastCollectionRefresh=Date.now()})().catch(error=>{console.warn('Could not refresh spreadsheet collections.',error);collectionManagerStatus.textContent=`Could not refresh collections: ${error.message}`}).finally(()=>{collectionRefreshPromise=null});return collectionRefreshPromise}
$('#collectionToggle').onclick = event => {
  event.stopPropagation();
  const menu = $('#collectionMenu');
  const opening = menu.hidden;
  menu.hidden = !opening;
  event.currentTarget.setAttribute('aria-expanded', String(opening));
  if (opening && sheetsAccessToken) void refreshCollectionsFromSpreadsheet();
};
async function deleteCollection(collection,{onCancel}={}){
  if(COLLECTIONS.length<=1){collectionManagerStatus.textContent='The final collection cannot be deleted.';return}
  const confirmed=await askConfirmation(`Delete “${collection}”, its spreadsheet tab, and its photo folder if it is not shared with another collection? This is permanent and cannot be recovered.`,'Delete collection');
  if(!confirmed){onCancel?.();return}
  closeCollectionMenu();
  const counter=$('#resultCount');
  counter.textContent=`Deleting ${collection}…`;
  try{
    await restoreSheetsAccess();
    const base=`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`;
    const response=await sheetsRequest(`${base}?fields=sheets.properties(sheetId,title)`);
    const sheets=(await response.json()).sheets||[];
    const sheetId=sheets.find(sheet=>sheet.properties?.title===collection)?.properties?.sheetId;
    if(sheetId==null)throw Error(`The ${collection} sheet no longer exists.`);
    const context=workbookPreferencesContext();
    const preferences=await context.update();
    const folderId=preferences.photoFolders[String(sheetId)];
    const requests=[{deleteSheet:{sheetId}}];
    context.assertCurrent();
    await sheetsRequest(base+':batchUpdate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requests})});
    let cleanupError=null,shared=false;
    try{
      const updated=await context.update({remove:String(sheetId)});
      shared=!!folderId&&Object.values(updated.photoFolders).includes(folderId);
      if(folderId&&!shared)await deleteDriveFileStrict(folderId);
    }catch(error){cleanupError=error}
    if(SHEET_ID!==context.spreadsheetId||window.collectorFirebaseUser!==context.uid)return;
    queueWorkbookPreferencesSync();
    COLLECTIONS=COLLECTIONS.filter(name=>name!==collection);
    localStorage.setItem('minifig-collections',JSON.stringify(COLLECTIONS));
    collectionSettingsInput.value=COLLECTIONS.join('\n');
    const deletedActive=activeCollection===collection;
    if(deletedActive){
      activeCollection=COLLECTIONS[0];
      localStorage.setItem('minifig-collection',activeCollection);
      figures=[];
      $('#catalogue').replaceChildren();
    }
    rebuildCollectionChoices();
    if(deletedActive)load();
    if(cleanupError)counter.textContent=collection+' was deleted. Cleanup could not finish: '+cleanupError.message;
    else if(shared)counter.textContent=`${collection} was deleted. Its photo folder is still used by another collection.`;
    else counter.textContent=folderId?`${collection} and its photo folder were deleted.`:`${collection} was deleted.`;
  }catch(error){counter.textContent=`Could not delete ${collection}: ${error.message}`}
}
const collectionMenuElement=$('#collectionMenu');collectionMenuElement.addEventListener('click',event=>{const control=event.target.closest('[data-delete-collection]');if(!control)return;event.preventDefault();event.stopImmediatePropagation();deleteCollection(control.dataset.deleteCollection)},true);collectionMenuElement.addEventListener('keydown',event=>{const control=event.target.closest('[data-delete-collection]');if(control&&(event.key==='Enter'||event.key===' ')){event.preventDefault();event.stopImmediatePropagation();deleteCollection(control.dataset.deleteCollection)}},true);

const COLLECTION_SCHEMA_VERSION=1,COLLECTION_SCHEMA=[{name:'#',width:55},{name:'Name',width:220},{name:'Character',width:180},{name:'Brand',width:130},{name:'Est. Value',width:110},{name:'Currency',width:90},{name:'Origin',width:160},{name:'Owned',width:90},{name:'Status',width:90},{name:'Photo URL',width:360},{name:'ALT Photo URL',width:360}];
const collectionOnboardingDialog=$('#collectionOnboardingDialog'),collectionOnboardingForm=$('#collectionOnboardingForm'),collectionOnboardingName=$('#collectionOnboardingName'),collectionOnboardingStatus=$('#collectionOnboardingStatus'),createFirstCollectionButton=$('#createFirstCollection');let collectionOnboardingRequested=false;
async function initializeFirstCollectionSpreadsheet(spreadsheetId,collection){const base=`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}`,metadataResponse=await sheetsRequest(`${base}?fields=sheets.properties(sheetId,title)`),firstSheet=(await metadataResponse.json()).sheets?.[0]?.properties;if(firstSheet?.sheetId==null)throw Error('The new spreadsheet has no initial sheet.');const columnRequests=COLLECTION_SCHEMA.map((column,index)=>({updateDimensionProperties:{range:{sheetId:firstSheet.sheetId,dimension:'COLUMNS',startIndex:index,endIndex:index+1},properties:{pixelSize:column.width},fields:'pixelSize'}}));await sheetsRequest(`${base}:batchUpdate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requests:[{updateSheetProperties:{properties:{sheetId:firstSheet.sheetId,title:collection,gridProperties:{columnCount:COLLECTION_SCHEMA.length,frozenRowCount:1}},fields:'title,gridProperties.columnCount,gridProperties.frozenRowCount'}},{repeatCell:{range:{sheetId:firstSheet.sheetId,startRowIndex:0,endRowIndex:1,startColumnIndex:0,endColumnIndex:COLLECTION_SCHEMA.length},cell:{userEnteredFormat:{textFormat:{bold:true},horizontalAlignment:'CENTER'}},fields:'userEnteredFormat.textFormat.bold,userEnteredFormat.horizontalAlignment'}},...columnRequests]})});await sheetsRequest(`${base}/values/${encodeURIComponent(`'${collection.replace(/'/g,"''")}'!A1`)}?valueInputOption=RAW`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[COLLECTION_SCHEMA.map(column=>column.name)]})})}
async function createFirstCollection(collection){const previousSheetId=SHEET_ID;let rootFolderId='';try{await restoreSheetsAccess();collectionOnboardingStatus.textContent='Creating your Google Drive folder…';const rootResponse=await sheetsRequest('https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Custom Minifigs Collector',mimeType:'application/vnd.google-apps.folder'})});rootFolderId=(await rootResponse.json()).id;if(!rootFolderId)throw Error('Google Drive did not return the new root folder ID.');collectionOnboardingStatus.textContent='Creating your spreadsheet…';const spreadsheetResponse=await sheetsRequest('https://www.googleapis.com/drive/v3/files?fields=id,webViewLink&supportsAllDrives=true',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'CMCollectorDB',mimeType:'application/vnd.google-apps.spreadsheet',parents:[rootFolderId]})}),spreadsheet=await spreadsheetResponse.json();if(!spreadsheet.id)throw Error('Google Drive did not return the new spreadsheet ID.');SHEET_ID=spreadsheet.id;await initializeFirstCollectionSpreadsheet(SHEET_ID,collection);collectionOnboardingStatus.textContent='Creating the first photo folder…';const folderResponse=await sheetsRequest('https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:collection,mimeType:'application/vnd.google-apps.folder',parents:[rootFolderId]})}),photoFolderId=(await folderResponse.json()).id;if(!photoFolderId)throw Error('Google Drive did not return the photo folder ID.');await savePhotoFolderRegistration(collection,photoFolderId);const spreadsheetUrl=spreadsheet.webViewLink||`https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`;COLLECTIONS=[collection];activeCollection=collection;localStorage.setItem('minifig-spreadsheet-id',SHEET_ID);localStorage.setItem('minifig-spreadsheet-url',spreadsheetUrl);localStorage.setItem('minifig-collections',JSON.stringify(COLLECTIONS));localStorage.setItem('minifig-collection',collection);localStorage.setItem('minifig-collection-schema-version',String(COLLECTION_SCHEMA_VERSION));spreadsheetSettingsInput.value=spreadsheetUrl;collectionSettingsInput.value=collection;rebuildCollectionChoices();figures=[];$('#catalogue').replaceChildren();collectionOnboardingDialog.close();window.dispatchEvent(new CustomEvent('collector-onboarding-complete',{detail:{spreadsheetId:SHEET_ID,collection,schemaVersion:COLLECTION_SCHEMA_VERSION}}));load()}catch(error){SHEET_ID=previousSheetId;if(rootFolderId)try{await sheetsRequest(`https://www.googleapis.com/drive/v3/files/${rootFolderId}?supportsAllDrives=true`,{method:'DELETE'})}catch(rollbackError){console.warn('Could not remove the incomplete onboarding folder.',rollbackError)}throw error}}
window.addEventListener('collector-onboarding-needed',event=>{if(collectionOnboardingRequested||SHEET_ID!==DEFAULT_SHEET_ID)return;collectionOnboardingRequested=true;if(settingsDialog.open)settingsDialog.close();const explanation=collectionOnboardingDialog.querySelector('form > p');if(explanation&&event.detail?.reason==='spreadsheet-not-found')explanation.textContent='No Custom Minifigs Collector spreadsheet was found in your Google Drive. Choose a name for your first collection and the spreadsheet and photo folder will be created automatically.';collectionOnboardingStatus.textContent='Ready to create your personal spreadsheet.';collectionOnboardingName.value='';collectionOnboardingDialog.showModal();collectionOnboardingName.focus()});
collectionOnboardingDialog.addEventListener('cancel',event=>event.preventDefault());
collectionOnboardingForm.onsubmit=async event=>{event.preventDefault();const name=clean(collectionOnboardingName.value);if(!name){collectionOnboardingStatus.textContent='Enter your first collection name.';return}if(name.length>100||/[\[\]:*?\/\\]/.test(name)){collectionOnboardingStatus.textContent='Use a name of up to 100 characters without [ ] : * ? / or \\.';return}createFirstCollectionButton.disabled=true;try{await createFirstCollection(name)}catch(error){collectionOnboardingStatus.textContent=error.message}finally{createFirstCollectionButton.disabled=false}};

const mobileCameraDialog=$('#mobileCameraDialog'),mobileCameraVideo=$('#mobileCameraVideo'),mobileCameraStage=$('#mobileCameraStage'),mobileCameraFocus=$('#mobileCameraFocus'),mobileCameraStatus=$('#mobileCameraStatus'),captureMobileCamera=$('#captureMobileCamera');let mobileCameraStream=null,mobileCameraFigure=null,mobileCameraZoom=1,mobileCameraPinching=false,mobileCameraPinchDistance=0,mobileCameraPinchZoom=1;const mobileCameraPointers=new Map();
function setMobileCameraZoom(zoom){mobileCameraZoom=Math.max(1,Math.min(4,zoom));mobileCameraStage.style.setProperty('--camera-zoom',mobileCameraZoom)}
function stopMobileCamera(){mobileCameraStream?.getTracks().forEach(track=>track.stop());mobileCameraStream=null;mobileCameraVideo.srcObject=null;mobileCameraPointers.clear();mobileCameraPinching=false;setMobileCameraZoom(1)}
function closeMobileCamera(){stopMobileCamera();if(mobileCameraDialog.open)mobileCameraDialog.close()}
async function uploadMobileCameraPhoto(photo,figure){const counter=$('#resultCount');counter.classList.add('photo-uploading');counter.textContent=`Uploading photo for ${figure.name}…`;let uploadedPhoto=null;try{uploadedPhoto=await uploadFigurePhoto(photo,figure);await saveFigurePhoto(figure,uploadedPhoto.url);figure.image=uploadedPhoto.url;counter.textContent='Photo saved.';render()}catch(error){counter.textContent=`Photo upload failed: ${error.message}`;console.error(error)}finally{counter.classList.remove('photo-uploading')}}
async function openMobileCamera(figure){mobileCameraFigure=figure;setMobileCameraZoom(1);mobileCameraStatus.textContent='Starting camera…';captureMobileCamera.disabled=true;mobileCameraDialog.showModal();try{mobileCameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:2560}}});mobileCameraVideo.srcObject=mobileCameraStream;await mobileCameraVideo.play();mobileCameraStatus.textContent='Keep the minifig inside the square. Pinch to zoom or tap to focus.';captureMobileCamera.disabled=false}catch(error){closeMobileCamera();const fallbackOpenAddPhoto=openPhotoPickerForFigure;fallbackOpenAddPhoto(figure)}}
const openPhotoPickerForFigure=openAddPhoto;openAddPhoto=figure=>{if(window.matchMedia('(max-width: 600px)').matches&&navigator.mediaDevices?.getUserMedia){openMobileCamera(figure);return}openPhotoPickerForFigure(figure)};
captureMobileCamera.onclick=async()=>{const figure=mobileCameraFigure,sourceWidth=mobileCameraVideo.videoWidth,sourceHeight=mobileCameraVideo.videoHeight;if(!figure||!sourceWidth||!sourceHeight){mobileCameraStatus.textContent='The camera image is not ready yet.';return}captureMobileCamera.disabled=true;mobileCameraStatus.textContent='Cropping photo…';const guideRatio=Math.max(.5,Math.min(1,(mobileCameraStage.clientWidth-36)/mobileCameraStage.clientWidth)),sourceSquare=Math.min(sourceWidth,sourceHeight)*guideRatio/mobileCameraZoom,sourceX=(sourceWidth-sourceSquare)/2,sourceY=(sourceHeight-sourceSquare)/2,outputSize=Math.min(2048,Math.round(sourceSquare)),canvas=document.createElement('canvas');canvas.width=outputSize;canvas.height=outputSize;canvas.getContext('2d').drawImage(mobileCameraVideo,sourceX,sourceY,sourceSquare,sourceSquare,0,0,outputSize,outputSize);try{const photo=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('The captured photo could not be converted to PNG.')),'image/png'));closeMobileCamera();await uploadMobileCameraPhoto(photo,figure)}catch(error){mobileCameraStatus.textContent=error.message;captureMobileCamera.disabled=false}};
function mobileCameraPointerDistance(){const points=[...mobileCameraPointers.values()];return points.length<2?0:Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y)}
async function focusMobileCamera(x,y){mobileCameraFocus.style.left=`${x}px`;mobileCameraFocus.style.top=`${y}px`;mobileCameraFocus.classList.remove('visible');void mobileCameraFocus.offsetWidth;mobileCameraFocus.classList.add('visible');const track=mobileCameraStream?.getVideoTracks?.()[0];if(!track?.applyConstraints)return;try{const capabilities=track.getCapabilities?.()||{},advanced={},rect=mobileCameraStage.getBoundingClientRect();if('pointsOfInterest'in capabilities)advanced.pointsOfInterest=[{x:(x/rect.width)*mobileCameraVideo.videoWidth,y:(y/rect.height)*mobileCameraVideo.videoHeight}];if(Array.isArray(capabilities.focusMode)&&capabilities.focusMode.includes('single-shot'))advanced.focusMode='single-shot';if(Object.keys(advanced).length)await track.applyConstraints({advanced:[advanced]})}catch(error){console.debug('Tap-to-focus is not supported by this camera.',error)}}
mobileCameraStage.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse'&&event.button!==0)return;event.preventDefault();mobileCameraStage.setPointerCapture?.(event.pointerId);mobileCameraPointers.set(event.pointerId,{x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY});if(mobileCameraPointers.size===2){mobileCameraPinching=true;mobileCameraPinchDistance=mobileCameraPointerDistance();mobileCameraPinchZoom=mobileCameraZoom}});
mobileCameraStage.addEventListener('pointermove',event=>{const point=mobileCameraPointers.get(event.pointerId);if(!point)return;event.preventDefault();point.x=event.clientX;point.y=event.clientY;if(mobileCameraPointers.size>=2&&mobileCameraPinchDistance){const distance=mobileCameraPointerDistance();setMobileCameraZoom(mobileCameraPinchZoom*(distance/mobileCameraPinchDistance))}});
function finishMobileCameraPointer(event){const point=mobileCameraPointers.get(event.pointerId);if(!point)return;event.preventDefault();const wasPinching=mobileCameraPinching,moved=Math.hypot(event.clientX-point.startX,event.clientY-point.startY);mobileCameraPointers.delete(event.pointerId);if(!mobileCameraPointers.size)mobileCameraPinching=false;if(!wasPinching&&moved<12){const rect=mobileCameraStage.getBoundingClientRect();focusMobileCamera(event.clientX-rect.left,event.clientY-rect.top)}}
mobileCameraStage.addEventListener('pointerup',finishMobileCameraPointer);mobileCameraStage.addEventListener('pointercancel',finishMobileCameraPointer);
$('#cancelMobileCamera').onclick=closeMobileCamera;$('#openNativeCamera').onclick=()=>{const figure=mobileCameraFigure;closeMobileCamera();if(figure)openPhotoPickerForFigure(figure)};mobileCameraDialog.addEventListener('cancel',event=>{event.preventDefault();closeMobileCamera()});mobileCameraDialog.addEventListener('click',event=>{if(event.target===mobileCameraDialog)closeMobileCamera()});

// On mobile, capture with the phone's native camera first, then adjust a square crop here.
const uploadChosenPhotoDirectly=desktopFigurePhoto.onchange,mobileCropSurface=$('#mobileCropSurface'),mobileCropImage=$('#mobileCropImage');let mobileCropUrl='',mobileCropBaseScale=1,mobileCropZoom=1,mobileCropX=0,mobileCropY=0,mobileCropGesture=null;const mobileCropPointers=new Map();
function mobileCropGuide(){const inset=18,width=mobileCameraStage.clientWidth,height=mobileCameraStage.clientHeight;return{inset,width,height,size:Math.min(width,height)-inset*2}}
function clampMobileCrop(){const guide=mobileCropGuide(),width=mobileCropImage.naturalWidth*mobileCropBaseScale*mobileCropZoom,height=mobileCropImage.naturalHeight*mobileCropBaseScale*mobileCropZoom;mobileCropX=Math.max((guide.size-width)/2,Math.min((width-guide.size)/2,mobileCropX));mobileCropY=Math.max((guide.size-height)/2,Math.min((height-guide.size)/2,mobileCropY))}
function renderMobileCrop(){clampMobileCrop();mobileCropImage.style.width=`${mobileCropImage.naturalWidth*mobileCropBaseScale}px`;mobileCropImage.style.height=`${mobileCropImage.naturalHeight*mobileCropBaseScale}px`;mobileCropImage.style.left=`calc(50% + ${mobileCropX}px)`;mobileCropImage.style.top=`calc(50% + ${mobileCropY}px)`;mobileCropImage.style.transform=`translate(-50%,-50%) scale(${mobileCropZoom})`}
function clearMobileCrop(){mobileCropPointers.clear();mobileCropGesture=null;if(mobileCropUrl?.startsWith('blob:'))URL.revokeObjectURL(mobileCropUrl);mobileCropUrl='';mobileCropImage.classList.remove('ready');mobileCropImage.removeAttribute('src');desktopFigurePhoto.value=''}
function closeMobileCrop(){clearMobileCrop();closeMobileCamera()}
function openMobileCrop(file,figure){stopMobileCamera();mobileCameraFigure=figure;mobileCropZoom=1;mobileCropX=0;mobileCropY=0;mobileCropImage.classList.remove('ready');mobileCameraStatus.textContent='Loading photo…';captureMobileCamera.disabled=true;if(!mobileCameraDialog.open)mobileCameraDialog.showModal();const reader=new FileReader();reader.onerror=()=>{mobileCameraStatus.textContent='This photo could not be read. Please try taking it again.'};reader.onload=()=>{mobileCropUrl=String(reader.result||'');mobileCropImage.onload=()=>requestAnimationFrame(()=>{if(!mobileCropImage.naturalWidth||!mobileCameraStage.clientWidth){mobileCameraStatus.textContent='The crop preview could not be prepared. Please try again.';return}const guide=mobileCropGuide();mobileCropBaseScale=Math.max(guide.size/mobileCropImage.naturalWidth,guide.size/mobileCropImage.naturalHeight);renderMobileCrop();mobileCropImage.classList.add('ready');mobileCameraStatus.textContent='';captureMobileCamera.disabled=false});mobileCropImage.onerror=()=>{mobileCameraStatus.textContent='This photo format cannot be previewed. Please use JPEG or PNG.'};mobileCropImage.src=mobileCropUrl};reader.readAsDataURL(file)}
openAddPhoto=figure=>openPhotoPickerForFigure(figure);
desktopFigurePhoto.onchange=function(event){const file=desktopFigurePhoto.files[0],figure=photoFigure;if(!file||!figure)return;if(!window.matchMedia('(max-width: 600px)').matches){uploadChosenPhotoDirectly.call(desktopFigurePhoto,event);return}openMobileCrop(file,figure)};
function mobileCropPointDistance(){const points=[...mobileCropPointers.values()];return points.length<2?0:Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y)}
function mobileCropMidpoint(){const points=[...mobileCropPointers.values()];return points.length<2?{x:0,y:0}:{x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2}}
mobileCropSurface.addEventListener('pointerdown',event=>{event.preventDefault();event.stopPropagation();mobileCropSurface.setPointerCapture?.(event.pointerId);mobileCropPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});if(mobileCropPointers.size===1)mobileCropGesture={x:event.clientX,y:event.clientY,cropX:mobileCropX,cropY:mobileCropY};else if(mobileCropPointers.size===2){const midpoint=mobileCropMidpoint();mobileCropGesture={distance:mobileCropPointDistance(),midpoint,zoom:mobileCropZoom,cropX:mobileCropX,cropY:mobileCropY}}});
mobileCropSurface.addEventListener('pointermove',event=>{const point=mobileCropPointers.get(event.pointerId);if(!point||!mobileCropGesture)return;event.preventDefault();event.stopPropagation();point.x=event.clientX;point.y=event.clientY;if(mobileCropPointers.size===1){mobileCropX=mobileCropGesture.cropX+event.clientX-mobileCropGesture.x;mobileCropY=mobileCropGesture.cropY+event.clientY-mobileCropGesture.y}else{const midpoint=mobileCropMidpoint(),distance=mobileCropPointDistance();mobileCropZoom=Math.max(1,Math.min(4,mobileCropGesture.zoom*(distance/mobileCropGesture.distance)));mobileCropX=mobileCropGesture.cropX+midpoint.x-mobileCropGesture.midpoint.x;mobileCropY=mobileCropGesture.cropY+midpoint.y-mobileCropGesture.midpoint.y}renderMobileCrop()});
function finishMobileCropPointer(event){if(!mobileCropPointers.has(event.pointerId))return;event.preventDefault();event.stopPropagation();mobileCropPointers.delete(event.pointerId);if(mobileCropPointers.size===1){const point=[...mobileCropPointers.values()][0];mobileCropGesture={x:point.x,y:point.y,cropX:mobileCropX,cropY:mobileCropY}}else mobileCropGesture=null}
mobileCropSurface.addEventListener('pointerup',finishMobileCropPointer);mobileCropSurface.addEventListener('pointercancel',finishMobileCropPointer);
captureMobileCamera.onclick=async()=>{const figure=mobileCameraFigure;if(!figure||!mobileCropImage.naturalWidth)return;captureMobileCamera.disabled=true;mobileCameraStatus.textContent='Preparing square photo…';const guide=mobileCropGuide(),displayWidth=mobileCropImage.naturalWidth*mobileCropBaseScale*mobileCropZoom,displayHeight=mobileCropImage.naturalHeight*mobileCropBaseScale*mobileCropZoom,imageLeft=guide.width/2+mobileCropX-displayWidth/2,imageTop=guide.height/2+mobileCropY-displayHeight/2,sourceX=(guide.inset-imageLeft)/displayWidth*mobileCropImage.naturalWidth,sourceY=(guide.inset-imageTop)/displayHeight*mobileCropImage.naturalHeight,sourceSize=guide.size/displayWidth*mobileCropImage.naturalWidth,outputSize=Math.min(1254,Math.max(1,Math.round(sourceSize))),canvas=document.createElement('canvas');canvas.width=outputSize;canvas.height=outputSize;canvas.getContext('2d').drawImage(mobileCropImage,sourceX,sourceY,sourceSize,sourceSize,0,0,outputSize,outputSize);try{const photo=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('The cropped photo could not be converted to PNG.')),'image/png'));closeMobileCrop();await uploadMobileCameraPhoto(photo,figure)}catch(error){mobileCameraStatus.textContent=error.message;captureMobileCamera.disabled=false}};
$('#cancelMobileCamera').onclick=closeMobileCrop;
$('#openNativeCamera').onclick=()=>{const figure=mobileCameraFigure;closeMobileCrop();if(figure)openPhotoPickerForFigure(figure)};
mobileCameraDialog.addEventListener('cancel',clearMobileCrop);mobileCameraDialog.addEventListener('click',event=>{if(event.target===mobileCameraDialog)clearMobileCrop()});

// Manage primary and alternate minifig photos from the detail photo action.
let photoUploadTarget='primary',managedPhotoFigure=null;
const photoManagerDialog=document.createElement('dialog');photoManagerDialog.className='photo-manager-dialog';photoManagerDialog.setAttribute('aria-labelledby','photoManagerTitle');photoManagerDialog.innerHTML='<button type="button" class="close" data-photo-manager-close aria-label="Close"><span class="material-symbols-rounded">close</span></button><div class="photo-manager-copy"><h2 id="photoManagerTitle">Manage photo</h2><p id="photoManagerDescription"></p><div class="photo-manager-actions"><button type="button" data-photo-action="replace"><span class="material-symbols-rounded">replace_image</span><span><strong>Replace</strong><small>Replace the current photo</small></span></button><button type="button" data-photo-action="alternate"><span class="material-symbols-rounded">add_photo_alternate</span><span><strong>Add (animation)</strong><small>Add an alternate animated photo</small></span></button><button type="button" class="photo-manager-delete" data-photo-action="delete"><span class="material-symbols-rounded">delete</span><span><strong>Delete</strong><small>Delete a photo permanently</small></span></button></div><p id="photoManagerStatus" class="settings-status" role="status" aria-live="polite"></p></div>';document.body.append(photoManagerDialog);
const photoManagerDescription=$('#photoManagerDescription'),photoManagerStatus=$('#photoManagerStatus'),photoManagerActions=photoManagerDialog.querySelector('.photo-manager-actions');
function closePhotoManager(){if(photoManagerDialog.open)photoManagerDialog.close()}
function openPhotoManager(figure){managedPhotoFigure=figure;photoManagerDescription.textContent=`Choose an action for ${figure.name}.`;photoManagerStatus.textContent='';const hasBoth=!!figure.image&&!!figure.altImage,replaceAction=hasBoth?'replace-choice':'replace',replaceDescription=hasBoth?'Choose which photo to replace':figure.image?'Replace the current main photo':'Replace the current alternate photo',animationDescription=hasBoth?'Main and alternate photos already exist':figure.image?'Add a photo to ALT Photo URL':'Add a photo to Photo URL';photoManagerActions.innerHTML=`<button type="button" data-photo-action="${replaceAction}"><span class="material-symbols-rounded">replace_image</span><span><strong>Replace</strong><small>${replaceDescription}</small></span></button><button type="button" data-photo-action="add-animation" ${hasBoth?'disabled':''}><span class="material-symbols-rounded">add_photo_alternate</span><span><strong>Add (animation)</strong><small>${animationDescription}</small></span></button><button type="button" data-photo-action="ai-clean"><span class="material-symbols-rounded">auto_fix_high</span><span><strong>Clean with AI</strong><small>Copy a prompt and open the ChatGPT Project</small></span></button><button type="button" class="photo-manager-delete" data-photo-action="delete"><span class="material-symbols-rounded">delete</span><span><strong>Delete</strong><small>Delete a photo permanently</small></span></button>`;photoManagerDialog.showModal()}
const mobilePhotoSourceDialog=document.createElement('dialog');
mobilePhotoSourceDialog.className='mobile-photo-source-dialog';
mobilePhotoSourceDialog.setAttribute('aria-labelledby','mobilePhotoSourceTitle');
mobilePhotoSourceDialog.innerHTML='<h2 id="mobilePhotoSourceTitle">Add photo</h2><p>How would you like to add this photo?</p><div class="mobile-photo-source-actions"><button type="button" data-photo-source="camera"><span class="material-symbols-rounded" aria-hidden="true">photo_camera</span>Take photo</button><button type="button" data-photo-source="gallery"><span class="material-symbols-rounded" aria-hidden="true">photo_library</span>Choose from gallery</button><button type="button" data-photo-source="cancel">Cancel</button></div>';
document.body.append(mobilePhotoSourceDialog);
let mobilePhotoSourceAction=null;
function chooseMobilePhotoSource(action){mobilePhotoSourceAction=action;mobilePhotoSourceDialog.showModal()}
mobilePhotoSourceDialog.addEventListener('click',event=>{const source=event.target.closest('[data-photo-source]')?.dataset.photoSource;if(!source)return;const action=mobilePhotoSourceAction;mobilePhotoSourceAction=null;mobilePhotoSourceDialog.close();if(source!=='cancel')action?.(source)});
mobilePhotoSourceDialog.addEventListener('close',()=>{mobilePhotoSourceAction=null});
function openGalleryForFigure(figure){photoFigure=figure;desktopFigurePhoto.value='';desktopFigurePhoto.removeAttribute('capture');desktopFigurePhoto.click()}
function beginManagedPhotoSelection(figure,target){photoUploadTarget=target;managedPhotoFigure=figure;closePhotoManager();if(window.matchMedia('(max-width: 600px)').matches)chooseMobilePhotoSource(source=>source==='gallery'?openGalleryForFigure(figure):openPhotoPickerForFigure(figure));else openPhotoPickerForFigure(figure)}
async function saveFigurePhotoTarget(figure,url,target='primary'){
  const {row,headers,spreadsheetId,escapedCollection}=await resolveFigureSheetRow(figure,{withHeaders:true});
  const aliases=target==='alternate'?['altphotourl','altimageurl','alternatephotourl']:['imageurl','photourl','thumbnail','thumb','picture'];
  const imageIndex=headerIndex(headers,aliases);
  if(imageIndex<0)throw Error(`The ${activeCollection} sheet needs a ${target==='alternate'?'ALT Photo URL':'Photo URL'} column.`);
  const cell=encodeURIComponent(`'${escapedCollection}'!${sheetColumn(imageIndex)}${row}`);
  await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${cell}?valueInputOption=RAW`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[[url]]})});
}
function uploadFigurePhotoTarget(file,figure,target='primary'){return uploadFigurePhoto(file,figure,target)}
async function processManagedPhoto(file,figure,target=photoUploadTarget){const counter=$('#resultCount'),label=target==='alternate'?'animation photo':'photo';counter.classList.add('photo-uploading');counter.textContent=`Uploading ${label} for ${figure.name}…`;let uploadedPhoto=null;try{uploadedPhoto=await uploadFigurePhotoTarget(file,figure,target);await saveFigurePhotoTarget(figure,uploadedPhoto.url,target);if(target==='alternate')figure.altImage=uploadedPhoto.url;else figure.image=uploadedPhoto.url;counter.textContent=`${target==='alternate'?'Animation photo':'Photo'} saved.`;render()}catch(error){counter.textContent=`Photo upload failed: ${error.message}`;console.error(error)}finally{counter.classList.remove('photo-uploading');desktopFigurePhoto.value='';photoUploadTarget='primary'}}
async function deleteManagedPhoto(figure,target){const label=target==='alternate'?'alternate photo':'primary photo',confirmed=await askConfirmation(`Permanently delete the ${label} for “${figure.name}”? This cannot be recovered.`,'Delete photo');if(!confirmed)return;photoManagerStatus.textContent='Deleting photo…';try{const removedUrl=target==='alternate'?figure.altImage:figure.image;await saveFigurePhotoTarget(figure,'',target);if(target==='alternate')figure.altImage='';else figure.image='';await deleteDriveFile(drivePhotoId(removedUrl));closePhotoManager();if($('#detail').open)$('#detail').close();render();$('#resultCount').textContent='Photo deleted.'}catch(error){photoManagerStatus.textContent=`Delete failed: ${error.message}`}}
function showPhotoDeleteChoices(figure){const choices=[];if(figure.image)choices.push(`<button type="button" class="photo-delete-choice" data-delete-photo="primary"><img src="${escapeHtml(imageSource(figure.image))}" alt="Main photo preview"><span><strong>Main photo</strong><small>Photo URL</small></span><span class="material-symbols-rounded photo-delete-choice-icon" aria-hidden="true">delete</span></button>`);if(figure.altImage)choices.push(`<button type="button" class="photo-delete-choice" data-delete-photo="alternate"><img src="${escapeHtml(imageSource(figure.altImage))}" alt="Alternate photo preview"><span><strong>Alternate photo</strong><small>ALT Photo URL</small></span><span class="material-symbols-rounded photo-delete-choice-icon" aria-hidden="true">delete</span></button>`);if(choices.length===1){deleteManagedPhoto(figure,figure.image?'primary':'alternate');return}photoManagerDescription.textContent='Which photo do you want to delete?';photoManagerActions.innerHTML=choices.join('')+'<button type="button" data-photo-action="back"><span class="material-symbols-rounded">arrow_back</span><span><strong>Back</strong><small>Return to photo options</small></span></button>'}
photoManagerDialog.querySelector('[data-photo-manager-close]').onclick=closePhotoManager;photoManagerDialog.addEventListener('cancel',event=>{event.preventDefault();closePhotoManager()});photoManagerDialog.addEventListener('click',event=>{if(event.target===photoManagerDialog){closePhotoManager();return}const action=event.target.closest('[data-photo-action]')?.dataset.photoAction,deleteTarget=event.target.closest('[data-delete-photo]')?.dataset.deletePhoto,replaceTarget=event.target.closest('[data-replace-photo]')?.dataset.replacePhoto,aiTarget=event.target.closest('[data-ai-photo]')?.dataset.aiPhoto;if(deleteTarget){deleteManagedPhoto(managedPhotoFigure,deleteTarget);return}if(replaceTarget){beginManagedPhotoSelection(managedPhotoFigure,replaceTarget);return}if(aiTarget){openAiPhotoCleaning(managedPhotoFigure,aiTarget);return}if(action==='replace')beginManagedPhotoSelection(managedPhotoFigure,managedPhotoFigure.image?'primary':'alternate');else if(action==='replace-choice')showPhotoReplaceChoices(managedPhotoFigure);else if(action==='add-animation')beginManagedPhotoSelection(managedPhotoFigure,managedPhotoFigure.image?'alternate':'primary');else if(action==='delete')showPhotoDeleteChoices(managedPhotoFigure);else if(action==='ai-clean'){if(managedPhotoFigure.image&&managedPhotoFigure.altImage)showAiCleaningChoices(managedPhotoFigure);else openAiPhotoCleaning(managedPhotoFigure,managedPhotoFigure.image?'primary':'alternate')}else if(action==='back')openPhotoManager(managedPhotoFigure)});
openAddPhoto=figure=>figure.image?openPhotoManager(figure):beginManagedPhotoSelection(figure,'primary');
desktopFigurePhoto.onchange=function(){const file=desktopFigurePhoto.files[0],figure=photoFigure;if(!file||!figure)return;if(window.matchMedia('(max-width: 600px)').matches){openMobileCrop(file,figure);return}processManagedPhoto(file,figure)};
uploadMobileCameraPhoto=(photo,figure)=>processManagedPhoto(photo,figure,photoUploadTarget);


// Demo visitors can explore, filter, sort, zoom, and see photo animations. Any
// catalogue-changing action explains that it belongs to the premium product.
const premiumToggleOwned=toggleOwned,premiumToggleWished=toggleWished,premiumOpenAddPhoto=openAddPhoto,premiumBeginManagedPhotoSelection=beginManagedPhotoSelection,premiumProcessManagedPhoto=processManagedPhoto;
toggleOwned=figure=>{if(isDemoMode()){showPremiumPrompt('Changing owned status');return Promise.resolve(false)}return premiumToggleOwned(figure)};
toggleWished=figure=>{if(isDemoMode()){showPremiumPrompt('Managing your wishlist');return Promise.resolve(false)}return premiumToggleWished(figure)};
openAddPhoto=figure=>premiumOpenAddPhoto(figure);
beginManagedPhotoSelection=async(figure,target)=>{if(isDemoMode()){const label=target==='alternate'?'alternate':'main',continuePreview=await askConfirmation(`Replace the ${label} photo in this demo preview? This change is temporary and the original photo will return when you refresh or leave the page.`,'Continue');if(!continuePreview)return}premiumBeginManagedPhotoSelection(figure,target)};
processManagedPhoto=async(file,figure,target=photoUploadTarget)=>{if(!isDemoMode())return premiumProcessManagedPhoto(file,figure,target);const previous=target==='alternate'?figure.altImage:figure.image;if(previous?.startsWith('blob:'))URL.revokeObjectURL(previous);const previewUrl=URL.createObjectURL(file);if(target==='alternate')figure.altImage=previewUrl;else figure.image=previewUrl;desktopFigurePhoto.value='';photoUploadTarget='primary';render();if($('#detail').open){$('#detail').close();openDetail(figure)}$('#resultCount').textContent=`Demo ${target==='alternate'?'alternate':'main'} photo replaced for this session only.`};
addFigureButton.addEventListener('click',event=>{if(!isDemoMode())return;event.preventDefault();event.stopImmediatePropagation();showPremiumPrompt('Adding minifigs')},{capture:true});
document.addEventListener('click',event=>{if(!isDemoMode())return;const barrier=event.target.closest('.detail-edit-button,#detailTagToggle,#detailTagAdd,[data-remove-tag],[data-tag-suggestion],[data-batch-add],[data-delete-collection],[data-new-collection],#newCollectionButton,[data-photo-action="ai-clean"],[data-ai-photo],[data-photo-action="delete"],[data-delete-photo]');if(!barrier)return;event.preventDefault();event.stopImmediatePropagation();const feature=barrier.matches('.detail-edit-button')?'Editing minifig details':barrier.matches('[data-delete-collection],[data-new-collection],#newCollectionButton')?'Managing collections':barrier.matches('[data-photo-action="ai-clean"],[data-ai-photo]')?'Cleaning photos with AI':barrier.matches('[data-photo-action="delete"],[data-delete-photo]')?'Deleting photos':'Adding custom tags';showPremiumPrompt(feature)},{capture:true});
window.addEventListener('collector-premium-required',()=>showPremiumPrompt('Full access with this Google account'));

// Navigate the detailed card in the same filtered and sorted order as the catalogue.
const openDetailBeforeCatalogueNavigation=openDetail;
openDetail=figure=>{
  const result=openDetailBeforeCatalogueNavigation(figure),pane=$('#detail .detail-image');
  const detailOwnButton=$('#detailOwn'),detailWishButton=$('#detailWish'),preordered=isPreordered(figure);if(detailOwnButton){detailOwnButton.setAttribute('aria-pressed',String(isOwned(figure)||preordered));detailOwnButton.querySelector('.material-symbols-rounded').textContent=preordered?'deployed_code_history':'check';if(preordered){detailOwnButton.innerHTML='<span class="material-symbols-rounded">deployed_code_history</span>Pre-ordered';detailOwnButton.title='Click to mark as owned'}}if(detailWishButton)detailWishButton.setAttribute('aria-pressed',String(isWished(figure)));
  if(!pane)return result;
  const visibleFigures=filtered(),currentIndex=visibleFigures.findIndex(item=>item.id===figure.id);
  if(currentIndex<0)return result;
  let detailNavigationInProgress=false;
  const revealNavigatedPhoto=()=>{const incoming=$('#detail .detail-image');if(!incoming||$('#detail').classList.contains('image-zoomed'))return;incoming.classList.add('detail-navigation-entering');requestAnimationFrame(()=>requestAnimationFrame(()=>incoming.classList.add('detail-navigation-entered')));setTimeout(()=>incoming.classList.remove('detail-navigation-entering','detail-navigation-entered'),260)};
  const animateDesktopDetailNavigation=(target,direction)=>{if(!target||detailNavigationInProgress||window.matchMedia('(max-width: 600px)').matches)return false;detailNavigationInProgress=true;pane.classList.add('detail-navigation-leaving');pane.style.setProperty('--detail-navigation-x',`${direction==='next'?-72:72}%`);pane.style.setProperty('--detail-navigation-opacity','0');setTimeout(()=>{openDetail(target);revealNavigatedPhoto()},190);return true};
  const addNavigationButton=(direction,targetIndex)=>{
    const target=visibleFigures[targetIndex],button=document.createElement('button');
    button.type='button';
    button.className=`detail-figure-navigation detail-figure-navigation-${direction}`;
    button.disabled=!target;
    button.setAttribute('aria-label',target?`${direction==='previous'?'Previous':'Next'} minifig: ${target.name}`:`No ${direction} minifig`);
    button.title=target?`${direction==='previous'?'Previous':'Next'}: ${target.name}`:'';
    const points=direction==='previous'?'15 4 7 12 15 20':'9 4 17 12 9 20';
    button.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="${points}"/></svg>`;
    button.onclick=event=>{event.preventDefault();event.stopPropagation();if(target&&!animateDesktopDetailNavigation(target,direction))openDetail(target)};
    pane.append(button);
  };
  addNavigationButton('previous',currentIndex-1);
  addNavigationButton('next',currentIndex+1);
  if(window.matchMedia('(max-width: 600px)').matches){
    const pointers=new Map();let gestureStart=null,usedMultiplePointers=false,swipeDirectionLocked=false;
    const setSwipePosition=(x,opacity=1)=>{pane.style.setProperty('--detail-swipe-x',`${x}px`);pane.style.setProperty('--detail-swipe-opacity',String(opacity))};
    const resetSwipePosition=()=>{pane.classList.remove('mobile-swipe-tracking','mobile-swipe-leaving');pane.style.removeProperty('--detail-swipe-x');pane.style.removeProperty('--detail-swipe-opacity')};
    const showIncomingPhoto=()=>{const incoming=$('#detail .detail-image');if(!incoming||$('#detail').classList.contains('image-zoomed'))return;incoming.classList.add('mobile-swipe-entering');requestAnimationFrame(()=>requestAnimationFrame(()=>incoming.classList.add('mobile-swipe-entered')));setTimeout(()=>incoming.classList.remove('mobile-swipe-entering','mobile-swipe-entered'),260)};
    pane.addEventListener('pointerdown',event=>{
      if(event.pointerType==='mouse'||!event.target.closest('img')||$('#detail').classList.contains('image-zoomed'))return;
      pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(pointers.size===1){gestureStart={x:event.clientX,y:event.clientY,time:performance.now()};usedMultiplePointers=false;swipeDirectionLocked=false}
      else usedMultiplePointers=true;
    });
    pane.addEventListener('pointermove',event=>{
      if(!pointers.has(event.pointerId)||usedMultiplePointers||!gestureStart||$('#detail').classList.contains('image-zoomed'))return;
      pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      const dx=event.clientX-gestureStart.x,dy=event.clientY-gestureStart.y;
      if(!swipeDirectionLocked&&Math.abs(dx)>8)swipeDirectionLocked=Math.abs(dx)>Math.abs(dy)*1.15;
      if(!swipeDirectionLocked)return;
      const target=visibleFigures[currentIndex+(dx<0?1:-1)],resistedDx=target?dx:dx*.18;
      pane.classList.add('mobile-swipe-tracking');
      setSwipePosition(resistedDx,1-Math.min(.68,Math.abs(resistedDx)/Math.max(1,pane.clientWidth)*.78));
      event.preventDefault();
    });
    pane.addEventListener('pointerup',event=>{
      const tracked=pointers.has(event.pointerId);pointers.delete(event.pointerId);
      if(!tracked||pointers.size||usedMultiplePointers||!gestureStart||$('#detail').classList.contains('image-zoomed')){resetSwipePosition();return}
      const dx=event.clientX-gestureStart.x,dy=event.clientY-gestureStart.y,elapsed=performance.now()-gestureStart.time,threshold=Math.max(56,pane.clientWidth*.12);
      if(swipeDirectionLocked)pane.dataset.suppressZoomClickUntil=String(Date.now()+600);
      if(elapsed>700||Math.abs(dx)<threshold||Math.abs(dx)<=Math.abs(dy)*1.35){pane.classList.add('mobile-swipe-leaving');setSwipePosition(0,1);setTimeout(resetSwipePosition,190);return}
      const target=visibleFigures[currentIndex+(dx<0?1:-1)];if(!target){pane.classList.add('mobile-swipe-leaving');setSwipePosition(0,1);setTimeout(resetSwipePosition,190);return}
      pane.dataset.suppressZoomClickUntil=String(Date.now()+600);
      event.preventDefault();event.stopPropagation();
      pane.classList.remove('mobile-swipe-tracking');pane.classList.add('mobile-swipe-leaving');
      setSwipePosition((dx<0?-1:1)*pane.clientWidth*.72,0);
      setTimeout(()=>{openDetail(target);showIncomingPhoto()},190);
    });
    pane.addEventListener('pointercancel',event=>{pointers.delete(event.pointerId);pane.classList.add('mobile-swipe-leaving');setSwipePosition(0,1);setTimeout(resetSwipePosition,190)});
  }
  return result;
};

// Edit figure metadata inside the existing detail card without changing its dimensions.
async function saveFigureDetails(figure,entry,status){
  if(!window.collectorFirebaseUser)throw Error('Sign in with Google before editing minifigs in your spreadsheet.');
  if(!figure?.sheetRow)throw Error('This minifig is missing its spreadsheet row reference.');
  await restoreSheetsAccess();
  const escapedCollection=activeCollection.replace(/'/g,"''"),headerRange=encodeURIComponent(`'${escapedCollection}'!1:1`),headerResponse=await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${headerRange}?majorDimension=ROWS`),headers=(await headerResponse.json()).values?.[0]||[];
  const fields=[
    {key:'name',aliases:['name','figurname','title'],value:entry.name},
    {key:'character',aliases:['character'],value:entry.character},
    {key:'brand',aliases:['brand','maker','company','theme'],value:entry.brand},
    {key:'value',aliases:['value','price','worth','estimatedvalue','estvalue'],value:entry.value},
    {key:'currency',aliases:['currency','currencycode','curr'],value:entry.currency},
    {key:'condition',aliases:['condition','status'],value:entry.condition},
    {key:'origin',aliases:['origin','seller','source'],value:entry.origin},
    {key:'collection',aliases:['owned','collectionstatus','collection','availability'],value:status}
  ];
  const data=[];
  for(const field of fields){const index=headerIndex(headers,field.aliases);if(index<0){if(field.key==='name')throw Error(`The ${activeCollection} sheet is missing a Name column.`);continue}data.push({range:`'${escapedCollection}'!${sheetColumn(index)}${figure.sheetRow}`,values:[[field.value]]})}
  await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values:batchUpdate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({valueInputOption:'RAW',data})});
  figure.name=entry.name;figure.character=entry.character;figure.brand=entry.brand;figure.value=num(entry.value);figure.currencyCode=currencyCode(entry.currency);figure.currency=currencySymbol(figure.currencyCode);figure.condition=entry.condition.toLowerCase();figure.origin=entry.origin;figure.collection=status.toLowerCase();
  fields.forEach(field=>{const rawKey=Object.keys(figure.raw).find(key=>field.aliases.includes(normalizedHeader(key)));if(rawKey)figure.raw[rawKey]=field.value});
  selected.delete(figure.id);wished.delete(figure.id);removedOwned.delete(figure.id);removedWished.delete(figure.id);
  if(status==='Owned')selected.add(figure.id);else if(status==='Wishlist')wished.add(figure.id);
  persist();renderFilters();render();
}
async function transitionDetailPanel(renderNext,reverse=false){
  const current=$('#detail .detail-copy'),reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!current||reducedMotion||!current.animate){renderNext();return}
  const outgoing=reverse?'8px':'-6px',incoming=reverse?'-8px':'8px';
  const exitAnimation=current.animate([{opacity:1,transform:'translateX(0)'},{opacity:0,transform:`translateX(${outgoing})`}],{duration:90,easing:'ease-in',fill:'forwards'});
  try{await exitAnimation.finished}catch{}
  exitAnimation.cancel();
  renderNext();
  const next=$('#detail .detail-copy');
  if(!next)return;
  next.animate([{opacity:0,transform:`translateX(${incoming})`},{opacity:1,transform:'translateX(0)'}],{duration:150,easing:'cubic-bezier(.2,.8,.2,1)'});
}
function openDetailEditor(figure){
  const copy=$('#detail .detail-copy');if(!copy)return;
  const status=isPreordered(figure)?'Pre-ordered':isOwned(figure)?'Owned':isWished(figure)?'Wishlist':'';
  const attributeValue=value=>String(value??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const standardConditions=['New','Used','B-Grade'],currentCondition=statusLabel(figure),conditionOptions=[...standardConditions,...standardConditions.some(value=>value.toLowerCase()===currentCondition.toLowerCase())||!figure.condition?[]:[currentCondition]];
  const existingBrands=[...new Set(figures.map(item=>clean(item.brand)).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  copy.classList.add('detail-editing');
  copy.innerHTML=`<form class="detail-edit-form"><h2 class="detail-edit-title">Edit Info</h2><div class="detail-edit-fields"><div class="detail-edit-name-row"><label>Name<input name="name" required value="${attributeValue(figure.name)}"></label><label>Character<input name="character" value="${attributeValue(figure.character)}"></label></div><div class="detail-edit-brand-origin"><label>Brand<span class="detail-brand-picker detail-menu-picker"><input name="brand" autocomplete="off" value="${attributeValue(figure.brand)}"><button type="button" data-detail-brand-toggle aria-label="Show existing brands" title="Show existing brands" aria-expanded="false"><span class="material-symbols-rounded">expand_more</span></button><span class="detail-brand-menu detail-picker-menu" role="listbox" hidden>${existingBrands.map(brand=>`<button type="button" role="option" data-detail-brand="${attributeValue(brand)}">${escapeHtml(brand)}</button>`).join('')}</span></span></label><label>Origin<input name="origin" value="${attributeValue(figure.origin)}"></label></div><div class="detail-edit-value"><label>Est. Value<input name="value" type="number" min="0" max="9999" step="0.01" value="${attributeValue(figure.value||'')}"></label><label>Currency<span class="detail-menu-picker"><input name="currency" readonly value="${figure.currencyCode==='USD'?'USD ($)':figure.currencyCode==='GBP'?'GBP (£)':'EUR (€)'}" data-picker-value="${attributeValue(figure.currencyCode||'EUR')}"><button type="button" data-detail-picker-toggle aria-label="Show currencies" aria-expanded="false"><span class="material-symbols-rounded">expand_more</span></button><span class="detail-picker-menu" role="listbox" hidden><button type="button" data-picker-option="EUR" data-picker-label="EUR (€)">EUR (€)</button><button type="button" data-picker-option="USD" data-picker-label="USD ($)">USD ($)</button><button type="button" data-picker-option="GBP" data-picker-label="GBP (£)">GBP (£)</button></span></span></label><label>Condition<span class="detail-menu-picker"><input name="condition" readonly value="${attributeValue(currentCondition)}" data-picker-value="${attributeValue(currentCondition)}"><button type="button" data-detail-picker-toggle aria-label="Show conditions" aria-expanded="false"><span class="material-symbols-rounded">expand_more</span></button><span class="detail-picker-menu" role="listbox" hidden>${conditionOptions.map(value=>`<button type="button" data-picker-option="${attributeValue(value)}" data-picker-label="${attributeValue(value)}">${escapeHtml(value)}</button>`).join('')}<button type="button" data-picker-add>Add new…</button></span></span></label></div></div><p class="detail-edit-message" role="status" aria-live="polite"></p><div class="detail-edit-actions"><div class="detail-edit-icon-actions" role="group" aria-label="Minifig actions"><button type="button" data-detail-status="Owned" aria-pressed="${status==='Owned'}" title="Owned" aria-label="Owned"><span class="material-symbols-rounded">thumb_up</span></button><button type="button" data-detail-status="Wishlist" aria-pressed="${status==='Wishlist'}" title="Wishlist" aria-label="Wishlist"><span class="material-symbols-rounded">favorite</span></button><button type="button" class="detail-delete-figure" title="Delete minifig" aria-label="Delete minifig"><span class="material-symbols-rounded">delete</span></button><button type="button" class="detail-hide-figure" title="${isHidden(figure)?'Unhide minifig':'Hide minifig'}" aria-label="${isHidden(figure)?'Unhide minifig':'Hide minifig'}" aria-pressed="${isHidden(figure)}"><span class="material-symbols-rounded">${isHidden(figure)?'visibility':'visibility_off'}</span></button></div><span></span><button type="button" data-detail-edit-cancel>Cancel</button><button type="submit"><span class="material-symbols-rounded">save</span>Save</button></div></form>`;
  copy.querySelector('[data-detail-status="Owned"] .material-symbols-rounded').textContent='check';
  const preorderStatusButton=document.createElement('button');preorderStatusButton.type='button';preorderStatusButton.dataset.detailStatus='Pre-ordered';preorderStatusButton.setAttribute('aria-pressed',String(status==='Pre-ordered'));preorderStatusButton.title='Pre-ordered';preorderStatusButton.setAttribute('aria-label','Pre-ordered');preorderStatusButton.innerHTML='<span class="material-symbols-rounded">deployed_code_history</span>';copy.querySelector('[data-detail-status="Owned"]').after(preorderStatusButton);
  const editTitle=copy.querySelector('.detail-edit-title'),footerIconActions=copy.querySelector('.detail-edit-icon-actions'),editHeading=document.createElement('div'),statusActions=document.createElement('div');editHeading.className='detail-edit-heading';statusActions.className='detail-edit-status-actions';statusActions.setAttribute('role','group');statusActions.setAttribute('aria-label','Collection status');editTitle.before(editHeading);editHeading.append(editTitle,statusActions);statusActions.append(...footerIconActions.querySelectorAll('[data-detail-status]'));
  let chosenStatus=status;const form=copy.querySelector('form'),submitButton=form.querySelector('[type="submit"]'),cancelButton=form.querySelector('[data-detail-edit-cancel]'),editState=()=>JSON.stringify({name:form.elements.name.value,character:form.elements.character.value,brand:form.elements.brand.value,origin:form.elements.origin.value,value:form.elements.value.value,currency:form.elements.currency.dataset.pickerValue,condition:form.elements.condition.dataset.pickerValue,status:chosenStatus}),initialEditState=editState(),updateEditDirtyState=()=>{const dirty=editState()!==initialEditState;form.classList.toggle('is-dirty',dirty);submitButton.disabled=!dirty;cancelButton.textContent=dirty?'Cancel':'Close'};updateEditDirtyState();form.addEventListener('input',updateEditDirtyState);
  statusActions.onclick=async event=>{const button=event.target.closest('[data-detail-status]');if(!button)return;const requested=button.dataset.detailStatus,active=chosenStatus===requested;if(requested==='Owned'){if(!await askConfirmation(`${active?'Remove':'Mark'} “${figure.name}” ${active?'from':'as'} owned?`,active?'Remove':'Mark owned'))return}else if(requested==='Pre-ordered'){const movingFromOwned=!active&&chosenStatus==='Owned',message=active?`Remove the pre-ordered state from “${figure.name}”?`:movingFromOwned?`Move “${figure.name}” from Owned to Pre-ordered? This will remove it from Owned.`:`Mark “${figure.name}” as pre-ordered?`;if(!await askConfirmation(message,active?'Remove':movingFromOwned?'Move to pre-ordered':'Mark pre-ordered'))return}else if(!active&&chosenStatus==='Owned'&&!await askConfirmation(`Move “${figure.name}” from Owned to Wishlist? This will remove it from Owned.`,'Move to wishlist'))return;chosenStatus=active?'':requested;copy.querySelectorAll('[data-detail-status]').forEach(item=>item.setAttribute('aria-pressed',String(item.dataset.detailStatus===chosenStatus)));updateEditDirtyState()};
  const closeOtherPickerMenus=currentMenu=>{copy.querySelectorAll('.detail-menu-picker').forEach(picker=>{const menu=picker.querySelector('.detail-picker-menu'),toggle=picker.querySelector('[aria-expanded]');if(menu===currentMenu)return;menu.hidden=true;toggle?.setAttribute('aria-expanded','false')})};
  const fitPickerMenu=menu=>{menu.style.maxHeight='';const dialog=$('#detail'),menuTop=menu.getBoundingClientRect().top,dialogBottom=dialog.getBoundingClientRect().bottom,allowedBottom=Math.min(dialogBottom+30,innerHeight-8),availableHeight=allowedBottom-menuTop,borderHeight=menu.offsetHeight-menu.clientHeight,naturalHeight=Math.min(menu.scrollHeight+borderHeight,190);if(availableHeight<naturalHeight)menu.style.maxHeight=`${Math.max(38,Math.floor(availableHeight))}px`};
  copy.querySelectorAll('.detail-menu-picker:not(.detail-brand-picker)').forEach(picker=>{const input=picker.querySelector('input'),toggle=picker.querySelector('[data-detail-picker-toggle]'),menu=picker.querySelector('.detail-picker-menu'),setOpen=open=>{if(open)closeOtherPickerMenus(menu);menu.hidden=!open;toggle.setAttribute('aria-expanded',String(open));if(open)fitPickerMenu(menu)};toggle.onclick=()=>setOpen(menu.hidden);menu.onclick=event=>{const option=event.target.closest('[data-picker-option]');if(option){input.dataset.pickerValue=option.dataset.pickerOption;input.value=option.dataset.pickerLabel;setOpen(false);updateEditDirtyState();return}if(!event.target.closest('[data-picker-add]'))return;const custom=clean(prompt('Enter a new condition state:')||'');if(!custom)return;input.dataset.pickerValue=custom;input.value=custom;setOpen(false);updateEditDirtyState()}});
  const brandInput=copy.querySelector('[name="brand"]'),brandToggle=copy.querySelector('[data-detail-brand-toggle]'),brandMenu=copy.querySelector('.detail-brand-menu'),filterBrandMenu=()=>{const query=brandInput.value.trim().toLowerCase();brandMenu.querySelectorAll('[data-detail-brand]').forEach(button=>button.hidden=!!query&&!button.dataset.detailBrand.toLowerCase().includes(query))},setBrandMenuOpen=open=>{if(open)closeOtherPickerMenus(brandMenu);brandMenu.hidden=!open;brandToggle.setAttribute('aria-expanded',String(open));if(open){filterBrandMenu();fitPickerMenu(brandMenu)}},toggleBrandMenu=()=>setBrandMenuOpen(brandMenu.hidden);brandToggle.onclick=toggleBrandMenu;brandInput.ondblclick=event=>{event.preventDefault();setBrandMenuOpen(true)};brandInput.oninput=()=>{if(!brandMenu.hidden){filterBrandMenu();fitPickerMenu(brandMenu)}};brandMenu.onclick=event=>{const button=event.target.closest('[data-detail-brand]');if(!button)return;brandInput.value=button.dataset.detailBrand;setBrandMenuOpen(false);brandInput.focus();updateEditDirtyState()};copy.addEventListener('pointerdown',event=>{if(event.target.closest('.detail-menu-picker'))return;closeOtherPickerMenus(null)});
  copy.querySelector('[data-detail-edit-cancel]').onclick=()=>transitionDetailPanel(()=>openDetail(figure),true);
  copy.querySelector('.detail-hide-figure').onclick=event=>toggleFigureHidden(figure,event.currentTarget);
  copy.querySelector('.detail-delete-figure').onclick=event=>requestDeleteFigure(figure,event.currentTarget);
  form.onsubmit=async event=>{event.preventDefault();if(!form.classList.contains('is-dirty'))return;const submit=form.querySelector('[type="submit"]'),message=form.querySelector('.detail-edit-message'),data=new FormData(form),entry={name:clean(data.get('name')),character:clean(data.get('character')),brand:clean(data.get('brand')),value:optionalNumericValue(data.get('value')),currency:form.elements.currency.dataset.pickerValue,condition:clean(form.elements.condition.dataset.pickerValue),origin:clean(data.get('origin'))};if(!entry.name){message.textContent='Enter a minifig name.';return}if(!entry.condition){message.textContent='Choose or add a condition.';return}submit.disabled=true;message.textContent='Saving changes…';try{await saveFigureDetails(figure,entry,chosenStatus);$('#resultCount').textContent=`${entry.name} updated.`;transitionDetailPanel(()=>openDetail(figure),true)}catch(error){message.textContent=error.message;console.error(error)}finally{submit.disabled=!form.classList.contains('is-dirty')}};
}
const openDetailBeforeEditing=openDetail;
openDetail=figure=>{openDetailBeforeEditing(figure);const copy=$('#detail .detail-copy');if(!copy)return;copy.classList.remove('detail-editing');const edit=document.createElement('button');edit.type='button';edit.className='detail-edit-button';edit.title='Edit';edit.setAttribute('aria-label','Edit');edit.innerHTML='<span class="material-symbols-rounded" aria-hidden="true">edit</span>';edit.onclick=()=>transitionDetailPanel(()=>openDetailEditor(figure));copy.append(edit)};

// Desktop batch tagging: Ctrl/Cmd+click cards, then apply one custom tag.
const batchSelectedFigureIds = new Set(), batchTagBar = document.createElement('div'), batchTagDialog = document.createElement('dialog');
const batchViews = {
  filters: { current: 'Filtered results', next: 'also', label: 'Show Also Selected', icon: 'playlist_add' },
  also: { current: 'Filters + selected', next: 'only', label: 'Show Only Selected', icon: 'visibility' },
  only: { current: 'Selected only', next: 'filters', label: 'Restore Filters', icon: 'filter_alt' }
};
let batchView = 'filters';
const filteredWithoutBatchReveal = filtered;
filtered = () => {
  const visible = filteredWithoutBatchReveal();
  if (batchView === 'filters' || !batchSelectedFigureIds.size) return visible;
  const visibleIds = new Set(visible.map(figure => figure.id));
  const extra = figures.filter(figure => batchSelectedFigureIds.has(figure.id) && !visibleIds.has(figure.id));
  const matches = batchView === 'only' ? visible.filter(figure => batchSelectedFigureIds.has(figure.id)) : visible;
  return [...matches, ...extra];
};
batchTagBar.className = 'batch-tag-bar';
batchTagBar.hidden = true;
batchTagBar.innerHTML = `
  <strong role="status"><span data-batch-count></span><span id="batch-view-status"></span></strong>
  <div class="batch-view-control">
    <button type="button" data-batch-show aria-describedby="batch-view-status">
      <span class="material-symbols-rounded" aria-hidden="true"></span><span data-batch-show-label></span>
    </button>
    <button type="button" data-batch-views aria-label="Choose selection view" aria-haspopup="menu" aria-expanded="false" aria-controls="batch-view-menu"></button>
    <div id="batch-view-menu" role="menu" aria-label="Selection view" hidden></div>
  </div>
  <button type="button" data-batch-add><span class="material-symbols-rounded" aria-hidden="true">new_label</span>Add tag</button>
  <button type="button" data-batch-clear>Clear</button>`;
document.body.append(batchTagBar);
const batchViewControl = batchTagBar.querySelector('.batch-view-control');
const batchViewToggle = batchTagBar.querySelector('[data-batch-views]');
const batchViewMenu = batchTagBar.querySelector('#batch-view-menu');
const batchViewStatus = batchTagBar.querySelector('#batch-view-status');
function layoutBatchViews() {
  closeBatchViews();
  const source = window.collectorCatalogue.source;
  const bar = mobileHeaderQuery.matches && source ? source.selectionBar : batchTagBar;
  bar.querySelector('strong').after(batchViewControl);
  if (mobileHeaderQuery.matches) {
    batchViewToggle.append(batchViewStatus);
    batchViewToggle.setAttribute('aria-labelledby', batchViewStatus.id);
  } else {
    if (source && source.selectionView !== 'filters') source.setSelectionView('filters');
    batchTagBar.querySelector('strong').append(batchViewStatus);
    batchViewToggle.removeAttribute('aria-labelledby');
  }
  syncBatchViewControls(bar === batchTagBar ? batchView : source.selectionView);
}
layoutBatchViews();
mobileHeaderQuery.addEventListener('change', layoutBatchViews);

// Keep the same search input and its live filter handlers when a selection bar opens.
function syncMobileSelectionBar() {
  const bar = window.collectorCatalogue.source?.selectionBar || batchTagBar;
  const active = mobileHeaderQuery.matches && bar.offsetHeight ? bar : null;
  const parent = active || document.body;
  if (quickSearch.parentElement !== parent) {
    if (active && active !== batchTagBar) syncBatchViewControls(window.collectorCatalogue.source.selectionView);
    setQuickSearchOpen(false);
    quickSearch.classList.toggle('in-selection', Boolean(active));
    parent.append(quickSearch);
    updateFloatingSearch(searchControlVisible);
  }
  document.body.style.setProperty('--selection-height', (active?.offsetHeight || 0) + 'px');
}
const selectionBarObserver = new ResizeObserver(syncMobileSelectionBar);
selectionBarObserver.observe(batchTagBar);
window.addEventListener('collector-wishlist-route', () => {
  layoutBatchViews();
  selectionBarObserver.disconnect();
  selectionBarObserver.observe(window.collectorCatalogue.source?.selectionBar || batchTagBar);
  syncMobileSelectionBar();
});
mobileHeaderQuery.addEventListener('change', syncMobileSelectionBar);
for (const [view, { current }] of Object.entries(batchViews)) {
  const option = document.createElement('button');
  option.type = 'button';
  option.tabIndex = -1;
  option.setAttribute('role', 'menuitemradio');
  option.dataset.view = view;
  option.textContent = current;
  option.onclick = () => setBatchView(view);
  batchViewMenu.append(option);
}
batchTagDialog.className='batch-tag-dialog';batchTagDialog.setAttribute('aria-labelledby','batchTagTitle');batchTagDialog.innerHTML='<button type="button" class="close" data-batch-close aria-label="Close"><span class="material-symbols-rounded">close</span></button><form><h2 id="batchTagTitle">Add tag</h2><p data-batch-description></p><div class="detail-tag-editor batch-tag-editor"><label for="batchTagInput">Custom tag</label><div><input id="batchTagInput" maxlength="40" autocomplete="off" placeholder="Type or choose a tag"><button type="button" class="detail-tag-search" data-batch-search aria-label="Show tag suggestions" title="Show tag suggestions"><span class="material-symbols-rounded" aria-hidden="true">search</span></button><button type="submit">Add</button></div><div class="detail-tag-suggestions" data-batch-suggestions hidden><button type="button" class="detail-tag-suggestions-close" data-batch-suggestions-close aria-label="Close suggestions" title="Close suggestions"><span class="material-symbols-rounded" aria-hidden="true">close</span></button><span data-batch-suggestion-buttons></span></div></div></form>';document.body.append(batchTagDialog);
const batchTagInput=batchTagDialog.querySelector('#batchTagInput'),batchTagSuggestions=batchTagDialog.querySelector('[data-batch-suggestions]'),batchTagSuggestionButtons=batchTagDialog.querySelector('[data-batch-suggestion-buttons]');
function syncBatchTagBar() {
  const count = batchSelectedFigureIds.size;
  batchTagBar.hidden = !count;
  if (!count) {
    closeBatchViews();
    batchView = 'filters';
    return;
  }
  let hiddenCount = 0;
  if (batchView === 'filters') {
    const visibleIds = new Set(filteredWithoutBatchReveal().map(figure => figure.id));
    for (const id of batchSelectedFigureIds) if (!visibleIds.has(id)) hiddenCount++;
  }
  batchTagBar.querySelector('[data-batch-count]').textContent = `${formatFigureCount(count)} minifig${count === 1 ? '' : 's'} selected${hiddenCount ? ` · ${formatFigureCount(hiddenCount)} hidden by filters` : ''}`;
  if (batchViewControl.parentElement === batchTagBar) syncBatchViewControls(batchView);
}
function syncBatchViewControls(view) {
  const button = batchViewControl.querySelector('[data-batch-show]');
  for (const option of batchViewMenu.children) {
    option.setAttribute('aria-checked', String(option.dataset.view === view));
  }
  batchViewStatus.textContent = 'Viewing: ' + batchViews[view].current;
  button.querySelector('.material-symbols-rounded').textContent = batchViews[view].icon;
  button.querySelector('[data-batch-show-label]').textContent = batchViews[view].label;
}
function clearBatchTagSelection(){batchSelectedFigureIds.clear();batchView='filters';document.querySelectorAll('#catalogue .card').forEach(card=>{card.classList.remove('batch-selected');card.setAttribute('aria-selected','false');const toggle=card.querySelector('.batch-selection-toggle');if(!toggle)return;toggle.classList.remove('is-selected');toggle.setAttribute('aria-pressed','false');toggle.title=toggle.title.replace(/^Unselect /,'Select ');toggle.setAttribute('aria-label',toggle.title)});render()}
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  if (!batchViewMenu.hidden) {
    event.preventDefault();
    closeBatchViews();
    batchViewToggle.focus({ preventScroll: true });
  } else if (!window.collectorCatalogue.source && batchSelectedFigureIds.size) clearBatchTagSelection();
});
$('#tagFilters').addEventListener('click', event => {
  if ((!event.ctrlKey && !event.metaKey) || document.body.classList.contains('wishlist-source')) return;
  const tag = event.target.closest('label')?.querySelector('.tag-filter')?.value;
  if (!tag) return;
  event.preventDefault();
  for (const figure of figures) {
    if (!isHidden(figure) && figureTags(figure).includes(tag)) batchSelectedFigureIds.add(figure.id);
  }
  render();
});
function syncBatchSelectionButton(figure,card,selected){
  card.querySelector('.batch-selection-toggle')?.remove();
  if(!window.matchMedia('(min-width: 601px)').matches)return;
  window.collectorCatalogue.selectionButton(card,figure.name,()=>toggleBatchTagSelection(figure,card))(selected);
}
function toggleBatchTagSelection(figure, card) {
  if (batchSelectedFigureIds.has(figure.id)) batchSelectedFigureIds.delete(figure.id);
  else batchSelectedFigureIds.add(figure.id);
  const selected = batchSelectedFigureIds.has(figure.id);
  if (!batchSelectedFigureIds.size || batchView === 'only' || (batchView === 'also' && !selected)) {
    if (!batchSelectedFigureIds.size) batchView = 'filters';
    render();
    return;
  }
  card.classList.toggle('batch-selected', selected);
  card.setAttribute('aria-selected', String(selected));
  syncBatchSelectionButton(figure, card, selected);
  syncBatchTagBar();
}
function installMobileCardLongPress(figure,card){const imageButton=card.querySelector('.image-button');if(!imageButton||!window.matchMedia('(max-width: 600px)').matches)return;imageButton.querySelectorAll('img').forEach(image=>image.draggable=false);imageButton.addEventListener('contextmenu',event=>event.preventDefault());let timer=0,startX=0,startY=0,suppressClickUntil=0;const cancel=()=>{clearTimeout(timer);timer=0};imageButton.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse'||!event.target.closest('img'))return;cancel();startX=event.clientX;startY=event.clientY;timer=setTimeout(()=>{timer=0;suppressClickUntil=Date.now()+800;navigator.vibrate?.(18);toggleBatchTagSelection(figure,card)},520)});imageButton.addEventListener('pointermove',event=>{if(timer&&Math.hypot(event.clientX-startX,event.clientY-startY)>10)cancel()},{passive:true});imageButton.addEventListener('pointerup',cancel);imageButton.addEventListener('pointercancel',cancel);imageButton.addEventListener('click',event=>{if(Date.now()<suppressClickUntil){event.preventDefault();event.stopImmediatePropagation()}},{capture:true})}
function closeBatchTagDialog(){if(batchTagDialog.open)batchTagDialog.close()}
batchTagBar.querySelector('[data-batch-clear]').onclick=clearBatchTagSelection;
function closeBatchViews() {
  batchViewMenu.hidden = true;
  batchViewToggle.setAttribute('aria-expanded', 'false');
}
function openBatchViews() {
  batchViewMenu.hidden = false;
  batchViewToggle.setAttribute('aria-expanded', 'true');
  batchViewMenu.querySelector('[aria-checked="true"]').focus({ preventScroll: true });
}
function setBatchView(view) {
  if (!batchViewMenu.hidden) {
    closeBatchViews();
    batchViewToggle.focus({ preventScroll: true });
  }
  const source = window.collectorCatalogue.source;
  if (source) {
    syncBatchViewControls(view);
    source.setSelectionView(view);
    return;
  }
  batchView = view;
  render();
}
batchTagBar.querySelector('[data-batch-show]').onclick = () => setBatchView(batchViews[batchView].next);
batchViewToggle.onclick = () => batchViewMenu.hidden ? openBatchViews() : closeBatchViews();
batchViewControl.addEventListener('keydown', event => {
  const keys = ['ArrowUp', 'ArrowDown', 'Home', 'End'];
  if (!keys.includes(event.key)) return;
  event.preventDefault();
  if (batchViewMenu.hidden) return openBatchViews();
  const options = [...batchViewMenu.children];
  const index = options.indexOf(event.target);
  const step = event.key === 'ArrowUp' ? -1 : 1;
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + step + options.length) % options.length;
  options[next].focus({ preventScroll: true });
});
batchViewControl.addEventListener('focusout', event => {
  if (event.relatedTarget && !batchViewControl.contains(event.relatedTarget)) closeBatchViews();
});
document.addEventListener('pointerdown', event => {
  if (!batchViewMenu.hidden && !batchViewControl.contains(event.target)) closeBatchViews();
});
function updateBatchTagSuggestions(){const query=batchTagInput.value.trim().toLowerCase();let visible=0;batchTagSuggestionButtons.querySelectorAll('[data-batch-tag-suggestion]').forEach(button=>{const matches=!query||button.dataset.batchTagSuggestion.toLowerCase().includes(query);button.hidden=!matches;if(matches)visible++});batchTagSuggestions.hidden=!visible}
function openBatchTagSuggestions(){updateBatchTagSuggestions()}
batchTagBar.querySelector('[data-batch-add]').onclick=()=>{const count=batchSelectedFigureIds.size;if(!count)return;batchTagDialog.querySelector('[data-batch-description]').textContent=`Apply one tag to ${formatFigureCount(count)} selected minifig${count===1?'':'s'}.`;batchTagSuggestionButtons.replaceChildren(...customTagSuggestions().map(tag=>{const button=document.createElement('button');button.type='button';button.dataset.batchTagSuggestion=tag;button.textContent=tag;return button}));batchTagInput.value='';batchTagSuggestions.hidden=true;batchTagDialog.showModal();batchTagInput.focus()};
batchTagDialog.querySelector('[data-batch-close]').onclick=closeBatchTagDialog;batchTagDialog.querySelector('[data-batch-search]').onclick=event=>{event.stopPropagation();openBatchTagSuggestions()};batchTagDialog.querySelector('[data-batch-suggestions-close]').onclick=event=>{event.stopPropagation();batchTagSuggestions.hidden=true;batchTagInput.focus({preventScroll:true})};batchTagInput.ondblclick=event=>{event.preventDefault();openBatchTagSuggestions()};batchTagInput.oninput=()=>{if(!batchTagSuggestions.hidden)updateBatchTagSuggestions()};batchTagSuggestionButtons.onclick=event=>{const button=event.target.closest('[data-batch-tag-suggestion]');if(!button)return;batchTagInput.value=button.dataset.batchTagSuggestion;batchTagSuggestions.hidden=true;batchTagInput.focus()};batchTagDialog.addEventListener('click',event=>{if(event.target===batchTagDialog)closeBatchTagDialog()});
batchTagDialog.querySelector('form').onsubmit=event=>{event.preventDefault();let tag=clean(batchTagInput.value);if(!tag)return;const existing=customTagSuggestions().find(value=>value.toLowerCase()===tag.toLowerCase());tag=existing||tag;const targets=figures.filter(figure=>batchSelectedFigureIds.has(figure.id));for(const figure of targets)if(!customTagsFor(figure).some(value=>value.toLowerCase()===tag.toLowerCase()))customTagsByFigure[figure.id]=[...customTagsFor(figure),tag];persistCustomTags();renderFilters();closeBatchTagDialog();clearBatchTagSelection();render();$('#resultCount').textContent=`Added “${tag}” to ${targets.length} minifig${targets.length===1?'':'s'}.`};
const renderWithoutBatchTagSelection=render;
render=()=>{const currentIds=new Set(figures.map(figure=>figure.id));for(const id of batchSelectedFigureIds)if(!currentIds.has(id))batchSelectedFigureIds.delete(id);renderWithoutBatchTagSelection();const items=visibleCollectionItems;document.querySelectorAll('#catalogue .card').forEach((card,index)=>{const figure=items[index],selected=figure&&batchSelectedFigureIds.has(figure.id);card.classList.toggle('batch-selected',selected);card.setAttribute('aria-selected',String(Boolean(selected)));if(figure){syncBatchSelectionButton(figure,card,selected);installMobileCardLongPress(figure,card)}card.addEventListener('click',event=>{if(!figure||!window.matchMedia('(min-width: 601px)').matches||(!event.ctrlKey&&!event.metaKey)||event.target.closest('.actions button,.add-photo-overlay,.batch-selection-toggle'))return;event.preventDefault();event.stopImmediatePropagation();toggleBatchTagSelection(figure,card)},{capture:true})});syncBatchTagBar()};

// Personal catalogues are private: read Sheets and Drive through the user's
// OAuth token. The built-in guest/demo catalogue keeps its public JSONP path.
const publicCatalogueLoad=load;
const publicCatalogueImageSource=imageSource;
const privatePhotoUrls=new Map(),privatePhotoRequests=new Map(),privatePhotoLoadQueue=[];
const MAX_PRIVATE_PHOTO_LOADS=6;
let privatePhotoLoadsActive=0,authenticatedLoadRevision=0;
const usesAuthenticatedCatalogue=()=>!SECRET_DEMO_MODE&&SHEET_ID!==DEFAULT_SHEET_ID;
const photoGrantProgress = new Map();
const PHOTO_PICKER_BATCH_SIZE = 35;

async function grantCollectionPhotoAccess() {
  const uid = window.collectorFirebaseUser;
  const collection = activeCollection;
  const spreadsheet = SHEET_ID;
  if (!uid || !usesAuthenticatedCatalogue() || collection === 'Brickset') {
    throw Error('Open your personal collection before granting photo access.');
  }
  const fileIds = [...new Set(figures
    .filter(figure => figure.sheetCollection === collection)
    .flatMap(figure => [drivePhotoId(figure.image), drivePhotoId(figure.altImage)])
    .filter(id => id && /^[a-zA-Z0-9_-]+$/.test(id)))];
  if (!fileIds.length) throw Error('This collection has no linked Google Drive photos.');
  const context = JSON.stringify([uid, spreadsheet, collection]);
  const stillActive = () => window.collectorFirebaseUser === uid && SHEET_ID === spreadsheet && activeCollection === collection;
  const progress = photoGrantProgress.get(context) || { confirmed: new Set(), nextIndex: 0 };
  const { confirmed } = progress;
  const remaining = () => fileIds.filter(id => !confirmed.has(id));
  const ordered = fileIds.slice(progress.nextIndex).concat(fileIds.slice(0, progress.nextIndex));
  const batch = ordered.filter(id => !confirmed.has(id)).slice(0, PHOTO_PICKER_BATCH_SIZE);
  if (!batch.length) return `Access verified for all ${fileIds.length} linked ${collection} photos.`;
  await restoreSheetsAccess();
  await loadPickerLibrary();
  if (!stillActive()) throw Error('The active collection or account changed. Please try again.');
  const selectedIds = await new Promise(resolve => {
    const api = google.picker;
    const view = new api.DocsView(api.ViewId.DOCS);
    view.setFileIds(batch.join(','));
    view.setMode(api.DocsViewMode.LIST);
    const picker = new api.PickerBuilder()
      .addView(view)
      .enableFeature(api.Feature.NAV_HIDDEN)
      .enableFeature(api.Feature.MULTISELECT_ENABLED)
      .setOAuthToken(sheetsAccessToken)
      .setDeveloperKey(GOOGLE_PICKER_API_KEY)
      .setAppId(GOOGLE_CLOUD_PROJECT_NUMBER)
      .setOrigin(location.origin)
      .setTitle(`Select ${collection} photos to grant access`)
      .setCallback(data => {
        if (data.action === api.Action.CANCEL) resolve([]);
        if (data.action === api.Action.PICKED) {
          resolve((data[api.Response.DOCUMENTS] || []).map(item => item[api.Document.ID]).filter(id => batch.includes(id)));
        }
      })
      .build();
    picker.setVisible(true);
  });
  if (!selectedIds.length) return 'Photo selection cancelled.';
  if (!stillActive()) throw Error('The active collection or account changed. Please reopen the collection.');
  const pending = [...new Set(selectedIds)];
  await Promise.all(Array.from({ length: Math.min(6, pending.length) }, async () => {
    while (pending.length && stillActive()) {
      const id = pending.shift();
      try {
        await sheetsRequest(`https://www.googleapis.com/drive/v3/files/${id}?fields=id&supportsAllDrives=true`);
        if (stillActive()) confirmed.add(id);
      } catch (error) {
        console.warn('Could not verify access to a selected photo.', error);
      }
    }
  }));
  if (!stillActive()) throw Error('The active collection or account changed. Please reopen the collection.');
  progress.nextIndex = (fileIds.indexOf(batch.at(-1)) + 1) % fileIds.length;
  photoGrantProgress.set(context, progress);
  render();
  const count = remaining().length;
  return count
    ? `Access verified for ${fileIds.length - count} of ${fileIds.length} photos. Choose Grant photo access again for the remaining photos.`
    : `Access verified for all ${fileIds.length} linked ${collection} photos. Reload the collection in Ferdium.`;
}
window.collectorGrantCollectionPhotoAccess = grantCollectionPhotoAccess;

function rowsFromSheetValues(values=[]){
  const headers=values[0]||[];
  return values.slice(1).map((cells,index)=>({
    sheetRow:index+2,
    raw:Object.fromEntries(headers.map((header,columnIndex)=>[clean(header),cells[columnIndex]??'']))
  })).filter(record=>Object.values(record.raw).some(value=>clean(value)));
}
function pumpPrivatePhotoQueue(){while(privatePhotoLoadsActive<MAX_PRIVATE_PHOTO_LOADS&&privatePhotoLoadQueue.length){privatePhotoLoadsActive++;privatePhotoLoadQueue.shift()().finally(()=>{privatePhotoLoadsActive--;pumpPrivatePhotoQueue()})}}
async function loadPrivatePhoto(fileId){
  if(privatePhotoUrls.has(fileId))return privatePhotoUrls.get(fileId);
  if(privatePhotoRequests.has(fileId))return privatePhotoRequests.get(fileId);
  const request=new Promise(resolve=>privatePhotoLoadQueue.push(async()=>{let result='';try{const response=await sheetsRequest(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true`),blob=await response.blob();if(!blob.type.startsWith('image/'))throw Error(`Drive file ${fileId} is not an image.`);result=URL.createObjectURL(blob);privatePhotoUrls.set(fileId,result)}catch(error){console.warn(`Could not load private Drive photo ${fileId}.`,error)}finally{privatePhotoRequests.delete(fileId);resolve(result)}}));
  privatePhotoRequests.set(fileId,request);
  pumpPrivatePhotoQueue();
  return request;
}
imageSource=url=>{const fileId=drivePhotoId(url);return fileId&&privatePhotoUrls.has(fileId)?privatePhotoUrls.get(fileId):publicCatalogueImageSource(url)};
const driveThumbnailSource=fileId=>`https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1000`;
const firefoxDrivePhotoRecovery=/firefox/i.test(navigator.userAgent);
document.addEventListener('error',async event=>{const image=event.target;if(!(image instanceof HTMLImageElement)||image.dataset.privatePhotoRecovery||!usesAuthenticatedCatalogue())return;const failedSource=image.currentSrc||image.src,fileId=drivePhotoId(failedSource);if(!fileId||isFallbackImageSource(image.src))return;if(!firefoxDrivePhotoRecovery&&!image.dataset.driveThumbnailTried&&/lh3\.googleusercontent\.com/i.test(failedSource)){event.stopImmediatePropagation();image.dataset.driveThumbnailTried='true';image.src=driveThumbnailSource(fileId);return}event.stopImmediatePropagation();image.dataset.privatePhotoRecovery='true';const recovered=await loadPrivatePhoto(fileId);if(recovered&&image.isConnected){image.src=recovered;return}delete image.dataset.privatePhotoRecovery;if(image.isConnected&&typeof image.onerror==='function')image.onerror()},{capture:true});
document.addEventListener('error',event=>{const image=event.target;if(image instanceof HTMLImageElement&&image.dataset.privatePhotoRecovery)event.stopImmediatePropagation()},{capture:true});
const directCatalogueImageSource=setCatalogueImageSource;
const firefoxPrivatePhotoObserver=firefoxDrivePhotoRecovery&&'IntersectionObserver'in window?new IntersectionObserver(entries=>{entries.forEach(async entry=>{if(!entry.isIntersecting)return;const image=entry.target,fileId=image.dataset.privatePhotoFileId;firefoxPrivatePhotoObserver.unobserve(image);if(!fileId||!image.isConnected)return;image.dataset.privatePhotoRecovery='true';const recovered=await loadPrivatePhoto(fileId);if(recovered&&image.isConnected&&image.dataset.privatePhotoFileId===fileId){image.src=recovered;return}delete image.dataset.privatePhotoRecovery;if(image.isConnected&&typeof image.onerror==='function')image.onerror()})},{rootMargin:'800px 0px'}):null;
setCatalogueImageSource=(image,url)=>{const fileId=drivePhotoId(url);if(!firefoxPrivatePhotoObserver||!usesAuthenticatedCatalogue()||!fileId)return directCatalogueImageSource(image,url);const cached=privatePhotoUrls.get(fileId);image.dataset.privatePhotoFileId=fileId;if(cached){image.src=cached;return}image.removeAttribute('src');firefoxPrivatePhotoObserver.observe(image)};
load=async()=>{
  if(activeCollection==='Brickset'){if(canReadBricksetCollection())return window.collectorLoadBrickset?.();return;}
  if(!usesAuthenticatedCatalogue())return publicCatalogueLoad();
  const revision=++authenticatedLoadRevision;
  updateDemoBadge();
  if(!document.body.classList.contains('wishlist-source'))$('#resultCount').textContent=`Loading ${activeCollection}…`;
  try{
    if(!window.collectorFirebaseUser)throw Error('Sign in with Google in Settings to open your private collection.');
    await restoreSheetsAccess();
    const escapedCollection=activeCollection.replace(/'/g,"''"),range=encodeURIComponent(`'${escapedCollection}'!A:ZZ`),response=await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${range}?majorDimension=ROWS`),records=rowsFromSheetValues((await response.json()).values||[]);
    if(revision!==authenticatedLoadRevision)return;
    if($('#reconnectGoogleAccess'))$('#reconnectGoogleAccess').hidden=true;
    figures=mapRows(records.map(record=>record.raw));
    figures.forEach((figure,index)=>{figure.sheetRow=records[index].sheetRow;figure.sheetCollection=activeCollection});
    renderFilters();
    render();
    loadExchangeRates();
  }catch(error){
    if(revision!==authenticatedLoadRevision||document.body.classList.contains('wishlist-source'))return;
    $('#resultCount').textContent='Could not open the private collection';
    $('#empty').hidden=false;
    $('#empty h2').textContent='Google access required';
    $('#empty p').textContent=error.message;
    let reconnect=$('#reconnectGoogleAccess');
    if(!reconnect){reconnect=document.createElement('button');reconnect.id='reconnectGoogleAccess';reconnect.type='button';reconnect.textContent='Connect Google Drive';$('#empty').append(reconnect);reconnect.onclick=async()=>{try{await window.collectorReconnectGoogleAccess()}catch(error){$('#empty p').textContent=error.message}};}
    reconnect.hidden=error.code!=='google_reconnect_required';
    $('#resetEmpty').hidden=true;
    if(window.collectorFirebaseUser)console.error(error);
  }finally{
    if(revision===authenticatedLoadRevision)window.collectorSplash?.ready();
  }
};
window.addEventListener('collector-google-auth',event=>{
  if(usesAuthenticatedCatalogue()&&event.detail?.uid)queueMicrotask(load);
});
if(usesAuthenticatedCatalogue())queueMicrotask(load);
window.addEventListener('beforeunload',()=>privatePhotoUrls.forEach(url=>URL.revokeObjectURL(url)));

// Dismiss the mobile software keyboard after a single-line field's Enter/Go/Search action.
document.addEventListener('keydown',event=>{
  if(event.key!=='Enter'||!window.matchMedia('(max-width: 600px)').matches)return;
  const input=event.target;
  if(!(input instanceof HTMLInputElement)||!['text','search','email','url','tel','number','password'].includes(input.type))return;
  setTimeout(()=>{if(document.activeElement===input)input.blur()},0);
});

// Keep the detail view open and unchanged until an Owned-to-Wishlist move is confirmed.
$('#detail').addEventListener('click',async event=>{const button=event.target.closest('#detailWish');if(!button)return;event.preventDefault();event.stopImmediatePropagation();const figure=activeDetailFigure;if(!figure)return;button.disabled=true;const changed=await toggleWished(figure);if(changed&&$('#detail').open){$('#detail').close();openDetail(figure)}else button.disabled=false},{capture:true});

// Do not render cached public images whose Drive files are in the bin.
let photoTrashCheckSignature='',photoTrashCheckPromise=null;
async function removeTrashedPhotosFromView(){if(!sheetsAccessToken||!figures.length)return;const registry=await loadPhotoFolderRegistry(),folderId=Object.entries(registry).find(([name])=>name.toLowerCase()===activeCollection.toLowerCase())?.[1];if(!folderId)return;const query=encodeURIComponent(`'${folderId}' in parents and trashed=true`),response=await sheetsRequest(`https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id)&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true`),trashedIds=new Set(((await response.json()).files||[]).map(file=>file.id));let changed=false;figures.forEach(figure=>{if(trashedIds.has(drivePhotoId(figure.image))){figure.image='';changed=true}if(trashedIds.has(drivePhotoId(figure.altImage))){figure.altImage='';changed=true}});if(changed){photoTrashCheckSignature=photoTrashSignature();renderWithoutTrashScheduling()}}
function photoTrashSignature(){return`${activeCollection}|${figures.flatMap(figure=>[drivePhotoId(figure.image),drivePhotoId(figure.altImage)]).filter(Boolean).sort().join(',')}`}
function schedulePhotoTrashCheck(){const signature=photoTrashSignature();if(!sheetsAccessToken||!figures.length||signature===photoTrashCheckSignature||photoTrashCheckPromise)return;photoTrashCheckSignature=signature;photoTrashCheckPromise=removeTrashedPhotosFromView().catch(error=>{photoTrashCheckSignature='';console.warn('Could not check photo trash state.',error)}).finally(()=>{photoTrashCheckPromise=null})}
const renderWithoutTrashScheduling=render;render=()=>{renderWithoutTrashScheduling();queueMicrotask(schedulePhotoTrashCheck)};
window.addEventListener('collector-google-auth',event=>{if(event.detail?.accessToken){photoTrashCheckSignature='';queueMicrotask(schedulePhotoTrashCheck)}});

// Display ALT Photo URL as a fallback when the primary Photo URL is empty.
function useAlternatePhotoFallback(figure,callback){if(figure.image||!figure.altImage)return callback();const alternate=figure.altImage;figure.image=alternate;figure.altImage='';try{return callback()}finally{figure.image='';figure.altImage=alternate}}
const renderWithPhotoTrashCheck=render;render=()=>{const fallbackFigures=figures.filter(figure=>!figure.image&&figure.altImage),alternateUrls=fallbackFigures.map(figure=>figure.altImage);fallbackFigures.forEach((figure,index)=>{figure.image=alternateUrls[index];figure.altImage=''});try{return renderWithPhotoTrashCheck()}finally{fallbackFigures.forEach((figure,index)=>{figure.image='';figure.altImage=alternateUrls[index]})}};
const openDetailWithAlternateFallback=openDetail;openDetail=figure=>useAlternatePhotoFallback(figure,()=>openDetailWithAlternateFallback(figure));
openAddPhoto=figure=>figure.image?openPhotoManager(figure):beginManagedPhotoSelection(figure,'primary');
function showPhotoReplaceChoices(figure){photoManagerDescription.textContent='Which photo do you want to replace?';photoManagerActions.innerHTML=`<button type="button" class="photo-replace-choice" data-replace-photo="primary"><img src="${escapeHtml(imageSource(figure.image))}" alt="Main photo preview"><span><strong>Main photo</strong><small>Photo URL</small></span><span class="material-symbols-rounded photo-replace-choice-icon" aria-hidden="true">replace_image</span></button><button type="button" class="photo-replace-choice" data-replace-photo="alternate"><img src="${escapeHtml(imageSource(figure.altImage))}" alt="Alternate photo preview"><span><strong>Alternate photo</strong><small>ALT Photo URL</small></span><span class="material-symbols-rounded photo-replace-choice-icon" aria-hidden="true">replace_image</span></button><button type="button" data-photo-action="back"><span class="material-symbols-rounded">arrow_back</span><span><strong>Back</strong><small>Return to photo options</small></span></button>`}

// New figures may omit a brand and can queue a primary photo before their ID exists.
const mapRowsWithoutBrandFallback=mapRows;
mapRows=rows=>mapRowsWithoutBrandFallback(rows).map((figure,index)=>({...figure,brand:column(rows[index],['brand','maker','company','theme'])}));
const renderFiltersWithoutBlankBrands=renderFilters;
renderFilters=()=>{renderFiltersWithoutBlankBrands();document.querySelectorAll('.brand-filter').forEach(input=>{if(!input.value)input.closest('label')?.remove()})};
const updateStatsWithoutBlankBrands=updateStats;
updateStats=()=>{updateStatsWithoutBlankBrands();$('#brandStat').textContent=new Set(figures.filter(figure=>!isHidden(figure)).map(figure=>figure.brand).filter(Boolean)).size};

const newFigureBrand=$('#newFigureBrand'),newFigurePhoto=document.createElement('input'),newFigurePhotoButton=document.createElement('button'),newFigurePhotoLabel=document.createElement('span'),pendingNewFigurePhotoTarget={id:'pending-new-figure',name:'new minifig',raw:{'#':'pending-new-figure'}};
let pendingNewFigurePhoto=null;
newFigureBrand.required=false;
newFigurePhoto.type='file';newFigurePhoto.accept='image/*';newFigurePhoto.hidden=true;newFigurePhoto.id='newFigurePhoto';
newFigurePhotoButton.type='button';newFigurePhotoButton.id='addNewFigurePhoto';newFigurePhotoButton.setAttribute('aria-label','Add photo');newFigurePhotoButton.title='Add photo';newFigurePhotoButton.innerHTML='<span class="material-symbols-rounded" aria-hidden="true">add_a_photo</span>';
newFigurePhotoLabel.className='add-new-photo-label';newFigurePhotoLabel.textContent='Photo';newFigurePhotoButton.append(newFigurePhotoLabel);
$('#cancelAddFigure').before(newFigurePhotoButton);addFigureForm.append(newFigurePhoto);
function setPendingNewFigurePhoto(photo){pendingNewFigurePhoto=photo||null;newFigurePhotoButton.classList.toggle('photo-selected',!!pendingNewFigurePhoto);newFigurePhotoLabel.textContent=pendingNewFigurePhoto?'Photo selected':'Photo'}
function clearPendingNewFigurePhoto(){setPendingNewFigurePhoto(null);newFigurePhoto.value=''}
newFigurePhotoButton.onclick=()=>{const openSource=source=>{newFigurePhoto.value='';if(source==='camera')newFigurePhoto.setAttribute('capture','environment');else newFigurePhoto.removeAttribute('capture');newFigurePhoto.click()};if(window.matchMedia('(max-width: 600px)').matches)chooseMobilePhotoSource(openSource);else openSource('gallery')};
newFigurePhoto.onchange=()=>{const file=newFigurePhoto.files[0];if(!file)return;if(window.matchMedia('(max-width: 600px)').matches){openMobileCrop(file,pendingNewFigurePhotoTarget);return}setPendingNewFigurePhoto(file)};
const uploadMobileCameraPhotoWithNewFigureSupport=uploadMobileCameraPhoto;
uploadMobileCameraPhoto=(photo,figure)=>{if(figure===pendingNewFigurePhotoTarget){setPendingNewFigurePhoto(photo);return Promise.resolve()}return uploadMobileCameraPhotoWithNewFigureSupport(photo,figure)};
const openAddFigureWithPhotoReset=openAddFigure;openAddFigure=()=>{clearPendingNewFigurePhoto();$('#submitAddFigure').disabled=false;newFigurePhotoButton.disabled=false;openAddFigureWithPhotoReset()};addFigureButton.onclick=openAddFigure;
const closeAddFigureWithPhotoReset=closeAddFigure;closeAddFigure=()=>{clearPendingNewFigurePhoto();closeAddFigureWithPhotoReset()};$('#closeAddFigure').onclick=closeAddFigure;$('#cancelAddFigure').onclick=closeAddFigure;
addFigureForm.addEventListener('submit',async event=>{event.preventDefault();event.stopImmediatePropagation();if(addFigureAlreadySaved)return;if(bricklinkLookupBusy||($('#newBricklinkCode').value.trim()&&pendingBricklinkFigure?.bricklinkCode!==$('#newBricklinkCode').value.trim().toLowerCase())){addFigureStatus.textContent='Fetch the entered BrickLink code before saving, or clear it to add manually.';return}const submit=$('#submitAddFigure'),entry={name:clean($('#newFigureName').value),character:clean($('#newFigureCharacter').value),brand:clean(newFigureBrand.value),condition:clean(conditionInput.value)||'New',value:$('#newFigureValue').value,currency:$('#newFigureCurrency').value,origin:clean($('#newFigureOrigin').value),bricklink:pendingBricklinkFigure},photo=pendingNewFigurePhoto;if(!entry.name)return;submit.disabled=true;newFigurePhotoButton.disabled=true;addFigureStatus.textContent=`Adding to ${activeCollection}…`;let added=null;try{added=await appendFigureToActiveSheet(entry);addFigureAlreadySaved=true;if(photo){addFigureStatus.textContent=`Uploading photo for ${entry.name}…`;const figure={id:added.id,sheetRow:added.sheetRow,sheetCollection:added.sheetCollection,name:entry.name,image:'',altImage:'',raw:{'#':added.id}},uploaded=await uploadFigurePhoto(photo,figure);await saveFigurePhoto(figure,uploaded.url)}addFigureStatus.textContent=photo?'Minifig and photo added. Refreshing the collection…':'Minifig added. Refreshing the collection…';figures=[];$('#catalogue').replaceChildren();load();clearPendingNewFigurePhoto();setTimeout(()=>addFigureDialog.close(),500)}catch(error){if(added){addFigureStatus.textContent=`Minifig #${added.id} was added, but its photo was not saved: ${error.message} Close this window and add the photo from the minifig. Do not add it again.`;figures=[];$('#catalogue').replaceChildren();load();clearPendingNewFigurePhoto()}else{if(error.mayHaveAdded)addFigureAlreadySaved=true;addFigureStatus.textContent=error.message}}finally{submit.disabled=false;newFigurePhotoButton.disabled=addFigureAlreadySaved}},{capture:true});

// Hand a public Drive photo URL to the user's ChatGPT Project without API usage.
const PHOTO_CLEANING_PROJECT_URL='https://chatgpt.com/g/g-p-6a46b3d92aac8191b713d358ec0a1790-toy-photos/project';
function aiCleaningSource(figure,target){const source=target==='alternate'?figure.altImage:figure.image,fileId=drivePhotoId(source);return{source,direct:fileId?`https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`:source,filename:`${figureNumber(figure)}${target==='alternate'?'b':''}.png`}}
function aiCleaningPrompt(figure,target){const photo=aiCleaningSource(figure,target),label=target==='alternate'?'alternate':'main';return`Clean the ${label} catalogue photo for “${figure.name}” according to this Project's instructions.\n\nSource image (direct download):\n${photo.direct}\n\nOriginal sharing URL:\n${photo.source}\n\nMandatory output requirements:\n- Preserve the exact photographed physical minifig, printing, colours, materials, accessories, proportions, and authentic imperfections.\n- Apply only a gentle, physically plausible rotation and perspective correction so the minifig appears upright and directly front-facing. Do not invent unseen surfaces.\n- Isolate the complete minifig on a genuinely transparent background, with no floor, shadow, reflection, halo, or baked-in background colour.\n- Centre it with equal margins at approximately 75% of the image height.\n- Return a precise 1254 × 1254 RGBA PNG.\n- Do not redesign, recreate, idealise, or substitute any part.\n\nPlease return only the cleaned image and use this filename when downloaded: ${photo.filename}`}
function copyAiCleaningPrompt(text){const textarea=document.createElement('textarea');textarea.value=text;textarea.setAttribute('readonly','');textarea.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(textarea);textarea.select();let copied=false;try{copied=document.execCommand('copy')}catch(error){console.debug('Clipboard fallback failed.',error)}textarea.remove();if(copied)return Promise.resolve(true);if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(text).then(()=>true).catch(()=>false);return Promise.resolve(false)}
async function openAiPhotoCleaning(figure,target){const source=target==='alternate'?figure.altImage:figure.image;if(!source){photoManagerStatus.textContent='This photo slot is empty.';return}const prompt=aiCleaningPrompt(figure,target),copyResult=copyAiCleaningPrompt(prompt),projectTab=window.open(PHOTO_CLEANING_PROJECT_URL,'_blank');if(projectTab)projectTab.opener=null;const copied=await copyResult;photoManagerStatus.textContent=copied?'Prompt copied. Paste it into the ChatGPT Project that just opened.':'The ChatGPT Project opened, but the prompt could not be copied. Please allow clipboard access and try again.'}
function showAiCleaningChoices(figure){photoManagerDescription.textContent='Which photo do you want to clean with AI?';photoManagerActions.innerHTML=`<button type="button" class="photo-replace-choice" data-ai-photo="primary"><img src="${escapeHtml(imageSource(figure.image))}" alt="Main photo preview"><span><strong>Main photo</strong><small>Output: ${escapeHtml(figureNumber(figure))}.png</small></span><span class="material-symbols-rounded photo-replace-choice-icon" aria-hidden="true">auto_fix_high</span></button><button type="button" class="photo-replace-choice" data-ai-photo="alternate"><img src="${escapeHtml(imageSource(figure.altImage))}" alt="Alternate photo preview"><span><strong>Alternate photo</strong><small>Output: ${escapeHtml(figureNumber(figure))}b.png</small></span><span class="material-symbols-rounded photo-replace-choice-icon" aria-hidden="true">auto_fix_high</span></button><button type="button" data-photo-action="back"><span class="material-symbols-rounded">arrow_back</span><span><strong>Back</strong><small>Return to photo options</small></span></button>`}

// Keep canonical Drive sharing URLs in Sheets; cache-busting belongs only to rendered image requests.
function canonicalDrivePhotoUrl(url,fileId=''){const id=fileId||drivePhotoId(url);return id?`https://drive.google.com/file/d/${id}/view?usp=sharing`:url}
document.querySelector('.display-photo-animation-setting .mobile-setting-description')?.replaceChildren('Automatically switch between alternate photos.');
animateSettingsTab=function(nextTab,direction){if(nextTab===activeSettingsTab)return;activateSettingsTab(nextTab);const panel=document.querySelector(`[data-settings-panel="${nextTab}"]`);panel?.animate([{transform:`translateX(${direction>0?'100%':'-100%'})`,opacity:.35},{transform:'translateX(0)',opacity:1}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'})};
/* GitHub's raw-file CDN can remain stale after a push; use the repository API for the About version check. */
checkAboutVersionWithoutUpdating=async function(){const latest=$('#latestAppVersion'),status=$('#aboutVersionStatus'),refresh=$('#refreshLatestVersion');if(!latest||!status||!refresh)return;latest.textContent='Checking…';status.textContent='Checking GitHub for the latest version…';refresh.disabled=true;try{const url=`https://api.github.com/repos/mreizinho/custom-minifigs-collector/contents/index.html?ref=main&_versionCheck=${Date.now()}`,response=await fetch(url,{cache:'no-store',headers:{Accept:'application/vnd.github.raw+json'}});if(!response.ok)throw Error(`GitHub version check failed (${response.status})`);const html=await response.text(),match=html.match(/app\.js\?v=([^"'&<]+)/);if(!match)throw Error('The version in GitHub could not be identified.');const githubVersion=decodeURIComponent(match[1]);latest.textContent=formatAppVersion(githubVersion);const newer=githubVersion.localeCompare(loadedAppVersion,undefined,{numeric:true})>0;status.textContent=githubVersion===loadedAppVersion?'You are using the latest GitHub version.':newer?'A newer GitHub version is available. Press the button below to update.':'This loaded version is newer than GitHub main.'}catch(error){latest.textContent='Unavailable';status.textContent=error.message}finally{refresh.disabled=false}};
setTimeout(()=>document.querySelector('.settings-version-heading h3')?.replaceChildren('Engine version'),0);
checkAboutVersionWithoutUpdating=async function(){const latest=$('#latestAppVersion'),status=$('#aboutVersionStatus'),refresh=$('#refreshLatestVersion');if(!latest||!status||!refresh)return;latest.textContent='Checking…';status.textContent='Checking GitHub for the latest version…';refresh.disabled=true;try{const url=`https://api.github.com/repos/mreizinho/custom-minifigs-collector/contents/index.html?ref=main&_versionCheck=${Date.now()}`,response=await fetch(url,{cache:'no-store',headers:{Accept:'application/vnd.github.raw+json'}});if(!response.ok)throw Error(`GitHub version check failed (${response.status})`);const html=await response.text(),match=html.match(/app\.js\?v=([^"'&<]+)/);if(!match)throw Error('The version in GitHub could not be identified.');const githubVersion=decodeURIComponent(match[1]);latest.textContent=formatAppVersion(githubVersion);const newer=githubVersion.localeCompare(loadedAppVersion,undefined,{numeric:true})>0;status.textContent=githubVersion===loadedAppVersion?'You are using the latest GitHub version.':newer?'A newer GitHub version is available. Use the sync button above to update.':'This loaded version is newer than GitHub main.'}catch(error){latest.textContent='Unavailable';status.textContent=error.message}finally{refresh.disabled=false}};

// Resolve a minifig's current row by its unique ID before any destructive or
// persistent mutation. Cached row numbers become unsafe if Sheet rows move.
const updateFigureStatusWithoutRowGuard=updateFigureStatusInSheet;
updateFigureStatusInSheet=async(figure,status)=>{await resolveFigureSheetRow(figure);return updateFigureStatusWithoutRowGuard(figure,status)};
const saveFigureDetailsWithoutRowGuard=saveFigureDetails;
saveFigureDetails=async(figure,entry,status)=>{await resolveFigureSheetRow(figure);return saveFigureDetailsWithoutRowGuard(figure,entry,status)};
const deleteFigureWithoutRowGuard=deleteFigureFromActiveSheet;
deleteFigureFromActiveSheet=async figure=>{await resolveFigureSheetRow(figure);return deleteFigureWithoutRowGuard(figure)};

// The secret `preorder` search spans every collection. The Pre-ordered filter
// checkbox deliberately continues to use only the currently loaded collection.
let allCollectionPreorders=null,allCollectionPreordersRequest=null,allCollectionPreordersSheet='';
const preorderSecretSearchActive=()=>!document.body.classList.contains("wishlist-source")&&$('#search').value.toLowerCase().trim().split(/\s+/).includes('preorder');
function accentForCollection(collection){const accents=storedColorMap('minifig-collection-accents');return accents[collection]||localStorage.getItem(`minifig-accent-${collection}`)||localStorage.getItem('minifig-accent')||'#ff5a35'}
function mapRowsForCollection(rows,collection){const previousCollection=activeCollection;activeCollection=collection;try{return mapRows(rows).map(figure=>({...figure,sheetCollection:collection,sourceCollection:collection}))}finally{activeCollection=previousCollection}}
async function loadAllCollectionPreorders(){
  if(!usesAuthenticatedCatalogue()||!window.collectorFirebaseUser)return figures.filter(isPreordered).map(figure=>({...figure,sourceCollection:activeCollection,sheetCollection:figure.sheetCollection||activeCollection}));
  await restoreSheetsAccess();
  const groups=await Promise.all(COLLECTIONS.filter(collection=>!isBricksetCollection(collection)).map(async collection=>{
    const escaped=collection.replace(/'/g,"''"),range=encodeURIComponent(`'${escaped}'!A:ZZ`),response=await sheetsRequest(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${range}?majorDimension=ROWS`),records=rowsFromSheetValues((await response.json()).values||[]),mapped=mapRowsForCollection(records.map(record=>record.raw),collection);
    mapped.forEach((figure,index)=>figure.sheetRow=records[index].sheetRow);
    return mapped.filter(isPreordered)
  }));
  return groups.flat()
}
function scheduleAllCollectionPreorders(){
  if(!preorderSecretSearchActive())return;
  if(allCollectionPreordersSheet!==SHEET_ID){allCollectionPreorders=null;allCollectionPreordersRequest=null;allCollectionPreordersSheet=SHEET_ID}
  if(allCollectionPreorders||allCollectionPreordersRequest)return;
  allCollectionPreordersRequest=loadAllCollectionPreorders().then(items=>{allCollectionPreorders=items;if(preorderSecretSearchActive())render()}).catch(error=>{console.error('Could not load pre-orders from every collection.',error);if(preorderSecretSearchActive())$('#resultCount').textContent='Could not load preorders from all collections'}).finally(()=>{allCollectionPreordersRequest=null})
}
const filteredForActiveCollection=filtered;
filtered=()=>{
  if(!preorderSecretSearchActive()||!allCollectionPreorders)return filteredForActiveCollection();
  const currentFigures=figures;
  figures=allCollectionPreorders;
  try{return filteredForActiveCollection()}finally{figures=currentFigures}
};
const renderBeforeGlobalPreorders=render;
render=()=>{
  renderBeforeGlobalPreorders();
  if(!preorderSecretSearchActive()){document.body.classList.remove('global-preorder-results');if(!allCollectionPreordersRequest)allCollectionPreorders=null;return}
  scheduleAllCollectionPreorders();
  document.body.classList.add('global-preorder-results');
  if(!allCollectionPreorders){if(allCollectionPreordersRequest)$('#resultCount').textContent='Loading preorders from all collections…';return}
  const items=visibleCollectionItems,cards=[...document.querySelectorAll('#catalogue .card')];
  cards.forEach((card,index)=>{
    const figure=items[index];if(!figure)return;
    const collection=figure.sourceCollection||figure.sheetCollection||activeCollection;
    card.dataset.sourceCollection=collection;
    card.style.setProperty('--collection-accent',accentForCollection(collection));
    card.title=`${figure.name} · ${collection}`;
    const jump=document.createElement('button');
    jump.type='button';jump.className='collection-preorder-jump';jump.innerHTML='<span class="collection-preorder-jump-icon material-symbols-rounded" aria-hidden="true">developer_guide</span>';jump.title=`Open ${collection} preorders`;jump.setAttribute('aria-label',jump.title);
    jump.onclick=event=>{event.preventDefault();event.stopPropagation();showCollectionPreorders(collection)};
    if(card.querySelector('.bricklink-catalogue-link'))jump.classList.add('beside-bricklink-link');
    card.append(jump)
  });
  $('#resultCount').textContent=`ALL COLLECTIONS: Showing ${formatFigureCount(items.length)} preordered minifigs`
};
function showCollectionPreorders(collection){
  const collectionChanged=collection!==activeCollection;
  if(collectionChanged)selectCollection(collection);
  else{document.querySelectorAll('.filters input').forEach(input=>input.checked=false);$('#search').value=''}
  const preorderFilter=document.querySelector('.state-filter[value="preordered"]');
  if(preorderFilter)preorderFilter.checked=true;
  if(!collectionChanged)render()
}
window.addEventListener('collector-google-auth',()=>{allCollectionPreorders=null;allCollectionPreordersRequest=null;allCollectionPreordersSheet=''});

// The secret-search popover overlaps the search icon visually. Treat clicks
// inside the icon's actual bounds as search-focus clicks, never as its first row.
document.addEventListener('click',event=>{
  const icon=document.querySelector('.search .material-symbols-rounded'),rect=icon?.getBoundingClientRect();
  if(!rect||event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)return;
  event.preventDefault();event.stopImmediatePropagation();catalogueSearch.focus()
},true);

// Keep the custom accent editor as a reversible disclosure panel.
const customAccentDisclosure=$('#openCustomAccent'),customAccentPanel=$('#customColorPanel');
customAccentDisclosure.setAttribute('aria-controls','customColorPanel');
customAccentDisclosure.setAttribute('aria-expanded','false');
let customAccentRevealTimer=0;
function setCustomAccentPanel(open){
  clearTimeout(customAccentRevealTimer);
  customAccentRevealTimer=0;
  if(open){
    stageCustomColor(savedCustomAccent());
    customAccentPanel.hidden=true;
    customAccentDisclosure.setAttribute('aria-expanded','true');
    customAccentRevealTimer=setTimeout(()=>{customAccentRevealTimer=0;if(customAccentDisclosure.getAttribute('aria-expanded')==='true')customAccentPanel.hidden=false},120);
    return
  }
  customAccentPanel.hidden=true;
  customAccentDisclosure.setAttribute('aria-expanded','false')
}
customAccentDisclosure.onclick=()=>setCustomAccentPanel(customAccentDisclosure.getAttribute('aria-expanded')!=='true');
$('#cancelCustomAccent').onclick=()=>setCustomAccentPanel(false);
const closeAccentPickerWithCollapsedCustomPanel=closeAccentPicker;
closeAccentPicker=()=>{closeAccentPickerWithCollapsedCustomPanel();setCustomAccentPanel(false)};

// The preorder statistic is a current-collection filter, not the global
// `preorder` secret search.
document.querySelector('.preordered-stat-note')?.addEventListener('click',event=>{
  event.preventDefault();event.stopImmediatePropagation();
  document.querySelectorAll('.filters input').forEach(input=>input.checked=false);
  $('#search').value='';
  const preorderFilter=document.querySelector('.state-filter[value="preordered"]');
  if(preorderFilter)preorderFilter.checked=true;
  render()
},true);
document.querySelector('[data-secret-search="preorder"] span')?.replaceChildren('Minifigs pre-ordered (all collections)');

function collectionRenameError(name,names,oldName){if(!name)return 'Enter a collection name.';if(name.length>100||/[\[\]:*?\/\\]/.test(name))return 'Use up to 100 characters without [ ] : * ? / or backslash.';if(name.startsWith('_'))return 'Collection names cannot start with an underscore.';if(names.some(existing=>existing!==oldName&&existing.toLowerCase()===name.toLowerCase()))return 'A collection with this name already exists.';return ''}
function renamedFigureKey(id,oldName,newName,primary){return !primary&&String(id).startsWith(`${oldName}::`)?`${newName}::${String(id).slice(oldName.length+2)}`:id}
async function renameCollectionSheet(oldName,newName){
  if(SECRET_DEMO_MODE||!window.collectorFirebaseUser)throw Error('Sign in with Google before renaming a collection.');
  const spreadsheetId=SHEET_ID,user=window.collectorFirebaseUser;await restoreSheetsAccess();
  const base=`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}`,response=await sheetsRequest(`${base}?fields=sheets.properties(sheetId,title)`),sheets=(await response.json()).sheets||[],names=sheets.map(sheet=>sheet.properties.title),sheet=sheets.find(sheet=>sheet.properties.title===oldName);
  if(!sheet)throw Error('This collection no longer exists. Refresh the collection menu.');
  const error=collectionRenameError(newName,names,oldName);if(error)throw Error(error);
  await synchronizeWorkbookPreferences();
  const requests=[{updateSheetProperties:{properties:{sheetId:sheet.properties.sheetId,title:newName},fields:'title'}}];
  if(SHEET_ID!==spreadsheetId||window.collectorFirebaseUser!==user)throw Error('The spreadsheet or Google account changed. Try again.');
  await sheetsRequest(`${base}:batchUpdate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requests})});
  return {spreadsheetId,user};
}
function updateRenamedCollectionLocally(oldName,newName){
  const primary=oldName===COLLECTIONS[0],mapId=id=>renamedFigureKey(id,oldName,newName,primary),order=orderedCollectionMenuNames().map(name=>name===oldName?newName:name);
  for(const set of [selected,wished,removedOwned,removedWished])for(const id of [...set]){const renamed=mapId(id);if(renamed!==id){set.delete(id);set.add(renamed)}}
  for(const id of Object.keys(customTagsByFigure)){const renamed=mapId(id);if(renamed!==id){customTagsByFigure[renamed]=customTagsByFigure[id];delete customTagsByFigure[id]}}
  if(Object.hasOwn(customTagVocabularyByCollection,oldName)){customTagVocabularyByCollection[newName]=customTagVocabularyByCollection[oldName];delete customTagVocabularyByCollection[oldName]}
  for(const key of ['minifig-collection-accents','minifig-collection-custom-accents']){const colors=storedColorMap(key);if(Object.hasOwn(colors,oldName)){colors[newName]=colors[oldName];delete colors[oldName];localStorage.setItem(key,JSON.stringify(colors))}}
  for(const prefix of ['minifig-accent-','minifig-custom-accent-']){const value=localStorage.getItem(prefix+oldName);if(value!==null){localStorage.setItem(prefix+newName,value);localStorage.removeItem(prefix+oldName)}}
  COLLECTIONS=COLLECTIONS.map(name=>name===oldName?newName:name);localStorage.setItem('minifig-collections',JSON.stringify(COLLECTIONS));collectionSettingsInput.value=COLLECTIONS.join('\n');
  if(activeCollection===oldName){activeCollection=newName;localStorage.setItem('minifig-collection',newName);figures.forEach(figure=>{figure.id=mapId(figure.id);figure.sheetCollection=newName;if(figure.sourceCollection===oldName)figure.sourceCollection=newName})}
  localStorage.setItem(`minifig-collection-order-${SHEET_ID}`,JSON.stringify(order));window.dispatchEvent(new CustomEvent('collector-collection-order-changed',{detail:{spreadsheetId:SHEET_ID,order}}));
  allCollectionPreorders=null;allCollectionPreordersRequest=null;
  persist();persistCustomTags();rebuildCollectionChoices();renderFilters();render();
}
const renameCollectionDialog=document.createElement('dialog');renameCollectionDialog.className='add-figure-dialog rename-collection-dialog';renameCollectionDialog.setAttribute('aria-labelledby','renameCollectionTitle');renameCollectionDialog.innerHTML='<form id="renameCollectionForm"><h2 id="renameCollectionTitle">Rename collection</h2><label>Name<input id="renameCollectionName" required maxlength="100" autocomplete="off"></label><p id="renameCollectionStatus" class="settings-status" role="status" aria-live="polite"></p><div class="add-figure-actions"><button type="button" id="cancelRenameCollection">Cancel</button><button type="submit" id="saveRenameCollection">Save</button></div></form>';document.body.append(renameCollectionDialog);
let renamingCollection='',collectionRenameBusy=false;
let restoreMenuAfterRename=null;
function openRenameCollection(name,{fromSwipe=false}={}){if(!fromSwipe&&!window.matchMedia('(min-width:601px) and (pointer:fine)').matches)return;restoreMenuAfterRename=collectionMenuElement.hidden?null:captureCollectionMenuRestore();renamingCollection=name;$('#renameCollectionName').value=name;$('#renameCollectionStatus').textContent='';closeCollectionMenu();renameCollectionDialog.showModal();$('#renameCollectionName').focus();$('#renameCollectionName').select()}
$('#cancelRenameCollection').onclick=()=>{if(!collectionRenameBusy)renameCollectionDialog.close()};renameCollectionDialog.addEventListener('cancel',event=>{if(collectionRenameBusy)event.preventDefault()});
$('#renameCollectionForm').onsubmit=async event=>{event.preventDefault();if(collectionRenameBusy)return;const oldName=renamingCollection,newName=clean($('#renameCollectionName').value),message=$('#renameCollectionStatus');if(newName===oldName){renameCollectionDialog.close();return}const error=collectionRenameError(newName,COLLECTIONS,oldName);if(error){message.textContent=error;return}collectionRenameBusy=true;$('#saveRenameCollection').disabled=true;message.textContent='Renaming spreadsheet tab…';let saved=false;try{const context=await renameCollectionSheet(oldName,newName);saved=true;if(SHEET_ID===context.spreadsheetId&&window.collectorFirebaseUser===context.user)updateRenamedCollectionLocally(oldName,newName);restoreMenuAfterRename=null;renameCollectionDialog.close();$('#resultCount').textContent=`Collection renamed to ${newName}.`}catch(error){message.textContent=saved?`The spreadsheet tab was renamed, but local settings could not refresh: ${error.message}. Reload the website.`:error.message}finally{collectionRenameBusy=false;$('#saveRenameCollection').disabled=false}};
collectionMenuElement.addEventListener('click',event=>{const control=event.target.closest('[data-rename-collection]');if(!control)return;event.preventDefault();event.stopImmediatePropagation();openRenameCollection(control.dataset.renameCollection)},true);
collectionMenuElement.addEventListener('keydown',event=>{const control=event.target.closest('[data-rename-collection]');if(control&&(event.key==='Enter'||event.key===' ')){event.preventDefault();event.stopImmediatePropagation();openRenameCollection(control.dataset.renameCollection)}},true);
// Menu ordering is separate from COLLECTIONS, which also defines figure IDs.
function mergeCollectionMenuOrder(names,saved){const known=new Set(names),seen=new Set();return [...(Array.isArray(saved)?saved:[]),...names].filter(name=>known.has(name)&&!seen.has(name)&&seen.add(name))}
function moveCollectionMenuName(names,source,target,after=false){if(source===target||!names.includes(source)||!names.includes(target))return [...names];const result=names.filter(name=>name!==source);result.splice(result.indexOf(target)+(after?1:0),0,source);return result}
function orderedCollectionMenuNames(){let saved=[];try{saved=JSON.parse(localStorage.getItem(`minifig-collection-order-${SHEET_ID}`)||'[]')}catch{}return mergeCollectionMenuOrder(COLLECTIONS,saved)}
function handleCollectionNumberShortcut(event){
  if(event.defaultPrevented||event.isComposing||!event.ctrlKey||event.altKey||event.metaKey||event.shiftKey||!/^[1-9]$/.test(event.key))return;
  const installed=window.matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)').matches||navigator.standalone===true;
  if(!installed||document.documentElement.classList.contains('pwa-splash-pending')||document.querySelector('dialog:modal'))return;
  const collection=orderedCollectionMenuNames()[Number(event.key)-1];
  if(!collection)return;
  event.preventDefault();
  if(!event.repeat)selectCollection(collection);
}
document.addEventListener('keydown',handleCollectionNumberShortcut);
const collectionDragDesktop=window.matchMedia('(min-width: 601px) and (pointer: fine)');
let draggedCollection='',draggedCollectionSheet='',suppressCollectionClickUntil=0;
function clearCollectionDropMarkers(){collectionMenuElement.querySelectorAll('.collection-drop-before,.collection-drop-after').forEach(row=>row.classList.remove('collection-drop-before','collection-drop-after'))}
function resetCollectionDrag(){draggedCollection='';draggedCollectionSheet='';clearCollectionDropMarkers();collectionMenuElement.querySelectorAll('.collection-dragging').forEach(row=>row.classList.remove('collection-dragging'))}
collectionMenuElement.addEventListener('click',event=>{if(Date.now()<suppressCollectionClickUntil){event.preventDefault();event.stopImmediatePropagation()}},{capture:true});
collectionMenuElement.addEventListener('dragstart',event=>{const row=event.target.closest('[data-collection]');if(!collectionDragDesktop.matches||!row||event.target.closest('[data-delete-collection],[data-rename-collection]')){event.preventDefault();return}draggedCollection=row.dataset.collection;draggedCollectionSheet=SHEET_ID;row.classList.add('collection-dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedCollection)});
collectionMenuElement.addEventListener('dragover',event=>{const row=event.target.closest('[data-collection]');if(!draggedCollection||!row||!collectionDragDesktop.matches||draggedCollectionSheet!==SHEET_ID)return;event.preventDefault();event.dataTransfer.dropEffect='move';clearCollectionDropMarkers();if(row.dataset.collection===draggedCollection)return;const after=event.clientY>row.getBoundingClientRect().top+row.getBoundingClientRect().height/2;row.classList.add(after?'collection-drop-after':'collection-drop-before')});
collectionMenuElement.addEventListener('drop',event=>{if(!draggedCollection)return;event.preventDefault();event.stopPropagation();const row=event.target.closest('[data-collection]');if(!row||!collectionDragDesktop.matches||draggedCollectionSheet!==SHEET_ID){resetCollectionDrag();return}const after=event.clientY>row.getBoundingClientRect().top+row.getBoundingClientRect().height/2,order=moveCollectionMenuName(orderedCollectionMenuNames(),draggedCollection,row.dataset.collection,after);suppressCollectionClickUntil=Date.now()+400;resetCollectionDrag();try{localStorage.setItem(`minifig-collection-order-${SHEET_ID}`,JSON.stringify(order));window.dispatchEvent(new CustomEvent('collector-collection-order-changed',{detail:{spreadsheetId:SHEET_ID,order}}));rebuildCollectionChoices()}catch(error){$('#resultCount').textContent=`Could not save collection order: ${error.message}`}});
collectionMenuElement.addEventListener('dragend',()=>{suppressCollectionClickUntil=Date.now()+400;resetCollectionDrag()});
collectionMenuElement.addEventListener('dragleave',event=>{if(!collectionMenuElement.contains(event.relatedTarget))clearCollectionDropMarkers()});
collectionDragDesktop.addEventListener('change',()=>{resetCollectionDrag();rebuildCollectionChoices()});
window.addEventListener('storage',event=>{if(event.key===`minifig-collection-order-${SHEET_ID}`)rebuildCollectionChoices()});
renameCollectionDialog.addEventListener('close',()=>{const restore=restoreMenuAfterRename;restoreMenuAfterRename=null;restore?.()});
function captureCollectionMenuRestore(){const sheet=SHEET_ID,user=window.collectorFirebaseUser,headerOpen=$('.topbar').classList.contains('menu-open'),scroll=collectionMenuElement.scrollTop;return()=>requestAnimationFrame(()=>{if(sheet!==SHEET_ID||user!==window.collectorFirebaseUser)return;if(headerOpen){$('.topbar').classList.add('menu-open');mobileMenuToggle.setAttribute('aria-expanded','true');mobileMenuToggle.setAttribute('aria-label','Close menu');mobileMenuToggle.querySelector('.material-symbols-rounded').textContent='close'}collectionMenuElement.hidden=false;$('#collectionToggle').setAttribute('aria-expanded','true');collectionMenuElement.scrollTop=scroll;suppressCollectionClickUntil=Date.now()+250})}
// Mobile swipes open confirmation flows; they never mutate a collection directly.
function collectionSwipeAction(dx,dy){return Math.abs(dx)>=44&&Math.abs(dx)>Math.abs(dy)*1.2?(dx<0?'delete':'rename'):''}
let mobileCollectionSwipe=null;
function resetMobileCollectionSwipe(){const swipe=mobileCollectionSwipe;mobileCollectionSwipe=null;if(swipe){swipe.row.style.removeProperty('--collection-swipe-offset');swipe.row.style.removeProperty('--collection-swipe-progress');swipe.row.classList.remove('collection-swiping-delete','collection-swiping-rename','collection-swipe-ready')}return swipe}
collectionMenuElement.addEventListener('touchstart',event=>{
  if(!window.matchMedia('(max-width:600px)').matches)return;
  resetMobileCollectionSwipe();if(event.touches.length!==1)return;
  const row=event.target.closest('[data-collection]');if(!row||isBricksetCollection(row.dataset.collection))return;
  const touch=event.touches[0];window.getSelection()?.removeAllRanges();
  mobileCollectionSwipe={touchId:touch.identifier,row,name:row.dataset.collection,x:touch.clientX,y:touch.clientY,dx:0,dy:0,locked:false,spreadsheetId:SHEET_ID,user:window.collectorFirebaseUser};
},{passive:true});
collectionMenuElement.addEventListener('touchmove',event=>{
  const swipe=mobileCollectionSwipe;if(!swipe)return;
  if(event.touches.length!==1){resetMobileCollectionSwipe();return}
  const touch=[...event.touches].find(t=>t.identifier===swipe.touchId);if(!touch)return;
  const dx=touch.clientX-swipe.x,dy=touch.clientY-swipe.y;swipe.dx=dx;swipe.dy=dy;
  if(!swipe.locked){if(Math.abs(dy)>8&&Math.abs(dy)>=Math.abs(dx)){resetMobileCollectionSwipe();return}if(Math.abs(dx)<6||Math.abs(dx)<=Math.abs(dy)*1.15)return;swipe.locked=true}
  if(event.cancelable)event.preventDefault();window.getSelection()?.removeAllRanges();suppressCollectionClickUntil=Date.now()+800;
  const progress=Math.min(1,Math.abs(dx)/44);swipe.row.style.setProperty('--collection-swipe-offset',Math.max(-44,Math.min(44,dx))+'px');swipe.row.style.setProperty('--collection-swipe-progress',String(progress));
  swipe.row.classList.toggle('collection-swiping-delete',dx<0);swipe.row.classList.toggle('collection-swiping-rename',dx>0);swipe.row.classList.toggle('collection-swipe-ready',!!collectionSwipeAction(dx,dy));
},{passive:false});
collectionMenuElement.addEventListener('touchend',event=>{
  const swipe=mobileCollectionSwipe;if(!swipe)return;
  const touch=[...event.changedTouches].find(t=>t.identifier===swipe.touchId);if(!touch)return;
  const action=swipe.locked?collectionSwipeAction(touch.clientX-swipe.x,touch.clientY-swipe.y):'';resetMobileCollectionSwipe();
  if(!swipe.locked)return;if(event.cancelable)event.preventDefault();event.stopPropagation();suppressCollectionClickUntil=Date.now()+800;
  if(!action||swipe.spreadsheetId!==SHEET_ID||swipe.user!==window.collectorFirebaseUser||!COLLECTIONS.includes(swipe.name))return;
  if(action==='delete')deleteCollection(swipe.name,{onCancel:captureCollectionMenuRestore()});else openRenameCollection(swipe.name,{fromSwipe:true});
},{passive:false});
collectionMenuElement.addEventListener('touchcancel',resetMobileCollectionSwipe,{passive:true});
for(const type of ['contextmenu','selectstart'])collectionMenuElement.addEventListener(type,event=>{if(window.matchMedia('(max-width:600px)').matches)event.preventDefault()});
// BrickLink import: credentials stay on the authenticated backend.
let pendingBricklinkFigure=null,bricklinkLookupBusy=false,bricklinkRequest=0;
const bricklinkSection=document.createElement('section');
bricklinkSection.className='bricklink-import';
bricklinkSection.innerHTML='<div class="bricklink-entry"><label for="newBricklinkCode">Import from Bricklink</label><div class="bricklink-code-row"><input id="newBricklinkCode" autocomplete="off" spellcheck="false" placeholder="Ex. sw0971"><button type="button" id="fetchBricklinkFigure" aria-label="Import from Bricklink" title="Import from Bricklink"><span class="material-symbols-rounded" aria-hidden="true">sim_card_download</span><span>Get</span></button></div><p id="bricklinkLookupStatus" role="status" aria-live="polite"></p></div><div class="bricklink-result"><img id="bricklinkPreview" alt="BrickLink catalogue photo" hidden></div>';
$('#addFigureForm .add-figure-collection').after(bricklinkSection);
bricklinkSection.id='bricklinkImportSection';bricklinkSection.hidden=true;
const toggleBricklinkImport=document.createElement('button');
toggleBricklinkImport.type='button';toggleBricklinkImport.id='toggleBricklinkImport';
toggleBricklinkImport.setAttribute('aria-controls',bricklinkSection.id);toggleBricklinkImport.setAttribute('aria-expanded','false');
toggleBricklinkImport.innerHTML='<span class="material-symbols-rounded" aria-hidden="true">sim_card_download</span><span>Import from BrickLink</span>';
$('#closeAddFigure').before(toggleBricklinkImport);
function syncBricklinkPremiumAccess(){const allowed=window.collectorBricklinkPremium===true;toggleBricklinkImport.hidden=!allowed;const pill=document.getElementById('bricklinkImportPill');if(pill)pill.hidden=!allowed;if(!allowed&&typeof bricklinkMode!=='undefined'&&bricklinkMode)collapseBricklinkSection()}
window.addEventListener('collector-bricklink-access',syncBricklinkPremiumAccess);
toggleBricklinkImport.hidden=window.collectorBricklinkPremium!==true;
// Switch the existing fields in place; retain one form and one footer.
const addFigureFieldArea=document.createElement('div');addFigureFieldArea.className='add-figure-field-area';
const manualFieldNodes=[...addFigureForm.children].filter(node=>!node.matches('h2,.add-figure-collection,.add-figure-actions,input[type="file"]')&&node!==bricklinkSection&&node!==addFigureStatus);
bricklinkSection.before(addFigureFieldArea);addFigureFieldArea.append(bricklinkSection,...manualFieldNodes);
const valueRow=$('#newFigureValue').closest('.add-figure-value'),currencyField=$('#newFigureCurrency').closest('label');
const importHiddenFields=[$('#newFigureCharacter').closest('label'),brandConditionRow,$('#newFigureOrigin').closest('label'),currencyField];
const importPill=document.createElement('div');importPill.id='bricklinkImportPill';toggleBricklinkImport.before(importPill);importPill.append(toggleBricklinkImport);
importPill.hidden=window.collectorBricklinkPremium!==true;
const pillEntry=document.createElement('div');pillEntry.className='bricklink-pill-entry';pillEntry.hidden=true;importPill.append(pillEntry);
pillEntry.append($('#newBricklinkCode'),$('#fetchBricklinkFigure'));$('#fetchBricklinkFigure').innerHTML='<span class="material-symbols-rounded" aria-hidden="true">check</span>';$('#fetchBricklinkFigure').title='Get BrickLink minifigure';$('#fetchBricklinkFigure').setAttribute('aria-label','Get BrickLink minifigure');
$('#addFigureForm .add-figure-collection').after($('#bricklinkLookupStatus'));
const importPhoto=document.createElement('div');importPhoto.className='bricklink-import-photo';importPhoto.hidden=true;const importPreview=$('#bricklinkPreview');importPreview.classList.add('bricklink-review-photo');importPhoto.append(importPreview);valueRow.before(importPhoto);bricklinkSection.remove();
let bricklinkMode=false,manualAddSnapshot=null;
const manualAddInputs=[$('#newFigureName'),$('#newFigureCharacter'),newFigureBrand,conditionInput,$('#newFigureValue'),$('#newFigureCurrency'),$('#newFigureOrigin')];
function closeBricklinkPill(){pillEntry.hidden=true;toggleBricklinkImport.hidden=false;importPill.classList.remove('is-editing');toggleBricklinkImport.setAttribute('aria-expanded','false')}
function collapseBricklinkSection(){
  bricklinkMode=false;addFigureFieldArea.classList.remove('is-bricklink');importHiddenFields.forEach(field=>field.hidden=false);brandConditionRow.append(conditionField);importPhoto.hidden=true;
  if(manualAddSnapshot){manualAddInputs.forEach((input,index)=>input.value=manualAddSnapshot[index]);manualAddSnapshot=null;syncCurrencyControl()}
  addFigureFieldArea.style.height='';closeBricklinkPill();clearBricklinkImport();$('#newBricklinkCode').value='';
}
$('#closeAddFigure').onclick=()=>{
  // A click moves focus off the code input before the handler runs.
  if(pillEntry.hidden){closeAddFigure();return}
  collapseBricklinkSection();
  toggleBricklinkImport.focus();
};
function applyBricklinkFieldLayout(){
  if(!addFigureFieldArea.classList.contains('is-bricklink'))addFigureFieldArea.style.height=Math.ceil(addFigureFieldArea.getBoundingClientRect().height)+'px';
  importHiddenFields.forEach(field=>field.hidden=true);valueRow.append(conditionField);importPhoto.hidden=false;addFigureFieldArea.classList.add('is-bricklink');closeBricklinkPill();
}
toggleBricklinkImport.onclick=()=>{
  if(window.collectorBricklinkPremium!==true)return;
  if($('#submitAddFigure').disabled)return;
  if(!manualAddSnapshot)manualAddSnapshot=manualAddInputs.map(input=>input.value);
  bricklinkMode=true;toggleBricklinkImport.hidden=true;pillEntry.hidden=false;importPill.classList.add('is-editing');toggleBricklinkImport.setAttribute('aria-expanded','true');$('#newBricklinkCode').focus();
};
addFigureForm.addEventListener('reset',collapseBricklinkSection);
addFigureDialog.addEventListener('close',collapseBricklinkSection);
function clearBricklinkImport(){bricklinkRequest++;pendingBricklinkFigure=null;bricklinkLookupBusy=false;$('#fetchBricklinkFigure').disabled=false;$('#bricklinkLookupStatus').textContent='';$('#bricklinkPreview').hidden=true;$('#bricklinkPreview').removeAttribute('src')}
addFigureForm.addEventListener('reset',clearBricklinkImport);
addFigureDialog.addEventListener('close',clearBricklinkImport);
$('#newBricklinkCode').setAttribute('autocapitalize','none');
$('#newBricklinkCode').addEventListener('input',event=>{const input=event.target,start=input.selectionStart,end=input.selectionEnd;input.value=input.value.toLowerCase();input.setSelectionRange(start,end);clearBricklinkImport()});
$('#newBricklinkCode').addEventListener('keydown',event=>{if(event.key!=='Enter'||event.isComposing)return;event.preventDefault();event.stopPropagation();if(!bricklinkLookupBusy)$('#fetchBricklinkFigure').click()});
$('#fetchBricklinkFigure').onclick=async()=>{
  if(window.collectorBricklinkPremium!==true)return;
  const code=$('#newBricklinkCode').value.trim().toLowerCase(),status=$('#bricklinkLookupStatus');
  if(!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(code)){status.textContent='Enter a valid BrickLink minifigure code.';return}
  const request=++bricklinkRequest,collection=activeCollection,sheet=SHEET_ID;
  pendingBricklinkFigure=null;bricklinkLookupBusy=true;$('#fetchBricklinkFigure').disabled=true;status.classList.remove('bricklink-imported');status.textContent='Looking up minifigure…';
  try{
    if(!window.collectorGetIdToken)throw Error('Sign in with Google first.');
    const token=await window.collectorGetIdToken(),response=await fetch('https://cmcollector-reminders.mreizinho.workers.dev/bricklink',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({code})}),data=await response.json();
    if(!response.ok)throw Error(data.error||'BrickLink lookup failed.');
    if(request!==bricklinkRequest||!bricklinkMode||collection!==activeCollection||sheet!==SHEET_ID)return;
    pendingBricklinkFigure=data;
    const nameDecoder=document.createElement('textarea');nameDecoder.innerHTML=data.name;
    const character=nameDecoder.value.split(' - ')[0].trim();
    $('#newFigureName').value=character;$('#newFigureCharacter').value=data.bricklinkCode;newFigureBrand.value='LEGO';conditionInput.value='New';$('#newFigureOrigin').value='';
    $('#newFigureValue').value=data.averageNewPrice==null?'':Number(data.averageNewPrice).toFixed(2);$('#newFigureCurrency').value=data.currency||'EUR';syncCurrencyControl();
    const preview=$('#bricklinkPreview');preview.hidden=!data.photoUrl;if(data.photoUrl)preview.src=data.photoUrl;
    status.classList.add('bricklink-imported');status.textContent='';applyBricklinkFieldLayout();
  }catch(error){if(request===bricklinkRequest)status.textContent=error.message}
  finally{if(request===bricklinkRequest){bricklinkLookupBusy=false;$('#fetchBricklinkFigure').disabled=false}}
};

window.addEventListener('collector-collection-order-updated',()=>rebuildCollectionChoices());
window.addEventListener('collector-collection-order-error',()=>{$('#resultCount').textContent='Collection order saved on this device, but account sync failed. Try reordering again when connected.'});

if(new URLSearchParams(location.search).get('open')==='settings'){
  window.addEventListener('load',openSettings,{once:true});
}
