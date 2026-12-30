import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8').split(/\r?\n/).find(line=>line.startsWith('const secretSearchTooltip='));
function menu({visible=true,keyword='anim'}={}){
  const listeners=new Map(),events=[];
  const search={value:'Luke',focusCount:0,focus(){this.focusCount++;},dispatchEvent:event=>events.push(event.type)};
  const option={dataset:{secretSearch:keyword},getClientRects:()=>visible?[{}]:[]};
  const tooltip={querySelectorAll:()=>[],addEventListener:(name,fn)=>listeners.set(name,fn)};
  const document = { body: { classList: { contains: () => false } } };
  vm.runInNewContext(source,{ document, $:selector=>selector==='#search'?search:tooltip,Event:class{constructor(type){this.type=type;}} });
  const click=(target=option)=>listeners.get('click')({target:{closest:()=>target},preventDefault(){},stopPropagation(){}});
  return{search,events,click};
}
test('hidden shortcut buttons cannot change the search term or run filtering',()=>{
  const p=menu({visible:false});p.click();assert.equal(p.search.value,'Luke');assert.equal(p.events.length,0);assert.equal(p.search.focusCount,0);
});
test('choosing an actual visible shortcut still filters and focuses the search',()=>{
  for(const keyword of ['anim','nophoto','nostatus','preorder']){
    const p=menu({keyword});p.click();assert.equal(p.search.value,keyword);assert.deepEqual(p.events,['input']);assert.equal(p.search.focusCount,1);
  }
});
test('clicking the shortcut heading does not change search',()=>{
  const p=menu();p.click(null);assert.equal(p.search.value,'Luke');assert.equal(p.events.length,0);
});
test('every production search label explicitly targets the search input rather than its hidden menu buttons',()=>{
  for(const file of ['index.html','desktop/index.html','mobile/index.html']){
    const html=fs.readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
    const label=html.match(/<label\b[^>]*class="search"[^>]*>/)?.[0];
    assert.ok(label?.includes('for="search"'));assert.match(html,/<input id="search" type="search"/);
  }
});

test('Wishlist and Collections ship one catalogue surface on both routes', () => {
  const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const wishlist = fs.readFileSync(new URL('../dist/wishlist/index.html', import.meta.url), 'utf8');
  assert.equal(wishlist, html);
  const [surface, source] = html.split('<template id="collectorWishlistTemplate">');
  for (const id of ['search', 'addFigure', 'sortMenuToggle', 'filters', 'tagFilters', 'catalogue']) {
    assert.equal(surface.split(`id="${id}"`).length, 2, id);
    assert.ok(!source.includes(`id="${id}"`), id);
  }
  for (const id of ['minifigs-filter', 'sets-filter', 'priority-filter']) {
    assert.ok(source.includes(`id="${id}"`), id);
  }
  assert.doesNotMatch(source, /class="(?:search-bar|theme-sidebar|view-buttons|sort-control)"|id="(?:reverse-sort|sort-toggle|status-filter)"/);
});

test('floating search uses the shared input across route changes and closes when it reappears', () => {
  const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const code = app.slice(app.indexOf("const quickSearch=document.createElement"), app.indexOf('const currencySelect='));
  const observers = [], calls = [];
  function classes() {
    const active = new Set();
    return {
      contains: key => active.has(key),
      toggle(key, on) { if (on) active.add(key); else active.delete(key); }
    };
  }
  function search(name) {
    const input = {
      value: '', placeholder: name,
      dispatchEvent: () => calls.push([name, input.value])
    };
    return { input, querySelector: () => input, getBoundingClientRect: () => ({ top: 160, bottom: 210 }) };
  }
  const collection = search('Catalogue');
  const input = { addEventListener() {}, focus() {} };
  const button = { firstElementChild: {}, setAttribute() {} };
  const floating = {
    querySelector: selector => selector === 'input' ? input : button,
    classList: classes(), contains: () => false, style: { setProperty() {} }
  };
  const addFigureButton = { classList: classes() };
  const context = {
    $: () => ({ getBoundingClientRect: () => ({ bottom: 70 }) }),
    document: { createElement: () => floating, body: { append() {} }, addEventListener() {} },
    window: { innerHeight: 900 }, searchControl: collection, addFigureButton,
    Event, requestAnimationFrame: callback => callback(),
    IntersectionObserver: class {
      constructor(callback) { this.callback = callback; observers.push(this); }
      observe() {}
      disconnect() {}
      send(visible) { this.callback([{ isIntersecting: visible, intersectionRect: { height: visible ? 40 : 0 } }]); }
    }
  };
  vm.createContext(context);
  vm.runInContext(code + '\nobserveActiveSearch()', context);
  assert.equal(floating.classList.contains('is-visible'), false);
  vm.runInContext('observeActiveSearch()', context);
  observers[0].send(false);
  assert.equal(floating.classList.contains('is-visible'), false);
  observers[1].send(false);
  assert.equal(floating.classList.contains('is-visible'), true);
  assert.equal(addFigureButton.classList.contains('is-floating'), true);
  button.onclick();
  input.value = 'Razor Crest';
  vm.runInContext('submitQuickSearch()', context);
  assert.deepEqual(calls, [['Catalogue', 'Razor Crest']]);
  observers[1].send(true);
  assert.equal(floating.classList.contains('is-visible'), false);
  assert.equal(floating.classList.contains('is-open'), false);
  floating.classList.toggle('in-selection', true);
  button.onclick();
  assert.equal(floating.classList.contains('is-open'), true);
  assert.equal(button.firstElementChild.textContent, 'close');
  observers[1].send(true);
  assert.equal(floating.classList.contains('is-open'), true);
  input.value = 'Pilot';
  vm.runInContext('submitQuickSearch()', context);
  assert.deepEqual(calls.at(-1), ['Catalogue', 'Pilot']);
});
