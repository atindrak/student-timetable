// ================= Gmail.gs =================
// Finds new "Academic" emails, turns them into events, and marks them as done.


//Settings this is the part you have to customize for your own..
const LABEL_NAME = 'Academic';  // Gmail labels thsi emails are the ones that matter.
const DONE_LABEL_NAME = 'Academic/DoneDates'; // After viweing them they go here as they are viewed.
const SKIP_OWN_MESSAGES = true;   // Ignore emails that are sent by you (Reply to particular mail)
const MAX_THREADS = 50;            // The lastest no of emails it will store and check is max 50 




function searchName(labelName) {
  return labelName.toLowerCase().replace(/[\/ ]/g, '-');
}

function getDoneLabel() {
  const doneLabel = GmailApp.getUserLabelByName(DONE_LABEL_NAME);
  if (doneLabel === null) {
    throw new Error('Create the Gmail label ' + DONE_LABEL_NAME + ' first');
  }
  return doneLabel;
}

function countResult(counts, result) {
  if (result === 'added')              counts.added++;
  else if (result === 'no date found') counts.noDate++;
  else if (result === 'duplicate')     counts.duplicate++;
  else                                 counts.errors++;
}

function findNewThreads() {
  const academic = 'label:' + searchName(LABEL_NAME);
  const done     = 'label:' + searchName(DONE_LABEL_NAME);

  const newQuery   = academic + ' -' + done;               // never processed
  const replyQuery = academic + ' ' + done + ' newer_than:1d';   // processed, but got a reply recently

  const found = GmailApp.search(newQuery, 0, MAX_THREADS)
    .concat(GmailApp.search(replyQuery, 0, MAX_THREADS));

  // a thread can come back from both searches: keep each one once
  const seenIds = [];
  const threads = [];
  for (const thread of found) {
    const id = thread.getId();
    if (!seenIds.includes(id)) {
      seenIds.push(id);
      threads.push(thread);
    }
  }
  return threads;
}

// dry run: show what WOULD happen, change nothing
function previewMessage(message) {
  try {
    const event = parseEmail(message.getSubject(), message.getPlainBody(),
                             message.getDate(), message.getId());
    if (event === null) {
      Logger.log('No date found: ' + message.getSubject());
      return 'no date found';
    }
    Logger.log('Would add: ' + event.title + ' on ' + event.date + ' ' + event.start);
    return 'added';
  } catch (err) {
    Logger.log('Would fail: ' + message.getSubject() + ' --> ' + err.message);
    return 'error: ' + err.message;
  }
}

// real run: parse, save, log
function processMessage(message) {
  const emailId = message.getId();
  const subject = message.getSubject();
  const body = message.getPlainBody();
  const receivedDate = message.getDate();                       // real Date: the parser needs this
  const received = Utilities.formatDate(receivedDate, 'Asia/Kolkata', 'yyyy-MM-dd HH:mm');   // text: for the log only

  let result;
  let eventId = '';

  try {
    const event = parseEmail(subject, body, receivedDate, emailId);
    if (event === null) {
      result = 'no date found';
    } else if (saveEvent(event)) {
      result = 'added';
      eventId = event.id;          // saveEvent filled in the id
    } else {
      result = 'duplicate';
    }
  } catch (err) {
    result = 'error: ' + err.message;
  }

  Logger.log(result + ': ' + subject);
  logEmail({ emailId, subject, received, result, eventId });
  return result;
}

// ---------- the main sync ----------

function syncEmails(dryRun) {
  let lock = null;
  if (!dryRun) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
      Logger.log('Another sync is running, skipping this one');
      return null;
    }
  }

  try {
    const counts = { added: 0, noDate: 0, duplicate: 0, errors: 0 };
    const doneLabel = dryRun ? null : getDoneLabel();
    const myEmail = Session.getActiveUser().getEmail().toLowerCase();

    for (const thread of findNewThreads()) {
      for (const message of thread.getMessages()) {

        // already handled on an earlier run
        if (isLogged(message.getId())) continue;

        // my own messages (only when switched on)
        if (SKIP_OWN_MESSAGES && myEmail !== '' &&
            message.getFrom().toLowerCase().includes(myEmail)) continue;

        const result = dryRun ? previewMessage(message) : processMessage(message);
        countResult(counts, result);
      }

      if (!dryRun) {
        thread.addLabel(doneLabel);
      }
    }

    Logger.log((dryRun ? 'DRY RUN ' : '') + JSON.stringify(counts));
    return counts;

  } finally {
    if (lock !== null) {
      lock.releaseLock();
    }
  }
}

function syncDryTest() { return syncEmails(true); }
function syncForReal() { return syncEmails(false); }

// ---------- tools for testing ----------

// Shows how many emails each search finds. Run it when emails seem to be missing.
function debugSearch() {
  const academic = 'label:' + searchName(LABEL_NAME);
  const done     = 'label:' + searchName(DONE_LABEL_NAME);
  const show = (name, query) => {
    const threads = GmailApp.search(query, 0, 100);
    Logger.log(name + ': ' + threads.length + ' thread(s)   [' + query + ']');
    threads.forEach(t => Logger.log('    ' + t.getFirstMessageSubject()));
  };
  show('All Academic        ', academic);
  show('New (not done yet)  ', academic + ' -' + done);
  show('Done, reply in 1 day', academic + ' ' + done + ' newer_than:1d');
  show('Done (skipped)      ', academic + ' ' + done);
}

// Removes the done label from every thread, so everything is processed again.
function clearDoneLabels() {
  const doneLabel = getDoneLabel();
  const threads = GmailApp.search('label:' + searchName(DONE_LABEL_NAME), 0, 100);
  threads.forEach(t => t.removeLabel(doneLabel));
  Logger.log('Removed ' + DONE_LABEL_NAME + ' from ' + threads.length + ' thread(s)');
}