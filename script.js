document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('todo-form');
    const timeInput = document.getElementById('todo-time');
    const input = document.getElementById('todo-input');
    const recordBtn = document.getElementById('record-btn');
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

    // Variabile pentru înregistrarea vocală
    let mediaRecorder = null;
    let audioChunks = [];
    let currentRecordedAudio = null; // Stochează înregistrarea curentă (Base64) înainte de Add
    let isRecording = false;

    // 1. Un singur AudioContext global pentru clopoțel
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const sharedAudioCtx = AudioCtx ? new AudioCtx() : null;

    function unlockAudioOnMobile() {
        if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
            sharedAudioCtx.resume();
        }
    }

    document.addEventListener('click', unlockAudioOnMobile, { once: true });
    document.addEventListener('touchstart', unlockAudioOnMobile, { once: true });

    // Logica butonului de microfon (Apasă pentru Start, apasă din nou pentru Stop)
    recordBtn.addEventListener('click', async () => {
        unlockAudioOnMobile();

        if (!isRecording) {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                mediaRecorder = new MediaRecorder(stream);
                audioChunks = [];

                mediaRecorder.ondataavailable = (event) => {
                    if (event.data.size > 0) {
                        audioChunks.push(event.data);
                    }
                };

                mediaRecorder.onstop = () => {
                    const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                    const reader = new FileReader();
                    reader.readAsDataURL(audioBlob);
                    reader.onloadend = () => {
                        currentRecordedAudio = reader.result; // Audio salvat ca text Base64
                        recordBtn.textContent = '✅';
                        recordBtn.title = 'Mesaj vocal pregătit! Apasă Add.';
                    };
                    // Oprește microfonul ca să dispară iconița roșie din bara telefonului
                    stream.getTracks().forEach(track => track.stop());
                };

                mediaRecorder.start();
                isRecording = true;
                recordBtn.classList.add('recording');
                recordBtn.textContent = '⏹️';
            } catch (err) {
                alert('Nu s-a putut accesa microfonul. Verifică permisiunile browserului.');
                console.error(err);
            }
        } else {
            // Oprește înregistrarea
            if (mediaRecorder && mediaRecorder.state !== 'inactive') {
                mediaRecorder.stop();
            }
            isRecording = false;
            recordBtn.classList.remove('recording');
        }
    });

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

    // Redă clopoțelul + mesajul vocal înregistrat (dacă există)
    function triggerAlarm(audioBase64) {
        playChime();

        if (audioBase64) {
            setTimeout(() => {
                const recordedVoice = new Audio(audioBase64);
                recordedVoice.volume = 1.0;
                recordedVoice.play().catch(err => console.log('Eroare redare voce:', err));
            }, 900); // Pornește vocea înregistrată la 0.9s după clopoțel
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
        unlockAudioOnMobile();

        // Dacă ai uitat să oprești microfonul înainte de Add, îl oprim automat
        if (isRecording && mediaRecorder) {
            mediaRecorder.stop();
            isRecording = false;
            recordBtn.classList.remove('recording');
        }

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
                audio: currentRecordedAudio, // Atașează vocea înregistrată (sau null)
                notified: !isManualTime
            };

            saveTask(taskObj);
            setActiveSectorUI(correctSector);
            renderAll();

            // Resetează formularul, starea microfonului și pune cursorul înapoi în input
            form.reset();
            input.value = '';
            timeInput.value = '';
            currentRecordedAudio = null;
            recordBtn.textContent = '🎤';
            recordBtn.title = 'Înregistrează mesaj vocal';
            input.focus();
        }
    });

    // Verifică la fiecare 5 secunde dacă a sosit ora vreunei sarcini
    setInterval(() => {
        const currentTime = getCurrentTimeStr();
        let tasks = JSON.parse(localStorage.getItem('tasks_by_sector')) || [];
        let updated = false;

        tasks.forEach(task => {
            if (!task.notified && task.time === currentTime) {
                triggerAlarm(task.audio);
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

            const actionsDiv = document.createElement('div');
            actionsDiv.style.display = 'flex';
            actionsDiv.style.alignItems = 'center';

            // Dacă task-ul are mesaj vocal înregistrat, afișează un mic buton ▶ pentru reascultare
            if (taskObj.audio) {
                const playBtn = document.createElement('button');
                playBtn.type = 'button';
                playBtn.className = 'play-voice-btn';
                playBtn.textContent = '▶';
playBtn.title = 'Ascultă mesajul vocal';
playBtn.addEventListener('click', () => {
const audio = new Audio(taskObj.audio);
audio.play();
});
actionsDiv.appendChild(playBtn);
}
const deleteBtn = document.createElement('button');
deleteBtn.textContent = 'Delete';
deleteBtn.addEventListener('click', () => {
deleteTask(taskObj.id);
renderAll();
});
actionsDiv.appendChild(deleteBtn);
li.appendChild(contentSpan);
li.appendChild(actionsDiv);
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
const voiceIcon = t.audio ? ' 🎙️' : '';
noteLi.innerHTML = `— <span class="note-time">${t.time}</span> „${t.text}”${voiceIcon}`;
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