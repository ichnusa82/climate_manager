# Climate Manager

🇮🇹 Italiano · [🇬🇧 English](README.en.md)

Integrazione personalizzata per Home Assistant che gestisce le zone di riscaldamento e raffrescamento: un termostato per ogni zona, con valvole, caldaia, pompa, climatizzatore, fasce orarie, finestre e antigelo.

Ogni zona diventa un'entità `climate` più alcune entità di supporto, e si configura tutta da interfaccia, senza YAML. Con l'integrazione arrivano anche le card per la dashboard.

<p align="center">
  <img src="docs/images/card-termostato.png" alt="Card termostato + programma" width="260">
  &nbsp;
  <img src="docs/images/card-cronotermostato.png" alt="Card cronotermostato" width="260">
  &nbsp;
  <img src="docs/images/card-lucchetto.png" alt="Card bloccata dal lucchetto" width="260">
</p>

## Cosa fa

- **Ingresso a scelta:** sensore di temperatura oppure termostato fisico (contatto chiuso = richiesta di calore).
- **Uscite:** una o più valvole/relè, uscita di accensione caldaia, uscita pompa, climatizzatore.
- **Modalità:** Spento, Caldo, Freddo (con climatizzatore) e Auto (con fasce orarie).
- **Sorgente:** con il climatizzatore si sceglie tra Riscaldamento, Climatizzatore Inverno, Climatizzatore Estate e Misto.
- **Preset:** per scegliere quali valvole tenere attive (utile se una zona ha più elettrovalvole).
- **Setpoint caldaia:** un setpoint unico, condiviso da tutte le zone con la stessa caldaia, con valore di override.
- **Fasce orarie (cronotermostato):** comfort dentro le fasce, ridotta fuori. Funzionano con la sonda e con il termostato fisico, in caldo e in freddo.
- **Calendari di blocco:** se un calendario è attivo, il programma si blocca (spegne o usa la temperatura ridotta), con un ingresso opzionale per sospendere il blocco al volo.
- **Modalità vacanze:** un'entità opzionale che, quando attiva, forza il termostato su Spento e lo rimette in Auto appena si disattiva.
- **Finestre:** se una finestra resta aperta oltre il ritardo, la zona si sospende.
- **Antigelo:** sotto la temperatura impostata scalda sempre, anche da spento.
- **Card incluse:** card unica termostato + programma (con lucchetto opzionale per bloccare la regolazione), cronotermostato separato (facoltativo) e selettore.

## Installazione

### HACS
1. HACS → Integrazioni → menu ⋮ → **Repository personalizzati**.
2. Incolla `https://github.com/ichnusa82/climate_manager`, categoria *Integrazione*.
3. Installa **Climate Manager** e riavvia Home Assistant.

### Manuale
1. Copia la cartella `custom_components/climate_manager` in `config/custom_components/`.
2. Riavvia Home Assistant.

Poi vai in **Impostazioni → Dispositivi e servizi → Aggiungi integrazione** e cerca **Climate Manager**.

> **Aggiornamento:** dopo ogni aggiornamento riavvia Home Assistant e ricarica il browser (sui tablet con Fully Kiosk svuota la cache).

## Creare un termostato

Aggiungi l'integrazione una volta **per ogni zona**. Il modulo chiede:

| Campo | Significato |
|---|---|
| Nome | Nome della zona (deve essere unico) |
| Relè / elettrovalvole | Uno o più `switch` o `input_boolean` da comandare |
| Tipo di ingresso | Sensore di temperatura o termostato fisico |
| Sensore di temperatura | Qualsiasi `sensor` (anche sonde Modbus) |
| Contatto del termostato fisico | `binary_sensor`, `switch` o `input_boolean` |
| Contatto invertito | Attivalo se il contatto aperto significa richiesta di calore |
| Uscita caldaia / pompa | Opzionali: si accendono quando la zona chiede calore |
| Climatizzatore | Opzionale: entità `climate`, `switch` o `input_boolean` |
| Setpoint caldaia | Opzionale: `number` o `input_number` (per esempio quello letto dall'ESP8266) |
| Entità di override / Setpoint di override | Se l'entità è accesa, la caldaia usa il setpoint di override |
| Temperatura comfort / ridotta | Usate in Auto, in caldo, dentro e fuori dalle fasce (di default 20 / 17 °C) |
| Temperatura comfort / ridotta estate | Usate in Auto con Climatizzatore Estate (di default 26 / 28 °C) |
| Calendari di blocco e modalità | Cosa fare quando un calendario è attivo |
| Ingresso che sospende il blocco da calendario | Opzionale: pulsante/ingresso che, fuori fascia con un calendario di blocco attivo, sospende il blocco al primo tocco e lo ripristina al secondo (vedi [sotto](#calendari-di-blocco-e-bypass)) |
| Relè da attivare mentre il blocco è sospeso | Opzionale: si accende mentre il blocco è sospeso dall'ingresso qui sopra |
| Entità vacanze | Opzionale: calendario, switch, `input_boolean` o `binary_sensor`. Finché è accesa il termostato resta su Spento; appena si spegne torna in Auto |
| Sensore Finestra / Ritardo | Sensori di apertura e minuti prima di sospendere |
| Antigelo Temperatura | Sotto questa temperatura scalda sempre. 0 = disattivato |
| Abilita modalità freddo | Mostra la modalità Freddo e la sorgente Climatizzatore Estate (serve il climatizzatore) |
| Tolleranza caldo / freddo | Isteresi di accensione e spegnimento |
| Ciclo minimo di accensione | Minuti minimi di accensione, 0 = disattivato |
| Temperatura minima / massima | Limiti del termostato (di default 15 e 30 °C) |

Tutte le impostazioni si possono cambiare dopo: **Dispositivi e servizi → Climate Manager → Configura**.

## Entità create

Per ogni zona trovi nel dispositivo:

**Controlli**
- Il **termostato** (`climate`), con i preset per le valvole.
- **Sorgente caldo - freddo:** solo se è configurato un climatizzatore.
- **Setpoint caldaia:** solo se è configurato il setpoint. È unico: le altre zone con la stessa caldaia lo creano disabilitato.
- Un interruttore **«… attiva»** per ogni valvola, se la zona ne ha almeno due. Serve a escludere una valvola senza cambiare preset.

**Configurazione (editor delle fasce da dashboard)**
In alternativa alla card cronotermostato, queste entità permettono di gestire le fasce una alla volta:

1. 01 Fascia: sceglie quale fascia modificare, oppure «Nuova fascia»
2. 02–08 Fascia Lunedì … Domenica: i giorni
3. 09 Inizio fascia oraria
4. 10 Fine fascia oraria
5. 11 Salva fascia oraria
6. 12 Elimina fascia
7. 13 Elimina tutte le fasce

Per creare una fascia: lascia «Nuova fascia», attiva i giorni, imposta inizio e fine, premi **Salva**. Per modificarne una: sceglila dal selettore, cambia i valori e premi **Salva**. Se la fine è prima dell'inizio, la fascia passa la mezzanotte.

Queste entità sono nella sezione *Configurazione* e non compaiono nelle dashboard generate in automatico.

## Come funziona

### Modalità
- **Caldo:** scalda verso la temperatura impostata a mano, con la sorgente scelta.
- **Freddo:** raffresca con il climatizzatore verso la temperatura impostata a mano. I preset non si mostrano, perché le valvole non lavorano.
- **Auto:** segue le fasce orarie (serve almeno una fascia). Dentro le fasce usa la temperatura comfort, fuori la ridotta. Se cambi la temperatura a mano, la modifica vale fino al prossimo cambio di fascia.
- **Spento:** tutto fermo, salvo l'antigelo.

### Sorgente (termostati con climatizzatore)
| Sorgente | Cosa fa |
|---|---|
| Riscaldamento | Scalda con l'impianto della caldaia (caldaia, pompa, valvole) |
| Climatizzatore Inverno | Scalda con il climatizzatore |
| Climatizzatore Estate | Raffresca con il climatizzatore |
| Misto | Scaldano insieme riscaldamento e climatizzatore |

- Passando a **Caldo**, Climatizzatore Estate diventa Climatizzatore Inverno; in Caldo Climatizzatore Estate non si può scegliere.
- Passando a **Freddo** la sorgente diventa Climatizzatore Estate, l'unica disponibile.
- In **Auto** si sceglie liberamente: con Climatizzatore Estate il programma raffresca con le temperature estive, con le altre sorgenti scalda.
- Climatizzatore Estate c'è solo se la modalità freddo è abilitata. Senza climatizzatore non si raffresca mai.

### Termostato con sonda
Scalda quando la temperatura scende sotto l'obiettivo meno la *tolleranza freddo* e si ferma quando supera l'obiettivo più la *tolleranza caldo*. Il freddo fa lo stesso al contrario. Il ciclo minimo evita accensioni troppo ravvicinate.

### Termostato fisico
Decide il contatto: la zona lavora quando il contatto chiede. In Auto il contatto è ascoltato solo dentro le fasce; fuori fascia la zona resta ferma. Il climatizzatore si accende in caldo o in freddo secondo la sorgente.

### Caldaia, pompa e setpoint
La caldaia e la pompa si accendono quando almeno una zona chiede calore con il riscaldamento (Riscaldamento o Misto), mai in raffrescamento. Il setpoint caldaia è unico: se l'entità di override è accesa, viene scritto il setpoint di override.

### Priorità
L'antigelo ha la precedenza su tutto, poi vengono finestra aperta e blocco calendario, infine le regole normali.

### Calendari di blocco e bypass

Con un **ingresso che sospende il blocco** configurato (tipicamente un pulsante fisico o un `input_button`), il comportamento è:

- **In fascia oraria, oppure con le vacanze attive** (e il bypass non è già attivo): il pulsante non fa nulla.
- **Fuori fascia oraria, con un calendario di blocco attivo:** il primo tocco sospende il blocco (il termostato passa da Auto a Caldo e, se configurato, accende il relè di bypass); il secondo tocco ripristina il blocco (torna in Auto e spegne il relè).
- **Bypass già attivo:** il pulsante lo disattiva sempre, anche se nel frattempo si attivano le vacanze — riporta il termostato in Auto e spegne il relè.
- Se le vacanze sono attive, il relè di bypass resta comunque spento, anche a bypass "logicamente" attivo.

### Modalità vacanze

Con un'**entità vacanze** configurata, quando si accende il termostato va subito su Spento (antigelo escluso); quando si spegne torna in Auto. Utile per i periodi di assenza prolungata, senza dover toccare i calendari di blocco o il programma.

## Card per la dashboard

Le card si caricano in automatico con l'integrazione: non serve aggiungere risorse.

> Negli esempi sostituisci gli entity ID con i tuoi: li trovi nel dispositivo della zona, in **Impostazioni → Dispositivi e servizi → Climate Manager**. Per esempio la Sorgente della zona «Salone» è `select.salone_sorgente_caldo_freddo` con Home Assistant in italiano e `select.salone_heat_cool_source` in inglese.

> Se in passato hai copiato `climate-manager-card.js` in `/config/www`, togli la risorsa `/local/climate-manager-card.js` dalla dashboard e cancella il file.

### Termostato + Programma (card consigliata)

Un'unica card con due tab in alto, **Termostato** e **Programma**: il quadrante con setpoint trascinabile, pulsanti delle modalità, sorgente, preset e riga di stato da un lato, il cronotermostato dall'altro — senza dover aggiungere due card separate. Il tab scelto resta memorizzato per quella card.

Un **lucchetto** opzionale in alto blocca quadrante, pulsanti e impostazioni: un tocco per bloccare, una pressione prolungata (circa mezzo secondo) sul lucchetto per sbloccare, per evitare blocchi o sblocchi accidentali.

```yaml
type: custom:climate-manager-full-card
entity: climate.salone
name: Salone                   # facoltativo
show_modes: true               # facoltativo
show_presets: true             # facoltativo
lock_enabled: true             # facoltativo: mostra il lucchetto
show_schedule_tab: true        # facoltativo: false se usi una card Cronotermostato separata
show_week: true                # facoltativo: riepilogo della settimana nel tab Programma
selects:                       # facoltativo: pulsanti per uno o più select
  - select.salone_sorgente_caldo_freddo
entities:                      # facoltativo: riga di stato
  - entity: switch.caldaia
    name: Caldaia
  - binary_sensor.finestra_salone
```

Se preferisci tenere il programma su una card a parte (per esempio per vederlo senza cambiare tab), imposta `show_schedule_tab: false` e aggiungi la card Cronotermostato qui sotto.

### Selettore
Pulsanti per qualsiasi `select` o `input_select`, nello stesso stile.

```yaml
type: custom:climate-manager-select-card
entity: select.salone_sorgente_caldo_freddo
```

Le voci della Sorgente hanno icone fisse: Riscaldamento `mdi:water-boiler`, Climatizzatore Inverno `mdi:sun-snowflake-variant`, Climatizzatore Estate `mdi:snowflake`, Misto `mdi:fire-circle`. Con `icons:` puoi sceglierne altre.

### Cronotermostato (facoltativo, come card separata)

Un elenco di fasce orarie modificabili direttamente per ogni giorno (orario di inizio e fine), con riepilogo della settimana. È lo stesso programma già incluso nel tab **Programma** della card unica: usa questa card a parte solo se preferisci vederlo senza cambiare tab, e in quel caso disattiva `show_schedule_tab` nella card unica per non duplicarlo.

```yaml
type: custom:climate-manager-schedule-card
entity: climate.salone
show_week: true   # riepilogo della settimana (facoltativo)
title: Salone     # facoltativo
```

## Azione `set_schedule`

Imposta tutte le fasce di un termostato in un colpo solo (è quella usata dalla card cronotermostato):

```yaml
action: climate_manager.set_schedule
target:
  entity_id: climate.salone
data:
  slots:
    - days: [mon, tue, wed, thu, fri]
      start: "06:30"
      end: "08:30"
    - days: [sat, sun]
      start: "08:00"
      end: "22:00"
```

Una fine `00:00` vale mezzanotte. Il programma attuale è nell'attributo `schedule` del termostato.

## Opzioni (menu Configura)

- **Impostazioni e valvole**
- **Aggiungi / Modifica / Cambia l'ordine / Elimina preset** (con almeno due valvole)
- **Aggiungi / Modifica / Elimina fasce orarie**

## Lingue

Italiano e inglese, secondo la lingua di Home Assistant.

## Domande frequenti

**Il setpoint caldaia torna a 28.** È il valore minimo ammesso. Succede se nessuna zona chiede calore e non c'è un valore salvato: controlla che l'entità di override e il setpoint siano quelli giusti.

**In Auto il termostato fisico non accende niente.** Dentro la fascia la zona lavora solo se anche il contatto chiede.

**Non vedo la modalità Freddo.** Serve un climatizzatore configurato e l'opzione *Abilita modalità freddo* attiva.

**Non trovo più la vecchia card termostato o quella a cavalieri in "Aggiungi card".** Sono state ritirate: ora c'è un'unica card **Termostato + Programma** (`custom:climate-manager-full-card`) che le sostituisce entrambe, più la card Cronotermostato se preferisci il programma separato. Le dashboard YAML con `type: custom:climate-manager-card` o `custom:climate-manager-schedule-card` esistenti continuano a funzionare: solo la vecchia card a cavalieri non è più disponibile.

**La card non si aggiorna dopo un aggiornamento.** Ricarica il browser; sul tablet svuota la cache di Fully Kiosk.

**Ho cambiato nome a una zona e gli entity ID sono rimasti vecchi.** Home Assistant non rinomina gli entity ID esistenti. Cambiali dalle impostazioni dell'entità.

## Limiti noti

L'integrazione è in prova su un impianto reale, ma non ancora su impianti diversi. Segnala i problemi nel repository.

## Licenza

MIT
