import { FilesetResolver, FaceLandmarker } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0";

window.currentLang = "ar";
window.listeUtilisateurs = [];
window.cinemaTimer = null;
window.isCinemaMode = false;
window.originalSpeed = 1.0;
window.isSlowingDown = false;
window.framesBaillement = 0;
window.currentFocusLevel = 100;
window.state = { nom: "Invité", matricule: "", coins: 0, hearts: 3, unlockedSkins: ['none'], skin: 'none', startTime: 0 };
window.settings = { blink: 0.5, dist: 20 };
window.lecons = [];
window.phrases = [];
window.idx = 0;
window.isReading = false;
window.isPaused = false;
window.isSequenceMode = false;
window.isCoachMode = false;
window.faceLandmarker = null;
window.webcamRunning = false;
window.camActiveUser = false;
window.totalBlinks = 0;
window.attentionPauses = 0;
window.wasBlinking = false;
window.distractionBuffer = 0;
window.audioPlayer = new Audio();
window.timerKaraoke = null;
window.isAutoCalibrating = false;
window.autoCalibData = { head: [], eyes: [] };
window.recognition = null;
window.isVoiceActive = false;
window.hasSmiled = false;
window.isCalibratedThisSession = false;
window.blinkBuffer = [];
window.distBufferHistory = [];
window.SMOOTHING_FACTOR = 5;
window.comboCount = 0;
window.lastDistractionTime = Date.now();
window.currentXP = parseInt(localStorage.getItem('lunoo_xp')) || 0;
window.sessionHeatmap = {};
window.isDrawing = false;
window.currentLessonIdEditing = null;
window.isPaintActive = false;
window.isPaintingReading = false;
window.isRulerFixed = false;

window.detecterInversion = (cible, prononce) => {
    let c = cible.toLowerCase().replace(/[^a-zàâçéèêëîïôûùüÿñæœ\-]/g, '');
    let p = prononce.toLowerCase().replace(/[^a-zàâçéèêëîïôûùüÿñæœ\-]/g, '');
    if (c === p || c.length !== p.length) return false;
    let diffCount = 0; let lettresC = []; let lettresP = [];
    for (let i = 0; i < c.length; i++) {
        if (c[i] !== p[i]) {
            diffCount++; lettresC.push(c[i]); lettresP.push(p[i]);
        }
    }
    if (diffCount === 2 && lettresC[0] === lettresP[1] && lettresC[1] === lettresP[0]) return true;
    return false;
};

window.calculerSimilitude = (s1, s2) => {
    let longer = s1; let shorter = s2;
    if (s1.length < s2.length) { longer = s2; shorter = s1; }
    let longerLength = longer.length;
    if (longerLength == 0) return 100.0;
    let costs = new Array();
    for (let i = 0; i <= longer.length; i++) {
        let lastValue = i;
        for (let j = 0; j <= shorter.length; j++) {
            if (i == 0) { costs[j] = j; }
            else {
                if (j > 0) {
                    let newValue = costs[j - 1];
                    if (longer.charAt(i - 1) != shorter.charAt(j - 1)) newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
                    costs[j - 1] = lastValue; lastValue = newValue;
                }
            }
        }
        if (i > 0) costs[shorter.length] = lastValue;
    }
    return ((longerLength - costs[shorter.length]) / parseFloat(longerLength)) * 100.0;
};

window.showMsg = (txt, color) => { const el = document.getElementById('login-msg'); if (el) { el.innerText = txt; el.style.color = color; } };
window.updateXPBar = () => { let progress = window.currentXP % 100; const fill = document.getElementById('xp-fill'); if (fill) fill.style.width = progress + "%"; };
window.updateHud = () => {
    let hearts = document.getElementById('hud-hearts');
    if (hearts) hearts.innerText = "❤️".repeat(window.state.hearts) + "🖤".repeat(Math.max(0, 3 - window.state.hearts));
    let coins = document.getElementById('hud-coins');
    if (coins) coins.innerText = window.state.coins;
};

window.renderShop = () => {
    const items = [{ id: 'none', icon: '🐱', price: 0, l: 'Normal' }, { id: 'glasses', icon: '🤓', price: 30, l: 'Intello' }, { id: 'robot', icon: '🤖', price: 80, l: 'Robot' }, { id: 'pirate', icon: '🏴‍☠️', price: 120, l: 'Pirate' }];
    let g = document.getElementById('shop-items'); if (!g) return; g.innerHTML = "";
    document.getElementById('shop-coins-display').innerText = window.state.coins;
    items.forEach(i => {
        let d = document.createElement('div');
        d.className = `shop-item ${window.state.unlockedSkins.includes(i.id) ? 'owned' : ''} ${window.state.skin === i.id ? 'selected' : ''}`;
        d.style.cssText = "padding:15px; border:2px solid #eee; border-radius:12px; cursor:pointer; min-width:90px;";
        d.innerHTML = `<div style="font-size:35px">${i.icon}</div><div>${i.l}</div><div style="color:var(--gold)">${i.price} 💰</div>`;
        d.onclick = () => {
            if (window.state.unlockedSkins.includes(i.id)) {
                window.state.skin = i.id; window.renderShop(); window.updateMascotSVG();
            } else if (window.state.coins >= i.price) {
                window.state.coins -= i.price; window.state.unlockedSkins.push(i.id); window.state.skin = i.id;
                window.renderShop(); window.updateHud(); window.updateMascotSVG();
            }
        };
        g.appendChild(d);
    });
};

window.updateMascotSVG = () => {
    const svgs = ['mascot-accessory', 'preview-mascot-accessory'];
    svgs.forEach(id => {
        let acc = document.getElementById(id); if (!acc) return; acc.innerHTML = "";
        if (window.state.skin === 'glasses') acc.innerHTML = '<rect x="25" y="40" width="20" height="10" stroke="black" fill="none" stroke-width="2"/><rect x="55" y="40" width="20" height="10" stroke="black" fill="none" stroke-width="2"/><line x1="45" y1="45" x2="55" y2="45" stroke="black" stroke-width="2"/>';
        if (window.state.skin === 'robot') acc.innerHTML = '<rect x="40" y="20" width="20" height="10" fill="gray"/><circle cx="50" cy="15" r="3" fill="red"/>';
        if (window.state.skin === 'pirate') acc.innerHTML = '<path d="M20 30 Q50 10 80 30 L80 20 L20 20 Z" fill="black"/><circle cx="65" cy="45" r="13" fill="black"/>';
    });
};

window.animateMascot = (blinkScore, smileScore, browScore) => {
    document.querySelectorAll('#lid-left, #lid-right').forEach(l => l.style.height = (blinkScore * 12) + "px");
    const mouth = document.querySelector('#mascot-body path[fill="#fdcb6e"]');
    if (mouth) {
        if (smileScore > 0) mouth.setAttribute("d", "M40 60 Q50 70 60 60");
        else if (browScore > 0) mouth.setAttribute("d", "M40 65 Q50 55 60 65");
        else mouth.setAttribute("d", "M45 55 L55 55 L50 65 Z");
    }
};

window.loadSettings = () => {
    const sb = localStorage.getItem('lunoo_blink'); const sd = localStorage.getItem('lunoo_dist');
    if (sb) {
        window.settings.blink = parseFloat(sb) / 100;
        if (document.getElementById('slider-seuil')) {
            document.getElementById('slider-seuil').value = sb;
            document.getElementById('seuil-display').innerText = sb + "%";
            document.getElementById('threshold-marker').style.left = sb + "%";
        }
    }
    if (sd) {
        window.settings.dist = parseInt(sd);
        if (document.getElementById('slider-distraction')) {
            document.getElementById('slider-distraction').value = sd;
            document.getElementById('dist-display').innerText = sd;
        }
    }
};

window.makeElementDraggable = (elmnt) => {
    if (!elmnt) return;
    var pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
    var header = elmnt.querySelector('.drag-handle');
    if (header) {
        header.onmousedown = (e) => {
            e = e || window.event; e.preventDefault();
            pos3 = e.clientX; pos4 = e.clientY;
            document.onmouseup = () => { document.onmouseup = null; document.onmousemove = null; };
            document.onmousemove = (e) => {
                e = e || window.event; e.preventDefault();
                pos1 = pos3 - e.clientX; pos2 = pos4 - e.clientY;
                pos3 = e.clientX; pos4 = e.clientY;
                elmnt.style.top = (elmnt.offsetTop - pos2) + "px";
                elmnt.style.left = (elmnt.offsetLeft - pos1) + "px";
            };
        };
    }
};

window.updateSeuil = (v) => { window.settings.blink = v / 100; document.getElementById('seuil-display').innerText = v + "%"; document.getElementById('threshold-marker').style.left = v + "%"; };
window.updateDistraction = (v) => { window.settings.dist = parseInt(v); document.getElementById('dist-display').innerText = v; };
window.updateSpeed = (v) => { document.getElementById('val-vitesse').innerText = v; window.audioPlayer.playbackRate = v; };
window.updateSize = (v) => {
    document.getElementById('val-taille').innerText = v;
    document.getElementById('zone-lecture').style.fontSize = v + 'px';
    const regle = document.getElementById('focus-line');
    if (regle) regle.style.height = (v * 2.6) + 'px';
};
window.updateLetterSpacing = (v) => {
    const affichage = document.getElementById('val-spacing'); if (affichage) affichage.innerText = v;
    const zone = document.getElementById('zone-lecture');
    if (zone) {
        zone.style.wordSpacing = v + "px";
        zone.querySelectorAll('.mot-cliquable').forEach(m => { m.style.marginLeft = (4 + (parseInt(v) / 2)) + "px"; });
    }
};

