(() => {
  const camera = document.querySelector('#camera'), video = document.querySelector('#video');
  const fechar = document.querySelector('#fechar'), codigo = document.querySelector('#codigo');
  const resultado = document.querySelector('#resultado');
  const zoomArea = document.querySelector('#zoom-area'), zoom = document.querySelector('#zoom');
  let controls = null, generation = 0;
  function stop() { generation++; controls?.stop(); controls = null; video.hidden = true; fechar.hidden = true; zoomArea.hidden = true; camera.disabled = false; }
  zoom.addEventListener('input', async () => {
    const track = video.srcObject?.getVideoTracks()[0];
    if (!track) return;
    try { await track.applyConstraints({ advanced: [{ zoom: Number(zoom.value) }] }); }
    catch { zoomArea.hidden = true; resultado.textContent = 'A aproximação não está disponível nesta câmera.'; }
  });
  function conferir() {
    const value = codigo.value.trim().toUpperCase(); codigo.value = value;
    if (/^(?:RCV|CV)-[A-F0-9]{8}-\d{3,}$/.test(value))
      resultado.textContent = `Etiqueta individual de compra: ${value}. Nenhuma entrada foi registrada.`;
    else if (/^MDF-\d+-[A-F0-9]{6}$/.test(value))
      resultado.textContent = `Código de material MDF: ${value}. Este código identifica o material, não uma chapa individual. Nenhuma entrada foi registrada.`;
    else resultado.textContent = `Código lido: ${value || '(vazio)'}. Formato não reconhecido; nenhuma entrada foi registrada.`;
  }
  document.querySelector('#form').addEventListener('submit', e => { e.preventDefault(); conferir(); });
  fechar.addEventListener('click', stop);
  camera.addEventListener('click', async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.ZXingBrowser) {
      resultado.textContent = 'Não foi possível iniciar a câmera. Verifique a conexão e a permissão no navegador.'; return;
    }
    camera.disabled = true; video.hidden = false; fechar.hidden = false; const current = ++generation;
    try {
      const reader = new ZXingBrowser.BrowserMultiFormatReader();
      const active = await reader.decodeFromConstraints({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080},focusMode:{ideal:'continuous'}},audio:false}, video, result => {
        if (!result || current !== generation) return;
        const lido = result.getText().trim().toUpperCase();
        if (!/^(?:RCV|CV)-[A-F0-9]{8}-\d{3,}$/.test(lido) && !/^MDF-\d+-[A-F0-9]{6}$/.test(lido)) return;
        codigo.value = lido; stop(); conferir();
      });
      if (current !== generation) active.stop();
      else {
        controls = active;
        try {
          const track = video.srcObject?.getVideoTracks()[0];
          const range = track?.getCapabilities?.().zoom;
          if (range && range.max > range.min) {
            zoom.min = range.min; zoom.max = range.max; zoom.step = range.step || 0.1;
            zoom.value = track.getSettings().zoom || range.min;
            zoomArea.hidden = false;
          }
        } catch { zoomArea.hidden = true; }
      }
    } catch { if (current === generation) { stop(); resultado.textContent = 'Não foi possível abrir a câmera. Confira a permissão e tente novamente.'; } }
  });
  window.addEventListener('pagehide', stop);
})();

