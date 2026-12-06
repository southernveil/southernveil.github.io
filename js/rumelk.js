/**
 * rumelk.js — P9.27.0 第3章 中央区「ギルデンハルト商会」のイベントバトル
 *  - 北区の場面（c3_north）のあと、遠征の画面にカードが出る。出撃するパーティ（いま選んでいるもの）で挑む
 *  - 初回：場面6（c3_gate）→ 1戦目（結界でダメージ 0・3ラウンドで終わり・寿命は減らない）→ 場面7a（c3_barrier）
 *  - 2戦目：クラウスがゲストで加わり、最初の行動で結界を砕いて退く（場面7b はバトルビューアの中）
 *    寿命 −1・出撃の待ち時間あり。負けたら、次は 7a を飛ばして2戦目から
 *  - 勝ち：場面7c（c3_jewel）→ 場面8（c3_end。ギルドで報酬）
 */
const RM = { busy: false };
function rumelkBusy() { return RM.busy; }
function rumelkT(s) { return typeof T === 'function' ? T(s) : s; }
function rumelkCleared() { return typeof isStageCleared === 'function' && isStageCleared('rumerk', RUMELK_EVENT.stage, 'normal'); }
function rumelkAvailable() { return typeof storySeen === 'function' && storySeen(RUMELK_EVENT.need) && !rumelkCleared(); }
const RUMELK_FLAVOR = '都の心臓だった商会の本館。死んだ夜から、勘定だけが続いている。';
/** 場面7b（結界を砕くとき。バトルビューアの中で出す） */
const RUMELK_BREAK_LINES = [
    ['n', 'クラウスの聖書から、光の槍が放たれる。'],
    ['k', 'ランス・オブ・ジャッジメント'],
    ['n', '結界が砕け散り、金貨が雨のように降り注いだ。'],
    ['k', 'ここまでだ。ここから先は、君たちの戦いだよ'],
    ['n', 'クラウスが広間の後方へ退く。']
];

/* ---------- 遠征の画面のカード ---------- */
function renderRumelkCard() {
    const box = document.getElementById('exp-rumelk');
    if (!box) return;
    if (!rumelkAvailable()) { box.style.display = 'none'; box.innerHTML = ''; return; }
    const second = storySeen('c3_barrier');
    box.style.display = '';
    box.innerHTML = `<div class="duo-card rm-card">
        <div class="duo-faces" aria-hidden="true"><img src="img/npc/gildenhardt-face.webp" alt="">${second ? '<img src="img/npc/klaus-face.webp" alt="">' : ''}</div>
        <div class="duo-main">
            <div class="duo-eyebrow">イベントバトル　骸道の都ルメルク</div>
            <div class="duo-title">中央区「ギルデンハルト商会」</div>
            <div class="duo-sub">${esc(RUMELK_FLAVOR)}</div>
            <div class="duo-note">${second ? 'クラウスと共に挑みます。出撃するパーティの寿命 −1・出撃の待ち時間あり' : '出撃するパーティで向かいます'}</div>
        </div>
        <button type="button" class="btn duo-go" onclick="rumelkStart()">${second ? '挑む' : '向かう'}</button>
    </div>`;
}
/** 依頼のカードから：遠征の画面のルメルクを開いて、カードまで動かす */
function rumelkGo() {
    if (typeof expGoTo === 'function') expGoTo('rumerk', 'north', 'normal');
    renderRumelkCard();
    const box = document.getElementById('exp-rumelk');
    if (box && box.scrollIntoView) setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
}