window.toggleLanguage = () => {
    window.currentLang = (window.currentLang === 'ar') ? 'fr' : 'ar';
    const btn = document.getElementById('btn-lang');
    if (btn) {
        if (window.currentLang === 'fr') {
            btn.innerText = "FR"; btn.style.background = "#0984e3";
            document.documentElement.dir = "ltr";
            document.getElementById('zone-lecture').style.direction = "ltr";
            document.getElementById('zone-lecture').style.textAlign = "left";
        } else {
            btn.innerText = "AR"; btn.style.background = "#e84393";
            document.documentElement.dir = "rtl";
            document.getElementById('zone-lecture').style.direction = "rtl";
            document.getElementById('zone-lecture').style.textAlign = "center";
        }
    }
    window.changerLecon();
};

window.toggleTunnel = () => { document.body.classList.toggle('tunnel-active'); document.getElementById('btn-tunnel').classList.toggle('active'); };
window.toggleColors = () => { document.body.classList.toggle('colors-active'); document.getElementById('btn-colors').classList.toggle('active'); };
window.cycleTheme = () => {
    if (document.body.classList.contains('dark-mode')) { document.body.classList.remove('dark-mode'); document.body.classList.add('sepia-mode'); }
    else if (document.body.classList.contains('sepia-mode')) { document.body.classList.remove('sepia-mode'); }
    else { document.body.classList.add('dark-mode'); }
};
window.toggleFont = () => {
    document.body.classList.toggle('dys-spaced');
    document.body.style.fontFamily = document.body.style.fontFamily.includes('OpenDyslexic') ? "'Amiri', serif" : "'OpenDyslexic', sans-serif";
};

window.toggleImmersive = () => {
    window.isCinemaMode = !window.isCinemaMode;
    const btnExit = document.getElementById('btn-exit-immersive');
    if (window.isCinemaMode) {
        document.documentElement.requestFullscreen().catch(() => {});
        document.body.classList.add('immersive-active', 'cinema-mode');
        if (btnExit) {
            btnExit.style.cssText = "display:block; position:fixed; top:20px; right:20px; z-index:99999; font-size:24px; background:var(--error); color:white; border:none; border-radius:50%; width:50px; height:50px; cursor:pointer;";
        }
    } else {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        document.body.classList.remove('immersive-active', 'cinema-mode', 'ui-visible');
        if (btnExit) btnExit.style.display = 'none';
    }
};

window.toggleFocusLine = () => {
    const line = document.getElementById('focus-line');
    const btn = document.getElementById('btn-focus');
    if (line.style.display === 'none' || !line.style.display) {
        line.style.display = 'block';
        btn.classList.add('active');
        window.updateSize(document.getElementById('slider-taille').value);
        const zoneLecture = document.getElementById('zone-lecture');
        if (zoneLecture) {
            const rect = zoneLecture.getBoundingClientRect();
            line.style.left = rect.left + "px";
            line.style.width = rect.width + "px";
        }
    } else {
        line.style.display = 'none';
        btn.classList.remove('active');
    }
};

window.isSyllabicMode = false;
window.formaterSyllabes = (motBrut) => {
    let syllabes = [];
    let cleanMot = motBrut.trim();
    if (!cleanMot) return "";
    if (window.currentLang === 'ar') {
        const regexLettre = /([^\u064B-\u065F\s][\u064B-\u065F]*)/g;
        let blocs = cleanMot.match(regexLettre);
        if (blocs) {
            let syllabeEnCours = "";
            for (let i = 0; i < blocs.length; i++) {
                let bloc = blocs[i];
                if (syllabeEnCours === "") { syllabeEnCours = bloc; continue; }
                let aUnSukun = bloc.includes('\u0652');
                let baseChar = bloc.replace(/[\u064B-\u065F]/g, '').trim();
                let nApasDeVoyelle = !(/[\u064B-\u0651\u0653-\u065F]/.test(bloc));
                let estLettreMadd = (['ا', 'و', 'ي', 'ى', 'آ'].includes(baseChar) && nApasDeVoyelle);
                if (aUnSukun || estLettreMadd) { syllabeEnCours += bloc; }
                else { syllabes.push(syllabeEnCours); syllabeEnCours = bloc; }
            }
            if (syllabeEnCours !== "") syllabes.push(syllabeEnCours);
        } else { syllabes = [cleanMot]; }
    } else {
        let regexFR = /([^aeiouyéèêëàâîïôûùüœæ]*[aeiouyéèêëàâîïôûùüœæ]+(?:[^aeiouyéèêëàâîïôûùüœæ](?![aeiouyéèêëàâîïôûùüœæ]))?)/gi;
        let match = cleanMot.match(regexFR);
        syllabes = match ? match : [cleanMot];
    }
    let htmlResult = "";
    syllabes.forEach((syl, index) => {
        let colorClass = index % 2 === 0 ? "syllabe-0" : "syllabe-1";
        htmlResult += `<span class="${colorClass}">${syl}</span>`;
        if (index < syllabes.length - 1) htmlResult += `<span class="syllabe-sep">/</span>`;
    });
    return htmlResult;
};

window.toggleSyllabic = () => {
    window.isSyllabicMode = !window.isSyllabicMode;
    const btn = document.getElementById('btn-syllabic');
    if (window.isSyllabicMode) {
        btn.classList.add('active');
        document.body.classList.add('syllabic-active');
        document.getElementById('status').innerText = "✂️ Mode Syllabes Activé";
        document.querySelectorAll('.mot-cliquable').forEach(motSpan => {
            if (!motSpan.dataset.htmlOriginal) motSpan.dataset.htmlOriginal = motSpan.innerHTML;
            let texteBrut = motSpan.innerText.replace(/[🛑⏱️]/g, '');
            motSpan.innerHTML = window.formaterSyllabes(texteBrut);
        });
    } else {
        btn.classList.remove('active');
        document.body.classList.remove('syllabic-active');
        document.getElementById('status').innerText = "Prêt";
        document.querySelectorAll('.mot-cliquable').forEach(motSpan => {
            if (motSpan.dataset.htmlOriginal) motSpan.innerHTML = motSpan.dataset.htmlOriginal;
        });
    }
};

window.togglePaintMode = () => {
    window.isPaintActive = !window.isPaintActive;
    const btn = document.getElementById('btn-paint');
    if (window.isPaintActive) {
        document.body.classList.add('paint-active');
        if (btn) btn.classList.add('active');
        window.stopAudio(true);
        if (document.getElementById('status')) document.getElementById('status').innerText = "🖌️ Mode Étiquette : Clique ou glisse pour cacher des mots !";
    } else {
        document.body.classList.remove('paint-active');
        if (btn) btn.classList.remove('active');
        document.querySelectorAll('.mot-cliquable.masked').forEach(mot => mot.classList.remove('masked'));
        if (document.getElementById('status')) document.getElementById('status').innerText = "Prêt";
    }
};

