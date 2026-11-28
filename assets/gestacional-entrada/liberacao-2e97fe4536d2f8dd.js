(() => {
  "use strict";
  const versao = document.currentScript?.getAttribute("data-versao");
  if (!versao || document.documentElement.dataset.gestacionalEntrada !== "liberada") return;
  window.dispatchEvent(new CustomEvent("gestacional:entrada", {detail:{versao}}));
})();
