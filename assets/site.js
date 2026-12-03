if (document.querySelector('#item')) {
  const examples = {
    'A-104': [
      { name:'Поставщик А', price:125, stock:8 },
      { name:'Поставщик Б', price:109, stock:0 },
      { name:'Поставщик В', price:118, stock:14 }
    ],
    'B-208': [
      { name:'Поставщик А', price:87, stock:11 },
      { name:'Поставщик Б', price:76, stock:4 }
    ]
  };
  const item = document.querySelector('#item');
  const best = document.querySelector('#best');
  const offers = document.querySelector('#offers');
  const money = new Intl.NumberFormat('ru', {style:'currency',currency:'BYN',maximumFractionDigits:2});
  function renderOffers() {
    const sorted = [...examples[item.value]].sort((a,b) => Number(b.stock > 0) - Number(a.stock > 0) || a.price - b.price);
    const available = sorted.find(offer => offer.stock > 0);
    best.textContent = 'Лучшая цена в наличии — ' + money.format(available.price) + ' (' + available.name + ').';
    const rows = sorted.map(offer => {
      const row = document.createElement('tr');
      for (const value of [offer.name, money.format(offer.price), offer.stock + ' шт.']) {
        row.insertCell().textContent = value;
      }
      return row;
    });
    offers.replaceChildren(...rows);
  }
  item.addEventListener('change', renderOffers);
  renderOffers();

}

if (document.querySelector('#request-form')) {
  const requestForm = document.querySelector('#request-form');
  const requestStatus = document.querySelector('#request-status');
  const requestButton = requestForm.querySelector('button');
  if (location.hostname.endsWith('.pages.dev')) {
    requestForm.action = 'https://85.120.81.224:8443/api/requests';
  }
  let submissionId = null;
  requestForm.addEventListener('input', () => { submissionId = null; });
  requestForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (requestButton.disabled) return;
    submissionId ??= crypto.randomUUID();
    const body = new URLSearchParams(new FormData(requestForm));
    body.set('submission_id', submissionId);
    requestButton.disabled = true;
    requestStatus.textContent = 'Отправляем заявку…';
    try {
      const response = await fetch(requestForm.action, { method: 'POST', body });
      if (response.ok) {
        requestForm.reset();
        submissionId = null;
        requestStatus.textContent = 'Заявка принята. Спасибо!';
      } else if (response.status === 429) {
        requestStatus.textContent = 'Слишком много заявок. Попробуйте чуть позже.';
      } else if (response.status === 400) {
        requestStatus.textContent = 'Проверьте заполнение всех полей.';
      } else {
        throw new Error('Submission unavailable');
      }
    } catch {
      requestStatus.textContent = 'Не удалось подтвердить отправку. Попробуйте ещё раз.';
    } finally {
      requestButton.disabled = false;
    }
  });
}

for (const map of document.querySelectorAll('[data-scenario-map]')) {
  const options = map.querySelector('.scenario-options');
  const buttons = [...options.querySelectorAll('button')];
  const panels = [...map.querySelectorAll('[data-scenario]')];

  function showScenario(button) {
    const panelId = button.getAttribute('aria-controls');
    for (const option of buttons) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    for (const panel of panels) {
      panel.hidden = panel.id !== panelId;
    }
  }

  options.dataset.ready = '';
  map.dataset.ready = '';
  showScenario(buttons[0]);

  for (const button of buttons) {
    button.addEventListener('click', () => showScenario(button));
  }
}

for (const catalog of document.querySelectorAll('[data-catalog]')) {
  const bar = catalog.querySelector('.filter-bar');
  const buttons = [...bar.querySelectorAll('[data-filter]')];
  const items = [...catalog.querySelectorAll('[data-category]')];
  const count = catalog.querySelector('[data-catalog-count]');

  bar.dataset.ready = '';

  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const filter of buttons) {
        filter.setAttribute('aria-pressed', String(filter === button));
      }

      let visible = 0;
      for (const item of items) {
        item.hidden = button.dataset.filter !== '' && button.dataset.filter !== item.dataset.category;
        visible += Number(!item.hidden);
      }
      count.textContent = String(visible);
    });
  }
}