window.loadIA = async () => {
    try {
        if (!FilesetResolver) return;
        const fr = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm");
        window.faceLandmarker = await FaceLandmarker.createFromOptions(fr, {
            baseOptions: { modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`, delegate: "GPU" },
            outputFaceBlendshapes: true, runningMode: "VIDEO", numFaces: 1
        });
        console.log("IA Loaded");
        if (window.updateXPBar) window.updateXPBar();
    } catch (e) { console.log("IA Error:", e); }
};

window.startCam = (vEl, isCalib) => {
    window.webcamRunning = true;
    navigator.mediaDevices.getUserMedia({ video: true }).then((st) => {
        vEl.srcObject = st;
        if (isCalib) window.calibStream = st;
        vEl.play();
        vEl.addEventListener("loadeddata", () => {
            const loop = async () => {
                if (!window.faceLandmarker) { requestAnimationFrame(loop); return; }
                if (isCalib) { if (document.getElementById('calibration-modal').style.display === 'none') return; }
                else { if (!window.webcamRunning) return; }
                try {
                    const res = window.faceLandmarker.detectForVideo(vEl, performance.now());
                    let distracted = false; let tropPres = false;
                    if (res.faceBlendshapes.length > 0 && res.faceLandmarks.length > 0) {
                        if (!isCalib && document.getElementById('cam-status')) document.getElementById('cam-status').className = "status-dot active";
                        const lm = res.faceLandmarks[0];
                        const cats = res.faceBlendshapes[0].categories;
                        let rawScore = (cats.find(c => c.categoryName === 'eyeBlinkLeft').score + cats.find(c => c.categoryName === 'eyeBlinkRight').score) / 2;
                        window.blinkBuffer.push(rawScore);
                        if (window.blinkBuffer.length > window.SMOOTHING_FACTOR) window.blinkBuffer.shift();
                        let smoothScore = window.blinkBuffer.reduce((a, b) => a + b) / window.blinkBuffer.length;
                        const nose = lm[1]; const leftCheek = lm[234]; const rightCheek = lm[454];
                        const mid = (leftCheek.x + rightCheek.x) / 2;
                        const faceWidth = Math.abs(rightCheek.x - leftCheek.x);
                        let rawDistVal = Math.min(100, (Math.abs(nose.x - mid) / faceWidth) * 300);
                        window.distBufferHistory.push(rawDistVal);
                        if (window.distBufferHistory.length > window.SMOOTHING_FACTOR) window.distBufferHistory.shift();
                        let smoothDistVal = window.distBufferHistory.reduce((a, b) => a + b) / window.distBufferHistory.length;
                        const distYeux = Math.sqrt(Math.pow(lm[263].x - lm[33].x, 2) + Math.pow(lm[263].y - lm[33].y, 2));
                        if (distYeux > 0.22) tropPres = true;
                        const levreHaut = lm[13]; const levreBas = lm[14];
                        if (Math.abs(levreBas.y - levreHaut.y) > 0.05) window.framesBaillement++;
                        else window.framesBaillement = Math.max(0, window.framesBaillement - 1);
                        let isSmiling = ((((lm[0].y + lm[17].y) / 2) - ((lm[61].y + lm[291].y) / 2)) > 0.02);
                        let isFrowning = (((Math.abs(lm[66].y - lm[159].y) + Math.abs(lm[296].y - lm[386].y)) / 2) < 0.025);
                        const alerteDist = document.getElementById('alerte-distance');
                        if (!isCalib) {
                            if (tropPres) { document.body.classList.add('flou-myopie'); if (alerteDist) alerteDist.style.display = 'block'; }
                            else if (document.body.classList.contains('flou-myopie')) { document.body.classList.remove('flou-myopie'); if (alerteDist) alerteDist.style.display = 'none'; }
                            if (window.framesBaillement > 40) {
                                const alerteF = document.getElementById('alerte-fatigue');
                                if (alerteF) { alerteF.style.display = 'block'; setTimeout(() => { alerteF.style.display = 'none'; window.framesBaillement = 0; }, 4000); }
                            }
                            const badgeRalenti = document.getElementById('smart-slow-badge');
                            if (isFrowning && !tropPres && !window.isSlowingDown && window.isReading && !window.isPaused) {
                                window.isSlowingDown = true;
                                if (window.audioPlayer.playbackRate >= 1.0) window.originalSpeed = parseFloat(document.getElementById('slider-vitesse').value);
                                window.audioPlayer.playbackRate = Math.max(0.7, window.originalSpeed - 0.2);
                                if (badgeRalenti) badgeRalenti.style.display = 'block';
                                window.animateMascot(smoothScore, 0, 1);
                            } else if (!isFrowning && window.isSlowingDown) {
                                window.isSlowingDown = false;
                                window.audioPlayer.playbackRate = window.originalSpeed;
                                if (badgeRalenti) badgeRalenti.style.display = 'none';
                            }
                        }
                        if (smoothDistVal > window.settings.dist) {
                            distracted = true;
                            if (!isFrowning && !isCalib) window.animateMascot(smoothScore, 0, 1);
                        } else {
                            if (!distracted && !tropPres && window.isReading && !window.isPaused) {
                                let timeSinceD = (Date.now() - window.lastDistractionTime) / 1000;
                                if (timeSinceD > 10) {
                                    window.comboCount = Math.min(5, Math.floor(timeSinceD / 10));
                                    let bdg = document.getElementById('combo-badge'); if (bdg) bdg.style.display = 'block';
                                    let cVal = document.getElementById('combo-val'); if (cVal) cVal.innerText = window.comboCount;
                                    if (!isFrowning) window.animateMascot(smoothScore, isSmiling ? 1 : 0.5, 0);
                                    if (isSmiling && !window.hasSmiled) { if (typeof confetti !== "undefined") confetti({ particleCount: 30, spread: 50 }); window.hasSmiled = true; }
                                }
                            } else {
                                let bdg = document.getElementById('combo-badge'); if (bdg) bdg.style.display = 'none';
                                if (!isFrowning && !window.isSlowingDown) window.animateMascot(smoothScore, 0, 0);
                            }
                        }
                        if (isCalib) {
                            if (document.getElementById('blink-fill')) document.getElementById('blink-fill').style.width = Math.round(smoothScore * 100) + "%";
                            if (document.getElementById('dist-fill')) document.getElementById('dist-fill').style.width = smoothDistVal + "%";
                            if (window.isAutoCalibrating) { window.autoCalibData.eyes.push(smoothScore); window.autoCalibData.head.push(smoothDistVal); }
                        } else {
                            if (smoothScore > window.settings.blink && !window.wasBlinking) {
                                if (window.isReading) { window.totalBlinks++; if (document.getElementById('kpi-blinks')) document.getElementById('kpi-blinks').innerText = window.totalBlinks; }
                                window.wasBlinking = true;
                            } else if (smoothScore <= window.settings.blink) { window.wasBlinking = false; }
                        }
                        if (!isCalib && window.isReading && window.camActiveUser && !tropPres) {
                            if (distracted) {
                                window.distractionBuffer++;
                                if (window.distractionBuffer > 20 && !window.isPaused) {
                                    window.isPaused = true; window.audioPlayer.pause(); speechSynthesis.pause();
                                    document.body.classList.add('attention-lost');
                                    let hudBox = document.getElementById('hud-ia-box'); if (hudBox) hudBox.classList.add('distraction-hud-alert');
                                    let st = document.getElementById('status'); if (st) st.innerText = "⚠️ Regarde l'écran !";
                                    window.attentionPauses++;
                                    if (document.getElementById('kpi-distraction')) document.getElementById('kpi-distraction').innerText = window.attentionPauses;
                                    window.lastDistractionTime = Date.now(); window.comboCount = 0;
                                    let bdg = document.getElementById('combo-badge'); if (bdg) bdg.style.display = 'none';
                                }
                            } else {
                                if (window.distractionBuffer > 0) window.distractionBuffer -= 2;
                                if (window.isPaused && window.distractionBuffer <= 0) {
                                    window.distractionBuffer = 0; window.isPaused = false;
                                    document.body.classList.remove('attention-lost');
                                    let hudBox = document.getElementById('hud-ia-box'); if (hudBox) hudBox.classList.remove('distraction-hud-alert');
                                    let st = document.getElementById('status'); if (st) st.innerText = "Lecture...";
                                    window.audioPlayer.play(); speechSynthesis.resume(); window.lastDistractionTime = Date.now();
                                }
                            }
                        }
                    } else {
                        if (!isCalib && document.getElementById('cam-status')) document.getElementById('cam-status').className = "status-dot distracted";
                    }
                } catch (e) {}
                requestAnimationFrame(loop);
            };
            loop();
        });
    }).catch(() => { window.webcamRunning = false; alert("Erreur Caméra: Vérifiez les permissions."); });
};

window.startAutoCalibration = () => {
    if (!window.webcamRunning) { alert("Activez la caméra d'abord !"); return; }
    window.isAutoCalibrating = true; window.autoCalibData = { head: [], eyes: [] };
    document.getElementById('auto-calib-overlay').style.display = 'flex';
    let count = 3; document.getElementById('auto-calib-text').innerText = "Analyse en cours... " + count;
    let timer = setInterval(() => {
        count--;
        if (count > 0) document.getElementById('auto-calib-text').innerText = "Analyse en cours... " + count;
        else { clearInterval(timer); window.finishAutoCalibration(); }
    }, 1000);
};

window.finishAutoCalibration = () => {
    window.isAutoCalibrating = false; document.getElementById('auto-calib-overlay').style.display = 'none';
    if (window.autoCalibData.head.length > 0) {
        let idealDist = Math.max(10, Math.min(50, Math.ceil(Math.max(...window.autoCalibData.head) * 1.5) + 5));
        window.updateDistraction(idealDist); document.getElementById('slider-distraction').value = idealDist;
    }
    if (window.autoCalibData.eyes.length > 0) {
        let idealBlink = Math.max(30, Math.min(80, Math.round((window.autoCalibData.eyes.reduce((a, b) => a + b, 0) / window.autoCalibData.eyes.length + 0.35) * 100)));
        window.updateSeuil(idealBlink); document.getElementById('slider-seuil').value = idealBlink;
    }
    alert("✅ Calibration terminée !");
};

window.toggleCam = () => {
    const b = document.getElementById('btn-cam');
    const statusDot = document.getElementById('cam-status');
    if (!window.camActiveUser) {
        if (typeof window.lancerCalibrationMagique === "function") window.lancerCalibrationMagique();
        b.classList.add('active'); window.camActiveUser = true;
        if (statusDot) statusDot.className = "status-dot active";
        if (!window.webcamRunning) window.startCam(document.getElementById('webcam'), false);
        document.getElementById('status').innerText = "👁️ IA et Caméra Activées";
    } else {
        b.classList.remove('active'); window.camActiveUser = false; window.webcamRunning = false;
        let v = document.getElementById('webcam');
        if (v && v.srcObject) { v.srcObject.getTracks().forEach(t => t.stop()); v.srcObject = null; }
        if (statusDot) statusDot.className = "status-dot";
        document.body.classList.remove('attention-lost');
        let hudBox = document.getElementById('hud-ia-box'); if (hudBox) hudBox.classList.remove('distraction-hud-alert');
        document.getElementById('status').innerText = "❌ IA Désactivée";
        document.getElementById('calibration-magique').style.display = 'none';
    }
};

window.simulerKaraoke = (span, dur, isFallback = false) => {
    clearInterval(window.timerKaraoke);
    try {
        let mots = Array.from(span.querySelectorAll('.mot-cliquable'));
        if (mots.length === 0) return;
        if (!dur || dur <= 0 || !isFinite(dur)) { dur = mots.length * 0.4; isFallback = true; }
        let tempsParMot = (dur * 1000) / mots.length;
        let startTime = Date.now(); let lastIndex = -1;
        window.timerKaraoke = setInterval(() => {
            if (window.isPaused || (!isFallback && window.audioPlayer.paused && !window.isReading)) { startTime += 50; return; }
            let elapsed = isFallback ? (Date.now() - startTime) : (window.audioPlayer.currentTime * 1000);
            let indexMotActuel = Math.floor(elapsed / tempsParMot);
            if (indexMotActuel !== lastIndex && indexMotActuel < mots.length) {
                lastIndex = indexMotActuel;
                mots.forEach((m, i) => {
                    if (i === indexMotActuel) {
                        m.classList.add('highlight-mot');
                        if (window.isSyllabicMode) m.classList.add('loupe-active');
                        const r = m.getBoundingClientRect();
                        let tailleTexte = parseInt(document.getElementById('slider-taille').value) || 40;
                        let decalageBas = tailleTexte * 0.90;
                        document.documentElement.style.setProperty('--spot-x', (r.left + r.width / 2) + 'px');
                        document.documentElement.style.setProperty('--spot-y', (r.top + r.height / 2 + decalageBas) + 'px');
                        const line = document.getElementById('focus-line');
                        if (line && line.style.display === 'block') {
                            let offsetH = line.offsetHeight || 30;
                            line.style.top = (r.top + (r.height / 2) - (offsetH / 2) + decalageBas) + "px";
                        }
                    } else {
                        m.classList.remove('highlight-mot');
                        m.classList.remove('loupe-active');
                    }
                });
            }
        }, 50);
    } catch (e) { console.log(e); }
};

window.enrichirTypographie = (mot) => {
    let html = mot;
    if (html.startsWith("ال")) html = html.replace("ال", "<span class='article-defini'>ال</span>");
    html = html.replace(/([\u064B-\u0650\u0652])/g, "<span class='voyelle-courte'>$1</span>");
    html = html.replace(/(\u0651)/g, "<span class='shadda'>$1</span>");
    return html;
};

window.stopAudio = (reset) => {
    try {
        window.audioPlayer.pause();
        speechSynthesis.cancel();
        clearInterval(window.timerKaraoke);
        window.isReading = false; window.isPaused = false; window.isSequenceMode = false; window.isCoachMode = false;
        if (typeof window.recognition !== 'undefined' && window.recognition !== null) { try { window.recognition.stop(); } catch (e) {} }
        document.querySelectorAll('.voice-listening').forEach(el => el.classList.remove('voice-listening', 'active'));
        document.querySelectorAll('.highlight-mot').forEach(e => e.classList.remove('highlight-mot'));
        if (reset) {
            window.idx = 0;
            document.querySelectorAll('.phrase.active').forEach(e => e.classList.remove('active'));
            if (document.getElementById('status')) document.getElementById('status').innerText = "Prêt";
        } else {
            if (document.getElementById('status')) document.getElementById('status').innerText = "Pause";
        }
    } catch (e) { console.log("Erreur stopAudio:", e); }
};

window.changerLecon = () => {
    try {
        window.stopAudio(true);
        window.sessionHeatmap = {}; window.totalBlinks = 0; window.attentionPauses = 0;
        window.distractionBuffer = 0; window.framesBaillement = 0; window.comboCount = 0;
        if (window.state) window.state.startTime = Date.now();
        if (document.getElementById('kpi-blinks')) document.getElementById('kpi-blinks').innerText = "0";
        if (document.getElementById('kpi-distraction')) document.getElementById('kpi-distraction').innerText = "0";
        const btnDet = document.getElementById('btn-detective');
        if (btnDet) btnDet.classList.remove('active');
        let i = document.getElementById('choix-lecon').value;
        if (!window.lecons || !window.lecons[i]) return;
        let l = window.lecons[i];

        let zone = document.getElementById('zone-lecture');
        let imgContainer = document.getElementById('lesson-image-container');
        let imgEl = document.getElementById('lesson-img');
        if (l.imageUrl && l.imageUrl.includes("http")) {
            let finalUrl = l.imageUrl.includes("file/d/") ? "https://lh3.googleusercontent.com/d/" + l.imageUrl.split("file/d/")[1].split("/")[0] : l.imageUrl;
            imgEl.src = finalUrl; imgContainer.style.display = "flex";
        } else { imgContainer.style.display = "none"; }

        zone.innerHTML = ""; window.phrases = [];
        let txtBrut = l.texte || l[3] || "";
        let txt = String(txtBrut).trim();
        if (txt.length > 0) {
            let segments = txt.match(/[^.!?؟\n]+[.!?؟\n]*/g) || [txt];
            segments.forEach(seg => {
                if (seg.trim().length === 0) return;
                let span = document.createElement('span');
                span.className = "phrase";
                let motIndex = 0;
                seg.trim().split(/\s+/).forEach(w => {
                    if (w.trim() === "") return;
                    let m = document.createElement('span');
                    m.className = "mot-cliquable";
                    if (motIndex % 2 === 0) m.classList.add('mot-pair');
                    else m.classList.add('mot-impair');
                    motIndex++;
                    m.innerHTML = window.enrichirTypographie(w) + " ";
                    m.onmousedown = (e) => { if (window.isPaintActive) { e.preventDefault(); e.stopPropagation(); window.isPaintingReading = true; m.classList.toggle('masked'); } };
                    m.onmouseenter = () => { if (window.isPaintActive && window.isPaintingReading) m.classList.toggle('masked'); };
                    m.onclick = (e) => { e.stopPropagation(); if (window.isPaintActive || m.classList.contains('masked')) return; window.lireMot(w, e); };
                    span.appendChild(m);
                    if (w.includes('،') || w.includes(',')) {
                        let resp = document.createElement('span');
                        resp.className = 'respiration-courte'; resp.innerText = '⏱️';
                        span.appendChild(resp);
                    }
                });
                if (seg.includes('.') || seg.includes('?') || seg.includes('!') || seg.includes('؟') || seg.includes('\n')) {
                    let resp = document.createElement('span');
                    resp.className = 'respiration-longue'; resp.innerText = '🛑';
                    span.appendChild(resp);
                }
                span.onclick = (e) => { if (window.isPaintActive || e.target.classList.contains('masked')) return; window.stopAudio(true); window.idx = window.phrases.indexOf(span); window.jouerPhrase(span); };
                zone.appendChild(span);
                window.phrases.push(span);
            });
        }

        const quizzContainer = document.getElementById('quizz-container');
        if (quizzContainer && l.q_question && l.q_question.trim() !== "") {
            quizzContainer.innerHTML = `
                <div class="quizz-question" style="text-align:right; direction:rtl; padding: 30px; background: #fff; border-radius: 15px; box-shadow: 0 4px 15px rgba(0,0,0,0.05); max-width: 600px; margin: 0 auto;">
                    <div style="font-size: 50px; text-align: center; margin-bottom: 10px;">🤖</div>
                    <h3 style="color: var(--accent); text-align: center; font-family: 'Fredoka One', cursive; margin-bottom: 20px;">تحدث مع الذكاء الاصطناعي</h3>
                    <p style="font-weight:bold; font-size:1.5em; margin-bottom:30px; color: #333; text-align: center;">${l.q_question}</p>
                    <div style="display: flex; justify-content: center;">
                        <button id="btn-repondre-ia" onclick="window.lancerEcouteGemini(\`${txtBrut.replace(/`/g, "'")}\`, \`${l.q_question.replace(/`/g, "'")}\`)" style="background: linear-gradient(45deg, #0984e3, #6c5ce7); color:white; border:none; padding: 15px 40px; font-size: 1.5em; border-radius: 50px; cursor: pointer; box-shadow: 0 4px 15px rgba(108, 92, 231, 0.4); display: flex; align-items: center; gap: 15px; transition: all 0.3s;">
                            🎤 اضغط وأجب بصوتك
                        </button>
                    </div>
                    <p id="msg-gemini-retour" style="font-size: 1.2em; font-weight: bold; margin-top: 25px; text-align: center; min-height: 50px; line-height: 1.5;"></p>
                </div>
            `;
        } else if (quizzContainer) {
            quizzContainer.innerHTML = "<p>لا يوجد سؤال لهذا الدرس.</p>";
        }

        window.genererExerciceMaths();
        document.getElementById('progress-bar').style.width = "0%";
        document.getElementById('status').innerText = "Prêt";
        let slider = document.getElementById('slider-spacing');
        if (slider && slider.value > 0) window.updateLetterSpacing(slider.value);
        let btnLecture = document.querySelector('.lunoo-tabs .tab-btn:first-child');
        if (btnLecture) window.changerOnglet('tab-lecture', btnLecture);
    } catch (err) { console.log("Erreur chargement leçon :", err); }
};

window.genererExerciceMaths = () => {
    const mathContainer = document.getElementById('tab-math'); if (!mathContainer) return;
    let num1 = Math.floor(Math.random() * 10) + 1; let num2 = Math.floor(Math.random() * 10) + 1;
    if (num1 < num2) { let temp = num1; num1 = num2; num2 = temp; }
    const operations = ['+', '-'];
    let op = operations[Math.floor(Math.random() * operations.length)];
    let reponseCorrecte = (op === '+') ? (num1 + num2) : (num1 - num2);
    let choix = [reponseCorrecte];
    while (choix.length < 3) {
        let fauxChoix = reponseCorrecte + Math.floor(Math.random() * 5) - 2;
        if (fauxChoix !== reponseCorrecte && fauxChoix >= 0 && !choix.includes(fauxChoix)) choix.push(fauxChoix);
    }
    choix.sort(() => Math.random() - 0.5);
    let htmlChoix = choix.map(c => `<button onclick="window.verifierMaths(${c}, ${reponseCorrecte})" style="background: var(--accent); color: white; border: none; padding: 15px 30px; font-size: 1.5em; border-radius: 10px; cursor: pointer; margin: 10px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">${c}</button>`).join('');
    mathContainer.innerHTML = `
        <div style="background: #fff; padding: 30px; border-radius: 15px; box-shadow: 0 4px 10px rgba(0,0,0,0.05); max-width: 500px; margin: 0 auto;">
            <h3 style="color: var(--gold); font-family: 'Fredoka One', cursive; font-size: 1.8em; margin-bottom: 5px;">Défi Concentration 🧠</h3>
            <p style="color: #666; margin-bottom: 20px;">Résous ce petit calcul pour relancer ton cerveau et gagner 5 pièces !</p>
            <div style="font-size: 3em; font-weight: bold; margin-bottom: 30px; color: #333;">${num1} ${op} ${num2} = ?</div>
            <div style="display: flex; justify-content: center; flex-wrap: wrap;">${htmlChoix}</div>
            <p id="msg-maths" style="font-weight: bold; font-size: 1.2em; margin-top: 20px; height: 30px;"></p>
        </div>
    `;
};

window.verifierMaths = (choix, reponseCorrecte) => {
    const msgElement = document.getElementById('msg-maths');
    if (choix === reponseCorrecte) {
        if (typeof confetti !== "undefined") confetti({ particleCount: 50, spread: 50, origin: { y: 0.7 } });
        msgElement.innerText = "Bravo ! C'est la bonne réponse ! (+5 💰)";
        msgElement.style.color = "var(--success)";
        window.state.coins += 5; window.updateHud();
        setTimeout(() => { window.genererExerciceMaths(); }, 2000);
    } else {
        msgElement.innerText = "Oups ! Essaie encore !";
        msgElement.style.color = "var(--error)";
    }
};

window.lireTout = () => {
    if (window.isReading) return;
    if (window.phrases.length > 0) {
        window.totalBlinks = 0; window.attentionPauses = 0; window.distractionBuffer = 0;
        window.framesBaillement = 0; window.comboCount = 0; window.sessionHeatmap = {};
        if (window.state) window.state.startTime = Date.now();
        if (document.getElementById('kpi-blinks')) document.getElementById('kpi-blinks').innerText = "0";
        if (document.getElementById('kpi-distraction')) document.getElementById('kpi-distraction').innerText = "0";
        if (document.getElementById('combo-badge')) document.getElementById('combo-badge').style.display = 'none';
        window.audioPlayer.play().catch(() => {}); window.audioPlayer.pause();
        window.isSequenceMode = true; window.idx = 0;
        window.jouerPhrase(window.phrases[0]);
    }
};

window.jouerPhrase = (span) => { window.audioPlayer.play().catch(()=>{});
    if (!span) return;
    window.isReading = true; window.isPaused = false; window.audioPlayer.pause(); speechSynthesis.cancel(); clearInterval(window.timerKaraoke);
    document.querySelectorAll('.highlight-mot').forEach(e => e.classList.remove('highlight-mot'));
    document.querySelectorAll('.phrase.active').forEach(e => e.classList.remove('active'));
    span.classList.add('active');
    span.scrollIntoView({ behavior: "smooth", block: "center" });

    const premierMot = span.querySelector('.mot-cliquable') || span;
    const rect = premierMot.getBoundingClientRect();
    let tailleTexte = parseInt(document.getElementById('slider-taille').value) || 40;
    let decalageBas = tailleTexte * 0.90;
    document.documentElement.style.setProperty('--spot-x', (rect.left + rect.width / 2) + 'px');
    document.documentElement.style.setProperty('--spot-y', (rect.top + rect.height / 2 + decalageBas) + 'px');
    const line = document.getElementById('focus-line');
    if (line && line.style.display === 'block') {
        let offsetH = line.offsetHeight || 30;
        line.style.top = (rect.top + (rect.height / 2) - (offsetH / 2) + decalageBas) + "px";
    }

    const motsCaches = span.querySelectorAll('.mot-cliquable.masked');
    if (motsCaches.length > 0) {
        document.getElementById('status').innerText = "🤫 Chut... Mystère !";
        window.jouerSequenceSpeciale(Array.from(span.querySelectorAll('.mot-cliquable')), 0, span);
    } else {
        document.getElementById('status').innerText = "Chargement...";
        let textePropre = span.innerText.replace(/[🛑⏱️\/]/g, '').replace(/\s+/g, ' ').trim();
        google.script.run.withSuccessHandler(b64 => {
            if (!b64 || b64 === "ERREUR") {
                let u = new SpeechSynthesisUtterance(textePropre);
                u.lang = (window.currentLang === 'fr') ? 'fr-FR' : 'ar-SA';
                u.rate = parseFloat(document.getElementById('slider-vitesse').value);
                u.onstart = () => window.simulerKaraoke(span, textePropre.split(" ").length * 0.4, true);
                let nextFired = false;
                let passerSuite = () => { if (nextFired) return; nextFired = true; window.state.coins += 1; window.updateHud(); if (window.isSequenceMode) window.passerAuSuivant(); else window.stopAudio(false); };
                u.onend = passerSuite; u.onerror = passerSuite;
                setTimeout(() => speechSynthesis.speak(u), 10);
                return;
            }
            if (!window.isReading) return;
            window.audioPlayer.src = "data:audio/mp3;base64," + b64;
            window.audioPlayer.playbackRate = parseFloat(document.getElementById('slider-vitesse').value);
            window.audioPlayer.onerror = () => { if (window.isSequenceMode) window.passerAuSuivant(); };
            window.audioPlayer.onloadedmetadata = () => { window.simulerKaraoke(span, window.audioPlayer.duration, false); window.audioPlayer.play(); document.getElementById('status').innerText = "Lecture..."; };
            window.audioPlayer.onended = () => { window.state.coins += 1; window.updateHud(); if (window.isSequenceMode) window.passerAuSuivant(); else window.stopAudio(false); };
        }).getAudioProxy(textePropre, window.currentLang);
    }
};

window.jouerSequenceSpeciale = (mots, index, spanParent) => {
    if (!window.isReading) return;
    if (index >= mots.length) { window.state.coins += 2; window.updateHud(); if (window.isSequenceMode) window.passerAuSuivant(); else window.stopAudio(false); return; }
    const motActuel = mots[index];
    const estCache = motActuel.classList.contains('masked');
    const texteMot = motActuel.innerText.replace(/[🛑⏱️]/g, '').trim();
    document.querySelectorAll('.highlight-mot').forEach(e => e.classList.remove('highlight-mot'));
    motActuel.classList.add('highlight-mot');
    motActuel.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    google.script.run.withSuccessHandler(b64 => {
        if (!window.isReading) return;
        const audioMot = new Audio("data:audio/mp3;base64," + b64);
        audioMot.playbackRate = parseFloat(document.getElementById('slider-vitesse').value);
        if (estCache) {
            motActuel.classList.remove('masked'); motActuel.style.color = "#d63033";
            document.getElementById('status').innerText = "✨ Découverte !";
            audioMot.play();
            audioMot.onended = () => {
                setTimeout(() => {
                    if (!window.isReading) return;
                    let audioRepet = new Audio("data:audio/mp3;base64," + b64);
                    audioRepet.playbackRate = audioMot.playbackRate;
                    motActuel.style.color = "#00b894"; motActuel.style.transform = "scale(1.3)"; motActuel.style.transition = "all 0.3s";
                    audioRepet.play();
                    audioRepet.onended = () => { motActuel.style.color = ""; motActuel.style.transform = "scale(1)"; window.jouerSequenceSpeciale(mots, index + 1, spanParent); };
                }, 800);
            };
        } else {
            audioMot.play();
            audioMot.onended = () => { window.jouerSequenceSpeciale(mots, index + 1, spanParent); };
        }
    }).getAudioProxy(texteMot, window.currentLang);
};

window.passerAuSuivant = () => {
    window.idx++;
    let pct = (window.idx / window.phrases.length) * 100;
    if (document.getElementById('progress-bar')) document.getElementById('progress-bar').style.width = pct + "%";
    if (window.idx < window.phrases.length) {
        setTimeout(() => { if (window.isReading && window.isSequenceMode) window.jouerPhrase(window.phrases[window.idx]); }, 500);
    } else {
        if (document.getElementById('progress-bar')) document.getElementById('progress-bar').style.width = "100%";
        window.finishSession();
    }
};

window.lireMot = (mot, e) => {
    window.stopAudio(false);
    let cleanMot = mot.trim().replace(/[🛑⏱️]/g, '');
    if (!window.sessionHeatmap[cleanMot]) window.sessionHeatmap[cleanMot] = 0;
    window.sessionHeatmap[cleanMot]++;
    let titreLecon = window.lecons[document.getElementById('choix-lecon').value]?.titre || "Inconnue";
    google.script.run.enregistrerMotDifficile(window.state.nom, window.state.matricule, cleanMot, titreLecon);
    const el = e ? e.target : null;
    if (el) { el.style.color = "var(--error)"; setTimeout(() => { el.style.color = ""; }, 1000); }
    google.script.run.withSuccessHandler(b64 => { if (b64 && b64 !== "ERREUR") window.audioPlayer.src = "data:audio/mp3;base64," + b64; window.audioPlayer.play().catch(e => console.error("Audio bloqué:", e)); }).getAudioProxy(cleanMot, window.currentLang);
};

window.finishSession = () => {
    window.stopAudio(true);
    let time = Math.max(1, Math.floor((Date.now() - (window.state.startTime || Date.now())) / 1000));
    let idLecon = document.getElementById('choix-lecon').value;
    let titreLecon = window.lecons[idLecon] ? window.lecons[idLecon].titre : "Lecture";
    let xpG = Math.floor(time * (window.comboCount || 1));
    window.currentXP += xpG;
    localStorage.setItem('lunoo_xp', window.currentXP);
    if (window.updateXPBar) window.updateXPBar();
    let jsonHeatmap = JSON.stringify(window.sessionHeatmap);
    try { google.script.run.enregistrerBilanLecture(window.state.nom, window.state.matricule, titreLecon, time, window.totalBlinks, window.attentionPauses, jsonHeatmap); } catch (e) {}

    if (typeof confetti !== "undefined") confetti({ particleCount: 150, spread: 70 });
    document.getElementById('kpi-modal').style.display = 'flex';
    document.getElementById('kpi-student-name').innerText = window.state.nom || "Élève";
    document.getElementById('kpi-student-mat').innerText = window.state.matricule || "--";
    document.getElementById('kpi-val-time').innerText = time + "s";
    document.getElementById('kpi-val-coins').innerText = "+" + window.state.coins;
    document.getElementById('kpi-val-blinks').innerText = window.totalBlinks;
    document.getElementById('kpi-val-dist').innerText = window.attentionPauses;
    document.getElementById('kpi-ai-comment').innerText = "🤖 المدرب الذكي يحلل قراءتك...";

    google.script.run.withSuccessHandler(resultat => {
        document.getElementById('kpi-ai-comment').innerText = resultat.message;
        let u = new SpeechSynthesisUtterance(resultat.message);
        u.lang = 'ar-SA';
        speechSynthesis.speak(u);
    }).genererBilanGemini(window.state.nom || "يا بطل", time, window.totalBlinks, window.attentionPauses, jsonHeatmap, window.state.coins);
};

window.closeKpi = () => {
    document.getElementById('kpi-modal').style.display = 'none';
    window.goHome();
};

window.startGame = (nomUser) => {
    window.state.nom = nomUser || "Invité";
    document.getElementById('input-student-name').value = window.state.nom;
    document.body.classList.add('reading-mode');
    window.loadSettings();
    google.script.run.withSuccessHandler(cfg => {
        if (cfg) {
            window.settings.blink = (cfg.yeux || 50) / 100;
            window.settings.dist = parseInt(cfg.dist || 20);
            if (document.getElementById('slider-seuil')) document.getElementById('slider-seuil').value = cfg.yeux || 50;
            if (document.getElementById('slider-distraction')) document.getElementById('slider-distraction').value = cfg.dist || 20;
            if (document.getElementById('seuil-display')) document.getElementById('seuil-display').innerText = (cfg.yeux || 50) + "%";
            if (document.getElementById('dist-display')) document.getElementById('dist-display').innerText = cfg.dist || 20;
        }
    }).recupererReglage(window.state.nom);

    document.getElementById('home-screen').style.display = 'none';
    document.getElementById('app-interface').style.display = 'flex';
    window.state.startTime = Date.now();
    if (!window.isCalibratedThisSession) document.getElementById('checklist-modal').style.display = 'flex';

    google.script.run.withSuccessHandler(data => {
        window.lecons = data || [];
        if (window.lecons.length === 0) window.lecons = [{ titre: "Leçon Démo", texte: "مرحبا بكم في تطبيق لونو." }];
        let s = document.getElementById('choix-lecon'); s.innerHTML = "";
        window.lecons.forEach((l, i) => {
            let o = document.createElement('option'); o.value = i; o.innerText = l.titre || l[1] || "Leçon " + (i + 1);
            s.appendChild(o);
        });
        window.changerLecon();
    }).getDonneesLivre("1");
};

window.closeChecklistAndCalibrate = () => { document.getElementById('checklist-modal').style.display = 'none'; window.showCalibration(); };
window.goHome = () => {
    window.stopAudio(true);
    document.body.classList.remove('reading-mode', 'dark-mode', 'sepia-mode', 'immersive-active', 'cinema-mode', 'attention-lost', 'tunnel-active');
    document.getElementById('app-interface').style.display = 'none';
    document.getElementById('kpi-modal').style.display = 'none';
    document.getElementById('checklist-modal').style.display = 'none';
    const regle = document.getElementById('focus-line'); if (regle) regle.style.display = 'none';
    const btnFocus = document.getElementById('btn-focus'); if (btnFocus) btnFocus.classList.remove('active');
    window.isRulerFixed = false;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (typeof window.naviguerVers === 'function') window.naviguerVers('vue-parent');
};

window.showCalibration = () => { document.getElementById('calibration-modal').style.display = 'flex'; window.startCam(document.getElementById('calib-video'), true); window.updateMascotSVG(); };
window.closeCalibration = () => {
    let sY = document.getElementById('slider-seuil').value; let sD = document.getElementById('slider-distraction').value;
    localStorage.setItem('lunoo_blink', sY); localStorage.setItem('lunoo_dist', sD);
    google.script.run.sauvegarderReglage(window.state.nom || "Global", sY, sD);
    window.settings.blink = sY / 100; window.settings.dist = parseInt(sD);
    document.getElementById('calibration-modal').style.display = 'none'; window.isCalibratedThisSession = true;
    if (window.calibStream) { window.calibStream.getTracks().forEach(track => track.stop()); window.calibStream = null; }
    if (!window.camActiveUser) window.webcamRunning = false;
};

window.checkAdmin = () => {
    let u = document.getElementById('admin-user').value.trim();
    let p = document.getElementById('admin-pass').value.trim();
    let estAdmin = (u === "admin" && p === "1234");
    for (let i = 1; i < window.listeUtilisateurs.length; i++) {
        if (String(window.listeUtilisateurs[i][0]).trim() === "Admin" && String(window.listeUtilisateurs[i][1]).trim() === u && String(window.listeUtilisateurs[i][2]).trim() === p) { estAdmin = true; break; }
    }
    if (estAdmin) {
        document.getElementById('admin-modal').style.display = 'none';
        document.getElementById('admin-screen').style.display = 'block';
        google.script.run.withSuccessHandler(d => {
            let tbody = document.querySelector('#lesson-table tbody');
            if (tbody) {
                tbody.innerHTML = "";
                d.slice(1).forEach(r => {
                    let row = tbody.insertRow();
                    for (let col = 0; col < 9; col++) {
                        let cell = row.insertCell();
                        cell.style.border = "1px solid #ddd"; cell.style.padding = "10px"; cell.style.textAlign = "right";
                        if (col === 3) {
                            let texteEntier = r[col] ? r[col].toString().replace(/`/g, "'") : "";
                            let texteCoupe = texteEntier.length > 40 ? texteEntier.substring(0, 40) + "..." : texteEntier;
                            cell.innerHTML = `<div style="margin-bottom: 8px; color: #555;" title="${texteEntier}">${texteCoupe}</div><button onclick="window.chargerEditeurVisuel('${r[1]}', \`${texteEntier}\`)" style="background: var(--accent); color: white; border: none; padding: 6px 12px; border-radius: 8px; cursor: pointer; font-size: 13px; font-weight: bold;">🪄 Créer Cache-Cache</button>`;
                            cell.style.maxWidth = "250px";
                        } else {
                            cell.innerText = r[col] !== undefined ? r[col] : "";
                        }
                    }
                });
            }
        }).getAllLessonsForAdmin();
    } else { alert("Identifiant ou mot de passe incorrect (Défaut: admin / 1234)."); }
};

