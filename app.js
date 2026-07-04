(() => {
  'use strict';

  const FALLBACK_QUESTIONS = [
    {
      id: 1,
      categoria: 'Reglamento del Escalafón',
      dificultad: 'Básico',
      pregunta: 'Según el artículo 1, ¿qué es el Escalafón Nacional del Servicio de Educación?',
      opciones: [
        'Un registro sistemático, permanente y centralizado de datos personales y profesionales.',
        'Una evaluación oral aplicada solo a directores de unidades educativas.',
        'Un calendario anual de actividades pedagógicas del Ministerio de Educación.',
        'Una lista voluntaria de docentes sin efectos administrativos.'
      ],
      correcta: 0,
      fundamento: 'Artículo 1',
      explicacion: 'El Escalafón es un registro sistemático, permanente y centralizado de datos personales y profesionales de maestros y funcionarios del servicio educativo.'
    }
  ];

  const STORAGE_KEY = 'simulador-magisterio-v1';
  const TOTAL_TIME_SECONDS = 2 * 60 * 60 + 10 * 60;
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

  const els = {
    body: document.body,
    menuButton: document.getElementById('menuButton'),
    timer: document.getElementById('timer'),
    timerToggle: document.getElementById('timerToggle'),
    timerIcon: document.getElementById('timerIcon'),
    counter: document.getElementById('counter'),
    progressRing: document.getElementById('progressRing'),
    progressPercent: document.getElementById('progressPercent'),
    category: document.getElementById('category'),
    questionNumber: document.getElementById('questionNumber'),
    difficulty: document.getElementById('difficulty'),
    questionText: document.getElementById('questionText'),
    sourceText: document.getElementById('sourceText'),
    answers: document.getElementById('answers'),
    feedback: document.getElementById('feedback'),
    feedbackTitle: document.getElementById('feedbackTitle'),
    feedbackText: document.getElementById('feedbackText'),
    score: document.getElementById('score'),
    scoreDetail: document.getElementById('scoreDetail'),
    readQuestion: document.getElementById('readQuestion'),
    readExplanation: document.getElementById('readExplanation'),
    stopVoice: document.getElementById('stopVoice'),
    nextQuestion: document.getElementById('nextQuestion'),
    autoRead: document.getElementById('autoRead'),
    voiceSelect: document.getElementById('voiceSelect'),
    rateRange: document.getElementById('rateRange'),
    rateValue: document.getElementById('rateValue'),
    readAllCurrent: document.getElementById('readAllCurrent'),
    shuffleQuestions: document.getElementById('shuffleQuestions'),
    restartExam: document.getElementById('restartExam'),
    answerTemplate: document.getElementById('answerTemplate')
  };

  const state = {
    questions: [],
    current: 0,
    score: 0,
    answered: false,
    selectedAnswer: null,
    log: [],
    timeLeft: TOTAL_TIME_SECONDS,
    timerId: null,
    timerRunning: false,
    voices: [],
    voiceURI: '',
    rate: 0.95,
    autoRead: false,
    stopRequested: false
  };

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    restorePreferences();
    bindEvents();
    setupVoices();
    await loadQuestions();
    restoreProgress();
    if (state.log.length >= state.questions.length && state.questions.length > 0) {
      renderFinish();
    } else {
      renderQuestion();
    }
    updateTimer();
    updateScore();
    registerServiceWorker();
  }

  function bindEvents() {
    els.menuButton.addEventListener('click', () => els.body.classList.toggle('panel-open'));

    els.timerToggle.addEventListener('click', () => {
      state.timerRunning ? pauseTimer() : startTimer();
    });

    els.readQuestion.addEventListener('click', () => speakCurrentQuestion(true));
    els.readAllCurrent.addEventListener('click', () => speakCurrentQuestion(true));
    els.readExplanation.addEventListener('click', () => speakExplanation(true));
    els.stopVoice.addEventListener('click', stopSpeech);
    els.nextQuestion.addEventListener('click', nextQuestion);

    els.autoRead.addEventListener('change', () => {
      state.autoRead = els.autoRead.checked;
      savePreferences();
      if (state.autoRead) speakCurrentQuestion(true);
    });

    els.voiceSelect.addEventListener('change', () => {
      state.voiceURI = els.voiceSelect.value;
      savePreferences();
      speak('Voz seleccionada para el simulador.', { reset: true });
    });

    els.rateRange.addEventListener('input', () => {
      state.rate = Number(els.rateRange.value);
      els.rateValue.textContent = state.rate.toFixed(2);
      savePreferences();
    });

    els.shuffleQuestions.addEventListener('click', () => {
      stopSpeech();
      state.questions = shuffle([...state.questions]);
      restartExam(false);
      speak('Preguntas mezcladas. Comenzamos nuevamente.', { reset: true });
    });

    els.restartExam.addEventListener('click', () => restartExam(true));

    document.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['a', 'b', 'c', 'd'].includes(key)) {
        const index = LETTERS.indexOf(key.toUpperCase());
        const answer = els.answers.querySelector(`[data-index="${index}"]`);
        if (answer) answer.click();
      }
      if (key === 'n') nextQuestion();
      if (key === 'l') speakCurrentQuestion(true);
      if (key === 'escape') stopSpeech();
    });
  }

  async function loadQuestions() {
    els.questionText.textContent = 'Cargando preguntas con AJAX...';
    try {
      state.questions = await ajaxJSON('preguntas.json');
      if (!Array.isArray(state.questions) || state.questions.length === 0) {
        throw new Error('El archivo JSON no contiene preguntas.');
      }
    } catch (error) {
      console.warn('No se pudo cargar preguntas.json. Se usa banco mínimo interno.', error);
      state.questions = FALLBACK_QUESTIONS;
      els.sourceText.textContent = 'Aviso: no se pudo cargar el JSON externo. Revisa que la página se abra desde servidor o GitHub Pages.';
    }
  }

  function ajaxJSON(url) {
    if ('fetch' in window) {
      return fetch(url, { cache: 'no-cache' }).then((response) => {
        if (!response.ok) throw new Error(`Error HTTP ${response.status}`);
        return response.json();
      });
    }

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.responseType = 'json';
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(xhr.response || JSON.parse(xhr.responseText));
        } else {
          reject(new Error(`Error AJAX ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error('Error de red AJAX'));
      xhr.send();
    });
  }

  function renderQuestion() {
    const question = getCurrentQuestion();
    if (!question) {
      renderFinish();
      return;
    }

    state.answered = false;
    state.selectedAnswer = null;
    els.feedback.hidden = true;
    els.feedbackTitle.textContent = '';
    els.feedbackText.textContent = '';
    els.category.textContent = question.categoria || 'Normativa Básica';
    els.questionNumber.textContent = `Pregunta ${state.current + 1} de ${state.questions.length}`;
    els.difficulty.textContent = question.dificultad || 'Nivel demo';
    els.questionText.textContent = question.pregunta;
    els.sourceText.textContent = `Fuente: ${question.fundamento || 'Reglamento del Escalafón Nacional'}`;

    els.answers.innerHTML = '';
    question.opciones.forEach((answerText, index) => {
      const node = els.answerTemplate.content.cloneNode(true);
      const button = node.querySelector('.answer');
      button.dataset.index = String(index);
      button.setAttribute('aria-label', `Opción ${LETTERS[index]}: ${answerText}`);
      node.querySelector('.letter').textContent = LETTERS[index];
      node.querySelector('.answer-text').textContent = answerText;
      button.addEventListener('click', () => selectAnswer(index));
      els.answers.appendChild(node);
    });

    updateProgress();
    updateScore();

    if (state.autoRead) {
      window.setTimeout(() => speakCurrentQuestion(true), 350);
    }
  }

  function selectAnswer(index) {
    if (state.answered) return;

    const question = getCurrentQuestion();
    const buttons = [...els.answers.querySelectorAll('.answer')];
    const correctIndex = Number(question.correcta);
    const isCorrect = index === correctIndex;

    state.answered = true;
    state.selectedAnswer = index;
    if (isCorrect) state.score += 1;

    buttons.forEach((button, buttonIndex) => {
      button.disabled = true;
      if (buttonIndex === correctIndex) button.classList.add('correct');
      if (buttonIndex === index && !isCorrect) button.classList.add('wrong');
    });

    const correctLabel = LETTERS[correctIndex];
    const correctText = question.opciones[correctIndex];
    const feedbackTitle = isCorrect ? '✅ Correcto' : '❌ Incorrecto';
    const feedbackText = isCorrect
      ? `Respuesta correcta: opción ${correctLabel}. ${question.explicacion}`
      : `La respuesta correcta es la opción ${correctLabel}: ${correctText}. ${question.explicacion}`;

    els.feedback.hidden = false;
    els.feedbackTitle.textContent = feedbackTitle;
    els.feedbackText.textContent = feedbackText;

    state.log.push({
      questionId: question.id,
      selected: index,
      correct: correctIndex,
      isCorrect,
      date: new Date().toISOString()
    });

    updateProgress();
    updateScore();
    saveProgress();
    playTone(isCorrect);
    speakFeedback(isCorrect, correctLabel, correctText, question.explicacion);
  }

  function nextQuestion() {
    stopSpeech();
    if (!state.questions.length) return;

    if (state.current < state.questions.length - 1) {
      state.current += 1;
      renderQuestion();
      saveProgress();
    } else {
      renderFinish();
    }
  }

  function renderFinish() {
    stopSpeech();
    pauseTimer();
    const total = state.questions.length;
    const percent = total ? Math.round((state.score / total) * 100) : 0;

    els.category.textContent = 'Simulacro finalizado';
    els.questionNumber.textContent = 'Resultado final';
    els.difficulty.textContent = `${percent}%`;
    els.questionText.textContent = `Tu puntaje es ${state.score} de ${total}.`;
    els.sourceText.textContent = 'Puedes reiniciar, mezclar o editar preguntas.json para agregar más preguntas.';
    els.answers.innerHTML = '';
    els.feedback.hidden = false;
    els.feedbackTitle.textContent = percent >= 70 ? 'Resultado satisfactorio' : 'Sigue practicando';
    els.feedbackText.textContent = `Respuestas correctas: ${state.score}. Respuestas incorrectas: ${total - state.score}.`;
    updateProgress(true);
    updateScore();
    speak(`Simulacro finalizado. Tu puntaje es ${state.score} de ${total}.`, { reset: true });
  }

  function restartExam(announce = true) {
    stopSpeech();
    pauseTimer();
    state.current = 0;
    state.score = 0;
    state.answered = false;
    state.selectedAnswer = null;
    state.log = [];
    state.timeLeft = TOTAL_TIME_SECONDS;
    updateTimer();
    saveProgress();
    renderQuestion();
    if (announce) speak('Simulacro reiniciado.', { reset: true });
  }

  function getCurrentQuestion() {
    return state.questions[state.current];
  }

  function buildQuestionSpeech(question = getCurrentQuestion()) {
    if (!question) return [];
    const pieces = [`Pregunta ${state.current + 1}. ${question.pregunta}`];
    question.opciones.forEach((option, index) => {
      pieces.push(`Opción ${LETTERS[index]}. ${option}`);
    });
    return pieces;
  }

  function speakCurrentQuestion(reset = false) {
    const pieces = buildQuestionSpeech();
    return speakSequence(pieces, reset);
  }

  function speakExplanation(reset = false) {
    const question = getCurrentQuestion();
    if (!question) return;
    const correctIndex = Number(question.correcta);
    const text = `La respuesta correcta es opción ${LETTERS[correctIndex]}: ${question.opciones[correctIndex]}. Explicación: ${question.explicacion}`;
    return speak(text, { reset });
  }

  function speakFeedback(isCorrect, correctLabel, correctText, explanation) {
    const text = isCorrect
      ? `Correcto. La respuesta correcta es opción ${correctLabel}. ${explanation}`
      : `Incorrecto. La respuesta correcta es opción ${correctLabel}: ${correctText}. ${explanation}`;
    speak(text, { reset: true });
  }

  async function speakSequence(items, reset = false) {
    if (!supportsSpeech()) {
      alert('Este navegador no tiene lectura por voz disponible. Prueba con Chrome o Edge en Android o computadora.');
      return;
    }

    if (reset) stopSpeech();
    state.stopRequested = false;

    for (const item of items) {
      if (state.stopRequested) break;
      await speak(item, { reset: false });
    }
  }

  function speak(text, options = {}) {
    if (!supportsSpeech()) return Promise.resolve();
    if (options.reset) window.speechSynthesis.cancel();

    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'es-BO';
      utterance.rate = state.rate;
      utterance.pitch = 1;
      utterance.volume = 1;

      const selectedVoice = state.voices.find((voice) => voice.voiceURI === state.voiceURI)
        || state.voices.find((voice) => voice.lang && voice.lang.toLowerCase().startsWith('es'))
        || null;

      if (selectedVoice) utterance.voice = selectedVoice;

      utterance.onend = resolve;
      utterance.onerror = resolve;
      window.speechSynthesis.speak(utterance);
    });
  }

  function stopSpeech() {
    state.stopRequested = true;
    if (supportsSpeech()) window.speechSynthesis.cancel();
  }

  function supportsSpeech() {
    return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  }

  function setupVoices() {
    if (!supportsSpeech()) {
      els.voiceSelect.innerHTML = '<option>Voz no disponible</option>';
      els.voiceSelect.disabled = true;
      return;
    }

    const load = () => {
      state.voices = window.speechSynthesis.getVoices();
      const spanishVoices = state.voices.filter((voice) => voice.lang && voice.lang.toLowerCase().startsWith('es'));
      const options = spanishVoices.length ? spanishVoices : state.voices;

      els.voiceSelect.innerHTML = '';
      options.forEach((voice) => {
        const option = document.createElement('option');
        option.value = voice.voiceURI;
        option.textContent = `${voice.name} (${voice.lang})`;
        els.voiceSelect.appendChild(option);
      });

      if (state.voiceURI && options.some((voice) => voice.voiceURI === state.voiceURI)) {
        els.voiceSelect.value = state.voiceURI;
      } else if (options[0]) {
        state.voiceURI = options[0].voiceURI;
        els.voiceSelect.value = state.voiceURI;
      }
    };

    load();
    window.speechSynthesis.onvoiceschanged = load;
  }

  function playTone(isCorrect) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = isCorrect ? 740 : 190;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.18);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.2);
  }

  function startTimer() {
    if (state.timerRunning) return;
    state.timerRunning = true;
    els.timerIcon.textContent = '⏸';
    state.timerId = window.setInterval(() => {
      state.timeLeft -= 1;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        updateTimer();
        renderFinish();
        return;
      }
      updateTimer();
      saveProgress();
    }, 1000);
  }

  function pauseTimer() {
    state.timerRunning = false;
    els.timerIcon.textContent = '▶';
    if (state.timerId) window.clearInterval(state.timerId);
    state.timerId = null;
  }

  function updateTimer() {
    els.timer.textContent = secondsToClock(state.timeLeft);
  }

  function secondsToClock(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
  }

  function updateProgress(forceDone = false) {
    const total = state.questions.length || 1;
    const answeredCount = forceDone ? total : state.current + (state.answered ? 1 : 0);
    const percent = Math.min(100, Math.round((answeredCount / total) * 100));
    const degrees = (percent / 100) * 360;

    els.counter.textContent = `${Math.min(answeredCount, total)}/${total}`;
    els.progressPercent.textContent = `${percent}%`;
    els.progressRing.style.background = `conic-gradient(var(--green-600) ${degrees}deg, rgba(12, 31, 64, .15) ${degrees}deg)`;
  }

  function updateScore() {
    const total = state.questions.length || 0;
    els.score.textContent = `${state.score}/${total}`;
    const answered = state.log.length;
    els.scoreDetail.textContent = answered
      ? `${answered} respondidas. ${state.score} correctas y ${answered - state.score} incorrectas.`
      : 'Responde para iniciar tu registro.';
  }

  function savePreferences() {
    localStorage.setItem(`${STORAGE_KEY}:prefs`, JSON.stringify({
      autoRead: state.autoRead,
      voiceURI: state.voiceURI,
      rate: state.rate
    }));
  }

  function restorePreferences() {
    const raw = localStorage.getItem(`${STORAGE_KEY}:prefs`);
    if (raw) {
      try {
        const prefs = JSON.parse(raw);
        state.autoRead = Boolean(prefs.autoRead);
        state.voiceURI = prefs.voiceURI || '';
        state.rate = Number(prefs.rate || 0.95);
      } catch (_) {
        // Si hay preferencias antiguas dañadas, se ignoran.
      }
    }
    els.autoRead.checked = state.autoRead;
    els.rateRange.value = String(state.rate);
    els.rateValue.textContent = state.rate.toFixed(2);
  }

  function restoreProgress() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw);
      const log = Array.isArray(saved.log) ? saved.log : [];
      state.log = log;
      state.score = log.filter((item) => item.isCorrect).length;
      state.current = Math.min(log.length, Math.max(0, state.questions.length - 1));
      state.timeLeft = Number.isFinite(saved.timeLeft) ? Math.max(0, saved.timeLeft) : TOTAL_TIME_SECONDS;
    } catch (_) {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      current: state.current,
      score: state.score,
      log: state.log,
      timeLeft: state.timeLeft
    }));
  }

  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (!location.protocol.startsWith('http')) return;
    navigator.serviceWorker.register('sw.js').catch((error) => {
      console.info('Service Worker no registrado:', error);
    });
  }
})();
