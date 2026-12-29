import { createHmac, randomUUID } from 'node:crypto';
import { legoColorNames } from './lego-color-names.js';

const encode=value=>encodeURIComponent(String(value)).replace(/[!'()*]/g,char=>`%${char.charCodeAt(0).toString(16).toUpperCase()}`);
export function authorization(url,credentials,{nonce=randomUUID(),timestamp=Math.floor(Date.now()/1000)}={}){
  const oauth={oauth_consumer_key:credentials.consumerKey,oauth_token:credentials.token,oauth_nonce:nonce,oauth_timestamp:String(timestamp),oauth_signature_method:'HMAC-SHA1',oauth_version:'1.0'};
  const parsed=new URL(url),params=[...parsed.searchParams,...Object.entries(oauth)].map(([key,value])=>[encode(key),encode(value)]).sort(([ak,av],[bk,bv])=>ak<bk?-1:ak>bk?1:av<bv?-1:av>bv?1:0);
  const normalized=params.map(pair=>pair.join('=')).join('&'),base=`GET&${encode(parsed.origin+parsed.pathname)}&${encode(normalized)}`;
  oauth.oauth_signature=createHmac('sha1',`${encode(credentials.consumerSecret)}&${encode(credentials.tokenSecret)}`).update(base).digest('base64');
  return 'OAuth '+Object.entries(oauth).map(([key,value])=>`${encode(key)}="${encode(value)}"`).join(', ');
}

export const isMinifigureCode = code => typeof code === 'string' && /^[a-z0-9][a-z0-9_-]{0,39}$/i.test(code);

async function getBrickLink(url, credentials, fetcher, { allowMissing = false } = {}) {
  const response = await fetcher(url, { headers: { Authorization: authorization(url, credentials) }, signal: AbortSignal.timeout(12000) });
  let result;
  try { result = await response.json(); }
  catch { throw Error(`BrickLink returned a non-JSON response (HTTP ${response.status}).`); }
  if (allowMissing && (response.status === 404 || Number(result.meta?.code) === 404)) return null;
  if (!response.ok || Number(result.meta?.code) !== 200) {
    throw Error(`BrickLink request failed (HTTP ${response.status}, API ${result.meta?.code ?? 'unknown'}).`);
  }
  return result.data;
}

export async function lookupStorageSetAverage(id, credentials, fetcher = fetch) {
  const number = id.includes('-') ? id : id + '-1';
  const url = `https://api.bricklink.com/api/store/v1/items/SET/${encode(number)}/price?guide_type=stock&new_or_used=N&currency_code=EUR`;
  const guide = await getBrickLink(url, credentials, fetcher, { allowMissing: true });
  if (guide === null) return null;
  if (guide?.currency_code !== 'EUR' || guide.new_or_used !== 'N') throw Error('Invalid BrickLink set price guide.');
  if (Number(guide.total_quantity) === 0) return null;
  const average = Number(guide.avg_price);
  if (!(Number(guide.total_quantity) > 0 && Number.isFinite(average) && average > 0)) throw Error('Invalid BrickLink set average.');
  return Math.round(average * 100) / 100;
}

export async function lookupMinifigureTheme(categoryId, credentials, fetcher = fetch) {
  if (!Number.isInteger(categoryId) || categoryId <= 0) return '';
  const category = await getBrickLink(`https://api.bricklink.com/api/store/v1/categories/${categoryId}`, credentials, fetcher);
  return typeof category?.category_name === 'string' ? category.category_name.trim() : '';
}

export async function lookupMinifigureParts(code, credentials, fetcher = fetch) {
  if (!isMinifigureCode(code)) throw Error('Enter a valid BrickLink minifigure code.');
  if (!Object.values(credentials).every(Boolean)) throw Error('BrickLink lookup is not configured.');
  const base = 'https://api.bricklink.com/api/store/v1';
  const groups = await getBrickLink(`${base}/items/MINIFIG/${encode(code.toLowerCase())}/subsets`, credentials, fetcher);
  if (!Array.isArray(groups)) throw Error('BrickLink returned an invalid parts inventory.');
  const entries = groups.flatMap(group => group.entries).filter(entry =>
    entry?.item?.type === 'PART' && entry.item.no && entry.quantity > 0
  );
  const colors = entries.some(entry => !legoColorNames[Number(entry.color_id)])
    ? await getBrickLink(`${base}/colors`, credentials, fetcher).catch(() => [])
    : [];
  const brickLinkColorNames = new Map((Array.isArray(colors) ? colors : []).map(color => [Number(color.color_id), color.color_name]));
  return entries.map(({ item, color_id, quantity, is_alternate }) => ({
    id: item.no,
    name: item.name,
    quantity,
    alternate: is_alternate === true,
    colorName: legoColorNames[Number(color_id)] || brickLinkColorNames.get(Number(color_id)) || '',
    image: `https://img.bricklink.com/ItemImage/PT/${encode(color_id)}/${encode(item.no)}.t1.png`
  }));
}

export async function lookup(code,credentials,fetcher=fetch){
  code=String(code).trim().toLowerCase();
  if(!isMinifigureCode(code))throw Error('Enter a valid BrickLink minifigure code.');
  for(const key of ['consumerKey','consumerSecret','token','tokenSecret'])if(!credentials[key])throw Error(`Missing BrickLink credential: ${key}.`);
  const base=`https://api.bricklink.com/api/store/v1/items/MINIFIG/${encode(code)}`;
  const item=await getBrickLink(base,credentials,fetcher);
  const [guide,group]=await Promise.all([
    getBrickLink(`${base}/price?guide_type=sold&new_or_used=N&currency_code=EUR`,credentials,fetcher),
    lookupMinifigureTheme(item.category_id,credentials,fetcher).catch(()=> '')
  ]);
  const price=Number(guide.avg_price),hasSales=Number(guide.total_quantity)>0;
  const photo=item.image_url?new URL(item.image_url,'https://www.bricklink.com').href.replace(/^http:/,'https:'):'';
  return{bricklinkCode:code,name:item.name,brand:'LEGO',group,photoUrl:photo,averageNewPrice:hasSales&&Number.isFinite(price)?price:null,currency:guide.currency_code,priceBasis:'Last 6 months sales, new, average',quantitySold:Number(guide.total_quantity)||0,retrievedAt:new Date().toISOString()};
}

// Price-only lookup for owned Brickset minifigures across every theme.
export async function lookupMinifigurePrice(code,credentials,fetcher=fetch){
  code=String(code).trim().toLowerCase();
  if(!isMinifigureCode(code))throw Error('Invalid minifigure reference.');
  for(const key of ['consumerKey','consumerSecret','token','tokenSecret'])if(!credentials[key])throw Error('BrickLink prices are not configured.');
  async function guidePrice(condition){
  const url=`https://api.bricklink.com/api/store/v1/items/MINIFIG/${encode(code)}/price?guide_type=sold&new_or_used=${condition}&currency_code=EUR`;
  const response=await fetcher(url,{headers:{Authorization:authorization(url,credentials)},signal:AbortSignal.timeout(12000)});
  let result;try{result=await response.json()}catch{throw Error('BrickLink prices are temporarily unavailable.');}
  const status=Number(result.meta?.code)||response.status;
  if(status===404)return{missing:true,price:null};
  if(!response.ok||status!==200){const error=Error(status===429?'BrickLink rate limit reached. Try refreshing later.':'BrickLink prices are temporarily unavailable.');error.rateLimited=status===429;throw error;}
  const guide=result.data;
  if(!guide||guide.currency_code!=='EUR')throw Error('BrickLink returned an invalid price guide.');
  const price=Number(guide.avg_price),hasPrice=Number(guide.total_quantity)>0&&guide.avg_price!=null&&String(guide.avg_price).trim()!==''&&Number.isFinite(price)&&price>=0;
  return{missing:false,price:hasPrice?price:null};
  }
  const fresh=await guidePrice('N');
  const used=!fresh.missing&&fresh.price===null?await guidePrice('U'):null;
  const price=fresh.price??used?.price??null;
  return{code,averagePrice:price,averageNewPrice:fresh.price,averageUsedPrice:used?.price??null,
    priceCondition:fresh.price!==null?'new':price!==null?'used':null,fallbackChecked:true,
    currency:'EUR',priceStatus:fresh.missing?'not_found':price!==null?'priced':'no_sales',retrievedAt:new Date().toISOString()};
}