window.fermerAdmin = () => {
    document.getElementById('admin-screen').style.display = 'none';
    let passInput = document.getElementById('admin-pass'); if (passInput) passInput.value = '';
};

window.chargerHistoriqueEleve = () => {
    let nom = document.getElementById('admin-search-student').value;
    if (!nom) return alert("Entrez un nom !");
    document.getElementById('heatmap-sessions-list').innerHTML = "Chargement...";
    google.script.run.withSuccessHandler(sessions => {
        let container = document.getElementById('heatmap-sessions-list'); container.innerHTML = "";
        if (sessions.length === 0) { container.innerHTML = "Aucune session trouvée."; return; }
        sessions.forEach(s => {
            let div = document.createElement('div');
            div.innerHTML = `<strong>${s.date}</strong><br><small>${s.titre}</small>`;
            div.style.cssText = "padding:10px; border-bottom:1px solid #eee; cursor:pointer;";
            div.onclick = () => window.afficherHeatmapSession(s);
            container.appendChild(div);
        });
    }).getHistoriqueEleve(nom);
};

window.afficherHeatmapSession = (sessionData) => {
    let viewer = document.getElementById('heatmap-visualizer'); viewer.innerHTML = "Reconstruction du texte...";
    google.script.run.withSuccessHandler(texteOriginal => {
        if (!texteOriginal) { viewer.innerHTML = "Erreur: Texte original introuvable."; return; }
        let mapDonnees = {}; try { mapDonnees = JSON.parse(sessionData.heatmap); } catch (e) {}
        let htmlBuild = "";
        texteOriginal.split(" ").forEach(mot => {
            let clics = mapDonnees[mot.trim()] || 0;
            let classeCSS = clics > 2 ? "heat-high" : (clics >= 1 ? "heat-med" : "heat-low");
            htmlBuild += `<span class="heatmap-word ${classeCSS}" title="${clics} hésitations">${mot}</span> `;
        });
        viewer.innerHTML = htmlBuild;
    }).getTexteParTitre(sessionData.titre);
};

