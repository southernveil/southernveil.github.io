/**
 * trial.js — P9.27.0 クラスチェンジ（強化の画面）と、証を手に入れる試練（光の試練・月の祭壇）
 *  - 試練：遠征の画面のカードから。短い情景（1タップ）→ バトルビューア → 結果（証）
 *  - 寿命・SS は変わらない。挑戦の間隔は30秒。出撃するパーティで挑む
 *  - クラスチェンジ：Lv20 の1次クラスを、証1個＋SS で2次クラスへ。寿命の上限が上がって全回復
 */
const TRIAL = { busy: false };
function trialBusy() { return TRIAL.busy; }
function trialT(s) { return typeof T === 'function' ? T(s) : s; }
function trialEn() { return typeof I18N !== 'undefined' && I18N.lang === 'en'; }
/** 試練の背景（まだ絵がなければギルドの絵を暗くして使う） */
function trialBgHtml(key) {
    const t = TRIAL_DEFS[key];
    return `<img src="img/bg/${t.bg}.webp" alt="" decoding="async" onerror="this.onerror=null;this.src='img/bg/guild-sm.webp';this.classList.add('trial-bg-fallback')">`;
}
/** 師範の姿（全身を切り抜いたもの。専用の絵ができたら img/npc/ghost_<絵>.webp を差し替える） */
function trialGhostUrl(preset) { return 'img/npc/ghost_' + preset + '.webp'; }

/* ---------- 遠征の画面のカード ---------- */
function renderTrialCards() {
    const box = document.getElementById('exp-trials');
    if (!box) return;
    if (typeof classChangeUnlocked !== 'function' || !classChangeUnlocked()) { box.style.display = 'none'; box.innerHTML = ''; return; }
    box.style.display = '';
    box.innerHTML = `<div class="trial-head"><b>クラスチェンジの試練</b><span>寿命・SS は変わりません。勝つと証を手に入れます</span></div>
        <div class="trial-row">${Object.keys(TRIAL_DEFS).map(k => {
            const t = TRIAL_DEFS[k];
            return `<button type="button" class="trial-card trial-${k}" onclick="trialStart('${k}')">
                <span class="trial-name">${esc(t.name)}</span>
                <span class="trial-sub">${esc(t.axis)}の道　${t.masters.map(m => esc(CLASS_DEFS[m.classId].name)).join('・')}</span>
                <span class="trial-have">${esc(MATERIAL_DEFS[t.sigil].name)} ×${materialCount(t.sigil)}</span>
            </button>`;
        }).join('')}</div>`;
}

