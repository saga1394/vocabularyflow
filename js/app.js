// ------------------ 统一路由守卫 ------------------

function guardTabSwitch(target) {
    if (isPhase(PHASE.BROWSING)) return true;

    if (isPhase(PHASE.TRANSITIONING)) return false;

    if (isPhase(PHASE.TESTING)) {
        showModal('放弃测验？',
            '当前测验进度将丢失，确定要离开吗？',
            '⏳',
            () => {
                stopTimer();
                setPhase(PHASE.BROWSING);
                resetQuizView();
                goToTarget(target);
            });
        return false;
    }

    if (isPhase(PHASE.LEARNING)) {
        const correctCount = flowAnsweredCount - flowMistakeCount;
        const rate = flowAnsweredCount > 0 ? Math.round((correctCount / flowAnsweredCount) * 100) : 0;
        showFlowToast(
            '🧠 已学习 ' + flowAnsweredCount + ' 词 · 正确率 ' + rate + '%',
            '继续学习', '稍后',
            null,
            () => {
                setPhase(PHASE.BROWSING);
                goToTarget(target);
            });
        return false;
    }

    return true;
}

function goToTarget(target) {
    if (target === 'challenge') {
        refreshChallengeCards();
        switchMode('challenge');
    } else if (target === 'learn') {
        startFlow();
    } else if (target === 'overview') {
        switchMode('overview');
    }
}

// ------------------ 初始化 ------------------

function init() {
    migrateOldDataIfNeeded();
    userList = loadUserList();
    loadCustomBanks();
    populateBookSelect();
    bindEvents();
    showSplash();
    renderUserChips();
}

function renderUserChips() {
    const hint = document.getElementById('splash-hint');
    for (let i = 0; i < 3; i++) {
        const slot = document.getElementById('uc-slot-' + i);
        if (!slot) continue;
        const user = userList[i];
        if (user) {
            slot.className = 'uc-slot filled';
            slot.innerHTML = `<div class="uc-del-btn" onclick="event.stopPropagation();delUserChip('${user.id}')">×</div><div class="uc-icon">👤</div><div class="uc-name">${user.name}</div>`;
            slot.onclick = () => selectUser(user.id);
        } else {
            slot.className = 'uc-slot empty';
            slot.innerHTML = '<div class="uc-icon">➕</div>';
            slot.onclick = () => addUserChip();
        }
    }
    if (hint) hint.textContent = userList.length ? '选择一个用户进入' : '创建第一个用户';
}

function selectUser(userId) {
    const list = loadUserList();
    const user = list.find(u => u.id === userId);
    if (!user) return;
    promptPin(`「${user.name}」的 PIN 码`, (pin) => {
        if (!verifyPin(user.id, pin)) {
            shakePinDots();
            _pinCallback = (retryPin) => {
                if (!verifyPin(user.id, retryPin)) {
                    shakePinDots();
                    setTimeout(() => {
                        cancelPin();
                        showModal('PIN 错误', 'PIN 码不正确，请重试。', '🔒', null, false);
                    }, 450);
                    return;
                }
                flashPinSuccess();
                setTimeout(() => { cancelPin(); doLogin(user, list); }, 350);
            };
            return;
        }
        flashPinSuccess();
        setTimeout(() => { cancelPin(); doLogin(user, list); }, 350);
    });
}

function doLogin(user, list) {
    stopAutoFlipBack();
    switchUser(user.id);
    userList = list;
    const s = loadSettings();
    if (s.last_book_id && s.last_unit_id) {
        userSettings.last_book_id = s.last_book_id;
        userSettings.last_unit_id = s.last_unit_id;
        selectBookAndUnit(s.last_book_id, s.last_unit_id);
        startFlow();
    } else {
        currentWords = [];
        filteredWords = [];
        clearOverviewState();
        switchMode('overview');
    }
}

function addUserChip() {
    if (userList.length >= 3) {
        showModal('已达上限', '最多 3 个用户，请先删除一个。', '⚠️', null, false);
        return;
    }
    showModal('新建用户', '创建全新用户，还是从备份文件导入？', '👤',
        () => { startCreateUser(); });
    document.getElementById('modal-confirm').textContent = '新建';
    document.getElementById('modal-cancel').textContent = '导入';
    document.getElementById('modal-cancel').onclick = () => {
        document.getElementById('custom-modal').classList.add('hidden');
        splashImport();
    };
}

