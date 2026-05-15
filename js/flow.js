// ------------------ 学习引擎 ------------------

function hasValidSelection() {
    const bookId = document.getElementById('book-select').value;
    const unitId = document.getElementById('unit-select').value;
    return bookId && unitId && currentWords.length > 0;
}

function startFlow() {
    if (!hasValidSelection()) {
        showNoWordsHint();
        return;
    }
    if (isPhase(PHASE.TESTING) || isPhase(PHASE.TRANSITIONING)) return;

    setPhase(PHASE.BROWSING);
    flowMistakeCount = 0;
    flowAnsweredCount = 0;
    flowStreak = 0;
    flowStreakDirection = null;
    flowStage = 'learn';

    flowLearningQueue = buildEbbinghausQueue(currentWords, devLearnSize, ebbAccelEnabled);

    if (flowLearningQueue.length === 0) {
        const allMastered = currentWords.every(w => (w.mastery || 0) === 5);
        if (allMastered) {
            startFormalExam();
            return;
        }
        flowLearningQueue = [...currentWords].sort(() => Math.random() - 0.5).slice(0, devLearnSize);
    }

    currentWordIndex = 0;
    switchMode('learn');
    updateFlashcard();
}

function updateFlashcard() {
    let word;
    if (flowStage === 'learn' && currentWordIndex < flowLearningQueue.length) {
        word = flowLearningQueue[currentWordIndex];
    } else if (currentWordIndex < currentWords.length) {
        word = currentWords[currentWordIndex];
    }
    if (word) renderFlashcard(word);
}

function flipToBack() {
    isFlipped = true;
    document.getElementById('fc-inner').style.transform = 'rotateY(180deg)';
}

function flipToFront() {
    isFlipped = false;
    document.getElementById('fc-inner').style.transform = 'rotateY(0deg)';
}

function startAutoFlipBack() {
    stopAutoFlipBack();
    const bar = document.getElementById('fc-auto-bar');
    const fill = document.getElementById('fc-auto-fill');
    bar.classList.add('show');
    fill.style.transition = 'none';
    fill.style.width = '100%';
    void fill.offsetHeight;
    fill.style.transition = 'width 4s linear';
    fill.style.width = '0%';
    cardAutoTimer = setTimeout(() => {
        bar.classList.remove('show');
        fill.style.transition = 'none';
        flipToFront();
    }, 4000);
}

function stopAutoFlipBack() {
    if (cardAutoTimer) { clearTimeout(cardAutoTimer); cardAutoTimer = null; }
    const bar = document.getElementById('fc-auto-bar');
    if (bar) bar.classList.remove('show');
}

function resetCardState() {
    stopAutoFlipBack();
    cardMasteryRecorded = false;
    isFlipped = false;
    document.getElementById('fc-inner').style.transform = 'rotateY(0deg)';
    const btn = document.getElementById('btn-fc-right');
    btn.textContent = '已掌握';
    btn.onclick = markSuccess;
}

function setRightButton(text, handler) {
    const btn = document.getElementById('btn-fc-right');
    btn.textContent = text;
    btn.onclick = handler;
}

function recordMistake() {
    const word = (flowStage === 'learn' && currentWordIndex < flowLearningQueue.length)
        ? flowLearningQueue[currentWordIndex]
        : (currentWordIndex < currentWords.length ? currentWords[currentWordIndex] : null);
    if (!word) return;
    updateLocalMastery(word, false);
    flowAnsweredCount++;
    flowMistakeCount++;
    if (!isPhase(PHASE.LEARNING) && flowAnsweredCount >= 5 && flowStage === 'learn') {
        setPhase(PHASE.LEARNING);
    }
    if (flowStreakDirection === 'wrong') { flowStreak++; }
    else { flowStreak = 1; flowStreakDirection = 'wrong'; }
}

async function markMistake() {
    if (document.getElementById('fc-inner').classList.contains('switching')) return;
    if (isFlipped) {
        flipToFront();
        stopAutoFlipBack();
        return;
    }
    if (!cardMasteryRecorded) {
        recordMistake();
        cardMasteryRecorded = true;
    }
    flipToBack();
    setRightButton('下一个', handleNext);
    startAutoFlipBack();
}

function handleCardClick() {
    if (document.getElementById('fc-inner').classList.contains('switching')) return;
    if (!isFlipped) {
        if (!cardMasteryRecorded) {
            recordMistake();
            cardMasteryRecorded = true;
        }
        flipToBack();
        setRightButton('下一个', handleNext);
        startAutoFlipBack();
    } else {
        flipToFront();
        stopAutoFlipBack();
    }
}

