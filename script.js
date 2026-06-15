document.addEventListener("DOMContentLoaded", main);

function main() {
    const refreshTimeInput = document.getElementById('refreshTime');
    const durationInput = document.getElementById('duration');
    const percentageElapsed = document.getElementById('percentageElapsed');
    const timeElapsed = document.getElementById('timeElapsed');
    const percentageRemaining = document.getElementById('percentageRemaining');
    const timeRemaining = document.getElementById('timeRemaining');
    const elapsedContainer = document.getElementById('elapsedContainer');
    const remainingContainer = document.getElementById('remainingContainer');

    // Recupera da sessione o imposta default
    const savedRefresh = localStorage.getItem('quotaRefreshTime');
    const savedDuration = localStorage.getItem('quotaDuration');

    if (savedRefresh) {
        refreshTimeInput.value = savedRefresh;
    } else {
        const defaultNext = new Date(Date.now() + 5 * 60 * 60 * 1000);
        refreshTimeInput.value = `${String(defaultNext.getHours()).padStart(2, '0')}:${String(defaultNext.getMinutes()).padStart(2, '0')}`;
    }

    if (savedDuration) {
        durationInput.value = savedDuration;
    }

    function formatTime(ms) {
        if (ms <= 0) return "00:00:00";

        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        return [
            String(hours).padStart(2, '0'),
            String(minutes).padStart(2, '0'),
            String(seconds).padStart(2, '0')
        ].join(':');
    }

    function updatePercentage() {
        if (!refreshTimeInput.value || !durationInput.value) return;

        localStorage.setItem('quotaRefreshTime', refreshTimeInput.value);
        localStorage.setItem('quotaDuration', durationInput.value);

        const [nextHours, nextMinutes] = refreshTimeInput.value.split(':').map(Number);
        const durationHours = parseFloat(durationInput.value);
        const now = new Date();

        // Imposta la data del prossimo refresh riferita a oggi
        let nextRefreshDate = new Date();
        nextRefreshDate.setHours(nextHours, nextMinutes, 0, 0);

        // Se l'ora del prossimo refresh inserita è inferiore a quella attuale, scadrà domani
        if (nextRefreshDate < now) {
            nextRefreshDate.setDate(nextRefreshDate.getDate() + 1);
        }

        // Calcola l'inizio dello slot andando a ritroso
        const durationMs = durationHours * 60 * 60 * 1000;
        const startSlotDate = new Date(nextRefreshDate.getTime() - durationMs);

        // Stato 1: Lo slot non è ancora iniziato (l'ora attuale è precedente all'inizio calcolato)
        if (now < startSlotDate) {
            percentageElapsed.innerText = "0.0%";
            timeElapsed.innerText = "00:00:00";
            elapsedContainer.style.background = `conic-gradient(var(--border-color) 100%, transparent 0)`;
            
            percentageRemaining.innerText = "100.0%";
            timeRemaining.innerText = formatTime(durationMs);
            remainingContainer.style.background = `conic-gradient(#3b82f6 100%, transparent 0)`;
            return;
        }

        // Stato 2: Lo slot è scaduto
        if (now >= nextRefreshDate) {
            percentageElapsed.innerText = "100.0%";
            timeElapsed.innerText = formatTime(durationMs);
            elapsedContainer.style.background = `conic-gradient(#10b981 100%, transparent 0)`;
            
            percentageRemaining.innerText = "0.0%";
            timeRemaining.innerText = "00:00:00";
            remainingContainer.style.background = `conic-gradient(var(--border-color) 100%, transparent 0)`;
            return;
        }

        // Stato 3: In corso. Calcolo avanzamento e tempo rimanente
        const msElapsedVal = now - startSlotDate;
        const msRemainingVal = nextRefreshDate - now;

        const percElapsed = (msElapsedVal / durationMs) * 100;
        const percRemaining = (msRemainingVal / durationMs) * 100;

        const TO_FIXED = 4
        // Aggiorna la UI
        percentageElapsed.innerText = `${percElapsed.toFixed(TO_FIXED)}%`;
        timeElapsed.innerText = formatTime(msElapsedVal);
        elapsedContainer.style.background = `conic-gradient(#10b981 ${percElapsed}%, var(--border-color) ${percElapsed}%)`;
        
        percentageRemaining.innerText = `${percRemaining.toFixed(TO_FIXED)}%`;
        timeRemaining.innerText = formatTime(msRemainingVal);
        remainingContainer.style.background = `conic-gradient(#3b82f6 ${percRemaining}%, var(--border-color) ${percRemaining}%)`;
    }

    // Event listeners per aggiornamento immediato al cambio input
    refreshTimeInput.addEventListener('input', updatePercentage);
    durationInput.addEventListener('input', updatePercentage);
    document.querySelector(".pip-btn").addEventListener("click", openPipWindow)

    // Polling al secondo per aggiornare il countdown in tempo reale
    setInterval(updatePercentage, 62);

    // Esecuzione immediata al caricamento della pagina
    updatePercentage();
}

async function openPipWindow() {
  const widget = document.getElementById('dw');
  let pipWindow;

  if ('documentPictureInPicture' in window) {
    pipWindow = await window.documentPictureInPicture.requestWindow({ width: 400, height: 300 });
  } else {
    // Fallback window.open
    pipWindow = window.open("", "PiPFallback", "width=400,height=300,menubar=no,toolbar=no");
  }

  if (pipWindow) {
    // 1. Copia gli stili
    [...document.styleSheets].forEach((styleSheet) => {
      try {
        if (styleSheet.href) {
          // Fogli di stile esterni (link)
          const link = pipWindow.document.createElement('link');
          link.rel = 'stylesheet';
          link.href = styleSheet.href;
          pipWindow.document.head.append(link);
        } else {
          // Stili interni (tag style)
          const rules = [...styleSheet.cssRules].map((rule) => rule.cssText).join('');
          const style = pipWindow.document.createElement('style');
          style.textContent = rules;
          pipWindow.document.head.append(style);
        }
      } catch (e) {
        // Gestione per domini cross-origin che potrebbero bloccare l'accesso alle regole
        if (styleSheet.href) {
          const link = pipWindow.document.createElement('link');
          link.rel = 'stylesheet';
          link.href = styleSheet.href;
          pipWindow.document.head.append(link);
        }
      }
    });

    // 2. Sposta il widget
    pipWindow.document.body.innerHTML = ""
    pipWindow.document.body.append(widget);

    // 3. Gestisci la chiusura per riportare il widget a casa
    const handleClose = () => {
      document.body.append(widget);
    };
    
    pipWindow.addEventListener('pagehide', handleClose); // Per PiP API
    pipWindow.addEventListener('beforeunload', handleClose); // Per window.open
  }
}


