// ------------------ 艾宾浩斯算法（纯函数）------------------

const EBBINGHAUS_INTERVALS = { 1: 4, 2: 24, 3: 72, 4: 168, 5: 360 };

function masteryUp(current) {
    return Math.min(current + 1, 5);
}
function masteryDown(current) {
    return Math.max(current - 1, 1);
}

function applyResult(current, correct, isQuiz = false) {
    const now = new Date().toISOString();
    const result = { ...current, last_review_time: now };

    if (correct) {
        result.mastery = masteryUp(current.mastery || 0);
        result.consecutive_correct = (current.consecutive_correct || 0) + 1;
        const cc = result.consecutive_correct;
        result.review_interval = EBBINGHAUS_INTERVALS[cc] || 360;
    } else {
        result.mastery = masteryDown(current.mastery || 0);
        result.wrong_count = (current.wrong_count || 0) + 1;
        result.consecutive_correct = 0;
        result.review_interval = 1;
    }

    if (isQuiz) {
        result.quiz_count = (current.quiz_count || 0) + 1;
    }

    return result;
}

function isWordDue(record, accel = false) {
    if (!record || !record.last_review_time) return true;
    try {
        const last = new Date(record.last_review_time);
        const intervalMs = (record.review_interval || 4) * (accel ? 1000 : 3600000);
        return Date.now() >= last.getTime() + intervalMs;
    } catch (e) {
        return true;
    }
}

function buildEbbinghausQueue(words, learnSize, accel = false) {
    if (!words || words.length === 0) return [];

    const due = [];
    const unlearned = [];
    const notDue = [];

    words.forEach(w => {
        const m = w.mastery || 0;
        if (m === 0) {
            unlearned.push(w);
        } else if (isWordDue(w, accel)) {
            due.push(w);
        } else {
            notDue.push(w);
        }
    });

    due.sort((a, b) => (b.wrong_count || 0) - (a.wrong_count || 0));
    unlearned.sort((a, b) => (b.wrong_count || 0) - (a.wrong_count || 0));

    const combined = [...due, ...unlearned, ...notDue];
    const seen = new Set();
    const unique = [];
    for (const w of combined) {
        if (!seen.has(w.id)) { seen.add(w.id); unique.push(w); }
    }

    return unique.slice(0, learnSize);
}
