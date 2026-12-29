const IMAGE_URL = 'img/image.jpg';
const CAPTION_URL = 'img/image.json';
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

// Show the title and photo credit for the current image, or nothing if they can't be
// loaded, so an image never keeps the previous one's credit.
async function updateCaption(version) {
    let caption = {};
    try {
        const response = await fetch(`${CAPTION_URL}?t=${version}`);
        if (response.ok) {
            caption = await response.json();
        }
    } catch (error) {
        console.warn('Could not load the image caption', error);
    }

    document.getElementById('caption-title').textContent = caption.title || '';
    document.getElementById('caption-copyright').textContent = caption.copyright || '';
}

// The page can stay open for days, so check for a new image every hour.
// The query string changes hourly to get past the browser's cached copy.
function updateBackground() {
    const version = Math.floor(Date.now() / HOUR);
    const url = `${IMAGE_URL}?t=${version}`;
    const image = new Image();

    // only swap once loaded, so a failed download keeps the current image
    image.onload = () => {
        document.getElementById('background').style.backgroundImage = `url('${url}')`;
        updateCaption(version);
        setTimeout(updateBackground, HOUR);
    };
    image.onerror = () => setTimeout(updateBackground, MINUTE);
    image.src = url;
}

updateClock();
setInterval(updateClock, 1000);
updateBackground();
