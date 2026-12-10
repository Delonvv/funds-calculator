import {depositTariffBrowserChecks} from './deposit-tariffs.mjs';
import {startupChecks} from './startup.mjs';
import {depositBrowserChecks} from './deposit.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';
import { root, json, assert, close } from './core.mjs';
import { premiumPreviewChecks } from './premium-preview.mjs';
import { catalogBannerChecks } from './catalog-banner.mjs';
import {pdsLumpSumBrowserChecks} from './pds-lump-sum.mjs';
import { pdsBrowserChecks } from './pds.mjs';
import { pdsScenarioBrowserChecks } from './pds-scenario.mjs';
import { refreshChecks } from './refresh.mjs';
import {tiraBrowserChecks} from './tira.mjs';
import { tcnyBrowserChecks } from './tcny.mjs';
import { strategyChecks } from './strategy.mjs';

export async function browserChecks(check, directory) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.otf': 'font/otf' };
  const server = http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      const relative = decodeURIComponent(url.pathname).replace(/^\//, '') || 'index.html';
      const file = path.resolve(root, relative);
      assert(file.startsWith(root) && !relative.startsWith('.') && !relative.startsWith('checks/'), 'Forbidden');
      const body = await fs.readFile(file);
      response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
      response.end(body);
    } catch { response.writeHead(404); response.end('Not found'); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  let browser;
  try {
    browser = await chromium.launch({ ...(process.env.CHECK_CHROMIUM_PATH ? { executablePath: process.env.CHECK_CHROMIUM_PATH } : {}) });
    const origin = `http://127.0.0.1:${server.address().port}`;
    const test = (id, title, action) => check(id, title, async () => {
      const context = await browser.newContext();
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      try {
        await page.goto(origin, { waitUntil: 'networkidle' });
        await page.waitForSelector('#grid [data-fund-ticker]');
        await action(page);
        assert(errors.length === 0, `Uncaught JavaScript: ${errors.join('; ')}`);
      } catch (error) {
        await page.screenshot({ path: `${directory}/${id.replaceAll('/', '-')}.png`, fullPage: true }).catch(() => {});
        throw error;
      } finally { await context.close(); }
    });
    const show = (page, name) => page.evaluate(value => window.showProductPage(value), name);
    const number = async (page, selector) => Number((await page.locator(selector).textContent()).replaceAll('−', '-').replace(/[^\d,.-]/g, '').replace(',', '.'));
    const fillAmount = async (page, selector, value) => {
      const field = page.locator(selector);
      await field.focus();
      // Money fields select themselves on the next animation frame after focus.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await field.fill(value);
      await field.blur();
    };

    await premiumPreviewChecks(test, origin);
    await strategyChecks(test, origin);
    await catalogBannerChecks(test);
    await tcnyBrowserChecks(test);
    await tiraBrowserChecks(test);
    await pdsBrowserChecks(test);
    await pdsLumpSumBrowserChecks(test);
    await pdsScenarioBrowserChecks(test);
    await refreshChecks(test);

    await test('browser/tmon-schedule', 'TMON: будни и выходные относятся к СПБ Бирже', async page => {
      const schedule = page.locator('[data-fund-ticker="TMON"] .trading-schedule');
      const text = await schedule.textContent();
      assert(text.includes('СПБ Биржа · Пн–Пт 09:00–23:50 МСК'), 'Wrong TMON weekday schedule');
      assert(text.includes('Сб–Вс · 10:00–23:50 МСК'), 'Missing TMON weekend trading');
      assert(!text.includes('Мосбирж'), 'TMON schedule mixes trading venues');
      assert(text.includes('Праздничные исключения'), 'Missing calendar qualification');
      const reference = await page.evaluate(() => window.fundReference.TMON);
      assert(reference.weekend && reference.exchange === 'СПБ Биржа', 'Reference contradicts displayed schedule');
      assert(reference.source.startsWith('https://spbexchange.ru/') && reference.weekendSource === 'https://t.me/spbexchange_official/491', 'Missing primary sources');
      const other = await page.locator('[data-fund-ticker="TBRU"] .trading-schedule').textContent();
      assert(other.includes('Мосбиржа 09:50–19:00 МСК'), 'Other venue schedules changed');
    });

    await test('browser/interface-motion', 'Переходы, меню и раскрывающиеся блоки сохраняют управление', async page => {
      for (const route of ['taccount', 'spk', 'nszh', 'investloan', 'premium', 'model', 'smart-stocks', 'funds']) {
        await show(page, route);
        assert(await page.locator('.product-page.active').count() === 1, `Several sections active: ${route}`);
        await page.waitForFunction(() => {
          const content = document.querySelector('.product-page.active>:not(.page-scenery)');
          return content && getComputedStyle(content).opacity === '1';
        });
      }
      await page.evaluate(() => { for (let i = 0; i < 5; i++) { window.showProductPage('premium'); window.showProductPage('funds'); } });
      assert(await page.locator('.product-page.active').getAttribute('id') === 'fundsPage', 'Rapid navigation lost final section');
      await page.locator('#ctFilterToggle').click();
      await page.locator('#filters button').filter({ hasText: 'Только квалам' }).click();
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => getComputedStyle(document.getElementById('ctFilters')).display === 'none');
      await page.locator('#ctReset').click();
      await page.locator('#search').fill('TMON');
      for (let i = 0; i < 3; i++) await page.locator('#grid .compare').click();
      assert(await page.locator('#grid .compare').getAttribute('aria-expanded') === 'true', 'Comparison lost open state');
      await page.locator('.peers.open button').filter({ hasText: '1 месяц' }).click();
      await page.locator('#grid .compare').click();
      await page.waitForFunction(() => getComputedStyle(document.getElementById('peers-TMON')).display === 'none');
      await page.locator('#grid .fund-conditions>summary').click();
      const fees = page.locator('#grid .exit-fees');
      await fees.locator('summary').click();
      assert(await fees.getAttribute('open') !== null, 'Fee conditions did not expand');
      await fees.locator('summary').click();
      await page.locator('.smart-sales-trigger').click();
      await page.locator('[data-smart-page="stocks"]').click();
      assert(await page.locator('#smart-stocksPage').isVisible(), 'Dropdown navigation failed');
    });
    await test('browser/reduced-motion', 'Уменьшение движения отключает эффекты и сохраняет действия', async page => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await show(page, 'premium');
      await show(page, 'funds');
      assert(await page.evaluate(() => document.getAnimations().length) === 0, 'Motion remains enabled');
      await page.locator('#ctFilterToggle').click();
      assert(await page.locator('#ctFilters').isVisible(), 'Filters unavailable without animation');
      await page.keyboard.press('Escape');
      assert(!await page.locator('#ctFilters').isVisible(), 'Filters remain visible');
      await page.locator('#search').fill('TMON');
      await page.locator('#grid .compare').click();
      assert(await page.locator('.peers.open').isVisible(), 'Comparison unavailable without animation');
      await page.locator('#grid .compare').click();
      assert(!await page.locator('#peers-TMON').isVisible(), 'Comparison remains visible');
    });

    await test('browser/catalog', 'Поиск, фильтры, сброс и сравнение', async page => {
      const cards = page.locator('#grid>.card');
      const total = await cards.count(); assert(total > 0, 'Empty catalogue');
      await page.locator('#search').fill('TMON'); assert(await cards.count() === 1, 'Search should match TMON');
      await page.locator('.compare').first().click(); assert(await page.locator('.peers.open').count() === 1, 'Comparison did not open');
      await page.locator('.peers.open button').filter({ hasText: '1 месяц' }).click();
      assert(await page.locator('.peers.open button[aria-pressed="true"]').textContent() === '1 месяц', 'Comparison period not changed');
      await page.locator('#search').fill('no-such-fund-012345'); assert(await cards.count() === 0, 'Empty search must be empty');
      await page.locator('#ctReset').click(); assert(await cards.count() === total, 'Reset did not restore catalogue');
      await page.locator('#ctFilterToggle').click();
      await page.locator('#filters button').filter({ hasText: 'Только квалам' }).click();
      assert(await cards.count() > 0 && await cards.count() < total, 'Access filter ineffective');
      assert((await cards.locator('.access').allTextContents()).every(x => x === 'Только квал'), 'Wrong access in filtered results');
    });
    await test('browser/catalog-views', 'Виды каталога сохраняют фильтры и доступ к расчёту', async page => {
      await page.setViewportSize({width:1440,height:1000});
      await page.locator('.fund-category-row').getByRole('button',{name:'Ликвидность',exact:true}).click();
      const cards = page.locator('#grid>.card');
      const count = await cards.count();
      assert(count > 0 && count < 22, 'Category filter did not narrow results');
      await page.locator('button[data-view=list]').click();
      assert(await page.locator('.fund-list-heading').isVisible(), 'List headings are missing');
      for (const width of [1920, 1440, 1024, 390]) {
        await page.setViewportSize({width,height:1000});
        assert(await page.locator('#grid').evaluate(grid => {
          const bounds = grid.getBoundingClientRect();
          let previousBottom = -Infinity;
          return [...grid.children].every(card => {
            const row = card.getBoundingClientRect();
            const fits = Math.abs(row.width - bounds.width) <= 1 && row.top >= previousBottom - 1;
            previousBottom = row.bottom;
            return fits;
          });
        }), 'List funds must occupy separate full-width rows at '+width);
      }
      await page.setViewportSize({width:1440,height:1000});
      const first = cards.first();
      assert(await first.evaluate(card => card.offsetHeight < 150), 'Closed list row is too tall');
      assert(!(await first.locator('.fund-list-extra').first().isVisible()), 'Secondary data visible in closed row');
      await first.locator('.fund-conditions > summary').click();
      assert(await first.locator('.fund-list-extra').first().isVisible(), 'Price missing from expanded details');
      await first.locator('.fund-conditions > summary').click();
      await first.locator('.compare').click();
      assert(await first.locator('.peers').isVisible(), 'Comparison did not open');
      assert(await first.locator('.peers').evaluate(panel => getComputedStyle(panel).transitionDuration === '0s'), 'Comparison still animates its height');
      await first.locator('.compare').click();
      assert(await cards.count() === count, 'Switching view reset filters');
      await cards.first().locator('.calc').click();
      assert(await page.locator('#modalBg').isVisible(), 'Calculation unavailable in list');
      await page.keyboard.press('Escape');
      await page.locator('.fund-active-filters button').first().click();
      assert(await cards.count() === 22, 'Removing a filter did not restore results');
      await page.reload({waitUntil:'networkidle'});
      assert(await page.locator('button[data-view=list]').getAttribute('aria-pressed') === 'true', 'List preference not retained');
      await page.locator('button[data-view=cards]').click();
      assert(!(await page.locator('.fund-list-heading').isVisible()), 'List headings visible in cards');
      await page.setViewportSize({width:1920,height:1000});
      assert(await page.locator('#grid').evaluate(grid=>getComputedStyle(grid).gridTemplateColumns.split(' ').length===3), 'Wide catalogue should show three full cards per row');
      assert(await cards.first().evaluate(card=>{
        const yieldBox=card.querySelector('.fund-yield').getBoundingClientRect();
        const hoursBox=card.querySelector('.fund-hours').getBoundingClientRect();
        return hoursBox.top >= yieldBox.bottom - 1;
      }), 'Trading hours should appear below yield in full cards');

      for (const width of [1440,768,390,360]) {
        await page.setViewportSize({width,height:900});
        assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), 'Catalogue overflows at '+width);
      }
    });
    await test('browser/fund-favorites', 'Избранный фонд сохраняется после перезагрузки', async page => {
      await page.locator('#search').fill('TMON'); await page.locator('.ct-star').first().click();
      await page.reload({ waitUntil: 'networkidle' });
      await page.locator('[data-catalog-mode="favorites"]').click();
      assert(await page.locator('#grid>.card').count() === 1, 'Favorite fund lost');
      assert(await page.locator('#grid>.card').getAttribute('data-fund-ticker') === 'TMON', 'Wrong favorite');
      await page.locator('.ct-star').first().click(); assert(await page.locator('#grid>.card').count() === 0, 'Favorite not removed');
    });
    await test('browser/catalog-reuse', 'Карточки переиспользуются, сравнения создаются только по нажатию', async page => {
      assert(await page.locator('#grid .historyRow').count() === 0, 'Closed comparisons created during startup');
      await page.evaluate(() => {
        window.auditCard = document.querySelector('[data-fund-ticker="TMON"]');
        window.auditStar = window.auditCard.querySelector('.ct-star');
      });
      for (const query of ['TMON', 'no-such-fund', '']) await page.locator('#search').fill(query);
      assert(await page.evaluate(() => document.querySelector('[data-fund-ticker="TMON"]') === window.auditCard), 'Search recreated card');
      await page.locator('[data-fund-ticker="TMON"] .ct-star').click();
      assert(await page.evaluate(() => document.querySelector('[data-fund-ticker="TMON"] .ct-star') === window.auditStar), 'Favorite recreated star');
      assert(await page.locator('[data-fund-ticker="TMON"] .ct-star').textContent() === '★', 'Favorite star not updated');
      const button = page.locator('[data-fund-ticker="TMON"] .compare');
      await button.click();
      assert(await page.locator('#peers-TMON .historyRow').count() > 0, 'Comparison did not load');
      assert(await button.getAttribute('aria-expanded') === 'true', 'Expanded state missing');
      await page.evaluate(() => { window.auditHistory = document.querySelector('#peers-TMON .historyRow'); });
      await button.click(); await button.click();
      assert(await page.evaluate(() => document.querySelector('#peers-TMON .historyRow') === window.auditHistory), 'Reopening rebuilt comparison');
      await page.locator('#peers-TMON button').filter({ hasText: '1 месяц' }).click();
      await page.locator('#search').fill('TOFZ'); await page.locator('#search').fill('');
      assert(await page.locator('#peers-TMON').evaluate(x => x.classList.contains('open')), 'Search lost expanded comparison');
      assert(await page.locator('#peers-TMON button[aria-pressed="true"]').textContent() === '1 месяц', 'Search lost comparison period');
      assert(await page.locator('.peers:not(#peers-TMON) .historyRow').count() === 0, 'Unopened comparisons created');
      await page.locator('[data-catalog-mode="favorites"]').click();
      assert(await page.evaluate(() => document.querySelector('#grid>.card') === window.auditCard), 'Favorites recreated card');
    });
    await startupChecks(test);
    await depositBrowserChecks(test);
    await depositTariffBrowserChecks(test);
    await test('browser/modal', 'Калькулятор фонда и Escape', async page => {
      await page.locator('[data-fund-ticker="TMON"] .calc').click();
      assert(await page.locator('#modalBg').evaluate(x => x.classList.contains('open')), 'Modal closed');
      await fillAmount(page, '#initial', '1000000'); await page.locator('#term').fill('12'); await page.locator('#rate').fill('10');
      close(await number(page, '#beforeTax'), 1_100_000, 1);
      await page.keyboard.press('Escape');
      assert(!await page.locator('#modalBg').evaluate(x => x.classList.contains('open')), 'Escape did not close modal');
    });
    await test('browser/compact-calculator', 'Компактный калькулятор: таблица, темы, настройки и клавиатура', async page => {
      for (const theme of ['brand', 'dark']) {
        await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
        await page.locator('.header-actions .primary').click();
        assert(await page.locator('#initial').evaluate(el => el === document.activeElement), 'Initial amount did not receive focus');
        assert(await page.locator('#calcTitle').count() === 0, 'Large title still present');
        await fillAmount(page, '#initial', '500000');
        await page.locator('#rate').fill('13.9'); await page.locator('#depositRate').fill('12');
        await page.locator('.calc-options>summary').click();
        await page.locator('#depositTaxEnabled').check();
        if(await page.locator('.calc-breakdown').getAttribute('open')===null)await page.locator('.calc-breakdown>summary').click();
        const net = page.locator('#calcTableBody .calc-net-row td');
        const read = text => Number(text.replace(/[^\d,.-]/g, '').replace(',', '.'));
        close(read(await net.nth(0).innerText()), 5039, 1);
        close(read(await net.nth(1).innerText()), 4350, 1);
        await page.locator('#depositTaxEnabled').uncheck();
        close(read(await net.nth(1).innerText()), 5000, 1);
        assert((await page.locator('#calcTaxNote').innerText()).includes('выключен'), 'Tax mode not explained');
        await page.locator('#fundFeeEnabled').check();
        assert(await page.locator('#fundFee').isEnabled(), 'Fee editor unavailable');
        await page.locator('#fundFee').fill('1.2');
        close(read(await net.nth(0).innerText()), 4604, 1);
        await page.locator('.calc-details>summary').click();
        assert(await page.locator('#metrics').isVisible(), 'Detailed results unavailable');
        await page.locator('.compact-calculator .close').focus();
        await page.keyboard.press('Shift+Tab');
        assert(await page.locator('.compact-calculator').evaluate(el => el.contains(document.activeElement)), 'Focus escaped modal');
        await page.keyboard.press('Escape');
        assert(await page.locator('.header-actions .primary').evaluate(el => el === document.activeElement), 'Focus not restored');
        await page.locator('[data-fund-ticker="TMON"] .calc').click();
        assert(await page.locator('#calcTableBody tr').count() === 4, 'Fund card opened a different calculator');
        await page.locator('.compact-calculator .close').click();
        // Close disclosures for the next opening, preserving their ordinary user state.
        await page.locator('.compact-calculator details[open]').evaluateAll(elements => elements.forEach(el => { el.open = false; }));
      }
    });
    await test('finance/model-portfolios', 'Пять моделей: доли, округление рублей, копирование и резервные данные', async page => {
      const config = await json('model-portfolios.json');
      assert(config.profiles.length === 5, 'Expected five risk profiles');
      for (const profile of config.profiles) {
        close(Object.values(profile.assets).reduce((sum, share) => sum + share, 0), 100, .00001);
        assert(!Object.hasOwn(profile.assets, 'Альтернативные инвестиции'), 'Excluded alternative allocation remains');
      }
      for (const [middle, left, right] of [[1, 0, 2], [3, 2, 4]]) {
        for (const asset of Object.keys(config.profiles[middle].assets)) {
          close(config.profiles[middle].assets[asset], (config.profiles[left].assets[asset] + config.profiles[right].assets[asset]) / 2, .051);
        }
      }
      await show(page, 'model');
      await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.modelCopiedText = text; } } }));
      const readRub = text => Number(text.replace(/[^\d]/g, ''));
      for (const profile of config.profiles) {
        await page.locator('#modelProfile').selectOption(profile.id);
        for (const amount of [0, 1, 1000003]) {
          await page.locator('#modelAmount').fill(String(amount));
          const legend = await page.locator('#modelLegend b').allTextContents();
          const buy = await page.locator('#modelBuyList .model-buy-row>b').allTextContents();
          assert(JSON.stringify(legend) === JSON.stringify(buy), 'Legend and purchase amounts differ');
          close(legend.reduce((sum, text) => sum + readRub(text), 0), amount, 0);
          await page.locator('#modelCopy').click();
          const copied = await page.evaluate(() => window.modelCopiedText);
          const lines = copied.split('\n').filter(line => line.includes(' · '));
          close(lines.reduce((sum, line) => sum + readRub(line.split(' · ')[1]), 0), amount, 0);
        }
      }
      assert(!(await page.locator('#modelLegend').innerText()).includes('Альтернативные инвестиции'), 'Excluded class visible');
      assert(await page.locator('#modelSource').getAttribute('href') === null, 'Image incorrectly attributed to an unrelated publication');
      await page.route('**/model-portfolios.json*', route => route.abort());
      await page.reload({ waitUntil: 'networkidle' });
      await show(page, 'model');
      assert(await page.locator('#modelProfile option').count() === 5, 'Fallback profiles stale');
      await page.locator('#modelProfile').selectOption('balanced');
      assert((await page.locator('#modelLegend').innerText()).includes('30%'), 'Fallback has old asset shares');
    });
    await test('browser/publication', 'Логотипы, фоны и напоминание после загрузки и перерисовки', async page => {
      const missing = await page.evaluate(() => performance.getEntriesByType('resource').filter(x => /publication\.js/.test(x.name)).map(x => x.name));
      assert(missing.length === 0, 'Obsolete publication script still requested');
      for (const query of ['TMON', '']) {
        await page.locator('#search').fill(query);
        const logos = page.locator('#grid>.card .top img');
        assert(await logos.count() === await page.locator('#grid>.card').count(), 'Fund logos missing');
        // Off-screen artwork is intentionally lazy; verify each logo when visible.
        for(const logo of await logos.all()){
          await logo.scrollIntoViewIfNeeded();
          await logo.evaluate(img=>img.decode());
          assert(await logo.evaluate(img=>img.complete&&img.naturalWidth>0),'Broken fund logo');
        }
      }
      for (const [name, selector] of [['funds', '.funds-scenery img']]) {
        await show(page, name);
        await page.locator(selector).evaluate(img => img.decode());
        assert(await page.locator(selector).isVisible(), `${name} background missing`);
      }
      for (const name of ['funds', 'nszh', 'spk', 'model', 'smart-deposits']) {
        await show(page, name);
        assert(await page.locator('.site-independence').isVisible(), `Independence note hidden on ${name}`);
        assert(await page.locator('.site-independence').evaluate(x => !x.closest('main')), 'Note moved into dynamic pages');
      }
    });
    await test('browser/product-selection', 'Подбор передаёт срок и ставку в калькулятор', async page => {
      await page.locator('#ctPayoutToggle').click(); await page.locator('#ctType').selectOption('products'); await page.locator('#ctFrequency').selectOption('maturity'); await page.locator('#ctApply').click();
      const card = page.locator('#ctRail .ct-product').filter({ hasText: 'Т‑Счёт' });
      const rates = (await json('rates.json')).tAccount.rates.months;
      const term = Math.max(...Object.keys(rates).map(Number));
      const option = card.locator('option').filter({ hasText: `${term} мес.` });
      await card.locator('select').selectOption({ label: await option.textContent() });
      await card.locator('.ct-open-product').click();
      assert(await page.locator('#taccTerm').inputValue() === `months:${term}`, 'Selected offer term not transferred');
      close(Number(await page.locator('#taccRate').inputValue()), rates[term]);
      await fillAmount(page, '#taccAmount', '1000000');
      close(await number(page, '#taccProductBefore'), 1_000_000 + 1_000_000 * rates[term] / 100 * term / 12, 1);
      await show(page, 'funds');
      await card.locator('select').selectOption(`months:${term}`);
      await card.locator('.ct-open-product').click();
      assert(await page.locator('#taccTerm').inputValue() === `months:${term}`, 'Repeated selection lost');
      close(Number(await page.locator('#taccRate').inputValue()), rates[term]);
    });
    await test('browser/product-selection-loading', 'Выбранный срок сохраняется при медленной загрузке условий', async page => {
      let release;
      const gate = new Promise(resolve => { release = resolve; });
      const rates = await json('rates.json');
      const term = Math.max(...Object.keys(rates.tAccount.rates.months).map(Number));
      let requests = 0;
      await page.route('**/rates.json*', async route => {
        if (++requests === 1) await gate; // Calculator request precedes the catalogue's request.
        await route.fulfill({ json: rates });
      });
      try {
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('#ctPayoutToggle').click(); await page.locator('#ctType').selectOption('products'); await page.locator('#ctFrequency').selectOption('maturity'); await page.locator('#ctApply').click();
        const card = page.locator('#ctRail .ct-product').filter({ hasText: 'Т‑Счёт' });
        await card.locator(`option[value="months:${term}"]`).waitFor({ state: 'attached' });
        await card.locator('select').selectOption(`months:${term}`); await card.locator('.ct-open-product').click();
        release();
        await page.waitForFunction(value => document.getElementById('taccTerm').value === value, `months:${term}`);
        close(Number(await page.locator('#taccRate').inputValue()), rates.tAccount.rates.months[term]);
      } finally { release(); }
    });
    await test('browser/product-favorites', 'Избранный продукт виден после перезагрузки', async page => {
      await page.locator('#ctPayoutToggle').click(); await page.locator('#ctType').selectOption('products'); await page.locator('#ctFrequency').selectOption('maturity'); await page.locator('#ctApply').click();
      await page.locator('[data-favorite="product:taccount"]').click();
      await page.reload({ waitUntil: 'networkidle' }); await page.locator('[data-catalog-mode="favorites"]').click();
      assert(await page.locator('[data-favorite="product:taccount"]:visible').count() === 1, 'Favorite product counted but not displayed');
      assert(await page.locator('#count').textContent() === 'Показано: 1', 'Favorite product not counted');
      await page.locator('#search').fill('Инвестзайм');
      assert(await page.locator('[data-favorite="product:taccount"]:visible').count() === 0, 'Favorite product ignores search');
      await page.locator('#search').fill('');
      await page.locator('[data-favorite="product:taccount"]').click();
      assert(await page.locator('#count').textContent() === 'Показано: 0', 'Removed favorite still counted');
      assert(await page.locator('#empty').isVisible(), 'Empty favorites message hidden');
      await page.locator('[data-catalog-mode="all"]').click();
      assert(await page.locator('.ct-product:visible').count() === 0, 'Products leaked into all-funds view');
    });
    await test('browser/mixed-favorites', 'Избранные продукты, фонды и синхронизация вкладок', async page => {
      await page.locator('[data-fund-ticker="TMON"] .ct-star').click();
      await page.locator('#ctPayoutToggle').click(); await page.locator('#ctType').selectOption('products'); await page.locator('#ctFrequency').selectOption('maturity'); await page.locator('#ctApply').click();
      for (const id of ['taccount', 'investloan', 'rentier']) await page.locator(`[data-favorite="product:${id}"]`).click();
      await page.reload({ waitUntil: 'networkidle' }); await page.locator('[data-catalog-mode="favorites"]').click();
      assert(await page.locator('.ct-product:visible').count() === 3, 'Some favorite products missing');
      assert(await page.locator('#grid>.card').count() === 1, 'Favorite fund disappeared');
      assert(await page.locator('#count').textContent() === 'Показано: 4', 'Mixed favorite count incorrect');
      const tab = await page.context().newPage();
      try {
        await tab.goto(page.url(), { waitUntil: 'networkidle' });
        await tab.evaluate(() => localStorage.setItem('funds-favorites-v1', JSON.stringify(['product:investloan'])));
        await page.waitForFunction(() => document.getElementById('count').textContent === 'Показано: 1');
        assert(await page.locator('[data-favorite="product:investloan"]:visible').count() === 1, 'Other-tab update lost product');
      } finally { await tab.close(); }
    });
    await test('finance/products', 'Т‑Счёт и Инвестзайм: доход и НДФЛ', async page => {
      const config = await json('rates.json');
      for (const [name, prefix, key] of [['taccount', 'tacc', 'tAccount'], ['investloan', 'loan', 'investLoan']]) {
        await show(page, name); await fillAmount(page, `#${prefix}Amount`, '2000000');
        const months = config[key].rates.months['6'] !== undefined ? 6 : Math.max(...Object.keys(config[key].rates.months).map(Number));
        const years = months / 12;
        await page.locator(`#${prefix}Term`).selectOption(`months:${months}`); await page.locator(`#${prefix}Tax`).check();
        const income = 2_000_000 * config[key].rates.months[months] / 100 * years;
        close(await number(page, `#${prefix}ProductBefore`), 2_000_000 + income, 1);
        close(await number(page, `#${prefix}ProductAfter`), 2_000_000 + income * .87, 1);
        await page.locator(`#${prefix}DepositRate`).fill('12');
        for (const [cap, periods] of [['none', 1], ['monthly', months], ['daily', 365 * years]]) {
          await page.locator(`#${prefix}DepositCap`).selectOption(cap);
          // Independent repeated accrual over the available offer term, including fractional days.
          let balance = 2_000_000;
          const step = cap === 'daily' ? .12 / 365 : cap === 'monthly' ? .01 : .12 * years;
          for (let i = 0; i < Math.floor(periods); i++) balance += balance * step;
          if (periods % 1) balance *= Math.pow(1 + step, periods % 1);
          close(await number(page, `#${prefix}DepositBefore`), balance, 1);
        }
      }
      await page.locator('[data-loan-payout="monthly"]').click();
      const monthly = await json('investloan-monthly-rates.json');
      close(Number(await page.locator('#loanRate').inputValue()), monthly.rates.months['6']);
      await page.locator('.loan-payout-schedule').evaluate(x => { x.open = true; });
      const values = await page.locator('.loan-payout-items b').allTextContents();
      const sum = values.reduce((a, x) => a + Number(x.replace(/\D/g, '')), 0);
      close(sum, 2_000_000 * monthly.rates.months['6'] / 200, 6);
    });
    await test('finance/spk-nszh', 'СПК и НСЖ: начисление и налоговый переключатель', async page => {
      await show(page, 'spk'); await fillAmount(page, '#spkAmount', '1000000'); await page.locator('#spkTerm').fill('12');
      await page.locator('#spkSegment').selectOption('employee'); await page.locator('#spkTax').check();
      const rate = (await json('market-rates.json')).rusfar.value / 100;
      let balance = 1_000_000; for (let day = 0; day < 365; day++) balance += balance * rate / 365;
      close(await number(page, '#spkBefore'), 1_000_000 + (balance - 1_000_000) * .87, 1);
      await page.locator('#spkTax').uncheck(); close(await number(page, '#spkBefore'), 1_000_000 + (balance - 1_000_000) * .87, 1);
      await show(page, 'nszh'); await page.locator('#nszhAmount').fill('500000'); await page.locator('#nszhTerm').selectOption('60');
      const terms = (await json('nszh-config.json')).terms;
      const total = 500_000 + 500_000 * terms.find(x => x.months === 60).annualRate / 100 * 5;
      await page.locator('#nszhExempt').check(); close(await number(page, '#nszhAfter'), total, 1);
      await page.locator('#nszhExempt').uncheck(); close(await number(page, '#nszhAfter'), 500_000 + (total - 500_000) * .87, 1);
      await page.locator('#nszhAmount').fill('100'); assert(await page.locator('#nszhAfter').textContent() === '—', 'Below-minimum NSZH calculated');
    });
    await test('finance/spk-deposit-tax', 'НДФЛ СПК постоянен, переключатель меняет только вклад и итог сравнения', async page => {
      await show(page, 'spk');
      await fillAmount(page, '#spkAmount', '1000000');
      await page.locator('#spkTerm').fill('12');
      await page.locator('#spkSegment').selectOption('employee');
      const rate = (await json('market-rates.json')).rusfar.value / 100;
      let spkBalance = 1_000_000;
      for (let day = 0; day < 365; day++) spkBalance += spkBalance * rate / 365;
      const spkIncome = (spkBalance - 1_000_000) * .87;
      for (const cap of ['none', 'monthly', 'daily']) {
        await page.locator('#spkDepositCap').selectOption(cap);
        await page.locator('#spkDepositRate').fill('12');
        let depositBalance = 1_000_000;
        const periods = cap === 'daily' ? 365 : cap === 'monthly' ? 12 : 1;
        for (let i = 0; i < periods; i++) depositBalance += depositBalance * .12 / periods;
        for (const enabled of [true, false, true]) {
          await page.locator('#spkTax').setChecked(enabled);
          close(await number(page, '#spkBefore'), 1_000_000 + spkIncome, 1);
          close(await number(page, '#spkIncome'), spkIncome, 1);
          close(await number(page, '#spkDepositBefore'), 1_000_000 + (depositBalance - 1_000_000) * (enabled ? .87 : 1), 1);
          const difference = spkIncome - (depositBalance - 1_000_000) * (enabled ? .87 : 1);
          await page.waitForFunction(positive => document.getElementById('spkVerdict').classList.contains('positive') === positive, difference > 0);
          close(await number(page, '#spkVerdict .after-tax strong'), difference, 1);
        }
      }
      // Pick a deposit between the SPK gross and net returns to exercise a change of winner.
      await page.locator('#spkDepositCap').selectOption('none');
      await page.locator('#spkDepositRate').fill(String((spkBalance - 1_000_000) * .935 / 1_000_000 * 100));
      await page.locator('#spkTax').check();
      await page.waitForFunction(() => document.getElementById('spkVerdict').classList.contains('positive'));
      await page.locator('#spkTax').uncheck();
      await page.waitForFunction(() => !document.getElementById('spkVerdict').classList.contains('positive'));
      assert((await page.locator('#spkVerdict .spk-verdict-head').textContent()).includes('Вклад выгоднее'), 'Comparison ignores deposit-only tax mode');
    });
    await test('finance/nszh-surrender', 'НСЖ: выкупные суммы четырёхлетнего договора по PDF от 03.11.2026', async page => {
      await show(page, 'nszh');
      await page.locator('#nszhExitTerm').selectOption('4');
      for (const [amount, payouts] of [[500000, [500000, 576000, 590000, 685000]], [1000000, [1000000, 1152000, 1180000, 1370000]]]) {
        await fillAmount(page, '#nszhAmount', String(amount));
        const rows = await page.locator('#nszhExitRows b').allTextContents();
        assert(rows.length === 4, 'Incorrect year count');
        for (const [index, row] of rows.entries()) {
          const [percentage, rubles] = row.split(' · ');
          close(Number(percentage.replace('%', '').replace(',', '.')), [100, 115.2, 118, 137][index], .00001);
          close(Number(rubles.replace(/[^\d]/g, '')), payouts[index], 0);
        }
      }
      await fillAmount(page, '#nszhAmount', '500000');
      await page.locator('#nszhExitTerm').selectOption('5');
      close(await number(page, '#nszhMaturity'), 987500, 0);
      const config = await json('nszh-config.json');
      assert(config.surrenderSource.asOf === '2026-11-03' && config.surrenderSource.page === 2, 'Missing PDF source');
    });
    await test('finance/rentier', 'Рантье: периодичность, сумма выплат и возврат взноса', async page => {
      await show(page, 'nszh'); await page.locator('[data-program="rentier"]').click();
      await page.locator('#rentierAmount').fill('500000'); await page.locator('#rentierYears').selectOption('3');
      const config = await json('rentier-config.json');
      for (const frequency of [12, 4, 2, 1]) {
        await page.locator(`[data-frequency="${frequency}"]`).click();
        const income = 500_000 * config.rates[frequency][2] / 100 * 3;
        close(await number(page, '#rentierPayment'), income / (3 * frequency), 1);
        close(await number(page, '#rentierTotal'), income, 1);
        close(await number(page, '#rentierReturn'), 500_000, 1);
        assert(await page.locator('#rentierPayments article').count() === 3 * frequency, 'Incorrect payout count');
      }
      await page.locator('#rentierAmount').fill('100');
      assert(await page.locator('#rentierTotal').textContent() === '—', 'Below-minimum Rentier calculated');
    });
    await test('browser/mobile-navigation', 'Навигация и адаптация 360–1440 px', async page => {
      for (const width of [360, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        for (const [name, id] of [['funds', 'fundsPage'], ['taccount', 'taccountPage'], ['investloan', 'investloanPage'], ['spk', 'spkPage'], ['nszh', 'nszhPage'], ['model', 'modelPage']]) {
          await show(page, name);
          assert(await page.locator(`#${id}`).evaluate(x => x.classList.contains('active')), `${name} not active`);
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name} overflow at ${width}px`);
        }
      }
    });
    await test('browser/offline-json', 'Недоступный funds.json: резервный каталог', async page => {
      await page.route('**/funds.json*', route => route.fulfill({ status: 503, body: 'Unavailable' }));
      await page.reload({ waitUntil: 'networkidle' }); await page.locator('#search').fill('TMON');
      assert(await page.locator('#grid>.card').count() === 1, 'Fallback catalogue broken');
    });
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}
