'use strict';

/* ================= 音效（Web Audio 实时合成，无外部音频文件） ================= */
let _ac = null;
let _muted = false;
try { _muted = localStorage.getItem('jyx_mute') === '1'; } catch (e) { /* ignore */ }

function ac() {
  if (!_ac) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C) _ac = new C();
  }
  if (_ac && _ac.state === 'suspended') { _ac.resume(); }
  return _ac;
}

function isMuted() { return _muted; }

function tone(freq, dur, type, vol, delay) {
  if (_muted) return;
  const ctx = ac();
  if (!ctx) return;
  const t0 = ctx.currentTime + (delay || 0);
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function sfx(kind) {
  if (_muted) return;
  try {
    switch (kind) {
      case 'click': tone(420, 0.05, 'triangle', 0.05); break;
      case 'hit': tone(200, 0.12, 'square', 0.07); tone(150, 0.1, 'square', 0.05, 0.05); break;
      case 'crit': tone(320, 0.1, 'sawtooth', 0.09); tone(520, 0.14, 'sawtooth', 0.08, 0.06); break;
      case 'skill': tone(520, 0.1, 'sawtooth', 0.07); tone(700, 0.14, 'sawtooth', 0.07, 0.07); break;
      case 'heal': tone(520, 0.12, 'sine', 0.07); tone(660, 0.16, 'sine', 0.07, 0.09); break;
      case 'miss': tone(280, 0.06, 'sine', 0.04); break;
      case 'coin': tone(880, 0.07, 'triangle', 0.07); tone(1180, 0.1, 'triangle', 0.07, 0.06); break;
      case 'win': tone(523, 0.12, 'triangle', 0.09); tone(659, 0.12, 'triangle', 0.09, 0.12); tone(784, 0.22, 'triangle', 0.09, 0.24); break;
      case 'lose': tone(300, 0.18, 'sine', 0.08); tone(220, 0.28, 'sine', 0.08, 0.18); break;
      case 'lvl': tone(660, 0.1, 'triangle', 0.08); tone(880, 0.12, 'triangle', 0.08, 0.1); tone(1100, 0.18, 'triangle', 0.08, 0.22); break;
      case 'ult': tone(180, 0.18, 'sawtooth', 0.1); tone(90, 0.3, 'sawtooth', 0.09, 0.12); tone(720, 0.2, 'triangle', 0.08, 0.2); break;
      case 'open': tone(440, 0.08, 'sine', 0.05); break;
    }
  } catch (e) { /* ignore */ }
}

function toggleMute() {
  _muted = !_muted;
  try { localStorage.setItem('jyx_mute', _muted ? '1' : '0'); } catch (e) { /* ignore */ }
  if (!_muted) sfx('open');
  if (typeof renderHeader === 'function') renderHeader();
}

/* 全局按钮点击音效 */
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', function (e) {
    const t = e.target;
    if (t && t.closest && t.closest('.btn')) sfx('click');
  }, true);
}
