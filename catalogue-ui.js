(() => {
  const template = document.createElement('template');
  const recentCardPhotos = new Map();
  const maxRecentCardPhotos = 200;

  function rememberCardPhoto(event) {
    const image = event.currentTarget;
    const url = image.currentSrc;
    if (!url.startsWith('https://') || image.classList.contains('fallback')) return;
    // Keep the loaded image resource reachable while the catalogue cards are rebuilt.
    recentCardPhotos.delete(url);
    recentCardPhotos.set(url, image);
    if (recentCardPhotos.size > maxRecentCardPhotos) {
      recentCardPhotos.delete(recentCardPhotos.keys().next().value);
    }
  }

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
    const image = card.querySelector('img');
    image.addEventListener('load', rememberCardPhoto);
    title.textContent = name;
    description.textContent = metadata;
    card.querySelectorAll('.condition').forEach(element => {
      element.textContent = badge;
      element.hidden = !badge;
    });
    imageButton.setAttribute('aria-label', 'View details for ' + name);
    imageButton.onclick = open;
    return {
      card, title, description, imageButton, image,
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
    const arrow = (label, glyph, key, target, disabled) => {
      const control = button(label, '', key, target, disabled);
      const symbol = doc.createElement('span');
      symbol.className = 'material-symbols-rounded';
      symbol.setAttribute('aria-hidden', 'true');
      symbol.textContent = glyph;
      control.append(symbol);
      return control;
    };
    const controls = [arrow('Previous page', 'chevron_left', 'previous', page - 1, page === 0)];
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
    controls.push(arrow('Next page', 'chevron_right', 'next', page + 1, page === total - 1));
    pager.replaceChildren(...controls);
    if (focused !== undefined) {
      const target = controls.find(control => control.dataset.pageControl === focused && !control.disabled);
      (target || pager.querySelector('[aria-current="page"]')).focus({ preventScroll: true });
    }
  }

  const pageSizeKey = 'catalogue-items-per-page';
  const pageSizes = [20, 40, 100];
  const mobilePagination = window.matchMedia?.('(max-width: 600px)');

  function installMobilePageSwipe(surface, getPager, renderPreview, changePage) {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let start, pageAnimation, leaving = false;
    let preview, previewStep;
    const clearPreview = () => {
      preview?.remove();
      preview = undefined;
      previewStep = undefined;
      surface.style.removeProperty('translate');
    };
    const showPreview = (step, distance) => {
      if (previewStep === step && preview?.isConnected) return;
      preview?.remove();
      previewStep = step;
      preview = surface.ownerDocument.createElement('div');
      preview.className = 'catalogue-swipe-preview';
      preview.inert = true;
      preview.setAttribute('aria-hidden', 'true');
      preview.style.left = `${step * distance}px`;
      preview.append(...renderPreview(step));
      surface.append(preview);
    };
    const animatePosition = (from, to, duration) => {
      pageAnimation = surface.animate?.([
        { translate: `${from}px 0` },
        { translate: `${to}px 0` }
      ], { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
      return pageAnimation;
    };
    const settle = () => {
      if (!start) return;
      const { offset } = start;
      start = undefined;
      const animation = offset && !reducedMotion?.matches && animatePosition(offset, 0, 220);
      if (!animation) return clearPreview();
      animation.onfinish = () => {
        animation.cancel();
        clearPreview();
      };
    };
    surface.classList.add('catalogue-page-swipe');
    surface.addEventListener('touchstart', event => {
      if (start) settle();
      if (leaving || !mobilePagination?.matches || event.touches.length !== 1
          || event.target.closest('a, input, select, textarea, button:not(.image-button)')) return;
      const pager = getPager();
      if (!pager || pager.hidden) return;
      const touch = event.touches[0];
      start = { pager, id: touch.identifier, x: touch.clientX, y: touch.clientY, time: event.timeStamp, offset: 0, distance: surface.clientWidth + 12 };
    }, { passive: true });
    surface.addEventListener('touchmove', event => {
      if (!start) return;
      if (event.touches.length !== 1 || start.pager !== getPager() || start.pager.hidden) {
        settle();
        return;
      }
      const touch = event.touches[0];
      if (touch.identifier !== start.id) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (!start.dragging) {
        if (Math.abs(dy) > 10 && Math.abs(dx) < 1.5 * Math.abs(dy)) {
          settle();
          return;
        }
        if (Math.abs(dx) < 10 || event.timeStamp - start.time > 500) return;
        start.dragging = true;
        pageAnimation?.cancel();
      }
      if (reducedMotion?.matches) return;
      const direction = dx < 0 ? 'next' : 'previous';
      const canChange = start.pager.querySelector(`[data-page-control="${direction}"]:enabled`);
      if (canChange) showPreview(dx < 0 ? 1 : -1, start.distance);
      else clearPreview();
      start.offset = Math.sign(dx) * Math.min(Math.abs(dx) * (canChange ? 1 : 0.18), canChange ? start.distance : 36);
      surface.style.translate = `${start.offset}px 0`;
    }, { passive: true });
    surface.addEventListener('touchcancel', settle, { passive: true });
    surface.addEventListener('touchend', event => {
      const gesture = start;
      if (!gesture) return;
      if (gesture.dragging) event.preventDefault();
      if (event.touches.length || (!gesture.dragging && event.timeStamp - gesture.time > 500)
          || gesture.pager !== getPager() || gesture.pager.hidden) return settle();
      const touch = Array.from(event.changedTouches).find(point => point.identifier === gesture.id);
      if (!touch) return settle();
      const dx = touch.clientX - gesture.x;
      const dy = touch.clientY - gesture.y;
      if (Math.abs(dx) < 60 || Math.abs(dx) < 1.5 * Math.abs(dy)) return settle();
      event.preventDefault();
      const direction = dx < 0 ? 'next' : 'previous';
      const button = gesture.pager.querySelector(`[data-page-control="${direction}"]:enabled`);
      if (!button) return settle();
      const step = dx < 0 ? 1 : -1;
      const finishPageChange = () => {
        const top = window.scrollY;
        changePage(step);
        window.scrollTo({ top, behavior: 'instant' });
      };
      start = undefined;
      pageAnimation?.cancel();
      if (reducedMotion?.matches || !surface.animate) {
        clearPreview();
        finishPageChange();
        return;
      }
      showPreview(step, gesture.distance);
      leaving = true;
      const animation = animatePosition(gesture.offset, -step * gesture.distance, 260);
      animation.onfinish = () => {
        leaving = false;
        animation.cancel();
        clearPreview();
        if (gesture.pager !== getPager() || gesture.pager.hidden || !button.isConnected) return;
        finishPageChange();
      };
    }, { passive: false });
  }

  let pageSize = 40;
  try {
    const saved = Number(localStorage.getItem(pageSizeKey));
    if (pageSizes.includes(saved)) pageSize = saved;
  } catch { /* The preference still works for this visit. */ }

  function setupPageSize(pager, render) {
    const doc = pager.ownerDocument;
    const control = doc.createElement('div');
    control.className = 'catalogue-page-size';
    const menuId = `${pager.id}-page-size-menu`;
    control.innerHTML = `
      <span>Items per page</span>
      <div class="catalogue-page-size-select">
        <button type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="${menuId}">
          <span class="catalogue-page-size-value"></span>
          <span class="material-symbols-rounded select-arrow" aria-hidden="true">expand_more</span>
        </button>
        <div id="${menuId}" class="sort-menu" role="menu" aria-label="Items per page" hidden></div>
      </div>`;
    pager.before(control);
    const toggle = control.querySelector('button');
    const menu = control.querySelector('.sort-menu');
    const options = pageSizes.map(size => {
      const option = doc.createElement('button');
      option.type = 'button';
      option.tabIndex = -1;
      option.setAttribute('role', 'menuitemradio');
      option.textContent = String(size);
      option.onclick = () => {
        pageSize = size;
        try { localStorage.setItem(pageSizeKey, String(size)); } catch { /* Keep the in-memory preference. */ }
        syncMenu();
        closeMenu();
        toggle.focus();
        render();
      };
      return option;
    });
    menu.append(...options);
    const syncMenu = () => {
      toggle.querySelector('.catalogue-page-size-value').textContent = String(pageSize);
      toggle.setAttribute('aria-label', `Items per page, ${pageSize}`);
      options.forEach((option, index) => {
        const selected = pageSizes[index] === pageSize;
        option.classList.toggle('active', selected);
        option.setAttribute('aria-checked', String(selected));
      });
    };
    const closeMenu = () => {
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    };
    const openMenu = () => {
      syncMenu();
      menu.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      options[pageSizes.indexOf(pageSize)].focus();
    };
    syncMenu();
    toggle.onclick = () => menu.hidden ? openMenu() : closeMenu();
    control.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !menu.hidden) {
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
        toggle.focus();
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (menu.hidden) {
          openMenu();
          return;
        }
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        const index = options.indexOf(doc.activeElement);
        options[(index + direction + options.length) % options.length].focus();
      }
    });
    control.addEventListener('focusout', event => {
      if (!control.contains(event.relatedTarget)) closeMenu();
    });
    doc.addEventListener('click', event => {
      if (!control.contains(event.target)) closeMenu();
    });
    mobilePagination?.addEventListener('change', render);
  }

  window.collectorCatalogue = { get pageSize() { return mobilePagination?.matches ? 40 : pageSize; }, setupPageSize,
    createCard, statusButton, setupFilterPin, selectionButton, installMobileCardLongPress, installMobilePageSwipe, renderPagination };
})();
