(() => {
  'use strict';
  const page = document.getElementById('premiumPage');
  if (!page) return;
  const byId = id => page.querySelector('#' + id);
  let model = window.PREMIUM_DATA;
  if (!model) {
    byId('selectioncount').textContent = 'Данные сравнения недоступны. Обновите страницу.';
    return;
  }
  let meta = model.banks;
  const board = byId('board');
  const names = ['Платный вход', 'Начальный', 'Расширенный', 'Старший'];
  const benefitRows = [
    [3, 'Бизнес-залы'], [4, 'Рестораны'], [5, 'Такси / каршеринг'],
    [8, 'Fast Track'], [6, 'Страхование'],
  ];
  const periodLabels = { month: 'в месяц', year: 'в год', '30-days': 'каждые 30 дней' };
  let stage = 2;
  let visible = [true, true, false, false, false, true, false];
  const safe = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const value = (bank, row) => model.stages[stage][bank][row].map(safe);

  function extra(bank) {
    if (bank === 1 && stage === 1) return 'Также уровень 1: от 2 млн ₽, без залов. Здесь показан уровень 2 от 3 млн ₽.';
    if (bank === 1 && stage === 3) return 'Также уровни 5 и 6: от 30 и 100 млн ₽. <a class="source" href="#premium-sber">Все уровни →</a>';
    if (bank === 5 && stage === 2) return 'Также OPC при 7 млн ₽: поездки до 10 000 ₽ в год. Лимиты залов и ресторанов те же.';
    return '';
  }

  function rule(bank) {
    // At the extended PSB level, the shared limit is documented with lounge access.
    if (stage === 2 && meta[bank].id === 'p') return value(bank, 3)[1];
    return value(bank, 7).filter(Boolean).join('. ');
  }

  function cell(bank, row) {
    const [summary, detail] = value(bank, row);
    const source = model.fastTrack[`${stage}:${bank}`];
    const periods = (model.periods[`${stage}:${bank}:${row}`] || []).map(period => periodLabels[period]).filter(Boolean);
    const labels = periods.filter(period => !summary.toLowerCase().includes(period)
      && !(period === 'каждые 30 дней' && summary.includes('30 дней')));
    const shared = stage === 2 && meta[bank].id === 'p' && row === 3;
    return `<td class="${row === 8 ? 'airport' : ''}" data-bank-id="${safe(meta[bank].id)}" data-benefit="${bank}:${row}">
      <b>${summary}</b>
      ${labels.length ? `<small class="premium-periods">${labels.join(' · ')}</small>` : ''}
      ${detail ? `<small>${shared ? 'Общий лимит указан под названием пакета.' : detail}</small>` : ''}
      ${row === 8 && source?.url ? `<a class="proof-link" href="${safe(source.url)}" target="_blank" rel="noopener noreferrer">${source.status === 'unverified' || source.basis === 'uploaded-report' ? 'Страница банка' : 'Источник Fast Track'}</a>` : ''}
    </td>`;
  }

  function comparison(banks) {
    const makeRow = (title, renderCell) => `<tr><th scope="row">${title}</th>${banks.map(renderCell).join('')}</tr>`;
    return `<table class="premium-matrix" aria-labelledby="currentstage">
      <thead><tr><th scope="col">Условие</th>${banks.map(bank => {
        const [plan] = value(bank, 0);
        const common = rule(bank);
        return `<th scope="col" data-bank-id="${safe(meta[bank].id)}"><b>${safe(meta[bank].name)}</b><small>${plan}</small>${common ? `<p class="premium-rule">${common}</p>` : ''}</th>`;
      }).join('')}</tr></thead>
      <tbody>
        ${makeRow('Обслуживание', bank => {
          const [threshold, thresholdNote] = value(bank, 1);
          const payment = value(bank, 2).filter(Boolean).join('. ');
          return `<td><b>${threshold}</b><small>${thresholdNote}</small><small>${payment}</small></td>`;
        })}
        ${benefitRows.map(([row, title]) => makeRow(title, bank => cell(bank, row))).join('')}
        ${banks.some(bank => extra(bank) || (stage === 2 && meta[bank].id === 'p'))
          ? makeRow('Другие условия', bank => {
            const extraRule = stage === 2 && meta[bank].id === 'p' ? value(bank, 7).filter(Boolean).join('. ') : '';
            return `<td><small>${[extraRule, extra(bank)].filter(Boolean).join('. ') || '—'}</small></td>`;
          }) : ''}
      </tbody>
    </table>`;
  }

  function updateArrows() {
    byId('prev').disabled = board.scrollLeft < 2;
    byId('next').disabled = board.scrollLeft + board.clientWidth >= board.scrollWidth - 2;
  }

  function slide(direction) {
    const width = board.querySelector('thead th[data-bank-id]').getBoundingClientRect().width;
    board.scrollBy({ left: direction * width, behavior: 'instant' });
  }

  function render(keepScroll = false) {
    const left = keepScroll ? board.scrollLeft : 0;
    const focus = document.activeElement;
    const restore = ['bank', 'stage'].map(key => [key, focus?.dataset[key]]).find(([, val]) => val !== undefined);
    byId('selectioncount').textContent = `Выбрано ${visible.filter(Boolean).length} из 7`;
    byId('bankbuttons').innerHTML = meta.map((m, i) =>
      `<button type="button" data-bank="${i}" class="${visible[i] ? 'on' : ''}" aria-pressed="${visible[i]}">${visible[i] ? '✓ ' : ''}${m.name}</button>`).join('');
    byId('rail').innerHTML = names.map((name, i) =>
      `<button type="button" data-stage="${i}" class="${stage === i ? 'on' : ''}" aria-pressed="${stage === i}"><b>${name}</b></button>`).join('');
    byId('currentstage').textContent = `${names[stage]} уровень`;
    board.innerHTML = comparison(meta.map((_, i) => i).filter(i => visible[i]));
    board.scrollLeft = left;
    if (restore) page.querySelector(`[data-${restore[0]}="${restore[1]}"]`)?.focus({ preventScroll: true });
    updateArrows();
  }

  byId('bankbuttons').addEventListener('click', event => {
    const button = event.target.closest('[data-bank]');
    if (!button) return;
    const bank = Number(button.dataset.bank);
    if (visible[bank] && visible.filter(Boolean).length === 1) {
      byId('selectioncount').textContent = 'Оставьте хотя бы один банк для сравнения';
      return;
    }
    visible[bank] = !visible[bank];
    render();
  });
  byId('rail').addEventListener('click', event => {
    const button = event.target.closest('[data-stage]');
    if (!button) return;
    stage = Number(button.dataset.stage);
    render();
  });
  board.addEventListener('scroll', updateArrows);
  window.addEventListener('resize', updateArrows);
  byId('prev').addEventListener('click', () => slide(-1));
  byId('next').addEventListener('click', () => slide(1));
  window.pageDataRefresh?.register({pages:['premium','premium-sber'],file:'premium/data.js',decode:text=>{const match=text.match(/window\.PREMIUM_DATA\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);if(!match)throw Error('Invalid premium data');return JSON.parse(match[1]);},current:()=>model,validate:c=>c?.version===1&&/^\d{4}-\d{2}-\d{2}$/.test(c.checkedAt)&&c.banks?.length===7&&c.stages?.length===4&&c.stages.every(stage=>stage.length===7&&stage.every(bank=>Array.isArray(bank)&&bank.length>=9&&bank.every(row=>Array.isArray(row))))&&c.fastTrack&&c.periods,apply:c=>{model=c;meta=c.banks;window.PREMIUM_DATA=c;render(true);updateDates();}});
  function updateDates(){
    const date=model.checkedAt.split('-').reverse().join('.');
    page.querySelectorAll('[data-premium-date]').forEach(node=>{node.textContent=date;});
  }
  updateDates();
  render();
  // The table is initially hidden when another section is active. Re-measure on open.
  new MutationObserver(updateArrows).observe(page, { attributes: true, attributeFilter: ['class'] });
})();
