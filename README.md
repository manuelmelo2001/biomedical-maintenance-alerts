# Biomedical Maintenance & Calibration Alerts

**A free, no-install tool that reminds biomedical engineering teams when preventive maintenance and calibrations are due.** Built on Google Sheets and Google Apps Script.

*[Versión en español más abajo](#español)*

![Example of an automatic reminder email (simulated data)](docs/email-preview.png)

## The problem

Healthcare providers in Colombia must run a preventive maintenance programme for their biomedical equipment (Resolution 3100 of 2019), and measuring devices must keep their calibration up to date (Decree 1595 of 2015). Many institutions with limited resources still track these dates on paper or in static spreadsheets, so tasks get missed and traceability is weak.

## What it does

- **One control sheet per activity** (maintenance, calibration) with each device's site, service, location, brand, model, due date and frequency.
- **Traffic-light status** calculated from the days left: `OK` (more than 7 days) → `PRIMER AVISO` (6–7) → `SEGUNDO AVISO` (4–5) → `TERCER AVISO` (1–3) → `URGENTE` (0 or overdue).
- **Grouped emails, sent once a day:** devices that share a status and due date go in a single email with a table and a link back to the sheet.
- **No duplicate reminders:** each status is notified once; the sheet records the last status sent and when. `URGENTE` repeats daily until the task is done.
- **One-click reset:** ticking the *done* checkbox moves the due date forward by the device's frequency (monthly, bimonthly, quarterly, six-monthly or yearly) and restarts the cycle.

![Control sheet with traffic-light statuses (simulated data)](docs/sheet-preview.png)

## Results of the pilot test

Validated in a simulated environment with two sheets of 80 devices each (160 records, all fictitious), running the daily trigger for four days.

| Day | Maintenance emails | Calibration emails | Total |
| --- | :-: | :-: | :-: |
| 1 | 3 | 3 | 6 |
| 3 | 2 | 2 | 4 |
| 4 | 1 | 1 | 2 |
| **Total** | **6** | **6** | **12** |

- **12 of 12 expected emails sent**: no missing or duplicate reminders.
- **13.3 devices per email** on average thanks to grouping.
- **About 87.5% less time** than writing and sending the reminders by hand (estimated: ~40 min manually vs ~5 min with the tool).

**Limitations.** The test used simulated data, not a real hospital inventory, and the tool depends on Google's cloud services being available. A real deployment should be measured with indicators such as corrective maintenance avoided, response times and equipment availability.

## Set up

1. Create a Google Sheet and import [`sample-data/mantenimientos.csv`](sample-data/mantenimientos.csv) (or your own inventory with the same 17 columns, A–Q).
2. Add these formulas in row 2 and fill them down (use `;` instead of `,` if your Sheets locale uses a decimal comma):
   - **K – FECHA:** `=DATE(H2, I2, J2)`
   - **L – DÍAS:** `=K2 - TODAY()`
   - **M – ESTADO:** `=IFS(L2>7, "OK", L2>=6, "PRIMER AVISO", L2>=4, "SEGUNDO AVISO", L2>=1, "TERCER AVISO", TRUE, "URGENTE")`
3. Turn column Q into checkboxes (*Insert → Checkbox*). Optionally, add conditional formatting on column M for the traffic-light colours.
4. Open *Extensions → Apps Script*, paste [`Code.gs`](Code.gs) and set `CONFIG.DESTINATARIO` (recipient) and `CONFIG.ACTIVIDAD`.
5. Run `crearActivadorDiario` once and authorise the script. From then on, `EnviarCorreos` runs every day.
6. Repeat with a second sheet for calibrations ([`sample-data/calibraciones.csv`](sample-data/calibraciones.csv), `ACTIVIDAD: "calibración"`).

## Stack

Google Sheets · Google Apps Script (JavaScript) · GmailApp · time-driven triggers.

## Regulatory context (Colombia)

- Resolution 3100 of 2019: preventive maintenance programme as a requirement for enabling health services.
- Decree 4725 of 2005: technical documentation for medical devices, including maintenance and calibration.
- Decree 1595 of 2015: legal metrology for measuring instruments, including medical devices.

---

## Español

**Herramienta gratuita y sin instalación que avisa al equipo de ingeniería biomédica cuándo vencen los mantenimientos preventivos y las calibraciones**, construida con Google Sheets y Google Apps Script.

- Una hoja de control por actividad (mantenimiento y calibración) con sucursal, sede, servicio, ubicación, marca, modelo, fecha programada y periodicidad.
- Estado en semáforo según los días restantes: OK, primer aviso, segundo aviso, tercer aviso y urgente.
- Un correo diario por grupo de equipos con el mismo estado y fecha, con tabla y enlace a la hoja.
- Cada estado se notifica una sola vez; el urgente se repite hasta que la tarea se marca como realizada.
- Al marcar la casilla de realizado, la fecha avanza según la periodicidad y el ciclo se reinicia.

**Prueba piloto** con 160 equipos simulados durante cuatro días: 12 de 12 correos esperados enviados, sin duplicados, 13,3 equipos por correo en promedio y una reducción estimada del 87,5 % en el tiempo de gestión frente al método manual. Los pasos de instalación están en la sección *Set up*.

---

Built by [Manuel Melo](https://manuelmelo2001.github.io/), Biomedical Engineer. All data in this repository is simulated.
