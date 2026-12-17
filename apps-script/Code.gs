/**
 * SDR Console <-> Google Sheet bridge.
 *
 * SETUP
 * 1. Open the sheet -> Extensions -> Apps Script -> paste this whole file -> Save.
 * 2. (Optional but recommended) Project Settings -> Script properties -> add
 *      API_TOKEN = <any long random string>
 *    and put the same value in the dashboard's .env.local as SHEET_API_TOKEN.
 * 3. Deploy -> New deployment -> type "Web app"
 *      Execute as: Me        Who has access: Anyone
 *    Authorize when asked, then copy the Web app URL (ends in /exec).
 * 4. In the dashboard's .env.local set:  SHEET_API_URL=<that /exec URL>
 *    Restart `pnpm dev`. The Calling page now loads live rows from this sheet.
 *
 * After editing this script later: Deploy -> Manage deployments -> edit -> New version.
 */

var SHEET_NAME = ''; // leave empty to use the first tab; or set e.g. 'Sheet1'
var REF_HEADER = 'Refrence #'; // the dashboard's ref column

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
}

function doGet(e) {
  try {
    var token = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
    if (token && (!e || !e.parameter || e.parameter.token !== token)) {
      return json_({ error: 'Unauthorized' });
    }

    if (e && e.parameter && e.parameter.action === 'getScripts') return getScripts_();

    var sheet = getSheet_();
    var values = sheet.getDataRange().getDisplayValues(); // display values keep "6,700", "63.80%", etc.
    if (values.length < 2) return json_({ headers: [], rows: [] });

    var headers = values[0].map(function (h) { return String(h).trim(); });
    var hasRef = headers.indexOf(REF_HEADER) !== -1;
    var rows = [];

    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      var isEmpty = row.every(function (c) { return String(c).trim() === ''; });
      if (isEmpty) continue;

      var obj = {};
      headers.forEach(function (h, c) { if (h) obj[h] = String(row[c]).trim(); });

      // No ref column in the sheet? Derive a stable one from the row number: A001, A002, ...
      if (!hasRef) obj[REF_HEADER] = 'A' + ('000' + (r)).slice(-3);
      rows.push(obj);
    }

    return json_({
      sheet: sheet.getName(),
      headers: headers,
      rows: rows,
      count: rows.length,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    return json_({ error: String(err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---- Shared call-script edits (stored in a "Scripts" tab, cell A1 as JSON) ---- */
var SCRIPTS_TAB = 'Scripts';

function scriptsSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SCRIPTS_TAB) || ss.insertSheet(SCRIPTS_TAB);
}

function getScripts_() {
  var raw = scriptsSheet_().getRange('A1').getValue();
  return json_({ overrides: raw ? JSON.parse(raw) : {} });
}

function doPost(e) {
  try {
    var token = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
    if (token && (!e || !e.parameter || e.parameter.token !== token)) return json_({ error: 'Unauthorized' });

    var body = JSON.parse(e.postData.contents);
    if (body.action !== 'saveScripts') return json_({ error: 'Unknown action' });

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      scriptsSheet_().getRange('A1').setValue(JSON.stringify(body.overrides || {}));
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ error: String(err) });
  }
}
