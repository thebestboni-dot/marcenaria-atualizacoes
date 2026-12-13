(() => {
  const codigo = document.querySelector('#codigo');
  const resultado = document.querySelector('#resultado');
  const video = document.querySelector('#video');
  const camera = document.querySelector('#camera');
  const parar = document.querySelector('#parar');
  const zoomArea = document.querySelector('#zoom-area');
  const zoom = document.querySelector('#zoom');
  let controles = null;
  let geracao = 0;
  let token = '';
  let consultaGeracao = 0;
  const piloto = document.body?.dataset?.ambiente === 'piloto';
  const urlBanco = 'https://iomvwvclvrwifutcnaqq.supabase.co';
  const chavePublica = 'sb_publishable_jPOHcDppkmaDyhbnJZjUgA_n16A0-L0';
  const login = document.querySelector('#login');
  const sessao = document.querySelector('#sessao');
  const senha = document.querySelector('#senha');
  const sair = document.querySelector('#sair');
  const receber = document.querySelector('#receber');
  let etiquetaPendente = '';

  function emailDeAcesso(entrada) {
    const valor = entrada.trim();
    if (valor.includes('@')) return valor;
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(valor)) throw new Error('Usuário inválido');
    return 'thebestboni+' + valor.toLowerCase() + '@yahoo.com.br';
  }

  login.addEventListener('submit', async event => {
    event.preventDefault();
    if (!window.isSecureContext) {
      sessao.textContent = 'O acesso exige uma conexão segura (HTTPS).';
      return;
    }
    const tentativa = ++consultaGeracao;
    const password = senha.value;
    senha.value = '';
    sessao.textContent = 'Entrando...';
    try {
      const resposta = await fetch(urlBanco + '/auth/v1/token?grant_type=password', {
        method: 'POST', headers: { apikey: chavePublica, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailDeAcesso(document.querySelector('#email').value), password })
      });
      const dados = await resposta.json();
      if (tentativa !== consultaGeracao) return;
      if (!resposta.ok || !dados.access_token) throw new Error();
      token = dados.access_token;
      login.hidden = true;
      sair.hidden = false;
      sessao.textContent = 'Conectado. Consulta de compras habilitada.';
    } catch {
      if (tentativa === consultaGeracao) sessao.textContent = 'Não foi possível entrar. Confira os dados e a conexão.';
    }
  });
  sair.addEventListener('click', () => {
    token = '';
    consultaGeracao++;
    senha.value = '';
    login.hidden = false;
    sair.hidden = true;
    sessao.textContent = 'Sessão encerrada.';
    resultado.textContent = 'Nenhuma etiqueta lida.';
    etiquetaPendente = '';
    receber.hidden = true;
  });
  codigo.addEventListener('input', () => {
    etiquetaPendente = '';
    receber.hidden = true;
    consultaGeracao++;
  });

  async function registrarRecebimento() {
    const valor = etiquetaPendente;
    if (!token || !valor || receber.disabled) return;
    receber.disabled = true;
    const tentativa = ++consultaGeracao;
    resultado.textContent = 'Registrando recebimento...';
    try {
      const funcao = piloto ? 'registrar_recebimento_mdf_piloto' : 'registrar_recebimento_mdf';
      const resposta = await fetch(urlBanco + '/rest/v1/rpc/' + funcao, {
        method: 'POST', headers: { apikey: chavePublica, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_codigo: valor })
      });
      if (!resposta.ok) throw new Error();
      const dados = await resposta.json();
      if (tentativa !== consultaGeracao) return;
      const mensagens = {
        recebida: `Entrada registrada: ${dados.padrao} - ${dados.espessura} mm. Saldo: ${dados.saldo} chapa(s).`,
        ja_recebida: 'Etiqueta já recebida. Nenhuma nova entrada foi registrada no estoque.',
        etiqueta_nao_encontrada: 'Etiqueta não encontrada. Nenhuma entrada foi registrada.',
        material_nao_encontrado: 'Material não encontrado no catálogo. Nenhuma entrada foi registrada.',
        catalogo_indisponivel: 'Catálogo compartilhado indisponível. Nenhuma entrada foi registrada.',
        codigo_invalido: 'Código inválido. Nenhuma entrada foi registrada.'
      };
      resultado.textContent = mensagens[dados.situacao] || 'Resposta inesperada. Consulte o estoque antes de tentar novamente.';
      etiquetaPendente = '';
      receber.hidden = true;
    } catch {
      if (tentativa === consultaGeracao) {
        resultado.textContent = 'Não foi possível confirmar o resultado. Consulte o estoque ou tente a mesma etiqueta novamente.';
      }
    } finally { receber.disabled = false; }
  }
  receber.addEventListener('click', registrarRecebimento);

  function encerrar() {
    geracao++;
    if (controles) controles.stop();
    controles = null;
    video.hidden = true;
    parar.hidden = true;
    if (zoomArea) zoomArea.hidden = true;
    camera.disabled = false;
  }
  if (zoom) zoom.addEventListener('input', async () => {
    const track = video.srcObject?.getVideoTracks()[0];
    if (!track) return;
    try { await track.applyConstraints({ advanced: [{ zoom: Number(zoom.value) }] }); }
    catch { if (zoomArea) zoomArea.hidden = true; resultado.textContent = 'A aproximação não está disponível nesta câmera.'; }
  });

  async function conferir() {
    etiquetaPendente = '';
    receber.hidden = true;
    const valor = codigo.value.trim().toUpperCase();
    codigo.value = valor;
    if (!/^(?:RCV|CV)-[A-F0-9]{8}-\d{3,}$/.test(valor)) {
      resultado.textContent = 'Formato não reconhecido. Confira o código da etiqueta de compra.';
      return;
    }
    if (!token) {
      resultado.textContent = 'Entre para consultar esta etiqueta. Nenhuma entrada foi registrada.';
      return;
    }
    const tentativa = ++consultaGeracao;
    resultado.textContent = 'Consultando etiqueta...';
    try {
      const chave = piloto ? 'catalogo-materiais-piloto' : 'catalogo-materiais';
      const resposta = await fetch(urlBanco + '/rest/v1/marcenaria_estado?chave=eq.' + chave + '&select=conteudo', {
        headers: { apikey: chavePublica, Authorization: 'Bearer ' + token }
      });
      if (!resposta.ok) throw new Error();
      const registros = await resposta.json();
      if (tentativa !== consultaGeracao) return;
      const compras = registros[0]?.conteudo?.ComprasMdf || [];
      const normalizar = texto => String(texto || '').trim().toUpperCase().replace(/^RCV-/, 'CV-');
      const compra = compras.find(item => (item.Unidades || []).some(unidade => normalizar(unidade.CodigoEtiqueta) === normalizar(valor)));
      const unidade = compra?.Unidades.find(item => normalizar(item.CodigoEtiqueta) === normalizar(valor));
      resultado.textContent = compra
        ? `${compra.Padrao} - ${compra.Espessura} mm. ${unidade.RecebidaEm ? 'Etiqueta já recebida. Nenhuma nova entrada foi registrada no estoque.' : 'Etiqueta pendente. Nenhuma entrada foi registrada.'}`
        : 'Etiqueta não encontrada no catálogo compartilhado. Nenhuma entrada foi registrada.';
      if (compra && !unidade.RecebidaEm) {
        etiquetaPendente = valor;
        receber.hidden = false;
      }
    } catch {
      if (tentativa === consultaGeracao) resultado.textContent = 'Não foi possível consultar o banco. Nenhuma entrada foi registrada.';
    }
  }

  document.querySelector('#formulario').addEventListener('submit', event => {
    event.preventDefault();
    conferir();
  });
  parar.addEventListener('click', encerrar);
  camera.addEventListener('click', async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      resultado.textContent = 'A câmera precisa de uma conexão segura (HTTPS) e de permissão no navegador.';
      return;
    }
    if (!window.ZXingBrowser) {
      resultado.textContent = 'Não foi possível carregar o leitor. Verifique a conexão e tente novamente.';
      return;
    }
    camera.disabled = true;
    video.hidden = false;
    parar.hidden = false;
    const tentativa = ++geracao;
    try {
      const leitor = new ZXingBrowser.BrowserMultiFormatReader();
      const novo = await leitor.decodeFromConstraints({video: {facingMode: {ideal: 'environment'}, width: {ideal: 1920}, height: {ideal: 1080}}, audio: false}, video, async (leitura) => {
        if (!leitura || tentativa !== geracao) return;
        const valor = leitura.getText().trim().toUpperCase();
        if (!/^(?:RCV|CV)-[A-F0-9]{8}-\d{3,}$/.test(valor)) return;
        codigo.value = valor;
        encerrar();
        await conferir();
        if (piloto && etiquetaPendente) await registrarRecebimento();
      });
      if (tentativa !== geracao) novo.stop();
      else {
        controles = novo;
        try {
          const track = video.srcObject?.getVideoTracks()[0];
          const faixa = track?.getCapabilities?.().zoom;
          if (zoom && zoomArea && faixa && faixa.max > faixa.min) {
            zoom.min = faixa.min; zoom.max = faixa.max; zoom.step = faixa.step || 0.1;
            zoom.value = track.getSettings().zoom || faixa.min; zoomArea.hidden = false;
          }
        } catch { if (zoomArea) zoomArea.hidden = true; }
      }
    } catch {
      if (tentativa !== geracao) return;
      encerrar();
      resultado.textContent = 'Não foi possível abrir a câmera. Confira a permissão e tente novamente.';
    }
  });
  window.addEventListener('pagehide', encerrar);
})();

