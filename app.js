/**
 * PassFit - 체대 입시 운동 트래커 (최종 완성본)
 * 개선 포함: 설정 모달, SVG 추이 그래프, 엄격한 수치 검증, JSON 백업/복원
 */

document.addEventListener('DOMContentLoaded', () => {

  // ============================================================
  // 1. 상태 초기화
  // ============================================================
  let workouts = JSON.parse(localStorage.getItem('workouts')) || [];
  let settings = JSON.parse(localStorage.getItem('passfit_settings')) || {
    college: '목표 대학교',
    examDate: '2026-10-20',
    weeklyGoal: 300
  };
  let currentEditId = null;
  let currentFilter = 'all';

  // ============================================================
  // 2. DOM 요소 선택
  // ============================================================
  const workoutForm     = document.getElementById('workout-form');
  const workoutIdInput  = document.getElementById('workout-id');
  const typeSelect      = document.getElementById('workout-type');
  const durationInput   = document.getElementById('workout-duration');
  const recordInput     = document.getElementById('workout-record');
  const dateInput       = document.getElementById('workout-date');
  const memoInput       = document.getElementById('workout-memo');
  const recordLabel     = document.getElementById('record-label');
  const recordUnit      = document.getElementById('record-unit');

  const formPanel       = document.getElementById('form-panel');
  const formTitleText   = document.getElementById('form-title-text');
  const editIndicator   = document.getElementById('edit-indicator');
  const btnCancelEdit   = document.getElementById('btn-cancel-edit');
  const btnSave         = document.getElementById('btn-save');
  const btnText         = document.getElementById('btn-text');

  // 대시보드 통계
  const todayCountEl      = document.getElementById('today-count');
  const weeklyDurationEl  = document.getElementById('weekly-duration');
  const pbContainer       = document.getElementById('pb-display-container');
  const ddayDisplay       = document.getElementById('dday-display');
  const targetCollegeLabel = document.getElementById('target-college-label');

  // 게이지
  const goalPercentText = document.getElementById('goal-percent-text');
  const goalProgressBar = document.getElementById('goal-progress-bar');
  const goalCurrentEl   = document.getElementById('goal-current');
  const goalTargetEl    = document.getElementById('goal-target');

  // 잔디
  const grassGrid = document.getElementById('grass-grid');

  // 차트
  const chartPanel    = document.getElementById('chart-panel');
  const svgChart      = document.getElementById('svg-chart');
  const chartTitle    = document.getElementById('chart-title');
  const chartSubtitle = document.getElementById('chart-subtitle');

  // 기록 피드 & 필터
  const sortSelect     = document.getElementById('sort-select');
  const filterChipsEl  = document.getElementById('filter-chips');
  const balanceBar     = document.getElementById('balance-bar');
  const balanceLabels  = document.getElementById('balance-labels');
  const workoutFeed    = document.getElementById('workout-feed');
  const toastContainer = document.getElementById('toast-container');

  // 설정 모달
  const btnOpenSettings   = document.getElementById('btn-open-settings');
  const settingsModal     = document.getElementById('settings-modal');
  const btnCloseSettings  = document.getElementById('btn-close-settings');
  const btnCancelSettings = document.getElementById('btn-cancel-settings');
  const settingsForm      = document.getElementById('settings-form');
  const settingsCollege   = document.getElementById('settings-college');
  const settingsExamDate  = document.getElementById('settings-exam-date');
  const settingsWeeklyGoal = document.getElementById('settings-weekly-goal');

  // 백업/복원
  const btnExport       = document.getElementById('btn-export-backup');
  const btnImportTrigger = document.getElementById('btn-import-trigger');
  const fileImportInput = document.getElementById('file-import-input');

  // ============================================================
  // 3. 유틸리티 함수
  // ============================================================

  // 오늘 날짜 (YYYY-MM-DD)
  const getTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };

  // 이번 주(월~일) 여부
  const isThisWeek = (dateStr) => {
    const d = new Date(dateStr + 'T00:00:00');
    const today = new Date();
    const day = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - (day === 0 ? 6 : day - 1));
    monday.setHours(0,0,0,0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23,59,59,999);
    return d >= monday && d <= sunday;
  };

  // 날짜 포맷 (예: 6월 16일)
  const formatDate = (dateStr) => {
    const p = dateStr.split('-');
    return `${parseInt(p[1],10)}월 ${parseInt(p[2],10)}일`;
  };

  // 로컬스토리지 저장
  const saveWorkouts  = () => localStorage.setItem('workouts', JSON.stringify(workouts));
  const saveSettings  = () => localStorage.setItem('passfit_settings', JSON.stringify(settings));

  // ============================================================
  // 4. 토스트 알림
  // ============================================================
  const showToast = (message, type = 'success') => {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? 'check-circle' : 'alert-circle';
    toast.innerHTML = `<i data-lucide="${icon}"></i><span>${message}</span>`;
    toastContainer.appendChild(toast);
    lucide.createIcons({ nodes: [toast] });
    setTimeout(() => {
      toast.classList.add('fade-out');
      toast.addEventListener('animationend', () => toast.remove(), { once: true });
    }, 3500);
  };

  // ============================================================
  // 5. 종목별 기록 입력 필드 동적 설정
  // ============================================================
  const RECORD_CONFIG = {
    '제자리멀리뛰기': { label: '제자리멀리뛰기 기록 (cm)', unit: 'cm', placeholder: '예: 280', min: 100, max: 400, step: 1 },
    '왕복달리기':     { label: '왕복달리기 기록 (초)',     unit: '초', placeholder: '예: 13.45', min: 5, max: 30, step: 0.01 },
    '윗몸일으키기':   { label: '윗몸일으키기 횟수 (회)',   unit: '회', placeholder: '예: 65', min: 0, max: 120, step: 1 },
    '메디신볼 던지기':{ label: '메디신볼 던지기 기록 (m)', unit: 'm',  placeholder: '예: 11.5', min: 1, max: 25, step: 0.1 },
    '좌전굴/유연성':  { label: '좌전굴/유연성 기록 (cm)',  unit: 'cm', placeholder: '예: 28.5', min: -40, max: 60, step: 0.1 },
    '기타 개인 운동': { label: '개인 연습 기록 (선택)',    unit: '',   placeholder: '수치 입력', min: null, max: null, step: 'any' }
  };

  const updateRecordField = () => {
    const cfg = RECORD_CONFIG[typeSelect.value] || RECORD_CONFIG['기타 개인 운동'];
    recordLabel.textContent = cfg.label;
    recordUnit.textContent = cfg.unit;
    recordInput.placeholder = cfg.placeholder;
    recordInput.step = cfg.step;
    if (cfg.min !== null) recordInput.min = cfg.min;
    else recordInput.removeAttribute('min');
    if (cfg.max !== null) recordInput.max = cfg.max;
    else recordInput.removeAttribute('max');
  };
  typeSelect.addEventListener('change', updateRecordField);

  // ============================================================
  // 6. 엄격한 입력 유효성 검사 (개선①③)
  // ============================================================
  const validateRecord = (type, val) => {
    if (val === null || val === '' || isNaN(val)) return true; // 선택 입력이므로 비어 있으면 통과
    const cfg = RECORD_CONFIG[type];
    if (!cfg || cfg.min === null) return true; // 기타 종목은 범위 체크 없음
    const num = parseFloat(val);
    if (num < cfg.min || num > cfg.max) {
      return `${type} 기록은 ${cfg.min}~${cfg.max} ${cfg.unit} 범위여야 합니다. (입력값: ${num}${cfg.unit})`;
    }
    return true;
  };

  // ============================================================
  // 7. 폼 제출 / 저장 / 수정 로직
  // ============================================================
  workoutForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const id          = workoutIdInput.value;
    const type        = typeSelect.value;
    const durationStr = durationInput.value;
    const recordStr   = recordInput.value;
    const date        = dateInput.value || getTodayStr();
    const memo        = memoInput.value.trim();

    // 에러 초기화
    let hasError = false;
    [typeSelect, durationInput, dateInput, recordInput].forEach(el => el.classList.remove('input-error'));

    if (!type) { typeSelect.classList.add('input-error'); hasError = true; }

    const duration = parseInt(durationStr, 10);
    if (!durationStr || isNaN(duration) || duration <= 0) {
      durationInput.classList.add('input-error'); hasError = true;
    }

    const record = recordStr !== '' ? parseFloat(recordStr) : null;
    const recordValidation = validateRecord(type, record);
    if (recordValidation !== true) {
      recordInput.classList.add('input-error');
      showToast(recordValidation, 'error');
      hasError = true;
    }

    if (hasError) {
      formPanel.classList.add('shake');
      formPanel.addEventListener('animationend', () => formPanel.classList.remove('shake'), { once: true });
      if (recordValidation === true) showToast('운동 종목과 시간을 올바르게 입력해 주세요!', 'error');
      return;
    }

    if (id) {
      // 수정 모드
      const idx = workouts.findIndex(w => w.id === id);
      if (idx !== -1) {
        workouts[idx] = { ...workouts[idx], type, duration, record, date, memo };
        showToast('운동 기록이 성공적으로 수정되었습니다.');
      }
      cancelEditMode();
    } else {
      // 신규 등록
      workouts.push({
        id: Date.now().toString(36) + Math.random().toString(36).substr(2,5),
        type, duration, record, date, memo
      });
      showToast('훈련 기록이 저장되었습니다!');
    }

    saveWorkouts();
    resetForm();
    renderAll();
  });

  const resetForm = () => {
    workoutForm.reset();
    workoutIdInput.value = '';
    dateInput.value = getTodayStr();
    updateRecordField();
  };

  // ============================================================
  // 8. 수정 모드 제어
  // ============================================================
  const enterEditMode = (workout) => {
    currentEditId = workout.id;
    workoutIdInput.value = workout.id;
    typeSelect.value = workout.type;
    updateRecordField();
    durationInput.value = workout.duration;
    recordInput.value   = workout.record !== null ? workout.record : '';
    dateInput.value     = workout.date;
    memoInput.value     = workout.memo;

    formTitleText.innerHTML = '<i data-lucide="edit"></i> 운동 기록 수정';
    editIndicator.style.display = 'flex';
    btnText.textContent = '기록 수정 완료';
    btnSave.style.background = 'linear-gradient(135deg, var(--secondary) 0%, #00ff7a 100%)';
    lucide.createIcons({ nodes: [formPanel] });
    formPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const cancelEditMode = () => {
    currentEditId = null;
    resetForm();
    formTitleText.innerHTML = '<i data-lucide="plus-circle"></i> 새로운 운동 기록';
    editIndicator.style.display = 'none';
    btnText.textContent = '훈련 기록 저장';
    btnSave.style.background = '';
    lucide.createIcons({ nodes: [formPanel] });
  };

  btnCancelEdit.addEventListener('click', cancelEditMode);

  // ============================================================
  // 9. 설정 모달 (개선①: D-Day/목표 커스텀)
  // ============================================================
  const openSettingsModal = () => {
    settingsCollege.value     = settings.college;
    settingsExamDate.value    = settings.examDate;
    settingsWeeklyGoal.value  = settings.weeklyGoal;
    settingsModal.style.display = 'flex';
    lucide.createIcons({ nodes: [settingsModal] });
  };

  const closeSettingsModal = () => {
    settingsModal.style.display = 'none';
  };

  btnOpenSettings.addEventListener('click', openSettingsModal);
  btnCloseSettings.addEventListener('click', closeSettingsModal);
  btnCancelSettings.addEventListener('click', closeSettingsModal);
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettingsModal();
  });

  settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const college     = settingsCollege.value.trim();
    const examDate    = settingsExamDate.value;
    const weeklyGoal  = parseInt(settingsWeeklyGoal.value, 10);

    if (!college || !examDate || !weeklyGoal || weeklyGoal <= 0) {
      showToast('모든 설정 항목을 올바르게 입력해 주세요.', 'error');
      return;
    }

    settings = { college, examDate, weeklyGoal };
    saveSettings();
    closeSettingsModal();
    showToast(`설정이 저장되었습니다! 목표: ${college}`);
    renderAll();
  });

  // D-Day 계산
  const calcDDay = () => {
    const target = new Date(settings.examDate + 'T00:00:00');
    const today  = new Date();
    today.setHours(0,0,0,0);
    const diff = Math.ceil((target - today) / (1000*60*60*24));

    targetCollegeLabel.textContent = settings.college ? `${settings.college} D-Day` : '실기고사 D-Day';
    if (diff > 0) ddayDisplay.textContent = `D-${diff}`;
    else if (diff === 0) ddayDisplay.textContent = 'D-Day';
    else ddayDisplay.textContent = `D+${Math.abs(diff)}`;
  };

  // ============================================================
  // 10. 대시보드 통계 렌더링
  // ============================================================
  const getPersonalBests = () => {
    const pbs = {};
    workouts.forEach(w => {
      if (w.record === null) return;
      if (pbs[w.type] === undefined) {
        pbs[w.type] = w.record;
      } else {
        pbs[w.type] = w.type === '왕복달리기'
          ? Math.min(pbs[w.type], w.record)
          : Math.max(pbs[w.type], w.record);
      }
    });
    return pbs;
  };

  const renderDashboard = () => {
    // 오늘 운동 수
    const todayCount = workouts.filter(w => w.date === getTodayStr()).length;
    todayCountEl.innerHTML = `${todayCount}<span>개</span>`;

    // 이번 주 누적 시간
    const weeklyDuration = workouts
      .filter(w => isThisWeek(w.date))
      .reduce((s, w) => s + w.duration, 0);
    weeklyDurationEl.innerHTML = `${weeklyDuration}<span>분</span>`;

    // PB 배지
    const pbs = getPersonalBests();
    pbContainer.innerHTML = '';
    const PRESET = ['제자리멀리뛰기','왕복달리기','윗몸일으키기','메디신볼 던지기','좌전굴/유연성'];
    const UNITS  = { '제자리멀리뛰기':'cm','왕복달리기':'초','윗몸일으키기':'회','메디신볼 던지기':'m','좌전굴/유연성':'cm' };
    const SHORT  = { '메디신볼 던지기':'메디신볼','좌전굴/유연성':'유연성' };
    const found  = PRESET.filter(t => pbs[t] !== undefined);

    if (found.length === 0) {
      pbContainer.innerHTML = '<span class="stat-value no-pb">기록 없음</span>';
    } else {
      found.forEach(t => {
        const badge = document.createElement('div');
        badge.className = 'pb-item-badge';
        badge.innerHTML = `
          <span class="pb-item-title">${SHORT[t] || t}</span>
          <span class="pb-item-value">${pbs[t]}${UNITS[t]||''}</span>
        `;
        pbContainer.appendChild(badge);
      });
    }
  };

  // ============================================================
  // 11. 주간 목표 게이지
  // ============================================================
  const renderWeeklyGoal = () => {
    const target  = settings.weeklyGoal;
    const current = workouts.filter(w => isThisWeek(w.date)).reduce((s,w) => s + w.duration, 0);
    const pct     = Math.min(Math.round((current / target) * 100), 100);
    goalPercentText.textContent   = `${pct}%`;
    goalProgressBar.style.width   = `${pct}%`;
    goalCurrentEl.textContent     = current;
    goalTargetEl.textContent      = target;
  };

  // ============================================================
  // 12. 최근 30일 잔디 그리드
  // ============================================================
  const renderGrass = () => {
    grassGrid.innerHTML = '';
    const today = new Date();
    const dates = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(today.getDate() - i);
      dates.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
    }

    const durationMap = {};
    workouts.forEach(w => {
      if (dates.includes(w.date)) durationMap[w.date] = (durationMap[w.date]||0) + w.duration;
    });

    dates.forEach(date => {
      const mins = durationMap[date] || 0;
      let level = 0;
      if (mins > 0  && mins <= 30) level = 1;
      if (mins > 30 && mins <= 60) level = 2;
      if (mins > 60) level = 3;

      const cell = document.createElement('div');
      cell.className = `grass-cell level-${level}`;
      cell.setAttribute('data-tooltip', mins > 0
        ? `${formatDate(date)}: ${mins}분 완료`
        : `${formatDate(date)}: 기록 없음`
      );
      cell.addEventListener('click', () => {
        dateInput.value = date;
        showToast(`${formatDate(date)}로 날짜 설정 완료`);
      });
      grassGrid.appendChild(cell);
    });
  };

  // ============================================================
  // 13. SVG 기록 추이 차트 (개선②)
  // ============================================================
  const CHART_W = 500, CHART_H = 200;
  const PAD = { top: 24, right: 20, bottom: 36, left: 44 };

  const renderChart = (filter) => {
    svgChart.innerHTML = '';
    const isPreset = filter !== 'all' && filter !== '기타 개인 운동';

    // 선택 종목의 기록 있는 데이터만 추출 (날짜 오름차순)
    const data = workouts
      .filter(w => w.type === filter && w.record !== null)
      .sort((a,b) => new Date(a.date) - new Date(b.date))
      .slice(-10); // 최근 10개

    if (!isPreset || data.length < 2) {
      chartPanel.style.display = 'none';
      return;
    }

    chartPanel.style.display = 'block';
    const unit = RECORD_CONFIG[filter]?.unit || '';
    chartTitle.innerHTML = `<i data-lucide="trending-up"></i> ${filter} 기록 성장 추이`;
    chartSubtitle.textContent = `최근 ${data.length}회 기록 분석`;
    lucide.createIcons({ nodes: [chartTitle] });

    const vals = data.map(d => d.record);
    let minV = Math.min(...vals), maxV = Math.max(...vals);
    // 최소~최대가 같으면 약간 여유 추가
    if (minV === maxV) { minV -= 1; maxV += 1; }
    const rangeV = maxV - minV;

    const innerW = CHART_W - PAD.left - PAD.right;
    const innerH = CHART_H - PAD.top  - PAD.bottom;

    // 좌표 변환 함수
    const xPos = (i) => PAD.left + (i / (data.length - 1)) * innerW;
    // 왕복달리기는 낮을수록 좋으므로 Y축 반전
    const isLowerBetter = filter === '왕복달리기';
    const yPos = (v) => {
      const ratio = isLowerBetter
        ? (v - minV) / rangeV
        : 1 - (v - minV) / rangeV;
      return PAD.top + ratio * innerH;
    };

    // SVG 네임스페이스
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs) => {
      const el = document.createElementNS(NS, tag);
      Object.entries(attrs).forEach(([k,v]) => el.setAttribute(k, v));
      return el;
    };

    // 그라데이션 정의
    const defs = mk('defs', {});

    const grad = mk('linearGradient', { id: 'chart-gradient', x1:'0%', y1:'0%', x2:'100%', y2:'0%' });
    const gs1 = mk('stop', { offset:'0%', 'stop-color':'#00f0ff' });
    const gs2 = mk('stop', { offset:'100%', 'stop-color':'#ccff00' });
    grad.appendChild(gs1); grad.appendChild(gs2);

    const areaGrad = mk('linearGradient', { id: 'chart-area-gradient', x1:'0%', y1:'0%', x2:'0%', y2:'100%' });
    const as1 = mk('stop', { offset:'0%', 'stop-color':'#00f0ff', 'stop-opacity':'0.3' });
    const as2 = mk('stop', { offset:'100%', 'stop-color':'#ccff00', 'stop-opacity':'0' });
    areaGrad.appendChild(as1); areaGrad.appendChild(as2);

    defs.appendChild(grad); defs.appendChild(areaGrad);
    svgChart.appendChild(defs);

    // 가로 그리드 선 (4개)
    for (let i = 0; i <= 4; i++) {
      const y = PAD.top + (i / 4) * innerH;
      svgChart.appendChild(mk('line', {
        x1: PAD.left, y1: y, x2: CHART_W - PAD.right, y2: y,
        class: 'chart-grid-line'
      }));
      const val = isLowerBetter
        ? maxV - (i / 4) * rangeV
        : minV + ((4-i) / 4) * rangeV;
      const label = mk('text', {
        x: PAD.left - 5, y: y + 4,
        class: 'chart-axis-text',
        'text-anchor': 'end'
      });
      label.textContent = Math.round(val * 10) / 10;
      svgChart.appendChild(label);
    }

    // 곡선 경로 (smooth catmull-rom 근사)
    const pts = data.map((d, i) => [xPos(i), yPos(d.record)]);
    let pathD = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const x1 = pts[i][0], y1 = pts[i][1];
      const x2 = pts[i+1][0], y2 = pts[i+1][1];
      const cpX = (x1 + x2) / 2;
      pathD += ` C ${cpX} ${y1}, ${cpX} ${y2}, ${x2} ${y2}`;
    }

    // 채우기 영역 경로
    const areaD = pathD
      + ` L ${pts[pts.length-1][0]} ${PAD.top + innerH}`
      + ` L ${pts[0][0]} ${PAD.top + innerH} Z`;
    svgChart.appendChild(mk('path', { d: areaD, class: 'chart-area-fill' }));

    // 곡선 선
    svgChart.appendChild(mk('path', { d: pathD, class: 'chart-curve' }));

    // 데이터 포인트 마커 + 날짜 X축 + 수치 라벨
    data.forEach((d, i) => {
      const cx = xPos(i), cy = yPos(d.record);

      // X축 날짜 레이블
      const parts = d.date.split('-');
      const xLabel = mk('text', {
        x: cx, y: CHART_H - 4,
        class: 'chart-axis-text',
        'text-anchor': 'middle'
      });
      xLabel.textContent = `${parseInt(parts[1],10)}/${parseInt(parts[2],10)}`;
      svgChart.appendChild(xLabel);

      // 마커 원
      const circle = mk('circle', { cx, cy, r: 6, class: 'chart-marker' });
      circle.setAttribute('title', `${d.date}: ${d.record}${unit}`);
      svgChart.appendChild(circle);

      // 수치 표시 (마커 위)
      const valLabel = mk('text', {
        x: cx, y: cy - 11,
        class: 'chart-marker-label'
      });
      valLabel.textContent = d.record;
      svgChart.appendChild(valLabel);
    });
  };

  // ============================================================
  // 14. 종목 밸런스 바
  // ============================================================
  const renderBalance = () => {
    balanceBar.innerHTML = '';
    balanceLabels.innerHTML = '';
    const wrapper = document.querySelector('.balance-bar-wrapper');
    if (workouts.length === 0) { wrapper.style.display = 'none'; return; }
    wrapper.style.display = 'block';

    const totals = {};
    let total = 0;
    workouts.forEach(w => { totals[w.type] = (totals[w.type]||0) + w.duration; total += w.duration; });

    const COLORS = { '제자리멀리뛰기':'seg-1','왕복달리기':'seg-2','윗몸일으키기':'seg-3','메디신볼 던지기':'seg-4','좌전굴/유연성':'seg-5','기타 개인 운동':'seg-other' };

    Object.keys(totals).forEach(type => {
      const pct = ((totals[type]/total)*100).toFixed(1);
      const cls = COLORS[type] || 'seg-other';
      const seg = document.createElement('div');
      seg.className = `balance-segment ${cls}`;
      seg.style.width = `${pct}%`;
      seg.title = `${type}: ${pct}% (${totals[type]}분)`;
      balanceBar.appendChild(seg);

      const lbl = document.createElement('div');
      lbl.className = 'balance-label-item';
      lbl.innerHTML = `<span class="balance-color-dot ${cls}"></span><span>${type} (${pct}%)</span>`;
      balanceLabels.appendChild(lbl);
    });
  };

  // ============================================================
  // 15. 기록 피드 렌더링 (필터 + 정렬)
  // ============================================================
  const ICONS = {
    '제자리멀리뛰기': { icon: 'footprints', cls: 'indicator-제자리멀리뛰기' },
    '왕복달리기':     { icon: 'zap',        cls: 'indicator-왕복달리기' },
    '윗몸일으키기':   { icon: 'refresh-cw', cls: 'indicator-윗몸일으키기' },
    '메디신볼 던지기':{ icon: 'target',     cls: 'indicator-메디신볼-던지기' },
    '좌전굴/유연성':  { icon: 'accessibility', cls: 'indicator-좌전굴-유연성' },
    '기타 개인 운동': { icon: 'activity',   cls: 'indicator-기타' }
  };

  const renderFeed = () => {
    workoutFeed.innerHTML = '';

    let list = workouts.filter(w => currentFilter === 'all' || w.type === currentFilter);

    const sort = sortSelect.value;
    list.sort((a,b) => {
      if (sort === 'newest')      return new Date(b.date) - new Date(a.date) || b.id.localeCompare(a.id);
      if (sort === 'oldest')      return new Date(a.date) - new Date(b.date);
      if (sort === 'longest')     return b.duration - a.duration;
      if (sort === 'best-record') {
        if (a.record === null && b.record === null) return 0;
        if (a.record === null) return 1;
        if (b.record === null) return -1;
        if (a.type === '왕복달리기' && b.type === '왕복달리기') return a.record - b.record;
        return b.record - a.record;
      }
      return 0;
    });

    if (list.length === 0) {
      workoutFeed.innerHTML = `
        <div class="empty-state">
          <i data-lucide="folder-open"></i>
          <p>해당 조건의 기록이 없습니다.<br>새로운 훈련을 등록해 보세요!</p>
        </div>`;
      lucide.createIcons({ nodes: [workoutFeed] });
      return;
    }

    list.forEach(workout => {
      const cfg  = ICONS[workout.type] || ICONS['기타 개인 운동'];
      const unit = RECORD_CONFIG[workout.type]?.unit || '';
      const recordHtml = workout.record !== null
        ? `<span>실기 기록: <strong>${workout.record}</strong> ${unit}</span>`
        : `<span>실기 기록: <strong>-</strong></span>`;
      const memoHtml = workout.memo
        ? `<div class="card-memo" title="${workout.memo}">${workout.memo}</div>`
        : '';

      const card = document.createElement('div');
      card.className = 'feed-card';
      card.dataset.id = workout.id;
      card.innerHTML = `
        <div class="card-left">
          <div class="card-icon-indicator ${cfg.cls}">
            <i data-lucide="${cfg.icon}"></i>
          </div>
          <div class="card-info">
            <div class="card-title-row">
              <span class="card-type">${workout.type}</span>
              <span class="card-date">${workout.date}</span>
            </div>
            <div class="card-meta-row">
              <span>훈련 시간: <strong>${workout.duration}</strong> 분</span>
              ${recordHtml}
            </div>
            ${memoHtml}
          </div>
        </div>
        <div class="card-right">
          <button class="btn-icon btn-edit" title="수정"><i data-lucide="edit"></i></button>
          <button class="btn-icon btn-delete" title="삭제"><i data-lucide="trash-2"></i></button>
        </div>`;

      card.querySelector('.btn-edit').addEventListener('click', () => enterEditMode(workout));
      card.querySelector('.btn-delete').addEventListener('click', () => {
        card.classList.add('slide-out');
        card.addEventListener('animationend', () => {
          workouts = workouts.filter(w => w.id !== workout.id);
          saveWorkouts();
          if (currentEditId === workout.id) cancelEditMode();
          showToast('운동 기록이 삭제되었습니다.');
          renderAll();
        }, { once: true });
      });

      workoutFeed.appendChild(card);
    });
    lucide.createIcons({ nodes: [workoutFeed] });
  };

  // 필터 칩 클릭
  filterChipsEl.addEventListener('click', (e) => {
    if (!e.target.classList.contains('filter-chip')) return;
    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
    e.target.classList.add('active');
    currentFilter = e.target.dataset.filter;
    renderChart(currentFilter);
    renderFeed();
  });

  sortSelect.addEventListener('change', renderFeed);

  // ============================================================
  // 16. JSON 백업 내보내기 / 가져오기 (개선④)
  // ============================================================
  btnExport.addEventListener('click', () => {
    const payload = JSON.stringify({ workouts, settings }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `passfit_backup_${getTodayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('백업 파일이 다운로드되었습니다.');
  });

  btnImportTrigger.addEventListener('click', () => fileImportInput.click());

  fileImportInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (!Array.isArray(parsed.workouts)) throw new Error('형식 오류');
        workouts  = parsed.workouts;
        if (parsed.settings) settings = parsed.settings;
        saveWorkouts();
        saveSettings();
        showToast(`${workouts.length}개의 기록이 성공적으로 복원되었습니다.`);
        renderAll();
      } catch {
        showToast('올바른 PassFit 백업 파일(.json)을 선택해 주세요.', 'error');
      }
      fileImportInput.value = '';
    };
    reader.readAsText(file);
  });

  // ============================================================
  // 17. 마스터 렌더러
  // ============================================================
  const renderAll = () => {
    calcDDay();
    renderDashboard();
    renderWeeklyGoal();
    renderGrass();
    renderBalance();
    renderChart(currentFilter);
    renderFeed();
  };

  // 초기 날짜 설정 및 전체 렌더링
  dateInput.value = getTodayStr();
  renderAll();
  lucide.createIcons();
});
