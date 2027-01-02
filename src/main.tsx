import './assets/legacy-app.css';
import MmMapPage from './assets/MmMap.jsx';
import MmTraining, { syncTrainings } from './assets/MmTraining.jsx';
import MmMaster, { FxPanel } from './assets/MmMaster.jsx';
import MmNpcPage, { MmNpcOverlay } from './assets/MmNpc.jsx';
import * as mmRest from './assets/mmRest.js';
import MmSettings from './assets/MmSettings.jsx';
import MmFight, { MmDamagePrivate, MmStatesPanel, openAttack, shortWound, stateList, passTurn } from './assets/MmFight.jsx';
import * as mmPlay from './assets/MmPlay.jsx';
import * as mmStamp from './assets/MmStamp.jsx';
import * as mmTie from './assets/mmTieBreak.js';
import * as mmRnd from './assets/mmFxRounds.js';
import * as mmPw from './assets/mmPwKind.js';
import { ohhh } from './assets/mmOhhh.js';
import './assets/legacy-app.js';

// il «Ohhh!» del passaggio di livello
(window as unknown as { MmOhhh: typeof ohhh }).MmOhhh = ohhh;
// la pagina «Mappa» è scritta a parte: il codice principale la prende da qui quando serve
(window as unknown as { MmMapPage: typeof MmMapPage }).MmMapPage = MmMapPage;
// la pagina «Addestramento» della scheda in Gioca, anche lei a parte
(window as unknown as { MmTrainingPage: typeof MmTraining }).MmTrainingPage = MmTraining;
(window as unknown as { MmTrainingSync: typeof syncTrainings }).MmTrainingSync = syncTrainings;
// il recupero dei giorni che passano (ferite, punti magia, addestramento), usato dal codice principale
(window as unknown as { mmRest: typeof mmRest }).mmRest = mmRest;
// e la pagina del master
(window as unknown as { MmMasterPage: typeof MmMaster }).MmMasterPage = MmMaster;
// effetti temporanei dei PG, anche sulla lavagna
(window as unknown as { MmFxPanel: typeof FxPanel }).MmFxPanel = FxPanel;
// le impostazioni del sito (solo sviluppatore)
(window as unknown as { MmSettingsPage: typeof MmSettings }).MmSettingsPage = MmSettings;
// le schede NPC: la pagina e la scheda che si apre sopra la lavagna
(window as unknown as { MmNpcPage: typeof MmNpcPage }).MmNpcPage = MmNpcPage;
(window as unknown as { MmNpcOverlay: typeof MmNpcOverlay }).MmNpcOverlay = MmNpcOverlay;
// la lavagna in modalità «Gioco»: attacchi e danni veri (solo master)
(window as unknown as { MmFight: object }).MmFight = { Panel: MmFight, Damage: MmDamagePrivate, short: shortWound, States: MmStatesPanel, list: stateList, pass: passTurn, openAttack };
// il «Timbro» della lavagna: ritagli d'immagine fusi nella mappa
(window as unknown as { MmStamp: typeof mmStamp }).MmStamp = mmStamp;
// spareggi di iniziativa sulla lavagna
(window as unknown as { MmTie: typeof mmTie }).MmTie = mmTie;
// effetti temporanei a round
(window as unknown as { MmRnd: typeof mmRnd }).MmRnd = mmRnd;
// tipo dei poteri (Sacra Stirpe, Reincarnazione)
(window as unknown as { MmPw: typeof mmPw }).MmPw = mmPw;
// gli strumenti della modalità «Gioco»
(window as unknown as { MmPlay: typeof mmPlay }).MmPlay = mmPlay;

// Touchpad: lo scorrimento laterale non deve far tornare alla pagina precedente (il tasto «indietro» resta come prima)
document.documentElement.style.overscrollBehaviorX = 'none';
document.body.style.overscrollBehaviorX = 'none';
// per i browser che non bastano le due righe sopra: si ferma il gesto quando non c'è più niente da scorrere di lato
window.addEventListener(
  'wheel',
  (e) => {
    if (e.defaultPrevented || e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const more = (el: Element) => (e.deltaX < 0 ? el.scrollLeft > 0 : el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    for (let el = e.target as Element | null; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX) && more(el)) return;
    }
    const page = document.scrollingElement;
    if (page && more(page)) return;
    e.preventDefault();
  },
  { passive: false },
);
