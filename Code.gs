/**
 * Biomedical Maintenance & Calibration Alerts — Google Apps Script
 * Recordatorios automáticos de mantenimiento preventivo y calibración de equipos biomédicos.
 *
 * Cómo funciona
 *  1. Cada fila de la hoja es un equipo. La columna M (ESTADO) se calcula con una fórmula según
 *     los días que faltan para la fecha programada: OK, PRIMER AVISO, SEGUNDO AVISO, TERCER AVISO o URGENTE.
 *  2. EnviarCorreos() se ejecuta una vez al día (activador). Agrupa los equipos que comparten
 *     estado y fecha y envía UN correo por grupo con una tabla de los equipos.
 *  3. Cada estado se notifica una sola vez: la columna N guarda el último estado enviado.
 *     URGENTE se reenvía cada día hasta que la actividad se marque como realizada.
 *  4. Al marcar la casilla de la columna Q, onEdit() calcula la próxima fecha según la
 *     periodicidad (columna P), limpia el historial de envío y desmarca la casilla.
 *
 * Columnas (fila 1 = encabezados)
 *  A SUCURSAL · B SEDE · C SERVICIO · D UBICACIÓN · E EQUIPO · F MARCA · G MODELO
 *  H AÑO · I MES · J DÍA · K FECHA · L DÍAS · M ESTADO · N ÚLTIMO ESTADO ENVIADO
 *  O FECHA DE ENVÍO · P PERIODICIDAD · Q REALIZADO (casilla)
 *
 * Usa una copia de este script en cada hoja (mantenimientos y calibraciones) y ajusta CONFIG.
 */

const CONFIG = {
  DESTINATARIO: "responsable.mantenimiento@ejemplo.com", // correo(s) del responsable, separados por coma
  ACTIVIDAD: "mantenimiento",                            // "mantenimiento" o "calibración" (va en el asunto)
  HORA_EJECUCION: 7,                                     // hora del envío diario (0–23)
};

// Índices de columna (base 1) — coinciden con la estructura descrita arriba
const COL = {
  SUCURSAL: 1, SEDE: 2, SERVICIO: 3, UBICACION: 4, EQUIPO: 5, MARCA: 6, MODELO: 7,
  ANIO: 8, MES: 9, DIA: 10, FECHA: 11, DIAS: 12, ESTADO: 13,
  ULTIMO_ENVIADO: 14, FECHA_ENVIO: 15, PERIODICIDAD: 16, REALIZADO: 17,
};

/** Revisa la hoja y envía un correo por cada grupo (estado + fecha) que deba notificarse. */
function EnviarCorreos() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  const hoja = libro.getSheets()[0];
  const ultimaFila = hoja.getLastRow();
  if (ultimaFila < 2) return;

  // Lectura en bloque: una sola llamada en lugar de una por celda
  const filas = hoja.getRange(2, 1, ultimaFila - 1, COL.REALIZADO).getValues();
  const grupos = {};

  filas.forEach((r, i) => {
    const estado = r[COL.ESTADO - 1];
    const ultimoEnviado = r[COL.ULTIMO_ENVIADO - 1];
    if (!estado || estado === "OK") return;

    // URGENTE se envía siempre; los demás avisos solo si cambió el estado
    const debeEnviar = estado === "URGENTE" || estado !== ultimoEnviado;
    if (!debeEnviar) return;

    const fecha = r[COL.FECHA - 1];
    const clave = estado + "|" + fecha;
    (grupos[clave] = grupos[clave] || []).push({
      fila: i + 2,
      sucursal: r[COL.SUCURSAL - 1],
      sede: r[COL.SEDE - 1],
      servicio: r[COL.SERVICIO - 1],
      ubicacion: r[COL.UBICACION - 1],
      equipo: r[COL.EQUIPO - 1],
      marca: r[COL.MARCA - 1],
      modelo: r[COL.MODELO - 1],
      estado: estado,
      diasRestantes: r[COL.DIAS - 1],
    });
  });

  Object.keys(grupos).forEach((clave) => {
    const datos = grupos[clave];
    const estado = datos[0].estado;
    const diasRestantesGrupo = Math.min(...datos.map((d) => d.diasRestantes));

    let mensaje = "<div style='font-family: Arial, sans-serif;'>";
    mensaje += "<p>Cordial saludo,</p>";
    mensaje += "<p>Los siguientes equipos se encuentran en: <b>" + estado + "</b>.<br>";
    mensaje += "Faltan <b>" + diasRestantesGrupo + " días</b> para su ejecución.</p>";
    mensaje += "<p>Link para actualizar fecha: <a href='" + libro.getUrl() + "'>Abrir hoja de control</a></p>";
    mensaje += generarTablaHTML(datos);
    mensaje += "</div>";

    GmailApp.sendEmail(
      CONFIG.DESTINATARIO,
      "Aviso de " + CONFIG.ACTIVIDAD + ": " + estado,
      "",
      { htmlBody: mensaje }
    );

    // Registra el estado notificado y la fecha de envío en cada fila del grupo
    datos.forEach((d) => {
      hoja.getRange(d.fila, COL.ULTIMO_ENVIADO).setValue(d.estado);
      hoja.getRange(d.fila, COL.FECHA_ENVIO).setValue(new Date());
    });
  });
}

