(() => {
  const input = document.getElementById('city-input');
  const btn = document.getElementById('get-weather');
  const statusEl = document.getElementById('status');
  const results = document.getElementById('results');
  const tempEl = document.getElementById('temp');
  const humidityEl = document.getElementById('humidity');
  const rainEl = document.getElementById('rain');
  const adviceEl = document.getElementById('advice');

  function setStatus(msg, isError = false) {
    statusEl.textContent = msg || '';
    statusEl.style.color = isError ? '#7f1d1d' : '#0b1020';
  }

  function setLoading(loading) {
    btn.disabled = loading;
    btn.textContent = loading ? 'Loading?' : 'Get Weather';
  }

  function hourKey(date) {
    // Returns 'YYYY-MM-DDTHH:00' in local timezone matching Open-Meteo timezone=auto
    const pad = (n) => String(n).padStart(2, '0');
    const y = date.getFullYear();
    const m = pad(date.getMonth() + 1);
    const d = pad(date.getDate());
    const h = pad(date.getHours());
    return `${y}-${m}-${d}T${h}:00`;
  }

  function hindiAdvice(tempC, humidityPct, rainPct) {
    const month = new Date().getMonth() + 1; // 1-12
    let lines = [];

    if (tempC >= 35) {
      lines.push('???? ????? ?? ? ???? ?????? ???? ?? ??? ?? ?????');
    } else if (tempC >= 28) {
      lines.push('????? ?? ? ????? ????? ????? ?? ???? ?????');
    } else if (tempC <= 10) {
      lines.push('???? ??? ?? ? ??? ????? ?? ???? ??????');
    } else if (tempC <= 18) {
      lines.push('????? ??? ? ????? ????? ??? ?????');
    } else {
      lines.push('???? ??????? ? ????? ?? ??? ?????? ????');
    }

    if (rainPct >= 60) {
      lines.push('????? ?? ??????? ???? ?? ? ????/?????? ???? ? ??????');
    } else if (rainPct >= 30) {
      lines.push('????? ????? ?? ???? ?? ? ??????? ?????');
    }

    if (humidityPct >= 70 && tempC >= 28) {
      lines.push('??? ?????? ? ????? ?? ???? ?? ???? ??, ?????????? ?????');
    }

    // Season hint by month (approx for India)
    if (month >= 6 && month <= 9) {
      lines.push('?????? ?? ??? ? ????? ?? ?????? ?????');
    } else if (month >= 10 && month <= 11) {
      lines.push('?????-?????? ? ???? ??? ??? ??, ?????-????? ?? ???? ?????');
    } else if (month >= 12 || month <= 2) {
      lines.push('???????? ? ????-??? ??? ????? ???? ??????');
    } else if (month >= 3 && month <= 5) {
      lines.push('????? ?? ?????? ? ??? ?? ???? ?? ????? ???? ?????');
    }

    lines.push('?? ?? ??????!');
    return lines.join(' ');
  }

  async function geocodeCity(name) {
    const q = encodeURIComponent(name.trim());
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${q}&count=1&language=hi&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to geocode');
    const data = await res.json();
    if (!data || !data.results || !data.results.length) throw new Error('City not found');
    const g = data.results[0];
    return { lat: g.latitude, lon: g.longitude, label: `${g.name}${g.admin1 ? ', ' + g.admin1 : ''}${g.country ? ', ' + g.country : ''}` };
  }

  async function fetchWeather(lat, lon) {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      hourly: 'temperature_2m,relative_humidity_2m,precipitation_probability',
      timezone: 'auto',
      forecast_days: '1'
    });
    const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch weather');
    return res.json();
  }

  function extractCurrentHourly(weather) {
    const times = weather?.hourly?.time || [];
    const temp = weather?.hourly?.temperature_2m || [];
    const hum = weather?.hourly?.relative_humidity_2m || [];
    const rain = weather?.hourly?.precipitation_probability || [];
    const key = hourKey(new Date());
    const idx = times.indexOf(key);
    const i = idx >= 0 ? idx : 0;
    return {
      temperatureC: typeof temp[i] === 'number' ? temp[i] : null,
      humidityPct: typeof hum[i] === 'number' ? hum[i] : null,
      rainPct: typeof rain[i] === 'number' ? rain[i] : null,
      time: times[i] || key
    };
  }

  async function handleGetWeather() {
    const city = input.value.trim();
    if (!city) {
      setStatus('Please enter a city name.', true);
      return;
    }

    setStatus(`Searching weather for ?${city}??`);
    setLoading(true);
    results.hidden = true;

    try {
      const { lat, lon, label } = await geocodeCity(city);
      setStatus(`Location: ${label}`);

      const weather = await fetchWeather(lat, lon);
      const cur = extractCurrentHourly(weather);

      if (cur.temperatureC == null) throw new Error('No temperature data');

      tempEl.textContent = Math.round(cur.temperatureC);
      humidityEl.textContent = cur.humidityPct != null ? Math.round(cur.humidityPct) : '--';
      rainEl.textContent = cur.rainPct != null ? Math.round(cur.rainPct) : '--';

      const advice = hindiAdvice(
        cur.temperatureC,
        cur.humidityPct ?? 50,
        cur.rainPct ?? 0
      );
      adviceEl.textContent = advice;

      results.hidden = false;
      setStatus(`Updated at ${new Date().toLocaleTimeString()}`);
    } catch (err) {
      console.error(err);
      setStatus('Could not fetch weather. Please try another city.', true);
    } finally {
      setLoading(false);
    }
  }

  btn.addEventListener('click', handleGetWeather);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      handleGetWeather();
    }
  });

  // Prefill a sensible example for demo
  input.value = 'Varanasi';
})();
