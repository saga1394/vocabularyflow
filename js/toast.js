// ------------------ Modal 确认弹窗 ------------------
function showModal(title, message, icon, onConfirm, showCancel = true) {
    const el = document.getElementById('custom-modal');
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-message').textContent = message;
    document.getElementById('modal-icon').textContent = icon || '❓';
    document.getElementById('modal-cancel').style.display = showCancel ? 'block' : 'none';
    document.getElementById('modal-confirm').textContent = '确定';
    document.getElementById('modal-cancel').textContent = '取消';
    el.classList.remove('hidden');

    document.getElementById('modal-confirm').onclick = () => {
        el.classList.add('hidden');
        if (onConfirm) onConfirm();
    };
    document.getElementById('modal-cancel').onclick = () => {
        el.classList.add('hidden');
    };
}

// ------------------ 心流轻提示条 ------------------
let _toastTimer = null;

function showFlowToast(text, stayLabel, goLabel, onStay, onGo) {
    const el = document.getElementById('flow-toast');
    const textEl = document.getElementById('flow-toast-text');
    const stayBtn = document.getElementById('flow-toast-stay');
    const goBtn = document.getElementById('flow-toast-go');

    textEl.textContent = text;
    el.classList.remove('hidden');
    el.classList.add('show');

    if (_toastTimer) clearTimeout(_toastTimer);

    if (stayLabel) {
        stayBtn.textContent = stayLabel;
        stayBtn.style.display = '';
        stayBtn.onclick = () => { hideFlowToast(); if (onStay) onStay(); };
    } else {
        stayBtn.style.display = 'none';
    }

    if (goLabel) {
        goBtn.textContent = goLabel;
        goBtn.style.display = '';
        goBtn.onclick = () => { hideFlowToast(); if (onGo) onGo(); };
    } else {
        goBtn.style.display = 'none';
    }

    const hasButtons = !!(stayLabel || goLabel);
    const mobilePad = window.innerWidth <= 500 ? ' + env(safe-area-inset-bottom, 0px)' : '';
    if (hasButtons) {
        el.style.padding = 'calc(14px' + mobilePad + ') 20px calc(18px' + mobilePad + ')';
    } else {
        el.style.padding = 'calc(18px' + mobilePad + ') 24px';
    }
    textEl.style.fontSize = hasButtons ? '14px' : '16px';
    textEl.style.textAlign = hasButtons ? 'left' : 'center';
    textEl.style.marginBottom = hasButtons ? '10px' : '0';
    const btnsRow = document.getElementById('flow-toast').querySelector('.flow-toast-btns');
    btnsRow.style.display = hasButtons ? 'flex' : 'none';

    const autoHideMs = hasButtons ? 3000 : 3500;
    _toastTimer = setTimeout(hideFlowToast, autoHideMs);
}

function hideFlowToast() {
    const el = document.getElementById('flow-toast');
    el.classList.remove('show');
    if (_toastTimer) { clearTimeout(_toastTimer); _toastTimer = null; }
}

let _pinCallback = null;
let _pinBuffer = '';
let _shakeTimer = null;

function promptPin(title, callback) {
    if (_shakeTimer) { clearTimeout(_shakeTimer); _shakeTimer = null; }
    _pinCallback = callback;
    _pinBuffer = '';
    document.getElementById('pin-title').textContent = title || '输入 PIN 码';
    updatePinDots();
    document.getElementById('pin-pad').classList.remove('hidden');
}

function pressPinKey(key) {
    if (key === 'back') {
        _pinBuffer = _pinBuffer.slice(0, -1);
    } else if (_pinBuffer.length < 4) {
        _pinBuffer += key;
    }
    updatePinDots();
    if (_pinBuffer.length === 4) {
        setTimeout(() => {
            const cb = _pinCallback;
            if (cb) cb(_pinBuffer);
        }, 250);
    }
}

function shakePinDots() {
    const container = document.getElementById('pin-dots');
    if (container) container.classList.add('wrong');
    _shakeTimer = setTimeout(() => {
        if (container) container.classList.remove('wrong');
        _pinBuffer = '';
        updatePinDots();
        _shakeTimer = null;
    }, 400);
}

function flashPinSuccess() {
    const dots = document.querySelectorAll('#pin-dots span');
    dots.forEach(d => { d.style.background = '#22c55e'; });
}

function updatePinDots() {
    const dots = document.querySelectorAll('#pin-dots span');
    dots.forEach((d, i) => {
        d.style.background = '';
        d.className = i < _pinBuffer.length ? 'filled' : '';
    });
}

function cancelPin() {
    if (_shakeTimer) { clearTimeout(_shakeTimer); _shakeTimer = null; }
    document.getElementById('pin-pad').classList.add('hidden');
    _pinCallback = null;
    _pinBuffer = '';
}
