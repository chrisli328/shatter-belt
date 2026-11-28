(() => {
    'use strict';
    const Q = new URLSearchParams(location.search);
    const MANUAL = Q.has('manual');
    const SAVE_KEY = 'shatter-belt-v1';
    if (Q.has('fresh')) {
        try {
            localStorage.removeItem(SAVE_KEY);
        }
        catch (e) { }
        try {
            const u = new URL(location.href);
            u.searchParams.delete('fresh');
            history.replaceState(null, '', u.pathname + u.search + u.hash);
        }
        catch (e) { }
    }
    let seed = (+Q.get('seed')) || ((Math.random() * 1e9) | 0);
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const R = (a, b) => a + (b - a) * rnd();
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, t) => a + (b - a) * t;
    const TAU = Math.PI * 2;
    const W = 390, H = 844;
    const hash = (n) => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
    const FONT = 'ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold",Nunito,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
    const rgbOf = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    function shade(hex, amt, a = 1) {
        const c = rgbOf(hex);
        const t = amt >= 0 ? 255 : 0, k = Math.abs(amt);
        return `rgba(${Math.round(c[0] + (t - c[0]) * k)},${Math.round(c[1] + (t - c[1]) * k)},${Math.round(c[2] + (t - c[2]) * k)},${a})`;
    }
    const RAINBOW = ['#ff6b8a', '#ffb347', '#ffe66d', '#6bffb0', '#6bc8ff', '#b88bff'];
    const ROWS = [250, 384, 518];
    const DIR = [1, -1, 1];
    const BX0 = 22, BX1 = 368;
    const CHUTES = [{ x: 58, y: 142, row: 0, need: 0, side: 'top' }, { x: 322, y: 300, row: 1, need: 8, side: 'right' }, { x: 66, y: 434, row: 2, need: 16, side: 'left' }];
    const BIN = { x: 334, y: 548, w: 56, h: 46 };
    const PANEL_Y = 594;
    const PRESS_H = 100;
    const STATIONS = [[0, 232], [1, 176], [2, 236], [0, 316], [1, 82], [2, 140]];
    const ZAP = { x: 140, y: 166 };
    const SHAPES = { cup: { w: 40, h: 50 }, wine: { w: 38, h: 66 }, bottle: { w: 28, h: 80 }, jar: { w: 44, h: 54 }, vase: { w: 46, h: 64 }, flask: { w: 44, h: 70 }, gem: { w: 40, h: 56 } };
    const TIERS = [
        { name: 'Cups', hp: 1, val: 1, sc: 1, shapes: ['cup', 'wine'], cols: ['#8fd3ff', '#ef4058', '#ffc93c', '#3ec97a'] },
        { name: 'Bottles', hp: 5, val: 5, sc: 1.02, shapes: ['bottle'], cols: ['#3ec97a', '#2bb3a0', '#8fdc5a'] },
        { name: 'Jars', hp: 25, val: 22, sc: 1.05, shapes: ['jar'], cols: ['#ff8a3d', '#ffb547'] },
        { name: 'Vases', hp: 120, val: 90, sc: 1.08, shapes: ['vase'], cols: ['#9b62e8', '#c46bff'] },
        { name: 'Flasks', hp: 600, val: 380, sc: 1.1, shapes: ['flask'], cols: ['#3f8cff', '#56c2ff'] },
        { name: 'Crystals', hp: 3000, val: 1600, sc: 1.12, shapes: ['gem'], cols: ['rainbow'] },
    ];
    const T = {
        spd0: 50, spdUp: 0.08, odSpd: 1.6, gap0: 1.6, gapUp: 0.8, capQ: 8, gapMin: 0.12, space: 32, drop0: 160,
        crit: 5, critUp: 0.04, splash0: 28, splashUp: 5, splashF: 0.6, pol: 0.5, crush0: 0.2, crushUp: 0.033,
        autoPow: 1, autoInt: 2, autoIntG: 0.92, zapInt: 3, zapIntG: 0.9, zapArcs: 3, zapPow: 1.5,
        shardPow0: 0.12, shardPowUp: 0.006, shardPer: 0.5, shardLife: 1.4, fizzP: 0.05, fizzUp: 0.015, fizzR: 80, fizzPow: 4, chainB: 0.05, chainUp: 0.025, chainCap: 10,
        heatNeed: 60, odDur: 7, odMul: 3, goldInt: 70, tierW: 1.8, maxShards: 320,
        prismDiv: 1.6e6, prismK: 3, prismPer: 0.1, firstMelt: 2e8, away: 0.5, awayCap: 3, goalSec: 20,
    };
    try {
        Object.assign(T, JSON.parse(Q.get('tune') || '{}'));
    }
    catch (e) { }
    const dmgAt = (l) => (1 + l) * Math.pow(2, Math.floor(l / 10));
    const chutesAt = (l) => CHUTES.filter((c) => l >= c.need).length;
    const UP = {
        supply: { tab: 'belt', name: 'More Glass', max: 30, base: 5, g: 1.55, at: 0, ef: (l) => `${1 + l} glass` + (chutesAt(l) > 1 ? `, ${chutesAt(l)} chutes` : '') },
        crusher: { tab: 'belt', name: 'Crusher', max: 10, base: 20, g: 1.75, at: 15, ef: (l) => (l ? `${Math.round(crushPct(l) * 100)}% for missed` : 'Off') },
        grade: { tab: 'belt', name: 'Glass Grade', max: 5, base: 150, g: 18, at: 120, ef: (l) => TIERS[l].name },
        lucky: { tab: 'belt', name: 'Gold Glass', max: 10, base: 5000, g: 2.3, at: 15000, ef: (l) => (l ? `1 per ${Math.round(goldInt(l))}s` : 'Off') },
        hammer: { tab: 'smash', name: 'Hammer', max: 999, base: 60, g: 1.5, at: 400, ef: (l) => `${fmt(dmgAt(l))} dmg` },
        crit: { tab: 'smash', name: 'Crit Hit', max: 15, base: 800, g: 2, at: 700, ef: (l) => `${Math.round(l * T.critUp * 100)}% for x${T.crit}` },
        splash: { tab: 'smash', name: 'Splash', max: 10, base: 1500, g: 2.2, at: 1200, ef: (l) => (l ? `${splashR(l)}px wide` : 'Off') },
        polish: { tab: 'smash', name: 'Polish', max: 999, base: 90, g: 1.6, at: 80, ef: (l) => `x${fmtMult(polishAt(l))} coins` },
        sharp: { tab: 'chain', name: 'Sharp Shards', max: 12, base: 100, g: 2.2, at: 80, ef: (l) => (l ? `${shardsAt(l)} shards fly` : 'Off') },
        shardpow: { tab: 'chain', name: 'Shard Power', max: 25, base: 1500, g: 1.9, at: 1200, req: () => st.up.sharp > 0, ef: (l) => `cuts ${Math.round((T.shardPow0 + T.shardPowUp * l) * 100)}% of a glass` },
        fizz: { tab: 'chain', name: 'Fizz Bottles', max: 10, base: 10000, g: 2.3, at: 30000, ef: (l) => (l ? `${Math.round(fizzChance(l) * 100)}% explode` : 'Off') },
        chainb: { tab: 'chain', name: 'Chain Bonus', max: 40, base: 100000, g: 1.7, at: 80000, ef: (l) => (l ? `+${Math.round(chainAt(l) * 100)}% per link` : 'Off') },
        auto: { tab: 'auto', name: 'Auto Hammer', max: 6, base: 40, g: 4.5, at: 30, ef: (l) => (l ? `${l} press${l > 1 ? 'es' : ''}` : 'None') },
        autospd: { tab: 'auto', name: 'Press Speed', max: 12, base: 200, g: 2, at: 150, req: () => st.up.auto > 0, ef: (l) => `every ${autoIntAt(l).toFixed(2)}s` },
        overdrive: { tab: 'auto', name: 'Overdrive', max: 10, base: 2500, g: 2.2, at: 2500, ef: (l) => (l ? `${odDurAt(l)}s of x${T.odMul}` : 'Off') },
        zapper: { tab: 'auto', name: 'Zapper', max: 10, base: 400000, g: 2.3, at: 300000, ef: (l) => (l ? `${zapArcsAt(l)} arcs` : 'Off') },
    };
    const UPK = Object.keys(UP);
    if (T.UP)
        for (const k in T.UP)
            if (UP[k])
                Object.assign(UP[k], T.UP[k]);
    const TABS = [
        { id: 'belt', name: 'BELT', ks: ['supply', 'crusher', 'grade', 'lucky'] },
        { id: 'smash', name: 'SMASH', ks: ['polish', 'hammer', 'crit', 'splash'] },
        { id: 'chain', name: 'CHAIN', ks: ['sharp', 'shardpow', 'fizz', 'chainb'] },
        { id: 'auto', name: 'AUTO', ks: ['auto', 'autospd', 'overdrive', 'zapper'] },
    ];
    const PERKS = [
        { id: 'start', name: 'Head Start', cost: 2, d: 'Every run starts with 3 More Glass, 1 Crusher and 1 Auto Hammer.' },
        { id: 'blue', name: 'Blueprints', cost: 2, d: 'Upgrades unlock 10 times sooner.' },
        { id: 'edge', name: 'Keen Edge', cost: 3, d: 'Breaks throw 2 more shards and shards cut 5% more.' },
        { id: 'luck', name: 'Lucky Charm', cost: 3, d: 'Gold glass shows up twice as often.' },
        { id: 'shift', name: 'Night Shift', cost: 2, d: 'Away earnings at full speed, up to 8 hours.' },
        { id: 'over', name: 'Overclock', cost: 4, d: 'Overdrive lasts 4 s longer and fills 30% faster.' },
        { id: 'crystal', name: 'Crystal Line', cost: 15, d: 'Glass Grade goes one higher: Crystal glass.' },
        { id: 'heat', name: 'Hot Furnace', cost: 4, rep: 2.5, d: 'All coins x1.5 per level. Each level costs 2.5 times more.' },
    ];
    const perkCost = (p) => (p.rep ? Math.round(p.cost * Math.pow(p.rep, st.perks[p.id] || 0)) : p.cost);
    const GOALS = [
        { t: 'Smash 5 glasses', f: () => [st.stats.smashed, 5], r: 5 },
        { t: 'Buy More Glass', f: () => [st.up.supply, 1], r: 6 },
        { t: 'Smash 40 glasses', f: () => [st.stats.smashed, 40], r: 15 },
        { t: 'Turn on the Crusher', f: () => [st.up.crusher, 1], r: 15 },
        { t: 'Build an Auto Hammer', f: () => [st.up.auto, 1], r: 30 },
        { t: 'Get Sharp Shards', f: () => [st.up.sharp, 1], r: 60 },
        { t: 'Chain 3 glasses', f: () => [st.stats.bestChain, 3], r: 100 },
        { t: 'Unlock Bottles', f: () => [st.up.grade, 1], r: 200 },
        { t: 'Land a CRIT', f: () => [st.stats.crits, 1], r: 300 },
        { t: 'Own 3 Auto Hammers', f: () => [st.up.auto, 3], r: 500 },
        { t: 'Open the second chute', f: () => [st.up.supply, CHUTES[1].need], r: 600 },
        { t: 'Chain 10 glasses', f: () => [st.stats.bestChain, 10], r: 800 },
        { t: 'Trigger Overdrive', f: () => [st.stats.ods, 1], r: 1200 },
        { t: 'Smash a gold glass', f: () => [st.stats.golds, 1], r: 2000 },
        { t: 'Blow up a Fizz Bottle', f: () => [st.stats.fizz, 1], r: 4000 },
        { t: 'Chain 25 glasses', f: () => [st.stats.bestChain, 25], r: 6000 },
        { t: 'Earn 100K this run', f: () => [st.runEarned, 1e5], r: 0 },
        { t: 'Melt Down for prisms', f: () => [st.melts, 1], r: 0 },
        { t: 'Chain 50 glasses', f: () => [st.stats.bestChain, 50], r: 0 },
        { t: 'Open the third chute', f: () => [st.up.supply, CHUTES[2].need], r: 0 },
        { t: 'Switch on the Zapper', f: () => [st.up.zapper, 1], r: 0 },
        { t: 'Earn 1M this run', f: () => [st.runEarned, 1e6], r: 0 },
        { t: 'Own all 6 Auto Hammers', f: () => [st.up.auto, 6], r: 0 },
        { t: 'Chain 100 glasses', f: () => [st.stats.bestChain, 100], r: 0 },
    ];
    function goalAt(i) {
        if (i < GOALS.length)
            return GOALS[i];
        const k = i - GOALS.length, need = 1e7 * Math.pow(10, k);
        return { t: `Earn ${fmt(need)} this run`, f: () => [st.runEarned, need], r: 0 };
    }
    function fmtMult(m) { return m < 10 ? m.toFixed(1).replace(/\.0$/, '') : fmt(m); }
    function fmt(n) {
        if (!isFinite(n))
            return '?';
        if (n < 1000)
            return n < 10 && n % 1 > 0.05 ? n.toFixed(1) : String(Math.floor(n));
        const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
        let i = -1;
        while (n >= 1000 && i < u.length - 1) {
            n /= 1000;
            i++;
        }
        return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + u[i];
    }
    const st = {
        coins: 0, runEarned: 0, totalEarned: 0, prisms: 0, prismsTotal: 0, melts: 0, perks: {},
        up: {}, unl: {}, newU: {}, goal: 0,
        stats: { smashed: 0, bestChain: 0, crits: 0, ods: 0, golds: 0, fizz: 0, missed: 0 },
        glass: [], shards: [], debris: [], fx: [], pops: [], hitQ: [], bolts: [], coinsFx: [], hammers: [], storm: [],
        stations: [], zapT: 1.5, spawnT: 0, goldT: 40, nextKind: null, heat: 0, od: 0, odT: 0, chuteI: 0, chuteLast: [],
        dbg: {}, combo: 0, comboT: 0, comboBump: 0, chains: new Map(), nextId: 1, nextRoot: 1,
        rate: 0, autoRate: 0, rateAcc: 0, rateT: 0,
        t: 0, saveT: 0, hudT: 0, shake: 0, stop: 0, beltOff: 0, binT: 9,
        tut: 0, mute: false, modal: null, tab: 'belt', amt: 1, banner: null, melting: null,
    };
    for (const k of UPK)
        st.up[k] = 0;
    for (let i = 0; i < STATIONS.length; i++)
        st.stations.push({ cd: 0.3 + i * 0.2, anim: 9, th: 40 });
    const perk = (id) => !!st.perks[id];
    const prestigeMult = () => (1 + T.prismPer * st.prismsTotal) * Math.pow(1.5, st.perks.heat || 0);
    const dmg = () => dmgAt(st.up.hammer);
    const critP = () => st.up.crit * T.critUp;
    const splashR = (l) => (l ? T.splash0 + T.splashUp * l : 0);
    const polishAt = (l) => (1 + T.pol * l) * Math.pow(2, Math.floor(l / 10));
    const polishMult = () => polishAt(st.up.polish);
    const maxOnBelt = () => 1 + st.up.supply + Math.floor(st.up.supply * st.up.supply / T.capQ);
    const spawnGap = () => Math.max(T.gapMin, T.gap0 / (1 + T.gapUp * st.up.supply));
    const beltSpeed = () => T.spd0 * (1 + T.spdUp * st.up.supply) * (st.od > 0 ? T.odSpd : 1);
    const crushPct = (l) => (l ? Math.min(1, T.crush0 + T.crushUp * (l - 1)) : 0);
    const maxGrade = () => (perk('crystal') ? 5 : 4);
    const goldInt = (l) => T.goldInt * Math.pow(0.9, l - 1) * (perk('luck') ? 0.5 : 1);
    const shardsAt = (l) => (l ? 1 + Math.ceil(l * T.shardPer) : 0);
    const shardCount = () => (st.up.sharp ? shardsAt(st.up.sharp) + (perk('edge') ? 2 : 0) : 0);
    const shardDmg = () => Math.min(0.95, T.shardPow0 + T.shardPowUp * st.up.shardpow + (perk('edge') ? 0.05 : 0));
    const fizzChance = (l) => (l ? T.fizzP + T.fizzUp * (l - 1) : 0);
    const chainAt = (l) => (l ? T.chainB + T.chainUp * (l - 1) : 0);
    const autoIntAt = (l) => T.autoInt * Math.pow(T.autoIntG, l);
    const autoDmg = () => dmg() * T.autoPow;
    const odDurAt = (l) => T.odDur + (l - 1) + (perk('over') ? 4 : 0);
    const heatNeed = () => T.heatNeed * Math.pow(0.94, Math.max(0, st.up.overdrive - 1)) * (perk('over') ? 0.7 : 1);
    const zapArcsAt = (l) => T.zapArcs + (l - 1);
    const zapInt = () => T.zapInt * Math.pow(T.zapIntG, st.up.zapper - 1);
    const comboMult = (c) => (c >= 50 ? 3 : c >= 25 ? 2 : c >= 10 ? 1.5 : 1);
    const prismGain = () => Math.max(0, Math.floor(T.prismK * Math.cbrt(st.totalEarned / T.prismDiv)) - st.prismsTotal);
    const meltReady = () => prismGain() >= 1 && st.runEarned >= T.firstMelt;
    const laneCap = () => chutesAt(st.up.supply) * T.spd0 * (1 + T.spdUp * st.up.supply) / T.space;
    function idleRate() {
        const spd = T.spd0 * (1 + T.spdUp * st.up.supply);
        const sr = Math.min(1 / spawnGap(), laneCap(), maxOnBelt() * spd / 1040);
        const gr = st.up.grade;
        let tot = 0, val = 0, hp = 0;
        for (let t = tierLo(); t <= gr; t++) {
            const w = Math.pow(T.tierW, t - tierLo());
            tot += w;
            val += w * TIERS[t].val;
            hp += w * TIERS[t].hp;
        }
        val = (val / tot) * polishMult() * prestigeMult();
        hp /= tot;
        let kills = 0;
        if (st.up.auto)
            kills += (st.up.auto / autoIntAt(st.up.autospd)) * Math.min(1, autoDmg() / hp);
        if (st.up.zapper)
            kills += (zapArcsAt(st.up.zapper) / zapInt()) * Math.min(1, (dmg() * T.zapPow) / hp);
        const share = Math.min(1, kills / Math.max(0.01, sr));
        return sr * val * (share + (1 - share) * crushPct(st.up.crusher));
    }
    function upMax(k) { return k === 'grade' ? maxGrade() : UP[k].max; }
    function costOf(k, l) { return Math.ceil(UP[k].base * Math.pow(UP[k].g, l)); }
    function unlockAt(k) { return UP[k].at / (perk('blue') ? 10 : 1); }
    function isUnlocked(k) { return !!st.unl[k]; }
    const tierLo = () => Math.max(0, st.up.grade - 2);
    function rollTier() {
        const g = st.up.grade, lo = tierLo();
        let tot = 0;
        for (let t = lo; t <= g; t++)
            tot += Math.pow(T.tierW, t - lo);
        let r = rnd() * tot;
        for (let t = lo; t <= g; t++) {
            r -= Math.pow(T.tierW, t - lo);
            if (r <= 0)
                return t;
        }
        return g;
    }
    function makeGlass(kind, tier, ci = 0) {
        if (tier === undefined)
            tier = rollTier();
        const TI = TIERS[tier], C = CHUTES[ci];
        const shape = kind === 'fizz' ? 'bottle' : kind === 'gold' ? 'jar' : pick(TI.shapes);
        const sz = SHAPES[shape], sc = TI.sc * (kind === 'gold' ? 1.1 : 1);
        const hp = TI.hp * (kind === 'gold' ? 3 : 1);
        return { id: st.nextId++, kind, tier, shape, col: kind === 'glass' ? pick(TI.cols) : kind === 'fizz' ? '#ff5a3a' : '#ffcf40', w: sz.w * sc, h: sz.h * sc,
            hp, max: hp, x: C.x, y: C.y, row: C.row - 1, ph: 'fall', chute: ci, vy: T.drop0, rot: R(-0.2, 0.2), vr: R(-1.5, 1.5), sq: 0, flash: 0, wob: 0, wobV: 0, age: 0 };
    }
    function laneClear(ci) {
        const C = CHUTES[ci];
        if (st.t - (st.chuteLast[ci] ?? -9) < T.space / beltSpeed())
            return false;
        for (const g of st.glass) {
            if (g.dead)
                continue;
            if (g.row === C.row && g.ph === 'belt' && Math.abs(g.x - C.x) < T.space)
                return false;
        }
        return true;
    }
    function trySpawn() {
        const n = chutesAt(st.up.supply);
        for (let k = 0; k < n; k++) {
            const ci = (st.chuteI + k) % n;
            if (!laneClear(ci))
                continue;
            let kind = 'glass';
            if (st.nextKind) {
                kind = st.nextKind;
                st.nextKind = null;
            }
            else if (rnd() < fizzChance(st.up.fizz))
                kind = 'fizz';
            st.glass.push(makeGlass(kind, undefined, ci));
            st.chuteI = (ci + 1) % n;
            st.chuteLast[ci] = st.t;
            return true;
        }
        return false;
    }
    function liveCount() { let n = 0; for (const g of st.glass)
        if (!g.dead)
            n++; return n; }
    function hitTest(x, y) {
        let best = null, bd = 1e9;
        for (const g of st.glass) {
            if (g.dead || g.ph === 'bin')
                continue;
            const pad = 12;
            if (x < g.x - g.w / 2 - pad || x > g.x + g.w / 2 + pad || y < g.y - g.h - pad || y > g.y + pad)
                continue;
            const d = Math.abs(x - g.x) + Math.abs(y - (g.y - g.h / 2)) * 0.6;
            if (d < bd) {
                bd = d;
                best = g;
            }
        }
        return best;
    }
    function newRoot(src) { const id = st.nextRoot++; st.chains.set(id, { n: 0, t: 0, total: 0, x: W / 2, y: 300, src }); return id; }
    function onTap(x, y) {
        auInit();
        if (st.modal || st.melting)
            return;
        if (y > PANEL_Y || y < 96)
            return;
        const gold = st.od > 0;
        st.hammers.push({ x, y, t: 0, gold });
        const hit = hitTest(x, y);
        if (!hit) {
            st.fx.push({ k: 'whiff', x, y, t: 0, life: 0.25 });
            sThud(0.5);
            return;
        }
        sThud(1);
        const crit = rnd() < critP();
        const d = dmg() * (crit ? T.crit : 1);
        const root = newRoot('tap');
        st.combo++;
        st.comboT = 1.3;
        st.comboBump = 1;
        damage(hit, d, { root, depth: 0, src: 'tap' });
        const rr2 = splashR(st.up.splash) * (gold ? 1.3 : 1);
        if (rr2 > 0) {
            for (const g of st.glass) {
                if (g === hit || g.dead || g.ph === 'bin')
                    continue;
                if (Math.hypot(g.x - x, g.y - g.h * 0.5 - y) < rr2)
                    damage(g, d * T.splashF, { root, depth: 0, src: 'tap', kind: 'splash' });
            }
            st.fx.push({ k: 'ring', x, y, t: 0, life: 0.3, r: rr2 });
        }
        st.fx.push({ k: 'impact', x, y, t: 0, life: 0.22, r: 26 + (crit ? 20 : 0) });
        st.shake = Math.min(14, st.shake + (crit ? 7 : 2.5));
        if (crit) {
            st.stats.crits++;
            st.stop = 0.06;
            pop(hit.x, hit.y - hit.h - 34, 'CRIT!', '#ff5d6c', 26, true);
            sCrit();
        }
        vibrate(crit ? 25 : 8);
    }
    function damage(g, d, cause) {
        if (g.dead)
            return;
        g.hp -= d;
        g.flash = 1;
        g.wobV += (rnd() < 0.5 ? -1 : 1) * 10;
        if (g.hp <= 0.0001) {
            breakGlass(g, cause);
            return;
        }
        sKnock();
        if (g.max > 1 && st.pops.length < 34)
            pop(g.x + R(-6, 6), g.y - g.h - 4, fmt(d), '#cfe2ff', 13);
        for (let k = 0; k < 2; k++)
            chip(g.x, g.y - g.h * R(0.3, 0.8), g.col);
    }
    function chip(x, y, col) {
        if (st.debris.length > 260)
            return;
        const a = R(-Math.PI, 0), sp = R(60, 200);
        st.debris.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: R(0, TAU), vr: R(-16, 16), sz: R(2, 4), col: debrisCol(col), t: 0, life: R(0.4, 0.8), b: 0, pts: shardPts() });
    }
    const debrisCol = (c) => (c === 'rainbow' ? pick(RAINBOW) : c);
    function glassValue(g, cause) {
        const TI = TIERS[g.tier];
        let v = TI.val * polishMult() * prestigeMult() * (st.od > 0 ? T.odMul : 1) * (1 + chainAt(st.up.chainb) * Math.min(cause.depth, T.chainCap));
        if (cause.src === 'tap')
            v *= comboMult(st.combo);
        if (g.kind === 'gold')
            v *= 5;
        if (g.kind === 'fizz')
            v *= 2;
        return v;
    }
    function breakGlass(g, cause) {
        g.dead = true;
        st.stats.smashed++;
        const dk = (cause.kind || cause.src) + (cause.depth > 0 ? '+' : '');
        st.dbg[dk] = (st.dbg[dk] || 0) + 1;
        const cx = g.x, cy = g.y - g.h * 0.5;
        const ch = st.chains.get(cause.root) || { n: 0, t: 0, total: 0, src: cause.src };
        st.chains.set(cause.root, ch);
        ch.n++;
        ch.t = 0;
        ch.x = cx;
        ch.y = cy;
        if (ch.n > st.stats.bestChain)
            st.stats.bestChain = ch.n;
        const v = glassValue(g, cause);
        ch.total += v;
        addCoins(v, cause.src);
        const nd = st.debris.length > 200 ? 3 : 8;
        for (let k = 0; k < nd; k++) {
            const a = R(-Math.PI, 0), sp = R(80, 320);
            st.debris.push({ x: cx + R(-g.w * 0.35, g.w * 0.35), y: cy + R(-g.h * 0.35, g.h * 0.35), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                rot: R(0, TAU), vr: R(-16, 16), sz: R(3, 8), col: debrisCol(g.col), t: 0, life: R(0.6, 1.2), b: 0, pts: shardPts() });
        }
        const n = shardCount() * (g.kind === 'fizz' ? 2 : 1);
        for (let k = 0; k < n && st.shards.length < T.maxShards; k++) {
            st.shards.push({ x: cx, y: cy, vx: (rnd() < 0.5 ? -1 : 1) * R(110, 330), vy: -R(110, 330), rot: R(0, TAU), vr: R(-18, 18), t: 0, life: T.shardLife,
                root: cause.root, depth: cause.depth + 1, src: cause.src, from: g.id, d: shardDmg(), col: debrisCol(g.col), pts: shardPts() });
        }
        st.fx.push({ k: 'flash', x: cx, y: cy, t: 0, life: 0.16, r: g.h * 0.6 });
        if (st.pops.length < 36 || v >= st.rate * 2) {
            const big = v >= Math.max(10, st.rate * 3);
            pop(cx + R(-8, 8), g.y - g.h - 6, '+' + fmt(v), cause.depth > 0 ? '#9ff0ff' : st.od > 0 ? '#ffe14d' : '#fff3b0', big ? 20 : 15 + Math.min(4, cause.depth));
        }
        if (ch.n >= 3) {
            if (st.pops.length < 38)
                pop(cx, cy - g.h * 0.5 - 28, `CHAIN ${ch.n}`, chainCol(ch.n), Math.min(30, 16 + ch.n * 0.6), true);
            sChain(ch.n);
            if ([10, 25, 50, 100, 200, 400].includes(ch.n)) {
                banner(ch.n >= 50 ? 'INSANE CHAIN!' : ch.n >= 25 ? 'MEGA CHAIN!' : 'BIG CHAIN!', chainCol(ch.n));
                st.stop = 0.07;
                st.shake = Math.min(16, st.shake + 8);
            }
        }
        st.shake = Math.min(14, st.shake + 0.8 + cause.depth * 0.25);
        if (cause.src === 'tap' && cause.depth === 0)
            vibrate(10);
        sShatter(g.tier, 1 + Math.min(ch.n, 40) * 0.015);
        if (g.kind === 'fizz')
            explode(cx, cy, cause);
        if (g.kind === 'gold')
            goldReward(cx, cy, cause);
        if (st.up.overdrive && st.od <= 0) {
            st.heat += cause.src === 'tap' ? 2 : 1;
            if (st.heat >= heatNeed())
                startOD();
        }
        if (st.tut === 0)
            st.tut = 1;
    }
    const chainCol = (n) => (n >= 50 ? '#ff5dd8' : n >= 25 ? '#ff8a3d' : n >= 10 ? '#ffe14d' : '#9ff0ff');
    function shardPts() {
        const n = 3 + ((rnd() * 3) | 0), pts = [];
        for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + R(-0.4, 0.4), r = R(0.55, 1.1);
            pts.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        return pts;
    }
    function explode(x, y, cause) {
        st.stats.fizz++;
        st.fx.push({ k: 'boom', x, y, t: 0, life: 0.45, r: T.fizzR });
        for (let k = 0; k < 18; k++) {
            const a = R(0, TAU), sp = R(120, 420);
            st.fx.push({ k: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: R(0.3, 0.6) });
        }
        st.shake = Math.min(18, st.shake + 10);
        st.stop = Math.max(st.stop, 0.05);
        sBoom();
        vibrate([20, 30, 40]);
        pop(x, y - 40, 'BOOM!', '#ff8a3d', 28, true);
        for (const g of st.glass) {
            if (g.dead || g.ph === 'bin')
                continue;
            const d = Math.hypot(g.x - x, g.y - g.h * 0.5 - y);
            if (d < T.fizzR)
                st.hitQ.push({ g, d: dmg() * T.fizzPow, cause: { root: cause.root, depth: cause.depth + 1, src: cause.src, kind: 'fizz' }, t: d / 700 });
        }
    }
    function goldReward(x, y, cause) {
        st.stats.golds++;
        const r = pick(['rush', 'storm', 'quake']);
        sGold();
        if (r === 'rush') {
            const c = Math.max(100, st.rate * 30) * prestigeMult();
            addCoins(c, 'gold');
            banner(`COIN RUSH! +${fmt(c)}`, '#ffe14d');
            for (let k = 0; k < 14; k++)
                coinFly(x + R(-30, 30), y + R(-20, 20));
        }
        else if (r === 'storm') {
            banner('GLASS STORM!', '#9ff0ff');
            for (let k = 0; k < 16; k++)
                st.storm.push(0.05 + k * 0.07);
        }
        else {
            banner('SHOCKWAVE!', '#ff8a3d');
            st.fx.push({ k: 'wave', x, y, t: 0, life: 0.8 });
            for (const g of st.glass) {
                if (g.dead || g.ph === 'bin')
                    continue;
                const d = Math.hypot(g.x - x, g.y - y);
                st.hitQ.push({ g, d: dmg() * 5, cause: { root: cause.root, depth: cause.depth + 1, src: cause.src, kind: 'boom' }, t: d / 600 });
            }
        }
    }
    function startOD() {
        st.od = odDurAt(st.up.overdrive);
        st.odT = 0;
        st.heat = 0;
        st.stats.ods++;
        banner('OVERDRIVE!', '#ff5d6c');
        sOD();
        vibrate([30, 40, 30]);
    }
    function banner(text, col) { st.banner = { text, col, t: 0 }; }
    function addCoins(n, src) {
        st.coins += n;
        st.runEarned += n;
        st.totalEarned += n;
        if (src !== 'goal' && src !== 'gold' && src !== 'away')
            st.rateAcc += n;
    }
    function coinFly(x, y) { if (st.coinsFx.length < 40)
        st.coinsFx.push({ sx: x, sy: y, t: 0, dur: R(0.45, 0.75), ox: R(-30, 30) }); }
    function pop(x, y, text, col, size, strong) { st.pops.push({ x: clamp(x, 40, W - 40), y, text, col, size, t: 0, life: strong ? 1.1 : 0.85 }); if (st.pops.length > 44)
        st.pops.shift(); }
    let touched = false;
    function vibrate(p) { if (!touched)
        return; try {
        if (navigator.vibrate)
            navigator.vibrate(p);
    }
    catch (e) { } }
    function stationsUpdate(dt) {
        for (let i = 0; i < st.up.auto; i++) {
            const s = st.stations[i], [r, sx] = STATIONS[i];
            s.anim += dt;
            s.cd -= dt * (st.od > 0 ? 1.5 : 1);
            if (s.cd > 0)
                continue;
            let best = null, bd = 26;
            for (const g of st.glass) {
                if (g.dead || g.row !== r || g.ph !== 'belt')
                    continue;
                const d = Math.abs(g.x - sx);
                if (d < bd) {
                    bd = d;
                    best = g;
                }
            }
            if (!best)
                continue;
            s.cd = autoIntAt(st.up.autospd);
            s.anim = 0;
            s.th = best.h;
            st.hitQ.push({ g: best, d: autoDmg(), cause: { root: newRoot('auto'), depth: 0, src: 'auto', kind: 'press' }, t: 0.07, slam: i });
        }
    }
    function zapperUpdate(dt) {
        if (!st.up.zapper)
            return;
        st.zapT -= dt * (st.od > 0 ? 1.5 : 1);
        if (st.zapT > 0)
            return;
        const live = st.glass.filter((g) => !g.dead && g.ph === 'belt');
        if (!live.length)
            return;
        st.zapT = zapInt();
        const root = newRoot('auto');
        let cur = pick(live);
        const seen = new Set([cur.id]);
        const pts = [[ZAP.x, ZAP.y], [cur.x, cur.y - cur.h * 0.5]];
        const n = zapArcsAt(st.up.zapper);
        for (let k = 0; k < n && cur; k++) {
            st.hitQ.push({ g: cur, d: dmg() * T.zapPow, cause: { root, depth: k, src: 'auto', kind: 'zap' }, t: 0.03 * k });
            let nx = null, nd = 170;
            for (const g of live) {
                if (seen.has(g.id) || g.dead)
                    continue;
                const d = Math.hypot(g.x - cur.x, g.y - cur.y);
                if (d < nd) {
                    nd = d;
                    nx = g;
                }
            }
            if (nx) {
                seen.add(nx.id);
                pts.push([nx.x, nx.y - nx.h * 0.5]);
            }
            cur = nx;
        }
        st.bolts.push({ pts, t: 0, life: 0.28 });
        sZap();
    }
    function crushed(g) {
        g.dead = true;
        st.binT = 0;
        const p = crushPct(st.up.crusher);
        if (p > 0) {
            const v = glassValue(g, { depth: 0, src: 'auto' }) * p;
            addCoins(v, 'auto');
            if (st.pops.length < 36)
                pop(BIN.x + BIN.w / 2 - 14, BIN.y - 16, '+' + fmt(v), '#c9d6ff', 14);
            sCrunch();
        }
        else {
            st.stats.missed++;
            if (st.pops.length < 36)
                pop(BIN.x + BIN.w / 2 - 14, BIN.y - 16, 'missed', '#8a93b8', 13);
            sCrunch(0.5);
        }
        for (let k = 0; k < 4; k++)
            chip(BIN.x + BIN.w / 2 + R(-14, 14), BIN.y + 4, g.col);
    }
    function update(rdt) {
        let dt = rdt;
        if (st.stop > 0) {
            st.stop -= rdt;
            dt = rdt * 0.15;
        }
        st.t += dt;
        st.shake = Math.max(0, st.shake - rdt * 38);
        if (st.comboT > 0) {
            st.comboT -= dt;
            if (st.comboT <= 0)
                st.combo = 0;
        }
        st.comboBump = Math.max(0, st.comboBump - dt * 5);
        if (st.od > 0) {
            st.od -= dt;
            st.odT += dt;
        }
        if (st.banner) {
            st.banner.t += rdt;
            if (st.banner.t > 1.6)
                st.banner = null;
        }
        const paused = !!st.modal || !!st.melting;
        const spd = beltSpeed();
        if (!paused)
            st.beltOff += spd * dt;
        if (!paused) {
            st.spawnT -= dt * (st.od > 0 ? 2.5 : 1);
            const cap = maxOnBelt() * (st.od > 0 ? 2 : 1);
            if (st.spawnT <= 0 && liveCount() < cap && trySpawn())
                st.spawnT = spawnGap();
            if (st.up.lucky) {
                st.goldT -= dt;
                if (st.goldT <= 0) {
                    st.nextKind = 'gold';
                    st.goldT = goldInt(st.up.lucky) * R(0.75, 1.25);
                }
            }
            for (let i = st.storm.length - 1; i >= 0; i--) {
                st.storm[i] -= dt;
                if (st.storm[i] <= 0) {
                    st.storm.splice(i, 1);
                    const g = makeGlass('glass');
                    const r = (rnd() * 3) | 0;
                    g.x = R(BX0 + 30, BX1 - 30);
                    g.y = ROWS[r] - 130 - R(0, 40);
                    g.row = r - 1;
                    g.chute = -1;
                    g.vy = 0;
                    st.glass.push(g);
                }
            }
        }
        for (const g of st.glass) {
            if (g.dead)
                continue;
            g.age += dt;
            g.flash = Math.max(0, g.flash - dt * 7);
            g.sq = Math.max(0, g.sq - dt * 5);
            g.wobV += (-g.wob * 160 - g.wobV * 9) * dt;
            g.wob += g.wobV * dt;
            if (paused)
                continue;
            if (g.ph === 'belt') {
                g.x += DIR[g.row] * spd * dt;
                g.rot *= Math.max(0, 1 - dt * 12);
                if ((DIR[g.row] > 0 && g.x > BX1 - 6) || (DIR[g.row] < 0 && g.x < BX0 + 6)) {
                    g.ph = g.row === 2 ? 'bin' : 'fall';
                    g.vy = 0;
                    g.vr = DIR[g.row] * 2.2;
                }
            }
            else {
                g.vy += 1900 * dt;
                g.y += g.vy * dt;
                g.rot += g.vr * dt;
                if (g.ph === 'bin') {
                    g.x += DIR[2] * 30 * dt;
                    if (g.y > BIN.y + 22)
                        crushed(g);
                    continue;
                }
                const next = g.row + 1;
                if (g.y >= ROWS[next]) {
                    g.y = ROWS[next];
                    g.row = next;
                    g.ph = 'belt';
                    g.chute = -1;
                    g.sq = 1;
                    g.vr = 0;
                    g.wobV += DIR[next] * 6;
                    sClink();
                }
            }
        }
        if (!paused) {
            stationsUpdate(dt);
            zapperUpdate(dt);
        }
        for (let i = st.hitQ.length - 1; i >= 0; i--) {
            const h = st.hitQ[i];
            h.t -= dt;
            if (h.t > 0)
                continue;
            st.hitQ.splice(i, 1);
            if (h.slam !== undefined) {
                const [r, sx] = STATIONS[h.slam];
                st.fx.push({ k: 'impact', x: sx, y: ROWS[r] - h.g.h, t: 0, life: 0.18, r: 18 });
                sSlam();
                st.shake = Math.min(8, st.shake + 1);
            }
            if (!h.g.dead)
                damage(h.g, h.d, h.cause);
        }
        for (let i = st.shards.length - 1; i >= 0; i--) {
            const s = st.shards[i];
            s.t += dt;
            const sy = s.y;
            s.vy += 1000 * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.rot += s.vr * dt;
            if (s.t > s.life || s.y > PANEL_Y || s.x < -20 || s.x > W + 20) {
                st.shards.splice(i, 1);
                continue;
            }
            let landed = false;
            for (const p of ROWS)
                if (sy < p && s.y >= p && s.x > BX0 && s.x < BX1)
                    landed = true;
            if (landed) {
                st.shards.splice(i, 1);
                st.fx.push({ k: 'spark', x: s.x, y: s.y - 2, vx: R(-40, 40), vy: R(-80, -20), t: 0, life: 0.18 });
                continue;
            }
            let hitG = null;
            for (const g of st.glass) {
                if (g.dead || g.id === s.from || g.ph === 'bin')
                    continue;
                if (s.x > g.x - g.w / 2 && s.x < g.x + g.w / 2 && s.y > g.y - g.h && s.y < g.y) {
                    hitG = g;
                    break;
                }
            }
            if (hitG) {
                st.shards.splice(i, 1);
                st.fx.push({ k: 'spark', x: s.x, y: s.y, vx: R(-60, 60), vy: R(-120, -40), t: 0, life: 0.25 });
                damage(hitG, Math.max(1, s.d * hitG.max), { root: s.root, depth: s.depth, src: s.src, kind: 'shard' });
            }
        }
        if (st.glass.length > 80 || st.t % 1 < dt)
            st.glass = st.glass.filter((g) => !g.dead);
        for (const [id, ch] of st.chains) {
            ch.t += dt;
            if (ch.t > 0.9) {
                if (ch.n >= 5)
                    pop(ch.x, ch.y - 64, `CHAIN ${ch.n}  +${fmt(ch.total)}`, chainCol(ch.n), Math.min(30, 18 + ch.n * 0.25), true);
                st.chains.delete(id);
            }
        }
        for (let i = st.debris.length - 1; i >= 0; i--) {
            const d = st.debris[i];
            d.t += dt;
            const py = d.y;
            d.vy += 1300 * dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            d.rot += d.vr * dt;
            if (d.b < 2)
                for (const p of ROWS)
                    if (py < p && d.y >= p && d.x > BX0 && d.x < BX1) {
                        d.y = p;
                        d.vy *= -0.3;
                        d.vx *= 0.6;
                        d.vr *= 0.5;
                        d.b++;
                    }
            if (d.t > d.life || d.y > PANEL_Y)
                st.debris.splice(i, 1);
        }
        if (st.debris.length > 280)
            st.debris.splice(0, st.debris.length - 280);
        for (let i = st.fx.length - 1; i >= 0; i--) {
            const f = st.fx[i];
            f.t += dt;
            if (f.vx !== undefined) {
                f.vy += 700 * dt;
                f.x += f.vx * dt;
                f.y += f.vy * dt;
            }
            if (f.t > f.life)
                st.fx.splice(i, 1);
        }
        if (st.fx.length > 220)
            st.fx.splice(0, st.fx.length - 220);
        for (let i = st.bolts.length - 1; i >= 0; i--) {
            st.bolts[i].t += dt;
            if (st.bolts[i].t > st.bolts[i].life)
                st.bolts.splice(i, 1);
        }
        for (let i = st.pops.length - 1; i >= 0; i--) {
            const p = st.pops[i];
            p.t += rdt;
            if (p.t > p.life)
                st.pops.splice(i, 1);
        }
        for (let i = st.hammers.length - 1; i >= 0; i--) {
            const h = st.hammers[i];
            h.t += rdt;
            if (h.t > 0.3)
                st.hammers.splice(i, 1);
        }
        for (let i = st.coinsFx.length - 1; i >= 0; i--) {
            const c = st.coinsFx[i];
            c.t += rdt;
            if (c.t > c.dur) {
                st.coinsFx.splice(i, 1);
                bumpCoin();
            }
        }
        st.binT += dt;
        st.rateT += rdt;
        if (st.rateT >= 0.5) {
            const inst = st.rateAcc / st.rateT;
            st.rate += (inst - st.rate) * 0.08;
            st.autoRate = idleRate();
            st.rateAcc = 0;
            st.rateT = 0;
        }
        if (st.melting) {
            st.melting.t += rdt;
            if (st.melting.t > 1.1 && !st.melting.done) {
                st.melting.done = true;
                resetRun();
            }
            if (st.melting.t > 1.8) {
                st.melting = null;
                if (st.prisms > 0)
                    showShop();
            }
        }
        st.saveT += rdt;
        if (st.saveT > 4) {
            st.saveT = 0;
            save();
        }
        st.hudT -= rdt;
        if (st.hudT <= 0) {
            st.hudT = 0.1;
            refreshHud();
        }
    }
    function doMelt() {
        const gain = prismGain();
        if (gain < 1 || st.melting || !meltReady())
            return;
        st.prisms += gain;
        st.prismsTotal += gain;
        st.melts++;
        closeModal();
        st.melting = { t: 0, gain };
        sMelt();
        vibrate([40, 60, 80]);
        for (const g of st.glass) {
            if (g.dead)
                continue;
            g.dead = true;
            for (let k = 0; k < 6; k++) {
                const a = R(0, TAU), sp = R(100, 420);
                st.debris.push({ x: g.x, y: g.y - g.h / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 200, rot: R(0, TAU), vr: R(-16, 16), sz: R(4, 9), col: debrisCol(g.col), t: 0, life: R(0.9, 1.5), b: 2, pts: shardPts() });
            }
        }
        st.shake = 18;
        resetRun(true);
    }
    function resetRun(keepScreen) {
        st.coins = 0;
        st.runEarned = 0;
        for (const k of UPK)
            st.up[k] = 0;
        st.unl = {};
        st.newU = {};
        if (!keepScreen) {
            st.glass = [];
            st.shards = [];
        }
        st.hitQ = [];
        st.storm = [];
        st.chains.clear();
        st.heat = 0;
        st.od = 0;
        st.combo = 0;
        st.spawnT = 0.4;
        st.nextKind = null;
        st.goldT = 40;
        st.zapT = 1.5;
        st.chuteI = 0;
        st.chuteLast = [];
        st.rate = 0;
        st.autoRate = 0;
        if (perk('start')) {
            st.up.supply = 3;
            st.up.crusher = 1;
            st.up.auto = 1;
            st.unl.crusher = 1;
            st.unl.auto = 1;
        }
        checkUnlocks(true);
        save();
        buildList();
        refreshHud();
    }
    const cv = document.getElementById('cv');
    const ctx = cv.getContext('2d');
    const app = document.getElementById('app');
    let S = 2, viewScale = 1, bgC = null;
    const spriteCache = new Map();
    function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * S)); c.height = Math.max(1, Math.ceil(h * S)); const g = c.getContext('2d'); g.scale(S, S); return [c, g]; }
    function resize() {
        const iw = window.innerWidth, ih = window.innerHeight;
        viewScale = Math.min(iw / W, ih / H);
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        S = viewScale * dpr;
        app.style.transform = `translate(${(iw - W * viewScale) / 2}px,${(ih - H * viewScale) / 2}px) scale(${viewScale})`;
        cv.width = Math.round(W * S);
        cv.height = Math.round(H * S);
        spriteCache.clear();
        bakeBg();
    }
    function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function bakeBg() {
        let g;
        [bgC, g] = canvas(W, H);
        const wall = g.createLinearGradient(0, 0, 0, H);
        wall.addColorStop(0, '#1d2b5c');
        wall.addColorStop(0.55, '#162249');
        wall.addColorStop(1, '#0d1533');
        g.fillStyle = wall;
        g.fillRect(0, 0, W, H);
        g.strokeStyle = 'rgba(0,0,0,.25)';
        g.lineWidth = 2;
        for (let x = 0; x <= W; x += 78) {
            g.beginPath();
            g.moveTo(x, 96);
            g.lineTo(x, PANEL_Y);
            g.stroke();
        }
        g.strokeStyle = 'rgba(255,255,255,.04)';
        g.lineWidth = 1;
        for (let x = 2; x <= W; x += 78) {
            g.beginPath();
            g.moveTo(x, 96);
            g.lineTo(x, PANEL_Y);
            g.stroke();
        }
        g.fillStyle = 'rgba(255,255,255,.07)';
        for (let x = 8; x < W; x += 78)
            for (let y = 110; y < PANEL_Y; y += 64) {
                g.beginPath();
                g.arc(x, y, 1.6, 0, TAU);
                g.fill();
                g.beginPath();
                g.arc(x + 62, y, 1.6, 0, TAU);
                g.fill();
            }
        for (const by of ROWS)
            for (const lx of [W * 0.25, W * 0.75]) {
                const rg = g.createRadialGradient(lx, by - 110, 4, lx, by - 50, 140);
                rg.addColorStop(0, 'rgba(160,200,255,.13)');
                rg.addColorStop(1, 'rgba(160,200,255,0)');
                g.fillStyle = rg;
                g.fillRect(0, by - 200, W, 240);
            }
        for (let r = 0; r < 3; r++) {
            const by = ROWS[r];
            g.fillStyle = 'rgba(0,0,0,.35)';
            g.fillRect(BX0 - 8, by + 18, BX1 - BX0 + 16, 7);
            const fg = g.createLinearGradient(0, by + 8, 0, by + 20);
            fg.addColorStop(0, '#56628f');
            fg.addColorStop(1, '#323c66');
            g.fillStyle = fg;
            rr(g, BX0 - 10, by + 8, BX1 - BX0 + 20, 12, 6);
            g.fill();
            g.fillStyle = 'rgba(255,255,255,.18)';
            g.fillRect(BX0 - 4, by + 9, BX1 - BX0 + 8, 1.5);
            for (let x = BX0 + 8; x < BX1; x += 28) {
                g.fillStyle = '#7f8bb8';
                g.beginPath();
                g.arc(x, by + 14, 1.6, 0, TAU);
                g.fill();
            }
        }
        const bx = BIN.x, by2 = BIN.y;
        g.fillStyle = 'rgba(0,0,0,.4)';
        g.fillRect(bx - 2, by2 + 4, BIN.w + 4, BIN.h);
        const bg = g.createLinearGradient(bx, 0, bx + BIN.w, 0);
        bg.addColorStop(0, '#3a2f2a');
        bg.addColorStop(0.5, '#5c4a3a');
        bg.addColorStop(1, '#2e2420');
        g.fillStyle = bg;
        g.fillRect(bx, by2, BIN.w, BIN.h);
        g.save();
        g.beginPath();
        g.rect(bx, by2 + BIN.h - 12, BIN.w, 12);
        g.clip();
        for (let x = bx - 12; x < bx + BIN.w + 12; x += 12) {
            g.fillStyle = '#ffc93c';
            g.beginPath();
            g.moveTo(x, by2 + BIN.h);
            g.lineTo(x + 6, by2 + BIN.h);
            g.lineTo(x + 18, by2 + BIN.h - 12);
            g.lineTo(x + 12, by2 + BIN.h - 12);
            g.closePath();
            g.fill();
        }
        g.restore();
    }
    function drawChute(g, C, open) {
        const pipe = (x, y, w, h, vert) => {
            const cg = vert ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
            cg.addColorStop(0, '#2c3765');
            cg.addColorStop(0.45, '#6a77a8');
            cg.addColorStop(1, '#253058');
            g.fillStyle = cg;
            g.fillRect(x, y, w, h);
        };
        g.globalAlpha = open ? 1 : 0.35;
        if (C.side === 'top')
            pipe(C.x - 20, 96, 40, C.y - 110, true);
        else {
            const y0 = C.y - 34;
            if (C.side === 'right')
                pipe(C.x, y0, W - C.x, 18, false);
            else
                pipe(0, y0, C.x, 18, false);
            pipe(C.x - 20, y0, 40, 22, true);
        }
        g.fillStyle = '#56649a';
        g.beginPath();
        g.moveTo(C.x - 20, C.y - 14);
        g.lineTo(C.x + 20, C.y - 14);
        g.lineTo(C.x + 28, C.y);
        g.lineTo(C.x - 28, C.y);
        g.closePath();
        g.fill();
        g.fillStyle = '#0a0f24';
        g.beginPath();
        g.ellipse(C.x, C.y, 26, 5, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#8994c2';
        g.fillRect(C.x - 22, C.y - 26, 44, 3);
        if (!open)
            outlineText(g, `More Glass ${C.need}`, C.x, C.y - 44, 11, '#c9d2f0', '#0b1230', 3);
        g.globalAlpha = 1;
    }
    function shapePath(g, shape, w, h) {
        const a = w / 2;
        g.beginPath();
        if (shape === 'cup') {
            const b = a * 0.8;
            g.moveTo(-a, -h);
            g.lineTo(a, -h);
            g.lineTo(b, -3);
            g.quadraticCurveTo(b, 0, b - 4, 0);
            g.lineTo(-b + 4, 0);
            g.quadraticCurveTo(-b, 0, -b, -3);
        }
        else if (shape === 'vase') {
            g.moveTo(-a * 0.42, -h);
            g.lineTo(a * 0.42, -h);
            g.quadraticCurveTo(a * 0.22, -h * 0.93, a * 0.24, -h * 0.78);
            g.bezierCurveTo(a * 1.15, -h * 0.62, a * 1.1, -h * 0.12, a * 0.55, 0);
            g.lineTo(-a * 0.55, 0);
            g.bezierCurveTo(-a * 1.1, -h * 0.12, -a * 1.15, -h * 0.62, -a * 0.24, -h * 0.78);
            g.quadraticCurveTo(-a * 0.22, -h * 0.93, -a * 0.42, -h);
        }
        else if (shape === 'bottle') {
            const n = a * 0.38;
            g.moveTo(-n, -h);
            g.lineTo(n, -h);
            g.lineTo(n, -h * 0.68);
            g.bezierCurveTo(n, -h * 0.56, a, -h * 0.6, a, -h * 0.46);
            g.lineTo(a, -4);
            g.quadraticCurveTo(a, 0, a - 4, 0);
            g.lineTo(-a + 4, 0);
            g.quadraticCurveTo(-a, 0, -a, -4);
            g.lineTo(-a, -h * 0.46);
            g.bezierCurveTo(-a, -h * 0.6, -n, -h * 0.56, -n, -h * 0.68);
        }
        else if (shape === 'wine') {
            g.moveTo(-a, -h);
            g.lineTo(a, -h);
            g.bezierCurveTo(a, -h * 0.62, a * 0.5, -h * 0.44, a * 0.1, -h * 0.42);
            g.lineTo(a * 0.1, -h * 0.07);
            g.quadraticCurveTo(a * 0.75, -h * 0.05, a * 0.8, 0);
            g.lineTo(-a * 0.8, 0);
            g.quadraticCurveTo(-a * 0.75, -h * 0.05, -a * 0.1, -h * 0.07);
            g.lineTo(-a * 0.1, -h * 0.42);
            g.bezierCurveTo(-a * 0.5, -h * 0.44, -a, -h * 0.62, -a, -h);
        }
        else if (shape === 'jar') {
            g.moveTo(-a * 0.78, -h * 0.84);
            g.lineTo(a * 0.78, -h * 0.84);
            g.quadraticCurveTo(a, -h * 0.8, a, -h * 0.62);
            g.lineTo(a, -6);
            g.quadraticCurveTo(a, 0, a - 6, 0);
            g.lineTo(-a + 6, 0);
            g.quadraticCurveTo(-a, 0, -a, -6);
            g.lineTo(-a, -h * 0.62);
            g.quadraticCurveTo(-a, -h * 0.8, -a * 0.78, -h * 0.84);
        }
        else if (shape === 'flask') {
            const n = a * 0.3, s = Math.sqrt(a * a - n * n);
            g.moveTo(-n, -h);
            g.lineTo(n, -h);
            g.lineTo(n, -a - s);
            g.arc(0, -a, a, Math.atan2(-s, n), Math.atan2(-s, -n) + TAU);
        }
        else if (shape === 'gem') {
            g.moveTo(0, -h);
            g.lineTo(a, -h * 0.68);
            g.lineTo(a * 0.78, -h * 0.16);
            g.lineTo(0, 0);
            g.lineTo(-a * 0.78, -h * 0.16);
            g.lineTo(-a, -h * 0.68);
        }
        g.closePath();
    }
    function drawGlass(g, shape, w, h, hex) {
        g.save();
        shapePath(g, shape, w, h);
        const lg = g.createLinearGradient(-w / 2, 0, w / 2, 0);
        lg.addColorStop(0, shade(hex, -0.4, 0.97));
        lg.addColorStop(0.22, shade(hex, 0.14, 0.84));
        lg.addColorStop(0.5, shade(hex, 0, 0.74));
        lg.addColorStop(0.8, shade(hex, -0.12, 0.84));
        lg.addColorStop(1, shade(hex, -0.48, 0.97));
        g.fillStyle = lg;
        g.fill();
        g.clip();
        const vg = g.createLinearGradient(0, -h * 0.28, 0, 0);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, shade(hex, -0.35, 0.55));
        g.fillStyle = vg;
        g.fillRect(-w, -h * 0.28, w * 2, h * 0.28);
        g.fillStyle = 'rgba(255,255,255,.62)';
        rr(g, -w * 0.3, -h * 0.86, Math.max(3, w * 0.1), h * 0.6, 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.3)';
        rr(g, w * 0.15, -h * 0.78, Math.max(2, w * 0.05), h * 0.4, 1.5);
        g.fill();
        g.restore();
        shapePath(g, shape, w, h);
        g.lineWidth = 1.6;
        g.strokeStyle = shade(hex, -0.6, 0.85);
        g.stroke();
        const lip = { cup: w / 2, bottle: w * 0.19, wine: w / 2, vase: w * 0.21, flask: w * 0.15 }[shape];
        if (lip) {
            g.strokeStyle = 'rgba(255,255,255,.75)';
            g.lineWidth = 1.4;
            g.beginPath();
            g.ellipse(0, -h + 1.8, Math.max(1, lip - 1.6), Math.min(3, lip * 0.25 + 1), 0, 0, TAU);
            g.stroke();
        }
    }
    function starPath(g, x, y, r, n) { g.beginPath(); for (let i = 0; i < n * 2; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / n, rr2 = i % 2 ? r * 0.45 : r;
        g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
    } g.closePath(); }
    function sprite(gl) {
        const key = gl.shape + '|' + gl.col + '|' + gl.kind + '|' + gl.w.toFixed(1);
        let sp = spriteCache.get(key);
        if (sp)
            return sp;
        const pad = 6, w = gl.w, h = gl.h;
        const [c, g] = canvas(w + pad * 2, h + pad * 2);
        g.translate(w / 2 + pad, h + pad);
        if (gl.shape === 'gem') {
            shapePath(g, 'gem', w, h);
            const lg = g.createLinearGradient(-w / 2, -h, w / 2, 0);
            RAINBOW.forEach((c2, i) => lg.addColorStop(i / 5, c2));
            g.fillStyle = lg;
            g.fill();
            g.strokeStyle = 'rgba(40,20,70,.7)';
            g.lineWidth = 1.6;
            g.stroke();
            g.strokeStyle = 'rgba(255,255,255,.7)';
            g.lineWidth = 1.2;
            g.beginPath();
            g.moveTo(-w / 2, -h * 0.68);
            g.lineTo(w / 2, -h * 0.68);
            g.moveTo(0, -h);
            g.lineTo(-w * 0.2, -h * 0.68);
            g.lineTo(0, 0);
            g.lineTo(w * 0.2, -h * 0.68);
            g.lineTo(0, -h);
            g.stroke();
        }
        else
            drawGlass(g, gl.shape, w, h, gl.col);
        if (gl.shape === 'jar') {
            g.fillStyle = gl.kind === 'gold' ? '#c0884a' : '#8a6a4a';
            rr(g, -w * 0.32, -h, w * 0.64, h * 0.18, 3);
            g.fill();
            g.fillStyle = 'rgba(255,255,255,.25)';
            g.fillRect(-w * 0.28, -h + 2, w * 0.56, 2);
        }
        if (gl.kind === 'gold') {
            g.fillStyle = '#fff8d0';
            starPath(g, 0, -h * 0.4, 11, 5);
            g.fill();
            g.strokeStyle = '#d18a00';
            g.lineWidth = 1.5;
            g.stroke();
        }
        if (gl.kind === 'fizz') {
            g.fillStyle = '#fff1e0';
            rr(g, -w * 0.5 + 2, -h * 0.4, w - 4, h * 0.16, 2);
            g.fill();
            g.fillStyle = '#c2361d';
            g.font = `900 ${Math.round(h * 0.11)}px ${FONT}`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText('FIZZ', 0, -h * 0.32);
            g.fillStyle = '#5a3a2a';
            g.fillRect(-w * 0.13, -h - 3, w * 0.26, 5);
        }
        sp = { c, w: w + pad * 2, h: h + pad * 2, pad };
        spriteCache.set(key, sp);
        return sp;
    }
    function drawCracks(g, gl) {
        const f = 1 - gl.hp / gl.max;
        if (f <= 0.02)
            return;
        const n = Math.ceil(f * 5);
        g.strokeStyle = 'rgba(255,255,255,.85)';
        g.lineWidth = 1.3;
        for (let k = 0; k < n; k++) {
            const h0 = hash(gl.id * 7 + k), h1 = hash(gl.id * 13 + k), h2 = hash(gl.id * 29 + k);
            const x0 = (h0 - 0.5) * gl.w * 0.4, y0 = -gl.h * (0.3 + h1 * 0.4);
            const a = h2 * TAU, len = gl.h * (0.25 + f * 0.25);
            g.beginPath();
            g.moveTo(x0, y0);
            const mx = x0 + Math.cos(a) * len * 0.5 + (h1 - 0.5) * 6, my = y0 + Math.sin(a) * len * 0.5;
            g.lineTo(mx, my);
            g.lineTo(mx + Math.cos(a + 0.6) * len * 0.5, my + Math.sin(a + 0.6) * len * 0.5);
            g.stroke();
        }
    }
    function drawHammer(g, x, y, ang, scale, gold) {
        g.save();
        g.translate(x, y);
        g.rotate(ang);
        g.scale(scale, scale);
        g.save();
        g.rotate(0.65);
        g.fillStyle = '#7a4a22';
        rr(g, -4, 4, 8, 50, 4);
        g.fill();
        g.fillStyle = '#c98a4b';
        rr(g, -2.5, 4, 3, 48, 2);
        g.fill();
        g.fillStyle = gold ? '#ffd24d' : '#cfd8e6';
        rr(g, -17, -10, 34, 17, 4);
        g.fill();
        g.fillStyle = gold ? '#fff2b0' : '#ffffff';
        rr(g, -15, -8, 30, 4, 2);
        g.fill();
        g.strokeStyle = '#0b1230';
        g.lineWidth = 2.5;
        rr(g, -17, -10, 34, 17, 4);
        g.stroke();
        rr(g, -4, 7, 8, 47, 4);
        g.stroke();
        g.restore();
        g.restore();
    }
    function drawPoly(g, s, size) {
        g.save();
        g.translate(s.x, s.y);
        g.rotate(s.rot);
        g.beginPath();
        s.pts.forEach((p, i) => (i ? g.lineTo(p[0] * size, p[1] * size) : g.moveTo(p[0] * size, p[1] * size)));
        g.closePath();
        g.fillStyle = s.col;
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,.55)';
        g.lineWidth = 1;
        g.stroke();
        g.restore();
    }
    function outlineText(g, text, x, y, size, fill, stroke = '#1a0b00', lw) {
        g.font = `900 ${size}px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = lw ?? Math.max(3, size * 0.22);
        g.strokeStyle = stroke;
        g.strokeText(text, x, y);
        g.fillStyle = fill;
        g.fillText(text, x, y);
    }
    function drawBelts(g) {
        const od = st.od > 0;
        for (let r = 0; r < 3; r++) {
            const by = ROWS[r];
            g.fillStyle = od ? '#3a2240' : '#1b2246';
            rr(g, BX0 - 6, by, BX1 - BX0 + 12, 10, 5);
            g.fill();
            g.save();
            g.beginPath();
            g.rect(BX0, by, BX1 - BX0, 10);
            g.clip();
            const off = ((st.beltOff * DIR[r]) % 18 + 18) % 18;
            g.fillStyle = od ? 'rgba(255,120,90,.55)' : 'rgba(140,160,220,.35)';
            for (let x = BX0 - 18 + off; x < BX1 + 18; x += 18) {
                g.beginPath();
                g.moveTo(x, by);
                g.lineTo(x + 7, by);
                g.lineTo(x + 3, by + 10);
                g.lineTo(x - 4, by + 10);
                g.closePath();
                g.fill();
            }
            g.restore();
            g.fillStyle = 'rgba(255,255,255,.22)';
            g.fillRect(BX0, by, BX1 - BX0, 1.2);
            for (const ex of [BX0 - 2, BX1 + 2]) {
                g.fillStyle = '#7b87b6';
                g.beginPath();
                g.arc(ex, by + 6, 8, 0, TAU);
                g.fill();
                g.fillStyle = '#2b3460';
                g.beginPath();
                g.arc(ex, by + 6, 3.5, 0, TAU);
                g.fill();
                const a = (st.beltOff / 8) * DIR[r];
                g.strokeStyle = '#d6def5';
                g.lineWidth = 1.5;
                g.beginPath();
                g.moveTo(ex + Math.cos(a) * 3.5, by + 6 + Math.sin(a) * 3.5);
                g.lineTo(ex + Math.cos(a) * 7, by + 6 + Math.sin(a) * 7);
                g.stroke();
            }
            g.fillStyle = 'rgba(255,255,255,.16)';
            for (const ax of [BX0 + 60, BX1 - 60]) {
                g.beginPath();
                g.moveTo(ax + 5 * DIR[r], by + 14);
                g.lineTo(ax - 4 * DIR[r], by + 10.5);
                g.lineTo(ax - 4 * DIR[r], by + 17.5);
                g.closePath();
                g.fill();
            }
        }
    }
    function drawStation(g, i, pass) {
        const [r, sx] = STATIONS[i], by = ROWS[r], top = by - PRESS_H;
        const s = st.stations[i];
        if (pass === 0) {
            g.fillStyle = '#2f3a68';
            g.fillRect(sx - 25, top, 6, PRESS_H + 8);
            g.fillRect(sx + 19, top, 6, PRESS_H + 8);
            g.fillStyle = '#56649a';
            g.fillRect(sx - 25, top, 2, PRESS_H + 8);
            g.fillRect(sx + 19, top, 2, PRESS_H + 8);
            return;
        }
        const a = s.anim;
        const ext = a < 0.07 ? a / 0.07 : a < 0.14 ? 1 : a < 0.34 ? 1 - (a - 0.14) / 0.2 : 0;
        const idle = top + 6, low = by - s.th - 16;
        const hy = lerp(idle, low, ext);
        g.fillStyle = '#a7b2d4';
        g.fillRect(sx - 4, top, 8, hy - top);
        g.fillStyle = '#4c5a90';
        rr(g, sx - 30, top - 10, 60, 14, 5);
        g.fill();
        g.fillStyle = s.cd <= 0 ? '#7ee08a' : '#ff9a3d';
        g.beginPath();
        g.arc(sx + 22, top - 3, 3, 0, TAU);
        g.fill();
        const od = st.od > 0;
        g.fillStyle = od ? '#ffd24d' : '#cfd8e6';
        rr(g, sx - 17, hy, 34, 16, 4);
        g.fill();
        g.fillStyle = od ? '#fff2b0' : '#ffffff';
        rr(g, sx - 15, hy + 2, 30, 4, 2);
        g.fill();
        g.strokeStyle = '#0b1230';
        g.lineWidth = 2.2;
        rr(g, sx - 17, hy, 34, 16, 4);
        g.stroke();
    }
    function drawZapper(g) {
        const p = 0.5 + 0.5 * Math.sin(st.t * 6);
        const rg = g.createRadialGradient(ZAP.x, ZAP.y, 2, ZAP.x, ZAP.y, 30);
        rg.addColorStop(0, `rgba(170,230,255,${0.55 + p * 0.3})`);
        rg.addColorStop(1, 'rgba(120,200,255,0)');
        g.fillStyle = rg;
        g.fillRect(ZAP.x - 32, ZAP.y - 32, 64, 64);
        g.fillStyle = '#3a4678';
        g.fillRect(ZAP.x - 3, 96, 6, ZAP.y - 104);
        g.fillStyle = '#5d6aa0';
        g.beginPath();
        g.ellipse(ZAP.x, ZAP.y - 10, 12, 4, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#dff6ff';
        g.beginPath();
        g.arc(ZAP.x, ZAP.y, 8, 0, TAU);
        g.fill();
        g.strokeStyle = '#7fd2ff';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(ZAP.x, ZAP.y, 11 + p * 2, 0, TAU);
        g.stroke();
    }
    function drawBolt(g, b) {
        const u = b.t / b.life;
        g.save();
        g.globalCompositeOperation = 'lighter';
        for (const [lw, col] of [[7, `rgba(110,190,255,${0.35 * (1 - u)})`], [2.5, `rgba(235,250,255,${1 - u})`]]) {
            g.strokeStyle = col;
            g.lineWidth = lw;
            g.lineJoin = 'round';
            g.beginPath();
            for (let i = 0; i < b.pts.length - 1; i++) {
                const [x0, y0] = b.pts[i], [x1, y1] = b.pts[i + 1];
                if (i === 0)
                    g.moveTo(x0, y0);
                for (let k = 1; k <= 5; k++) {
                    const f = k / 5, j = (st.t * 30) | 0;
                    g.lineTo(lerp(x0, x1, f) + (k < 5 ? (hash(i * 31 + k + j) - 0.5) * 18 : 0), lerp(y0, y1, f) + (k < 5 ? (hash(i * 17 + k * 3 + j) - 0.5) * 18 : 0));
                }
            }
            g.stroke();
        }
        g.restore();
    }
    function render() {
        const g = ctx;
        g.setTransform(S, 0, 0, S, 0, 0);
        g.clearRect(0, 0, W, H);
        const sh = st.shake > 0.3 ? st.shake : 0;
        g.save();
        if (sh)
            g.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
        g.drawImage(bgC, 0, 0, W, H);
        if (st.od > 0) {
            const a = 0.1 + 0.06 * Math.sin(st.t * 14);
            const og = g.createLinearGradient(0, 96, 0, PANEL_Y);
            og.addColorStop(0, `rgba(255,70,90,${a})`);
            og.addColorStop(1, `rgba(255,160,40,${a + 0.05})`);
            g.fillStyle = og;
            g.fillRect(0, 96, W, PANEL_Y - 96);
        }
        const nCh = chutesAt(st.up.supply);
        for (let i = 0; i < CHUTES.length; i++)
            if (i < nCh || (i === nCh && st.up.supply >= CHUTES[i].need / 2))
                drawChute(g, CHUTES[i], i < nCh);
        drawBelts(g);
        if (st.up.zapper)
            drawZapper(g);
        for (let i = 0; i < st.up.auto; i++)
            drawStation(g, i, 0);
        const bk = st.binT < 0.25 ? Math.sin(st.binT * 50) * 2 : 0;
        g.fillStyle = '#1b1410';
        g.fillRect(BIN.x + 4, BIN.y, BIN.w - 8, 8);
        g.fillStyle = st.up.crusher ? '#c9d0e0' : '#6a6f80';
        for (let x = BIN.x + 6; x < BIN.x + BIN.w - 6; x += 9) {
            g.beginPath();
            g.moveTo(x + bk, BIN.y + 8);
            g.lineTo(x + 4.5 + bk, BIN.y + 1);
            g.lineTo(x + 9 + bk, BIN.y + 8);
            g.closePath();
            g.fill();
        }
        outlineText(g, st.up.crusher ? 'CRUSH' : 'BIN', BIN.x + BIN.w / 2, BIN.y + 22, 11, st.up.crusher ? '#ffe07a' : '#a0a6b8', '#1b1410', 3);
        for (const gl of st.glass) {
            if (gl.dead)
                continue;
            const sq = gl.sq;
            const sx = 1 + sq * 0.12, sy = 1 - sq * 0.12;
            if (gl.ph === 'belt') {
                g.fillStyle = 'rgba(0,0,0,.3)';
                g.beginPath();
                g.ellipse(gl.x, gl.y + 1.5, gl.w * 0.46, 3, 0, 0, TAU);
                g.fill();
            }
            if (gl.kind !== 'glass') {
                const gg = g.createRadialGradient(gl.x, gl.y - gl.h / 2, 4, gl.x, gl.y - gl.h / 2, gl.h * 0.95);
                gg.addColorStop(0, gl.kind === 'gold' ? 'rgba(255,220,90,.6)' : `rgba(255,110,60,${0.35 + 0.2 * Math.sin(st.t * 10)})`);
                gg.addColorStop(1, 'rgba(255,200,90,0)');
                g.fillStyle = gg;
                g.fillRect(gl.x - gl.h, gl.y - gl.h * 1.5, gl.h * 2, gl.h * 2);
            }
            const sp = sprite(gl);
            g.save();
            g.translate(gl.x, gl.y);
            g.rotate(clamp(gl.wob, -0.5, 0.5) + gl.rot);
            g.scale(sx, sy);
            g.drawImage(sp.c, -gl.w / 2 - sp.pad, -gl.h - sp.pad, sp.w, sp.h);
            drawCracks(g, gl);
            if (gl.flash > 0) {
                g.globalAlpha = gl.flash * 0.6;
                g.globalCompositeOperation = 'lighter';
                g.drawImage(sp.c, -gl.w / 2 - sp.pad, -gl.h - sp.pad, sp.w, sp.h);
                g.globalCompositeOperation = 'source-over';
                g.globalAlpha = 1;
            }
            g.restore();
            if (gl.kind === 'fizz') {
                const fx = gl.x + Math.sin(st.t * 30) * 1.5, fy = gl.y - gl.h - 4;
                g.fillStyle = '#ffe14d';
                starPath(g, fx, fy, 4 + Math.random() * 2, 5);
                g.fill();
            }
            if (gl.max > 1 && gl.hp < gl.max && gl.ph === 'belt') {
                const bw = Math.max(26, gl.w * 0.9);
                g.fillStyle = 'rgba(0,0,0,.55)';
                rr(g, gl.x - bw / 2, gl.y + 4, bw, 5, 2.5);
                g.fill();
                g.fillStyle = '#7ee08a';
                rr(g, gl.x - bw / 2, gl.y + 4, bw * clamp(gl.hp / gl.max, 0, 1), 5, 2.5);
                g.fill();
            }
        }
        for (let i = 0; i < st.up.auto; i++)
            drawStation(g, i, 1);
        for (const d of st.debris) {
            g.globalAlpha = clamp((d.life - d.t) / 0.3, 0, 1);
            drawPoly(g, d, d.sz);
        }
        g.globalAlpha = 1;
        for (const s of st.shards) {
            g.strokeStyle = 'rgba(200,245,255,.45)';
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(s.x, s.y);
            g.lineTo(s.x - s.vx * 0.025, s.y - s.vy * 0.025);
            g.stroke();
            drawPoly(g, s, 5);
        }
        for (const b of st.bolts)
            drawBolt(g, b);
        for (const f of st.fx) {
            const u = f.t / f.life;
            if (f.k === 'impact') {
                g.strokeStyle = `rgba(255,255,255,${1 - u})`;
                g.lineWidth = 4 * (1 - u) + 1;
                g.beginPath();
                g.arc(f.x, f.y, f.r * (0.5 + u), 0, TAU);
                g.stroke();
                if (u < 0.6) {
                    g.fillStyle = `rgba(255,255,255,${0.95 - u * 1.4})`;
                    starPath(g, f.x, f.y, f.r * 0.75 * (0.6 + u), 8);
                    g.fill();
                }
            }
            else if (f.k === 'flash') {
                g.fillStyle = `rgba(255,255,255,${0.6 * (1 - u)})`;
                g.beginPath();
                g.arc(f.x, f.y, f.r * (0.6 + u * 0.6), 0, TAU);
                g.fill();
            }
            else if (f.k === 'ring') {
                g.strokeStyle = `rgba(255,220,120,${0.7 * (1 - u)})`;
                g.lineWidth = 3;
                g.beginPath();
                g.arc(f.x, f.y, f.r * (0.4 + u * 0.6), 0, TAU);
                g.stroke();
            }
            else if (f.k === 'boom') {
                const rg = g.createRadialGradient(f.x, f.y, 2, f.x, f.y, f.r * (0.5 + u));
                rg.addColorStop(0, `rgba(255,250,200,${1 - u})`);
                rg.addColorStop(0.4, `rgba(255,150,50,${0.8 * (1 - u)})`);
                rg.addColorStop(1, 'rgba(255,60,30,0)');
                g.fillStyle = rg;
                g.beginPath();
                g.arc(f.x, f.y, f.r * (0.5 + u), 0, TAU);
                g.fill();
                g.strokeStyle = `rgba(255,230,150,${1 - u})`;
                g.lineWidth = 3;
                g.beginPath();
                g.arc(f.x, f.y, f.r * (0.3 + u * 1.1), 0, TAU);
                g.stroke();
            }
            else if (f.k === 'wave') {
                g.strokeStyle = `rgba(255,180,80,${1 - u})`;
                g.lineWidth = 6 * (1 - u) + 1;
                g.beginPath();
                g.arc(f.x, f.y, 30 + u * 520, 0, TAU);
                g.stroke();
            }
            else if (f.k === 'spark') {
                g.fillStyle = `rgba(255,215,110,${1 - u})`;
                g.beginPath();
                g.arc(f.x, f.y, 2.6 * (1 - u) + 0.8, 0, TAU);
                g.fill();
            }
            else if (f.k === 'whiff') {
                g.strokeStyle = `rgba(255,255,255,${0.5 * (1 - u)})`;
                g.lineWidth = 2;
                g.beginPath();
                g.arc(f.x, f.y, 10 + u * 14, 0, TAU);
                g.stroke();
            }
        }
        for (const h of st.hammers) {
            const ang = h.t < 0.05 ? lerp(-1.0, 0, h.t / 0.05) : h.t < 0.16 ? 0 : lerp(0, -0.5, (h.t - 0.16) / 0.14);
            g.globalAlpha = h.t < 0.16 ? 1 : 1 - (h.t - 0.16) / 0.14;
            drawHammer(g, h.x, h.y, ang, 0.9 + (h.gold ? 0.15 : 0) + splashR(st.up.splash) / 300, h.gold);
            g.globalAlpha = 1;
        }
        for (const c of st.coinsFx) {
            const u = c.t / c.dur, e = u * u;
            const x = lerp(c.sx, 30, e) + Math.sin(u * Math.PI) * c.ox, y = lerp(c.sy, 28, e) - Math.sin(u * Math.PI) * 40;
            g.fillStyle = '#ffd24d';
            g.beginPath();
            g.arc(x, y, 7, 0, TAU);
            g.fill();
            g.strokeStyle = '#a8650c';
            g.lineWidth = 2;
            g.stroke();
        }
        g.restore();
        if (st.up.overdrive) {
            const x0 = 10, w = W - 20, y = 98;
            g.fillStyle = 'rgba(0,0,0,.45)';
            rr(g, x0, y, w, 8, 4);
            g.fill();
            const f = st.od > 0 ? st.od / odDurAt(st.up.overdrive) : clamp(st.heat / heatNeed(), 0, 1);
            const hg = g.createLinearGradient(x0, 0, x0 + w, 0);
            hg.addColorStop(0, '#ffb347');
            hg.addColorStop(1, '#ff4d6d');
            g.fillStyle = hg;
            rr(g, x0, y, Math.max(8, w * f), 8, 4);
            g.fill();
            outlineText(g, st.od > 0 ? `OVERDRIVE x${T.odMul}  ${st.od.toFixed(1)}s` : 'HEAT', W / 2, y + 16, 11, st.od > 0 ? '#ffe14d' : '#ffc6a0', '#2a0a10', 3);
        }
        for (const p of st.pops) {
            const u = p.t / p.life;
            const sc = u < 0.12 ? 0.5 + (u / 0.12) * 0.7 : u < 0.22 ? 1.2 - ((u - 0.12) / 0.1) * 0.2 : 1;
            g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
            g.font = `900 ${p.size}px ${FONT}`;
            const half = g.measureText(p.text).width / 2 + 6;
            outlineText(g, p.text, clamp(p.x, half, W - half), Math.max(120, p.y - u * 34), p.size * sc, p.col);
            g.globalAlpha = 1;
        }
        if (st.combo >= 3) {
            const m = comboMult(st.combo), b = 1 + st.comboBump * 0.25;
            const cy = st.up.overdrive ? 140 : 128;
            outlineText(g, `${st.combo} COMBO${m > 1 ? '  x' + m : ''}`, W / 2, cy, 19 * b, m > 1 ? '#7ee08a' : '#ffffff', '#0b1230');
            g.fillStyle = 'rgba(0,0,0,.35)';
            rr(g, W / 2 - 46, cy + 13, 92, 4, 2);
            g.fill();
            g.fillStyle = '#7ee08a';
            rr(g, W / 2 - 46, cy + 13, 92 * clamp(st.comboT / 1.3, 0, 1), 4, 2);
            g.fill();
        }
        if (st.banner) {
            const u = st.banner.t;
            const x = u < 0.22 ? lerp(W + 240, W / 2, u / 0.22) : u < 1.3 ? W / 2 : lerp(W / 2, -260, (u - 1.3) / 0.3);
            g.save();
            g.translate(x, 318);
            g.rotate(-0.07);
            g.fillStyle = 'rgba(10,14,36,.86)';
            g.fillRect(-240, -30, 480, 60);
            g.fillStyle = st.banner.col;
            g.fillRect(-240, -30, 480, 5);
            g.fillRect(-240, 25, 480, 5);
            g.font = `900 34px ${FONT}`;
            const fs = Math.min(36, 34 * 330 / Math.max(1, g.measureText(st.banner.text).width));
            outlineText(g, st.banner.text, 0, 2, fs, st.banner.col, '#000');
            g.restore();
        }
        if (st.tut === 0 && !st.modal) {
            const t = st.glass.find((gl) => !gl.dead && gl.ph === 'belt');
            if (t) {
                const b = Math.abs(Math.sin(st.t * 4)) * 10;
                g.save();
                g.translate(t.x - 6, t.y - t.h * 0.45 + b);
                g.scale(0.85, 0.85);
                g.fillStyle = '#fff';
                g.strokeStyle = '#0b1230';
                g.lineWidth = 3.5;
                g.lineJoin = 'round';
                g.translate(-24, -4);
                g.fill(HAND);
                g.stroke(HAND);
                g.restore();
            }
            outlineText(g, 'Tap the glass before it rolls away!', W / 2, 128, 18, '#fff', '#0b1230');
        }
        if (st.melting) {
            const u = st.melting.t;
            const a = u < 0.25 ? u / 0.25 : u < 1.2 ? 1 : Math.max(0, 1 - (u - 1.2) / 0.6);
            g.fillStyle = `rgba(255,236,210,${a * 0.85})`;
            g.fillRect(0, 0, W, H);
            if (u > 0.2 && u < 1.7)
                outlineText(g, 'MELT DOWN!', W / 2, 330, 44, '#ff7a2a', '#3a0a00');
            if (u > 0.4 && u < 1.7)
                outlineText(g, `+${st.melting.gain} prism${st.melting.gain > 1 ? 's' : ''}`, W / 2, 384, 26, '#b88bff', '#1a0a3a');
        }
    }
    const HAND = new Path2D('M24 6c3 0 5 2 5 5v17l2-1c2-1 5 0 6 2l1 1c2-1 5 0 6 2 2-1 5 0 6 3l2 9c1 7-1 12-5 16l-3 3H27l-9-12c-2-3-6-7-5-10 1-2 4-2 6 0l4 4V11c0-3 0-5 1-5z');
    const $ = (id) => document.getElementById(id);
    const SV = (body) => `<svg viewBox="0 0 48 48">${body}</svg>`;
    const K = 'stroke="#0b1230" stroke-width="2.5" stroke-linejoin="round"';
    const ICON = {
        supply: SV(`<path d="M9 12h22l-3 28H12z" fill="#8fd3ff" ${K}/><path d="M13 16h3v18h-3z" fill="#fff" opacity=".7"/><circle cx="36" cy="14" r="9" fill="#7ee08a" ${K}/><path d="M36 9v10M31 14h10" stroke="#0b1230" stroke-width="3" stroke-linecap="round"/>`),
        crusher: SV(`<rect x="6" y="20" width="36" height="22" rx="3" fill="#5c4a3a" ${K}/><path d="M8 20l5-8 5 8 5-8 5 8 5-8 5 8 4-6" fill="#c9d0e0" ${K}/><path d="M6 36h36" stroke="#ffc93c" stroke-width="4"/>`),
        grade: SV(`<path d="M24 4l12 12-12 26L12 16z" fill="#9b62e8" ${K}/><path d="M12 16h24M24 4l-4 12 4 26 4-26z" stroke="#fff" stroke-width="1.5" fill="none" opacity=".7"/>`),
        lucky: SV(`<path d="M10 14h28v24a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z" fill="#ffcf40" ${K}/><rect x="14" y="8" width="20" height="7" rx="2" fill="#c0884a" ${K}/><path d="m24 18 3 6 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1z" fill="#fff8d0"/>`),
        hammer: SV(`<g transform="rotate(-35 24 24)"><rect x="21" y="16" width="6" height="29" rx="3" fill="#c98a4b" ${K}/><rect x="9" y="6" width="30" height="13" rx="4" fill="#cfd8e6" ${K}/></g>`),
        crit: SV(`<path d="m24 3 5 13 14-2-10 10 8 12-13-5-4 14-4-14-13 5 8-12L5 14l14 2z" fill="#ff5d6c" ${K}/><text x="24" y="30" font-size="12" font-weight="900" text-anchor="middle" fill="#fff">x5</text>`),
        splash: SV(`<circle cx="24" cy="24" r="18" fill="none" stroke="#ffd36b" stroke-width="3"/><circle cx="24" cy="24" r="11" fill="none" stroke="#ffd36b" stroke-width="3" opacity=".7"/><circle cx="24" cy="24" r="5" fill="#fff" ${K}/>`),
        polish: SV(`<ellipse cx="22" cy="37" rx="14" ry="6" fill="#e69a17" ${K}/><ellipse cx="22" cy="30" rx="14" ry="6" fill="#ffd24d" ${K}/><ellipse cx="22" cy="23" rx="14" ry="6" fill="#ffe27a" ${K}/><path d="m38 5 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff"/>`),
        sharp: SV(`<path d="M6 30 22 6l6 18z" fill="#9ff0ff" ${K}/><path d="m26 40 8-16 8 10z" fill="#8fd3ff" ${K}/><path d="M12 42l6-8 4 6z" fill="#cfe9ff" ${K}/>`),
        shardpow: SV(`<path d="M8 34 24 8l6 20z" fill="#9ff0ff" ${K}/><path d="m34 10-6 12h7l-5 14 12-17h-7l4-9z" fill="#ffe14d" ${K}/>`),
        fizz: SV(`<path d="M19 14h10v6l5 6v16a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V26l5-6z" fill="#ff5a3a" ${K}/><rect x="15" y="29" width="18" height="6" fill="#fff1e0"/><path d="M24 14V8l4-3" stroke="#5a3a2a" stroke-width="2.5" fill="none"/><circle cx="29" cy="5" r="3.5" fill="#ffe14d"/>`),
        chainb: SV(`<rect x="4" y="18" width="22" height="12" rx="6" fill="none" stroke="#ffd36b" stroke-width="4"/><rect x="22" y="18" width="22" height="12" rx="6" fill="none" stroke="#ffb347" stroke-width="4"/>`),
        auto: SV(`<rect x="8" y="6" width="4" height="34" fill="#56649a"/><rect x="36" y="6" width="4" height="34" fill="#56649a"/><rect x="6" y="4" width="36" height="7" rx="3" fill="#4c5a90" ${K}/><rect x="22" y="10" width="4" height="12" fill="#a7b2d4"/><rect x="13" y="21" width="22" height="10" rx="3" fill="#cfd8e6" ${K}/><path d="M4 42h40" stroke="#7b87b6" stroke-width="4"/>`),
        autospd: SV(`<circle cx="26" cy="24" r="13" fill="#a7b2d4" ${K}/><circle cx="26" cy="24" r="5" fill="#2b3460"/><path d="M4 16h8M2 24h8M4 32h8" stroke="#7ee08a" stroke-width="3" stroke-linecap="round"/>`),
        overdrive: SV(`<path d="M24 4c3 9 13 13 13 25a13 13 0 0 1-26 0c0-6 3-9 6-12 0 5 2 7 4 7-1-8 0-14 3-20z" fill="#ff5d6c" ${K}/><path d="M24 26c2 4 6 5 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10z" fill="#ffd36b"/>`),
        zapper: SV(`<path d="M28 3 10 27h11l-4 18 20-26H25z" fill="#9fdcff" ${K}/>`),
    };
    const tabEls = {}, rowEls = {};
    function buildTabs() {
        const tabs = $('tabs');
        for (const t of TABS) {
            const b = document.createElement('button');
            b.className = 'tab';
            b.innerHTML = `${t.name}<i class="dot"></i>`;
            b.addEventListener('click', () => { auInit(); st.tab = t.id; buildList(); refreshHud(); });
            tabs.appendChild(b);
            tabEls[t.id] = b;
        }
        const a = document.createElement('button');
        a.id = 'amt';
        a.textContent = 'x1';
        a.addEventListener('click', () => { st.amt = st.amt === 1 ? 10 : st.amt === 10 ? 0 : 1; a.textContent = st.amt ? 'x' + st.amt : 'MAX'; refreshHud(); });
        tabs.appendChild(a);
    }
    function buildList() {
        const list = $('list');
        list.innerHTML = '';
        for (const k in rowEls)
            delete rowEls[k];
        const tab = TABS.find((t) => t.id === st.tab);
        for (const k of tab.ks) {
            const r = document.createElement('div');
            r.className = 'row';
            r.dataset.k = k;
            r.innerHTML = `<span class="newb">NEW</span>${ICON[k]}<div class="tx"><div class="nm"></div><div class="ef"></div></div><button class="buy"></button>`;
            r.querySelector('.buy').addEventListener('click', () => buy(k));
            list.appendChild(r);
            rowEls[k] = { r, nm: r.querySelector('.nm'), ef: r.querySelector('.ef'), buy: r.querySelector('.buy') };
        }
        setTimeout(() => { if (st.tab === tab.id) {
            for (const k of tab.ks)
                delete st.newU[k];
            refreshHud();
        } }, 2500);
    }
    function plan(k) {
        const l = st.up[k], mx = upMax(k);
        if (l >= mx)
            return { n: 0, c: 0 };
        if (st.amt === 1)
            return { n: 1, c: costOf(k, l) };
        let n = 0, c = 0;
        const want = st.amt === 10 ? 10 : 999;
        while (n < want && l + n < mx) {
            const nc = costOf(k, l + n);
            if (st.amt === 0 && c + nc > st.coins && n > 0)
                break;
            c += nc;
            n++;
            if (st.amt === 0 && c > st.coins)
                break;
        }
        return { n, c };
    }
    function buy(k, quiet) {
        auInit();
        if (st.modal || st.melting || !isUnlocked(k))
            return false;
        const { n, c } = plan(k);
        if (!n || st.coins < c)
            return false;
        const before = st.up[k];
        st.coins -= c;
        st.up[k] += n;
        if (k === 'auto') {
            for (let i = before; i < st.up.auto; i++) {
                st.stations[i].cd = 0.4;
                st.stations[i].anim = 9;
            }
        }
        if (k === 'zapper' && before === 0)
            st.zapT = 0.6;
        if (k === 'supply')
            for (let i = 1; i < CHUTES.length; i++)
                if (before < CHUTES[i].need && st.up.supply >= CHUTES[i].need) {
                    banner(i === 1 ? 'SECOND CHUTE!' : 'THIRD CHUTE!', '#7ee08a');
                    sNew();
                }
        if (k === 'grade')
            banner(`${TIERS[st.up.grade].name.toUpperCase()}!`, '#c46bff');
        if (!quiet) {
            sBuy();
            const e = rowEls[k];
            if (e && e.r.isConnected) {
                e.r.classList.remove('bump');
                void e.r.offsetWidth;
                e.r.classList.add('bump');
            }
        }
        if (st.tut < 2 && k === 'supply')
            st.tut = 2;
        checkUnlocks();
        refreshHud();
        save();
        return true;
    }
    function checkUnlocks(silent) {
        let fresh = null;
        for (const k of UPK) {
            if (st.unl[k])
                continue;
            const req = UP[k].req ? UP[k].req() : true;
            if (req && st.runEarned >= unlockAt(k)) {
                st.unl[k] = 1;
                if (!silent && unlockAt(k) > 0) {
                    st.newU[k] = 1;
                    fresh = k;
                }
            }
        }
        if (fresh && !st.modal) {
            pop(W / 2, PANEL_Y - 18, `NEW: ${UP[fresh].name}`, '#7ee08a', 17, true);
            sNew();
        }
    }
    function setHtml(el, h) { if (el._h !== h) {
        el._h = h;
        el.innerHTML = h;
    } }
    function setCls(e, c) { if (e.cls !== c) {
        e.cls = c;
        e.r.className = c;
    } }
    let coinBumpT = 0;
    function bumpCoin() { coinBumpT = 0.15; }
    function refreshHud() {
        checkUnlocks();
        $('coins').textContent = fmt(st.coins);
        $('cps').textContent = st.rate >= 0.05 ? `+${fmt(st.rate)}/s` : '';
        const G = goalAt(st.goal), [cur, need] = G.f();
        if (cur >= need && !st.melting) {
            const rew = Math.max(G.r, Math.round(st.rate * T.goalSec));
            if (rew > 0)
                addCoins(rew, 'goal');
            st.goal++;
            sGoal();
            pop(W / 2, 112, rew > 0 ? `Goal done! +${fmt(rew)}` : 'Goal done!', '#ffe14d', 18, true);
            if (rew > 0)
                for (let k = 0; k < 5; k++)
                    coinFly(W / 2 + R(-60, 60), 80);
            const ge = $('goal');
            ge.classList.remove('done');
            void ge.offsetWidth;
            ge.classList.add('done');
            refreshHud();
            return;
        }
        const rew = Math.max(G.r, Math.round(st.rate * T.goalSec));
        $('goalText').textContent = G.t;
        $('goalProg').textContent = need > 1 ? `${fmt(Math.min(cur, need))}/${fmt(need)}` : '';
        $('goalRew').innerHTML = rew > 0 ? `+${fmt(rew)}<i class="coin s"></i>` : '';
        $('goalBar').style.width = `${clamp(cur / need, 0, 1) * 100}%`;
        const gain = prismGain(), ready = meltReady();
        $('meltBtn').classList.toggle('on', ready && !st.melting);
        $('coinPill').classList.toggle('tight', ready && !st.melting);
        $('meltGain').textContent = '+' + gain;
        $('prismPill').classList.toggle('on', st.prismsTotal > 0 || ready);
        $('prisms').textContent = fmt(st.prisms);
        for (const t of TABS) {
            const any = t.ks.some((k) => isUnlocked(k));
            tabEls[t.id].classList.toggle('on', st.tab === t.id);
            tabEls[t.id].classList.toggle('lock', !any);
            tabEls[t.id].classList.toggle('new', t.ks.some((k) => st.newU[k]) && st.tab !== t.id);
        }
        const tab = TABS.find((t) => t.id === st.tab);
        let hintK = null;
        if (st.tut === 1 && st.coins >= costOf('supply', 0) && st.tab === 'belt')
            hintK = 'supply';
        for (const k of tab.ks) {
            const e = rowEls[k];
            if (!e)
                continue;
            const u = UP[k], l = st.up[k], mx = upMax(k);
            if (!isUnlocked(k)) {
                setCls(e, 'row lock');
                setHtml(e.nm, u.name);
                e.ef.textContent = u.req && !u.req() ? 'Needs the one above first' : 'Unlocks soon';
                setHtml(e.buy, `Earn<br>${fmt(unlockAt(k))}`);
                continue;
            }
            const { n, c } = plan(k);
            const max = l >= mx;
            setCls(e, 'row' + (max ? ' max' : st.coins < c || !n ? ' no' : '') + (st.newU[k] ? ' new' : '') + (hintK === k ? ' hint' : ''));
            setHtml(e.nm, `${u.name}<i>Lv ${l}</i>`);
            e.ef.textContent = max ? u.ef(l) : `${u.ef(l)} → ${u.ef(Math.min(mx, l + Math.max(1, n)))}`;
            setHtml(e.buy, max ? 'MAX' : `<i class="coin s"></i>${fmt(c)}${n > 1 ? `<small>x${n}</small>` : ''}`);
        }
        const hand = $('hand');
        if (hintK && rowEls[hintK] && !st.modal) {
            const r = rowEls[hintK].buy.getBoundingClientRect(), a = app.getBoundingClientRect();
            hand.style.display = 'block';
            hand.style.left = ((r.left - a.left) / viewScale + 26) + 'px';
            hand.style.top = ((r.top - a.top) / viewScale - 44) + 'px';
        }
        else
            hand.style.display = 'none';
    }
    function openModal(html, kind) {
        const m = $('modal');
        m.innerHTML = `<div class="card">${html}</div>`;
        m.classList.add('on');
        st.modal = kind;
        return m.firstChild;
    }
    function closeModal() { $('modal').classList.remove('on'); $('modal').innerHTML = ''; st.modal = null; refreshHud(); }
    function showMelt() {
        auInit();
        if (st.modal || st.melting || !meltReady())
            return;
        const gain = prismGain(), now = prestigeMult(), next = now * (1 + T.prismPer * (st.prismsTotal + gain)) / (1 + T.prismPer * st.prismsTotal);
        const card = openModal(`<h2>Melt Down?</h2><p>Melt the whole belt back into sand and start over, stronger.</p>
    <p class="big">+${gain} <i class="prism s"></i> prism${gain > 1 ? 's' : ''}</p>
    <p>All coins x${fmtMult(now)} → x${fmtMult(next)} forever, and prisms buy perks.</p>
    <div class="cols"><div class="lose"><b>RESETS</b>Coins<br>Upgrades<br>Glass grade</div><div class="keep"><b>KEEPS</b>Prisms and perks<br>Goals<br>Best chain</div></div>
    <button class="btn ghost" id="noBtn">Not yet</button><button class="btn hot" id="meltGo">Melt!</button>`, 'melt');
        card.querySelector('#noBtn').addEventListener('click', closeModal);
        card.querySelector('#meltGo').addEventListener('click', doMelt);
    }
    function showShop() {
        auInit();
        if (st.modal || st.melting)
            return;
        const card = openModal(`<h2>Prism Perks</h2><p><i class="prism s"></i> <b id="shopP">${st.prisms}</b> to spend. Every prism you ever earned: +${Math.round(T.prismPer * 100)}% coins (now x${fmtMult(prestigeMult())}).</p>
    <div class="perks" id="perks"></div><button class="btn ghost" id="closeBtn">Close</button>`, 'shop');
        const box = card.querySelector('#perks');
        const draw = () => {
            box.innerHTML = '';
            card.querySelector('#shopP').textContent = st.prisms;
            for (const p of PERKS) {
                const own = p.rep ? 0 : perk(p.id), lv = st.perks[p.id] || 0, cost = perkCost(p);
                const d = document.createElement('div');
                d.className = 'perk' + (own ? ' own' : st.prisms < cost ? ' no' : '');
                d.innerHTML = `<div class="pt"><div class="pn">${p.name}${p.rep && lv ? ' Lv ' + lv : ''}</div><div class="pd">${p.d}</div></div><button>${own ? 'OWNED' : `${cost}<i class="prism s"></i>`}</button>`;
                d.querySelector('button').addEventListener('click', () => {
                    if (own)
                        return;
                    if (st.prisms < cost)
                        return;
                    st.prisms -= cost;
                    st.perks[p.id] = p.rep ? lv + 1 : 1;
                    sBuy();
                    if (p.id === 'start' && st.runEarned === 0) {
                        st.up.supply = Math.max(st.up.supply, 3);
                        st.up.crusher = Math.max(st.up.crusher, 1);
                        st.up.auto = Math.max(st.up.auto, 1);
                        st.unl.crusher = 1;
                        st.unl.auto = 1;
                    }
                    if (p.id === 'blue')
                        checkUnlocks();
                    save();
                    draw();
                    refreshHud();
                });
                box.appendChild(d);
            }
        };
        draw();
        card.querySelector('#closeBtn').addEventListener('click', () => { closeModal(); buildList(); refreshHud(); });
    }
    function showOffline(away, coins) {
        const h = Math.floor(away / 3600), m = Math.floor((away % 3600) / 60);
        const full = perk('shift');
        const card = openModal(`<h2>Welcome back!</h2><p>Your belt kept running for ${h ? h + 'h ' : ''}${m}m${full ? '' : ' at half speed'}.</p>
    <p class="big">+${fmt(coins)} <i class="coin s"></i></p>
    <button class="btn" id="okBtn">Collect</button>`, 'offline');
        card.querySelector('#okBtn').addEventListener('click', () => { auInit(); for (let k = 0; k < 6; k++)
            coinFly(W / 2 + R(-40, 40), 420); closeModal(); });
    }
    const AU = { ctx: null, out: null, noise: null, last: {} };
    function auInit() {
        if (AU.ctx) {
            if (AU.ctx.state === 'suspended')
                AU.ctx.resume();
            return;
        }
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C)
            return;
        try {
            AU.ctx = new C();
        }
        catch (e) {
            return;
        }
        const c = AU.ctx;
        AU.out = c.createGain();
        AU.out.gain.value = st.mute ? 0 : 0.65;
        const comp = c.createDynamicsCompressor();
        AU.out.connect(comp);
        comp.connect(c.destination);
        const len = (c.sampleRate * 0.6) | 0, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < len; i++)
            d[i] = Math.random() * 2 - 1;
        AU.noise = b;
    }
    function env(gn, t0, a, peak, dec) { gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(peak, t0 + a); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec); }
    function noise(t0, dur, type, freq, q, peak) {
        const c = AU.ctx, s = c.createBufferSource();
        s.buffer = AU.noise;
        const f = c.createBiquadFilter();
        f.type = type;
        f.frequency.value = freq;
        f.Q.value = q;
        const gn = c.createGain();
        env(gn, t0, 0.003, peak, dur);
        s.connect(f);
        f.connect(gn);
        gn.connect(AU.out);
        s.start(t0, Math.random() * 0.3);
        s.stop(t0 + dur + 0.05);
    }
    function tone(t0, freq, dur, type, peak, freqEnd) {
        const c = AU.ctx, o = c.createOscillator();
        o.type = type;
        o.frequency.setValueAtTime(freq, t0);
        if (freqEnd)
            o.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
        const gn = c.createGain();
        env(gn, t0, 0.004, peak, dur);
        o.connect(gn);
        gn.connect(AU.out);
        o.start(t0);
        o.stop(t0 + dur + 0.05);
    }
    function gate(name, gap) { if (!AU.ctx || st.mute || AU.ctx.state !== 'running')
        return null; const t = AU.ctx.currentTime; if (t - (AU.last[name] || 0) < gap)
        return null; AU.last[name] = t; return t; }
    function sShatter(tier, pitch) {
        const t = gate('shatter', 0.03);
        if (t === null)
            return;
        noise(t, 0.2, 'highpass', 2400 - tier * 200, 0.7, 0.4);
        noise(t, 0.08, 'bandpass', 6500, 1.4, 0.28);
        for (let i = 0; i < 4; i++)
            tone(t + Math.random() * 0.07, (2300 + Math.random() * 4200) * pitch / (1 + tier * 0.12), 0.1 + Math.random() * 0.25, 'triangle', 0.045);
    }
    function sThud(v) { const t = gate('thud', 0.02); if (t === null)
        return; tone(t, 170, 0.09, 'sine', 0.3 * v, 55); noise(t, 0.04, 'lowpass', 700, 0.7, 0.15 * v); }
    function sKnock() { const t = gate('knock', 0.03); if (t === null)
        return; tone(t, 1800 + Math.random() * 600, 0.06, 'triangle', 0.06); noise(t, 0.03, 'bandpass', 4000, 2, 0.12); }
    function sClink() { const t = gate('clink', 0.06); if (t === null)
        return; tone(t, 2600 + Math.random() * 900, 0.08, 'sine', 0.03); }
    const PENTA = [0, 2, 4, 7, 9];
    function sChain(n) { const t = gate('chain', 0.045); if (t === null)
        return; const k = Math.min(n - 3, 24); const semi = PENTA[k % 5] + 12 * Math.floor(k / 5); tone(t, 523 * Math.pow(2, semi / 12), 0.16, 'triangle', 0.09); }
    function sSlam() { const t = gate('slam', 0.04); if (t === null)
        return; tone(t, 120, 0.12, 'square', 0.08, 50); noise(t, 0.05, 'lowpass', 900, 0.8, 0.2); }
    function sZap() { const t = gate('zap', 0.1); if (t === null)
        return; noise(t, 0.18, 'bandpass', 5200, 3, 0.25); tone(t, 1400, 0.16, 'sawtooth', 0.05, 300); }
    function sBoom() { const t = gate('boom', 0.06); if (t === null)
        return; noise(t, 0.45, 'lowpass', 500, 0.7, 0.6); tone(t, 140, 0.4, 'sine', 0.4, 40); }
    function sCrunch(v = 1) { const t = gate('crunch', 0.08); if (t === null)
        return; noise(t, 0.12, 'bandpass', 1200, 1.2, 0.18 * v); }
    function sCrit() { const t = gate('crit', 0.05); if (t === null)
        return; tone(t, 1760, 0.12, 'square', 0.06); tone(t + 0.04, 2637, 0.18, 'triangle', 0.08); }
    function sOD() { const t = gate('od', 0.3); if (t === null)
        return; [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(t + i * 0.05, f, 0.26, 'sawtooth', 0.05)); }
    function sGold() { const t = gate('gold', 0.2); if (t === null)
        return; [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone(t + i * 0.05, f, 0.3, 'triangle', 0.08)); }
    function sBuy() { const t = gate('buy', 0.04); if (t === null)
        return; tone(t, 880, 0.08, 'triangle', 0.12); tone(t + 0.07, 1320, 0.14, 'triangle', 0.12); }
    function sNew() { const t = gate('new', 0.3); if (t === null)
        return; [659, 880, 1175].forEach((f, i) => tone(t + i * 0.08, f, 0.2, 'triangle', 0.09)); }
    function sGoal() { const t = gate('goal', 0.2); if (t === null)
        return; tone(t, 988, 0.14, 'triangle', 0.1); tone(t + 0.1, 1480, 0.3, 'triangle', 0.1); }
    function sMelt() { const t = gate('melt', 0.5); if (t === null)
        return; noise(t, 1.2, 'lowpass', 800, 0.5, 0.5); tone(t, 600, 1.1, 'sawtooth', 0.08, 60); [1319, 1568, 2093, 2637].forEach((f, i) => tone(t + 0.6 + i * 0.08, f, 0.5, 'sine', 0.06)); }
    let noSave = false;
    function save() {
        if (noSave)
            return;
        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, coins: st.coins, runEarned: st.runEarned, totalEarned: st.totalEarned, prisms: st.prisms, prismsTotal: st.prismsTotal,
                melts: st.melts, perks: st.perks, up: st.up, unl: st.unl, goal: st.goal, stats: st.stats, rate: st.rate, autoRate: st.autoRate,
                seen: Date.now(), tut: st.tut, mute: st.mute, tab: st.tab }));
        }
        catch (e) { }
    }
    function load() {
        let sv = null;
        try {
            sv = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
        }
        catch (e) {
            sv = null;
        }
        if (!sv || sv.v !== 1)
            return null;
        const num = (v) => (isFinite(+v) ? +v : 0);
        st.coins = num(sv.coins);
        st.runEarned = num(sv.runEarned);
        st.totalEarned = num(sv.totalEarned);
        st.prisms = num(sv.prisms) | 0;
        st.prismsTotal = num(sv.prismsTotal) | 0;
        st.melts = num(sv.melts) | 0;
        st.perks = sv.perks && typeof sv.perks === 'object' ? sv.perks : {};
        if (st.perks.fore) {
            delete st.perks.fore;
            st.prisms += 5;
        }
        for (const k of UPK)
            st.up[k] = clamp(num(sv.up?.[k]) | 0, 0, upMax(k));
        st.unl = sv.unl && typeof sv.unl === 'object' ? sv.unl : {};
        st.goal = num(sv.goal) | 0;
        if (sv.stats)
            for (const k in st.stats)
                st.stats[k] = num(sv.stats[k]);
        st.rate = num(sv.rate);
        st.autoRate = num(sv.autoRate);
        st.tut = num(sv.tut) | 0;
        st.mute = !!sv.mute;
        st.tab = TABS.some((t) => t.id === sv.tab) ? sv.tab : 'belt';
        return sv;
    }
    function settleAway(since) {
        const capH = perk('shift') ? 8 : T.awayCap;
        const away = clamp((Date.now() - since) / 1000, 0, capH * 3600);
        if (away < 1)
            return;
        const coins = Math.round(idleRate() * away * (perk('shift') ? 1 : T.away));
        if (coins > 0)
            addCoins(coins, 'away');
        save();
        refreshHud();
        if (away >= 45 && coins > 0) {
            if (st.modal === 'offline')
                closeModal();
            if (!st.modal)
                showOffline(away, coins);
        }
    }
    function toLocal(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)]; }
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); touched = true; const [x, y] = toLocal(e); onTap(x, y); });
    $('meltBtn').addEventListener('click', showMelt);
    $('prismPill').addEventListener('click', showShop);
    $('mute').addEventListener('click', () => {
        st.mute = !st.mute;
        $('mute').innerHTML = st.mute ? '&#128263;' : '&#128266;';
        auInit();
        if (AU.out)
            AU.out.gain.value = st.mute ? 0 : 0.65;
        save();
    });
    let hiddenAt = 0, last = performance.now();
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            hiddenAt = Date.now();
            save();
        }
        else if (hiddenAt) {
            const t = hiddenAt;
            hiddenAt = 0;
            settleAway(t);
            last = performance.now();
        }
    });
    window.addEventListener('pagehide', save);
    window.addEventListener('resize', resize);
    buildTabs();
    resize();
    const saved = load();
    checkUnlocks(true);
    buildList();
    $('mute').innerHTML = st.mute ? '&#128263;' : '&#128266;';
    if (saved && saved.seen)
        settleAway(saved.seen);
    refreshHud();
    function frame(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        update(dt);
        render();
        if (coinBumpT > 0) {
            coinBumpT -= dt;
            $('coinPill').style.transform = `scale(${1 + coinBumpT * 0.6})`;
        }
        else
            $('coinPill').style.transform = '';
        requestAnimationFrame(frame);
    }
    if (!MANUAL)
        requestAnimationFrame(frame);
    window.GAME = {
        get st() { return st; },
        tick(ms) { const n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++)
            update(Math.min(ms, 1000 / 60) / 1000); render(); },
        step(sec) { update(sec); }, render,
        stopSaving() { noSave = true; },
        settleAway, hideFor(sec) { hiddenAt = Date.now() - sec * 1000; },
        tap: onTap, buy, T, idleRate, maxOnBelt, spawnGap, UP, UPK, TABS, PERKS, CHUTES, prismGain, meltReady, doMelt, showMelt, showShop, closeModal, save, comboMult, goalAt, costOf, upMax, isUnlocked, plan,
        ROWS, STATIONS, BIN,
        cheat: {
            coins(n) { st.coins += n; refreshHud(); },
            earn(n) { addCoins(n, 'goal'); refreshHud(); },
            up(k, l) { st.up[k] = l; st.unl[k] = 1; buildList(); refreshHud(); },
            spawn(kind, row, x, tier) { const g = makeGlass(kind, tier); g.row = row; g.x = x; g.y = ROWS[row]; g.ph = 'belt'; g.chute = -1; st.glass.push(g); return g; },
            perk(id) { st.perks[id] = 1; },
            od() { st.up.overdrive = Math.max(1, st.up.overdrive); startOD(); },
        },
    };
})();