function startCreateUser() {
    const name = prompt('输入用户名称（如 Mom、Tom）：');
    if (!name || !name.trim()) return;
    promptPin('设置 4 位 PIN 码', (pin) => {
        const user = createUser(name.trim(), pin);
        if (!user) { cancelPin(); showModal('创建失败', '该名称已存在。', '⚠️', null, false); return; }
        flashPinSuccess();
        setTimeout(() => {
            cancelPin();
            userList = loadUserList();
            switchUser(user.id);
            currentWords = [];
            filteredWords = [];
            clearOverviewState();
            switchMode('overview');
        }, 350);
    });
}

function delUserChip(userId) {
    const u = userList.find(x => x.id === userId);
    if (!u) return;
    promptPin(`删除「${u.name}」—— 输入 PIN 确认`, (pin) => {
        const ok = deleteUser(userId, pin);
        if (!ok) {
            shakePinDots();
            _pinCallback = (retry) => {
                const ok2 = deleteUser(userId, retry);
                if (!ok2) {
                    shakePinDots();
                    setTimeout(() => {
                        cancelPin();
                        showModal('PIN 错误', 'PIN 码不正确，删除已取消。', '🔒', null, false);
                    }, 450);
                    return;
                }
                flashPinSuccess();
                setTimeout(() => { cancelPin(); doDeleteUser(userId); }, 350);
            };
            return;
        }
        flashPinSuccess();
        setTimeout(() => { cancelPin(); doDeleteUser(userId); }, 350);
    });
}

function doDeleteUser(userId) {
    userList = loadUserList();
    if (activeUserId === userId) {
        activeUserId = null;
        localStorage.removeItem('eng_active_user');
    }
    currentWords = [];
    filteredWords = [];
    clearOverviewState();
    showSplash();
    renderUserChips();
}

function resetUserProgress() {
    showModal('重置进度', `确定清除「${activeUserId}」的所有学习记录？此操作不可恢复。`, '🗑️', () => {
        resetAllData();
        currentWords = [];
        filteredWords = [];
        clearOverviewState();
        showNoWordsHint();
        showFlowToast('📖 学习记录已清除', '', '', null, null);
    });
}

function showSplash() {
    hideNoWordsHint();
    switchMode('splash');
    setPhase(PHASE.BROWSING);
    renderUserChips();
}

function splashExport() {
    const user = userList.find(u => u.id === activeUserId);
    const data = { _user_info: user || { id: activeUserId, name: activeUserId } };
    Object.keys(WORD_BANKS).forEach(bookId => {
        data[bookId] = loadRecords(bookId);
    });
    data['_settings'] = loadSettings();
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eng_backup_' + (user ? user.name : activeUserId) + '_' + new Date().toISOString().slice(0,10) + '.json';
    a.click();
    URL.revokeObjectURL(url);
    showFlowToast('📤 学习记录已导出', '', '', null, null);
}

function splashImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const data = JSON.parse(reader.result);
                const srcUser = data._user_info;
                const srcName = srcUser ? srcUser.name || srcUser.id : '未知';
                const curUser = userList.find(u => u.id === activeUserId);
                const curName = curUser ? curUser.name : activeUserId;
                showModal('导入学习记录',
                    `来源用户：${srcName}\n当前用户：${curName}\n\n将覆盖当前用户的学习数据，确定导入？`,
                    '📥', () => {
                    Object.keys(data).forEach(key => {
                        if (key === '_user_info') return;
                        if (key === '_settings') {
                            saveSettings(data[key]);
                            const s = data[key];
                            if (s.last_book_id) userSettings.last_book_id = s.last_book_id;
                            if (s.last_unit_id) userSettings.last_unit_id = s.last_unit_id;
                        } else {
                            saveRecords(key, data[key]);
                        }
                    });
                    showSplash();
                    showFlowToast('📥 学习记录已导入', '', '', null, null);
                });
            } catch (err) {
                showModal('导入失败', '文件格式不正确', '❌', null, false);
            }
        };
        reader.readAsText(file);
    };
    input.click();
}

function handleTxtUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        const result = parseWordBankTxt(reader.result, file.name);
        if (result.error) {
            showModal('解析失败', result.error, '❌', null, false);
            return;
        }
        const existing = localStorage.getItem('eng_global_custom_banks');
        const customBanks = existing ? JSON.parse(existing) : {};
        customBanks[result.bookId] = result.book;
        localStorage.setItem('eng_global_custom_banks', JSON.stringify(customBanks));
        WORD_BANKS[result.bookId] = result.book;
        populateBookSelect();
        showModal('导入成功',
            `词库「${result.book.title}」已添加（${result.wordCount} 词，${result.unitCount} 个单元）`,
            '📂', null, false);
    };
    reader.readAsText(file, 'UTF-8');
}

