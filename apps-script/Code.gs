// Q스터디 게임 기록 시트에 붙이는 Apps Script입니다.
// 게임(game.js)이 보내는 기록을 "기록" 탭에 한 판 = 한 행으로 저장합니다.
//
// 열 순서: 시작 시각 | 방문자 ID | 판 ID | 과정 | 학년 | 점수 | 맞힌 개수 | 상담 안내 보기 | 친구에게 공유 | 기기

const SHEET_NAME = "기록";
const COURSES = { elementary: "초등 수학", middle: "중등 수학", high: "고등 수학" };
const COL = { playId: 3, score: 6, correct: 7, consult: 8, share: 9 };
const ID_PATTERN = /^[a-z]_[a-z0-9]{6,24}$/;

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (error) {
    return reply("bad-json");
  }
  if (!ID_PATTERN.test(String(data.visitorId)) || !ID_PATTERN.test(String(data.playId))) return reply("bad-id");

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    if (data.event === "start") {
      const course = COURSES[data.course];
      const grade = Number(data.grade);
      if (!course || !(grade >= 1 && grade <= 6)) return reply("bad-course");
      const device = data.device === "모바일" ? "모바일" : "PC";
      sheet.appendRow([new Date(), data.visitorId, data.playId, course, grade + "학년", "", "", "X", "X", device]);
      sheet.getRange(sheet.getLastRow(), 1).setNumberFormat("yyyy-mm-dd hh:mm:ss");
      return reply("ok");
    }

    const row = findRow(sheet, data.playId);
    if (!row) return reply("no-row");
    if (data.event === "finish") {
      const score = Math.max(0, Math.min(100000, Math.round(Number(data.score) || 0)));
      const correct = Math.max(0, Math.min(1000, Math.round(Number(data.correct) || 0)));
      sheet.getRange(row, COL.score, 1, 2).setValues([[score, correct]]);
    } else if (data.event === "consultView") {
      sheet.getRange(row, COL.consult).setValue("O");
    } else if (data.event === "share") {
      sheet.getRange(row, COL.share).setValue("O");
    } else {
      return reply("bad-event");
    }
    return reply("ok");
  } finally {
    lock.releaseLock();
  }
}

function findRow(sheet, playId) {
  const match = sheet.getRange("C:C").createTextFinder(playId).matchEntireCell(true).findNext();
  return match ? match.getRow() : 0;
}

function reply(status) {
  return ContentService.createTextOutput(JSON.stringify({ status })).setMimeType(ContentService.MimeType.JSON);
}
