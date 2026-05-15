// ------------------ UI 渲染（纯 DOM 操作，不写状态）------------------

let currentView = null;

function switchMode(mode) {
    if (currentView) onExitView(currentView);
    onEnterView(mode);

    document.getElementById('splash-view').classList.add('hidden');
    document.getElementById('overview-view').classList.add('hidden');
    document.getElementById('flash-view').classList.add('hidden');
    document.getElementById('quiz-view').classList.add('hidden');
    document.getElementById('challenge-view').classList.add('hidden');

    document.getElementById('mode-challenge').classList.remove('active');
    document.getElementById('mode-learn').classList.remove('active');
    document.getElementById('mode-overview').classList.remove('active');

    const headerBar = document.getElementById('header-bar');
    const bottomBar = document.querySelector('.bottom-bar');
    if (headerBar) headerBar.classList.remove('show');
    if (bottomBar) bottomBar.style.display = '';

    if (mode === 'splash') {
        document.getElementById('splash-view').classList.remove('hidden');
        if (bottomBar) bottomBar.style.display = 'none';
    } else if (mode === 'overview') {
        document.getElementById('overview-view').classList.remove('hidden');
        document.getElementById('mode-overview').classList.add('active');
        if (headerBar) headerBar.classList.add('show');
        if (currentWords.length) { updateStats(); renderTestStats(); }
        else { showNoWordsHint(); }
    } else if (mode === 'learn') {
        document.getElementById('flash-view').classList.remove('hidden');
        document.getElementById('mode-learn').classList.add('active');
        updateFlashcard();
    } else if (mode === 'challenge') {
        document.getElementById('challenge-view').classList.remove('hidden');
        document.getElementById('mode-challenge').classList.add('active');
        if (currentWords.length) refreshChallengeCards();
    } else if (mode === 'quiz') {
        document.getElementById('quiz-view').classList.remove('hidden');
        document.getElementById('quiz-setup').classList.add('hidden');
        document.getElementById('test-setup').classList.add('hidden');
        document.getElementById('exam-entrance').classList.add('hidden');
        document.getElementById('test-active').classList.add('hidden');
        document.getElementById('test-result').classList.add('hidden');
    }

    currentView = mode;
}

function onExitView(mode) {
    if (mode === 'learn') {
        stopAutoFlipBack();
        cardMasteryRecorded = false;
        isFlipped = false;
        document.getElementById('fc-inner').style.transform = 'rotateY(0deg)';
        document.getElementById('fc-progress').innerHTML = '';
    }
    if (mode === 'quiz') {
        stopTimer();
        resetQuizView();
    }
}

function onEnterView(mode) {
    if (mode === 'learn') {
        isFlipped = false;
        document.getElementById('fc-inner').style.transform = 'rotateY(0deg)';
    }
}

function clearOverviewState() {
    document.getElementById('unit-select').innerHTML = '<option value="">请先选择词库</option>';
    document.getElementById('unit-select').disabled = true;
    document.getElementById('word-list').innerHTML = '<div class="empty-hint">请选择词库和单元开始学习</div>';
    document.getElementById('word-search').value = '';
    document.getElementById('stat-total').textContent = '0';
    document.getElementById('stat-mastered').textContent = '0';
    document.getElementById('stat-mistakes').textContent = '0';
    document.getElementById('stat-progress-percent').textContent = '0%';
    document.getElementById('stat-progress-fill').style.width = '0%';
    document.getElementById('test-stats').style.display = 'none';
}

function resetQuizView() {
    document.getElementById('quiz-setup').classList.remove('hidden');
    document.getElementById('test-setup').classList.add('hidden');
    document.getElementById('exam-entrance').classList.add('hidden');
    document.getElementById('test-active').classList.add('hidden');
    document.getElementById('test-result').classList.add('hidden');
    spellInputChars = [];
    if (spellHintTimer) { clearTimeout(spellHintTimer); spellHintTimer = null; }
}