function handleNext() {
    nextFlashcard();
}

async function markSuccess() {
    if (document.getElementById('fc-inner').classList.contains('switching')) return;
    const word = (flowStage === 'learn' && currentWordIndex < flowLearningQueue.length)
        ? flowLearningQueue[currentWordIndex]
        : (currentWordIndex < currentWords.length ? currentWords[currentWordIndex] : null);
    if (!word) return;

    updateLocalMastery(word, true);
    flowAnsweredCount++;

    if (!isPhase(PHASE.LEARNING) && flowAnsweredCount >= 5 && flowStage === 'learn') {
        setPhase(PHASE.LEARNING);
    }

    if (flowStreakDirection === 'correct') { flowStreak++; }
    else { flowStreak = 1; flowStreakDirection = 'correct'; }

    nextFlashcard();
}

function updateLocalMastery(word, correct, isQuiz = false) {
    const bookId = document.getElementById('book-select').value;
    if (!bookId) return;

    const records = loadRecords(bookId);
    const current = records[word.id] || { mastery: 0, quiz_count: 0, wrong_count: 0, last_review_time: null, review_interval: 4, consecutive_correct: 0 };
    const updated = applyResult(current, correct, isQuiz);
    records[word.id] = updated;
    saveRecords(bookId, records);

    word.mastery = updated.mastery;
    word.quiz_count = updated.quiz_count;
    word.wrong_count = updated.wrong_count;
    word.review_interval = updated.review_interval;
    word.consecutive_correct = updated.consecutive_correct;
}

function nextFlashcard() {
    if (flowStage === 'learn') {
        currentWordIndex++;
        if (currentWordIndex >= flowLearningQueue.length) {
            startFlowTest();
        } else {
            updateFlashcard();
        }
    } else {
        currentWordIndex = (currentWordIndex + 1) % currentWords.length;
        updateFlashcard();
    }
}

// ------------------ 心流转场 → 测试 ------------------

function startFlowTest() {
    const total = flowLearningQueue.length;
    const correctRate = total > 0 ? (total - flowMistakeCount) / total : 1;

    if (correctRate < 0.8) {
        showModal('正确率不足',
            `正确率 ${Math.round(correctRate * 100)}%，未达到 80%。建议重新学习这组单词后再测。`,
            '🔄',
            () => {
                flowMistakeCount = 0;
                currentWordIndex = 0;
                flowStage = 'learn';
                setPhase(PHASE.LEARNING);
                updateFlashcard();
            }, false);
        return;
    }

    setPhase(PHASE.TRANSITIONING);
    flowMistakeCount = 0;
    flowStage = 'test';
    flowTestingQueue = [...flowLearningQueue]
        .sort((a, b) => (a.quiz_count || 0) - (b.quiz_count || 0) || Math.random() - 0.5)
        .slice(0, devQuizSize);

    const phone = document.getElementById('phone');
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:absolute;top:0;left:0;right:0;bottom:0;background:#4f46e5;z-index:100;display:flex;align-items:center;justify-content:center;color:white;flex-direction:column;border-radius:' + (window.innerWidth <= 500 ? '0' : '28px');
    overlay.innerHTML = `<div style="font-size:56px;margin-bottom:14px;animation:bounce 1s infinite">🎯</div><h2 style="font-size:22px;font-weight:700">学习阶段完成！</h2><p style="margin-top:6px;color:rgba(255,255,255,.6);text-align:center;padding:0 40px">进入闪卡小测...</p>`;
    phone.appendChild(overlay);

    setTimeout(() => {
        phone.removeChild(overlay);
        setPhase(PHASE.TESTING);
        switchMode('quiz');
        showTestSetup('quiz');
        startTestEngine('quiz');
    }, 1500);
}

function startFormalExam() {
    switchMode('quiz');
    document.getElementById('exam-book-name').textContent = getBookName();
    document.getElementById('exam-entrance').classList.remove('hidden');
    document.getElementById('quiz-setup').classList.add('hidden');
    document.getElementById('test-setup').classList.add('hidden');
    document.getElementById('test-active').classList.add('hidden');
    document.getElementById('test-result').classList.add('hidden');
}

