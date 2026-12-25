// The SPA shares one HTML file. Only warm the landing route on a direct home visit.
(function () {
  if (location.pathname !== "/" || !document.currentScript) return;
  const { modules, snapshot } = document.currentScript.dataset;
  function hint(rel, href, as) {
    const link = document.createElement("link");
    link.rel = rel;
    link.href = href;
    link.crossOrigin = "anonymous";
    if (as) link.as = as;
    document.head.appendChild(link);
  }
  if (snapshot) hint("preload", snapshot, "fetch");
  for (const file of (modules || "").split(" ")) {
    if (file) hint("modulepreload", file);
  }
})();
