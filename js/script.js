const IMAGE_URL = 'img/image.jpg';
const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

function updateTime() {
    const now = new Date();

    // 12-hour clock, where both midnight and noon are 12
    const hours = now.getHours() % 12 || 12;
    const minutes = now.getMinutes().toString().padStart(2, '0');

    document.getElementById('clock').textContent = `${hours}:${minutes}`;
}

// The page can stay open for days, so check for a new image every hour.
// The query string changes hourly to get past the browser's cached copy.
function updateBackground() {
    const url = `${IMAGE_URL}?t=${Math.floor(Date.now() / HOUR)}`;
    const image = new Image();

    // only swap once loaded, so a failed download keeps the current image
    image.onload = () => {
        document.getElementById('background').style.backgroundImage = `url('${url}')`;
        setTimeout(updateBackground, HOUR);
    };
    image.onerror = () => setTimeout(updateBackground, MINUTE);
    image.src = url;
}

updateTime();
setInterval(updateTime, 1000);
updateBackground();
