/* ═══════════════════════════════════════════════
   AI PROMPT OPTIMIZER — app.js
   Frontend logic: API calls, UI state, animations
═══════════════════════════════════════════════ */

// ── DOM References ──
const promptInput = document.getElementById("prompt-input");
const charUsed = document.getElementById("char-used");
const optimizeBtn = document.getElementById("optimize-btn");
const loadingState = document.getElementById("loading-state");
const loadingMessage = document.getElementById("loading-message");
const errorState = document.getElementById("error-state");
const errorMessage = document.getElementById("error-message");
const dismissError = document.getElementById("dismiss-error");
const resultsSection = document.getElementById("results-section");
const optimizedText = document.getElementById("optimized-prompt-text");
const explanationText = document.getElementById("explanation-text");
const tipsText = document.getElementById("tips-text");
const copyBtn = document.getElementById("copy-btn");
const copyIcon = document.getElementById("copy-icon");
const checkIcon = document.getElementById("check-icon");
const copyLabel = document.getElementById("copy-label");
const resetBtn = document.getElementById("reset-btn");
const tokensBadge = document.getElementById("tokens-badge");
const tokenCount = document.getElementById("token-count");
const bgCanvas = document.getElementById("bg-canvas");

// ── State ──
let isLoading = false;
let currentOptimizedPrompt = "";

// Loading messages cycle
const loadingMessages = [
  "Analyzing your prompt...",
  "Applying RTCO formula...",
  "Structuring Role & Task...",
  "Adding Context & Output format...",
  "Polishing the final prompt...",
];
let loadingInterval = null;

