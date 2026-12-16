(() => {
  const template = document.createElement('template');
  template.innerHTML = `
    <article class="card">
      <button type="button" class="image-button">
        <div class="image-wrap">
          <img loading="lazy" decoding="async" referrerpolicy="no-referrer">
          <span class="placeholder">MINIFIG</span>
        </div>
        <span class="condition condition-overlay"></span>
      </button>
      <div class="card-body">
        <span class="condition condition-list"></span>
        <p class="brand"></p>
        <h2></h2>
        <div class="card-bottom"><span class="price"></span><div class="actions"></div></div>
      </div>
    </article>`;
  function createCard({ name, metadata, badge, open }) {
    const card = template.content.firstElementChild.cloneNode(true);
    const title = card.querySelector('h2');
    const description = card.querySelector('.brand');
    const imageButton = card.querySelector('.image-button');
    title.textContent = name;
    description.textContent = metadata;
    card.querySelectorAll('.condition').forEach(element => {
      element.textContent = badge;
      element.hidden = !badge;
    });
    imageButton.setAttribute('aria-label', 'View details for ' + name);
    imageButton.onclick = open;
    return {
      card, title, description, imageButton, image: card.querySelector('img'),
      imageWrap: card.querySelector('.image-wrap'), actions: card.querySelector('.actions')
    };
  }
  function statusButton(className, icon) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    const symbol = document.createElement('span');
    symbol.className = 'material-symbols-rounded';
    symbol.setAttribute('aria-hidden', 'true');
    symbol.textContent = icon;
    button.append(symbol);
    return button;
  }
  function setupFilterPin(panel) {
    const heading = panel.querySelector('.filter-heading');
    const scroll = document.createElement('div');
    scroll.className = 'filter-scroll';
    for (const child of [...panel.children]) {
      if (child !== heading) scroll.append(child);
    }
    const pin = statusButton('filter-pin', 'push_pin');
    pin.innerHTML = '<svg class="filter-pin-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 9V4l1-1V2H7v1l1 1v5c0 1.66-1.34 3-3 3v2h6v7l1 1 1-1v-7h6v-2c-1.66 0-3-1.34-3-3Z"/></svg>';
    heading.prepend(pin);
    const up = statusButton('filter-page-button filter-page-up', 'keyboard_arrow_up');
    const down = statusButton('filter-page-button filter-page-down', 'keyboard_arrow_down');
    up.setAttribute('aria-label', 'Scroll filters up one page');
    down.setAttribute('aria-label', 'Scroll filters down one page');
    up.title = 'Page up';
    down.title = 'Page down';
    panel.append(up, scroll, down);
    panel.classList.add('pinnable-filters');

    function updatePaging() {
      const pagingHeight = (up.hidden ? 0 : up.offsetHeight) + (down.hidden ? 0 : down.offsetHeight);
      const overflow = panel.classList.contains('is-pinned') && scroll.scrollHeight > scroll.clientHeight + pagingHeight + 1;
      up.hidden = down.hidden = !overflow;
      up.disabled = !overflow || scroll.scrollTop <= 1;
      down.disabled = !overflow || scroll.scrollTop >= scroll.scrollHeight - scroll.clientHeight - 1;
    }
    function setPinned(pinned) {
      panel.classList.toggle('is-pinned', pinned);
      pin.classList.toggle('active', pinned);
      pin.setAttribute('aria-pressed', String(pinned));
      pin.title = pinned ? 'Unpin filters' : 'Pin filters';
      pin.setAttribute('aria-label', pin.title);
      if (!pinned) scroll.scrollTop = 0;
      updatePaging();
    }
    pin.onclick = () => setPinned(!panel.classList.contains('is-pinned'));
    up.onclick = () => scroll.scrollBy({ top: -Math.max(120, scroll.clientHeight * .8), behavior: 'smooth' });
    down.onclick = () => scroll.scrollBy({ top: Math.max(120, scroll.clientHeight * .8), behavior: 'smooth' });
    scroll.addEventListener('scroll', updatePaging, { passive: true });
    panel.addEventListener('wheel', event => {
      if (!panel.classList.contains('is-pinned') || scroll.scrollHeight <= scroll.clientHeight) return;
      event.preventDefault();
      scroll.scrollTop += event.deltaY;
    }, { passive: false });
    window.addEventListener('resize', () => {
      if (innerWidth <= 850) setPinned(false);
      else updatePaging();
    });
    new ResizeObserver(updatePaging).observe(scroll);
    setPinned(false);
  }
  function selectionButton(card, name, onSelect) {
    const button = statusButton('batch-selection-toggle', 'check');
    button.firstElementChild.classList.add('batch-selection-toggle-icon');
    button.addEventListener('click', event => {
      event.stopPropagation();
      onSelect();
    });
    card.append(button);
    return selected => {
      const label = `${selected ? 'Unselect' : 'Select'} ${name}`;
      card.classList.toggle('batch-selected', selected);
      button.classList.toggle('is-selected', selected);
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(selected));
    };
  }

  function installMobileCardLongPress(card, onSelect) {
    const photo = card.querySelector('.image-button');
    const mobile = window.matchMedia('(max-width: 600px)');
    let press, suppressClick = false;
    const cancel = () => {
      clearTimeout(press?.timer);
      press = undefined;
    };
    photo.addEventListener('contextmenu', event => {
      if (mobile.matches) event.preventDefault();
    });
    photo.addEventListener('pointerdown', event => {
      if (!mobile.matches || event.pointerType !== 'touch' || !event.isPrimary
          || card.closest('#catalogue.list, #items[data-view="list"]')) return;
      cancel();
      suppressClick = false;
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, timer: setTimeout(() => {
        suppressClick = true;
        navigator.vibrate?.(18);
        onSelect();
      }, 520) };
    });
    photo.addEventListener('pointermove', event => {
      if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) cancel();
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) photo.addEventListener(type, cancel);
    photo.addEventListener('click', event => {
      if (!suppressClick || !event.detail) return;
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { capture: true });
  }

  function renderPagination(pager, page, total, changePage) {
    if (!pager) return;
    pager.hidden = total <= 1;
    if (pager.hidden) return;
    const doc = pager.ownerDocument;
    const focused = pager.contains(doc.activeElement) ? doc.activeElement.dataset.pageControl : undefined;
    const button = (label, text, key, target, disabled = false) => {
      const control = doc.createElement('button');
      control.type = 'button';
      control.textContent = text;
      control.setAttribute('aria-label', label);
      control.dataset.pageControl = key;
      control.disabled = disabled;
      control.onclick = () => { if (target !== page) changePage(target - page); };
      return control;
    };
    const controls = [button('Previous page', '‹', 'previous', page - 1, page === 0)];
    const pages = [...new Set([0, page - 1, page, page + 1, total - 1])]
      .filter(index => index >= 0 && index < total).sort((a, b) => a - b);
    for (const [position, index] of pages.entries()) {
      if (position && index - pages[position - 1] > 1) {
        const gap = doc.createElement('span');
        gap.textContent = '…';
        gap.setAttribute('aria-hidden', 'true');
        controls.push(gap);
      }
      const control = button(`Page ${index + 1}`, String(index + 1), String(index), index);
      if (index === page) control.setAttribute('aria-current', 'page');
      controls.push(control);
    }
    controls.push(button('Next page', '›', 'next', page + 1, page === total - 1));
    pager.replaceChildren(...controls);
    if (focused !== undefined) {
      const target = controls.find(control => control.dataset.pageControl === focused && !control.disabled);
      (target || pager.querySelector('[aria-current="page"]')).focus({ preventScroll: true });
    }
  }

  const pageSizeKey = 'catalogue-items-per-page';
  const validPageSize = value => Number.isSafeInteger(value) && value > 0;
  let pageSize = 40;
  try {
    const saved = Number(localStorage.getItem(pageSizeKey));
    if (validPageSize(saved)) pageSize = saved;
  } catch { /* The preference still works for this visit. */ }

  function setupPageSize(pager, render) {
    const doc = pager.ownerDocument;
    const control = doc.createElement('div');
    control.className = 'catalogue-page-size';
    control.innerHTML = '<label>Items per page <select><option>20</option><option>40</option><option>100</option><option value="custom">Custom</option></select></label><input type="number" min="1" step="1" aria-label="Custom items per page" hidden>';
    pager.before(control);
    const select = control.querySelector('select');
    const input = control.querySelector('input');
    const update = () => {
      select.value = ['20', '40', '100'].includes(String(pageSize)) ? String(pageSize) : 'custom';
      input.hidden = select.value !== 'custom';
      input.value = pageSize;
    };
    const save = value => {
      if (!validPageSize(value)) return;
      pageSize = value;
      try { localStorage.setItem(pageSizeKey, String(value)); } catch { /* Keep the in-memory preference. */ }
      update();
      render();
    };
    select.onchange = () => {
      if (select.value !== 'custom') { save(Number(select.value)); return; }
      input.hidden = false;
      input.focus();
      input.select();
    };
    const saveCustom = () => {
      if (validPageSize(input.valueAsNumber)) save(input.valueAsNumber);
      else input.reportValidity();
    };
    input.required = true;
    input.onchange = saveCustom;
    input.onkeydown = event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      saveCustom();
    };
    update();
  }

  window.collectorCatalogue = { get pageSize() { return pageSize; }, setupPageSize,
    createCard, statusButton, setupFilterPin, selectionButton, installMobileCardLongPress, renderPagination };
})();