/** Tabla HTML con los equipos del grupo, para el cuerpo del correo. */
function generarTablaHTML(datos) {
  const esc = (v) => String(v).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  let html = "<table border='1' cellpadding='5' cellspacing='0' style='border-collapse:collapse;'>";
  html += "<tr style='background-color:#f2f2f2; font-weight:bold;'>";
  html += "<td>Sucursal</td><td>Sede</td><td>Servicio</td><td>Ubicación</td><td>Equipo</td><td>Marca</td><td>Modelo</td><td>Estado</td></tr>";
  datos.forEach((d) => {
    html += "<tr><td>" + [d.sucursal, d.sede, d.servicio, d.ubicacion, d.equipo, d.marca, d.modelo, d.estado].map(esc).join("</td><td>") + "</td></tr>";
  });
  return html + "</table>";
}

/**
 * Al marcar la casilla REALIZADO (columna Q): calcula la próxima fecha según la periodicidad,
 * limpia el último estado y la fecha de envío para reiniciar el ciclo, y desmarca la casilla.
 */
function onEdit(e) {
  const hoja = e.source.getActiveSheet();
  const fila = e.range.getRow();
  const col = e.range.getColumn();
  if (col !== COL.REALIZADO || fila < 2 || e.range.getValue() !== true) return;

  const frecuencia = String(hoja.getRange(fila, COL.PERIODICIDAD).getValue()).toUpperCase();
  if (!frecuencia) return;

  const anio = hoja.getRange(fila, COL.ANIO).getValue();
  const mes = hoja.getRange(fila, COL.MES).getValue();
  const dia = hoja.getRange(fila, COL.DIA).getValue();
  const fecha = new Date(anio, mes - 1, dia);

  const meses = { MENSUAL: 1, BIMESTRAL: 2, TRIMESTRAL: 3, SEMESTRAL: 6, ANUAL: 12 }[frecuencia];
  if (!meses) return;
  fecha.setMonth(fecha.getMonth() + meses);

  hoja.getRange(fila, COL.ANIO).setValue(fecha.getFullYear());
  hoja.getRange(fila, COL.MES).setValue(fecha.getMonth() + 1);
  hoja.getRange(fila, COL.DIA).setValue(fecha.getDate());
  hoja.getRange(fila, COL.ULTIMO_ENVIADO).clearContent();
  hoja.getRange(fila, COL.FECHA_ENVIO).clearContent();
  hoja.getRange(fila, COL.REALIZADO).setValue(false);
}

/** Ejecutar una vez: crea el activador diario de EnviarCorreos (sin duplicarlo). */
function crearActivadorDiario() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === "EnviarCorreos")
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("EnviarCorreos").timeBased().everyDays(1).atHour(CONFIG.HORA_EJECUCION).create();
}