function afterQuizComplete() {
    const allQuizCovered = currentWords.every(w => (w.quiz_count || 0) > 0);
    const allMastered = currentWords.every(w => (w.mastery || 0) >= 5);
    if (allQuizCovered && allMastered) {
        showModal('单元学习完毕', '当前单元所有单词已掌握，进入单元测试？', '📋',
            () => { showTestSetup('test'); });
    } else {
        startFlow();
    }
}

function afterTestPassed() {
    switchMode('challenge');
    refreshChallengeCards();
}

function recordTestAttempt(mode) {
    const bookId = document.getElementById('book-select').value;
    if (!bookId) return;
    const records = loadRecords(bookId);
    const key = '_' + mode + '_total';
    records[key] = (records[key] || 0) + 1;
    saveRecords(bookId, records);
}

function recordTestPassed(mode) {
    const bookId = document.getElementById('book-select').value;
    if (!bookId) return;
    const records = loadRecords(bookId);
    const key = '_' + mode + '_passed';
    records[key] = (records[key] || 0) + 1;
    saveRecords(bookId, records);
}

function getBookTestPassedCount(bookId) {
    if (!bookId) return 0;
    const records = loadRecords(bookId);
    return records._test_passed || 0;
}

function getBookTestStats(bookId) {
    if (!bookId) return { quiz: {total:0,passed:0}, test: {total:0,passed:0}, exam: {total:0,passed:0} };
    const records = loadRecords(bookId);
    return {
        quiz: { total: records._quiz_total || 0, passed: records._quiz_passed || 0 },
        test: { total: records._test_total || 0, passed: records._test_passed || 0 },
        exam: { total: records._exam_total || 0, passed: records._exam_passed || 0 }
    };
}

function hasActiveLearningSession() {
    return flowStage === 'learn' && flowLearningQueue.length > 0 && flowAnsweredCount > 0;
}

function cleanupFlowState() {
    flowMistakeCount = 0;
    flowAnsweredCount = 0;
    flowStreak = 0;
    flowStreakDirection = null;
    flowLearningQueue = [];
    flowTestingQueue = [];
    flowStage = 'learn';
    stopAutoFlipBack();
    cardMasteryRecorded = false;
    setPhase(PHASE.BROWSING);
}

function unlockTestCheck() {
    if (!currentWords.length) { showModal('提示', '请先选择词库和单元', '📖', null, false); return; }
    if (isPhase(PHASE.TESTING)) {
        showModal('放弃测验？', '当前测验进度将丢失，确定要离开吗？', '⏳',
            () => { stopTimer(); setPhase(PHASE.BROWSING); resetQuizView(); showTestSetup('test'); });
        return;
    }
    if (isPhase(PHASE.TRANSITIONING)) return;
    if (isPhase(PHASE.LEARNING) || hasActiveLearningSession()) {
        showFlowToast('🧠 正在心流学习中', '继续学习', '开始测验',
            () => { switchMode('learn'); }, () => { cleanupFlowState(); showTestSetup('test'); });
        return;
    }
    const quizCovered = currentWords.every(w => (w.quiz_count || 0) > 0);
    const allMastered = currentWords.every(w => (w.mastery || 0) >= 5);
    if (!quizCovered || !allMastered) {
        showModal('未解锁', '需要当前单元所有单词 Quiz 覆盖并掌握（mastery ≥ 5）后才能解锁单元测试', '🔒', null, false);
        return;
    }
    showTestSetup('test');
}

function unlockExamCheck() {
    if (!currentWords.length) { showModal('提示', '请先选择词库和单元', '📖', null, false); return; }
    if (isPhase(PHASE.TESTING)) {
        showModal('放弃测验？', '当前测验进度将丢失，确定要离开吗？', '⏳',
            () => { stopTimer(); setPhase(PHASE.BROWSING); resetQuizView(); showTestSetup('exam'); });
        return;
    }
    if (isPhase(PHASE.TRANSITIONING)) return;
    if (isPhase(PHASE.LEARNING) || hasActiveLearningSession()) {
        showFlowToast('🧠 正在心流学习中', '继续学习', '开始测验',
            () => { switchMode('learn'); }, () => { cleanupFlowState(); showTestSetup('exam'); });
        return;
    }
    const testPassed = getBookTestPassedCount(document.getElementById('book-select').value) >= 2;
    if (!testPassed) {
        showModal('未解锁', '需要所有单元 Test 通过后才能解锁词库大考', '🔒', null, false);
        return;
    }
    showTestSetup('exam');
}

function goToSplash() {
    showSplash();
}
