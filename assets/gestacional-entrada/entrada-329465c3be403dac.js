(() => {
  "use strict";
  const dialogo = document.getElementById("gestacional-termos");
  if (!dialogo) {
    // A página de erro usa Next/Link. O retorno à raiz precisa executar a entrada HTML, inclusive após hidratar o 404.
    document.addEventListener("click", e => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!a || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
      const alvo = new URL(a.href, location.href);
      if (alvo.origin !== location.origin || !["/", "/index.html"].includes(alvo.pathname)) return;
      e.preventDefault(); e.stopImmediatePropagation(); location.assign(alvo.href);
    }, true);
    return;
  }
  const continuar = document.getElementById("continuar");
  const estado = document.getElementById("entrada-estado");
  const versao = dialogo.dataset.versao;
  const chave = "orquestrator.gestacional.termos";
  let abrindo = false;
  const aindaValido = () => {
    try { return localStorage.getItem(chave) === versao; }
    catch { return false; }
  };
  const mostrar = texto => { estado.textContent = texto; estado.hidden = !texto; };
  async function carregar(aceiteExplicito) {
    if (abrindo || (!aceiteExplicito && !aindaValido())) return;
    abrindo = true;
    continuar.disabled = true;
    mostrar("Abrindo a calculadora…");
    try {
      const url = new URL(dialogo.dataset.pagina, location.origin);
      if (url.origin !== location.origin || !/^\/assets\/gestacional-entrada\/calculadora-[a-f0-9]{16}\.json$/.test(url.pathname)) throw Error();
      const resposta = await fetch(url, {
        mode:"same-origin", credentials:"omit", redirect:"error", referrerPolicy:"no-referrer",
        integrity:dialogo.dataset.integridade, signal:AbortSignal.timeout(15000)
      });
      if (!resposta.ok) throw Error();
      const app = await resposta.json();
      if (app.versao !== versao || typeof app.html !== "string" || !app.html.includes('data-gestacional-entrada="liberada"')) throw Error();
      if (aceiteExplicito) {
        try { localStorage.setItem(chave, versao); } catch { /* O aceite vale para esta abertura. */ }
      } else if (!aindaValido()) throw Error();
      // Reabre o HTML exportado na própria URL. A integridade acima vincula os bytes à versão publicada.
      // O parser volta a executar o Next, a hidratação e os eventos de carregamento na ordem original.
      document.open();
      document.write(app.html);
      document.close();
      const avisar = () => window.dispatchEvent(new CustomEvent("gestacional:entrada",{detail:{versao}}));
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", avisar, {once:true});
      else avisar();
    } catch {
      abrindo=false; continuar.disabled=false;
      mostrar("Não foi possível abrir a calculadora. Confira a conexão e toque em Continuar novamente.");
    }
  }
  dialogo.addEventListener("cancel", e => e.preventDefault());
  dialogo.addEventListener("keydown", e => {
    if(e.key==="Escape"){e.preventDefault();return;}
    if(e.key!=="Tab")return;
    const controles=[...dialogo.querySelectorAll('a[href],button:not(:disabled)')];
    if(!controles.length)return;
    if(e.shiftKey && (document.activeElement===controles[0] || document.activeElement===document.getElementById("titulo-entrada"))){e.preventDefault();controles.at(-1).focus();}
    else if(!e.shiftKey && document.activeElement===controles.at(-1)){e.preventDefault();controles[0].focus();}
  });
  if(typeof dialogo.showModal === "function"){dialogo.close();dialogo.showModal();}
  continuar.addEventListener("click", () => void carregar(true));
  continuar.disabled=false;
  if(aindaValido())void carregar(false);
  else document.getElementById("titulo-entrada").focus({preventScroll:true});
})();
