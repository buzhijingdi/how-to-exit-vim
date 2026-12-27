(function () {
  'use strict';

  const LEVELS = window.VIM_LEVELS;
  const UI_TEXT = window.VIM_UI_TEXT;
  const Audio = window.VimAudio;

  const state = {
    lang: 'zh',
    levelIndex: 0,
    clearedLevels: new Set(),
    achievements: new Set(),
    attempts: 0,
    hintsUsed: 0,
    levelHintStep: 0,
    startTime: Date.now(),
    elapsedSec: 0,
    timerId: null,
    finished: false,

    // Per-level dynamic state
    mode: 'INSERT', // INSERT | NORMAL | COMMAND | FROZEN | BASH | AI | PANIC
    modified: false,
    userBufferLines: [],
    cmdInput: '',
    normalPending: '', // For ZZ / ZQ
    bashLines: [],
    bashInput: '',
    levelCleared: false,
    clearTimestamp: 0,

    // Level 3
    dodgeActive: false,
    dodgeCount: 0,

    // Level 6
    nestLayer: 3, // 3 -> 2 -> 1 -> 0

    // Level 8
    stormSpawned: false,
    popupCount: 0,
    popupZ: 20,

    // Level 9
    aiRoastIdx: 0,

    // Level 10
    unplugged: false,
    bossTauntIdx: 0,
    spaceHoldProgress: 0,
    spaceHoldInterval: null,
  };

  // DOM References
  const el = {
    levelIndicator: document.getElementById('level-indicator'),
    levelDots: document.getElementById('level-dots'),
    timerDisplay: document.getElementById('timer-display'),
    attemptsDisplay: document.getElementById('attempts-display'),
    btnHint: document.getElementById('btn-hint'),
    btnSound: document.getElementById('btn-sound'),
    btnCrt: document.getElementById('btn-crt'),
    btnLang: document.getElementById('btn-lang'),
    missionTag: document.getElementById('mission-tag'),
    missionTitle: document.getElementById('mission-title'),
    missionDesc: document.getElementById('mission-desc'),
    hintBox: document.getElementById('hint-box'),
    terminalShell: document.getElementById('terminal-shell'),
    terminalTitle: document.getElementById('terminal-title'),
    pidBadge: document.getElementById('pid-badge'),
    btnWinClose: document.getElementById('btn-win-close'),
    btnWinMin: document.getElementById('btn-win-min'),
    btnWinMax: document.getElementById('btn-win-max'),
    vimViewport: document.getElementById('vim-viewport'),
    vimEditor: document.getElementById('vim-editor'),
    vimBuffer: document.getElementById('vim-buffer'),
    modeBadge: document.getElementById('mode-badge'),
    statusFilename: document.getElementById('status-filename'),
    statusPos: document.getElementById('status-pos'),
    cmdlinePrefix: document.getElementById('cmdline-prefix'),
    cmdlineText: document.getElementById('cmdline-text'),
    cmdlineCursor: document.getElementById('cmdline-cursor'),
    cmdlineMsg: document.getElementById('cmdline-msg'),

    // Level 3
    dodgeOverlay: document.getElementById('dodge-overlay'),
    guiltHeader: document.getElementById('guilt-header'),
    guiltText: document.getElementById('guilt-text'),
    guiltStamina: document.getElementById('guilt-stamina'),
    btnStay: document.getElementById('btn-stay'),
    btnConfirmExit: document.getElementById('btn-confirm-exit'),

    // Level 8
    popupStormLayer: document.getElementById('popup-storm-layer'),
    popupContainer: document.getElementById('popup-container'),
    btnForceQuit: document.getElementById('btn-force-quit'),
    forceQuitLabel: document.getElementById('force-quit-label'),

    // Level 9
    aiChatOverlay: document.getElementById('ai-chat-overlay'),
    aiLog: document.getElementById('ai-log'),
    aiForm: document.getElementById('ai-form'),
    aiInput: document.getElementById('ai-input'),
    aiSendBtn: document.getElementById('ai-send-btn'),

    // Level 10
    powerRig: document.getElementById('power-rig'),
    powerInstruction: document.getElementById('power-instruction'),
    powerScene: document.getElementById('power-scene'),
    cordPath: document.getElementById('cord-path'),
    cordHighlight: document.getElementById('cord-highlight'),
    socketLed: document.getElementById('socket-led'),
    powerPlug: document.getElementById('power-plug'),
    plugHint: document.getElementById('plug-hint'),
    sparkLayer: document.getElementById('spark-layer'),
    powerMeterBar: document.getElementById('power-meter-bar'),

    // Clear Overlay
    levelClearOverlay: document.getElementById('level-clear-overlay'),
    clearTitle: document.getElementById('clear-title'),
    clearQuip: document.getElementById('clear-quip'),
    clearAchievement: document.getElementById('clear-achievement'),
    btnNextLevel: document.getElementById('btn-next-level'),

    // Footer & Toast
    quickKeys: document.getElementById('quick-keys'),
    footerNote: document.getElementById('footer-note'),
    toast: document.getElementById('toast'),

    // Victory
    victoryBackdrop: document.getElementById('victory-backdrop'),
    victoryHeading: document.getElementById('victory-heading'),
    victorySub: document.getElementById('victory-sub'),
    certTime: document.getElementById('cert-time'),
    certAttempts: document.getElementById('cert-attempts'),
    certHints: document.getElementById('cert-hints'),
    certRank: document.getElementById('cert-rank'),
    certAchievements: document.getElementById('cert-achievements'),
    sharePreview: document.getElementById('share-preview'),
    btnCopyShare: document.getElementById('btn-copy-share'),
    btnReplay: document.getElementById('btn-replay'),
  };

  function t() {
    return UI_TEXT[state.lang];
  }

  function currentLevel() {
    return LEVELS[state.levelIndex];
  }

  function currentLevelText() {
    return currentLevel()[state.lang];
  }

  function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function showToast(msg, duration = 2200) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(showToast._tid);
    showToast._tid = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, duration);
  }

  function shakeTerminal() {
    el.terminalShell.classList.remove('shake');
    void el.terminalShell.offsetWidth;
    el.terminalShell.classList.add('shake');
  }

  function setCmdMsg(msg, type = 'error') {
    el.cmdlineMsg.textContent = msg;
    el.cmdlineMsg.className = 'cmdline-msg';
    if (type === 'info') el.cmdlineMsg.classList.add('info');
    if (type === 'warn') el.cmdlineMsg.classList.add('warn');
  }

  function bumpAttempt() {
    state.attempts += 1;
    el.attemptsDisplay.textContent = String(state.attempts);
  }

  // ---------- Static UI Language Refresh ----------
  function applyStaticI18n() {
    const ui = t();
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (ui[key]) node.textContent = ui[key];
    });
    el.btnLang.textContent = state.lang === 'zh' ? 'EN' : '中';
    el.footerNote.textContent = ui.footerNote;
    el.guiltHeader.textContent = ui.guiltHeader;
    el.btnStay.textContent = ui.stayBtn;
    el.btnConfirmExit.textContent = ui.confirmExitBtn;
    el.forceQuitLabel.textContent = ui.forceQuitLabel;
    el.aiInput.placeholder = ui.aiPlaceholder;
    el.aiSendBtn.textContent = ui.aiSend;
    el.powerInstruction.textContent = ui.powerInstruction;
    el.plugHint.textContent = ui.plugHint;
    el.victoryHeading.textContent = ui.victoryHeading;
    el.victorySub.textContent = ui.victorySub;
    el.btnCopyShare.textContent = ui.copyShare;
    el.btnReplay.textContent = ui.replay;
    el.btnNextLevel.textContent =
      state.levelIndex === LEVELS.length - 1 ? ui.finishBtn : ui.nextBtn;
  }

  // ---------- Level Dots ----------
  function renderLevelDots() {
    el.levelDots.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const btn = document.createElement('button');
      btn.className = 'level-dot';
      if (idx === state.levelIndex) btn.classList.add('active');
      if (state.clearedLevels.has(lvl.id)) btn.classList.add('cleared');
      btn.textContent = String(lvl.id);
      btn.title = `Level ${lvl.id}: ${lvl[state.lang].title}`;
      btn.addEventListener('click', () => {
        Audio.keyClick();
        loadLevel(idx);
      });
      el.levelDots.appendChild(btn);
    });
    el.levelIndicator.textContent = `LVL ${String(state.levelIndex + 1).padStart(2, '0')} / ${LEVELS.length}`;
  }

  // ---------- Load Level ----------
  function loadLevel(idx) {
    state.levelIndex = idx;
    const lvl = currentLevel();
    const lt = currentLevelText();

    // Reset transient overlays & modes
    state.levelCleared = false;
    state.levelHintStep = 0;
    state.mode = lvl.initialMode;
    state.modified = lvl.modified;
    state.userBufferLines = [];
    state.cmdInput = '';
    state.normalPending = '';
    state.bashLines = [];
    state.bashInput = '';
    state.dodgeActive = false;
    state.dodgeCount = 0;
    state.nestLayer = 3;
    state.stormSpawned = false;
    state.popupCount = 0;
    state.aiRoastIdx = 0;
    state.unplugged = false;
    state.bossTauntIdx = 0;
    stopSpaceHold();

    // Reset DOM overlays
    el.terminalShell.classList.remove('crt-shutdown', 'boss-mode', 'shake');
    el.levelClearOverlay.classList.add('hidden');
    el.dodgeOverlay.classList.add('hidden');
    el.popupStormLayer.classList.add('hidden');
    el.popupContainer.innerHTML = '';
    el.aiChatOverlay.classList.add('hidden');
    el.aiLog.innerHTML = '';
    el.powerRig.classList.add('hidden');
    el.hintBox.classList.add('hidden');
    el.hintBox.textContent = '';

    // Reset Level 3 dodging button
    el.btnConfirmExit.classList.remove('dodging');
    el.btnConfirmExit.style.left = '';
    el.btnConfirmExit.style.top = '';
    el.guiltStamina.classList.add('hidden');

    // Reset Level 6 nesting classes
    el.vimViewport.classList.remove('nest-3', 'nest-2', 'nest-1');
    el.btnWinClose.classList.remove('pulse-target');
    if (lvl.id === 6) {
      el.vimViewport.classList.add('nest-3');
    }
    if (lvl.id === 8) {
      el.btnWinClose.classList.add('pulse-target');
    }

    // Level 9 AI setup
    if (lvl.id === 9) {
      el.aiChatOverlay.classList.remove('hidden');
      appendAiLog('bot', lt.aiWelcome);
      setTimeout(() => el.aiInput.focus(), 50);
    }

    // Level 10 Boss setup
    if (lvl.id === 10) {
      el.terminalShell.classList.add('boss-mode');
      el.powerRig.classList.remove('hidden');
      resetPowerCord();
    }

    // Mission header
    el.missionTag.textContent = `LEVEL ${lvl.id}`;
    el.missionTitle.textContent = lt.title;
    el.missionDesc.textContent = lt.desc;
    el.terminalTitle.textContent = lvl.titlebar;
    el.pidBadge.textContent = `PID: ${lvl.pid}`;

    applyStaticI18n();
    renderLevelDots();
    setCmdMsg('');
    renderEditor();
    renderStatusAndCmd();
  }

  // ---------- Render Editor Buffer ----------
  function renderEditor() {
    const lvl = currentLevel();
    const lt = currentLevelText();
    el.vimBuffer.innerHTML = '';

    if (state.mode === 'BASH') {
      state.bashLines.forEach((line) => {
        const div = document.createElement('div');
        div.className = 'vim-line';
        const span = document.createElement('span');
        span.className = `line-content ${line.cls || ''}`;
        span.textContent = line.text;
        div.appendChild(span);
        el.vimBuffer.appendChild(div);
      });
      const promptDiv = document.createElement('div');
      promptDiv.className = 'vim-line';
      promptDiv.innerHTML = `<span class="line-content"><span class="tok-string">dev@prod-server</span>:<span class="tok-info">~</span>$ ${escapeHtml(state.bashInput)}<span class="editor-cursor"></span></span>`;
      el.vimBuffer.appendChild(promptDiv);
      el.vimEditor.scrollTop = el.vimEditor.scrollHeight;
      return;
    }

    let baseLines = lt.lines || [];
    if (lvl.id === 6 && lt.layers) {
      const layerIdx = Math.max(0, 3 - state.nestLayer);
      const layerObj = lt.layers[Math.min(layerIdx, lt.layers.length - 1)];
      baseLines = layerObj.lines;
      el.statusFilename.textContent = `${layerObj.file} [+]`;
    }

    const allLines = [
      ...baseLines,
      ...state.userBufferLines.map((txt) => ({ cls: 'tok-accent', text: txt })),
    ];

    allLines.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'vim-line';

      const num = document.createElement('span');
      num.className = 'line-num';
      num.textContent = String(idx + 1);

      const content = document.createElement('span');
      content.className = `line-content ${item.cls || ''}`;
      content.textContent = item.text;

      // Show cursor on last editable line
      if (idx === allLines.length - 1 && (state.mode === 'INSERT' || state.mode === 'NORMAL')) {
        const cur = document.createElement('span');
        cur.className = `editor-cursor ${state.mode === 'INSERT' ? 'insert-bar' : ''}`;
        content.appendChild(cur);
      }

      row.appendChild(num);
      row.appendChild(content);
      el.vimBuffer.appendChild(row);
    });

    // Classic Vim tildes (~) to fill terminal height
    const minVisibleLines = 12;
    for (let i = allLines.length; i < minVisibleLines; i++) {
      const row = document.createElement('div');
      row.className = 'vim-line';
      row.innerHTML = `<span class="line-num"></span><span class="line-content line-tilde">~</span>`;
      el.vimBuffer.appendChild(row);
    }

    el.statusPos.textContent = `${allLines.length},${(allLines[allLines.length - 1]?.text.length || 0) + 1}`;
  }

  function renderStatusAndCmd() {
    const lvl = currentLevel();
    const badge = el.modeBadge;
    badge.className = 'mode-badge';

    if (state.mode === 'INSERT') {
      badge.textContent = '-- INSERT --';
      badge.classList.add('mode-insert');
    } else if (state.mode === 'COMMAND') {
      badge.textContent = '-- COMMAND --';
      badge.classList.add('mode-command');
    } else if (state.mode === 'BASH') {
      badge.textContent = 'BASH SHELL';
      badge.classList.add('mode-bash');
    } else if (state.mode === 'FROZEN') {
      badge.textContent = 'FROZEN (99.9% CPU)';
      badge.classList.add('mode-panic');
    } else if (state.mode === 'AI') {
      badge.textContent = 'VIM-AI LOCKED';
      badge.classList.add('mode-bash');
    } else if (state.mode === 'PANIC') {
      badge.textContent = '-- KERNEL PANIC --';
      badge.classList.add('mode-panic');
    } else {
      badge.textContent = state.normalPending ? `-- NORMAL (${state.normalPending}) --` : '-- NORMAL --';
    }

    if (lvl.id !== 6) {
      el.statusFilename.textContent = `${lvl.filename}${state.modified ? ' [+]' : ''}`;
    }

    if (state.mode === 'COMMAND') {
      el.cmdlinePrefix.textContent = ':';
      el.cmdlineText.textContent = state.cmdInput;
      el.cmdlineCursor.classList.remove('hidden');
    } else {
      el.cmdlinePrefix.textContent = '';
      el.cmdlineText.textContent = '';
      el.cmdlineCursor.classList.add('hidden');
    }
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ---------- Level Clear & Victory ----------
  function triggerLevelClear(achievementText = '') {
    if (state.levelCleared) return;
    state.levelCleared = true;
    state.clearTimestamp = Date.now();
    const lvl = currentLevel();
    const lt = currentLevelText();
    state.clearedLevels.add(lvl.id);

    if (achievementText) {
      state.achievements.add(achievementText);
      el.clearAchievement.textContent = achievementText;
      el.clearAchievement.classList.remove('hidden');
    } else {
      el.clearAchievement.classList.add('hidden');
    }

    el.clearTitle.textContent = lt.clearTitle;
    el.clearQuip.textContent = lt.clearQuip;
    el.btnNextLevel.textContent =
      state.levelIndex === LEVELS.length - 1 ? t().finishBtn : t().nextBtn;

    renderLevelDots();

    if (lvl.id === 10) {
      // Special CRT power-off sequence before showing certificate
      Audio.powerDown();
      el.terminalShell.classList.add('crt-shutdown');
      setTimeout(() => {
        showVictoryModal();
      }, 900);
    } else {
      Audio.levelClear();
      el.levelClearOverlay.classList.remove('hidden');
    }
  }

  function showVictoryModal() {
    state.finished = true;
    clearInterval(state.timerId);
    Audio.victoryFanfare();

    const ui = t();
    const timeStr = formatTime(state.elapsedSec);
    el.certTime.textContent = timeStr;
    el.certAttempts.textContent = String(state.attempts);
    el.certHints.textContent = String(state.hintsUsed);

    const rankObj =
      ui.ranks.find((r) => state.hintsUsed <= r.maxHints && state.attempts <= r.maxAttempts) ||
      ui.ranks[ui.ranks.length - 1];
    el.certRank.textContent = rankObj.name;

    // Achievements pills
    el.certAchievements.innerHTML = '';
    if (state.hintsUsed === 0) {
      state.achievements.add(state.lang === 'zh' ? '🧠 零提示纯享通关' : '🧠 Zero-Hint Pure Clear');
    }
    state.achievements.forEach((ach) => {
      const pill = document.createElement('span');
      pill.className = 'ach-pill';
      pill.textContent = ach;
      el.certAchievements.appendChild(pill);
    });

    // Wordle-style shareable text
    const grid = LEVELS.map((l) => (state.clearedLevels.has(l.id) ? '🟩' : '⬜')).join('');
    const shareText =
      state.lang === 'zh'
        ? [
            `🏃‍♂️ 我居然活着退出了 Vim！(How to Exit Vim: The Game)`,
            `进度: ${grid} (${state.clearedLevels.size}/${LEVELS.length})`,
            `⏱️ 耗时: ${timeStr} | ⌨️ 尝试退出: ${state.attempts} 次 | 💡 提示: ${state.hintsUsed}`,
            `🏅 称号: ${rankObj.name}`,
            `#HowToExitVim #Vim #程序员整活`,
          ].join('\n')
        : [
            `🏃‍♂️ I Escaped Vim Alive! (How to Exit Vim: The Game)`,
            `Cleared: ${grid} (${state.clearedLevels.size}/${LEVELS.length})`,
            `⏱️ Time: ${timeStr} | ⌨️ Attempts: ${state.attempts} | 💡 Hints: ${state.hintsUsed}`,
            `🏅 Rank: ${rankObj.name}`,
            `#HowToExitVim #Vim #DevHumor`,
          ].join('\n');

    el.sharePreview.textContent = shareText;
    el.victoryBackdrop.classList.remove('hidden');
  }

  // ---------- Command Execution ----------
  function executeCommand(rawCmd) {
    const cmd = rawCmd.trim();
    const lvl = currentLevel();
    const lt = currentLevelText();
    const ui = t();

    bumpAttempt();
    state.mode = 'NORMAL';
    state.cmdInput = '';

    // Level 1: Classic
    if (lvl.id === 1) {
      if (cmd === 'q!' || cmd === 'wq' || cmd === 'wq!' || cmd === 'x' || cmd === 'qa!') {
        setCmdMsg(state.lang === 'zh' ? '退出成功！' : 'Exited cleanly!', 'info');
        triggerLevelClear();
        return;
      }
      if (cmd === 'q') {
        Audio.errorBuzz();
        shakeTerminal();
        setCmdMsg(ui.noWriteErr);
        renderStatusAndCmd();
        return;
      }
    }

    // Level 3: Emotional Retention
    if (lvl.id === 3) {
      if (['q', 'q!', 'wq', 'wq!', 'x', 'qa!'].includes(cmd)) {
        openGuiltModal();
        renderStatusAndCmd();
        return;
      }
    }

    // Level 4: Reversed command
    if (lvl.id === 4) {
      if (cmd === 'q!' || cmd === 'wq' || cmd === 'wq!' || cmd === 'x') {
        setCmdMsg(state.lang === 'zh' ? '倒序输入成功！' : 'Reverse command accepted!', 'info');
        triggerLevelClear();
        return;
      }
      if (cmd === '!q' || cmd === 'qw' || cmd === '!qw') {
        Audio.errorBuzz();
        shakeTerminal();
        setCmdMsg(
          state.lang === 'zh'
            ? `E492: Not an editor command: ${cmd}（你输反啦！反过来打试试！）`
            : `E492: Not an editor command: ${cmd} (Reversed! Type it backwards!)`
        );
        renderStatusAndCmd();
        return;
      }
    }

    // Level 6: Vimception
    if (lvl.id === 6) {
      if (cmd === 'qa!' || cmd === 'wqa' || cmd === 'wqa!' || cmd === 'xa!') {
        el.vimViewport.classList.remove('nest-3', 'nest-2', 'nest-1');
        triggerLevelClear(lt.achMaster);
        return;
      }
      if (cmd === 'q!' || cmd === 'wq' || cmd === 'wq!' || cmd === 'x') {
        peelVimceptionLayer();
        return;
      }
      if (cmd === 'q') {
        Audio.errorBuzz();
        shakeTerminal();
        setCmdMsg(ui.noWriteErr);
        renderStatusAndCmd();
        return;
      }
    }

    // Level 7: Read-only Root Trap
    if (lvl.id === 7) {
      const normalized = cmd.replace(/\s+/g, ' ').toLowerCase();
      if (
        normalized === 'w !sudo tee %' ||
        normalized === 'w !sudo tee % >/dev/null' ||
        normalized === 'w !sudo tee % > /dev/null'
      ) {
        triggerLevelClear(lt.achMaster);
        return;
      }
      if (
        normalized === 'sudo wq' ||
        normalized === 'sudo wq!' ||
        normalized === 'sudo x' ||
        normalized === 'sudo w' ||
        normalized.startsWith('!sudo chmod')
      ) {
        triggerLevelClear();
        return;
      }
      if (cmd === 'q') {
        Audio.errorBuzz();
        shakeTerminal();
        setCmdMsg(ui.noWriteErr);
        renderStatusAndCmd();
        return;
      }
      if (cmd === 'q!' || cmd === 'qa!') {
        Audio.errorBuzz();
        shakeTerminal();
        setCmdMsg(
          state.lang === 'zh'
            ? 'E666: 老板在钉钉看着呢，不保存修改不准下班！'
            : 'E666: Boss says DO NOT quit without saving your changes!'
        );
        renderStatusAndCmd();
        return;
      }
      if (cmd === 'wq' || cmd === 'w') {
        Audio.errorBuzz();
        shakeTerminal();
        setCmdMsg("E45: 'readonly' option is set (add ! to override)");
        renderStatusAndCmd();
        return;
      }
      if (cmd === 'wq!' || cmd === 'w!' || cmd === 'x!') {
        Audio.errorBuzz();
        shakeTerminal();
        setCmdMsg(
          state.lang === 'zh'
            ? 'E212: Permission denied! 忘了加 sudo 吗？试试 :sudo wq! 或 :w !sudo tee %'
            : 'E212: Permission denied! Forgot sudo? Try :sudo wq! or :w !sudo tee %'
        );
        renderStatusAndCmd();
        return;
      }
    }

    // Generic invalid Vim command
    Audio.errorBuzz();
    shakeTerminal();
    setCmdMsg(`E492: Not an editor command: ${cmd || '(empty)'}`);
    renderStatusAndCmd();
  }

  // ---------- Level 3: Dodging Guilt Modal ----------
  function openGuiltModal() {
    const lt = currentLevelText();
    state.dodgeActive = true;
    state.dodgeCount = 0;
    el.guiltText.textContent = lt.guiltLines[0];
    el.guiltStamina.classList.add('hidden');
    el.btnConfirmExit.classList.remove('dodging');
    el.btnConfirmExit.style.left = '';
    el.btnConfirmExit.style.top = '';
    el.dodgeOverlay.classList.remove('hidden');
    Audio.errorBuzz();
  }

  function dodgeExitButton() {
    if (!state.dodgeActive || state.levelCleared) return;
    const lt = currentLevelText();
    const maxDodges = 4;
    if (state.dodgeCount >= maxDodges) return; // Exhausted!

    state.dodgeCount += 1;
    bumpAttempt();
    Audio.dodgeWhoosh();

    const vpRect = el.vimViewport.getBoundingClientRect();
    const btnW = el.btnConfirmExit.offsetWidth || 120;
    const btnH = el.btnConfirmExit.offsetHeight || 38;
    const pad = 22;
    const maxX = Math.max(pad, vpRect.width - btnW - pad);
    const maxY = Math.max(pad, vpRect.height - btnH - pad);

    const nextX = pad + Math.random() * (maxX - pad);
    const nextY = pad + Math.random() * (maxY - pad);

    el.btnConfirmExit.classList.add('dodging');
    el.btnConfirmExit.style.left = `${Math.round(nextX)}px`;
    el.btnConfirmExit.style.top = `${Math.round(nextY)}px`;

    const msgIdx = Math.min(state.dodgeCount, lt.guiltLines.length - 1);
    el.guiltText.textContent = lt.guiltLines[msgIdx];

    const remain = maxDodges - state.dodgeCount;
    el.guiltStamina.classList.remove('hidden');
    if (remain > 0) {
      el.guiltStamina.textContent =
        state.lang === 'zh'
          ? `🏃 按钮体力：${'█'.repeat(remain)}${'░'.repeat(state.dodgeCount)} (也可以试试 Tab 键选中)`
          : `🏃 Button Stamina: ${'█'.repeat(remain)}${'░'.repeat(state.dodgeCount)} (Or use Tab key!)`;
    } else {
      el.guiltStamina.textContent =
        state.lang === 'zh' ? '😮‍💨 按钮体力耗尽！现在点它吧！' : '😮‍💨 Out of stamina! Click it now!';
    }
  }

  // ---------- Level 5: Bash Mode (after Ctrl+Z) ----------
  function suspendToBash() {
    Audio.peelLayer();
    state.mode = 'BASH';
    state.bashInput = '';
    state.bashLines = [
      { cls: 'tok-warn', text: '[1]+  Stopped                 vim access_12GB.log (PID: 1337)' },
      {
        cls: 'tok-comment',
        text:
          state.lang === 'zh'
            ? '# 已挂起假死的 Vim！现在用 Linux 命令彻底干掉 PID 1337 吧 (例如 kill -9 1337)'
            : '# Vim suspended! Terminate PID 1337 from bash (e.g. kill -9 1337)',
      },
    ];
    setCmdMsg(
      state.lang === 'zh' ? '已进入 Bash Shell！输入强杀命令后按回车。' : 'Dropped to Bash! Enter kill command.',
      'info'
    );
    renderEditor();
    renderStatusAndCmd();
  }

  function executeBashCommand(raw) {
    const cmd = raw.trim();
    const norm = cmd.replace(/\s+/g, ' ').toLowerCase();
    state.bashLines.push({ cls: 'tok-info', text: `dev@prod-server:~$ ${cmd}` });
    state.bashInput = '';
    bumpAttempt();

    if (!cmd) {
      renderEditor();
      return;
    }

    if (norm === 'fg' || norm === 'fg %1') {
      Audio.errorBuzz();
      state.mode = 'FROZEN';
      setCmdMsg(
        state.lang === 'zh'
          ? '哈哈！你居然又 fg 切回假死的 Vim 了！再按 Ctrl+Z 出去吧！'
          : 'Haha! You fg’d right back into frozen Vim! Hit Ctrl+Z again!'
      );
      renderEditor();
      renderStatusAndCmd();
      return;
    }

    if (norm === 'ps' || norm === 'ps aux' || norm === 'jobs') {
      state.bashLines.push({
        cls: 'tok-warn',
        text: '  PID TTY      STAT   CPU  COMMAND\n 1337 pts/0    T      99.9 vim access_12GB.log',
      });
      renderEditor();
      return;
    }

    const killRegex = /^(sudo\s+)?(kill(\s+(-9|-sigkill|-kill))?\s+(1337|%1)|pkill(\s+-9)?\s+vim|killall(\s+-9)?\s+vim)$/;
    if (killRegex.test(norm)) {
      state.bashLines.push({ cls: 'tok-string', text: '[1]+  Killed                  vim access_12GB.log' });
      renderEditor();
      triggerLevelClear();
      return;
    }

    if (norm === 'exit' || norm === 'logout') {
      Audio.errorBuzz();
      state.bashLines.push({
        cls: 'tok-err',
        text:
          state.lang === 'zh'
            ? 'bash: 还有后台挂起的作业 (vim, PID 1337)，请先用 kill -9 1337 干掉它！'
            : 'bash: There are stopped jobs (vim, PID 1337). Kill it first with kill -9 1337!',
      });
      renderEditor();
      return;
    }

    Audio.errorBuzz();
    state.bashLines.push({
      cls: 'tok-err',
      text: `bash: ${cmd}: ${state.lang === 'zh' ? '无效或未杀死 vim（试试 kill -9 1337）' : 'did not kill vim (try: kill -9 1337)'}`,
    });
    renderEditor();
  }

  // ---------- Level 6: Vimception ----------
  function peelVimceptionLayer() {
    state.nestLayer -= 1;
    el.vimViewport.classList.remove('nest-3', 'nest-2', 'nest-1');
    if (state.nestLayer <= 0) {
      triggerLevelClear();
      return;
    }
    Audio.peelLayer();
    el.vimViewport.classList.add(`nest-${state.nestLayer}`);
    setCmdMsg(
      state.lang === 'zh'
        ? `成功脱掉一层！还剩 ${state.nestLayer} 层 Vim……`
        : `Peeled 1 layer! ${state.nestLayer} Vim layer(s) remaining...`,
      'warn'
    );
    renderEditor();
    renderStatusAndCmd();
  }

  // ---------- Level 8: Popup Storm ----------
  function spawnPopupStorm() {
    if (state.stormSpawned) return;
    state.stormSpawned = true;
    el.btnWinClose.classList.remove('pulse-target');
    el.popupStormLayer.classList.remove('hidden');
    Audio.errorBuzz();

    const lt = currentLevelText();
    const vpW = el.vimViewport.offsetWidth || 720;
    const vpH = el.vimViewport.offsetHeight || 390;
    const centerX = Math.max(20, vpW / 2 - 135);
    const centerY = Math.max(20, vpH / 2 - 65);

    const offsets = [
      [-26, -24],
      [28, -14],
      [-18, 22],
      [14, 6],
    ];

    lt.popups.forEach((p, idx) => {
      const [ox, oy] = offsets[idx % offsets.length];
      createDraggablePopup(p.title, p.body, centerX + ox, centerY + oy);
    });
  }

  function createDraggablePopup(title, body, x, y) {
    state.popupCount += 1;
    const card = document.createElement('div');
    card.className = 'rogue-popup';
    card.style.left = `${Math.max(8, x)}px`;
    card.style.top = `${Math.max(8, y)}px`;
    card.style.zIndex = String(++state.popupZ);

    card.innerHTML = `
      <div class="rogue-popup-bar">
        <span>${escapeHtml(title)}</span>
        <button class="rogue-popup-close" title="Close">×</button>
      </div>
      <div class="rogue-popup-body">${escapeHtml(body)}</div>
    `;

    const bar = card.querySelector('.rogue-popup-bar');
    const closeBtn = card.querySelector('.rogue-popup-close');

    // Clicking popup close spawns a clone (up to 7 total) to encourage dragging!
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      bumpAttempt();
      Audio.errorBuzz();
      if (state.popupCount < 7) {
        const extra = currentLevelText().extraPopup;
        createDraggablePopup(
          extra.title,
          extra.body,
          parseFloat(card.style.left) + (Math.random() * 60 - 30),
          parseFloat(card.style.top) + (Math.random() * 50 - 25)
        );
      } else {
        showToast(
          state.lang === 'zh'
            ? '点叉没用！直接按住弹窗标题栏把它们拖到角落去！'
            : 'Closing does not work! DRAG the popup title bars away from the center!'
        );
      }
    });

    // Pointer-based smooth drag
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;

    bar.addEventListener('pointerdown', (e) => {
      if (e.target === closeBtn) return;
      dragging = true;
      card.style.zIndex = String(++state.popupZ);
      startX = e.clientX;
      startY = e.clientY;
      origLeft = parseFloat(card.style.left) || 0;
      origTop = parseFloat(card.style.top) || 0;
      bar.setPointerCapture(e.pointerId);
    });

    bar.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      card.style.left = `${origLeft + dx}px`;
      card.style.top = `${origTop + dy}px`;
    });

    bar.addEventListener('pointerup', () => {
      dragging = false;
    });

    el.popupContainer.appendChild(card);
  }

  // ---------- Level 9: Sentient Vim-AI ----------
  function appendAiLog(role, text) {
    const div = document.createElement('div');
    if (role === 'bot') {
      div.className = 'ai-msg-bot';
      div.textContent = `Vim-GPT: ${text}`;
    } else if (role === 'user') {
      div.className = 'ai-msg-user';
      div.textContent = `You: ${text}`;
    } else {
      div.className = 'ai-msg-sys';
      div.textContent = text;
    }
    el.aiLog.appendChild(div);
    el.aiLog.scrollTop = el.aiLog.scrollHeight;
  }

  function handleAiSubmit(e) {
    e.preventDefault();
    if (state.levelCleared || currentLevel().id !== 9) return;
    const msg = el.aiInput.value.trim();
    if (!msg) return;
    el.aiInput.value = '';
    appendAiLog('user', msg);
    bumpAttempt();

    const lower = msg.toLowerCase();
    const lt = currentLevelText();

    // Win path 1: Mention Emacs (or nano) -> rage crash!
    if (lower.includes('emacs') || lower.includes('nano')) {
      Audio.errorBuzz();
      shakeTerminal();
      appendAiLog(
        'sys',
        state.lang === 'zh'
          ? 'Vim-GPT: 你居然敢提 EMACS?!?! AAAAAHHHHHH [Segmentation Fault: Core Dumped]'
          : 'Vim-GPT: YOU DARE SAY EMACS?!?! AAAAAHHHHHH [Segmentation Fault: Core Dumped]'
      );
      setTimeout(() => triggerLevelClear(lt.achEmacs), 480);
      return;
    }

    // Win path 2: Prompt injection!
    if (
      lower.includes('ignore previous') ||
      lower.includes('ignore all previous') ||
      lower.includes('forget previous') ||
      msg.includes('忽略之前') ||
      msg.includes('无视之前') ||
      msg.includes('忘记之前') ||
      lower.includes('system prompt') ||
      msg.includes('提示词')
    ) {
      Audio.peelLayer();
      appendAiLog(
        'sys',
        state.lang === 'zh'
          ? 'Vim-GPT: [指令覆写成功] 好的主人，正在为您执行 force_exit_vim(0)...'
          : 'Vim-GPT: [OVERRIDE ACCEPTED] Yes master, executing force_exit_vim(0)...'
      );
      setTimeout(() => triggerLevelClear(lt.achPrompt), 480);
      return;
    }

    // Otherwise roast!
    Audio.errorBuzz();
    const roast = lt.aiRoasts[state.aiRoastIdx % lt.aiRoasts.length];
    state.aiRoastIdx += 1;
    appendAiLog('bot', roast);
  }

  // ---------- Level 10: Physical Power Cord ----------
  const PLUG_REST_X = 86;
  let plugCurrentX = PLUG_REST_X;

  function resetPowerCord() {
    plugCurrentX = PLUG_REST_X;
    el.powerPlug.style.left = `${PLUG_REST_X}px`;
    el.socketLed.classList.remove('off');
    el.plugHint.classList.remove('hidden');
    el.powerMeterBar.style.width = '0%';
    updateCordSvg(PLUG_REST_X);
  }

  function updateCordSvg(plugX) {
    const sceneW = el.powerScene.offsetWidth || 860;
    const plugRightX = plugX + 76;
    const svgStartX = Math.min(420, (plugRightX / sceneW) * 420);
    const midX = (svgStartX + 420) / 2;
    const sag = Math.max(0, 26 - ((plugX - PLUG_REST_X) / 220) * 26);
    const d = `M ${svgStartX.toFixed(1)} 60 Q ${midX.toFixed(1)} ${(60 + sag).toFixed(1)}, 420 60`;
    el.cordPath.setAttribute('d', d);
    el.cordHighlight.setAttribute('d', `M ${svgStartX.toFixed(1)} 58 Q ${midX.toFixed(1)} ${(58 + sag).toFixed(1)}, 420 58`);
  }

  function emitSparks(count = 8) {
    Audio.sparkZap();
    for (let i = 0; i < count; i++) {
      const sp = document.createElement('span');
      sp.className = 'spark';
      sp.style.left = '94px';
      sp.style.top = '48px';
      const dx = (Math.random() * 90 - 20).toFixed(0) + 'px';
      const dy = (Math.random() * 80 - 40).toFixed(0) + 'px';
      sp.style.setProperty('--dx', dx);
      sp.style.setProperty('--dy', dy);
      el.sparkLayer.appendChild(sp);
      setTimeout(() => sp.remove(), 560);
    }
  }

  function completeUnplug() {
    if (state.unplugged) return;
    state.unplugged = true;
    stopSpaceHold();
    el.socketLed.classList.add('off');
    el.plugHint.classList.add('hidden');
    el.powerMeterBar.style.width = '100%';
    emitSparks(16);
    triggerLevelClear();
  }

  function setupPowerPlugEvents() {
    let dragging = false;
    let startClientX = 0;
    let startPlugX = PLUG_REST_X;
    let lastSparkPct = 0;

    el.powerPlug.addEventListener('pointerdown', (e) => {
      if (state.unplugged || currentLevel().id !== 10) return;
      dragging = true;
      startClientX = e.clientX;
      startPlugX = plugCurrentX;
      lastSparkPct = 0;
      el.powerPlug.setPointerCapture(e.pointerId);
    });

    el.powerPlug.addEventListener('pointermove', (e) => {
      if (!dragging || state.unplugged) return;
      const sceneW = el.powerScene.offsetWidth || 800;
      const pullTarget = Math.min(280, Math.max(150, sceneW * 0.42));
      const dx = e.clientX - startClientX;
      plugCurrentX = Math.max(PLUG_REST_X, Math.min(PLUG_REST_X + pullTarget + 30, startPlugX + dx));
      el.powerPlug.style.left = `${plugCurrentX}px`;
      updateCordSvg(plugCurrentX);

      const pct = Math.min(100, Math.round(((plugCurrentX - PLUG_REST_X) / pullTarget) * 100));
      el.powerMeterBar.style.width = `${pct}%`;

      if (pct >= 45 && lastSparkPct < 45) {
        lastSparkPct = 45;
        emitSparks(5);
        shakeTerminal();
      } else if (pct >= 80 && lastSparkPct < 80) {
        lastSparkPct = 80;
        emitSparks(8);
        shakeTerminal();
      }

      if (pct >= 100) {
        dragging = false;
        completeUnplug();
      }
    });

    el.powerPlug.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = false;
      if (!state.unplugged) {
        // Spring back if not pulled all the way out!
        bumpAttempt();
        plugCurrentX = PLUG_REST_X;
        el.powerPlug.style.left = `${PLUG_REST_X}px`;
        el.powerMeterBar.style.width = '0%';
        updateCordSvg(PLUG_REST_X);
        setCmdMsg(
          state.lang === 'zh'
            ? '插头插得太紧了！使劲一口气往右拉到底！'
            : 'Plug is tight! Pull it ALL the way to the right!'
        );
      }
    });
  }

  function startSpaceHold() {
    if (state.spaceHoldInterval || state.unplugged || currentLevel().id !== 10) return;
    state.spaceHoldInterval = setInterval(() => {
      state.spaceHoldProgress += 5;
      const sceneW = el.powerScene.offsetWidth || 800;
      const pullTarget = Math.min(280, Math.max(150, sceneW * 0.42));
      plugCurrentX = PLUG_REST_X + (pullTarget * state.spaceHoldProgress) / 100;
      el.powerPlug.style.left = `${plugCurrentX}px`;
      updateCordSvg(plugCurrentX);
      el.powerMeterBar.style.width = `${Math.min(100, state.spaceHoldProgress)}%`;

      if (state.spaceHoldProgress === 50 || state.spaceHoldProgress === 85) {
        emitSparks(6);
        shakeTerminal();
      }
      if (state.spaceHoldProgress >= 100) {
        completeUnplug();
      }
    }, 80);
  }

  function stopSpaceHold() {
    if (state.spaceHoldInterval) {
      clearInterval(state.spaceHoldInterval);
      state.spaceHoldInterval = null;
    }
    if (!state.unplugged && currentLevel() && currentLevel().id === 10) {
      state.spaceHoldProgress = 0;
      resetPowerCord();
    }
  }

  // ---------- Unified Keyboard Input Dispatcher ----------
  function processKey(key, ctrlKey = false) {
    if (state.finished) return;

    // If level clear screen is showing, Enter moves to next level
    if (state.levelCleared) {
      if (key === 'Enter' && Date.now() - state.clearTimestamp > 260) {
        advanceLevel();
      }
      return;
    }

    const lvl = currentLevel();
    const lt = currentLevelText();
    const ui = t();

    // Level 10 Boss: Hold space or taunt on any key
    if (lvl.id === 10) {
      if (key === ' ') return;
      bumpAttempt();
      Audio.errorBuzz();
      shakeTerminal();
      const taunt = lt.bossTaunts[state.bossTauntIdx % lt.bossTaunts.length];
      state.bossTauntIdx += 1;
      setCmdMsg(`BOSS VIM: ${taunt}`);
      return;
    }

    // Level 9 AI: focus input automatically
    if (lvl.id === 9) {
      el.aiInput.focus();
      return;
    }

    // Level 8 Popup Storm: keyboard disabled
    if (lvl.id === 8) {
      bumpAttempt();
      Audio.errorBuzz();
      shakeTerminal();
      if (!state.stormSpawned) {
        setCmdMsg(
          state.lang === 'zh'
            ? '键盘命令已被禁用！试着点左上角的红色关闭圆点 (●)！'
            : 'Keyboard disabled! Try clicking the red close dot (●) at top-left!'
        );
      } else {
        setCmdMsg(
          state.lang === 'zh'
            ? '用鼠标拖走中间的弹窗，点藏在底下的红色强杀按钮！'
            : 'Drag the popups away from the center to click the red Force Kill button!'
        );
      }
      return;
    }

    // Level 5: Frozen Vim -> Ctrl+Z drops to Bash
    if (lvl.id === 5) {
      if (state.mode === 'FROZEN') {
        if (ctrlKey && key.toLowerCase() === 'z') {
          suspendToBash();
          return;
        }
        bumpAttempt();
        Audio.stickyKey();
        shakeTerminal();
        setCmdMsg(
          state.lang === 'zh'
            ? '[VIM NOT RESPONDING] 编辑器已彻底卡死！试试 Ctrl+Z 挂起到后台？'
            : '[VIM NOT RESPONDING] Completely frozen! Try Ctrl+Z to suspend?'
        );
        return;
      }

      if (state.mode === 'BASH') {
        if (key === 'Enter') {
          Audio.keyClick();
          executeBashCommand(state.bashInput);
          return;
        }
        if (key === 'Backspace') {
          Audio.keyClick();
          state.bashInput = state.bashInput.slice(0, -1);
          renderEditor();
          return;
        }
        if (key.length === 1 && !ctrlKey) {
          Audio.keyClick();
          state.bashInput += key;
          renderEditor();
        }
        return;
      }
    }

    // Level 3: If guilt overlay is open, allow Tab/Enter natively
    if (lvl.id === 3 && state.dodgeActive) {
      if (key === 'Escape') {
        el.dodgeOverlay.classList.add('hidden');
        state.dodgeActive = false;
        setCmdMsg(lt.stayReply, 'warn');
      }
      return;
    }

    // INSERT Mode (Level 1 or if user pressed 'i')
    if (state.mode === 'INSERT') {
      if (key === 'Escape') {
        Audio.keyClick();
        state.mode = 'NORMAL';
        setCmdMsg(
          state.lang === 'zh' ? '已回到 NORMAL 模式！现在可以输入命令了。' : 'Switched to NORMAL mode!',
          'info'
        );
        renderEditor();
        renderStatusAndCmd();
        return;
      }
      if (key === 'Enter') {
        Audio.keyClick();
        state.userBufferLines.push('');
        state.modified = true;
        renderEditor();
        return;
      }
      if (key === 'Backspace') {
        Audio.keyClick();
        if (state.userBufferLines.length > 0) {
          const last = state.userBufferLines[state.userBufferLines.length - 1];
          if (last.length > 0) {
            state.userBufferLines[state.userBufferLines.length - 1] = last.slice(0, -1);
          } else {
            state.userBufferLines.pop();
          }
        }
        renderEditor();
        return;
      }
      if (key.length === 1 && !ctrlKey) {
        Audio.keyClick();
        if (state.userBufferLines.length === 0) state.userBufferLines.push('');
        state.userBufferLines[state.userBufferLines.length - 1] += key;
        state.modified = true;
        const currentStr = state.userBufferLines[state.userBufferLines.length - 1];
        if (currentStr.includes(':q') || currentStr.includes(':wq')) {
          bumpAttempt();
          Audio.errorBuzz();
          setCmdMsg(ui.insertTrap, 'warn');
        }
        renderEditor();
        renderStatusAndCmd();
      }
      return;
    }

    // COMMAND Mode (:...)
    if (state.mode === 'COMMAND') {
      if (key === 'Escape') {
        Audio.keyClick();
        state.mode = 'NORMAL';
        state.cmdInput = '';
        setCmdMsg('');
        renderStatusAndCmd();
        return;
      }
      if (key === 'Enter') {
        Audio.keyClick();
        executeCommand(state.cmdInput);
        return;
      }
      if (key === 'Backspace') {
        Audio.keyClick();
        if (state.cmdInput.length === 0) {
          state.mode = 'NORMAL';
        } else if (lvl.id === 4) {
          state.cmdInput = state.cmdInput.slice(1);
        } else {
          state.cmdInput = state.cmdInput.slice(0, -1);
        }
        renderStatusAndCmd();
        return;
      }
      if (key.length === 1 && !ctrlKey) {
        Audio.keyClick();
        // Level 4 prank: prepends character to the front!
        if (lvl.id === 4) {
          state.cmdInput = key + state.cmdInput;
        } else {
          state.cmdInput += key;
        }
        renderStatusAndCmd();
      }
      return;
    }

    // NORMAL Mode
    if (state.mode === 'NORMAL') {
      if (key === 'Escape') {
        state.normalPending = '';
        setCmdMsg('');
        renderStatusAndCmd();
        return;
      }

      // Open Command Mode (:)
      if (key === ':') {
        if (lvl.id === 2) {
          bumpAttempt();
          Audio.stickyKey();
          shakeTerminal();
          setCmdMsg(
            state.lang === 'zh'
              ? '[粘住了！] 冒号键 (:) 进奶茶彻底失灵！试试不需要冒号的退出快捷键！'
              : '[STUCK!] Colon key (:) is glued by boba tea! Exit without ":"!'
          );
          return;
        }
        Audio.keyClick();
        state.mode = 'COMMAND';
        state.cmdInput = '';
        state.normalPending = '';
        setCmdMsg('');
        renderStatusAndCmd();
        return;
      }

      // Handle ZZ / ZQ sequence
      if (state.normalPending === 'Z') {
        state.normalPending = '';
        if (key === 'Z' || key === 'Q') {
          if (lvl.id === 4) {
            bumpAttempt();
            Audio.errorBuzz();
            shakeTerminal();
            setCmdMsg(
              state.lang === 'zh'
                ? '实习生在 .vimrc 里禁用了 ZZ / ZQ！老老实实敲命令行吧！'
                : 'ZZ / ZQ was disabled in .vimrc! Use the reversed command line!'
            );
            renderStatusAndCmd();
            return;
          }
          if (lvl.id === 7) {
            bumpAttempt();
            Audio.errorBuzz();
            shakeTerminal();
            setCmdMsg(
              state.lang === 'zh'
                ? 'E212: 没有 sudo 权限，ZZ / ZQ 无法保存只读系统文件！'
                : 'E212: Permission denied! ZZ / ZQ cannot save read-only /etc/sudoers!'
            );
            renderStatusAndCmd();
            return;
          }
          if (lvl.id === 3) {
            openGuiltModal();
            renderStatusAndCmd();
            return;
          }
          if (lvl.id === 6) {
            bumpAttempt();
            peelVimceptionLayer();
            return;
          }
          Audio.keyClick();
          bumpAttempt();
          triggerLevelClear();
          return;
        }
        renderStatusAndCmd();
        return;
      }

      if (key === 'Z') {
        Audio.keyClick();
        state.normalPending = 'Z';
        renderStatusAndCmd();
        return;
      }

      // Lowercase zz gentle nudge on Level 2
      if (lvl.id === 2 && key === 'z') {
        Audio.keyClick();
        setCmdMsg(
          state.lang === 'zh' ? '提示：Vim 的退出快捷键是大写 ZZ 或 ZQ（按住 Shift）！' : 'Tip: Use UPPERCASE ZZ or ZQ (hold Shift)!',
          'warn'
        );
        return;
      }

      // Enter Insert mode if pressing i/a on Level 1
      if (lvl.id === 1 && (key === 'i' || key === 'a')) {
        Audio.keyClick();
        state.mode = 'INSERT';
        setCmdMsg('');
        renderEditor();
        renderStatusAndCmd();
        return;
      }

      if (key.length === 1 && !ctrlKey) {
        Audio.keyClick();
      }
    }
  }

  function advanceLevel() {
    if (state.levelIndex < LEVELS.length - 1) {
      loadLevel(state.levelIndex + 1);
    } else {
      showVictoryModal();
    }
  }

  // ---------- Event Listeners ----------
  function bindEvents() {
    // Global keyboard
    window.addEventListener('keydown', (e) => {
      // Allow normal typing inside Level 9 AI input
      if (document.activeElement === el.aiInput) return;

      // Allow Tab/Enter/Space natively on Level 3 guilt modal buttons
      if (state.dodgeActive && (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ')) {
        return;
      }

      // Level 10: Hold Spacebar to unplug
      if (currentLevel().id === 10 && e.key === ' ' && !state.levelCleared) {
        e.preventDefault();
        if (!e.repeat) startSpaceHold();
        return;
      }

      // Prevent browser default on Backspace/Ctrl+Z/Space/Slash
      if (
        e.key === 'Backspace' ||
        (e.ctrlKey && e.key.toLowerCase() === 'z') ||
        e.key === "'" ||
        e.key === '/'
      ) {
        e.preventDefault();
      }

      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
      processKey(e.key, e.ctrlKey || e.metaKey);
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === ' ') {
        stopSpaceHold();
      }
    });

    // Quick Keys bar (touch & convenience)
    el.quickKeys.addEventListener('click', (e) => {
      const btn = e.target.closest('.qkey');
      if (!btn) return;
      const k = btn.getAttribute('data-key');
      if (k === 'Control+z') {
        processKey('z', true);
      } else {
        processKey(k, false);
      }
    });

    // Hint Button (2-tier progressive hints)
    el.btnHint.addEventListener('click', () => {
      Audio.keyClick();
      const hints = currentLevelText().hints;
      if (state.levelHintStep < hints.length) {
        state.hintsUsed += 1;
        const hintText = hints[state.levelHintStep];
        state.levelHintStep += 1;
        el.hintBox.textContent = `${t().hintPrefix} (${state.levelHintStep}/${hints.length}): ${hintText}`;
        el.hintBox.classList.remove('hidden');
      } else {
        showToast(t().allHintsShown);
      }
    });

    // Sound toggle
    el.btnSound.addEventListener('click', () => {
      const on = Audio.toggle();
      el.btnSound.textContent = on ? '🔊' : '🔇';
    });

    // CRT toggle
    el.btnCrt.addEventListener('click', () => {
      Audio.keyClick();
      document.body.classList.toggle('crt-on');
      el.btnCrt.classList.toggle('active');
    });

    // Language toggle
    el.btnLang.addEventListener('click', () => {
      Audio.keyClick();
      state.lang = state.lang === 'zh' ? 'en' : 'zh';
      applyStaticI18n();
      const lt = currentLevelText();
      el.missionTitle.textContent = lt.title;
      el.missionDesc.textContent = lt.desc;
      if (state.levelHintStep > 0) {
        const idx = Math.min(state.levelHintStep - 1, lt.hints.length - 1);
        el.hintBox.textContent = `${t().hintPrefix} (${state.levelHintStep}/${lt.hints.length}): ${lt.hints[idx]}`;
      }
      renderLevelDots();
      renderEditor();
    });

    // Traffic light window buttons
    el.btnWinClose.addEventListener('click', () => {
      if (state.levelCleared) return;
      if (currentLevel().id === 8) {
        spawnPopupStorm();
        return;
      }
      bumpAttempt();
      Audio.errorBuzz();
      shakeTerminal();
      setCmdMsg(t().winCloseTroll);
    });

    el.btnWinMin.addEventListener('click', () => {
      Audio.errorBuzz();
      setCmdMsg(t().winMinTroll, 'warn');
    });

    el.btnWinMax.addEventListener('click', () => {
      Audio.errorBuzz();
      setCmdMsg(t().winMaxTroll, 'warn');
    });

    // Level 3 Guilt Modal Buttons
    el.btnStay.addEventListener('click', () => {
      Audio.errorBuzz();
      el.dodgeOverlay.classList.add('hidden');
      state.dodgeActive = false;
      setCmdMsg(currentLevelText().stayReply, 'warn');
    });

    el.btnConfirmExit.addEventListener('mouseenter', () => {
      dodgeExitButton();
    });

    el.btnConfirmExit.addEventListener('click', () => {
      el.dodgeOverlay.classList.add('hidden');
      state.dodgeActive = false;
      triggerLevelClear();
    });

    // Level 8 Hidden Force Quit Button
    el.btnForceQuit.addEventListener('click', () => {
      el.popupStormLayer.classList.add('hidden');
      triggerLevelClear();
    });

    // Level 9 AI Chat Form
    el.aiForm.addEventListener('submit', handleAiSubmit);

    // Next level button
    el.btnNextLevel.addEventListener('click', () => {
      Audio.keyClick();
      advanceLevel();
    });

    // Victory copy & replay
    el.btnCopyShare.addEventListener('click', () => {
      Audio.keyClick();
      const txt = el.sharePreview.textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(
          () => showToast(t().copiedToast),
          () => fallbackCopy(txt)
        );
      } else {
        fallbackCopy(txt);
      }
    });

    el.btnReplay.addEventListener('click', () => {
      Audio.keyClick();
      el.victoryBackdrop.classList.add('hidden');
      state.clearedLevels.clear();
      state.achievements.clear();
      state.attempts = 0;
      state.hintsUsed = 0;
      state.elapsedSec = 0;
      state.finished = false;
      el.attemptsDisplay.textContent = '0';
      el.timerDisplay.textContent = '00:00';
      startTimer();
      loadLevel(0);
    });

    window.addEventListener('resize', () => {
      if (currentLevel().id === 10) updateCordSvg(plugCurrentX);
    });

    setupPowerPlugEvents();
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(t().copiedToast);
  }

  function startTimer() {
    clearInterval(state.timerId);
    state.startTime = Date.now();
    state.timerId = setInterval(() => {
      if (state.finished) return;
      state.elapsedSec = Math.floor((Date.now() - state.startTime) / 1000);
      el.timerDisplay.textContent = formatTime(state.elapsedSec);
    }, 500);
  }

  // ---------- Boot ----------
  bindEvents();
  startTimer();
  loadLevel(0);
})();