// ---- 单词列表渲染 ----
function renderWords(words) {
    const wordList = document.getElementById('word-list');
    if (!wordList) return;
    if (words.length === 0) {
        wordList.innerHTML = '<div class="empty-hint">请选择词库和单元开始学习</div>';
        return;
    }
    wordList.innerHTML = '';
    words.forEach(word => {
        const m = word.mastery || 0;
        const colorClass = ['wi-m0','wi-m1','wi-m2','wi-m3','wi-m4','wi-m5'][m] || 'wi-m0';
        const labels = ['','需复习','见过一次','基本认识','较熟练','已掌握'];
        const badgeClass = ['','badge-m1','badge-m2','badge-m3','badge-m4','badge-m5'][m] || '';
        const dots = Array.from({length:5}, (_,i) => i < m ? 'filled' : '');

        const div = document.createElement('div');
        div.className = `word-item ${colorClass}`;
        div.onclick = () => speak(word.text);
        div.innerHTML = `
            <div class="wi-left">
                <span class="wi-word">${word.text}</span>
                <div class="wi-meta">
                    ${word.phonetic ? `<span class="wi-phonetic">${word.phonetic}</span>` : ''}
                    <span class="wi-meaning">${word.meaning}</span>
                </div>
            </div>
            <div class="wi-right">
                ${m > 0 ? `<span class="wi-badge ${badgeClass}">${labels[m]}</span>` : ''}
                <div class="wi-mastery-dots">${dots.map(d => `<div class="wi-dot ${d}"></div>`).join('')}</div>
            </div>`;
        wordList.appendChild(div);
    });
}

// ---- 底部统计条 ----
function updateStats() {
    if (currentWords.length === 0) return;
    const total = currentWords.length;
    const mastered = currentWords.filter(w => (w.mastery || 0) >= 5).length;
    const needsReview = currentWords.filter(w => (w.mastery || 0) === 1).length;
    const percent = Math.round((mastered / total) * 100);

    const statTotal = document.getElementById('stat-total');
    const statMastered = document.getElementById('stat-mastered');
    const statMistakes = document.getElementById('stat-mistakes');
    const statPercent = document.getElementById('stat-progress-percent');
    const statProgressFill = document.getElementById('stat-progress-fill');

    if (statTotal) statTotal.textContent = total;
    if (statMastered) statMastered.textContent = mastered;
    if (statMistakes) statMistakes.textContent = needsReview;
    if (statPercent) statPercent.textContent = percent + '%';
    if (statProgressFill) statProgressFill.style.width = percent + '%';
}

// ---- 闪卡渲染 ----
function renderFlashcard(word) {
    if (!word) return;
    resetCardState();
    document.getElementById('fc-word').textContent = word.text;
    document.getElementById('fc-phonetic').textContent = word.phonetic || '';
    document.getElementById('fc-meaning').textContent = word.meaning;
    document.getElementById('fc-back-word').textContent = word.text;
    isFlipped = false;
    document.getElementById('fc-inner').style.transform = 'rotateY(0deg)';
    applyFlowVisual();
    renderProgress();
    speak(word.text);
    document.getElementById('fc-word').style.transition = 'none';
    document.getElementById('fc-word').style.opacity = '0';
    document.getElementById('fc-phonetic').style.transition = 'none';
    document.getElementById('fc-phonetic').style.opacity = '0';
    triggerCardSwitch();
}

function showNoWordsHint() {
    document.getElementById('no-words-hint').classList.remove('hidden');
}

function hideNoWordsHint() {
    document.getElementById('no-words-hint').classList.add('hidden');
}

function goToOverview() {
    hideNoWordsHint();
    if (currentView === 'overview') return;
    switchMode('overview');
}

function triggerCardSwitch() {
    const inner = document.getElementById('fc-inner');
    if (!inner) return;
    inner.classList.add('switching');
    setTimeout(() => {
        document.getElementById('fc-word').style.transition = 'opacity 0.45s ease-out';
        document.getElementById('fc-word').style.opacity = '1';
        document.getElementById('fc-phonetic').style.transition = 'opacity 0.45s ease-out';
        document.getElementById('fc-phonetic').style.opacity = '1';
    }, 360);
    setTimeout(() => { inner.classList.remove('switching'); }, 900);
}

