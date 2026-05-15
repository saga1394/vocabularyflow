// ------------------ 状态机 (唯一权威) ------------------
const PHASE = { BROWSING: 'browsing', LEARNING: 'learning', TRANSITIONING: 'transitioning', TESTING: 'testing' };
let appPhase = PHASE.BROWSING;

function setPhase(p) { appPhase = p; }
function isPhase(p) { return appPhase === p; }

// ------------------ 数据状态 ------------------
let currentWords = [];
let filteredWords = [];
let currentWordIndex = 0;
let isFlipped = false;

// ------------------ 学习引擎状态 ------------------
let flowLearningQueue = [];
let flowTestingQueue = [];
let flowStage = 'learn';
let flowMistakeCount = 0;
let flowAnsweredCount = 0;
let flowStreak = 0;
let flowStreakDirection = null;
let cardMasteryRecorded = false;
let cardAutoTimer = null;
let devLearnSize = 20;
let devQuizSize = 10;
let ebbAccelEnabled = false;

let userSettings = {
    last_book_id: null,
    last_unit_id: null
};

let activeUserId = null;
let userList = [];

// ------------------ 测试引擎状态 ------------------
const TEST_CONFIGS = {
    quiz:  { total: 10, timeSec: 120,  label: '闪卡小测', icon: '📝', badgeClass: 'quiz',  scoreClass: 'quiz',  speakerClass: 'quiz',  spellMode: '',       colorKey: 'quiz-color',  tagClass: 'quiz' },
    test:  { total: 30, timeSec: 600,  label: '单元测试', icon: '📋', badgeClass: 'test',  scoreClass: 'test',  speakerClass: 'test',  spellMode: 'test-mode',  colorKey: 'test-color', tagClass: 'test' },
    exam:  { total: 50, timeSec: 1200, label: '词库大考', icon: '🏆', badgeClass: 'exam',  scoreClass: 'exam',  speakerClass: 'exam',  spellMode: 'exam-mode', colorKey: 'exam-color', tagClass: 'exam' },
};
const SPELL_RATIO = 0.4;

let testMode = null;
let testConfig = null;
let testData = [];
let testQTypes = [];
let testQIndex = 0;
let testCorrectCount = 0;
let testWrongCount = 0;
let testTimeLeft = 0;
let testTimerInterval = null;
let testAnswered = false;
let spellTarget = '';
let spellInputChars = [];
let spellHintTimer = null;

// ------------------ localStorage 封装 (per-user) ------------------
const STORAGE_PREFIX = 'eng_';

function _userKey(type, id) {
    return STORAGE_PREFIX + activeUserId + '_' + type + (id ? '_' + id : '');
}

function loadRecords(bookId) {
    try { return JSON.parse(localStorage.getItem(_userKey('rec', bookId)) || '{}'); }
    catch (e) { return {}; }
}
function saveRecords(bookId, records) {
    localStorage.setItem(_userKey('rec', bookId), JSON.stringify(records));
}
function loadAllRecords() {
    const result = {};
    const prefix = _userKey('rec', '');
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith(prefix)) {
            try { result[key.replace(prefix, '')] = JSON.parse(localStorage.getItem(key)); }
            catch (e) {}
        }
    }
    return result;
}
function loadSettings() {
    try { return JSON.parse(localStorage.getItem(_userKey('settings')) || '{}'); }
    catch (e) { return {}; }
}
function saveSettings(s) {
    localStorage.setItem(_userKey('settings'), JSON.stringify(s));
}
function resetAllData() {
    const prefix = _userKey('rec', '');
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith(prefix) || k === _userKey('settings')) keys.push(k);
    }
    keys.forEach(k => localStorage.removeItem(k));
}

function migrateOldDataIfNeeded() {
    const existing = localStorage.getItem('eng_user_list');
    if (existing) {
        try {
            const list = JSON.parse(existing);
            if (list.length > 0 && typeof list[0] === 'string') {
                localStorage.setItem('eng_user_list', JSON.stringify(
                    list.map(id => ({ id, name: id, pin: '0000' }))
                ));
            }
        } catch (e) { localStorage.removeItem('eng_user_list'); }
    }
    if (localStorage.getItem('eng_user_list')) return;
    const oldSettings = localStorage.getItem('eng_settings');
    if (oldSettings) {
        localStorage.setItem('eng_default_settings', oldSettings);
        localStorage.removeItem('eng_settings');
    }
    for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key.startsWith('eng_rec_')) {
            const bookId = key.replace('eng_rec_', '');
            localStorage.setItem('eng_default_rec_' + bookId, localStorage.getItem(key));
            localStorage.removeItem(key);
        }
    }
    if (localStorage.getItem('eng_custom_banks')) {
        localStorage.setItem('eng_global_custom_banks', localStorage.getItem('eng_custom_banks'));
        localStorage.removeItem('eng_custom_banks');
    }
    if (localStorage.getItem('eng_active_user')) localStorage.removeItem('eng_active_user');
    const oldUserDataExists = localStorage.getItem('eng_default_settings') || localStorage.getItem('eng_default_rec_Junior_PEP_7A');
    if (oldUserDataExists) {
        localStorage.setItem('eng_user_list', JSON.stringify([{id:'default',name:'默认用户',pin:'0000'}]));
    }
}

function loadUserList() {
    try { return JSON.parse(localStorage.getItem('eng_user_list') || '[]'); }
    catch (e) { return []; }
}
function saveUserList(list) {
    localStorage.setItem('eng_user_list', JSON.stringify(list));
}
function switchUser(userId) {
    activeUserId = userId;
    localStorage.setItem('eng_active_user', userId);
    const s = loadSettings();
    userSettings.last_book_id = s.last_book_id || null;
    userSettings.last_unit_id = s.last_unit_id || null;
}

function createUser(name, pin) {
    const id = name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_\u4e00-\u9fa5]/g, '') || name;
    const list = loadUserList();
    if (list.length >= 3) return null;
    if (list.find(u => u.id === id)) return null;
    const user = { id, name, pin };
    list.push(user);
    saveUserList(list);
    return user;
}
function deleteUser(userId, pin) {
    const list = loadUserList();
    const user = list.find(u => u.id === userId);
    if (!user || user.pin !== pin) return false;
    const updated = list.filter(u => u.id !== userId);
    saveUserList(updated);
    const prefix = STORAGE_PREFIX + userId + '_';
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith(prefix)) keys.push(k);
    }
    keys.forEach(k => localStorage.removeItem(k));
    localStorage.removeItem('eng_active_user');
    return true;
}
function verifyPin(userId, pin) {
    const list = loadUserList();
    const user = list.find(u => u.id === userId);
    return user && user.pin === pin;
}

// ------------------ 从预编译词库注入记录 ------------------
function injectRecords(words, records) {
    words.forEach(w => {
        const r = records[w.id] || {};
        w.mastery = r.mastery || 0;
        w.quiz_count = r.quiz_count || 0;
        w.wrong_count = r.wrong_count || 0;
        w.last_review_time = r.last_review_time || null;
        w.review_interval = r.review_interval || 4;
        w.consecutive_correct = r.consecutive_correct || 0;
    });
}
