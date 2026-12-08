# Climate Manager

[🇮🇹 Italiano](README.md) · 🇬🇧 English

A custom integration for Home Assistant that manages heating and cooling zones: one thermostat per zone, with valves, boiler, pump, air conditioner, time slots, windows and antifreeze.

Each zone becomes a `climate` entity plus a few supporting entities, and everything is configured from the UI, with no YAML. The integration also comes with dashboard cards.

<p align="center">
  <img src="docs/images/card-termostato.png" alt="Thermostat + schedule card" width="260">
  &nbsp;
  <img src="docs/images/card-cronotermostato.png" alt="Schedule card" width="260">
  &nbsp;
  <img src="docs/images/card-lucchetto.png" alt="Card locked by the padlock" width="260">
</p>

## Features

- **Choice of input:** temperature sensor or physical thermostat (closed contact = heat request).
- **Outputs:** one or more valves/relays, boiler start output, pump output, air conditioner.
- **Modes:** Off, Heat, Cool (with an air conditioner) and Auto (with time slots).
- **Source:** with an air conditioner, choose between Heating, Air conditioner winter, Air conditioner summer and Mixed.
- **Presets:** choose which valves stay active (useful when a zone has several valves).
- **Boiler setpoint:** a single setpoint shared by all zones using the same boiler, with an override value.
- **Time slots (programmable thermostat):** comfort inside the slots, reduced outside. They work with the sensor and the physical thermostat, for heating and cooling.
- **Blocking calendars:** if a calendar is active, the schedule is blocked (turns off or uses the reduced temperature), with an optional input to suspend the block on the fly.
- **Vacation mode:** an optional entity that, when active, forces the thermostat to Off and switches it back to Auto as soon as it turns off.
- **Windows:** if a window stays open longer than the delay, the zone is suspended.
- **Antifreeze:** below the set temperature the zone always heats, even when off.
- **Cards included:** a single thermostat + schedule card (with an optional padlock to lock the controls), an optional standalone schedule card, and the selector card.

## Installation

### HACS
1. HACS → Integrations → ⋮ menu → **Custom repositories**.
2. Paste `https://github.com/ichnusa82/climate_manager`, category *Integration*.
3. Install **Climate Manager** and restart Home Assistant.

### Manual
1. Copy the `custom_components/climate_manager` folder into `config/custom_components/`.
2. Restart Home Assistant.

Then go to **Settings → Devices & services → Add integration** and search for **Climate Manager**.

> **Updating:** after every update restart Home Assistant and reload the browser (on tablets running Fully Kiosk, clear the cache).

## Creating a thermostat

Add the integration once **for each zone**. The form asks for:

