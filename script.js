 document.addEventListener('DOMContentLoaded', function() {
  const amountInput = document.getElementById('amount');
  const fromCurrency = document.getElementById('from-currency');
  const toCurrency = document.getElementById('to-currency');
  const swapBtn = document.getElementById('swap-btn');
  const convertBtn = document.getElementById('convert-btn');
  const resultBox = document.getElementById('result-box');
  const conversionRate = document.getElementById('conversion-rate');
  const conversionResult = document.getElementById('conversion-result');
  const loading = document.getElementById('loading');
  const errorMessage = document.getElementById('error-message');
  const lastUpdated = document.getElementById('last-updated');
  const apiStatus = document.getElementById('api-status');

  const EXCHANGERATE_API_KEY = `7d0527ed02e2d3a37d8908c3`; 
  const USE_EXCHANGERATE_API = EXCHANGERATE_API_KEY.trim().length > 0;

  // Cache to reduce API calls
  const rateCache = {};
  const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  // initial conversion
  convertCurrency();

  // Event listeners
  convertBtn.addEventListener('click', convertCurrency);
  swapBtn.addEventListener('click', swapCurrencies);
  amountInput.addEventListener('input', convertCurrency);
  fromCurrency.addEventListener('change', convertCurrency);
  toCurrency.addEventListener('change', convertCurrency);

  // optional: auto refresh every 2 minutes
  setInterval(convertCurrency, 2 * 60 * 1000);

  function swapCurrencies() {
    const from = fromCurrency.value;
    const to = toCurrency.value;
    fromCurrency.value = to;
    toCurrency.value = from;
    convertCurrency();
  }

  async function convertCurrency() {
    const amount = parseFloat(amountInput.value);
    const from = fromCurrency.value;
    const to = toCurrency.value;

    if (isNaN(amount) || amount <= 0) {
      showError('Please enter a valid amount');
      return;
    }

    loading.style.display = 'block';
    errorMessage.style.display = 'none';
    resultBox.style.display = 'none';

    try {
      if (USE_EXCHANGERATE_API) {
        apiStatus.innerHTML = 'Using ExchangeRate-API (v6)';
      } else {
        apiStatus.innerHTML = 'Using exchangerate.host (no API key)';
      }

      const rate = await getExchangeRate(from, to);

      if (typeof rate !== 'number' || !isFinite(rate)) {
        throw new Error('Invalid rate returned from API');
      }

      const convertedAmount = (amount * rate).toFixed(2);
      const rateDisplay = rate.toFixed(6);

      conversionRate.textContent = `1 ${from} = ${rateDisplay} ${to}`;
      conversionResult.textContent = `${amount} ${from} = ${convertedAmount} ${to}`;
      lastUpdated.textContent = `Last updated: ${new Date().toLocaleString()}`;

      loading.style.display = 'none';
      resultBox.style.display = 'block';
    } catch (err) {
      console.error(err);
      loading.style.display = 'none';
      showError('Failed to fetch exchange rates. ' + (err.message || 'Please try again later.'));
    }
  }

  async function getExchangeRate(from, to) {
    const cacheKey = `${from}-${to}`;
    const cached = rateCache[cacheKey];
    if (cached && (Date.now() - cached.timestamp) < CACHE_DURATION) {
      return cached.rate;
    }

    let rate;

    if (USE_EXCHANGERATE_API) {
      // ExchangeRate-API v6 pair endpoint
      const url = `https://v6.exchangerate-api.com/v6/${encodeURIComponent(EXCHANGERATE_API_KEY)}/pair/${encodeURIComponent(from)}/${encodeURIComponent(to)}`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('ExchangeRate-API request failed');
      const data = await resp.json();
      if (data && (data.result === 'success' || data.result === 'success' ) && typeof data.conversion_rate === 'number') {
        rate = data.conversion_rate;
      } else if (data && data.rates && typeof data.rates[to] === 'number') {
        rate = data.rates[to];
      } else {
        throw new Error('Unexpected response from ExchangeRate-API');
      }
    } else {
      // Fallback: exchangerate.host
      const url = `https://api.exchangerate.host/convert?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&amount=1`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('exchangerate.host request failed');
      const data = await resp.json();
      if (data && data.info && typeof data.info.rate === 'number') {
        rate = data.info.rate;
      } else if (data && typeof data.result === 'number') {
        // if convert returned result for amount=1
        rate = Number(data.result);
      } else {
        // as a last resort call latest endpoint
        const latestUrl = `https://api.exchangerate.host/latest?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`;
        const r2 = await fetch(latestUrl);
        if (!r2.ok) throw new Error('exchangerate.host latest request failed');
        const d2 = await r2.json();
        if (d2 && d2.rates && typeof d2.rates[to] === 'number') {
          rate = d2.rates[to];
        } else {
          throw new Error('Unexpected exchangerate.host response');
        }
      }
    }

    rateCache[cacheKey] = { rate, timestamp: Date.now() };
    return rate;
  }

  function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
    resultBox.style.display = 'none';
  }
});