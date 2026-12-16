import './assets/legacy-app.css';
import MmMapPage from './assets/MmMap.jsx';
import MmTraining from './assets/MmTraining.jsx';
import './assets/legacy-app.js';

// la pagina «Mappa» è scritta a parte: il codice principale la prende da qui quando serve
(window as unknown as { MmMapPage: typeof MmMapPage }).MmMapPage = MmMapPage;
// la pagina «Addestramento» della scheda in Gioca, anche lei a parte
(window as unknown as { MmTrainingPage: typeof MmTraining }).MmTrainingPage = MmTraining;
