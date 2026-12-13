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
  window.collectorCatalogue = { createCard, statusButton };
})();
