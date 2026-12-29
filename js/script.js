const IMAGE_URL = "img/image.jpg";
const INFO_URL = "img/image.json";
const CONFIG_URL = "config.json";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

// the WMO weather codes that Open-Meteo uses
const CONDITIONS = {
  0: "Clear",
  1: "Mostly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Freezing fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  56: "Freezing drizzle",
  57: "Freezing drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  66: "Freezing rain",
  67: "Freezing rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Light showers",
  81: "Showers",
  82: "Heavy showers",
  85: "Snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorms",
  96: "Thunderstorms with hail",
  99: "Thunderstorms with hail",
};

function updateTime() {
  const now = new Date();

  // 12-hour clock, where both midnight and noon are 12
  const hours = now.getHours() % 12 || 12;
  const minutes = now.getMinutes().toString().padStart(2, "0");

  document.getElementById("clock").textContent = `${hours}:${minutes}`;
}

// Drift all the text together to avoid screen burn-in. They move a few
// pixels when the minute changes. The two periods (in minutes) share no factors, so
// they cover the whole area instead of repeating one short path.
function updatePosition() {
  const clock = document.getElementById("clock");
  const minute = Math.floor(Date.now() / MINUTE);

  // on narrow phones, don't drift past the edge of the screen
  const maxX = Math.min(
    window.innerWidth * 0.05,
    (window.innerWidth - clock.offsetWidth) / 2,
  );
  const maxY = window.innerHeight * 0.1;
  const x = maxX * Math.sin((2 * Math.PI * minute) / 97);
  const y = maxY * Math.sin((2 * Math.PI * minute) / 131);

  const transform = `translate(${x}px, ${y}px)`;
  for (const id of ["clock", "caption", "weather"]) {
    document.getElementById(id).style.transform = transform;
  }
}

function updateClock() {
  updateTime();
  updatePosition();
}

// Get the current image's version, title and photo credit. The query string changes
// hourly to get past the browser's cached copy.
async function loadInfo(hour) {
  try {
    const response = await fetch(`${INFO_URL}?t=${hour}`, {
      signal: AbortSignal.timeout(MINUTE),
    });
    if (response.ok) {
      return (await response.json()) || {};
    }
  } catch (error) {
    console.warn("Could not load the image info", error);
  }
  return {};
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = resolve;
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });
}

let currentVersion = null;

// The page can stay open for days, so check for a new image every hour, but only
// download it if it changed.
async function updateBackground() {
  let delay = HOUR;
  try {
    const hour = Math.floor(Date.now() / HOUR);
    const info = await loadInfo(hour);
    // without a version, download the image every hour to be safe
    const version = info.version || hour;

    if (version !== currentVersion) {
      // only swap once loaded, so a failed download keeps the current image
      const url = `${IMAGE_URL}?v=${version}`;
      await loadImage(url);
      document.getElementById("background").style.backgroundImage =
        `url('${url}')`;
      currentVersion = version;

      // blank if there's no info, so an image never keeps the previous one's credit
      document.getElementById("caption-title").textContent = info.title || "";
      document.getElementById("caption-copyright").textContent =
        info.copyright || "";
    }
  } catch (error) {
    console.warn("Could not update the image", error);
    delay = MINUTE;
  }
  setTimeout(updateBackground, delay);
}

async function fetchJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(MINUTE) });
  if (!response.ok) {
    throw new Error(`${response.status} response from ${url}`);
  }
  return response.json();
}

function showWeather({ current, daily }) {
  const degrees = (value) => `${Math.round(value)}°`;
  const condition = (code) => CONDITIONS[code] || "";
  const highLow = (day) =>
    `${degrees(daily.temperature_2m_max[day])} / ${degrees(daily.temperature_2m_min[day])}`;

  document.getElementById("weather-now").textContent =
    `${degrees(current.temperature_2m)} ${condition(current.weather_code)}`;
  document.getElementById("weather-today").textContent = `Today ${highLow(0)}`;

  // one row for each day after today
  const cells = daily.time.slice(1).flatMap((date, index) => {
    // without a time, the date would be read as UTC and could show the wrong day
    const weekday = new Date(`${date}T00:00`).toLocaleDateString("en-US", {
      weekday: "short",
    });
    const day = index + 1;
    return [weekday, condition(daily.weather_code[day]), highLow(day)];
  });
  document.getElementById("weather-forecast").replaceChildren(
    ...cells.map((text) => {
      const cell = document.createElement("span");
      cell.textContent = text;
      return cell;
    }),
  );
}

let weatherTime = 0;

// Show the weather for the location in config.json, or nothing if there isn't one.
async function updateWeather() {
  const weather = document.getElementById("weather");
  try {
    const config = await fetchJson(CONFIG_URL);
    const query = new URLSearchParams({
      latitude: config.latitude,
      longitude: config.longitude,
      temperature_unit: config.temperatureUnit || "fahrenheit",
      current: "temperature_2m,weather_code",
      daily: "weather_code,temperature_2m_max,temperature_2m_min",
      timezone: "auto",
      forecast_days: 4,
    });
    showWeather(await fetchJson(`${WEATHER_URL}?${query}`));
    weatherTime = Date.now();
    weather.hidden = false;
  } catch (error) {
    console.warn("Could not update the weather", error);
    // keep showing the last weather for a while, but not once it's out of date
    if (Date.now() - weatherTime > 2 * HOUR) {
      weather.hidden = true;
    }
  }
  setTimeout(updateWeather, 15 * MINUTE);
}

updateClock();
setInterval(updateClock, 1000);
updateBackground();
updateWeather();
