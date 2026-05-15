// ------------------ 测试引擎 ------------------

function genQTypes(total) {
    const types = [];
    const spellCount = Math.round(total * SPELL_RATIO);
    for (let i = 0; i < total; i++) types.push(i < spellCount ? 'spell' : 'choice');
    for (let i = types.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [types[i], types[j]] = [types[j], types[i]];
    }
    return types;
}

function startTestEngine(mode) {
    if (!currentWords || currentWords.length < 4) {
        showModal('提示', '请先去「总览」选择词库和单元后再开始测验', '📖', null, false);
        return;
    }

    switchMode('quiz');
    setPhase(PHASE.TESTING);
    testMode = mode;
    testConfig = TEST_CONFIGS[mode];

    recordTestAttempt(mode);

    testData = [...currentWords].sort(() => Math.random() - 0.5);
    if (testData.length > testConfig.total) testData = testData.slice(0, testConfig.total);
    const total = testData.length;

    testQTypes = genQTypes(total);
    testQIndex = 0;
    testCorrectCount = 0;
    testWrongCount = 0;
    testAnswered = false;
    testTimeLeft = testConfig.timeSec;

    document.getElementById('quiz-setup').classList.add('hidden');
    document.getElementById('test-setup').classList.add('hidden');
    document.getElementById('exam-entrance').classList.add('hidden');
    document.getElementById('test-active').classList.remove('hidden');
    document.getElementById('test-result').classList.add('hidden');

    const badge = document.getElementById('test-badge');
    badge.textContent = testConfig.icon + ' ' + testConfig.label;
    badge.className = 'test-badge ' + testConfig.badgeClass;

    document.getElementById('q-score').className = 'q-score ' + testConfig.scoreClass;
    const speaker = document.getElementById('q-speaker');
    if (speaker) speaker.className = 'q-speaker ' + testConfig.speakerClass;

    document.getElementById('q-progress').textContent = `第 1 / ${total} 题`;
    document.getElementById('q-score').textContent = '正确 0';
    updateTimerDisplay();
    document.getElementById('timer-fill').className = 'timer-fill green';
    document.getElementById('timer-fill').style.width = '100%';
    document.getElementById('timer-text').classList.remove('urgent');

    startTimer();
    showTestQuestion();
}

function startTimer() {
    stopTimer();
    testTimerInterval = setInterval(() => {
        testTimeLeft--;
        updateTimerDisplay();
        const pct = testTimeLeft / testConfig.timeSec;
        const fill = document.getElementById('timer-fill');
        fill.style.width = (pct * 100) + '%';
        if (pct > 0.5) fill.className = 'timer-fill green';
        else if (pct > 0.2) fill.className = 'timer-fill yellow';
        else fill.className = 'timer-fill red';

        const text = document.getElementById('timer-text');
        if (pct <= 0.2) text.classList.add('urgent');
        else text.classList.remove('urgent');

        if (testTimeLeft <= 0) {
            stopTimer();
            if (!testAnswered) handleTimeout();
        }
    }, 1000);
}

function stopTimer() {
    if (testTimerInterval) { clearInterval(testTimerInterval); testTimerInterval = null; }
}

function updateTimerDisplay() {
    const m = Math.floor(testTimeLeft / 60);
    const s = testTimeLeft % 60;
    document.getElementById('timer-text').textContent = `${m}:${String(s).padStart(2, '0')}`;
}

function handleTimeout() {
    stopTimer();
    testAnswered = true;
    const word = testData[testQIndex];
    updateLocalMastery(word, false, true);
    testWrongCount++;
    if (testQTypes[testQIndex] === 'spell') {
        renderSpellResult(false, word.text);
        document.getElementById('kb-status').textContent = `超时！正确答案: ${word.text}`;
        document.getElementById('kb-status').className = 'kb-status error';
    } else {
        const opts = document.querySelectorAll('#choice-opts .opt-btn');
        opts.forEach(b => { b.disabled = true; });
    }
    setTimeout(() => advanceQuestion(), 1200);
}

