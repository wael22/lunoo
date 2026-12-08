// Pont automatique : remplace google.script.run par des appels fetch() vers FastAPI
window.google = {
    script: {
        run: new Proxy({}, {
            get(_, prop) {
                if (prop === 'withSuccessHandler') return (cb) => createRunner(cb, null);
                if (prop === 'withFailureHandler') return (errCb) => createRunner(null, errCb);
                return (...args) => executeApi(prop, args, null, null);
            }
        })
    }
};

function createRunner(successCb, failCb) {
    return new Proxy({}, {
        get(_, prop) {
            if (prop === 'withSuccessHandler') return (cb) => createRunner(cb, failCb);
            if (prop === 'withFailureHandler') return (cb) => createRunner(successCb, cb);
            return (...args) => executeApi(prop, args, successCb, failCb);
        }
    });
}

async function executeApi(fnName, args, onSuccess, onFail) {
    try {
        let res, data;
        const post = async (url, body) => {
            const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            return await r.json();
        };

        switch (fnName) {
            case 'getTousLesUtilisateurs':
                res = await fetch('/api/users'); data = await res.json(); break;
            case 'enregistrerNouveauCompte':
                data = (await post('/api/register', { parent: args[0], enfant: args[1], email: args[2], password: args[3] })).status; break;
            case 'getDonneesLivre':
                res = await fetch('/api/lessons?niveau=' + encodeURIComponent(args[0] || '1')); data = await res.json(); break;
            case 'getAllLessonsForAdmin':
                res = await fetch('/api/lessons/all'); data = await res.json(); break;
            case 'updateLessonTextOnly':
                data = await post('/api/lessons/update_text', { id: args[0], texte: args[1] }); break;
            case 'getTexteParTitre':
                data = (await post('/api/lessons/by_title', { titre: args[0] })).texte; break;
            case 'getAudioProxy':
                data = (await post('/api/tts', { text: args[0], lang: args[1] })).audio; break;
            case 'enregistrerBilanLecture':
                data = await post('/api/sessions', { nom: args[0], matricule: args[1], titre: args[2], time: args[3], blinks: args[4], dist: args[5], heatmap: args[6] }); break;
            case 'getHistoriqueEleve':
                res = await fetch('/api/sessions/' + encodeURIComponent(args[0])); data = await res.json(); break;
            case 'recupererReglage':
                res = await fetch('/api/settings/' + encodeURIComponent(args[0])); data = await res.json(); break;
            case 'sauvegarderReglage':
                data = await post('/api/settings', { nom: args[0], yeux: args[1], dist: args[2] }); break;
            case 'genererHistoireGemini':
                data = await post('/api/gemini/story', { mots: args[0] }); break;
            case 'evaluerReponseGemini':
                data = await post('/api/gemini/evaluate', { texte: args[0], question: args[1], reponse: args[2] }); break;
            case 'genererBilanGemini':
                data = await post('/api/gemini/bilan', { nom: args[0], time: args[1], blinks: args[2], dist: args[3], heatmap: args[4], coins: args[5] }); break;
            case 'genererPhraseCalibration':
                data = await post('/api/gemini/calibration', { emoji: args[0] }); break;
            case 'initProfDrive':
                data = '/docs'; break;
            default:
                data = "OK";
        }
        if (onSuccess) onSuccess(data);
    } catch (err) {
        console.error("Erreur API " + fnName + ":", err);
        if (onFail) onFail(err);
    }
}
