const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const cx = W / 2, cy = H / 2;
const BASE_R = 240;

let photo = null;
let audioCtx = null;
let analyser = null;
let sourceNode = null;
let freqData = null;
let rafId = null;
let currentVolume = 0;

function setPhoto(img) {
    photo = img;
    if (!rafId) drawFrame(null);
}

function ensureAudioCtx() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;
        freqData = new Uint8Array(analyser.frequencyBinCount);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

function drawFrame(audioData) {
    ctx.fillStyle = document.getElementById('bgColor').value;
    ctx.fillRect(0, 0, W, H);

    let targetVol = 0;
    if (audioData) {
        let sum = 0;
        const start = Math.floor(audioData.length * 0.1);
        const end = Math.floor(audioData.length * 0.6);
        for (let i = start; i < end; i++) sum += audioData[i];
        targetVol = (sum / (end - start)) / 255;
    }

    // Suaviza o movimento. Se targetVol for 0, o volume atual desce até 0 e para.
    currentVolume += (targetVol - currentVolume) * 0.2;

    // Desenha as 3 ondas. Se o volume for 0, a deformação também é 0.
    drawWave(currentVolume * 1.2, BASE_R + 80, 0.15);
    drawWave(currentVolume * 1.0, BASE_R + 45, 0.25);
    drawWave(currentVolume * 0.8, BASE_R + 15, 0.40);

    // Foto
    if (photo) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, BASE_R, 0, Math.PI * 2);
        ctx.clip();
        const ar = photo.width / photo.height;
        let dw = BASE_R * 2, dh = BASE_R * 2;
        if (ar > 1) { dw = dh * ar; } else { dh = dw / ar; }
        ctx.drawImage(photo, cx - dw / 2, cy - dh / 2, dw, dh);
        ctx.restore();

        ctx.beginPath();
        ctx.arc(cx, cy, BASE_R, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 6;
        ctx.stroke();
    } else {
        ctx.beginPath();
        ctx.arc(cx, cy, BASE_R, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = 'bold 48px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Sem foto', cx, cy);
    }

    // UI Overlay
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.font = 'bold 40px sans-serif';
    
    // Tempo
    const audioEl = document.getElementById('audioPreview');
    const time = audioEl ? (audioEl.currentTime || 0) : 0;
    const m = Math.floor(time / 60);
    const s = Math.floor(time % 60);
    ctx.textAlign = 'left';
    ctx.fillText(`${m}:${s.toString().padStart(2, '0')}`, 60, H - 60);
    
    // Nome
    ctx.textAlign = 'right';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText('by DevNeto', W - 60, H - 60);
}

function drawWave(vol, baseRadius, opacity) {
    ctx.beginPath();
    const points = 64;
    const step = (Math.PI * 2) / points;

    for (let i = 0; i <= points; i++) {
        const angle = i * step;
        
        // A deformação e expansão dependem EXCLUSIVAMENTE do volume atual.
        // Sem áudio (vol = 0), deform = 0 e expand = 0.
        const deform = Math.sin(angle * 4) * (vol * 60);
        const expand = vol * 120;
        const r = baseRadius + deform + expand;

        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;

        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
    ctx.fill();
}

function drawIdle() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    drawFrame(null);
}

function startVisualization(audioEl) {
    ensureAudioCtx();
    
    if (sourceNode) {
        try { sourceNode.disconnect(); } catch(e){}
    }
    sourceNode = audioCtx.createMediaElementSource(audioEl);
    sourceNode.connect(analyser);
    analyser.connect(audioCtx.destination);

    const loop = () => {
        analyser.getByteFrequencyData(freqData);
        drawFrame(freqData);
        rafId = requestAnimationFrame(loop);
    };
    if (rafId) cancelAnimationFrame(rafId);
    loop();
}