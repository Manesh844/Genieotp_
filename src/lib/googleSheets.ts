import { google } from 'googleapis';

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

async function getAuthToken() {
  const auth = new google.auth.GoogleAuth({
    scopes: SCOPES,
    credentials: {
      private_key_id: process.env.GOOGLE_SHEETS_PRIVATE_KEY_ID as string,
      private_key: (process.env.GOOGLE_SHEETS_PRIVATE_KEY as string)?.replace(/\\n/g, '\n'),
      client_email: process.env.GOOGLE_SHEETS_CLIENT_EMAIL as string,
    },
  });
  return auth;
}

export async function getSheetData(range: string) {
  const auth = await getAuthToken();
  const sheets = google.sheets({ version: 'v4', auth });
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: process.env.GOOGLE_SHEET_ID as string,
    range,
  });
  return response.data.values;
}

export async function appendSheetData(range: string, values: any[][]) {
  const auth = await getAuthToken();
  const sheets = google.sheets({ version: 'v4', auth });
  const response = await sheets.spreadsheets.values.append({
    spreadsheetId: process.env.GOOGLE_SHEET_ID as string,
    range,
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values,
    },
  });
  return response;
}

export async function updateSheetData(range: string, values: any[][]) {
  const auth = await getAuthToken();
  const sheets = google.sheets({ version: 'v4', auth });
  const response = await sheets.spreadsheets.values.update({
    spreadsheetId: process.env.GOOGLE_SHEET_ID as string,
    range,
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values,
    },
  });
  return response;
}