function parseWordBankTxt(text, filename) {
    const bookId = filename.replace(/\.txt$/i, '').replace(/\s+/g, '_');
    const bookTitle = bookId.replace(/_/g, ' ');
    const units = {};
    let currentUnit = 'Default';
    let wid = 1;
    let totalWords = 0;

    const lines = text.split(/\r?\n/);
    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;
        if (/^unit\s/i.test(line)) {
            currentUnit = line;
            if (!units[currentUnit]) units[currentUnit] = [];
            continue;
        }
        if (!units[currentUnit]) units[currentUnit] = [];

        let match = /^(.+?)\s+\/([^/]+)\/\s+(.+?)\s+(\d+)$/.exec(line);
        if (match) {
            units[currentUnit].push({ id: wid++, text: match[1].trim(), phonetic: match[2].trim(), meaning: match[3].trim(), page: parseInt(match[4]) });
            totalWords++;
            continue;
        }
        match = /^(.+?)\s+([\u4e00-\u9fa5].+?)\s+(\d+)$/.exec(line);
        if (match) {
            units[currentUnit].push({ id: wid++, text: match[1].trim(), phonetic: null, meaning: match[2].trim(), page: parseInt(match[3]) });
            totalWords++;
            continue;
        }
    }

    if (totalWords === 0) return { error: '未识别到有效单词行。格式：apple /æpəl/ n. 苹果 1' };
    return { bookId, book: { title: bookTitle, units }, wordCount: totalWords, unitCount: Object.keys(units).length };
}

function loadCustomBanks() {
    const existing = localStorage.getItem('eng_global_custom_banks');
    if (!existing) return;
    try {
        const customBanks = JSON.parse(existing);
        Object.keys(customBanks).forEach(id => {
            if (!WORD_BANKS[id]) WORD_BANKS[id] = customBanks[id];
        });
    } catch (e) { /* ignore corrupt data */ }
}

function populateBookSelect() {
    const sel = document.getElementById('book-select');
    sel.innerHTML = '<option value="">-- 请选择书籍 --</option>';
    for (const [id, book] of Object.entries(WORD_BANKS)) {
        const opt = document.createElement('option');
        opt.value = id; opt.textContent = book.title;
        if (id === userSettings.last_book_id) opt.selected = true;
        sel.appendChild(opt);
    }
}

function selectBookAndUnit(bookId, unitId) {
    const book = WORD_BANKS[bookId];
    if (!book) return;

    document.getElementById('book-select').value = bookId;
    populateUnitSelect(bookId);
    document.getElementById('unit-select').value = unitId;
    loadWords(bookId, unitId);
}

function populateUnitSelect(bookId) {
    const book = WORD_BANKS[bookId];
    const sel = document.getElementById('unit-select');
    sel.disabled = false;
    sel.innerHTML = '<option value="">-- 请选择单元 --</option>';
    if (!book) return;
    for (const [unitName, words] of Object.entries(book.units)) {
        const opt = document.createElement('option');
        opt.value = unitName; opt.textContent = `${unitName} (${words.length}词)`;
        sel.appendChild(opt);
    }
}

function loadWords(bookId, unitId) {
    const book = WORD_BANKS[bookId];
    if (!book) return;
    const words = book.units[unitId] || [];

    const records = loadRecords(bookId);
    currentWords = words.map(w => ({...w}));
    injectRecords(currentWords, records);
    filteredWords = [...currentWords];
    currentWordIndex = 0;

    renderWords(filteredWords);
    updateStats();
    hideNoWordsHint();

    userSettings.last_book_id = bookId;
    userSettings.last_unit_id = unitId;
    saveSettings(userSettings);
}

// ------------------ 事件绑定 ------------------

