// Um UUID representa uma abertura já liberada; serve apenas para que uma nova tentativa não some de novo.
(function contarAbertura() {
  'use strict';
  const dominio = 'calculadoragestacional.orquestrator.ai';
  const api = 'https://orquestrator-contagem.netlify.app';
  if (location.protocol !== 'https:' || location.hostname !== dominio ||
      !['/', '/index.html'].includes(location.pathname) || navigator.webdriver ||
      window.__contagemEntradaGestacional) return;
  window.__contagemEntradaGestacional = true;

  const chaveFila = 'contagem-entradas-pendentes-v1';
  const limiteDeIdade = 15 * 60 * 1000;
  const esperas = [1500, 5000, 15000, 45000, 120000];
  let fila = [];
  let registrada = false;
  let enviando = false;
  let temporizador;
  let falhas = 0;
  let ultimaPermissao = 0;
  try {
    const pendentes = JSON.parse(sessionStorage.getItem(chaveFila));
    if (Array.isArray(pendentes)) fila = pendentes.filter(e => e &&
      typeof e.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(e.id) &&
      Number.isFinite(e.em) && e.em <= Date.now() && Date.now() - e.em < limiteDeIdade).slice(-12);
  } catch { /* O envio também funciona em memória. */ }

  function salvar() {
    try {
      if (fila.length) sessionStorage.setItem(chaveFila, JSON.stringify(fila));
      else sessionStorage.removeItem(chaveFila);
    } catch {}
  }
  function ignorar() {
    try { return Boolean(localStorage.getItem('contagem_ignorar')); }
    catch { return false; }
  }
  async function chaveAtiva() {
    if (Date.now() - ultimaPermissao < 60000 && ultimaPermissao > 0) return true;
    const resposta = await fetch('https://orquestrator.ai/assets/contagem/config.json', {
      credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store', redirect:'error',
      signal:AbortSignal.timeout(8000)
    });
    if (!resposta.ok) throw Error('Configuração indisponível');
    const config = await resposta.json();
    if (config?.coletaAtiva !== true || config.apiBase !== api) return false;
    ultimaPermissao = Date.now();
    return true;
  }
  async function drenar() {
    if (!registrada || enviando || !fila.length || ignorar()) return;
    clearTimeout(temporizador);
    enviando = true;
    try {
      if (!await chaveAtiva()) { fila = []; salvar(); return; }
      while (fila.length) {
        const entrada = fila[0];
        if (Date.now() - entrada.em < limiteDeIdade) {
          const r = await fetch(api + '/api/entrada-gestacional', {
            method:'POST', body:JSON.stringify({id:entrada.id}), credentials:'omit', referrerPolicy:'no-referrer',
            redirect:'error', keepalive:true, headers:{'Content-Type':'text/plain;charset=UTF-8'},
            signal:AbortSignal.timeout(10000)
          });
          if (r.status !== 202) throw Error('Abertura não confirmada');
        }
        fila.shift();
        salvar();
        falhas = 0;
      }
    } catch {
      if (fila.length && Date.now() - fila[0].em < limiteDeIdade) {
        const atraso = esperas[Math.min(falhas++, esperas.length - 1)];
        temporizador = setTimeout(drenar, atraso);
      } else {
        fila = fila.filter(e => Date.now() - e.em < limiteDeIdade);
        salvar();
        if (fila.length) temporizador = setTimeout(drenar, esperas[0]);
      }
    } finally { enviando = false; }
  }
  function liberar() {
    if (document.documentElement.dataset.gestacionalEntrada !== 'liberada' ||
        document.visibilityState !== 'visible' || ignorar()) return;
    if (!registrada) {
      registrada = true;
      fila = [...fila.slice(-11), {id:crypto.randomUUID(), em:Date.now()}];
      salvar();
    }
    void drenar();
  }
  addEventListener('gestacional:entrada', liberar);
  addEventListener('online', liberar);
  addEventListener('pageshow', liberar);
  document.addEventListener('visibilitychange', liberar);
  liberar();
})();
