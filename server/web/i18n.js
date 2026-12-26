// The interface in English and Romanian, on every page.
//
// English is what the code and the pages are written in, and it is also the key:
// tr('Battery') gives "Baterie" while Romanian is on. A text without a translation
// stays in English; a Go test (TestEveryTextHasARomanianTranslation) looks for
// those. "context:text" wins over "text", for words that Romanian says in two ways.
//
// The two tables are plain JSON, because that test reads them.

const RO = {
  "Charging log": "Jurnal",
  "Link health": "Conexiuni",
  "Pair car…": "Asociere…",
  "Sky and theme": "Cer și temă",
  "Follow the sun: light by day, dark by night": "Urmează soarele: luminos ziua, întunecat noaptea",
  "Always daytime": "Mereu zi",
  "Always night": "Mereu noapte",
  "Auto": "Auto",
  "Day": "Zi",
  "Night": "Noapte",

  "Connecting…": "Se conectează…",
  "Waiting for first data from the inverter.": "Se așteaptă primele date de la invertor.",
  "Offline ({0} ago)": "Fără legătură (de {0})",
  "Last update {0} ago.": "Ultima actualizare: acum {0}.",
  "Connected ({0} ago)": "Conectat (acum {0})",
  "Last fresh data {0} ago — inverter may be struggling.": "Ultimele date noi: acum {0}. Invertorul poate avea probleme.",
  "Connected": "Conectat",
  "Live data every {0}s.": "Date noi la fiecare {0} s.",
  "a moment": "o clipă",
  "{0}h {1}m": "{0} h {1} min",
  "{0}m": "{0} min",
  "{0}m {1}s": "{0} min {1} s",
  "{0}s": "{0} s",

  "Live energy flow": "Fluxul de energie în timp real",
  "3D model of the house. Drag or use the arrow keys to turn it, plus and minus to zoom.": "Model 3D al casei. Trage sau folosește săgețile ca să-l rotești, plus și minus ca să apropii sau să depărtezi.",
  "Waiting for the inverter…": "Se așteaptă invertorul…",
  "Everything the house uses right now, including the car, against the most the inverter can deliver.": "Tot ce consumă casa acum, inclusiv mașina, față de maximul pe care îl poate da invertorul.",
  "of": "din",
  "in use": "folosiți",
  ", near the limit": ", aproape de limită",
  "Both roofs together, against the rated output of all the panels. The left part of the bar is the west roof, the right part the east roof.": "Ambele laturi ale acoperișului împreună, față de puterea nominală a tuturor panourilor. Partea stângă a barei este acoperișul de vest, cea dreaptă acoperișul de est.",
  "solar": "solari",
  "West roof": "Acoperiș vest",
  "East roof": "Acoperiș est",
  "Solar": "Solar",
  "Grid": "Rețea",
  "Battery": "Baterie",
  "Home": "Casă",
  "Car": "Mașină",
  "Inverter": "Invertor",
  "Home and car": "Casă și mașină",
  "producing": "produce",
  "no sun": "fără soare",
  "charging, {0}": "se încarcă, {0}",
  "supplying {0}": "furnizează {0}",
  "idle": "inactivă",
  "outage": "pană de curent",
  "exporting": "export",
  "importing": "import",
  "balanced": "echilibru",
  "home:in use": "consum",
  "with the car": "cu mașina",
  "charging": "se încarcă",
  "discharging": "se descarcă",
  "plugged in": "conectată",
  "not plugged in": "neconectată",
  "View": "Vedere",
  "Whole house": "Toată casa",
  "Turn the model slowly": "Rotește încet modelul",
  "Turn slowly": "Rotește încet",
  "Zoom out": "Depărtează",
  "Zoom in": "Apropie",

  "Car charging": "Încărcarea mașinii",
  "No data": "Fără date",
  "Refresh": "Actualizează",
  "Reading…": "Se citește…",
  "Read the car now over Bluetooth. Use it after waking the car from the Tesla app; otherwise it is read every minute while charging and every 20 minutes while parked.": "Citește mașina acum prin Bluetooth. Folosește-l după ce trezești mașina din aplicația Tesla; altfel este citită în fiecare minut la încărcare și la 20 de minute când e parcată.",
  "range": "autonomie",
  "Limit": "Limită",
  "The charge limit set on the car. Charging stops here.": "Limita de încărcare setată în mașină. Încărcarea se oprește aici.",
  "Time to limit": "Până la limită",
  "Time left to the charge limit, as the car estimates it.": "Timpul rămas până la limita de încărcare, estimat de mașină.",
  "Added": "Adăugat",
  "Energy added to the car in this charging session.": "Energia adăugată mașinii în această sesiune de încărcare.",
  "Charging current": "Curent de încărcare",
  "The line is what the wall connector measures; the marker is what this system asked the car to draw.": "Linia arată ce măsoară stația de perete; marcajul arată ce i-a cerut sistemul mașinii.",
  "Offline": "Fără legătură",
  "drawn": "măsurat",
  "requested": "cerut",
  "{0} A max": "max. {0} A",
  "-- A max": "max. -- A",
  "Charge from": "Încarcă din",
  "Solar, battery first": "Solar, întâi bateria",
  "Solar, car first": "Solar, întâi mașina",
  "Max, any source": "Maxim, orice sursă",
  "Idle, car decides": "Inactiv, decide mașina",
  "Charge from solar surplus only. The inverter charges the battery first; the car gets the remainder.": "Încarcă doar din surplusul solar. Invertorul încarcă întâi bateria; mașina primește restul.",
  "Charge from solar and grid. Solar goes to the car first; the grid covers any shortfall. The home battery stays at its current level.": "Încarcă din panouri și din rețea. Energia solară merge întâi la mașină, iar rețeaua completează ce lipsește. Bateria casei rămâne la nivelul actual.",
  "Charge at the maximum rate from any source: solar, battery and grid. Use it when you need to leave soon.": "Încarcă la viteza maximă din orice sursă: panouri, baterie și rețea. Folosește-l când trebuie să pleci curând.",
  "The car decides when to charge (its own schedule); the system only keeps the house under the inverter's limit.": "Mașina decide când se încarcă (după programul ei); sistemul doar ține casa sub limita invertorului.",

  "Idle": "Inactiv",
  "Standby": "În așteptare",
  "Starting": "Pornește",
  "Charging": "Se încarcă",
  "Grace period": "Perioadă de grație",
  "Cooldown": "Pauză",
  "Charging at {0} A ({1} W) from solar, battery and grid.": "Se încarcă la {0} A ({1} W) din panouri, baterie și rețea.",
  "Charging at {0} A ({1} W). Solar goes to the car first and the grid covers any shortfall. The battery stays at its current level.": "Se încarcă la {0} A ({1} W). Energia solară merge întâi la mașină, iar rețeaua completează ce lipsește. Bateria rămâne la nivelul actual.",
  "Charging at {0} A ({1} W) from solar surplus. The battery charges first and the car gets the remainder.": "Se încarcă la {0} A ({1} W) din surplusul solar. Bateria se încarcă întâi, iar mașina primește restul.",
  "Solar production is below 200 W. Watching only.": "Producția solară este sub 200 W. Doar se urmărește.",
  "There is enough surplus. Waking the car; charging starts shortly.": "Este destul surplus. Se trezește mașina; încărcarea începe în curând.",
  "Surplus dropped. Holding at the minimum; charging stops if it doesn't recover.": "Surplusul a scăzut. Se menține la minimum; încărcarea se oprește dacă nu își revine.",
  "Resting to protect the contactor. Charging can restart shortly.": "Pauză pentru a proteja contactorul. Încărcarea poate reporni în curând.",
  "The mode was not changed: the controller did not answer. Try again.": "Modul nu a fost schimbat: controlerul nu a răspuns. Încearcă din nou.",
  "Wall connector offline": "Stația nu răspunde",
  "Plugged in": "Conectată",
  "No car": "Nicio mașină",
  "Charged": "Încărcată",
  "Stopped": "Oprită",
  "No power": "Fără curent",
  "Unplugged": "Deconectată",
  "Calibrating": "Se calibrează",
  "car:Starting": "Pornește",
  "car:Idle": "Inactivă",
  "Last known": "Ultima stare știută",
  "Not reachable": "Nu răspunde",
  "Waiting for car": "Se așteaptă mașina",
  "charging at {0} kW": "se încarcă la {0} kW",
  "The car's Bluetooth connections are all taken by other devices, likely a phone or watch key nearby. Turn Bluetooth off on one of them, then tap Refresh.": "Toate conexiunile Bluetooth ale mașinii sunt ocupate de alte dispozitive, probabil un telefon sau un ceas folosit drept cheie, aflat în apropiere. Oprește Bluetooth pe unul dintre ele, apoi apasă Actualizează.",
  "The wall connector shows it {0}.": "Stația de perete arată: {0}.",
  "Car may be asleep or out of Bluetooth range. The wall connector shows it {0}. Checked only now and then while parked: woke it? Tap Refresh.": "Mașina poate dormi sau poate fi în afara razei Bluetooth. Stația de perete arată: {0}. Când e parcată este verificată doar din când în când: ai trezit-o? Apasă Actualizează.",
  "Read {0} ago": "Citit acum {0}",

  "The grid is down. The house runs on solar and battery.": "Rețeaua a căzut. Casa merge din panouri și baterie.",
  "The grid is down. The house runs on its battery.": "Rețeaua a căzut. Casa merge din baterie.",
  "Almost nothing is flowing right now.": "Acum nu circulă aproape deloc energie.",

  "Right now": "Chiar acum",
  "Today": "Astăzi",
  "Counters kept by the inverter, reset at midnight.": "Contoare ținute de invertor, resetate la miezul nopții.",
  "Comes from": "Vine din",
  "Goes to": "Merge la",
  "Bought from the grid": "Cumpărat din rețea",
  "Sold to the grid": "Vândut în rețea",

  "Readings by device": "Valori pe dispozitive",
  "East": "Est",
  "West": "Vest",
  "The string on the east roof against its rated output": "Șirul de panouri de pe acoperișul de est față de puterea lui nominală",
  "The string on the west roof against its rated output": "Șirul de panouri de pe acoperișul de vest față de puterea lui nominală",
  "Voltage": "Tensiune",
  "Current": "Curent",
  "Frequency": "Frecvență",
  "Temperature": "Temperatură",
  "DC voltage of the east and the west string": "Tensiunea continuă a șirului de est și a celui de vest",
  "DC current of the east and the west string": "Curentul continuu al șirului de est și al celui de vest",
  "Sunrise, sunset": "Răsărit, apus",
  "no production": "fără producție",
  "mostly from the east": "mai ales din est",
  "mostly from the west": "mai ales din vest",
  "from both sides": "din ambele părți",
  "Left: the battery supplies the house. Right: surplus is stored in the battery.": "Stânga: bateria alimentează casa. Dreapta: surplusul se stochează în baterie.",
  "Discharge": "Descărcare",
  "Charge": "Încărcare",
  "level:Charge": "Nivel",
  "State of charge": "Nivelul de încărcare",
  "Outlook": "Estimare",
  "Estimated time to full or empty, from a rolling average": "Timpul estimat până la plin sau gol, dintr-o medie mobilă",
  "Battery DC bus voltage": "Tensiunea continuă a bateriei",
  "Battery DC current. Positive when discharging, negative when charging.": "Curentul continuu al bateriei. Pozitiv la descărcare, negativ la încărcare.",
  "Battery internal temperature": "Temperatura internă a bateriei",
  "Measuring…": "Se măsoară…",
  "Full in {0}": "Plină în {0}",
  "Full": "Plină",
  "Empty in {0}": "Goală în {0}",
  "At reserve": "La rezervă",
  "{0} kWh left": "{0} kWh rămași",
  "battery:Idle": "Inactivă",
  "Left: buying power from the grid. Right: selling surplus back.": "Stânga: se cumpără energie din rețea. Dreapta: se vinde surplusul.",
  "Import": "Import",
  "Export": "Export",
  "Grid AC voltage at the point of connection": "Tensiunea rețelei la punctul de racord",
  "Grid AC frequency": "Frecvența rețelei",
  "CT L1": "CT L1",
  "Power at the inverter's built-in current transformer": "Puterea la transformatorul de curent din invertor",
  "External CT": "CT extern",
  "Power at the external current transformer on the grid connection": "Puterea la transformatorul de curent extern de pe racordul la rețea",
  "output": "livrați",
  "AC power the inverter delivers, against its limit": "Puterea livrată de invertor față de limita lui",
  "Inverter AC output voltage": "Tensiunea la ieșirea invertorului",
  "Inverter AC output frequency": "Frecvența la ieșirea invertorului",
  "Inverter AC output current": "Curentul la ieșirea invertorului",
  "Own use": "Consum propriu",
  "What the inverter itself uses: PV + battery + grid - load": "Ce consumă invertorul însuși: panouri + baterie + rețea - consum",
  "DC side": "Partea DC",
  "Inverter DC side temperature": "Temperatura părții de curent continuu a invertorului",
  "AC side": "Partea AC",
  "Inverter AC side temperature": "Temperatura părții de curent alternativ a invertorului",
  "Wall connector": "Stație de perete",
  "delivered": "livrați",
  "on standby": "în așteptare",
  "offline": "fără legătură",
  "Power to the car, against the highest current allowed": "Puterea către mașină față de curentul maxim permis",
  "This session": "Sesiunea curentă",
  "Energy delivered in this charging session": "Energia livrată în această sesiune de încărcare",
  "Lifetime": "Total",
  "Everything the wall connector has delivered since it was installed, from its own counter": "Tot ce a livrat stația de perete de la instalare, după propriul contor",
  "AC voltage measured by the wall connector": "Tensiunea măsurată de stația de perete",
  "Handle": "Mâner",
  "Temperature of the cable handle": "Temperatura mânerului cablului",
  "Circuit board": "Placa electronică",
  "Temperature of the circuit board inside": "Temperatura plăcii electronice din interior",
  "Since you opened the page": "De când ai deschis pagina",
  "Last minute": "Ultimul minut",
  "Last {0} minutes": "Ultimele {0} minute",
  "{0} at {1}": "{0} la {1}",
  "at {0}": "la {0}",

  "Pair with Tesla": "Asociere cu Tesla",
  "Close": "Închide",
  "Cancel": "Renunță",
  "Start pairing": "Începe asocierea",
  "Pairing in progress…": "Asociere în curs…",
  "Starting…": "Se pornește…",
  "Done": "Gata",
  "Retry": "Încearcă din nou",
  "Network error: {0}": "Eroare de rețea: {0}",
  "Enroll this controller as a <b>Phone Key</b> on the vehicle so it can send charging commands over BLE. A fresh key pair is generated on every pairing.": "Înregistrează acest controler drept <b>cheie de telefon</b> în mașină, ca să poată trimite comenzi de încărcare prin Bluetooth. La fiecare asociere se generează o pereche nouă de chei.",
  "Click <b>Start pairing</b> below.": "Apasă <b>Începe asocierea</b> mai jos.",
  "Walk to the car and sit inside (or stand nearby).": "Mergi la mașină și urcă (sau stai în apropiere).",
  "Tap your <b>NFC keycard</b> on the center-console tray.": "Atinge <b>cardul-cheie NFC</b> de consola centrală.",
  "Tap <b>Confirm</b> on the vehicle touchscreen.": "Apasă <b>Confirm</b> pe ecranul mașinii.",

  "Charging Decision Log": "Jurnalul deciziilor de încărcare",
  "← Back to dashboard": "← Înapoi la panou",
  "Filter status:": "Stare:",
  "Filter mode:": "Mod:",
  "Source:": "Sursă:",
  "All": "Toate",
  "Waiting": "Așteaptă",
  "Stopping": "Se oprește",
  "Error": "Eroare",
  "User": "Utilizator",
  "USER": "UTILIZATOR",
  "auto": "auto",
  "waiting": "așteaptă",
  "stopping": "se oprește",
  "error": "eroare",
  "log:idle": "inactiv",
  "{0} of {1} entries": "{0} din {1} înregistrări",
  "No matching log entries.": "Nicio înregistrare potrivită.",
  "Error: {0}": "Eroare: {0}",
  "Timestamp": "Data și ora",
  "Source": "Sursă",
  "Mode": "Mod",
  "Status": "Stare",
  "Amps": "Amperi",
  "Power": "Putere",
  "Available": "Disponibil",
  "Reason": "Motiv",

  "Link Health": "Conexiuni",
  "Link health, last 24 hours": "Starea conexiunilor, ultimele 24 de ore",
  "Solarman logger reads": "Citiri prin loggerul Solarman",
  "Wall Connector": "Stație de perete",
  "Vitals polls": "Citiri de stare",
  "Not configured.": "Neconfigurat.",
  "never": "niciodată",
  "just now": "chiar acum",
  "{0} s ago": "acum {0} s",
  "{0} min ago": "acum {0} min",
  "{0} h {1} min ago": "acum {0} h {1} min",
  "{0} d ago": "acum {0} z",
  "this hour": "ora aceasta",
  "{0} h ago": "acum {0} h",
  "{0}: no data": "{0}: fără date",
  "{0}: {1}% ({2} failed of {3}), avg {4}": "{0}: {1}% ({2} eșuate din {3}), în medie {4}",
  "24 h ago": "acum 24 h",
  "now": "acum",
  "Avg response": "Răspuns mediu",
  "Slowest": "Cel mai lent",
  "Reads": "Citiri",
  "Failed": "Eșuate",
  "{0} good in a row": "{0} reușite la rând",
  "{0} failed in a row": "{0} eșuate la rând",
  "Last good": "Ultima reușită:",
  "Last failure": "Ultima eșuată:",
  "Why reads fail": "De ce eșuează citirile",
  "Recent failures ({0})": "Eșecuri recente ({0})"
};

