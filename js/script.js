function updateTime() {
    const now = new Date();

    var hours = now.getHours();
    // if pm, set hours to 12 hour clock
    if (hours > 12) {
        hours = hours - 12;
    }
    // if midnight, set hours to 12
    if (hours == 0) {
        hours = 12;
    }
    hours = hours.toString();

    var minutes = now.getMinutes().toString().padStart(2, '0');

    document.getElementById('clock').textContent = `${hours}:${minutes}`;
}

setInterval(updateTime, 1000);
