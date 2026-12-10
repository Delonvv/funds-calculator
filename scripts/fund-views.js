(() => {
  const grid = document.querySelector('#grid');
  const toolbar = document.querySelector('.ct-toolbar');
  const workspace = document.createElement('div');
  workspace.className = 'fund-workspace';
  grid.before(workspace);
  const heading = document.createElement('div');
  heading.className = 'fund-list-heading';
  heading.innerHTML = '<span>Фонд</span><span>Ориентир доходности</span><span>Время операций, МСК</span><span>Тип и расходы</span><span>Расчёт</span>';
  const listings = document.createElement('div');
  listings.className = 'fund-listings';
  listings.append(heading, grid);
  workspace.append(listings);

  const switcher = document.createElement('div');
  switcher.className = 'fund-view-switch';
  switcher.setAttribute('role', 'group');
  switcher.setAttribute('aria-label', 'Вид каталога');
  switcher.innerHTML = '<button type="button" data-view="cards">▦ Карточки</button><button type="button" data-view="list">☰ Список</button>';
  toolbar.append(switcher);

  const categories = document.createElement('div');
  categories.className = 'fund-category-row';
  categories.setAttribute('role', 'group');
  categories.setAttribute('aria-label', 'Категория фонда');
  const categoryGroups = [
    ['Все', []], ['Ликвидность', ['Ликвидность']],
    ['Облигации', [...new Set(data.map(fund => fund.c).filter(category => /облигации/i.test(category)))]],
    ['Акции', [...new Set(data.map(fund => fund.c).filter(category => /акции/i.test(category)))]],
    ['Смешанные', ['Смешанные']]
  ];
  const activeFilters = document.createElement('div');
  activeFilters.className = 'fund-active-filters';
  toolbar.after(categories, activeFilters);
  const sameCategories = values => values.length === state.category.size && values.every(value => state.category.has(value));
  const categoryButtons = categoryGroups.map(([label, values]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => {
      state.category.clear();
      for (const value of values) state.category.add(value);
      renderFilters();
      render();
    });
    categories.append(button);
    return [button, values];
  });
  activeFilters.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    state[button.dataset.group].delete(button.dataset.value);
    renderFilters();
    render();
    categories.querySelector('button').focus();
  });
  function updateFilters() {
    for (const [button, values] of categoryButtons) button.setAttribute('aria-pressed', String(sameCategories(values)));
    activeFilters.replaceChildren();
    for (const [group, values] of Object.entries(state)) for (const value of values) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.group = group;
      button.dataset.value = value;
      button.textContent = value + ' ×';
      button.setAttribute('aria-label', 'Снять фильтр ' + value);
      activeFilters.append(button);
    }
  }

  let view = 'cards';
  try { if (localStorage.getItem('fund-view') === 'list') view = 'list'; } catch {}
  function setView(next) {
    workspace.dataset.view = next;
    for (const button of switcher.children) button.setAttribute('aria-pressed', String(button.dataset.view === next));
    try { localStorage.setItem('fund-view', next); } catch {}
  }
  switcher.addEventListener('click', event => {
    const button = event.target.closest('[data-view]');
    if (button) setView(button.dataset.view);
  });
  const afterRender = window.catalogAfterRender;
  window.catalogAfterRender = () => {
    afterRender();
    updateFilters();
    heading.hidden = !grid.children.length;
  };
  updateFilters();
  setView(view);
})();