function showTestQuestion() {
    if (testQIndex >= testData.length) {
        stopTimer();
        showTestResult();
        return;
    }

    testAnswered = false;
    spellInputChars = [];
    if (spellHintTimer) { clearTimeout(spellHintTimer); spellHintTimer = null; }

    const word = testData[testQIndex];
    const qType = testQTypes[testQIndex];

    document.getElementById('q-progress').textContent = `第 ${testQIndex + 1} / ${testData.length} 题`;
    document.getElementById('q-score').textContent = `正确 ${testCorrectCount}`;

    const typeTag = document.getElementById('test-type-tag');
    if (qType === 'choice') {
        typeTag.textContent = '选择题';
        typeTag.className = 'test-type-tag choice ' + testConfig.colorKey;
        document.getElementById('q-word').className = 'q-word';
    } else {
        typeTag.textContent = '拼写题';
        typeTag.className = 'test-type-tag spell ' + testConfig.colorKey;
        document.getElementById('q-word').className = 'q-word cn';
    }

    document.getElementById('q-phonetic').style.display = word.phonetic ? 'block' : 'none';
    document.getElementById('q-phonetic').textContent = word.phonetic || '';

    if (qType === 'choice') {
        const isEncCn = Math.random() < 0.5;
        const qWordEl = document.getElementById('q-word');
        if (isEncCn) {
            qWordEl.textContent = word.text;
            qWordEl.className = 'q-word';
        } else {
            qWordEl.textContent = word.meaning;
            qWordEl.className = 'q-word cn';
        }

        document.getElementById('choice-opts').style.display = 'flex';
        document.getElementById('spell-area').classList.add('hidden');

        let options;
        if (isEncCn) {
            options = [word.meaning];
            const others = currentWords.filter(w => w.id !== word.id);
            while (options.length < 4 && others.length > 0) {
                const rm = others[Math.floor(Math.random() * others.length)].meaning;
                if (!options.includes(rm)) options.push(rm);
            }
        } else {
            options = [word.text];
            const others = currentWords.filter(w => w.id !== word.id);
            while (options.length < 4 && others.length > 0) {
                const re = others[Math.floor(Math.random() * others.length)].text;
                if (!options.includes(re)) options.push(re);
            }
        }
        options.sort(() => Math.random() - 0.5);

        const correctAnswer = isEncCn ? word.meaning : word.text;
        const choiceOpts = document.getElementById('choice-opts');
        choiceOpts.innerHTML = '';
        options.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'opt-btn';
            btn.textContent = opt;
            btn.onclick = () => answerChoice(opt, correctAnswer, btn);
            choiceOpts.appendChild(btn);
        });
        if (isEncCn) speak(word.text);
    } else {
        document.getElementById('q-word').textContent = word.meaning;
        document.getElementById('q-word').className = 'q-word cn';
        document.getElementById('choice-opts').style.display = 'none';
        document.getElementById('spell-area').classList.remove('hidden');
        spellTarget = word.text.toLowerCase();
        spellInputChars = [];
        renderSpellDisplay();
        buildKeyboard();
        speak(word.text);

        if (Math.random() < 0.3) {
            spellHintTimer = setTimeout(() => {
                if (spellInputChars.length === 0 && !testAnswered) {
                    spellInputChars = [spellTarget[0]];
                    renderSpellDisplay();
                }
            }, 3000 + Math.random() * 2000);
        }
    }
}

function renderSpellDisplay() {
    const container = document.getElementById('spell-display');
    container.innerHTML = '';
    const maxLen = Math.max(spellTarget.length, spellInputChars.length);
    for (let i = 0; i < maxLen; i++) {
        const box = document.createElement('div');
        box.className = 'spell-char' + (testConfig.spellMode ? ' ' + testConfig.spellMode : '');
        if (i < spellInputChars.length) {
            box.textContent = spellInputChars[i];
        } else {
            box.classList.add('empty');
        }
        container.appendChild(box);
    }
}