/* ---------- 試練の流れ ---------- */
function trialStart(key) {
    if (TRIAL.busy) return;
    if (typeof expPartyEmpty === 'function' && expPartyEmpty()) {
        if (typeof fxToast === 'function') fxToast('<b>出撃するパーティに冒険者がいません</b>', { tone: 'ink', key: 'trial' });
        return;
    }
    TRIAL.busy = true;
    trialIntro(key, () => trialFight(key));
}
/** 情景と師範の一言（1タップで戦闘へ） */
function trialIntro(key, onGo) {
    const t = TRIAL_DEFS[key];
    const ov = document.createElement('div');
    ov.id = 'trial-intro'; ov.className = 'scq trial-scq trial-' + key + ' fx-overlay fx-in';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', t.name);
    ov.innerHTML = `<div class="sc-bg" aria-hidden="true">${trialBgHtml(key)}</div>
        <div class="scq-cast" aria-hidden="true">${t.masters.map((m, i) => `<div class="scq-fig trial-ghost g${i}"><img src="${esc(trialGhostUrl(m.portrait))}" alt="" decoding="async"></div>`).join('')}</div>
        <div class="scq-box">
            <div class="scq-eyebrow">${esc(t.name)}</div>
            <p class="scq-n" data-no-i18n>${esc(trialT(t.intro))}</p>
            ${t.masters.map(m => `<p class="scq-l"><b>${esc(trialT(trialMasterName(m.classId)))}</b><span data-no-i18n>${esc(storyQuote('x', m.line))}</span></p>`).join('')}
            <button type="button" class="btn scq-go">挑む</button>
            <button type="button" class="trial-back">やめる</button>
        </div>`;
    const t0 = Date.now();
    const close = (go) => {
        if (Date.now() - t0 < 350 || !ov.isConnected) return;
        document.removeEventListener('keydown', key2);
        ov.classList.remove('fx-in'); ov.classList.add('out');
        setTimeout(() => { ov.remove(); if (go) onGo(); else TRIAL.busy = false; }, 260);
    };
    const key2 = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(true); } else if (e.key === 'Escape') { e.preventDefault(); close(false); } };
    ov.addEventListener('click', e => { if (e.target.closest('.trial-back')) close(false); else close(true); });
    document.addEventListener('keydown', key2);
    document.body.appendChild(ov);
}
async function trialFight(key) {
    let r;
    try { r = await serverCall('event_trial', { trial: key }); } catch (e) { r = { ok: false, message: '通信に失敗しました' }; }
    if (!r || !r.ok) {
        TRIAL.busy = false;
        if (typeof fxToast === 'function') fxToast('<b>' + esc((r && r.message) || '挑戦できませんでした') + '</b>', { tone: 'ink', key: 'trial' });
        return;
    }
    const res = r.result;
    const myName = (typeof myTitledName === 'function' && myTitledName()) || trialT('あなたのパーティ');
    bvOpen({ units: res.battle.units, log: res.battle.log, mySide: 'A', title: TRIAL_DEFS[key].name, win: res.win, rounds: res.rounds,
        sideNames: { A: myName, B: trialT(TRIAL_DEFS[key].name) }, onClose: () => trialResult(key, res) });
}
function trialResult(key, res) {
    const t = TRIAL_DEFS[key];
    const sig = MATERIAL_DEFS[t.sigil].name;
    const ov = document.createElement('div');
    ov.id = 'trial-result'; ov.className = 'fx-overlay fx-in duo-result';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = `<div class="fx-card duo-res-card">
        <div class="gate-eyebrow">${esc(t.name)}</div>
        <div class="duo-res ${res.win ? 'win' : 'lose'}">${res.win ? '勝利' : '敗北'}</div>
        ${res.win ? `<div class="trial-got"><span class="trial-sigil trial-${key}" aria-hidden="true"></span><b>${esc(sig)} ×${res.got}</b><small>所持 ${res.have}</small></div>
            <p class="hint">師範に認められた。強化の「クラスチェンジ」で使えます</p>`
            : `<p class="hint">師範の思念は、まだ認めてはくれない。ルールを見直して、もう一度挑もう（寿命・SS は変わりません）</p>`}
        <div class="duo-res-btns"><button type="button" class="btn" onclick="trialResultClose('again','${key}')">もう一度挑む</button>
        ${res.win ? `<button type="button" class="btn btn-blue" onclick="trialResultClose('cc')">クラスチェンジへ</button>` : ''}
        <button type="button" class="btn btn-blue" onclick="trialResultClose('back')">戻る</button></div></div>`;
    document.body.appendChild(ov);
    ov.style.display = 'flex';
    if (res.win && typeof fxSound === 'function') { try { fxSound('fanfare'); } catch (e) { /* 無視 */ } }
}
function trialResultClose(what, key) {
    const ov = document.getElementById('trial-result');
    if (ov) ov.remove();
    TRIAL.busy = false;
    renderTrialCards();
    if (what === 'again') setTimeout(() => trialStart(key), 120);
    else if (what === 'cc') showScreen('cchange');
}