window.chargerEditeurVisuel = (idLecon, texteActuel) => {
    window.currentLessonIdEditing = idLecon;
    const container = document.getElementById('visual-editor-container'); container.innerHTML = "";
    texteActuel.split(/(\s+)/).forEach(segment => {
        if (segment.trim().length === 0) { container.appendChild(document.createTextNode(segment)); return; }
        let span = document.createElement('span'); span.className = "editor-word";
        let cleanWord = segment;
        if (segment.startsWith("{") && segment.endsWith("}")) { cleanWord = segment.slice(1, -1); span.classList.add('is-hidden'); }
        else { span.classList.add('is-visible'); }
        span.innerText = cleanWord;
        span.addEventListener('mousedown', (e) => {
            if (!document.getElementById('cb-mode-paint').checked) return;
            e.preventDefault(); window.isDrawing = true; window.toggleWordState(span);
        });
        span.addEventListener('mouseenter', () => {
            if (window.isDrawing && document.getElementById('cb-mode-paint').checked) window.toggleWordState(span);
        });
        container.appendChild(span);
    });
    container.scrollIntoView({ behavior: "smooth" });
};

window.toggleWordState = (element) => {
    element.classList.toggle('is-hidden');
    element.classList.toggle('is-visible');
};

window.sauvegarderMotsCaches = () => {
    if (!window.currentLessonIdEditing) return alert("Aucune leçon sélectionnée !");
    const container = document.getElementById('visual-editor-container'); let nouveauTexte = "";
    container.childNodes.forEach(node => {
        if (node.nodeType === 3) nouveauTexte += node.nodeValue;
        else if (node.tagName === "SPAN") nouveauTexte += node.classList.contains('is-hidden') ? "{" + node.innerText + "}" : node.innerText;
    });
    google.script.run.withSuccessHandler(() => alert("✅ Texte mis à jour !")).updateLessonTextOnly(window.currentLessonIdEditing, nouveauTexte);
};