function buildKeyboard() {
    const kb = document.getElementById('keyboard');
    const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
    kb.innerHTML = '';
    rows.forEach(rowStr => {
        const row = document.createElement('div');
        row.className = 'kb-row';
        rowStr.split('').forEach(ch => {
            const key = document.createElement('div');
            key.className = 'kb-key';
            key.textContent = ch;
            key.onclick = () => pressKey(ch, key);
            row.appendChild(key);
        });
        kb.appendChild(row);
    });
    const bottomRow = document.createElement('div');
    bottomRow.className = 'kb-row';
    const spaceKey = document.createElement('div');
    spaceKey.className = 'kb-key kb-space';
    spaceKey.textContent = '␣';
    spaceKey.onclick = () => pressKey(' ', spaceKey);
    bottomRow.appendChild(spaceKey);
    const backKey = document.createElement('div');
    backKey.className = 'kb-key kb-backspace';
    backKey.textContent = '⌫';
    backKey.onclick = () => backspaceKey();
    bottomRow.appendChild(backKey);
    kb.appendChild(bottomRow);
    document.getElementById('kb-status').textContent = '点击字母拼写单词';
    document.getElementById('kb-status').className = 'kb-status';
}

function pressKey(ch, el) {
    if (testAnswered) return;
    if (spellHintTimer) { clearTimeout(spellHintTimer); spellHintTimer = null; }

    spellInputChars.push(ch);
    el.classList.add('pressed', testMode);
    renderSpellDisplay();

    if (spellInputChars.length === spellTarget.length) {
        testAnswered = true;
        stopTimer();
        const correct = spellInputChars.join('') === spellTarget;
        if (correct) {
            updateLocalMastery(testData[testQIndex], true, true);
            testCorrectCount++;
            document.getElementById('q-score').textContent = `正确 ${testCorrectCount}`;
            document.getElementById('kb-status').textContent = '✅ 正确！';
            document.getElementById('kb-status').className = 'kb-status';
        } else {
            updateLocalMastery(testData[testQIndex], false, true);
            testWrongCount++;
            renderSpellResult(false, spellTarget);
            document.getElementById('kb-status').textContent = `拼写错误！正确答案: ${spellTarget}`;
            document.getElementById('kb-status').className = 'kb-status error';
        }
        setTimeout(() => advanceQuestion(), correct ? 800 : 1500);
    }
}

function backspaceKey() {
    if (testAnswered) return;
    if (spellHintTimer) { clearTimeout(spellHintTimer); spellHintTimer = null; }
    if (spellInputChars.length > 0) {
        spellInputChars.pop();
        renderSpellDisplay();
    }
}

function renderSpellResult(correct, answer) {
    const container = document.getElementById('spell-display');
    container.innerHTML = '';
    for (let i = 0; i < answer.length; i++) {
        const box = document.createElement('div');
        box.className = 'spell-char' + (testConfig.spellMode ? ' ' + testConfig.spellMode : '');
        box.textContent = answer[i];
        if (!correct && i < spellInputChars.length && spellInputChars[i] !== answer[i]) {
            box.classList.add('wrong');
        }
        container.appendChild(box);
    }
}

function answerChoice(selected, correct, btn) {
    if (testAnswered) return;
    testAnswered = true;
    stopTimer();

    const opts = document.querySelectorAll('#choice-opts .opt-btn');
    opts.forEach(b => b.disabled = true);

    if (selected === correct) {
        btn.classList.add('correct');
        testCorrectCount++;
        updateLocalMastery(testData[testQIndex], true, true);
    } else {
        btn.classList.add('wrong');
        opts.forEach(b => { if (b.textContent === correct) b.classList.add('correct'); });
        testWrongCount++;
        updateLocalMastery(testData[testQIndex], false, true);
    }
    document.getElementById('q-score').textContent = `正确 ${testCorrectCount}`;
    setTimeout(() => advanceQuestion(), 1200);
}