// ── Canvas Background ──
(function initCanvas() {
  const ctx = bgCanvas.getContext("2d");
  let width, height, particles;

  function resize() {
    width = bgCanvas.width = window.innerWidth;
    height = bgCanvas.height = window.innerHeight;
  }

  function createParticles() {
    particles = Array.from({ length: 60 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.5 + 0.3,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      opacity: Math.random() * 0.4 + 0.1,
    }));
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    particles.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(245, 158, 11, ${p.opacity})`;
      ctx.fill();

      p.x += p.vx;
      p.y += p.vy;

      if (p.x < 0) p.x = width;
      if (p.x > width) p.x = 0;
      if (p.y < 0) p.y = height;
      if (p.y > height) p.y = 0;
    });
    requestAnimationFrame(draw);
  }

  resize();
  createParticles();
  draw();
  window.addEventListener("resize", () => {
    resize();
    createParticles();
  });
})();

// ── Character Counter ──
promptInput.addEventListener("input", () => {
  const len = promptInput.value.length;
  charUsed.textContent = len;

  const charCountEl = charUsed.closest(".char-count");
  charCountEl.classList.remove("warning", "danger");
  if (len > 2500) charCountEl.classList.add("danger");
  else if (len > 2000) charCountEl.classList.add("warning");
});

// ── Keyboard shortcut: Ctrl/Cmd + Enter ──
promptInput.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    if (!isLoading) handleOptimize();
  }
});

// ── Optimize Button ──
optimizeBtn.addEventListener("click", handleOptimize);

// ── Dismiss Error ──
dismissError.addEventListener("click", () => {
  errorState.classList.add("hidden");
});

// ── Reset / Try Another ──
resetBtn.addEventListener("click", () => {
  resultsSection.classList.add("hidden");
  promptInput.value = "";
  charUsed.textContent = "0";
  promptInput
    .closest(".input-card")
    .scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => promptInput.focus(), 400);
});

// ── Copy Button ──
copyBtn.addEventListener("click", async () => {
  if (!currentOptimizedPrompt) return;
  try {
    await navigator.clipboard.writeText(currentOptimizedPrompt);
    showCopiedState();
  } catch {
    // Fallback
    const ta = document.createElement("textarea");
    ta.value = currentOptimizedPrompt;
    ta.style.cssText = "position:fixed;opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    showCopiedState();
  }
});

function showCopiedState() {
  copyBtn.classList.add("copied");
  copyIcon.classList.add("hidden");
  checkIcon.classList.remove("hidden");
  copyLabel.textContent = "Copied!";
  setTimeout(() => {
    copyBtn.classList.remove("copied");
    copyIcon.classList.remove("hidden");
    checkIcon.classList.add("hidden");
    copyLabel.textContent = "Copy Prompt";
  }, 2000);
}

// ── Main Optimize Handler ──
async function handleOptimize() {
  const prompt = promptInput.value.trim();

  // Validation
  if (!prompt) {
    shakeElement(promptInput);
    promptInput.focus();
    showError("Please enter a prompt before optimizing.");
    return;
  }

  if (prompt.length < 5) {
    shakeElement(promptInput);
    showError("Your prompt is too short. Please write at least 5 characters.");
    return;
  }

  setLoading(true);
  hideError();
  resultsSection.classList.add("hidden");

  try {
    const response = await fetch("/api/optimize.js", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || `Server error: ${response.status}`);
    }

    displayResults(data);
  } catch (err) {
    const msg =
      err.message || "An unexpected error occurred. Please try again.";
    showError(msg);
    console.error("Optimize error:", err);
  } finally {
    setLoading(false);
  }
}

// ── Display Results ──
function displayResults(data) {
  currentOptimizedPrompt = data.optimizedPrompt;

  // Optimized prompt
  optimizedText.textContent = data.optimizedPrompt;

  // Explanation — render bullet lines
  explanationText.innerHTML = renderBullets(data.explanation);

  // Tips — render bullet lines
  tipsText.innerHTML = renderBullets(data.tips);

  // Tokens badge
  if (data.tokensUsed) {
    tokenCount.textContent = data.tokensUsed.toLocaleString();
    tokensBadge.classList.remove("hidden");
  }

  // Show results with animation
  resultsSection.classList.remove("hidden");
  resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ── Render Bullet Points ──
function renderBullets(text) {
  if (!text) return "";
  const lines = text.split("\n").filter((l) => l.trim());
  return lines
    .map((line) => {
      const clean = line.replace(/^[•\-\*]\s*/, "").trim();
      if (!clean) return "";
      return `<div class="bullet-line"><span class="bullet-dot">•</span><span>${escapeHtml(clean)}</span></div>`;
    })
    .join("");
}

// ── Escape HTML ──
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── Loading State ──
function setLoading(state) {
  isLoading = state;
  optimizeBtn.disabled = state;

  if (state) {
    loadingState.classList.remove("hidden");
    startLoadingMessages();
    optimizeBtn.querySelector(".btn-text").textContent = "Optimizing...";
  } else {
    loadingState.classList.add("hidden");
    stopLoadingMessages();
    optimizeBtn.querySelector(".btn-text").textContent = "Optimize Prompt";
  }
}

function startLoadingMessages() {
  let i = 0;
  loadingMessage.textContent = loadingMessages[0];
  loadingInterval = setInterval(() => {
    i = (i + 1) % loadingMessages.length;
    loadingMessage.style.opacity = "0";
    setTimeout(() => {
      loadingMessage.textContent = loadingMessages[i];
      loadingMessage.style.opacity = "1";
    }, 150);
  }, 1800);
}

function stopLoadingMessages() {
  clearInterval(loadingInterval);
  loadingInterval = null;
}

// ── Error Helpers ──
function showError(msg) {
  errorMessage.textContent = msg;
  errorState.classList.remove("hidden");
  errorState.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function hideError() {
  errorState.classList.add("hidden");
}

// ── Shake Animation ──
function shakeElement(el) {
  el.style.animation = "none";
  el.offsetHeight; // reflow
  el.style.animation = "shake 0.4s ease";
  setTimeout(() => {
    el.style.animation = "";
  }, 400);
}

// Inject shake keyframes
const shakeStyle = document.createElement("style");
shakeStyle.textContent = `
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-6px); }
  40% { transform: translateX(6px); }
  60% { transform: translateX(-4px); }
  80% { transform: translateX(4px); }
}
`;
document.head.appendChild(shakeStyle);

// ── Loading message transition style ──
const transStyle = document.createElement("style");
transStyle.textContent = `
#loading-message {
  transition: opacity 0.15s ease;
}
`;
document.head.appendChild(transStyle);

// ── Auto-focus on load ──
window.addEventListener("load", () => {
  promptInput.focus();
});
