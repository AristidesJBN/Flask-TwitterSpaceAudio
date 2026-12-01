const bgColorEl = document.getElementById('bgColor');
const bgHexEl = document.getElementById('bgHex');

// Sincronização cor/hex
bgColorEl.addEventListener('input', () => {
    bgHexEl.value = bgColorEl.value.toUpperCase();
    if (!rafId) drawFrame(null);
});

bgHexEl.addEventListener('input', () => {
    const v = bgHexEl.value.trim();
    let h = v.startsWith('#') ? v : '#' + v;
    if (/^#[0-9a-fA-F]{6}$/.test(h)) {
        bgColorEl.value = h;
        if (!rafId) drawFrame(null);
    }
});

bgHexEl.addEventListener('blur', () => {
    const v = bgHexEl.value.trim();
    let h = v.startsWith('#') ? v : '#' + v;
    if (!/^#[0-9a-fA-F]{6}$/.test(h)) {
        bgHexEl.value = bgColorEl.value.toUpperCase();
    } else {
        bgHexEl.value = h.toUpperCase();
    }
});

// Upload de Foto
document.getElementById('filePhoto').addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => setPhoto(img);
    img.src = URL.createObjectURL(f);
});

// Buscar Twitter
document.getElementById('btnFetchTwitter').addEventListener('click', async () => {
    const user = document.getElementById('twitterUser').value.trim();
    const statusEl = document.getElementById('fetchStatus');
    
    if (!user) {
        statusEl.textContent = 'Digite um usuário.';
        return;
    }
    
    statusEl.textContent = 'Buscando...';
    
    const requestController = new AbortController();
    const requestTimeout = setTimeout(() => requestController.abort(), 10000);

    try {
        const response = await fetch(`/api/twitter/${encodeURIComponent(user)}`, {
            signal: requestController.signal
        });
        const data = await response.json();
        
        if (data.success) {
            const imageUrl = new URL(data.url);
            imageUrl.searchParams.set('_cb', Date.now().toString());
            const imageController = new AbortController();
            const imageTimeout = setTimeout(() => imageController.abort(), 15000);

            try {
                const imageResponse = await fetch(imageUrl.toString(), {
                    signal: imageController.signal,
                    cache: 'no-store'
                });
                if (!imageResponse.ok) {
                    statusEl.textContent = `Falha ao baixar a imagem (HTTP ${imageResponse.status}).`;
                    return;
                }

                const imageBlob = await imageResponse.blob();
                const imageObjectUrl = URL.createObjectURL(imageBlob);
                const img = new Image();
                img.onload = () => {
                    setPhoto(img);
                    URL.revokeObjectURL(imageObjectUrl);
                    statusEl.textContent = 'Foto carregada!';
                    setTimeout(() => statusEl.textContent = '', 3000);
                };
                img.onerror = () => {
                    URL.revokeObjectURL(imageObjectUrl);
                    statusEl.textContent = 'O servidor respondeu, mas o arquivo não pôde ser exibido como imagem.';
                };
                img.src = imageObjectUrl;
            } catch (err) {
                statusEl.textContent = err.name === 'AbortError'
                    ? 'Tempo esgotado ao baixar a imagem (15 s).'
                    : 'Falha de rede/CORS ao baixar a imagem.';
            } finally {
                clearTimeout(imageTimeout);
            }
        } else {
            statusEl.textContent = data.error || 'Usuário não encontrado.';
        }
    } catch (err) {
        statusEl.textContent = err.name === 'AbortError'
            ? 'Tempo esgotado ao consultar o servidor.'
            : 'Erro de conexão com o servidor.';
    } finally {
        clearTimeout(requestTimeout);
    }
});

// Play nos áudios
const audioDesktop = document.getElementById('audioPreview');
const audioMobile = document.getElementById('audioPreviewMobile');

function handlePlay() { startVisualization(this); }
function handlePause() { drawIdle(); }
function handleEnded() { drawIdle(); }

[audioDesktop, audioMobile].forEach(el => {
    el.addEventListener('play', handlePlay);
    el.addEventListener('pause', handlePause);
    el.addEventListener('ended', handleEnded);
});

// Exportar
document.getElementById('btnExport').addEventListener('click', async () => {
    if (!audioBlob) return;
    
    const btn = document.getElementById('btnExport');
    btn.disabled = true;
    btn.textContent = 'Exportando...';

    const audioEl = isMobile ? audioMobile : audioDesktop;
    
    ensureAudioCtx();
    
    // Prepara roteamento para gravar o áudio e o canvas juntos
    if (sourceNode) {
        try { sourceNode.disconnect(); } catch(e){}
    }
    sourceNode = audioCtx.createMediaElementSource(audioEl);
    
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    
    const dest = audioCtx.createMediaStreamDestination();
    sourceNode.connect(analyser);
    analyser.connect(dest);
    analyser.connect(audioCtx.destination); // Ouve durante export

    const canvasStream = canvas.captureStream(30);
    const mixed = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks()
    ]);

    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus' : 'video/webm';

    const rec = new MediaRecorder(mixed, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    const chunks = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    
    rec.onstop = () => {
        const blob = new Blob(chunks, { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'spectrum-video.webm';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        
        btn.textContent = 'Exportar Vídeo';
        btn.disabled = false;
    };

    audioEl.currentTime = 0;
    
    // Loop de animação forçado
    const exportLoop = () => {
        analyser.getByteFrequencyData(freqData);
        drawFrame(freqData);
        rafId = requestAnimationFrame(exportLoop);
    };
    exportLoop();

    rec.start();
    audioEl.play();

    audioEl.onended = () => {
        setTimeout(() => {
            rec.stop();
            if (rafId) cancelAnimationFrame(rafId);
            rafId = null;
            drawIdle();
            // Restaura o roteamento padrão
            sourceNode.disconnect();
            sourceNode.connect(audioCtx.destination);
        }, 300);
    };
});

// Inicialização visual
drawFrame(null);