(() => {
  "use strict";

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window)) return;

  const revealTargets = document.querySelectorAll([
    "main > section:not(.hero)",
    ".card-grid > .card",
    ".flow-track > li",
    ".benefits-grid > article",
    ".step-grid > li",
    ".technology-list > article",
  ].join(","));

  const revealObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("motion-revealed");
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.12, rootMargin: "0px 0px -36px 0px" });

  for (const target of revealTargets) {
    const siblings = target.parentElement?.children ?? [];
    const index = [...siblings].indexOf(target);
    target.style.setProperty("--reveal-delay", `${Math.min(index, 4) * 70}ms`);
    revealObserver.observe(target);
  }

  for (const map of document.querySelectorAll("[data-scenario-map]")) {
    const buttons = map.querySelectorAll(".scenario-options button");
    const panels = map.querySelectorAll("[data-scenario]");
    const animateActivePanel = () => {
      for (const panel of panels) panel.classList.remove("motion-scenario");
      const activeButton = [...buttons].find((button) => button.getAttribute("aria-pressed") === "true");
      const activePanel = activeButton && document.getElementById(activeButton.getAttribute("aria-controls"));
      if (!activePanel) return;
      requestAnimationFrame(() => activePanel.classList.add("motion-scenario"));
    };

    animateActivePanel();
    map.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest(".scenario-options button")) {
        animateActivePanel();
      }
    });
  }

  const homeOffers = document.querySelector("#offers");
  const bestOffer = document.querySelector("#best");
  if (homeOffers && bestOffer) {
    homeOffers.classList.add("motion-output");
    bestOffer.classList.add("motion-output");
  }

  for (const output of document.querySelectorAll(".demo-output")) {
    const updateObserver = new MutationObserver(() => {
      if (output.childElementCount) output.classList.add("motion-output");
    });
    updateObserver.observe(output, { childList: true });
  }
})();