// What the server writes: the reason for the car's charging state, log entries and
// the pairing steps. "#" is a whole number, "*" is anything and is translated too.
const RO_SERVER = {
  "Idle — plug in car, then select a charging mode": "Inactiv — conectează mașina, apoi alege un mod de încărcare",
  "Idle — car connected, select a charging mode": "Inactiv — mașina e conectată, alege un mod de încărcare",
  "Idle — car not connected": "Inactiv — mașina nu e conectată",
  "Idle — stopping the car's charge for the #W load limit (house #W)": "Inactiv — se oprește încărcarea mașinii pentru limita de # W (casa # W)",
  "Idle — car charging on its own, held at #A for the #W load limit (house #W)": "Inactiv — mașina se încarcă singură, ținută la # A pentru limita de # W (casa # W)",
  "Idle — car charging on its own at up to #A (load limit #W)": "Inactiv — mașina se încarcă singură, la cel mult # A (limită # W)",
  "Idle — car at its charge limit": "Inactiv — mașina a ajuns la limita ei de încărcare",
  "Idle — car stopped for overload, restarting in #s": "Inactiv — mașina oprită din cauza suprasarcinii, repornește în # s",
  "Idle — car stopped, home load #W, waiting for #W headroom": "Inactiv — mașina oprită, casa consumă # W, se așteaptă loc sub # W",
  "Idle — restarting the car's charge at #A": "Inactiv — repornește încărcarea mașinii la # A",
  "Evaluating...": "Se evaluează...",
  "Home load #W over #W limit for #s — charging stopped": "Casa consumă # W, peste limita de # W, de # s — încărcare oprită",
  "Reduced to #A — home load #W (limit #W)": "Redus la # A — casa consumă # W (limită # W)",
  "Home load #W — paused to stay under #W limit": "Casa consumă # W — pauză pentru a rămâne sub limita de # W",
  "Home load #W — no room for even #A under #W, paused": "Casa consumă # W — nu e loc nici pentru # A sub # W, pauză",
  "Home load #W — holding at #A (limit #W)": "Casa consumă # W — se menține la # A (limită # W)",
  "Home load #W — waiting for #W headroom": "Casa consumă # W — se așteaptă loc sub # W",
  "PV #W — standby (need #W)": "Panouri # W — în așteptare (necesar # W)",
  "PV #W — entering standby": "Panouri # W — trece în așteptare",
  "Adopting in-progress charge (surplus #W)": "Se preia încărcarea în curs (surplus # W)",
  "Stopping car — surplus #W below #W": "Se oprește mașina — surplus # W, sub # W",
  "Surplus #W — fast start (strong surplus)": "Surplus # W — pornire rapidă (surplus mare)",
  "Surplus #W — starting delay (#s)": "Surplus # W — așteptare înainte de pornire (# s)",
  "Surplus #W — need #W to start": "Surplus # W — necesar # W pentru pornire",
  "No surplus — need #W to start": "Fără surplus — necesar # W pentru pornire",
  "Surplus dropped to #W during start delay — reset": "Surplusul a scăzut la # W înainte de pornire — se reia",
  "Surplus dipped to #W — tolerating one cycle": "Surplusul a coborât la # W — se tolerează un ciclu",
  "Charging at #A": "Se încarcă la # A",
  "Surplus #W — starting in #s": "Surplus # W — pornește în # s",
  "Retrying charge — contactor had not engaged": "Se reîncearcă încărcarea — contactorul nu s-a cuplat",
  "Waiting for contactor to engage (#s)": "Se așteaptă cuplarea contactorului (# s)",
  "Surplus #W — grace period #s": "Surplus # W — perioadă de grație # s",
  "Retrying charge start at #A": "Se reîncearcă pornirea la # A",
  "Charging at #A (surplus #W)": "Se încarcă la # A (surplus # W)",
  "Surplus recovered — charging at #A": "Surplusul și-a revenit — se încarcă la # A",
  "Surplus too low for #s — stopped, cooldown #s": "Surplus prea mic timp de # s — oprit, pauză # s",
  "Surplus #W, stopping in #s": "Surplus # W, se oprește în # s",
  "Retrying stop — car still drawing power": "Se reîncearcă oprirea — mașina încă trage curent",
  "Cooldown complete — evaluating": "Pauza s-a încheiat — se evaluează",
  "Cooldown — restart in #s": "Pauză — repornire în # s",
  "Paused for overload — resuming in #s": "Pauză din cauza suprasarcinii — se reia în # s",
  "Charging at #A (load limit #W)": "Se încarcă la # A (limită # W)",
  "Max charge at #A (max #A)": "Încărcare maximă la # A (max. # A)",
  "Car at its charge limit (#%) — charging resumes when the limit is raised": "Mașina a ajuns la limita ei de încărcare (#%) — încărcarea se reia când limita e mărită",
  "Car at its charge limit — charging resumes when the limit is raised": "Mașina a ajuns la limita ei de încărcare — încărcarea se reia când limita e mărită",
  "Grid outage — charging paused to protect the battery reserve": "Pană de curent — încărcare oprită pentru a păstra rezerva bateriei",
  "Grid restored — charging resumes in #s": "Rețeaua a revenit — încărcarea se reia în # s",
  "No inverter data for #s — charging paused until it returns": "Fără date de la invertor de # s — încărcare oprită până revin",
  "Car not reachable — its Bluetooth connections are all taken by other devices (a phone or watch key nearby)": "Mașina nu răspunde — conexiunile ei Bluetooth sunt toate ocupate de alte dispozitive (un telefon sau un ceas folosit drept cheie, în apropiere)",
  "Car not reachable — may be asleep or out of BLE range": "Mașina nu răspunde — poate dormi sau poate fi în afara razei Bluetooth",
  "* — can't stop the car: *": "* — mașina nu poate fi oprită: *",
  "Car rejected command: *": "Mașina a respins comanda: *",
  "BLE error: *": "Eroare Bluetooth: *",
  "Rotating key pair (backing up existing)…": "Se schimbă perechea de chei (cea veche se salvează)…",
  "Scanning for vehicle over BLE (up to 30 s)…": "Se caută mașina prin Bluetooth (până la 30 s)…",
  "Sending add-key request…": "Se trimite cererea de adăugare a cheii…",
  "Now tap your NFC keycard on the center console tray, then press Confirm on the vehicle screen.": "Atinge acum cardul-cheie NFC de consola centrală, apoi apasă Confirm pe ecranul mașinii.",
  "Waiting for keycard tap on center console… * remaining.": "Se așteaptă cardul-cheie pe consola centrală… au rămas *.",
  "Key enrolled. Pairing complete.": "Cheia a fost înregistrată. Asociere încheiată.",
  "Pairing complete": "Asociere încheiată",
  "pairing already in progress": "o asociere este deja în curs",
  "timed out after # s — no confirmation from the car": "timpul a expirat după # s — mașina nu a confirmat"
};