// ---- 闪卡变色 ----
function applyFlowVisual() {
    const front = document.getElementById('fc-front');
    if (!front) return;
    front.className = 'fc-front';
    if (!isPhase(PHASE.LEARNING) || flowStage !== 'learn') return;

    if (flowStreakDirection === 'correct') {
        if (flowStreak >= 5) front.classList.add('streak-correct-5');
        else if (flowStreak >= 3) front.classList.add('streak-correct-3');
        else if (flowStreak >= 1) front.classList.add('streak-correct-1');
    } else if (flowStreakDirection === 'wrong') {
        if (flowStreak >= 2) front.classList.add('streak-wrong-2');
        else if (flowStreak >= 1) front.classList.add('streak-wrong-1');
    }
}

function renderProgress() {
    const el = document.getElementById('fc-progress');
    if (!el) return;
    const total = flowLearningQueue.length;
    if (total === 0 || flowStage !== 'learn') { el.innerHTML = ''; return; }
    let html = '';
    for (let i = 0; i < total; i++) {
        let cls = 'fc-progress-dot';
        if (i < currentWordIndex) cls += ' done';
        else if (i === currentWordIndex) cls += ' current';
        html += `<div class="${cls}"></div>`;
    }
    el.innerHTML = html;
}

// ---- 挑战卡状态 ----
function refreshChallengeCards() {
    const cardQuiz = document.getElementById('card-quiz');
    const cardQuizMeta = document.getElementById('card-quiz-meta');
    const cardQuizStatus = document.getElementById('card-quiz-status');
    const cardTest = document.getElementById('card-test');
    const cardTestMeta = document.getElementById('card-test-meta');
    const cardTestStatus = document.getElementById('card-test-status');
    const cardExam = document.getElementById('card-exam');
    const cardExamMeta = document.getElementById('card-exam-meta');
    const cardExamStatus = document.getElementById('card-exam-status');

    if (currentWords.length === 0) {
        const lock = (card, meta, status, metaText) => {
            if (card) card.classList.add('locked');
            if (meta) meta.textContent = metaText;
            if (status) { status.textContent = '未解锁'; status.className = 'cc-status locked-status'; }
        };
        lock(cardQuiz, cardQuizMeta, cardQuizStatus, '10 题 · 2 分钟 · 需先选择词库');
        lock(cardTest, cardTestMeta, cardTestStatus, '30 题 · 10 分钟 · 需先选择词库');
        lock(cardExam, cardExamMeta, cardExamStatus, '50 题 · 20 分钟 · 需先选择词库');
        return;
    }

    if (cardQuiz) cardQuiz.classList.remove('locked');
    if (cardQuizMeta) cardQuizMeta.textContent = '10 题 · 2 分钟 · 通过率 ≥ 90%';
    if (cardQuizStatus) { cardQuizStatus.textContent = '可测试'; cardQuizStatus.className = 'cc-status ready'; }

    const quizCovered = currentWords.every(w => (w.quiz_count || 0) > 0);
    const allMastered = currentWords.every(w => (w.mastery || 0) >= 5);
    const testPassed = getBookTestPassedCount(document.getElementById('book-select').value) >= 2;

    if (quizCovered && allMastered) {
        cardTest.classList.remove('locked');
        cardTestMeta.textContent = '30 题 · 10 分钟 · 已解锁';
        cardTestStatus.textContent = '可测试';
        cardTestStatus.className = 'cc-status ready';
    } else {
        cardTest.classList.add('locked');
        cardTestMeta.textContent = '30 题 · 10 分钟 · 需 Quiz 全通过后解锁';
        cardTestStatus.textContent = '未解锁';
        cardTestStatus.className = 'cc-status locked-status';
    }

    if (testPassed) {
        cardExam.classList.remove('locked');
        cardExamMeta.textContent = '50 题 · 20 分钟 · 已解锁';
        cardExamStatus.textContent = '可测试';
        cardExamStatus.className = 'cc-status ready';
    } else {
        cardExam.classList.add('locked');
        cardExamMeta.textContent = '50 题 · 20 分钟 · 需 Test 通过后解锁';
        cardExamStatus.textContent = '未解锁';
        cardExamStatus.className = 'cc-status locked-status';
    }
}

