(function () {
  const link = (window.AI_CONSULTATION_PAYMENT_LINK || "").trim();
  const buttons = document.querySelectorAll("[data-stripe-payment]");
  const status = document.querySelector("[data-payment-status]");
  const pending = !link || link.includes("REPLACE_");

  function withTrackingParams(rawUrl) {
    const url = new URL(rawUrl);
    url.searchParams.set("utm_source", "maxim_site");
    url.searchParams.set("utm_medium", "ai_consultation_page");
    url.searchParams.set("utm_campaign", "ai_consultation_150eur");
    return url.toString();
  }

  function markPending(button) {
    button.disabled = true;
    button.setAttribute("aria-disabled", "true");
    button.textContent = "Stripe link pending";
    if (status) {
      status.textContent = "Stripe checkout is ready in the page UI. Add the live or test Payment Link in payment-config.js to activate the button.";
    }
  }

  buttons.forEach((button) => {
    if (pending) {
      markPending(button);
      return;
    }

    let checkoutUrl;
    try {
      checkoutUrl = withTrackingParams(link);
    } catch (error) {
      markPending(button);
      return;
    }

    button.addEventListener("click", () => {
      window.open(checkoutUrl, "_blank", "noopener,noreferrer");
    });
  });
})();