window.ouvrirMonDrive = () => {
    google.script.run.withSuccessHandler(url => { if (url) window.open(url, '_blank'); }).initProfDrive();
};

window.toggleRecord = () => {
    const btn = document.getElementById('btn-record');
    if (!window.isRecording) {
        navigator.mediaDevices.getUserMedia({ audio: true }).then(s => {
            window.mediaRecorder = new MediaRecorder(s); window.audioChunks = [];
            window.mediaRecorder.start(); window.isRecording = true; btn.classList.add('recording-active');
            document.getElementById('status').innerText = "🔴 Enregistrement...";
            window.mediaRecorder.ondataavailable = e => window.audioChunks.push(e.data);
            window.mediaRecorder.onstop = () => {
                const audioUrl = URL.createObjectURL(new Blob(window.audioChunks, { type: 'audio/mp3' }));
                (new Audio(audioUrl)).play();
                document.getElementById('status').innerText = "🔊 Réécoute...";
            };
        }).catch(() => alert("Microphone refusé."));
    } else {
        if (window.mediaRecorder) window.mediaRecorder.stop();
        window.isRecording = false; btn.classList.remove('recording-active');
    }
};

window.startCoachIA = () => {
    if (!window.phrases || window.phrases.length === 0) { alert("Sélectionne d'abord une leçon !"); return; }
    speechSynthesis.cancel(); window.audioPlayer.pause();
    window.isReading = true; window.isCoachMode = true;
    let phraseActive = window.phrases[window.idx];
    if (!phraseActive) { window.finishSession(); return; }
    document.querySelectorAll('.phrase.active').forEach(e => e.classList.remove('active'));
    phraseActive.classList.add('active'); phraseActive.scrollIntoView({ behavior: "smooth", block: "center" });
    let texteCible = Array.from(phraseActive.querySelectorAll('.mot-cliquable')).map(el => el.innerText.replace(/[🛑⏱️]/g, '').trim()).join(' ');
    const btn = document.querySelector('button[onclick="window.startCoachIA()"]');
    if (btn) btn.classList.add('active');
    document.getElementById('status').innerText = "🤖 Le Coach te parle...";
    if (window.idx === 0) {
        let utt = new SpeechSynthesisUtterance(window.currentLang === 'ar' ? "مرحباً يا بطل! استمع جيداً ثم اقرأ معي." : "Bonjour ! Écoute bien, puis répète.");
        utt.lang = window.currentLang === 'ar' ? 'ar-SA' : 'fr-FR'; utt.rate = 0.9;
        speechSynthesis.speak(utt);
        setTimeout(() => { if (window.isCoachMode) window.lancerVoixCoach(texteCible, phraseActive, btn); }, 3500);
    } else {
        setTimeout(() => { if (window.isCoachMode) window.lancerVoixCoach(texteCible, phraseActive, btn); }, 1000);
    }
};

