document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('todo-form');
    const timeInput = document.getElementById('todo-time');
    const input = document.getElementById('todo-input');
    const list = document.getElementById('todo-list');
    const sectors = document.querySelectorAll('.sector');
    const sectorTitle = document.getElementById('sector-title');
    const sectorMessages = document.getElementById('sector-messages');

    // Varianta 2: Pornind de la mijloc sus, în sensul acelor de ceasornic
    const sectorConfig = {
        '1': { label: 'Dimineață (06:00 - 12:00)' },     // Dreapta-Sus
        '2': { label: 'După-amiază (12:00 - 18:00)' },  // Dreapta-Jos
        '3': { label: 'Seară (18:00 - 24:00)' },        // Stânga-Jos
        '4': { label: 'Noapte (00:00 - 06:00)' }        // Stânga-Sus
    };

    // 1. Un singur AudioContext global pentru clopoțel
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const sharedAudioCtx = AudioCtx ? new AudioCtx() : null;

    function unlockAudioOnMobile() {
        if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
            sharedAudioCtx.resume();
        }
    }

    // Deblochează audio la prima atingere oriunde pe ecranul telefonului
    document.addEventListener('click', unlockAudioOnMobile, { once: true });
    document.addEventListener('touchstart', unlockAudioOnMobile, { once: true });

    // Clopoțel puternic pe 2 note
    function playChime() {
        if (!sharedAudioCtx) return;
        if (sharedAudioCtx.state === 'suspended') {
            sharedAudioCtx.resume();
        }

        const now = sharedAudioCtx.currentTime;

        function ringNote(freq, startTime, duration) {
            const oscMain = sharedAudioCtx.createOscillator();
            const gainMain = sharedAudioCtx.createGain();
            oscMain.type = 'triangle';
            oscMain.frequency.setValueAtTime(freq, startTime);

            gainMain.gain.setValueAtTime(1.0, startTime);
            gainMain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

            oscMain.connect(gainMain);
            gainMain.connect(sharedAudioCtx.destination);
            oscMain.start(startTime);
            oscMain.stop(startTime + duration);

            const oscOver = sharedAudioCtx.createOscillator();
            const gainOver = sharedAudioCtx.createGain();
            oscOver.type = 'sine';
            oscOver.frequency.setValueAtTime(freq * 2, startTime);

            gainOver.gain.setValueAtTime(0.45, startTime);
            gainOver.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.7);

            oscOver.connect(gainOver);
            gainOver.connect(sharedAudioCtx.destination);
            oscOver.start(startTime);
            oscOver.stop(startTime + duration * 0.7);
        }

        ringNote(659.25, now, 0.9);
        ringNote(880.00, now + 0.28, 1.3);
    }

    // Sună clopoțelul și pornește vocea imediat
    function speakReminder(text) {
        playChime();

        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            window.speechSynthesis.resume();

            const utterance = new SpeechSynthesisUtterance(`. . . ${text}`);
            utterance.lang = 'ro-RO';
            utterance.volume = 1.0;
            utterance.rate = 0.95;
            utterance.pitch = 1.05;
            window.speechSynthesis.speak(utterance);
        }
    }

    // Obține ora exactă curentă în format HH:MM
    function getCurrentTimeStr() {
        const now = new Date();
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        return `${hours}:${minutes}`;
    }

    // Repartizează automat ora în cadranul corect
    function getSectorByTime(timeStr) {
        const hour = parseInt(timeStr.split(':')[0], 10);
        if (hour >= 6 && hour < 12) return '1';
        if (hour >= 12 && hour < 18) return '2';
        if (hour >= 18 && hour < 24) return '3';
        return '4';
    }

    // La deschiderea paginii, selectează automat sectorul orei curente
    let activeSector = getSectorByTime(getCurrentTimeStr());
    setActiveSectorUI(activeSector);
    renderAll();

    function setActiveSectorUI(sectorId) {
        activeSector = sectorId;
        sectors.forEach(s => {
            s.classList.toggle('active', s.dataset.sector === sectorId);
        });
    }

    // Click pe oricare dintre cele 4 sectoare ale cercului
    sectors.forEach(btn => {
        btn.addEventListener('click', () => {
            unlockAudioOnMobile();
            setActiveSectorUI(btn.dataset.sector);
            renderAll();
        });
    });

    // Adăugare task / reminder nou
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        unlockAudioOnMobile(); // Apelul pus exact aici!

        const taskText = input.value.trim();

        if (taskText !== '') {
            const isManualTime = timeInput.value !== '';
            const finalTime = isManualTime ? timeInput.value : getCurrentTimeStr();
            const correctSector = getSectorByTime(finalTime);

            const taskObj = {
                id: Date.now(),
                text: taskText,
                time: finalTime,
                sector: correctSector,
                notified: !isManualTime
            };

            saveTask(taskObj);
            setActiveSectorUI(correctSector);
            renderAll();

            // Deblochează motorul vocal și confirmă auditiv salvarea
            if (isManualTime && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
                const confirmVoice = new SpeechSynthesisUtterance('Salvat');
                confirmVoice.lang = 'ro-RO';
                confirmVoice.volume = 1.0;
                window.speechSynthesis.speak(confirmVoice);
            }

            input.value = '';
            timeInput.value = '';
        }
    });

    // Verifică la fiecare 5 secunde dacă a sosit ora vreunei sarcini
    setInterval(() => {
        if ('speechSynthesis' in window) {
            window.speechSynthesis.resume();
        }

        const currentTime = getCurrentTimeStr();
        let tasks = JSON.parse(localStorage.getItem('tasks_by_sector')) || [];
        let updated = false;

        tasks.forEach(task => {
            if (!task.notified && task.time === currentTime) {
                speakReminder(`Atenție! Este ora ${task.time}. Aveți sarcina: ${task.text}`);
                task.notified = true;
                updated = true;
            }
        });

        if (updated) {
            localStorage.setItem('tasks_by_sector', JSON.stringify(tasks));
        }
    }, 5000);

    function renderAll() {
        const tasks = JSON.parse(localStorage.getItem('tasks_by_sector')) || [];

        const filtered = tasks
            .filter(t => t.sector === activeSector)
            .sort((a, b) => a.time.localeCompare(b.time));

        // 1. Lista principală din consolă
        list.innerHTML = '';
        filtered.forEach(taskObj => {
            const li = document.createElement('li');

            const contentSpan = document.createElement('span');
            contentSpan.innerHTML = `<span class="task-time">${taskObj.time}</span> ${taskObj.text}`;

            const deleteBtn = document.createElement('button');
            deleteBtn.textContent = 'Delete';
            deleteBtn.addEventListener('click', () => {
                deleteTask(taskObj.id);
                renderAll();
            });

            li.appendChild(contentSpan);
            li.appendChild(deleteBtn);
            list.appendChild(li);
        });

        // 2. Notițele cursive fără chenar de sub cerc
        sectorTitle.textContent = sectorConfig[activeSector].label;
        sectorMessages.innerHTML = '';

        if (filtered.length === 0) {
            const emptyLi = document.createElement('li');
            emptyLi.textContent = '— Niciun mesaj notat pentru acest interval.';
            sectorMessages.appendChild(emptyLi);
        } else {
            filtered.forEach(t => {
                const noteLi = document.createElement('li');
                noteLi.innerHTML = `— <span class="note-time">${t.time}</span> „${t.text}”`;
                sectorMessages.appendChild(noteLi);
            });
        }
    }

    function saveTask(taskObj) {
        const tasks = JSON.parse(localStorage.getItem('tasks_by_sector')) || [];
        tasks.push(taskObj);
        localStorage.setItem('tasks_by_sector', JSON.stringify(tasks));
    }

    function deleteTask(id) {
        let tasks = JSON.parse(localStorage.getItem('tasks_by_sector')) || [];
        tasks = tasks.filter(task => task.id !== id);
        localStorage.setItem('tasks_by_sector', JSON.stringify(tasks));
    }
});