function advanceQuestion() {
    testQIndex++;
    testAnswered = false;
    if (testQIndex >= testData.length) {
        stopTimer();
        showTestResult();
    } else {
        testTimeLeft = Math.max(0, testTimeLeft);
        if (testTimeLeft <= 0) { stopTimer(); showTestResult(); return; }
        startTimer();
        showTestQuestion();
    }
}

function showTestResult() {
    stopTimer();
    document.getElementById('test-active').classList.add('hidden');
    document.getElementById('test-result').classList.remove('hidden');

    const actualTotal = testData.length;
    const correctPct = actualTotal > 0 ? Math.floor((testCorrectCount / actualTotal) * 100) : 0;
    const passed = correctPct >= 90;

    if (passed) recordTestPassed(testMode);

    document.getElementById('test-result-icon').textContent = passed ? '🏆' : '😞';
    document.getElementById('test-result-score').textContent = correctPct + '%';
    document.getElementById('test-result-score').className = 'test-result-score ' + testConfig.scoreClass;

    const sub = document.getElementById('test-result-sub');
    sub.textContent = passed ? '通过（正确率 ' + correctPct + '%）' : '未通过（正确率 ' + correctPct + '%，需要 ≥ 90%）';
    sub.className = 'test-result-sub ' + (passed ? 'pass' : 'fail');

    document.getElementById('r-correct').textContent = testCorrectCount;
    document.getElementById('r-wrong').textContent = testWrongCount;
    document.getElementById('r-total').textContent = actualTotal;

    const passBox = document.getElementById('pass-line-box');
    passBox.innerHTML = '<span>通过标准</span> <strong>正确率 ≥ 90%</strong> <span>· 你 ' + correctPct + '%</span>';
    passBox.className = 'pass-line-box' + (testMode === 'test' ? ' test' : (testMode === 'exam' ? ' exam' : ''));

    const btns = document.getElementById('test-result-btns');
    let html = '';

    if (testMode === 'exam') {
        html = `
            <div style="width:100%;background:#fef0f0;border-radius:16px;padding:16px;text-align:center;margin-bottom:16px;border:1px solid #fde0e0">
                <div style="font-size:18px;font-weight:700;color:#d46464">${passed ? '🎉 恭喜完成词库大考！' : '💪 词库大考未通过'}</div>
                <div style="font-size:12px;color:#d46464;opacity:.7;margin-top:4px">${passed ? '你的努力值得肯定' : '可以重测或返回继续学习'}</div>
            </div>
            <button class="btn-test-primary exam" onclick="goToSplash()">返回总览</button>`;
        if (!passed) html = `<button class="btn-test-primary exam" onclick="startTestEngine('exam')">重新考试</button>` + html;
    } else if (testMode === 'test') {
        if (passed) {
            html = `<button class="btn-test-primary test" onclick="afterTestPassed()">继续</button>
                    <button class="btn-test-ghost" onclick="switchMode('learn')">返回学习</button>`;
        } else {
            html = `<button class="btn-test-primary test" onclick="startTestEngine('test')">重新测试</button>
                    <button class="btn-test-ghost" onclick="switchMode('learn')">返回学习</button>`;
        }
    } else {
        html = `<button class="btn-test-primary quiz" onclick="afterQuizComplete()">继续下一组</button>
                <button class="btn-test-ghost" onclick="goToSplash()">结束学习</button>`;
    }

    btns.innerHTML = html;

    setPhase(PHASE.BROWSING);
}

function readCurrentWord() {
    if (testQIndex < testData.length && !testAnswered) {
        speak(testData[testQIndex].text);
    }
}
