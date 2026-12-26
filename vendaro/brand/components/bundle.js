/* Brand strings, generated from brand.json. Fills every [data-brand="key"]. */
window.BrandUI = { brand: {"name": "Vendaro", "nameAr": "فيندارو", "badge": "Verified by Vendaro", "badgeAr": "موثّق من فيندارو", "tagline": "Source from suppliers we have already checked.", "taglineAr": "تعامل مع مورّدين راجعناهم بأنفسنا."} };
(function () {
  function fill() { document.querySelectorAll("[data-brand]").forEach(function (el) { var v = window.BrandUI.brand[el.getAttribute("data-brand")]; if (v) el.textContent = v; }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fill); else fill();
})();