window.lancerVoixCoach = (texteCible, phraseActive, btn) => {
    if (!window.isCoachMode) return;
    google.script.run.withSuccessHandler(b64 => {
        if (!window.isCoachMode) return;
        if (b64 && b64 !== "ERREUR") {
            window.audioPlayer.src = "data:audio/mp3;base64," + b64;
            window.audioPlayer.playbackRate = parseFloat(document.getElementById('slider-vitesse').value);
            if (!window.isPaused) window.audioPlayer.play().catch(() => {});
            window.audioPlayer.onended = () => window.activerMicroPourCoach(phraseActive, texteCible, btn);
        } else {
            let utt = new SpeechSynthesisUtterance(texteCible);
            utt.lang = window.currentLang === 'ar' ? 'ar-SA' : 'fr-FR';
            speechSynthesis.speak(utt);
            setTimeout(() => { if (window.isCoachMode) window.activerMicroPourCoach(phraseActive, texteCible, btn); }, (texteCible.split(' ').length * 600) + 1000);
        }
    }).getAudioProxy(texteCible, window.currentLang);
};

window.activerMicroPourCoach = (phraseActive, texteCible, btn) => {
    if (!window.isCoachMode) return;
    if (!('webkitSpeechRecognition' in window)) { alert("Ton navigateur ne supporte pas le micro."); if (btn) btn.classList.remove('active'); return; }
    window.recognition = new webkitSpeechRecognition();
    window.recognition.lang = window.currentLang === 'ar' ? 'ar-SA' : 'fr-FR';
    if (btn) btn.classList.add('voice-listening');
    document.getElementById('status').innerText = "🎤 À ton tour ! Parle maintenant.";
    window.recognition.onresult = (event) => {
        if (!window.isCoachMode) return;
        let texteEntendu = event.results[0][0].transcript.trim();
        let score = window.calculerSimilitude(texteEntendu, texteCible);
        if (score > 40) {
            phraseActive.classList.add('echo-success');
            document.getElementById('status').innerText = "✅ Excellent ! (" + Math.round(score) + "%)";
            if (typeof confetti !== "undefined") confetti({ particleCount: 50, spread: 40 });
            window.state.coins += 10; window.updateHud();
            setTimeout(() => { phraseActive.classList.remove('echo-success'); if (window.isCoachMode) { window.idx++; window.startCoachIA(); } }, 2500);
        } else {
            phraseActive.classList.add('echo-fail');
            document.getElementById('status').innerText = "⚠️ Presque ! (" + Math.round(score) + "%)";
            setTimeout(() => { phraseActive.classList.remove('echo-fail'); if (window.isCoachMode) window.activerMicroPourCoach(phraseActive, texteCible, btn); }, 2500);
        }
    };
    window.recognition.onend = () => { if (btn) btn.classList.remove('voice-listening'); };
    try { window.recognition.start(); } catch (e) {}
};

window.lancerModeEcho = () => {
    let phraseActive = document.querySelector('.phrase.active');
    if (!phraseActive) { alert("Sélectionne d'abord une phrase en cliquant dessus !"); return; }
    window.stopAudio(false);
    const btn = document.getElementById('btn-echo'); btn.classList.add('voice-listening');
    document.getElementById('status').innerText = "👂 Écoute...";
    if (!('webkitSpeechRecognition' in window)) { alert("Micro non supporté sur ce navigateur."); return; }
    window.recognition = new webkitSpeechRecognition();
    window.recognition.lang = window.currentLang === 'ar' ? 'ar-SA' : 'fr-FR';
    window.recognition.onresult = (event) => {
        let score = window.calculerSimilitude(event.results[0][0].transcript, phraseActive.innerText.replace(/[🛑⏱️]/g, ''));
        if (score > 40) {
            phraseActive.classList.add('echo-success'); document.getElementById('status').innerText = "✅ Bravo ! (" + Math.round(score) + "%)";
            if (typeof confetti !== 'undefined') confetti({ particleCount: 50, spread: 40 });
            window.state.coins += 5; window.updateHud();
            setTimeout(() => phraseActive.classList.remove('echo-success'), 3000);
        } else {
            phraseActive.classList.add('echo-fail'); document.getElementById('status').innerText = "⚠️ Essaie encore...";
            setTimeout(() => phraseActive.classList.remove('echo-fail'), 3000);
        }
    };
    window.recognition.onend = () => btn.classList.remove('voice-listening');
    window.recognition.start();
};

window.toggleVoiceControl = () => {
    const btn = document.getElementById('btn-voice');
    if (!('webkitSpeechRecognition' in window)) { alert("Navigateur incompatible avec la commande vocale."); return; }
    if (window.isVoiceActive) {
        window.isVoiceActive = false; if (window.recognition) window.recognition.stop();
        btn.classList.remove('voice-listening'); document.getElementById('status').innerText = "🗣️ Vocal OFF";
    } else {
        window.recognition = new webkitSpeechRecognition();
        window.recognition.continuous = true;
        window.recognition.lang = window.currentLang === 'ar' ? 'ar-TN' : 'fr-FR';
        window.recognition.onstart = () => { window.isVoiceActive = true; btn.classList.add('voice-listening'); document.getElementById('status').innerText = "🗣️ J'écoute tes commandes..."; };
        window.recognition.onresult = (e) => {
            const cmd = e.results[e.results.length - 1][0].transcript.trim().toLowerCase();
            const contient = (mots) => mots.some(mot => cmd.includes(mot));
            if (contient(['اقرا', 'أقرا', 'ابدأ', 'lis', 'commence', 'play'])) window.lireTout();
            else if (contient(['توقف', 'stop', 'arrête', 'حبس'])) window.stopAudio(true);
            else if (contient(['pause', 'انتظر', 'اصبر'])) window.stopAudio(false);
            else if (contient(['تالي', 'suivant', 'كمل'])) window.passerAuSuivant();
            else if (contient(['quitter', 'accueil', 'خروج'])) window.goHome();
        };
        window.recognition.onend = () => { if (window.isVoiceActive) setTimeout(() => { try { window.recognition.start(); } catch (err) {} }, 300); };
        try { window.recognition.start(); } catch (err) {}
    }
};

window.modeDetective = () => {
    const btn = document.getElementById('btn-detective');
    if (document.querySelector('.input-trou') || (btn && btn.classList.contains('active'))) {
        if (btn) btn.classList.remove('active');
        window.changerLecon(); document.getElementById('status').innerText = "Prêt"; return;
    }
    if (btn) btn.classList.add('active');
    let trousCrees = 0;
    document.querySelectorAll('.phrase').forEach(phrase => {
        phrase.querySelectorAll('.mot-cliquable').forEach(motSpan => {
            const texteMot = motSpan.innerText.replace(/[🛑⏱️]/g, '').trim();
            if (texteMot.length > 2 && Math.random() < 0.25) {
                const input = document.createElement('input');
                input.type = "text"; input.className = "input-trou"; input.placeholder = "?"; input.autocomplete = "off";
                input.onclick = (e) => e.stopPropagation();
                input.oninput = (e) => {
                    if (e.target.value.trim().toLowerCase() === texteMot.toLowerCase()) {
                        e.target.classList.remove('error'); e.target.classList.add('success'); e.target.disabled = true;
                        if (typeof confetti !== "undefined") confetti({ particleCount: 30, spread: 50 });
                        window.state.coins += 5; window.updateHud(); window.verifierFinDetective();
                    }
                };
                motSpan.innerHTML = ""; motSpan.appendChild(input); trousCrees++;
            }
        });
    });
    if (trousCrees > 0) document.getElementById('status').innerText = `🕵️‍♂️ Mission : Trouve les ${trousCrees} mots cachés !`;
    else { if (btn) btn.classList.remove('active'); window.changerLecon(); alert("Pas de chance au tirage, réessaie !"); }
};

