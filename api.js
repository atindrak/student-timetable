// api.js — the only file that talks to your Apps Script

// Reads { url, key } that the Settings panel saved
function getSettings() {
  try {
    return JSON.parse(localStorage.getItem('timetable.settings')) || {};
  } catch {
    return {};
  }
}

// Sends one request and returns the reply, or throws an error with a clear message
async function apiCall(method, body) {
  const { url, key } = getSettings(); // getting the url and the key from the json files 
  if (!url || !key) throw new Error('Add your script URL and key in Settings.');

  let response;
  try {
    response = (method === 'GET')
      ? await fetch(url + '?key=' + encodeURIComponent(key))
      : await fetch(url, { method: 'POST', body: JSON.stringify({ key, ...body }) });
  } catch {
    throw new Error("Couldn't reach your script. Check your internet and the URL.");
  }

  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The script did not send JSON. Check the URL ends in /exec.');
  }

  if (!data.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

const apiGet  = ()             => apiCall('GET');
const apiPost = (action, data) => apiCall('POST', { action, ...data });