import { test } from 'node:test';
import { lookupStorageSetAverage } from '../worker/bricklink.js';
import assert from 'node:assert/strict';
import { authorization, lookup } from './bricklink-lookup.mjs';
const credentials={consumerKey:'key',consumerSecret:'secret',token:'token',tokenSecret:'token-secret'};
test('Storage sets use the EUR average of current new listings, preserving variants', async () => {
  for (const [id, code] of [['10316', '10316-1'], ['10316-2', '10316-2']]) {
    const price = await lookupStorageSetAverage(id, credentials, async url => {
      assert.equal(url, `https://api.bricklink.com/api/store/v1/items/SET/${code}/price?guide_type=stock&new_or_used=N&currency_code=EUR`);
      return Response.json({ meta: { code: 200 }, data: {
        currency_code: 'EUR', new_or_used: 'N', total_quantity: 240, avg_price: '542.534', qty_avg_price: '539.28'
      } });
    });
    assert.equal(price, 542.53);
  }
});
test('Storage sets with no listings have a blank price and temporary failures can be retried', async () => {
  const empty = await lookupStorageSetAverage('123', credentials, async () => Response.json({
    meta: { code: 200 }, data: { currency_code: 'EUR', new_or_used: 'N', total_quantity: 0, avg_price: '0' }
  }));
  assert.equal(empty, null);
  await assert.rejects(lookupStorageSetAverage('123', credentials, async () =>
    Response.json({ meta: { code: 503 } }, { status: 503 })), /BrickLink request failed/);
});
test('signs requests and fetches new sold prices in EUR',async()=>{
  const calls=[];
  const result=await lookup('SW0001',credentials,async(url,options)=>{
    calls.push(url);assert.match(options.headers.Authorization,/^OAuth /);
    return{ok:true,status:200,json:async()=>({meta:{code:200},data:calls.length===1?{name:'Catalogue name',image_url:'//img.bricklink.com/example.png'}:{avg_price:'12.3456',total_quantity:3,currency_code:'EUR'}})};
  });
  assert.match(calls[1],/MINIFIG\/sw0001\/price\?guide_type=sold&new_or_used=N&currency_code=EUR$/);
  assert.equal(result.averageNewPrice,12.3456);assert.equal(result.photoUrl,'https://img.bricklink.com/example.png');
});
test('does not mistake no sales for a zero valuation',async()=>{
  const result=await lookup('sw0001',credentials,async()=>({ok:true,status:200,json:async()=>({meta:{code:200},data:{avg_price:'0',total_quantity:0}})}));
  assert.equal(result.averageNewPrice,null);
});
test('imports a non-Star-Wars minifigure with its category from BrickLink', async () => {
  const result = await lookup(' BAM006 ', credentials, async (url, options) => {
    assert.match(options.headers.Authorization, /^OAuth /);
    const { pathname } = new URL(url);
    const parts = {
      '/api/store/v1/items/MINIFIG/bam006': { name: 'Build a Minifigure', category_id: 123 },
      '/api/store/v1/items/MINIFIG/bam006/price': { avg_price: '5.25', total_quantity: 2, currency_code: 'EUR' },
      '/api/store/v1/categories/123': { category_name: 'Build a Minifigure' }
    };
    assert.ok(Object.hasOwn(parts, pathname), pathname);
    return Response.json({ meta: { code: 200 }, data: parts[pathname] });
  });
  assert.equal(result.bricklinkCode, 'bam006');
  assert.equal(result.group, 'Build a Minifigure');
  assert.equal(result.averageNewPrice, 5.25);
});
test('rejects missing credentials before making requests',async()=>{
  await assert.rejects(lookup('sw0001',{},()=>{throw Error('Should not fetch')}),/Missing BrickLink credential/);
});
test('OAuth signing is deterministic for fixed nonce and timestamp',()=>{
  const options={nonce:'nonce',timestamp:123};
  assert.equal(authorization('https://example.com/items?b=2&a=1',credentials,options),authorization('https://example.com/items?a=1&b=2',credentials,options));
  assert.match(authorization('https://example.com/items',credentials,options),/oauth_signature=/);
});
