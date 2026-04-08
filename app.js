(function () {
  "use strict";

  var screens = {
    intro: document.getElementById("screen-intro"),
    level1: document.getElementById("screen-level1"),
    level2: document.getElementById("screen-level2"),
    level3: document.getElementById("screen-level3"),
    final: document.getElementById("screen-final"),
    success: document.getElementById("screen-success"),
  };

  var state = {
    playerName: "",
    level1Done: false,
    level2Done: false,
    level3Done: false,
    selectedSpots: new Set(),
    level2Score: 0,
    level2Picked: 0,
    level3Round: 0,
    level3Correct: 0,
    codes: {
      level1: "ERGO7",
      level2: "MENTE3",
      level3: "SAFE9",
    },
    timerSeconds: 20 * 60,
    timerId: null,
  };

  var LEVEL1_CORRECT = ["monitor-bajo", "muneca-doblada", "silla-sin-soporte"];
  var LEVEL3_SCENARIOS = [
    {
      text: "Antes de levantar carga, flexionas rodillas y pides apoyo para peso excesivo.",
      safe: true,
    },
    {
      text: "Para ahorrar tiempo, retiras guardas de seguridad de una maquina.",
      safe: false,
    },
    {
      text: "Reportas inmediatamente un cable energizado expuesto en zona de paso.",
      safe: true,
    },
    {
      text: "Ignoras un derrame en pasillo para no detener la operacion.",
      safe: false,
    },
    {
      text: "Usas EPP adecuado segun riesgo identificado antes de iniciar tarea.",
      safe: true,
    },
    {
      text: "Subes por escalera improvisada sin puntos de apoyo estables.",
      safe: false,
    },
    {
      text: "Aplicas bloqueo y etiquetado antes de intervenir equipo en mantenimiento.",
      safe: true,
    },
  ];

  function showScreen(screenKey) {
    Object.keys(screens).forEach(function (key) {
      screens[key].classList.remove("active");
    });
    screens[screenKey].classList.add("active");
  }

  function normalizeCode(value) {
    return String(value || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
  }

  function updatePlayerLabel() {
    var label = document.getElementById("playerLabel");
    label.textContent = state.playerName ? "Jugador: " + state.playerName : "Jugador: Pendiente";
  }

  function updateObjectiveBoard() {
    var nodes = Array.from(document.querySelectorAll(".objective-node"));
    nodes.forEach(function (node) {
      var goal = node.getAttribute("data-goal");
      var completed =
        (goal === "1" && state.level1Done) ||
        (goal === "2" && state.level2Done) ||
        (goal === "3" && state.level3Done);

      node.classList.toggle("is-complete", completed);
    });
  }

  function setCertificateData() {
    var certName = document.getElementById("certificateName");
    var certDate = document.getElementById("certificateDate");
    var today = new Date();
    var formattedDate = today.toLocaleDateString("es-PE", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    certName.textContent = state.playerName || "Participante";
    certDate.textContent = "Fecha de finalizacion: " + formattedDate;
  }

  function showCodeReveal(text) {
    var panel = document.getElementById("codeReveal");
    panel.textContent = text;
    panel.classList.add("show");
    setTimeout(function () {
      panel.classList.remove("show");
    }, 3200);
  }

  function updateStatusLabel() {
    var statusLabel = document.getElementById("statusLabel");
    if (state.level1Done && state.level2Done && state.level3Done) {
      statusLabel.textContent = "Estado: Listo para validar codigo final";
      return;
    }

    var done = [state.level1Done, state.level2Done, state.level3Done].filter(Boolean).length;
    statusLabel.textContent = "Estado: En curso (" + done + "/3 niveles)";
  }

  function persistProgress() {
    window.ScormService.saveProgress({
      playerName: state.playerName,
      level1Done: state.level1Done,
      level2Done: state.level2Done,
      level3Done: state.level3Done,
      timeLeft: state.timerSeconds,
    });
  }

  function startTimer() {
    var timerLabel = document.getElementById("timerLabel");
    if (state.timerId) {
      clearInterval(state.timerId);
    }

    state.timerId = setInterval(function () {
      state.timerSeconds -= 1;
      if (state.timerSeconds < 0) {
        state.timerSeconds = 0;
      }

      var min = Math.floor(state.timerSeconds / 60)
        .toString()
        .padStart(2, "0");
      var sec = (state.timerSeconds % 60).toString().padStart(2, "0");
      timerLabel.textContent = "Tiempo: " + min + ":" + sec;

      if (state.timerSeconds % 15 === 0) {
        persistProgress();
      }

      if (state.timerSeconds === 0) {
        clearInterval(state.timerId);
        timerLabel.textContent = "Tiempo: 00:00";
      }
    }, 1000);
  }

  function setupIntro() {
    var form = document.getElementById("playerForm");
    var input = document.getElementById("playerNameInput");
    var feedback = document.getElementById("playerFeedback");

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var name = String(input.value || "").trim();
      if (name.length < 4) {
        feedback.className = "feedback error";
        feedback.textContent = "Ingresa nombre y apellido para iniciar.";
        return;
      }

      state.playerName = name;
      updatePlayerLabel();
      feedback.className = "feedback ok";
      feedback.textContent = "Acceso concedido. Iniciando mision...";

      showScreen("level1");
      updateStatusLabel();
      updateObjectiveBoard();
      persistProgress();
    });
  }

  function setupLevel1() {
    var hotspotButtons = Array.from(document.querySelectorAll(".hotspot"));
    var feedback = document.getElementById("level1Feedback");

    hotspotButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-spot");
        if (state.selectedSpots.has(key)) {
          state.selectedSpots.delete(key);
          btn.classList.remove("selected");
        } else {
          state.selectedSpots.add(key);
          btn.classList.add("selected");
        }

        feedback.className = "feedback";
        feedback.textContent = "Has marcado " + state.selectedSpots.size + " de 3 puntos.";
      });
    });

    document.getElementById("checkLevel1Btn").addEventListener("click", function () {
      var selected = Array.from(state.selectedSpots);
      var isValidCount = selected.length === 3;
      var allCorrect =
        isValidCount &&
        LEVEL1_CORRECT.every(function (key) {
          return state.selectedSpots.has(key);
        });

      if (!allCorrect) {
        feedback.className = "feedback error";
        feedback.textContent =
          "Respuesta incorrecta. Debes marcar exactamente los 3 riesgos ergonomicos reales.";
        return;
      }

      state.level1Done = true;
      feedback.className = "feedback ok";
      feedback.textContent = "Nivel superado. Codigo desbloqueado: " + state.codes.level1;
      updateStatusLabel();
      updateObjectiveBoard();
      persistProgress();
      showCodeReveal("Codigo Nivel 1: " + state.codes.level1);

      setTimeout(function () {
        showScreen("level2");
      }, 900);
    });
  }

  function setupLevel2() {
    var cards = Array.from(document.querySelectorAll(".mental-card"));
    var meter = document.getElementById("mentalMeterBar");
    var meterText = document.getElementById("mentalMeterText");
    var feedback = document.getElementById("mentalFeedback");
    var continueBtn = document.getElementById("completeLevel2Btn");
    var resetBtn = document.getElementById("resetLevel2Btn");

    function resetLevel2Board() {
      state.level2Score = 0;
      state.level2Picked = 0;
      meter.style.width = "0%";
      meterText.textContent = "Progreso: 0%";
      feedback.className = "feedback";
      feedback.textContent = "";
      continueBtn.disabled = true;

      cards.forEach(function (card) {
        card.classList.remove("good-picked", "bad-picked", "locked");
      });
    }

    cards.forEach(function (card) {
      card.addEventListener("click", function () {
        if (card.classList.contains("locked")) {
          return;
        }

        var points = Number(card.getAttribute("data-points") || 0);
        var good = card.getAttribute("data-good") === "true";

        state.level2Picked += 1;
        state.level2Score = Math.max(0, Math.min(100, state.level2Score + points));

        meter.style.width = state.level2Score + "%";
        meterText.textContent = "Progreso: " + state.level2Score + "%";

        card.classList.add(good ? "good-picked" : "bad-picked");
        card.classList.add("locked");

        if (good) {
          feedback.className = "feedback ok";
          feedback.textContent = "Buena jugada. Mantienes equilibrio saludable.";
        } else {
          feedback.className = "feedback error";
          feedback.textContent = "Esa accion aumenta riesgo psicosocial. Ajusta estrategia.";
        }

        if (state.level2Score >= 75) {
          continueBtn.disabled = false;
          feedback.className = "feedback ok";
          feedback.textContent =
            "Nivel superado. Equilibrio estabilizado. Puedes avanzar al Nivel 3.";
        } else if (state.level2Picked === cards.length) {
          feedback.className = "feedback error";
          feedback.textContent = "No alcanzaste 75%. Reinicia la actividad para reintentar.";
        }
      });
    });

    continueBtn.addEventListener("click", function () {
      if (continueBtn.disabled) {
        return;
      }

      state.level2Done = true;
      updateStatusLabel();
      updateObjectiveBoard();
      persistProgress();
      showCodeReveal("Codigo Nivel 2: " + state.codes.level2);
      showScreen("level3");
    });

    resetBtn.addEventListener("click", resetLevel2Board);
  }

  function setupLevel3() {
    var prompt = document.getElementById("safetyPrompt");
    var round = document.getElementById("safetyRound");
    var score = document.getElementById("safetyScore");
    var feedback = document.getElementById("safetyFeedback");
    var safeBtn = document.getElementById("safeBtn");
    var riskBtn = document.getElementById("riskBtn");
    
    var safetyActions = document.getElementById("safetyActions");
    var safetyNextActions = document.getElementById("safetyNextActions");
    var continueLevel3Btn = document.getElementById("continueLevel3Btn");
    var resetLevel3Btn = document.getElementById("resetLevel3Btn");

    var scenarios = LEVEL3_SCENARIOS.slice().sort(function () {
      return Math.random() - 0.5;
    });

    function renderRound() {
      safetyActions.style.display = "flex";
      safetyNextActions.style.display = "none";
      continueLevel3Btn.style.display = "inline-block";
      resetLevel3Btn.style.display = "none";
      feedback.textContent = "";

      round.textContent = "Ronda " + (state.level3Round + 1) + " de 5";
      score.textContent = "Aciertos: " + state.level3Correct;
      prompt.textContent = scenarios[state.level3Round].text;
      
      // Añadir animación llamativa
      prompt.className = "safety-prompt";
      void prompt.offsetWidth; // Trigger reflow
      prompt.classList.add("flash", "anim-pop");
    }

    function completeLevel3Game() {
      safetyActions.style.display = "none";
      safetyNextActions.style.display = "flex";
      continueLevel3Btn.style.display = "none";

      if (state.level3Correct < 4) {
        resetLevel3Btn.style.display = "inline-block";
        feedback.className = "feedback error anim-shake";
        feedback.textContent =
          "Resultado " + state.level3Correct + "/5. Necesitas 4 aciertos para desbloquear el codigo.";
        return;
      }

      state.level3Done = true;
      feedback.className = "feedback ok anim-bounce";
      feedback.textContent =
        "Nivel superado con " + state.level3Correct + "/5. Codigo desbloqueado: " + state.codes.level3;
      updateStatusLabel();
      updateObjectiveBoard();
      persistProgress();
      showCodeReveal("Codigo Nivel 3: " + state.codes.level3);

      document.getElementById("codesHint").textContent =
        "Codigos obtenidos: " +
        state.codes.level1 +
        " - " +
        state.codes.level2 +
        " - " +
        state.codes.level3;

      setTimeout(function () {
        showScreen("final");
      }, 1500);
    }

    function answerLevel3(answerSafe) {
      if (state.level3Round >= 5) {
        return;
      }

      var current = scenarios[state.level3Round];
      var correct = current.safe === answerSafe;
      if (correct) {
        state.level3Correct += 1;
        feedback.className = "feedback ok anim-bounce";
        feedback.innerHTML = "<strong>¡Correcto!</strong> Buena elección.";
      } else {
        feedback.className = "feedback error anim-shake";
        feedback.innerHTML = "<strong>Incorrecto.</strong> Debemos mejorar esto.";
      }

      // Ocultar opciones, mostrar continuar
      safetyActions.style.display = "none";
      safetyNextActions.style.display = "flex";
      continueLevel3Btn.style.display = "inline-block";
      resetLevel3Btn.style.display = "none";

      state.level3Round += 1;
    }

    continueLevel3Btn.addEventListener("click", function () {
      if (state.level3Round >= 5) {
        completeLevel3Game();
      } else {
        renderRound();
      }
    });

    resetLevel3Btn.addEventListener("click", function () {
      state.level3Round = 0;
      state.level3Correct = 0;
      scenarios = LEVEL3_SCENARIOS.slice().sort(function () {
        return Math.random() - 0.5;
      });
      renderRound();
    });

    safeBtn.addEventListener("click", function () {
      answerLevel3(true);
    });

    riskBtn.addEventListener("click", function () {
      answerLevel3(false);
    });

    renderRound();
  }

  function setupFinalScreen() {
    var form = document.getElementById("finalForm");
    var input = document.getElementById("finalCodeInput");
    var feedback = document.getElementById("finalFeedback");

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      if (!(state.level1Done && state.level2Done && state.level3Done)) {
        feedback.className = "feedback error";
        feedback.textContent = "Debes completar los 3 niveles antes de validar.";
        return;
      }

      var expectedCode = [state.codes.level1, state.codes.level2, state.codes.level3].join("-");
      var entered = String(input.value || "").trim();

      if (normalizeCode(entered) !== normalizeCode(expectedCode)) {
        feedback.className = "feedback error";
        feedback.textContent =
          "Codigo incorrecto. Puedes usar guiones o espacios, pero el contenido debe coincidir.";
        return;
      }

      feedback.className = "feedback ok";
      feedback.textContent = "Codigo correcto. Escape Room completado.";

      // Marcado de completion para LMS SCORM 1.2.
      window.ScormService.complete();
      window.ScormService.saveProgress({
        playerName: state.playerName,
        level1Done: true,
        level2Done: true,
        level3Done: true,
        completed: true,
      });

      updateStatusLabel();
      setCertificateData();
      showScreen("success");
    });
  }

  function setupSuccessScreen() {
    document.getElementById("printCertificateBtn").addEventListener("click", function () {
      window.print();
    });

    document.getElementById("restartBtn").addEventListener("click", function () {
      window.location.reload();
    });
  }

  function boot() {
    window.ScormService.init();

    var learnerName = window.ScormService.getLearnerName();
    if (learnerName) {
      state.playerName = learnerName;
      var nameInput = document.getElementById("playerNameInput");
      nameInput.value = learnerName;
    }

    setupIntro();
    setupLevel1();
    setupLevel2();
    setupLevel3();
    setupFinalScreen();
    setupSuccessScreen();

    startTimer();
    updatePlayerLabel();
    updateStatusLabel();
    updateObjectiveBoard();
    setCertificateData();
    persistProgress();

    window.addEventListener("beforeunload", function () {
      window.ScormService.quit();
    });
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
