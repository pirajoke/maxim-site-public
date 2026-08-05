(function () {
  const config = window.GRACHEV_RECEIPT_CONFIG || {};
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get("session_id") || params.get("checkout_session_id") || "";
  const apiBase = (config.apiBase || "").replace(/\/$/, "");
  const calendlyUrl = config.calendlyUrl || "https://calendly.com/thegreatgatsby456/30min";
  const supportEmail = config.supportEmail || "maximegrachev@gmail.com";

  const nodes = {
    statuses: document.querySelectorAll("[data-receipt-status]"),
    summary: document.querySelector("[data-receipt-summary]"),
    session: document.querySelector("[data-session-id]"),
    email: document.querySelector("[data-customer-email]"),
    amount: document.querySelector("[data-receipt-amount]"),
    invoice: document.querySelector("[data-invoice-link]"),
    schedule: document.querySelector("[data-schedule-link]"),
    support: document.querySelectorAll("[data-support-link]"),
    lines: document.querySelectorAll("[data-receipt-line]")
  };

  function setText(node, value) {
    if (node && value) {
      node.textContent = value;
    }
  }

  function shortId(value) {
    if (!value) return "Not passed";
    if (value.length <= 18) return value;
    return `${value.slice(0, 12)}...${value.slice(-6)}`;
  }

  function formatAmount(amountTotal, currency) {
    if (typeof amountTotal !== "number") return "150 EUR";
    const amount = amountTotal / 100;
    const hasCents = !Number.isInteger(amount);
    const formattedAmount = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: 2
    }).format(amount);
    return `${formattedAmount} ${(currency || "EUR").toUpperCase()}`;
  }

  function setInvoiceLink(url, label) {
    if (!nodes.invoice) return;
    if (!url) {
      nodes.invoice.removeAttribute("href");
      nodes.invoice.setAttribute("aria-disabled", "true");
      nodes.invoice.classList.add("is-disabled");
      nodes.invoice.textContent = "Invoice PDF after verification";
      return;
    }

    nodes.invoice.href = url;
    nodes.invoice.removeAttribute("aria-disabled");
    nodes.invoice.classList.remove("is-disabled");
    nodes.invoice.textContent = label || "Open invoice";
  }

  function applyReceipt(data) {
    const verified = data && data.verified;
    const status = data && data.status ? data.status : "pending";
    const email = data && data.email ? data.email : "Stored by Stripe";
    const amount = formatAmount(data && data.amount_total, data && data.currency);

    nodes.statuses.forEach((statusNode) => {
      setText(statusNode, verified ? "Payment verified" : "Awaiting backend verification");
    });
    setText(
      nodes.summary,
      verified
        ? "Your payment is confirmed. Download the invoice when available, then book the call."
        : "Stripe records the payment immediately. Backend verification will unlock the invoice link."
    );
    setText(nodes.email, email);
    setText(nodes.amount, amount);

    const invoiceUrl = data && (data.invoice_pdf || data.hosted_invoice_url || data.invoice_html_url);
    setInvoiceLink(invoiceUrl, data && data.invoice_pdf ? "Download invoice PDF" : "Open invoice");

    if (data && data.calendly_url && nodes.schedule) {
      nodes.schedule.href = data.calendly_url;
    }
  }

  setText(nodes.session, shortId(sessionId));
  if (nodes.schedule) nodes.schedule.href = calendlyUrl;
  nodes.support.forEach((supportNode) => {
    supportNode.href = `mailto:${supportEmail}?subject=POS%20Consulting%20receipt`;
  });

  nodes.lines.forEach((line, index) => {
    line.style.setProperty("--delay", `${index * 90}ms`);
  });

  if (!apiBase || !sessionId) {
    applyReceipt(null);
    return;
  }

  fetch(`${apiBase}/api/receipt?session_id=${encodeURIComponent(sessionId)}`, {
    headers: { Accept: "application/json" }
  })
    .then((response) => {
      if (!response.ok) throw new Error(`Receipt API returned ${response.status}`);
      return response.json();
    })
    .then(applyReceipt)
    .catch(() => {
      applyReceipt(null);
    });
})();