// ---- 测试入场 ----
function showTestSetup(mode) {
    switchMode('quiz');
    document.getElementById('quiz-setup').classList.add('hidden');
    document.getElementById('test-setup').classList.add('hidden');
    document.getElementById('exam-entrance').classList.add('hidden');
    document.getElementById('test-active').classList.add('hidden');
    document.getElementById('test-result').classList.add('hidden');

    if (mode === 'quiz') document.getElementById('quiz-setup').classList.remove('hidden');
    else if (mode === 'test') document.getElementById('test-setup').classList.remove('hidden');
    else if (mode === 'exam') {
        document.getElementById('exam-book-name').textContent = getBookName();
        document.getElementById('exam-entrance').classList.remove('hidden');
    }
}

function getBookName() {
    const sel = document.getElementById('book-select');
    return sel.options[sel.selectedIndex]?.text || sel.value || '词库大考';
}

function renderTestStats() {
    const container = document.getElementById('test-stats');
    const row = document.getElementById('test-stats-row');
    if (!container || !row) return;

    const bookId = document.getElementById('book-select').value;
    if (!bookId) { container.style.display = 'none'; return; }

    const stats = getBookTestStats(bookId);
    const chips = [
        { label: 'Quiz', icon: '📝', cls: 'quiz-chip', s: stats.quiz },
        { label: '单元测', icon: '📋', cls: 'test-chip', s: stats.test },
        { label: '大考', icon: '🏆', cls: 'exam-chip', s: stats.exam }
    ];

    row.innerHTML = chips.map(c => {
        const passPct = c.s.total > 0 ? Math.round(c.s.passed / c.s.total * 100) : 0;
        return `<div class="test-stat-chip ${c.cls}">
            <div>${c.icon} ${c.label}</div>
            <div><strong>${c.s.passed}</strong><span class="tspass">/${c.s.total}次通过</span></div>
        </div>`;
    }).join('');

    container.style.display = 'block';
}

// ---- TTS 发音 ----
let _ttsAudioEl = null;
let _ttsFallback = null;
let _audioUnlocked = false;

function _isTouchDevice() {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || /Mobi|Android/i.test(navigator.userAgent);
}

function _ensureAudioEl() {
    if (_ttsAudioEl) return;
    _ttsAudioEl = document.createElement('audio');
    _ttsAudioEl.setAttribute('playsinline', '');
    _ttsAudioEl.setAttribute('preload', 'auto');
    _ttsAudioEl.style.display = 'none';
    document.body.appendChild(_ttsAudioEl);
}

function _unlockAudio() {
    if (_audioUnlocked) return;
    _ensureAudioEl();
    _ttsAudioEl.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
    _ttsAudioEl.play().then(function() {
        _ttsAudioEl.pause();
        _ttsAudioEl.currentTime = 0;
        _ttsAudioEl.src = '';
        _audioUnlocked = true;
    }).catch(function() {});
}

document.addEventListener('touchstart', _unlockAudio, { once: true });
document.addEventListener('click', _unlockAudio, { once: true });

function speak(text, rate) {
    if (rate === undefined) rate = 0.85;
    if (_ttsFallback === null) {
        _ensureAudioEl();
        _unlockAudio();
        _ttsFallback = _isTouchDevice() || !_testWebSpeech();
    }
    if (_ttsFallback) {
        _speakFallbackTTS(text, rate);
        return;
    }
    if (typeof speechSynthesis === 'undefined') { _ttsFallback = true; _speakFallbackTTS(text, rate); return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = rate;
    u.volume = 1;
    u.onerror = function() { _ttsFallback = true; _speakFallbackTTS(text, rate); };
    speechSynthesis.speak(u);
}

function _testWebSpeech() {
    if (typeof speechSynthesis === 'undefined') return false;
    try {
        const u = new SpeechSynthesisUtterance('');
        u.volume = 0;
        u.rate = 1;
        speechSynthesis.speak(u);
        speechSynthesis.cancel();
        return true;
    } catch (e) { return false; }
}

function _speakFallbackTTS(text, rate) {
    _ensureAudioEl();
    _ttsAudioEl.pause();
    _ttsAudioEl.src = 'https://dict.youdao.com/dictvoice?type=0&audio=' + encodeURIComponent(text);
    _ttsAudioEl.load();
    _ttsAudioEl.playbackRate = Math.max(0.5, Math.min(2, rate));
    setTimeout(function() {
        var p = _ttsAudioEl.play();
        if (p) p.catch(function() {});
    }, 10);
}