/* ---------- 強化：クラスチェンジ ---------- */
function ccCanChange(ch) { return typeof classChangeUnlocked === 'function' && classChangeUnlocked() && canClassChange(ch); }
function renderEnhanceCc() {
    const d = document.getElementById('enhance-cc-desc');
    if (!d) return;
    if (!classChangeUnlocked()) d.textContent = trialT('誰かが Lv20 に到達すると、ギルドで話を聞けます');
    else {
        const n = yardChars.filter(c => canClassChange(c)).length;
        d.textContent = n ? trialT('転職できる冒険者がいます') + `（${n}）` : trialT('Lv20 の冒険者を、陽光か月輪の2次クラスへ');
    }
}
function renderClassChangeScreen() {
    const box = document.getElementById('cc-body');
    if (!box) return;
    if (!classChangeUnlocked()) {
        box.innerHTML = `<p class="hint">誰かが Lv20 に到達すると、ギルドマスターからクラスチェンジの話を聞けます。</p>`;
        return;
    }
    const ss = getResource();
    const mats = Object.keys(MATERIAL_DEFS).map(k => `<span class="cc-mat"><span class="trial-sigil trial-${k === 'sigil_sun' ? 'sun' : 'moon'}" aria-hidden="true"></span>${esc(MATERIAL_DEFS[k].name)} <b>×${materialCount(k)}</b></span>`).join('');
    let html = `<div class="cc-have">${mats}<span class="cc-mat">SS <b>${ss}</b></span></div>
        <p class="hint">転職には、進む道の証1個と SS ${CLASS_CHANGE_SS} が必要です。寿命の上限が ${TIER_LIFESPAN[2]} に上がって全回復し、レベルの上限が Lv${TIER_LEVEL_CAP[2]} に上がります（今は全体の上限 Lv${PLAYER_LEVEL_CAP} まで）。取り消しはできません。</p>`;
    const list = yardChars.filter(c => classTierOf(c.classId) === 1).slice().sort((a, b) => (b.level || 1) - (a.level || 1));
    const done = yardChars.filter(c => classTierOf(c.classId) >= 2);
    if (!list.length) html += `<p class="hint">転職できる1次クラスの冒険者がいません。</p>`;
    html += list.map(ch => {
        const lv = ch.level || 1, need = CLASS_CHANGE_LEVEL[1];
        const opts = getClassChangeOptions(ch.classId);
        const head = `<div class="cc-row-head"><span class="card-stand">${standeeHtml(ch, 'sm')}</span><div><div class="train-name">${esc(ch.name)} <span class="meta">${esc(CLASS_DEFS[ch.classId].name)}・Lv${lv}・寿命 ${ch.lifespan}/${ch.lifespanMax || DEFAULT_LIFESPAN}</span></div>
            ${lv < need ? `<div class="meta">Lv${need} で転職できます（あと ${need - lv}）</div>` : ''}</div></div>`;
        if (lv < need) return `<div class="cc-row cc-wait">${head}</div>`;
        const cards = ['陽光', '月輪'].map(axis => {
            const to = opts[axis]; if (!to) return '';
            const chk = classChangeCheck(ch, to);
            const bonus = getClassBonus(to);
            const bt = STAT_KEYS.filter(k => bonus[k]).map(k => `${k.toUpperCase()}+${bonus[k]}`).join(' ');
            const up = skillsForClass(to, LV30_LEVEL).filter(k => k.label).map(k => k.label);
            return `<div class="cc-opt cc-${axis === '陽光' ? 'sun' : 'moon'}">
                <div class="cc-opt-axis">${esc(axis)}</div><div class="cc-opt-name">${esc(CLASS_DEFS[to].name)}</div>
                <div class="cc-opt-bonus">${esc(bt)}</div>
                ${up.length ? `<div class="cc-opt-up">Lv${LV30_LEVEL}：${up.map(esc).join('・')}</div>` : `<div class="cc-opt-up">Lv${LV30_LEVEL}：アクションを強化</div>`}
                <button type="button" class="btn btn-sm${chk.ok ? '' : ' btn-blue'}" ${chk.ok ? '' : 'disabled'} onclick="ccDo('${ch.id}','${to}')">${chk.ok ? '転職する' : esc(chk.reason)}</button>
            </div>`;
        }).join('');
        return `<div class="cc-row">${head}<div class="cc-opts">${cards}</div></div>`;
    }).join('');
    if (done.length) html += `<h3 style="margin-top:14px;">転職済み</h3>` + done.map(ch => `<div class="cc-row cc-done"><div class="cc-row-head"><span class="card-stand">${standeeHtml(ch, 'sm')}</span><div><div class="train-name">${esc(ch.name)} <span class="meta">${esc(CLASS_DEFS[ch.classId].name)}・Lv${ch.level || 1}/${charLevelCap(ch)}・寿命 ${ch.lifespan}/${ch.lifespanMax}</span></div>
        <div class="meta">${esc(trainLv30Hint(ch) || '')}</div></div></div></div>`).join('');
    box.innerHTML = html;
}
async function ccDo(charId, to) {
    const ch = yardChars.find(c => c.id === charId);
    if (!ch) return;
    const chk = classChangeCheck(ch, to);
    if (!chk.ok) { alert(chk.reason); return; }
    const name = CLASS_DEFS[to].name;
    const msg = trialEn()
        ? `Change ${ch.name} to ${trialT(name)} (${trialT(chk.axis)})?\n\n- Uses 1 ${trialT(MATERIAL_DEFS[chk.sigil].name)} and ${CLASS_CHANGE_SS} SS\n- Max lifespan rises to ${TIER_LIFESPAN[2]} and is fully restored\n- This can't be undone`
        : `${ch.name} を【${chk.axis}】${name} に転職させますか？\n\n・${MATERIAL_DEFS[chk.sigil].name} 1個と SS ${CLASS_CHANGE_SS} を使います\n・寿命の上限が ${TIER_LIFESPAN[2]} に上がり、全回復します\n・取り消しはできません`;
    if (!confirm(msg)) return;
    const r = await serverAct('class_change', { charId: charId, target: to });
    if (r && r.ok) {
        if (typeof fxPush === 'function') fxPush({ eyebrow: 'クラスチェンジ', title: esc(ch.name), sub: `<span class="fx-lv">${esc(CLASS_DEFS[r.result.from].name)} → <b class="fx-big">${esc(name)}</b></span>`,
            figure: `<div class="fx-hop">${standeeHtml(yardChars.find(c => c.id === charId) || ch, 'md')}</div>`,
            body: `<p>寿命が ${r.result.lifespan} まで回復した。レベルの上限は Lv${r.result.tierCap}（今は Lv${r.result.levelCap} まで）。</p>`,
            stamp: '転職', sound: 'fanfare', rays: true });
        renderClassChangeScreen();
    }
}