/* ---------- 流れ ---------- */
function rumelkStart() {
    if (RM.busy || !rumelkAvailable()) return;
    if (typeof expPartyEmpty === 'function' && expPartyEmpty()) {
        if (typeof fxToast === 'function') fxToast('<b>出撃するパーティに冒険者がいません</b>', { tone: 'ink', key: 'rm' });
        return;
    }
    RM.busy = true;
    if (!storySeen('c3_gate')) storyOpen('c3_gate', { onDone: () => rumelkFight(1) });
    else if (!storySeen('c3_barrier')) rumelkFight(1);
    else rumelkReady();
}
/** 2戦目の前（再挑戦も）：クラウスの一言と、寿命・待ち時間の確認 */
function rumelkReady() {
    const ov = document.createElement('div');
    ov.id = 'rm-ready'; ov.className = 'scq fx-overlay fx-in';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', rumelkT('中央区「ギルデンハルト商会」'));
    ov.innerHTML = `<div class="sc-bg" aria-hidden="true">${STORY_BGS.rm_center}</div>
        <div class="scq-cast" aria-hidden="true"><div class="scq-fig k"><img src="${STORY_CAST.k.battle}" alt="" decoding="async"></div><div class="scq-fig m rm-boss"><img src="${STORY_CAST.h.battle}" alt="" decoding="async"></div></div>
        <div class="scq-box">
            <div class="scq-eyebrow">中央区「ギルデンハルト商会」</div>
            <p class="scq-l k"><b>${esc(rumelkT('クラウス'))}</b><span data-no-i18n>${esc(storyQuote('k', '結界は私が壊す。ただ、私が手を貸せるのはそこまでだ。最後の一撃は、君たちが決めてくれ'))}</span></p>
            <p class="hint rm-cost">出撃するパーティの寿命 −1・出撃の待ち時間あり</p>
            <button type="button" class="btn scq-go">挑む</button>
            <button type="button" class="trial-back">やめる</button>
        </div>`;
    const t0 = Date.now();
    const close = (go) => {
        if (Date.now() - t0 < 350 || !ov.isConnected) return;
        document.removeEventListener('keydown', key);
        ov.classList.remove('fx-in'); ov.classList.add('out');
        setTimeout(() => { ov.remove(); if (go) rumelkFight(2); else { RM.busy = false; renderRumelkCard(); } }, 260);
    };
    const key = e => { if (e.key === 'Enter') { e.preventDefault(); close(true); } else if (e.key === 'Escape') { e.preventDefault(); close(false); } };
    ov.addEventListener('click', e => { if (e.target.closest('.trial-back')) close(false); else if (e.target.closest('.scq-go')) close(true); });
    document.addEventListener('keydown', key);
    document.body.appendChild(ov);
}
async function rumelkFight(phase) {
    let r;
    try { r = await serverCall('event_rumelk', { phase: phase }); } catch (e) { r = { ok: false, message: '通信に失敗しました' }; }
    if (!r || !r.ok) {
        RM.busy = false;
        renderRumelkCard();
        if (typeof fxToast === 'function') fxToast('<b>' + esc((r && r.message) || '挑戦できませんでした') + '</b>', { tone: 'ink', key: 'rm' });
        return;
    }
    const res = r.result;
    const myName = (typeof myTitledName === 'function' && myTitledName()) || rumelkT('あなたのパーティ');
    bvOpen({ units: res.battle.units, log: res.battle.log, mySide: 'A', title: '中央区「ギルデンハルト商会」', win: res.win, rounds: res.rounds,
        bg: 'rm_center', barrierTexts: RUMELK_EVENT.barrierTexts, breakLines: RUMELK_BREAK_LINES,
        sideNames: { A: myName, B: rumelkT('ギルデンハルト') }, onClose: () => rumelkAfter(phase, res) });
}
function rumelkAfter(phase, res) {
    if (phase === 1) { storyOpen('c3_barrier', { onDone: rumelkReady }); return; }
    if (res.win) {
        storyOpen('c3_jewel', { onDone: () => {
            RM.busy = false;
            renderRumelkCard();
            if (typeof renderHomeQuest === 'function') renderHomeQuest();
            setTimeout(() => { if (typeof storyCheck === 'function') storyCheck(); }, 200);   // 場面8（ギルドへの報告）
        } });
        return;
    }
    rumelkResult(res);
}
function rumelkResult(res) {
    const ov = document.createElement('div');
    ov.id = 'rm-result'; ov.className = 'fx-overlay fx-in duo-result';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    const ret = (res.retired || []).length ? `<p class="hint rm-retired"><span>寿命を使い切り引退した</span>：${(res.retired || []).map(esc).join('、')}</p>` : '';
    ov.innerHTML = `<div class="fx-card duo-res-card">
        <div class="gate-eyebrow">中央区「ギルデンハルト商会」</div>
        <div class="duo-res lose">敗北</div>
        <div class="duo-res-sub"><span>${res.rounds | 0} ラウンド</span></div>
        <p class="hint">出撃したパーティの寿命が 1 減った。ルールを見直して、もう一度挑もう</p>${ret}
        <div class="duo-res-btns"><button type="button" class="btn" onclick="rumelkResultClose(true)">もう一度挑む</button>
        <button type="button" class="btn btn-blue" onclick="rumelkResultClose(false)">戻る</button></div></div>`;
    document.body.appendChild(ov);
    ov.style.display = 'flex';
}
function rumelkResultClose(again) {
    const ov = document.getElementById('rm-result');
    if (ov) ov.remove();
    RM.busy = false;
    renderRumelkCard();
    if (typeof renderExpInfo === 'function' && typeof currentScreen !== 'undefined' && currentScreen === 'expedition') renderExpInfo();
    if (again) setTimeout(rumelkStart, 120);
}