const I18N = (() => {
  const html = document.documentElement;
  const known = l => l === 'ro' || l === 'en';
  let lang = null;
  try { lang = localStorage.getItem('lang'); } catch (e) { /* storage may be blocked */ }
  if (!known(lang)) lang = /^ro\b/i.test(navigator.language || '') ? 'ro' : 'en';
  html.lang = lang;

  const listeners = [];
  const lookUp = (en, ctx) => (ctx && RO[ctx + ':' + en]) || RO[en] || en;

  // --- What the server writes ---
  const patterns = Object.entries(RO_SERVER).map(([en, ro]) => ({
    ro,
    re: new RegExp('^' + en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/#/g, '(-?\\d+)').replace(/\\\*/g, '(.+)') + '$'),
  }));
  function server(text) {
    if (lang !== 'ro' || !text) return text;
    for (const {re, ro} of patterns) {
      const m = re.exec(text);
      if (!m) continue;
      let i = 0;
      return ro.replace(/[#*]/g, mark => mark === '#' ? m[++i] : server(m[++i]));
    }
    return text;
  }

  // --- Texts written in the page itself ---
  // Each is remembered in English the first time and written again on a switch.
  // Anything a script has replaced since is no longer in the page, so it is left alone.
  const fixed = [];
  function collect(root) {
    root.querySelectorAll('[data-i18n]').forEach(el => fixed.push({el, en: el.innerHTML.trim()}));
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode, up = node.parentElement, en = node.data.trim();
      if (!en || up.closest('script, style, [data-i18n], .lang') || !(lookUpKnown(en, up.dataset.ctx))) continue;
      fixed.push({node, en, ctx: up.dataset.ctx, pre: node.data.match(/^\s*/)[0], post: node.data.match(/\s*$/)[0]});
    }
    root.querySelectorAll('[title], [aria-label]').forEach(el => {
      for (const attr of ['title', 'aria-label']) {
        const en = el.getAttribute(attr);
        if (en && RO[en]) fixed.push({el, attr, en});
      }
    });
  }
  const lookUpKnown = (en, ctx) => (ctx && RO[ctx + ':' + en]) || RO[en];

  function write() {
    for (const f of fixed) {
      const text = lang === 'ro' ? lookUp(f.en, f.ctx) : f.en;
      if (f.node) f.node.data = f.pre + text + f.post;
      else if (f.attr) f.el.setAttribute(f.attr, text);
      else f.el.innerHTML = text;
    }
    document.querySelectorAll('[data-en]').forEach(el => { el.textContent = tr(el.dataset.en); });
  }

  // --- The switch ---
  const FLAGS = {
    ro: '<rect width="8" height="16" fill="#002B7F"/><rect x="8" width="8" height="16" fill="#FCD116"/><rect x="16" width="8" height="16" fill="#CE1126"/>',
    en: '<rect width="24" height="16" fill="#012169"/><path d="M0 0l24 16M24 0L0 16" stroke="#fff" stroke-width="3.2"/><path d="M0 0l24 16M24 0L0 16" stroke="#C8102E" stroke-width="1.3"/><path d="M12 0v16M0 8h24" stroke="#fff" stroke-width="5.4"/><path d="M12 0v16M0 8h24" stroke="#C8102E" stroke-width="3.2"/>',
  };
  const NAMES = {ro: 'Română', en: 'English'};
  function buildSwitch(root) {
    root.innerHTML = '<legend>Limba / Language</legend>' + ['ro', 'en'].map(l =>
      '<label title="' + NAMES[l] + '" lang="' + l + '"><input type="radio" name="lang" value="' + l + '"' + (l === lang ? ' checked' : '') + '>' +
      '<svg viewBox="0 0 24 16" aria-hidden="true">' + FLAGS[l] + '</svg><span>' + NAMES[l] + '</span></label>').join('');
    root.addEventListener('change', e => set(e.target.value));
  }

  function set(next) {
    if (!known(next) || next === lang) return;
    lang = next;
    html.lang = lang;
    try { localStorage.setItem('lang', lang); } catch (e) { /* storage may be blocked */ }
    write();
    listeners.forEach(fn => fn());
  }

  return {
    start() {
      document.querySelectorAll('.lang').forEach(buildSwitch);
      collect(html);
      if (lang === 'ro') write();
    },
    onChange: fn => listeners.push(fn),
    get lang() { return lang; },
    get locale() { return lang === 'ro' ? 'ro-RO' : 'en-GB'; },
    lookUp, server,
  };
})();

// tr('Battery'), tr('Last {0} minutes', 5)
function tr(en, ...values) {
  const text = I18N.lang === 'ro' ? I18N.lookUp(en) : en;
  return values.length ? text.replace(/\{(\d)\}/g, (_, i) => values[i]) : text;
}

// The same, for a word that needs its context: trIn('home', 'in use').
function trIn(ctx, en) {
  return I18N.lang === 'ro' ? I18N.lookUp(en, ctx) : en;
}

// A fixed text that a script puts on an element; it follows a later switch by itself.
function setTr(el, en) {
  el.dataset.en = en;
  el.textContent = tr(en);
}

// 4.24 in English, 4,24 in Romanian.
function num(value, digits) {
  const s = value.toFixed(digits);
  return I18N.lang === 'ro' ? s.replace('.', ',') : s;
}

I18N.start();
