function updateTime() {
    const now = new Date();
    // const hours = now.getHours().toString().padStart(2, '0');
    const hours = now.getHours().toString();
    const minutes = now.getMinutes().toString().padStart(2, '0');
    // const seconds = now.getSeconds().toString().padStart(2, '0');
    // document.getElementById('clock').textContent = `${hours}:${minutes}:${seconds}`;
    // const ampm = hours >= 12 ? 'pm' : 'am';
    document.getElementById('clock').textContent = `${hours}:${minutes}`;
}

setInterval(updateTime, 1000);
