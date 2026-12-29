const IMAGE_URL = 'img/image.jpg';
const INFO_URL = 'img/image.json';
const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

function updateTime() {
    const now = new Date();

    // 12-hour clock, where both midnight and noon are 12
    const hours = now.getHours() % 12 || 12;
    const minutes = now.getMinutes().toString().padStart(2, '0');

    document.getElementById('clock').textContent = `${hours}:${minutes}`;
}

// Drift the clock and caption together to avoid screen burn-in. They move a few
// pixels when the minute changes. The two periods (in minutes) share no factors, so
// they cover the whole area instead of repeating one short path.
function updatePosition() {
    const clock = document.getElementById('clock');
    const minute = Math.floor(Date.now() / MINUTE);

    // on narrow phones, don't drift past the edge of the screen
    const maxX = Math.min(window.innerWidth * 0.05, (window.innerWidth - clock.offsetWidth) / 2);
    const maxY = window.innerHeight * 0.1;
    const x = maxX * Math.sin((2 * Math.PI * minute) / 97);
    const y = maxY * Math.sin((2 * Math.PI * minute) / 131);

    const transform = `translate(${x}px, ${y}px)`;
    clock.style.transform = transform;
    document.getElementById('caption').style.transform = transform;
}

function updateClock() {
    updateTime();
    updatePosition();
}

// Get the current image's version, title and photo credit. The query string changes
// hourly to get past the browser's cached copy.
async function loadInfo(hour) {
    try {
        const response = await fetch(`${INFO_URL}?t=${hour}`, { signal: AbortSignal.timeout(MINUTE) });
        if (response.ok) {
            return (await response.json()) || {};
        }
    } catch (error) {
        console.warn('Could not load the image info', error);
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
            document.getElementById('background').style.backgroundImage = `url('${url}')`;
            currentVersion = version;

            // blank if there's no info, so an image never keeps the previous one's credit
            document.getElementById('caption-title').textContent = info.title || '';
            document.getElementById('caption-copyright').textContent = info.copyright || '';
        }
    } catch (error) {
        console.warn('Could not update the image', error);
        delay = MINUTE;
    }
    setTimeout(updateBackground, delay);
}

updateClock();
setInterval(updateClock, 1000);
updateBackground();