function bindEvents() {
    document.getElementById('book-select').addEventListener('change', e => {
        if (isPhase(PHASE.TESTING) || isPhase(PHASE.TRANSITIONING)) return;
        const bookId = e.target.value;
        if (!bookId) {
            document.getElementById('unit-select').disabled = true;
            currentWords = [];
            filteredWords = [];
            clearOverviewState();
            showNoWordsHint();
            return;
        }
        clearOverviewState();
        populateUnitSelect(bookId);
    });

    document.getElementById('unit-select').addEventListener('change', e => {
        if (isPhase(PHASE.TESTING) || isPhase(PHASE.TRANSITIONING)) return;
        const unitId = e.target.value;
        const bookId = document.getElementById('book-select').value;
        if (!unitId) {
            currentWords = [];
            filteredWords = [];
            showNoWordsHint();
            return;
        }
        document.getElementById('word-search').value = '';
        loadWords(bookId, unitId);
    });

    document.getElementById('word-search').addEventListener('input', e => {
        const query = e.target.value.toLowerCase().trim();
        if (!query) filteredWords = [...currentWords];
        else filteredWords = currentWords.filter(w =>
            w.text.toLowerCase().includes(query) || w.meaning.toLowerCase().includes(query));
        renderWords(filteredWords);
    });

    document.getElementById('mode-challenge').onclick = () => {
        if (!guardTabSwitch('challenge')) return;
        refreshChallengeCards();
        switchMode('challenge');
    };

    document.getElementById('mode-learn').onclick = () => {
        if (!guardTabSwitch('learn')) return;
        if (!hasValidSelection()) {
            showNoWordsHint();
            return;
        }
        startFlow();
    };

    document.getElementById('mode-overview').onclick = () => {
        if (!guardTabSwitch('overview')) return;
        switchMode('overview');
    };

    document.getElementById('fc-container').onclick = () => {
        handleCardClick();
    };
}

function guardedQuizStart() {
    if (!hasValidSelection()) {
        showNoWordsHint();
        return;
    }
    if (isPhase(PHASE.TESTING)) {
        showModal('放弃测验？', '当前测验进度将丢失，确定要开始新测验吗？', '⏳',
            () => {
                stopTimer();
                setPhase(PHASE.BROWSING);
                resetQuizView();
                startTestEngine('quiz');
            });
        return;
    }
    if (isPhase(PHASE.TRANSITIONING)) return;
    if (isPhase(PHASE.LEARNING) || hasActiveLearningSession()) {
        const correctCount = flowAnsweredCount - flowMistakeCount;
        const rate = flowAnsweredCount > 0 ? Math.round((correctCount / flowAnsweredCount) * 100) : 0;
        showFlowToast(
            '🧠 已学习 ' + flowAnsweredCount + ' 词 · 正确率 ' + rate + '%',
            '继续学习', '开始测验',
            () => { switchMode('learn'); },
            () => {
                cleanupFlowState();
                startTestEngine('quiz');
            });
        return;
    }
    startTestEngine('quiz');
}

// ------------------ 开发面板 ------------------
function toggleDevPanel() {
    const panel = document.getElementById('dev-panel');
    const btn = document.getElementById('btn-dev-toggle');
    if (panel.classList.contains('show')) {
        panel.classList.remove('show');
        btn.textContent = '⚙';
    } else {
        panel.classList.add('show');
        btn.textContent = '✕';
    }
}

function toggleEbbAccel() {
    ebbAccelEnabled = !ebbAccelEnabled;
    const btn = document.getElementById('dev-ebb-accel');
    btn.textContent = ebbAccelEnabled ? '加速中' : '关闭';
    btn.style.background = ebbAccelEnabled ? '#f59e0b' : '#e5e7eb';
    btn.style.color = ebbAccelEnabled ? '#fff' : '#6b7280';
}

function timeSkip(minutes) {
    Object.keys(WORD_BANKS).forEach(bookId => {
        const records = loadRecords(bookId);
        let modified = false;
        Object.values(records).forEach(r => {
            if (r.last_review_time) {
                const t = new Date(r.last_review_time);
                r.last_review_time = new Date(t.getTime() - minutes * 60000).toISOString();
                modified = true;
            }
        });
        if (modified) saveRecords(bookId, records);
    });
}

function resetSystem() {
    showModal('出厂重置', '确定删除所有用户的学习记录、ID 和自定义词库？此操作不可撤销。', '🗑️', () => {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k.startsWith('eng_')) keys.push(k);
        }
        keys.forEach(k => localStorage.removeItem(k));
        location.reload();
    });
}

// ------------------ 开发面板 ------------------
document.getElementById('dev-learn').oninput = function() {
    document.getElementById('dev-learn-val').textContent = this.value;
    devLearnSize = parseInt(this.value);
};
document.getElementById('dev-quiz').oninput = function() {
    document.getElementById('dev-quiz-val').textContent = this.value;
    devQuizSize = parseInt(this.value);
};

init();
