let mediaRecorder = null;
let recordedChunks = [];
let micStream = null;
let recordTimerInterval = null;
let recordStartTime = 0;
let audioBlob = null;
let audioURL = null;

const isMobile = window.matchMedia("(max-width: 768px)").matches;

function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
}

async function startRecording() {
    try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
        alert('Microfone negado ou indisponível. Use HTTPS ou localhost.');
        return false;
    }
    recordedChunks = [];
    const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus' : 'audio/webm';
    mediaRecorder = new MediaRecorder(micStream, { mimeType: mime });
    
    mediaRecorder.ondataavailable = e => { if (e.data.size) recordedChunks.push(e.data); };
    
    mediaRecorder.onstop = () => {
        audioBlob = new Blob(recordedChunks, { type: 'audio/webm' });
        if (audioURL) URL.revokeObjectURL(audioURL);
        audioURL = URL.createObjectURL(audioBlob);
        
        const audioDesktop = document.getElementById('audioPreview');
        const audioMobile = document.getElementById('audioPreviewMobile');
        
        if (isMobile) {
            audioMobile.src = audioURL;
            audioMobile.style.display = 'block';
        } else {
            audioDesktop.src = audioURL;
            audioDesktop.style.display = 'block';
        }
        
        micStream.getTracks().forEach(t => t.stop());
        document.getElementById('btnExport').disabled = false;
    };
    
    mediaRecorder.start();
    recordStartTime = Date.now();
    
    // Inicia UI de gravação
    if (isMobile) {
        document.getElementById('btnRecMobile').style.display = 'none';
        document.getElementById('mobileRecordingActive').style.display = 'flex';
        document.getElementById('audioPreviewMobile').style.display = 'none';
        recordTimerInterval = setInterval(() => {
            document.getElementById('timerMobile').textContent = formatTime((Date.now() - recordStartTime) / 1000);
        }, 1000);
    } else {
        document.getElementById('btnRecDesktop').style.display = 'none';
        document.getElementById('recordingDesktopUI').style.display = 'flex';
        document.getElementById('audioPreview').style.display = 'none';
        recordTimerInterval = setInterval(() => {
            document.getElementById('timerDesktop').textContent = formatTime((Date.now() - recordStartTime) / 1000);
        }, 1000);
    }
    return true;
}

function stopRecording(cancel = false) {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
    }
    clearInterval(recordTimerInterval);
    
    if (cancel) {
        audioBlob = null;
        audioURL = null;
        document.getElementById('btnExport').disabled = true;
    }

    if (isMobile) {
        document.getElementById('btnRecMobile').style.display = 'flex';
        document.getElementById('mobileRecordingActive').style.display = 'none';
        if (cancel) document.getElementById('audioPreviewMobile').style.display = 'none';
    } else {
        document.getElementById('btnRecDesktop').style.display = 'flex';
        document.getElementById('recordingDesktopUI').style.display = 'none';
        if (cancel) document.getElementById('audioPreview').style.display = 'none';
    }
}

// ---- Eventos Desktop ----
if (!isMobile) {
    document.getElementById('btnRecDesktop').addEventListener('click', startRecording);
    document.getElementById('btnStopDesktop').addEventListener('click', () => stopRecording(false));
    document.getElementById('btnCancelDesktop').addEventListener('click', () => stopRecording(true));
}

// ---- Eventos Mobile (Hold to Record) ----
if (isMobile) {
    const btnMic = document.getElementById('btnRecMobile');
    let touchStartY = 0;
    
    btnMic.addEventListener('pointerdown', async (e) => {
        e.preventDefault();
        touchStartY = e.clientY;
        const started = await startRecording();
        if (started) {
            // Ouvinte para deslizar e cancelar
            btnMic.addEventListener('pointermove', handlePointerMove);
            btnMic.addEventListener('pointerup', handlePointerUp);
        }
    });

    function handlePointerMove(e) {
        // Se deslizar muito pra cima, cancela
        if (touchStartY - e.clientY > 50) {
            stopRecording(true);
            removePointerListeners();
        }
    }

    function handlePointerUp(e) {
        if (document.getElementById('mobileRecordingActive').style.display === 'flex') {
            stopRecording(false);
        }
        removePointerListeners();
    }

    function removePointerListeners() {
        btnMic.removeEventListener('pointermove', handlePointerMove);
        btnMic.removeEventListener('pointerup', handlePointerUp);
    }
}