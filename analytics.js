(() => {
    'use strict';

    // Add the real GA4 ID here when the property is ready, for example: G-ABC123DEF4.
    const GA4_MEASUREMENT_ID = 'G-DG9SQRSS08';
    const CLOUDFLARE_WEB_ANALYTICS_TOKEN = '791129229011461e8086fbd22a67069c';
    const PRODUCTION_HOSTNAME = 'maximgrachev.meshly.fr';
    const CONSENT_KEY = 'maxim_ga4_analytics_consent';
    const SESSION_MARKS_KEY = 'maxim_analytics_session_marks';
    const VALID_GA4_ID = /^G-[A-Z0-9]+$/i.test(GA4_MEASUREMENT_ID);
    const SAFE_PAGE_LOCATION = window.location.origin + window.location.pathname;

    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function gtag() {
        window.dataLayer.push(arguments);
    };

    window.gtag('consent', 'default', {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'denied',
        wait_for_update: 500
    });
    window.gtag('set', 'ads_data_redaction', true);
    window.gtag('set', 'url_passthrough', false);

    const state = {
        ga4Loaded: false,
        consent: readConsent()
    };

    function onReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
        } else {
            callback();
        }
    }

    function readConsent() {
        try {
            return window.localStorage.getItem(CONSENT_KEY);
        } catch (error) {
            return null;
        }
    }

    function writeConsent(value) {
        state.consent = value;
        try {
            window.localStorage.setItem(CONSENT_KEY, value);
        } catch (error) {
            // Consent still applies for this page load if localStorage is unavailable.
        }
    }

    function updateConsent(granted) {
        window.gtag('consent', 'update', {
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
            analytics_storage: granted ? 'granted' : 'denied'
        });

        if (GA4_MEASUREMENT_ID) {
            window[`ga-disable-${GA4_MEASUREMENT_ID}`] = !granted;
        }
    }

    function loadGa4() {
        if (!VALID_GA4_ID || state.ga4Loaded || state.consent !== 'granted') return;

        updateConsent(true);

        const script = document.createElement('script');
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_MEASUREMENT_ID)}`;
        document.head.appendChild(script);

        window.gtag('js', new Date());
        window.gtag('config', GA4_MEASUREMENT_ID, {
            send_page_view: false,
            allow_google_signals: false,
            allow_ad_personalization_signals: false
        });

        state.ga4Loaded = true;
        trackEvent('page_view', {
            page_title: document.title,
            page_location: SAFE_PAGE_LOCATION,
            page_path: window.location.pathname
        });
    }

    function loadCloudflareWebAnalytics() {
        if (window.location.hostname !== PRODUCTION_HOSTNAME) return;
        if (!CLOUDFLARE_WEB_ANALYTICS_TOKEN) return;
        if (document.querySelector('script[data-cf-beacon]')) return;

        const script = document.createElement('script');
        script.defer = true;
        script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
        script.dataset.cfBeacon = JSON.stringify({
            token: CLOUDFLARE_WEB_ANALYTICS_TOKEN
        });
        document.head.appendChild(script);
    }

    function trackEvent(name, params = {}) {
        if (!VALID_GA4_ID || state.consent !== 'granted' || !state.ga4Loaded) return;

        window.gtag('event', name, {
            page_path: window.location.pathname,
            ...params
        });
    }

    function getSessionMarks() {
        try {
            return new Set(JSON.parse(window.sessionStorage.getItem(SESSION_MARKS_KEY) || '[]'));
        } catch (error) {
            return new Set();
        }
    }

    function setSessionMark(mark) {
        const marks = getSessionMarks();
        if (marks.has(mark)) return false;
        marks.add(mark);

        try {
            window.sessionStorage.setItem(SESSION_MARKS_KEY, JSON.stringify([...marks]));
        } catch (error) {
            // Duplicate protection is best effort only.
        }

        return true;
    }

    function deleteGaCookies() {
        const cookieNames = document.cookie
            .split(';')
            .map((cookie) => cookie.split('=')[0].trim())
            .filter((name) => name === '_ga' || name.startsWith('_ga_'));

        const hostname = window.location.hostname;
        const domains = [
            hostname,
            `.${hostname}`,
            hostname.split('.').slice(-2).join('.'),
            `.${hostname.split('.').slice(-2).join('.')}`
        ];

        cookieNames.forEach((name) => {
            document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
            domains.forEach((domain) => {
                document.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}; SameSite=Lax`;
            });
        });
    }

    function acceptAnalytics() {
        writeConsent('granted');
        loadGa4();
        hideConsentPanel();
    }

    function rejectAnalytics() {
        writeConsent('denied');
        updateConsent(false);
        deleteGaCookies();
        hideConsentPanel();
    }

    function saveManagedChoice() {
        const checkbox = document.querySelector('[data-analytics-consent-checkbox]');
        if (checkbox && checkbox.checked) {
            acceptAnalytics();
        } else {
            rejectAnalytics();
        }
    }

    function injectConsentStyles() {
        if (document.getElementById('analyticsConsentStyles')) return;

        const style = document.createElement('style');
        style.id = 'analyticsConsentStyles';
        style.textContent = `
            .analytics-consent {
                position: fixed;
                right: max(18px, env(safe-area-inset-right));
                bottom: max(18px, env(safe-area-inset-bottom));
                z-index: 100000;
                width: min(560px, calc(100vw - 36px));
                padding: 24px;
                border: 1px solid rgba(255, 255, 255, 0.16);
                border-radius: 8px;
                background: rgba(18, 18, 18, 0.96);
                color: #f7f2e8;
                box-shadow: 0 22px 70px rgba(0, 0, 0, 0.35);
                font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
                letter-spacing: 0;
            }
            .analytics-consent[hidden],
            .analytics-consent__manage[hidden],
            .analytics-consent__save[hidden] {
                display: none;
            }
            .analytics-consent strong {
                display: block;
                margin-bottom: 10px;
                font-size: 20px;
                line-height: 1.25;
            }
            .analytics-consent p {
                margin: 0;
                color: rgba(247, 242, 232, 0.72);
                font-size: 15px;
                line-height: 1.6;
            }
            .analytics-consent__manage {
                margin-top: 18px;
                padding: 16px;
                border: 1px solid rgba(247, 242, 232, 0.18);
                border-radius: 6px;
                background: rgba(255, 255, 255, 0.04);
            }
            .analytics-consent__manage label {
                display: flex;
                align-items: flex-start;
                gap: 12px;
                color: rgba(247, 242, 232, 0.88);
                font-size: 15px;
                line-height: 1.45;
            }
            .analytics-consent__manage input {
                flex: 0 0 auto;
                width: 18px;
                height: 18px;
                margin-top: 2px;
                accent-color: #ff6b2b;
            }
            .analytics-consent__actions {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 10px;
                margin-top: 22px;
            }
            .analytics-consent button,
            .analytics-floating-trigger {
                min-height: 46px;
                border: 1px solid rgba(247, 242, 232, 0.18);
                border-radius: 4px;
                background: transparent;
                color: #f7f2e8;
                font: inherit;
                font-size: 13px;
                cursor: pointer;
            }
            .analytics-consent button {
                width: 100%;
                padding: 10px 14px;
                font-weight: 650;
            }
            .analytics-consent button:hover,
            .analytics-floating-trigger:hover {
                border-color: rgba(255, 107, 43, 0.65);
                color: #ff9b6b;
            }
            .analytics-consent__accept,
            .analytics-consent__save {
                background: #ff6b2b !important;
                border-color: #ff6b2b !important;
                color: #111 !important;
                font-weight: 700 !important;
            }
            .analytics-consent--expanded .analytics-consent__actions {
                grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1fr);
            }
            .analytics-consent__reject {
                background: rgba(247, 242, 232, 0.08) !important;
                border-color: rgba(247, 242, 232, 0.34) !important;
            }
            .analytics-floating-trigger {
                position: fixed;
                left: max(14px, env(safe-area-inset-left));
                bottom: max(14px, env(safe-area-inset-bottom));
                z-index: 99990;
                min-height: 34px;
                padding: 7px 10px;
                background: rgba(18, 18, 18, 0.78);
                color: rgba(247, 242, 232, 0.72);
                backdrop-filter: blur(10px);
            }
            @media (max-width: 520px) {
                .analytics-consent {
                    right: 12px;
                    bottom: 12px;
                    width: calc(100vw - 24px);
                    padding: 18px;
                }
                .analytics-consent__actions {
                    grid-template-columns: 1fr;
                }
            }
        `;
        document.head.appendChild(style);
    }

    function buildConsentPanel() {
        let panel = document.getElementById('analyticsConsentPanel');
        if (panel) return panel;

        panel = document.createElement('div');
        panel.id = 'analyticsConsentPanel';
        panel.className = 'analytics-consent';
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', 'Préférences analytics');
        panel.hidden = true;

        if (VALID_GA4_ID) {
            panel.innerHTML = `
                <strong>Préférences de confidentialité</strong>
                <p>Ce site utilise Cloudflare Web Analytics pour des statistiques agrégées. Google Analytics 4 peut mesurer les visites, les sources de trafic et les interactions avec les liens de contact uniquement si vous acceptez.</p>
                <div class="analytics-consent__manage" data-analytics-manage-panel hidden>
                    <label>
                        <input type="checkbox" data-analytics-consent-checkbox checked>
                        <span>Autoriser Google Analytics 4. Vous pouvez refuser ou retirer ce consentement à tout moment.</span>
                    </label>
                </div>
                <div class="analytics-consent__actions">
                    <button class="analytics-consent__reject" type="button" data-analytics-reject>Refuser</button>
                    <button type="button" data-analytics-manage>Gérer</button>
                    <button type="button" data-analytics-legal>Mentions légales</button>
                    <button class="analytics-consent__accept" type="button" data-analytics-accept>Accepter</button>
                    <button class="analytics-consent__save" type="button" data-analytics-save hidden>Accepter</button>
                </div>
            `;
        } else {
            panel.innerHTML = `
                <strong>Google Analytics n'est pas encore activé</strong>
                <p>Cloudflare Web Analytics mesure déjà l'audience de façon agrégée. Google Analytics 4 ne sera disponible qu'après configuration du Measurement ID.</p>
                <div class="analytics-consent__actions">
                    <button class="analytics-consent__accept" type="button" data-analytics-close>Fermer</button>
                </div>
            `;
        }

        document.body.appendChild(panel);
        panel.querySelector('[data-analytics-accept]')?.addEventListener('click', acceptAnalytics);
        panel.querySelector('[data-analytics-reject]')?.addEventListener('click', rejectAnalytics);
        panel.querySelector('[data-analytics-save]')?.addEventListener('click', saveManagedChoice);
        panel.querySelector('[data-analytics-close]')?.addEventListener('click', hideConsentPanel);
        panel.querySelector('[data-analytics-manage]')?.addEventListener('click', () => showConsentPanel(true));
        panel.querySelector('[data-analytics-legal]')?.addEventListener('click', openLegalNotice);

        return panel;
    }

    function showConsentPanel(expanded = false) {
        injectConsentStyles();
        const panel = buildConsentPanel();
        const managePanel = panel.querySelector('[data-analytics-manage-panel]');
        const saveButton = panel.querySelector('[data-analytics-save]');
        const manageButton = panel.querySelector('[data-analytics-manage]');
        const acceptButton = panel.querySelector('[data-analytics-accept]');
        const legalButton = panel.querySelector('[data-analytics-legal]');
        const checkbox = panel.querySelector('[data-analytics-consent-checkbox]');

        panel.hidden = false;
        panel.classList.toggle('analytics-consent--expanded', expanded);

        if (checkbox) {
            checkbox.checked = state.consent !== 'denied';
        }

        if (managePanel) {
            managePanel.hidden = !expanded;
        }
        if (saveButton) {
            saveButton.hidden = !expanded;
        }
        if (manageButton) {
            manageButton.hidden = expanded;
            manageButton.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        }
        if (acceptButton) {
            acceptButton.hidden = expanded;
        }
        if (legalButton) {
            legalButton.hidden = !expanded;
        }
    }

    function hideConsentPanel() {
        const panel = document.getElementById('analyticsConsentPanel');
        if (panel) panel.hidden = true;
    }

    function openLegalNotice() {
        const legalModal = document.getElementById('legalModal');
        if (legalModal) {
            hideConsentPanel();
            legalModal.classList.add('active');
            return;
        }

        window.location.href = '/?legal=1#mentions-legales';
    }

    function injectFloatingTrigger() {
        if (!VALID_GA4_ID || document.getElementById('analyticsFloatingTrigger')) return;

        const button = document.createElement('button');
        button.id = 'analyticsFloatingTrigger';
        button.className = 'analytics-floating-trigger';
        button.type = 'button';
        button.textContent = 'Confidentialité';
        button.addEventListener('click', () => showConsentPanel(true));
        document.body.appendChild(button);
    }

    function bindPreferenceButtons() {
        document.querySelectorAll('[data-analytics-preferences]').forEach((button) => {
            button.addEventListener('click', () => showConsentPanel(true));
        });
    }

    function classifyLink(anchor) {
        const rawHref = anchor.getAttribute('href') || '';
        if (!rawHref || rawHref.startsWith('javascript:')) return null;

        if (rawHref.startsWith('#')) {
            return {
                name: 'section_nav_click',
                params: { section_name: rawHref.slice(1) || 'top' }
            };
        }

        if (rawHref.startsWith('mailto:')) {
            return {
                name: 'contact_click',
                params: { contact_type: 'email' }
            };
        }

        let url;
        try {
            url = new URL(anchor.href, window.location.href);
        } catch (error) {
            return null;
        }

        const host = url.hostname.replace(/^www\./, '');
        const sameOrigin = url.origin === window.location.origin;

        if (sameOrigin && url.pathname.startsWith('/ai-studio')) {
            return {
                name: 'ai_studio_open',
                params: { link_type: 'internal' }
            };
        }

        if (host.includes('linkedin.com')) {
            return { name: 'contact_click', params: { contact_type: 'linkedin' } };
        }

        if (host.includes('instagram.com')) {
            return { name: 'contact_click', params: { contact_type: 'instagram' } };
        }

        if (host.includes('t.me') || host.includes('telegram.me')) {
            return { name: 'contact_click', params: { contact_type: 'telegram' } };
        }

        if (!sameOrigin) {
            return {
                name: 'outbound_click',
                params: {
                    link_domain: host,
                    link_type: 'external'
                }
            };
        }

        return null;
    }

    function bindClickTracking() {
        document.addEventListener('click', (event) => {
            const anchor = event.target.closest('a[href]');
            if (!anchor) return;

            const eventData = classifyLink(anchor);
            if (eventData) trackEvent(eventData.name, eventData.params);
        });
    }

    function bindSectionViews() {
        if (!('IntersectionObserver' in window)) return;

        const sections = [...document.querySelectorAll('section[id]')].filter((section) => (
            ['about', 'experience', 'projects', 'services', 'contact'].includes(section.id)
        ));

        if (!sections.length) return;

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;

                const sectionName = entry.target.id;
                if (setSessionMark(`section:${sectionName}`)) {
                    trackEvent('section_view', { section_name: sectionName });
                }

                observer.unobserve(entry.target);
            });
        }, {
            threshold: 0.45
        });

        sections.forEach((section) => observer.observe(section));
    }

    function bindScrollDepth() {
        const thresholds = [50, 75, 90];

        function checkDepth() {
            const doc = document.documentElement;
            const scrollable = doc.scrollHeight - window.innerHeight;
            if (scrollable <= 0) return;

            const depth = Math.round((window.scrollY / scrollable) * 100);
            thresholds.forEach((threshold) => {
                if (depth >= threshold && setSessionMark(`scroll:${threshold}`)) {
                    trackEvent('scroll_depth', { percent_scrolled: threshold });
                }
            });
        }

        window.addEventListener('scroll', checkDepth, { passive: true });
        checkDepth();
    }

    onReady(() => {
        loadCloudflareWebAnalytics();
        injectConsentStyles();
        bindPreferenceButtons();
        bindClickTracking();
        bindSectionViews();
        bindScrollDepth();

        if (state.consent === 'granted') {
            loadGa4();
        } else if (state.consent === 'denied') {
            updateConsent(false);
        } else if (VALID_GA4_ID) {
            showConsentPanel(false);
        }

        injectFloatingTrigger();

        if (window.location.hash === '#mentions-legales' || window.location.search.includes('legal=1')) {
            document.getElementById('legalModal')?.classList.add('active');
        }
    });
})();
