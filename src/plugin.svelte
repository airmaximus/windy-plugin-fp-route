<section class="plugin__content fpr">
    <div class="plugin__title plugin__title--chevron-back" on:click={() => bcast.emit('rqstOpen', 'menu')}>
        {title}
    </div>
    {#if !V}
        <p class="fpr-vide">{T.vide}</p>
    {:else}
        <div class="fpr-tete">
            <div class="fpr-vol">{V.cs || ''}{V.ty ? ' · ' + V.ty : ''}</div>
            <div class="fpr-od"><b>{V.d[0]}</b> → <b>{V.a[0]}</b>{#if V.fl} <span class="fpr-fl">FL{pad3(V.fl)}</span>{/if}</div>
            <div class="fpr-heures">{T.dep} {hz(P[0].t)} · {T.arr} {hz(P[P.length - 1].t)} · {Math.round(total)} NM</div>
        </div>

        <svg class="fpr-profil" viewBox="0 0 300 96" on:click={clicProfil}>
            <rect x="0" y="0" width="300" height="96" rx="8" class="fpr-fond" />
            <polyline points={profil} class="fpr-ligne" />
            {#if ici}
                <line x1={ici.x} x2={ici.x} y1="6" y2="86" class="fpr-ici" />
                <circle cx={ici.x} cy={ici.y} r="4" class="fpr-point" />
            {/if}
            <text x="6" y="14" class="fpr-txt">{altTxt(altMax)}</text>
            <text x="6" y="92" class="fpr-txt">{V.d[0]}</text>
            <text x="294" y="92" class="fpr-txt" text-anchor="end">{V.a[0]}</text>
        </svg>
        {#if ici}
            <div class="fpr-etat">{hz(ici.t)} · {altTxt(ici.alt)} · {T.niveau} {niveauTxt(niveau)}</div>
        {/if}

        <div class="fpr-boutons">
            <span class="button size-s" class:fpr-on={suivre} on:click={basculerSuivre}>{T.suivre}</span>
            <span class="button size-s" on:click={croisiere}>{T.croisiere}</span>
            <span class="button size-s" on:click={() => allerA(P[0].t)}>{T.depart}</span>
            <span class="button size-s" on:click={() => allerA(Date.now())}>{T.maintenant}</span>
            <span class="button size-s" on:click={cadrer}>{T.cadrer}</span>
        </div>

        <table class="fpr-liste">
            <tbody>
                {#each P as p, i}
                    <tr class:fpr-sel={i === sel} on:click={() => choisir(i)}>
                        <td class="fpr-n">{p.n}</td>
                        <td class="fpr-a">{altTxt(p.alt)}</td>
                        <td class="fpr-t">{hz(p.t)}</td>
                    </tr>
                {/each}
            </tbody>
        </table>
        <p class="fpr-note">{T.note}</p>
    {/if}
</section>

<script lang="ts">
    import bcast from '@windy/broadcast';
    import { map } from '@windy/map';
    import store from '@windy/store';
    import { setUrl } from '@windy/location';
    import { onDestroy } from 'svelte';
    import config from './pluginConfig';

    const { name, title } = config;
    const CLE = 'fpRouteDernier';
    const FR = /^fr/i.test(navigator.language || '');
    const T = FR
        ? { vide: 'Aucun plan de vol : ouvre ce plugin depuis le bouton Windy de Flight Planner (MaxWind).', dep: 'Départ', arr: 'Arrivée', niveau: 'couche', suivre: 'Niveau de l’avion', croisiere: 'Niveau de croisière', depart: 'Heure de départ', maintenant: 'Maintenant', cadrer: 'Toute la route', note: 'Altitudes prévues par SimBrief. Bouge la frise : l’avion avance sur la route et la couche suit son altitude. Prévisions : Windy.com.' }
        : { vide: 'No flight plan: open this plugin from the Windy button of Flight Planner (MaxWind).', dep: 'Departure', arr: 'Arrival', niveau: 'layer', suivre: 'Aircraft level', croisiere: 'Cruise level', depart: 'Departure time', maintenant: 'Now', cadrer: 'Whole route', note: 'Planned altitudes from SimBrief. Move the timeline: the aircraft moves along the route and the layer follows its altitude. Forecasts: Windy.com.' };

    type Pt = { n: string; la: number; lo: number; alt: number; dist: number; t: number };
    type Vol = { v: number; cs?: string; ty?: string; d: [string, number, number]; a: [string, number, number]; fl?: number; td?: number; ta?: number; r: [number, number, string, number?, number?][] };

    let V: Vol | null = null;
    let P: Pt[] = [];
    let total = 0;
    let sel = -1;
    let suivre = true;
    let profil = '';
    let ici: { x: number; y: number; t: number; alt: number } | null = null;
    let couches: L.Layer[] = [];
    let etiquettes: { m: L.Marker; p: Pt; prio: number }[] = [];
    let avion: L.Marker | null = null;
    let altMax = 1;
    let niveau: string = (store.get('level') as string) || 'surface';
    const surNiveau = (l: string) => (niveau = l);

    const pad3 = (n: number) => ('00' + Math.round(n)).slice(-3);
    const hz = (ms: number) => { const d = new Date(ms); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2) + 'Z'; };
    const altTxt = (ft: number) => (ft >= 6000 ? 'FL' + pad3(ft / 100) : Math.round(ft / 100) * 100 + ' ft');
    const niveauTxt = (l: string) => (l === 'surface' ? (FR ? 'surface' : 'surface') : /h$/.test(l) ? l.replace('h', ' hPa') : l);
    const esc = (s: string) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

    function decoder(d: string): Vol | null {
        try {
            const b = d.replace(/-/g, '+').replace(/_/g, '/');
            const bin = atob(b + '==='.slice((b.length + 3) % 4));
            const octets = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
            const o = JSON.parse(new TextDecoder().decode(octets));
            if (!o || !Array.isArray(o.r) || o.r.length < 2 || !Array.isArray(o.d) || !Array.isArray(o.a)) return null;
            return o as Vol;
        } catch (e) {
            return null;
        }
    }
    function nm(a: Pt | { la: number; lo: number }, b: { la: number; lo: number }) {
        const r = Math.PI / 180, dla = (b.la - a.la) * r, dlo = (b.lo - a.lo) * r;
        const h = Math.sin(dla / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(dlo / 2) ** 2;
        return 3440.065 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    }
    function preparer(o: Vol) {
        const pts: Pt[] = [];
        let d = 0;
        o.r.forEach((q, i) => {
            const la = +q[0], lo = +q[1];
            if (!isFinite(la) || !isFinite(lo)) return;
            const p: Pt = { n: String(q[2] || '').slice(0, 8), la, lo, alt: isFinite(+(q[3] as number)) ? Math.max(0, +(q[3] as number)) : 0, dist: 0, t: q[4] != null && isFinite(+q[4]) ? -1 - +q[4] : 0 };
            if (pts.length) d += nm(pts[pts.length - 1], p);
            p.dist = d;
            pts.push(p);
        });
        total = d || 1;
        const td = (o.td || 0) * 1000 || Date.now(), ta = (o.ta || 0) * 1000 > td ? (o.ta as number) * 1000 : td + (total / 450) * 3600000;
        /* heures SimBrief (temps depuis le départ) si toutes sont données et croissantes, sinon au prorata de la distance */
        const sb = pts.length > 2 && pts.slice(1, -1).every(p => p.t < 0) && pts.slice(1, -1).every((p, i, l) => !i || -1 - p.t >= -1 - l[i - 1].t);
        pts.forEach((p, i) => {
            if (sb && i > 0 && i < pts.length - 1) p.t = td + (-1 - p.t) * 1000;
            else if (i === pts.length - 1 && sb) p.t = Math.max(ta, pts[i - 1].t);
            else p.t = td + ((ta - td) * p.dist) / total;
        });
        /* altitudes absentes (ancien Flight Planner) : profil simple montée, croisière, descente */
        if (o.fl && pts.every(p => !p.alt)) {
            const c = o.fl * 100;
            pts.forEach(p => (p.alt = Math.min(c, Math.min(p.dist, total - p.dist) * 330)));
        }
        altMax = Math.max(1000, ...pts.map(p => p.alt));
        P = pts;
    }
    const X = (dist: number) => 6 + (288 * dist) / total;
    const Y = (alt: number) => 80 - (64 * alt) / altMax;

    /* hPa de l'atmosphère type, puis le niveau Windy le plus proche */
    function niveauPour(ft: number): string {
        if (ft < 1500) return 'surface';
        const hpa = 1013.25 * Math.pow(1 - 2.25577e-5 * ft * 0.3048, 5.25588);
        const permis = ((store.getAllowed('level') as string[]) || []).filter(l => /^\d+h$/.test(l));
        let mieux = 'surface', ecart = Infinity;
        permis.forEach(l => { const e = Math.abs(parseInt(l, 10) - hpa); if (e < ecart) { ecart = e; mieux = l; } });
        return mieux;
    }
    function poserNiveau(ft: number) { try { store.set('level', niveauPour(ft)); } catch (e) {} }

    function etat(t: number) {
        if (!P.length) return null;
        if (t <= P[0].t) return { la: P[0].la, lo: P[0].lo, alt: P[0].alt, dist: 0, cap: 0 };
        for (let i = 1; i < P.length; i++) {
            if (t <= P[i].t) {
                const a = P[i - 1], b = P[i], k = (t - a.t) / (b.t - a.t || 1);
                const cap = (Math.atan2((b.lo - a.lo) * Math.cos((a.la * Math.PI) / 180), b.la - a.la) * 180) / Math.PI;
                return { la: a.la + (b.la - a.la) * k, lo: a.lo + (b.lo - a.lo) * k, alt: a.alt + (b.alt - a.alt) * k, dist: a.dist + (b.dist - a.dist) * k, cap };
            }
        }
        const z = P[P.length - 1];
        return { la: z.la, lo: z.lo, alt: z.alt, dist: total, cap: 0 };
    }
    function majTemps(ts: number) {
        const e = etat(ts);
        if (!e) return;
        ici = { x: X(e.dist), y: Y(e.alt), t: ts, alt: e.alt };
        if (avion) {
            avion.setLatLng([e.la, e.lo]);
            const s = avion.getElement() && (avion.getElement() as HTMLElement).querySelector('svg') as SVGElement | null;
            if (s) s.style.transform = 'rotate(' + Math.round(e.cap) + 'deg)';
        }
        if (suivre) poserNiveau(e.alt);
    }
    const surTemps = (ts: number) => majTemps(ts);

    function effacer() {
        couches.forEach(c => { try { map.removeLayer(c); } catch (e) {} });
        couches = []; etiquettes = []; avion = null;
    }
    function declutter() {
        const vus: { x: number; y: number }[] = [];
        etiquettes.slice().sort((a, b) => b.prio - a.prio).forEach(e => {
            const el = e.m.getElement() as HTMLElement | undefined;
            if (!el) return;
            const pt = map.latLngToContainerPoint([e.p.la, e.p.lo]);
            const libre = vus.every(v => Math.abs(v.x - pt.x) > 70 || Math.abs(v.y - pt.y) > 26);
            el.style.display = libre ? '' : 'none';
            if (libre) vus.push(pt);
        });
    }
    function dessiner() {
        effacer();
        if (!V) return;
        const ligne = new L.Polyline(P.map(p => [p.la, p.lo]) as any, { color: '#e11d74', weight: 3, opacity: 0.95, interactive: false }).addTo(map);
        couches.push(ligne);
        P.forEach((p, i) => {
            const bout = i === 0 || i === P.length - 1;
            const toc = /^(TOC|T\/C|TOD|T\/D)$/.test(p.n);
            const icone = L.divIcon({
                className: 'fpr-pt' + (bout ? ' fpr-apt' : '') + (toc ? ' fpr-toc' : ''),
                html: '<i></i><span><b>' + esc(p.n) + '</b>' + (bout ? '' : '<em>' + esc(altTxt(p.alt)) + '</em>') + '</span>',
                iconSize: [10, 10],
                iconAnchor: [5, 5],
            });
            const m = new L.Marker([p.la, p.lo], { icon: icone, keyboard: false }).addTo(map);
            m.on('click', () => choisir(i));
            couches.push(m);
            etiquettes.push({ m, p, prio: bout ? 3 : toc ? 2 : 1 });
        });
        avion = new L.Marker([P[0].la, P[0].lo], {
            icon: L.divIcon({ className: 'fpr-avion', html: '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 2c.8 0 1.3.9 1.3 2v5.2l8.2 4.6v2l-8.2-2.4v4.8l2.3 1.7V22L12 21l-3.6 1v-2.1l2.3-1.7v-4.8l-8.2 2.4v-2l8.2-4.6V4c0-1.1.5-2 1.3-2z"/></svg>', iconSize: [26, 26], iconAnchor: [13, 13] }),
            interactive: false,
        }).addTo(map);
        couches.push(avion);
        profil = P.map(p => X(p.dist).toFixed(1) + ',' + Y(p.alt).toFixed(1)).join(' ');
        setTimeout(declutter, 60);
    }
    function cadrer() {
        if (!P.length) return;
        try { map.fitBounds(L.latLngBounds(P.map(p => [p.la, p.lo]) as any), { padding: [40, 40] } as any); } catch (e) {}
        setTimeout(declutter, 400);
    }
    function allerA(t: number) { try { store.set('timestamp', Math.round(t)); } catch (e) {} majTemps(t); }
    function choisir(i: number) {
        sel = i;
        const p = P[i];
        try { map.panTo([p.la, p.lo]); } catch (e) {}
        allerA(p.t);
        poserNiveau(p.alt);
    }
    function croisiere() { suivre = false; poserNiveau((V && V.fl ? V.fl * 100 : altMax)); }
    function basculerSuivre() { suivre = !suivre; if (suivre) majTemps(store.get('timestamp') as number); }
    function clicProfil(ev: MouseEvent) {
        const r = (ev.currentTarget as SVGElement).getBoundingClientRect();
        const d = (((ev.clientX - r.left) / r.width) * 300 - 6) / 288 * total;
        let i = 1; while (i < P.length - 1 && P[i].dist < d) i++;
        const a = P[i - 1], b = P[i], k = Math.max(0, Math.min(1, (d - a.dist) / (b.dist - a.dist || 1)));
        allerA(a.t + (b.t - a.t) * k);
    }

    export const onopen = (params?: { d?: string }) => {
        let o: Vol | null = null, d = params && params.d;
        if (d) { o = decoder(d); if (o) { try { localStorage.setItem(CLE, d); } catch (e) {} } }
        if (!o) { try { d = localStorage.getItem(CLE) || ''; o = d ? decoder(d) : null; } catch (e) { o = null; } }
        V = o;
        if (!V) return;
        preparer(V);
        dessiner();
        cadrer();
        if (d) { try { setUrl(name, { d }); } catch (e) {} }
        const now = Date.now();
        /* comme efbX : l'heure du vol (le départ s'il est à venir, sinon maintenant), la couche à l'altitude de l'avion */
        allerA(P[0].t > now ? P[0].t : Math.min(now, P[P.length - 1].t));
    };

    store.on('timestamp', surTemps);
    store.on('level', surNiveau);
    map.on('zoomend', declutter);
    map.on('moveend', declutter);

    onDestroy(() => {
        store.off('timestamp', surTemps);
        store.off('level', surNiveau);
        map.off('zoomend', declutter);
        map.off('moveend', declutter);
        effacer();
    });
</script>

<style lang="less">
    .fpr { font-size: 13px; }
    .fpr-vide { line-height: 1.6; }
    .fpr-tete { margin: 6px 0 10px; }
    .fpr-vol { font-size: 12px; opacity: 0.75; letter-spacing: 0.5px; }
    .fpr-od { font-size: 18px; margin: 2px 0; }
    .fpr-fl { font-size: 12px; padding: 2px 6px; border-radius: 5px; background: #e11d74; color: #fff; margin-left: 6px; vertical-align: middle; }
    .fpr-heures { font-size: 12px; opacity: 0.8; }
    .fpr-profil { width: 100%; height: auto; display: block; cursor: crosshair; margin-bottom: 4px; }
    .fpr-profil .fpr-fond { fill: rgba(255, 255, 255, 0.06); }
    .fpr-profil .fpr-ligne { fill: none; stroke: #e11d74; stroke-width: 2; stroke-linejoin: round; }
    .fpr-profil .fpr-ici { stroke: rgba(255, 255, 255, 0.6); stroke-dasharray: 3 3; }
    .fpr-profil .fpr-point { fill: #fff; stroke: #e11d74; stroke-width: 2; }
    .fpr-profil .fpr-txt { fill: rgba(255, 255, 255, 0.7); font-size: 9px; }
    .fpr-etat { font-size: 12px; margin-bottom: 8px; opacity: 0.9; }
    .fpr-boutons { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
    .fpr-boutons .fpr-on { background: #e11d74; color: #fff; }
    .fpr-liste { width: 100%; border-collapse: collapse; font-size: 12px; }
    .fpr-liste tr { cursor: pointer; border-bottom: 1px solid rgba(255, 255, 255, 0.08); }
    .fpr-liste tr:hover, .fpr-liste tr.fpr-sel { background: rgba(225, 29, 116, 0.25); }
    .fpr-liste td { padding: 4px 4px; }
    .fpr-n { font-weight: bold; }
    .fpr-a, .fpr-t { text-align: right; font-variant-numeric: tabular-nums; }
    .fpr-note { font-size: 11px; opacity: 0.65; line-height: 1.5; margin-top: 10px; }
    :global(.fpr-pt) { overflow: visible; }
    :global(.fpr-pt i) { display: block; width: 8px; height: 8px; margin: 1px; border-radius: 50%; background: #e11d74; border: 1px solid #fff; box-sizing: border-box; }
    :global(.fpr-pt.fpr-toc i) { background: #fff; border-color: #e11d74; }
    :global(.fpr-pt.fpr-apt i) { width: 10px; height: 10px; margin: 0; background: #fff; border: 2px solid #e11d74; }
    :global(.fpr-pt span) { position: absolute; left: 12px; top: -4px; white-space: nowrap; padding: 1px 5px; border-radius: 4px; background: rgba(15, 23, 42, 0.85); color: #fff; font: 600 10px/1.35 Inter, Arial, sans-serif; pointer-events: none; }
    :global(.fpr-pt span em) { font-style: normal; color: #f9a8d4; margin-left: 5px; }
    :global(.fpr-avion svg) { fill: #fff; stroke: #e11d74; stroke-width: 1.2; filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.6)); transform-origin: 50% 50%; }
</style>
