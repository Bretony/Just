document.addEventListener('DOMContentLoaded', () => {
    // --- CONFIGURARE SUPABASE & WEB PUSH ---
    const SUPABASE_URL = 'https://uytyjmkuccnqpaqqhinu.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_3EdYscZACKWFMvppOF-HHA_Ar01wZ0w';
    const VAPID_PUBLIC_KEY = 'BOYrHO8aqmS-FUesmRiXrS_Ys52v5-TsZkEKvi2w7nG1hwz33sco7FvBelQT-c1z9nMbCHr63QFInZHLj8OK7mA';

    const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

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

    let allTasksCache = [];
    let mediaRecorder = null;
    let audioChunks = [];
    let currentRecordedAudio = null;
    let isRecording = false;

    // 1. AudioContext global pentru clopoțel
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const sharedAudioCtx = AudioCtx ? new AudioCtx() : null;

    function unlockAudioOnMobile() {
        if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
            sharedAudioCtx.resume();
        }
    }

    // Conversie cheie VAPID pentru Web Push
    function urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    }

    // Abonează telefonul / browserul la notificări Push în Supabase
    async function subscribeToPushNotifications() {
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;

        try {
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') return;

            const registration = await navigator.serviceWorker.ready;
            let subscription = await registration.pushManager.getSubscription();

            if (!subscription) {
                subscription = await registration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
                });
            }

            // Salvează abonamentul în push_subscriptions dacă nu există deja
            const subJson = subscription.toJSON();
            const { data: existing } = await supabaseClient
                .from('push_subscriptions')
                .select('id')
                .eq('utilizator', 'just_todo_user')
                .contains('subscription', { endpoint: subJson.endpoint });

            if (!existing || existing.length === 0) {
                await supabaseClient.from('push_subscriptions').insert({
                    utilizator: 'just_todo_user',
                    subscription: subJson
                });
            }
        } catch (err) {
            console.log('Push subscription info:', err);
        }
    }

    // Activează sunetul și cere permisiunea Push la prima atingere a ecranului
    document.addEventListener('click', () => {
        unlockAudioOnMobile();
        subscribeToPushNotifications();
    }, { once: true });

    // Logica butonului de microfon
    recordBtn.addEventListener('click', async () => {
        unlockAudioOnMobile();

        if (!isRecording) {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                mediaRecorder = new MediaRecorder(stream);
                audioChunks = [];

                mediaRecorder.ondataavailable = (event) => {
                    if (event.data.size > 0) audioChunks.push(event.data);
                };

                mediaRecorder.onstop = () => {
                    const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                    const reader = new FileReader();
                    reader.readAsDataURL(audioBlob);
                    reader.onloadend = () => {
                        currentRecordedAudio = reader.result;
                        recordBtn.textContent = '✅';
                        recordBtn.title = 'Mesaj vocal pregătit! Apasă Add.';
                    };
                    stream.getTracks().forEach(track => track.stop());
                };

                mediaRecorder.start();
                isRecording = true;
                recordBtn.classList.add('recording');
                recordBtn.textContent = '⏹️';
            } catch (err) {
                alert('Nu s-a putut accesa microfonul. Verifică permisiunile browserului.');
            }
        } else {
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
        if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume();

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

    function triggerAlarm(audioBase64) {
        playChime();
        if (audioBase64) {
            setTimeout(() => {
                const recordedVoice = new Audio(audioBase64);
                recordedVoice.volume = 1.0;
                recordedVoice.play().catch(err => console.log('Eroare redare voce:', err));
            }, 900);
        }
    }

    function getCurrentTimeStr() {
        const now = new Date();
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        return `${hours}:${minutes}`;
    }

    function getSectorByTime(timeStr) {
        const hour = parseInt(timeStr.split(':')[0], 10);
        if (hour >= 6 && hour < 12) return '1';
        if (hour >= 12 && hour < 18) return '2';
        if (hour >= 18 && hour < 24) return '3';
        return '4';
    }

    let activeSector = getSectorByTime(getCurrentTimeStr());
    setActiveSectorUI(activeSector);

    // Încarcă datele inițiale din Supabase
    fetchTasksFromSupabase();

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

    // Încarcă sarcinile din Supabase și verifică dacă aplicația a fost deschisă dintr-o notificare Push
    async function fetchTasksFromSupabase() {
        const { data, error } = await supabaseClient
            .from('just_todo_tasks')
            .select('*')
            .order('task_time', { ascending: true });

        if (!error && data) {
            allTasksCache = data;
            renderAll();

            // Dacă ai deschis aplicația apăsând pe notificarea Push (?playTask=ID), redă vocea!
            const urlParams = new URLSearchParams(window.location.search);
            const playTaskId = urlParams.get('playTask');
            if (playTaskId) {
                const targetTask = allTasksCache.find(t => String(t.id) === String(playTaskId));
                if (targetTask) {
                    setActiveSectorUI(targetTask.sector);
                    renderAll();
                    if (targetTask.audio_data) {
                        triggerAlarm(targetTask.audio_data);
                    }
                }
                window.history.replaceState({}, document.title, window.location.pathname);
            }
        }
    }

    // Adăugare task / reminder nou în Supabase
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        unlockAudioOnMobile();
        subscribeToPushNotifications();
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
            const newTask = {
                text: taskText,
                task_time: finalTime,
                sector: correctSector,
                audio_data: currentRecordedAudio,
                notified: !isManualTime
            };
            // Resetează formularul imediat
            form.reset();
            input.value = '';
            timeInput.value = '';
            currentRecordedAudio = null;
            recordBtn.textContent = '🎤';
            recordBtn.title = 'Înregistrează mesaj vocal';
            input.focus();
            // Salvează în Supabase
            const { data, error } = await supabaseClient
                .from('just_todo_tasks')
                .insert([newTask])
                .select();
            if (!error && data && data.length > 0) {
                allTasksCache.push(data[0]);
                setActiveSectorUI(correctSector);
                renderAll();
            }
        }
    });
    // Dacă aplicația este deschisă pe ecran, verifică și local din 5 în 5 secunde
    setInterval(async () => {
        const currentTime = getCurrentTimeStr();
        for (let task of allTasksCache) {
            if (!task.notified && task.task_time === currentTime) {
                triggerAlarm(task.audio_data);
                task.notified = true;
                await supabaseClient
                    .from('just_todo_tasks')
                    .update({ notified: true })
                    .eq('id', task.id);
            }
        }
    }, 5000);
    function renderAll() {
        const filtered = allTasksCache
            .filter(t => t.sector === activeSector)
            .sort((a, b) => a.task_time.localeCompare(b.task_time));
        // 1. Lista principală din consolă (text tăiat elegant cu "...")
        list.innerHTML = '';
        filtered.forEach(taskObj => {
            const li = document.createElement('li');
            const contentSpan = document.createElement('span');
            contentSpan.className = 'task-text-truncate';
            contentSpan.innerHTML = `<span class="task-time">${taskObj.task_time}</span> ${ taskObj.text }`;
            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'task-actions';
            if (taskObj.audio_data) {
                const playBtn = document.createElement('button');
                playBtn.type = 'button';
                playBtn.className = 'play-voice-btn';
                playBtn.textContent = '▶';
                playBtn.title = 'Ascultă mesajul vocal';
                playBtn.addEventListener('click', () => {
                    const audio = new Audio(taskObj.audio_data);
                    audio.play();
                });
                actionsDiv.appendChild(playBtn);
            }
            const deleteBtn = document.createElement('button');
            deleteBtn.type = 'button';
            deleteBtn.className = 'delete-btn';
            deleteBtn.textContent = 'Delete';
            deleteBtn.addEventListener('click', async () => {
                allTasksCache = allTasksCache.filter(t => t.id !== taskObj.id);
                renderAll();
                await supabaseClient
                    .from('just_todo_tasks')
                    .delete()
                    .eq('id', taskObj.id);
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
                const voiceIcon = t.audio_data ? ' 🎙️' : '';
                noteLi.innerHTML = `— <span class="note-time">${t.task_time}</span> „${ t.text }”${ voiceIcon }`;
                sectorMessages.appendChild(noteLi);
            });
        }
    }
});