| Field | Meaning |
|---|---|
| Name | Zone name (must be unique) |
| Relays / valves | One or more `switch` or `input_boolean` to control |
| Input type | Temperature sensor or physical thermostat |
| Temperature sensor | Any `sensor` (Modbus probes included) |
| Physical thermostat contact | `binary_sensor`, `switch` or `input_boolean` |
| Inverted contact | Enable it if an open contact means heat request |
| Boiler / pump output | Optional: turned on when the zone calls for heat |
| Air conditioner | Optional: `climate`, `switch` or `input_boolean` entity |
| Boiler setpoint | Optional: `number` or `input_number` (for example the one read by the ESP8266) |
| Override entity / Override setpoint | When the entity is on, the boiler uses the override setpoint |
| Comfort / reduced temperature | Used in Auto, when heating, inside and outside the slots (default 20 / 17 °C) |
| Summer comfort / reduced temperature | Used in Auto with Air conditioner summer (default 26 / 28 °C) |
| Blocking calendars and mode | What to do when a calendar is active |
| Input that suspends the calendar block | Optional: a button/input that, outside the slots with a blocking calendar active, suspends the block on the first tap and restores it on the second (see [below](#blocking-calendars-and-bypass)) |
| Relay to activate while the block is suspended | Optional: turned on while the block is suspended by the input above |
| Vacation entity | Optional: a calendar, switch, `input_boolean` or `binary_sensor`. While it is on the thermostat stays Off; as soon as it turns off, it switches back to Auto |
| Window sensor / Delay | Opening sensors and minutes before suspending |
| Antifreeze temperature | Below this temperature the zone always heats. 0 = disabled |
| Enable cooling mode | Shows the Cool mode and the Air conditioner summer source (needs the air conditioner) |
| Hot / cold tolerance | Switch-on and switch-off hysteresis |
| Minimum cycle | Minimum on/off time in minutes, 0 = disabled |
| Minimum / maximum temperature | Thermostat limits (default 15 and 30 °C) |

All settings can be changed later: **Devices & services → Climate Manager → Configure**.

## Entities

Each zone's device contains:

**Controls**
- The **thermostat** (`climate`), with presets for the valves.
- **Heat - cool source:** only when an air conditioner is configured.
- **Boiler setpoint:** only when the setpoint is configured. It is shared: other zones using the same boiler create it disabled.
- A **"… enabled"** switch for each valve, when the zone has at least two. It excludes a valve without changing preset.

**Configuration (slot editor for dashboards)**
As an alternative to the schedule card, these entities manage the slots one at a time:

1. 01 Slot: picks the slot to edit, or "New slot"
2. 02–08 Slot Monday … Sunday: the days
3. 09 Time slot start
4. 10 Time slot end
5. 11 Save time slot
6. 12 Delete slot
7. 13 Delete all slots

To create a slot: keep "New slot", turn on the days, set start and end, press **Save**. To edit one: pick it in the selector, change the values and press **Save**. If the end is before the start, the slot crosses midnight.

These entities are in the *Configuration* section and do not appear in auto-generated dashboards.

## How it works

### Modes
- **Heat:** heats towards the manually set temperature, using the chosen source.
- **Cool:** cools with the air conditioner towards the manually set temperature. Presets are hidden, because the valves are not used.
- **Auto:** follows the time slots (at least one slot is needed). Inside the slots it uses the comfort temperature, outside the reduced one. A manual change lasts until the next slot change.
- **Off:** everything stops, except antifreeze.

### Source (thermostats with an air conditioner)
| Source | What it does |
|---|---|
| Heating | Heats with the boiler system (boiler, pump, valves) |
| Air conditioner winter | Heats with the air conditioner |
| Air conditioner summer | Cools with the air conditioner |
| Mixed | Heating and air conditioner heat together |

- Switching to **Heat**, Air conditioner summer becomes Air conditioner winter; in Heat, Air conditioner summer cannot be selected.
- Switching to **Cool**, the source becomes Air conditioner summer, the only one available.
- In **Auto** any source can be chosen: with Air conditioner summer the schedule cools with the summer temperatures, with the other sources it heats.
- Air conditioner summer exists only when cooling mode is enabled. Without an air conditioner there is no cooling.

### Thermostat with a sensor
It heats when the temperature drops below the target minus the *cold tolerance* and stops when it rises above the target plus the *hot tolerance*. Cooling works the other way round. The minimum cycle prevents switching too often.

### Physical thermostat
The contact decides: the zone works when the contact calls. In Auto the contact is only followed inside the slots; outside the slots the zone stays off. The air conditioner runs in heating or cooling according to the source.

### Boiler, pump and setpoint
The boiler and the pump turn on when at least one zone calls for heat with the heating system (Heating or Mixed), never when cooling. The boiler setpoint is shared: when the override entity is on, the override setpoint is written.

### Priority
Antifreeze comes first, then open window and blocking calendar, then the normal rules.

### Blocking calendars and bypass

With an **input that suspends the block** configured (typically a physical button or an `input_button`), the behaviour is:

- **Inside a slot, or with vacation mode active** (and the bypass isn't already active): the button does nothing.
- **Outside the slots, with a blocking calendar active:** the first tap suspends the block (the thermostat switches from Auto to Heat and, if configured, turns on the bypass relay); the second tap restores the block (back to Auto, relay off).
- **Bypass already active:** the button always deactivates it, even if vacation mode turns on in the meantime — it switches the thermostat back to Auto and turns off the relay.
- While vacation mode is active, the bypass relay stays off regardless, even if the bypass is "logically" active.

### Vacation mode

With a **vacation entity** configured, turning it on immediately switches the thermostat to Off (antifreeze excluded); turning it off switches it back to Auto. Handy for longer absences, without having to touch the blocking calendars or the schedule.

## Dashboard cards

The cards are loaded automatically with the integration: no resources to add.

> In the examples, replace the entity IDs with yours: you find them in the zone's device, under **Settings → Devices & services → Climate Manager**. For example, the Source of the "Salone" zone is `select.salone_heat_cool_source` with Home Assistant in English and `select.salone_sorgente_caldo_freddo` in Italian.

> If you previously copied `climate-manager-card.js` into `/config/www`, remove the `/local/climate-manager-card.js` resource from the dashboard and delete the file.

### Thermostat + Schedule (recommended card)

A single card with two tabs at the top, **Thermostat** and **Schedule**: the dial with a draggable setpoint, mode buttons, source, presets and a status row on one side, the schedule on the other — no need for two separate cards. The selected tab is remembered for that card.

An optional **padlock** at the top locks the dial, buttons and settings: one tap to lock, a long press (about half a second) on the padlock to unlock, to avoid accidental locks or unlocks.

```yaml
type: custom:climate-manager-full-card
entity: climate.salone
name: Living room               # optional
show_modes: true                # optional
show_presets: true               # optional
lock_enabled: true               # optional: shows the padlock
show_schedule_tab: true          # optional: set to false if you use a separate Schedule card
show_week: true                  # optional: week overview in the Schedule tab
selects:                         # optional: buttons for one or more selects
  - select.salone_sorgente_caldo_freddo
entities:                        # optional: status row
  - entity: switch.caldaia
    name: Boiler
  - binary_sensor.finestra_salone
```

If you'd rather keep the schedule on its own card (for example to see it without switching tabs), set `show_schedule_tab: false` and add the Schedule card below.

### Selector
Buttons for any `select` or `input_select`, in the same style.

```yaml
type: custom:climate-manager-select-card
entity: select.salone_sorgente_caldo_freddo
```

The Source options have fixed icons: Heating `mdi:water-boiler`, Air conditioner winter `mdi:sun-snowflake-variant`, Air conditioner summer `mdi:snowflake`, Mixed `mdi:fire-circle`. Use `icons:` to pick different ones.

### Schedule (optional, as a separate card)

A list of editable time slots for each day (start and end time), with a week overview. It's the same schedule already included in the **Schedule** tab of the unified card: use this separate card only if you'd rather see it without switching tabs, and in that case turn off `show_schedule_tab` on the unified card to avoid showing it twice.

```yaml
type: custom:climate-manager-schedule-card
entity: climate.salone
show_week: true     # week overview (optional)
title: Living room  # optional
```

## `set_schedule` action

Sets all the slots of a thermostat at once (used by the schedule card):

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

An end of `00:00` means midnight. The current schedule is in the thermostat's `schedule` attribute.

## Options (Configure menu)

- **Settings and valves**
- **Add / Edit / Reorder / Delete presets** (with at least two valves)
- **Add / Edit / Delete time slots**

## Languages

Italian and English, following the Home Assistant language.

## FAQ

**The boiler setpoint goes back to 28.** It is the minimum allowed value. It happens when no zone calls for heat and there is no saved value: check that the override entity and the setpoint are the right ones.

**In Auto the physical thermostat does not turn anything on.** Inside a slot the zone only works if the contact calls as well.

**I don't see the Cool mode.** An air conditioner must be configured and *Enable cooling mode* must be on.

**I can't find the old thermostat card or the peg-style one in "Add card" anymore.** They've been retired: there is now a single **Thermostat + Schedule** card (`custom:climate-manager-full-card`) that replaces both, plus the Schedule card if you'd rather keep the schedule separate. Existing YAML dashboards using `type: custom:climate-manager-card` or `custom:climate-manager-schedule-card` keep working — only the old peg-style card is no longer available.

**The card does not update after an update.** Reload the browser; on the tablet clear the Fully Kiosk cache.

**I renamed a zone and the entity IDs stayed the same.** Home Assistant does not rename existing entity IDs. Change them from the entity settings.

## Known limitations

The integration is being tested on a real system, but not yet on different setups. Please report issues in the repository.

## License

MIT