window.verifierFinDetective = () => {
    const total = document.querySelectorAll('.input-trou').length;
    const reussis = document.querySelectorAll('.input-trou.success').length;
    document.getElementById('status').innerText = `🕵️‍♂️ Progression : ${reussis} / ${total}`;
    if (total > 0 && total === reussis) {
        document.getElementById('status').innerText = "🏆 MISSION ACCOMPLIE !";
        if (typeof confetti !== "undefined") confetti({ particleCount: 200, spread: 100 });
        window.state.coins += 20; window.updateHud();
        document.getElementById('btn-detective').classList.remove('active');
    }
};

document.addEventListener('mouseup', () => { window.isDrawing = false; window.isPaintingReading = false; });
document.addEventListener('click', (e) => {
    const line = document.getElementById('focus-line');
    const isFocusLine = line && line.style.display === 'block';
    const isTunnel = document.body.classList.contains('tunnel-active');
    if ((isTunnel || isFocusLine) && e.target.closest('#zone-lecture')) {
        window.isRulerFixed = !window.isRulerFixed;
        document.getElementById('status').innerText = window.isRulerFixed ? "📌 Règle épinglée (Clic pour libérer)" : "📏 Règle libérée";
    }
});

window.initLunoo = () => {
    if (!localStorage.getItem('lunoo_deja_visite')) {
        const wm = document.getElementById('welcome-prof-modal'); if (wm) wm.style.display = 'flex';
    }
    window.loadSettings();
    window.renderShop();
    window.loadIA();
    window.makeElementDraggable(document.getElementById('left-menu'));
    window.makeElementDraggable(document.getElementById('right-menu'));

    google.script.run.withSuccessHandler(data => {
        window.listeUtilisateurs = data || [];
    }).getTousLesUtilisateurs();

    let mouseReq = null;
    document.addEventListener('mousemove', (e) => {
        document.querySelectorAll('.pupil').forEach(p => {
            const rect = p.getBoundingClientRect();
            const dx = (e.clientX - rect.left - rect.width / 2) / 40;
            const dy = (e.clientY - rect.top - rect.height / 2) / 40;
            p.style.transform = `translate(${Math.max(-5, Math.min(5, dx))}px, ${Math.max(-5, Math.min(5, dy))}px)`;
        });

        if (!mouseReq && !window.isReading) {
            mouseReq = requestAnimationFrame(() => {
                const isTunnel = document.body.classList.contains('tunnel-active');
                const line = document.getElementById('focus-line');
                const isFocusLine = line && line.style.display === 'block';
                if (!window.isRulerFixed && (isTunnel || isFocusLine)) {
                    const zoneLecture = document.getElementById('zone-lecture');
                    if (zoneLecture) {
                        const rect = zoneLecture.getBoundingClientRect();
                        let clampedY = Math.max(rect.top, Math.min(rect.bottom, e.clientY));
                        if (isTunnel) {
                            document.documentElement.style.setProperty('--spot-x', (rect.left + rect.width / 2) + 'px');
                            document.documentElement.style.setProperty('--spot-y', clampedY + 'px');
                        }
                        if (isFocusLine) {
                            let offsetH = line.offsetHeight || 30;
                            line.style.top = (clampedY - (offsetH / 2)) + "px";
                            line.style.left = rect.left + "px";
                            line.style.width = rect.width + "px";
                        }
                    }
                }
                mouseReq = null;
            });
        }

        if (window.isCinemaMode) {
            document.body.classList.add('ui-visible');
            clearTimeout(window.cinemaTimer);
            window.cinemaTimer = setTimeout(() => { document.body.classList.remove('ui-visible'); }, 3000);
        }
    });
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', window.initLunoo);
else window.initLunoo();

window.togglePunctuation = () => {
    document.body.classList.toggle('hide-punctuation');
    const btn = document.getElementById('btn-punctuation'); if (btn) btn.classList.toggle('active');
};

window.closeWelcomeModal = () => {
    document.getElementById('welcome-prof-modal').style.display = 'none';
    localStorage.setItem('lunoo_deja_visite', 'oui');
};

window.changerOnglet = (idOngletCible, btnElement) => {
    document.querySelectorAll('.tab-content').forEach(tab => tab.style.display = 'none');
    document.querySelectorAll('.tab-btn').forEach(btn => { btn.style.background = '#eee'; btn.style.color = '#333'; btn.style.fontWeight = 'normal'; });
    document.getElementById(idOngletCible).style.display = 'block';
    btnElement.style.background = 'var(--accent)'; btnElement.style.color = 'white'; btnElement.style.fontWeight = 'bold';
    if (idOngletCible !== 'tab-lecture') window.stopAudio(false);
};

window.lancerEcouteGemini = (texteLecon, question) => {
    const btn = document.getElementById('btn-repondre-ia');
    const msgRetour = document.getElementById('msg-gemini-retour');
    if (!('webkitSpeechRecognition' in window)) { alert("يرجى استخدام Google Chrome!"); return; }
    window.stopAudio(true);
    window.recognition = new webkitSpeechRecognition();
    window.recognition.lang = window.currentLang === 'ar' ? 'ar-SA' : 'fr-FR';
    btn.style.background = "#d63033"; btn.innerHTML = "👂 أنا أستمع... (Parle maintenant)";
    window.recognition.onresult = (event) => {
        let reponseEnfant = event.results[0][0].transcript.trim();
        btn.style.background = "#fdcb6e"; btn.innerHTML = "🤔 أفكر... (Gemini réfléchit)";
        google.script.run.withSuccessHandler(res => {
            btn.style.background = "linear-gradient(45deg, #0984e3, #6c5ce7)"; btn.innerHTML = "🎤 اضغط وأجب بصوتك";
            msgRetour.innerText = res.message;
            msgRetour.style.color = res.correct ? "var(--success)" : "var(--error)";
            if (res.correct) { if (typeof confetti !== "undefined") confetti({ particleCount: 150, spread: 80 }); window.state.coins += 30; window.updateHud(); }
            let u = new SpeechSynthesisUtterance(res.message); u.lang = 'ar-SA'; speechSynthesis.speak(u);
        }).evaluerReponseGemini(texteLecon, question, reponseEnfant);
    };
    window.recognition.start();
};

window.lancerCreationHistoire = () => {
    const mots = document.getElementById('input-mots-cles').value.trim();
    if (!mots) { alert("Il faut écrire quelques mots magiques !"); return; }
    const btn = document.getElementById('btn-generer-histoire');
    btn.innerHTML = "⏳ Gemini invente l'histoire..."; btn.disabled = true;
    google.script.run.withSuccessHandler(res => {
        btn.innerHTML = "🪄 Créer l'histoire !"; btn.disabled = false;
        if (res.erreur) { alert("Erreur : " + res.erreur); return; }
        document.getElementById('fabrique-modal').style.display = 'none';
        document.getElementById('input-mots-cles').value = '';
        const nouvelleLecon = { titre: "✨ " + res.titre, texte: res.texte, q_question: "هل أعجبتك هذه القصة المبتكرة؟" };
        window.lecons.push(nouvelleLecon);
        const indexNouvelle = window.lecons.length - 1;
        let select = document.getElementById('choix-lecon');
        let option = document.createElement('option'); option.value = indexNouvelle; option.innerText = nouvelleLecon.titre;
        select.appendChild(option); select.value = indexNouvelle;
        window.changerLecon();
        if (typeof confetti !== "undefined") confetti({ particleCount: 150, spread: 80 });
    }).genererHistoireGemini(mots);
};

window.lancerCalibrationMagique = () => {
    const emojis = ["🍎", "🚀", "🦁", "🎈", "⭐"];
    const emojiChoisi = emojis[Math.floor(Math.random() * emojis.length)];
    const ecran = document.getElementById('calibration-magique');
    document.getElementById('calibration-emoji').innerText = emojiChoisi;
    document.getElementById('calibration-texte').innerText = "⏳ لحظة واحدة...";
    ecran.style.display = 'flex';
    google.script.run.withSuccessHandler(res => {
        document.getElementById('calibration-texte').innerText = res.message;
        let u = new SpeechSynthesisUtterance(res.message); u.lang = 'ar-SA';
        u.onend = () => { setTimeout(() => { ecran.style.display = 'none'; if (typeof confetti !== "undefined") confetti({ particleCount: 100, spread: 70 }); }, 2000); };
        speechSynthesis.speak(u);
    }).genererPhraseCalibration(emojiChoisi);
};

window.creerCompte = function() {
    const parent = document.getElementById('signup-parent').value;
    const enfant = document.getElementById('signup-enfant').value;
    const email = document.getElementById('signup-email').value;
    const pass = document.getElementById('signup-pass').value;
    const msgBox = document.getElementById('signup-msg');
    const btnValider = document.getElementById('btn-valider-signup');
    if (!parent || !enfant || !email || !pass) {
        msgBox.innerText = "⚠️ Veuillez remplir tous les champs."; msgBox.style.color = "var(--error)"; msgBox.style.display = "block"; return;
    }
    msgBox.style.color = "var(--accent)"; msgBox.innerText = "Création du compte en cours... ⏳"; msgBox.style.display = "block"; btnValider.disabled = true;
    google.script.run
        .withSuccessHandler(function(reponse) {
            if (reponse === "SUCCESS") {
                msgBox.style.color = "var(--success)"; msgBox.innerText = "Compte créé avec succès ! 🎉";
                setTimeout(() => {
                    document.getElementById('signup-modal').style.display = 'none';
                    document.getElementById('input-name').value = enfant;
                    btnValider.disabled = false;
                    alert("Bienvenue " + parent + " ! L'espace de " + enfant + " est prêt.");
                }, 1500);
            } else if (reponse === "EMAIL_EXISTS") {
                msgBox.style.color = "var(--error)"; msgBox.innerText = "❌ Cet email est déjà utilisé."; btnValider.disabled = false;
            } else {
                msgBox.style.color = "var(--error)"; msgBox.innerText = "❌ Erreur serveur."; btnValider.disabled = false;
            }
        })
        .withFailureHandler(function() {
            msgBox.style.color = "var(--error)"; msgBox.innerText = "❌ Erreur de connexion au serveur."; btnValider.disabled = false;
        })
        .enregistrerNouveauCompte(parent, enfant, email, pass);
};

