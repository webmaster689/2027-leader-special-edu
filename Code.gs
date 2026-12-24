/**
 * 2027 부산 사회복지사 역량강화교육 「AI시대 우리 기관은 어디로 가야할까?」 신청 접수
 * - 웹 신청서(GitHub Pages)에서 보낸 신청을 과정별 시트 3개에 나눠 저장
 * - 정원이 차면 대기자로 접수하고 대기 순번을 돌려줌
 * - 발송닷컴 알림톡 자동 발송: 신청완료(확정 접수 즉시, 또는 상태를 '확정'으로 바꿀 때) / 대기접수(대기 접수 즉시)
 *   / 입금완료(입금확인 체크) / 수료안내(수료 체크)
 * - '설정' 시트에서 정원·접수기간·알림톡 설정을 바꿀 수 있음
 * - 발송닷컴 아이디·비밀번호는 시트 메뉴 [알림톡] > [발송닷컴 계정 설정]으로 저장(스크립트 속성, 시트에 보이지 않음)
 */

var COURSES = [
  { code: 'D1', sheet: '1일차_0218_기관장과정', label: '1일차 2/18(목) 정수홍·양원석', cap: 80,
    title: '[2/18] 우리 기관, 3년 뒤에도 이렇게 일할까요? (정수홍·양원석)',
    when: '2027. 2. 18.(목) 10:00~18:00', place: '부산사회복지종합센터 203호(대강당)',
    prep: '없음',
    subject: '우리 기관, 3년 뒤에도 이렇게 일할까요?', certDate: '2027년 2월 18일(목) 10:00~18:00', issueDate: '2027년 2월 18일',
    rcptItem: '2027 역량강화교육(2.18.) 관리자 과정',
    surveyAt: [2027, 1, 18, 17, 0], tutors: ['정수홍', '양원석'] },
  { code: 'D2', sheet: '2일차_0225_김종원', label: '2일차 2/25(목) 김종원', cap: 40,
    title: '[2/25] 나만의 업무 도구로 줄이는 반복 업무 (김종원)',
    when: '2027. 2. 25.(목) 09:00~18:00', place: '부산사회복지종합센터 310호(전산교육실)',
    prep: '개인 노트북, 노트북 충전기, 구글 계정, ChatGPT 유료 계정',
    subject: '나만의 업무 도구로 줄이는 반복 업무', certDate: '2027년 2월 25일(목) 09:00~18:00', issueDate: '2027년 2월 25일',
    rcptItem: '2027 역량강화교육(2.25.) AI 중·고급반',
    surveyAt: [2027, 1, 25, 17, 0], tutors: ['김종원'] },
  { code: 'D3', sheet: '3일차_0226_김근태', label: '3일차 2/26(금) 김근태', cap: 40,
    title: '[2/26] 오늘 배워 내일 바로 쓰는 AI (김근태)',
    when: '2027. 2. 26.(금) 09:00~18:00', place: '부산사회복지종합센터 310호(전산교육실)',
    prep: '개인 노트북, 노트북 충전기 (ChatGPT 유료 계정 권장)',
    subject: '오늘 배워 내일 바로 쓰는 AI', certDate: '2027년 2월 26일(금) 09:00~18:00', issueDate: '2027년 2월 26일',
    rcptItem: '2027 역량강화교육(2.26.) AI 초·중급반',
    surveyAt: [2027, 1, 26, 17, 0], tutors: ['김근태'] }
];
var FEE_MEMBER = 50000;
var FEE_NONMEMBER = 100000;
var SETTINGS = '설정';
var API_URL = 'https://balsong.com/Linkage/API/';

var BASE_HEADERS = ['접수번호', '접수일시', '상태', '대기순번', '성명', '생년월일', '휴대폰', '이메일',
  '소속기관', '직위', '연회비 납부', '수강료'];
var EXTRA_HEADERS = {
  D1: [],
  D2: ['ChatGPT 유료 구독', '구글 계정 보유', '노트북·충전기 지참 확인'],
  D3: ['노트북·충전기 지참 확인']
};
var TAIL_HEADERS = ['개인정보 동의', '영수증 기관명 발급 희망 시 체크', '입금확인', '수료', '수강료환불', '당일불참', '비고', '알림톡_신청', '알림톡_입금', '알림톡_수료', '알림톡_대기',
  '발급번호', '수료증', '수료증 메일', '영수증', '영수증 메일', '알림톡_설문', '알림톡_환불'];
/** 사전 질문(과정별 최대 5문항) — 웹 신청서의 질문과 순서가 같아야 함 */
var SURVEY_HEADERS = {
  D1: ['사전Q1 결재 방식', '사전Q2 직원 AI 활용 의지', '사전Q3 새 도구 요청 수용', '사전Q4 바꾸고 싶은 업무', '사전Q5 기대하는 점'],
  D2: ['사전Q1 AI 업무 활용 빈도', '사전Q2 웹앱·코딩 경험', '사전Q3 줄이고 싶은 반복 업무', '사전Q4 만들고 싶은 도구', '사전Q5 기대하는 점'],
  D3: ['사전Q1 AI 업무 활용 빈도', '사전Q2 써본 AI 도구', '사전Q3 AI로 해보고 싶은 업무', '사전Q4 AI 쓸 때 막히는 점', '사전Q5 기대하는 점']
};

var KINDS = {
  apply: { label: '신청완료', logCol: '알림톡_신청', subject: '역량강화교육 신청 완료 안내' },
  wait: { label: '대기접수', logCol: '알림톡_대기', subject: '역량강화교육 대기 접수 안내' },
  paid: { label: '입금완료', logCol: '알림톡_입금', subject: '수강료 입금 완료 안내' },
  done: { label: '수료안내', logCol: '알림톡_수료', subject: '수료증 발송 안내' },
  survey: { label: '만족도조사', logCol: '알림톡_설문', subject: '교육 만족도 조사 안내' },
  refund: { label: '수강료환불', logCol: '알림톡_환불', subject: '수강 취소 및 환불 안내' }
};

function headersFor(code) {
  return BASE_HEADERS.concat(EXTRA_HEADERS[code], TAIL_HEADERS, SURVEY_HEADERS[code]);
}
function colOf_(code, name) {
  return headersFor(code).indexOf(name) + 1;
}
function courseBySheet_(name) {
  for (var i = 0; i < COURSES.length; i++) if (COURSES[i].sheet === name) return COURSES[i];
  return null;
}
function courseByCode_(code) {
  for (var i = 0; i < COURSES.length; i++) if (COURSES[i].code === code) return COURSES[i];
  return null;
}

/* ───────────── 메뉴 ───────────── */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('알림톡')
    .addItem('발송닷컴 계정 설정', 'setCredentials')
    .addItem('자동 발송 켜기(트리거 설치)', 'installTriggers')
    .addItem('템플릿 심사 상태 확인', 'checkTemplates')
    .addSeparator()
    .addItem('미발송 신청완료·대기접수 알림톡 보내기', 'resendApply')
    .addToUi();
  SpreadsheetApp.getUi().createMenu('수료증')
    .addItem('수료증 템플릿 만들기(처음 1회)', 'buildCertTemplate')
    .addItem('수료 체크된 사람 수료증 만들기(누락분)', 'makeMissingCerts')
    .addItem('수료증 일괄 메일 발송', 'sendCertMails')
    .addToUi();
  SpreadsheetApp.getUi().createMenu('영수증')
    .addItem('영수증 템플릿 만들기(처음 1회)', 'buildReceiptTemplate')
    .addItem('입금확인된 사람 영수증 만들어 메일 보내기(누락분)', 'sendMissingReceipts')
    .addToUi();
  SpreadsheetApp.getUi().createMenu('만족도')
    .addItem('예약 발송 설정(교육일 17:00)', 'installSurveySchedule')
    .addItem('예약 상태 확인', 'showSurveySchedule')
    .addSeparator()
    .addItem('2/18 과정 설문 알림톡 지금 보내기', 'sendSurveyD1')
    .addItem('2/25 과정 설문 알림톡 지금 보내기', 'sendSurveyD2')
    .addItem('2/26 과정 설문 알림톡 지금 보내기', 'sendSurveyD3')
    .addToUi();
}

function setCredentials() {
  var ui = SpreadsheetApp.getUi();
  var id = ui.prompt('발송닷컴 아이디', '발송닷컴 로그인 아이디를 입력하세요.', ui.ButtonSet.OK_CANCEL);
  if (id.getSelectedButton() !== ui.Button.OK) return;
  var pw = ui.prompt('발송닷컴 비밀번호', '발송닷컴 비밀번호를 입력하세요. (시트에는 저장되지 않고 스크립트 속성에만 보관됩니다)', ui.ButtonSet.OK_CANCEL);
  if (pw.getSelectedButton() !== ui.Button.OK) return;
  PropertiesService.getScriptProperties().setProperties({
    BALSONG_ID: id.getResponseText().trim(),
    BALSONG_PW: pw.getResponseText()
  });
  ui.alert('저장했습니다. [템플릿 심사 상태 확인]으로 연결을 확인해 보세요.');
}

function installTriggers() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'onSheetEdit') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('onSheetEdit').forSpreadsheet(ss).onEdit().create();
  SpreadsheetApp.getUi().alert('입금확인·수료 체크 시 알림톡이 자동 발송되도록 설정했습니다.');
}

function checkTemplates() {
  var res = callApi_({ Service: 'ATALK', Type: 'Template_List', Status: '' });
  var ui = SpreadsheetApp.getUi();
  if (res.Result !== 'OK') { ui.alert('조회 실패: ' + (res.Message || JSON.stringify(res))); return; }
  var cfg = readAlimCfg_();
  var want = {}; want[cfg.codes.apply] = '신청완료'; want[cfg.codes.wait] = '대기접수'; want[cfg.codes.paid] = '입금완료'; want[cfg.codes.done] = '수료안내';
  var names = { REQ: '심사중', APR: '승인', REJ: '반려', KRR: '거절' };
  var lines = (res.List || []).filter(function (t) { return want[String(t.Template_Seq)]; })
    .map(function (t) { return want[String(t.Template_Seq)] + ' (' + t.Template_Seq + '): ' + (names[t.Status] || t.Status); });
  ui.alert('잔액 ' + res.Cash + '원\n' + (lines.join('\n') || '설정의 템플릿 코드를 찾지 못했습니다.'));
}

/* ───────────── 시트 준비 ───────────── */
/** 처음 한 번(또는 열 구성이 바뀌었을 때) 실행 */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  COURSES.forEach(function (c) {
    var sh = ss.getSheetByName(c.sheet) || ss.insertSheet(c.sheet);
    var h = headersFor(c.code);
    if (sh.getMaxColumns() < h.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, sh.getMaxColumns()).clearContent();
    sh.getRange(1, 1, 1, h.length).setValues([h])
      .setFontWeight('bold').setBackground('#0E2A47').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm:ss');
    sh.getRange('F:G').setNumberFormat('@');
    sh.setColumnWidth(2, 150);
    sh.setColumnWidth(9, 180);
    var rule = SpreadsheetApp.newDataValidation().requireCheckbox().build();
    [colOf_(c.code, '영수증 기관명 발급 희망 시 체크'), colOf_(c.code, '입금확인'), colOf_(c.code, '수료'), colOf_(c.code, '수강료환불'), colOf_(c.code, '당일불참')].forEach(function (col) {
      sh.getRange(2, col, sh.getMaxRows() - 1, 1).setDataValidation(rule);
      sh.getRange(1, col).setBackground('#16B97A');
    });
    sh.getRange(1, colOf_(c.code, '영수증 기관명 발급 희망 시 체크')).setNote('영수증을 기관명으로 받기 원하는 경우에만 입금확인보다 먼저 체크하세요. 체크하면 영수증 입금자가 소속기관명으로, 비워 두면 신청자 이름으로 나갑니다.\n(영수증을 보낸 뒤 체크/해제하면 영수증을 다시 만들어 다시 보냅니다)');
    sh.getRange(1, colOf_(c.code, '당일불참')).setNote('교육 당일 오지 않은 사람만 체크하세요.\n체크하면 17:00 만족도조사 알림톡에서 빠집니다.\n상태(확정)·환불·대기자에는 아무 변화가 없습니다. (당일 불참은 환불 불가)');
  });
  var st = ss.getSheetByName(SETTINGS) || ss.insertSheet(SETTINGS);
  // 기존 설정값(정원·접수기간·발송 스위치)은 유지
  var keep = st.getLastRow() >= 7 ? {
    caps: st.getRange(2, 4, 3, 1).getValues(),
    start: st.getRange('B6').getValue(), end: st.getRange('B7').getValue(),
    on: st.getRange('B13').getValue(),
    mailFrom: st.getRange('B22').getValue(),
    alim: st.getRange(14, 2, 6, 1).getValues(),
    rcptAuto: st.getRange('B27').getValue(),
    surveyCode: st.getRange('B29').getValue(),
    refundCode: st.getRange('B32').getValue()
  } : null;
  st.clear();
  st.getRange('A1:Z100').clearDataValidations();
  st.getRange(1, 1, 1, 4).setValues([['과정코드', '시트 이름', '과정', '정원']]).setFontWeight('bold');
  COURSES.forEach(function (c, i) {
    st.getRange(i + 2, 1, 1, 4).setValues([[c.code, c.sheet, c.label, c.cap]]);
  });
  st.getRange(6, 1, 2, 2).setValues([
    ['접수 시작', new Date(2027, 0, 25, 9, 0, 0)],
    ['접수 마감', new Date(2027, 1, 5, 18, 0, 0)]
  ]);
  if (keep) {
    st.getRange(2, 4, 3, 1).setValues(keep.caps);
    if (keep.start instanceof Date) st.getRange('B6').setValue(keep.start);
    if (keep.end instanceof Date) st.getRange('B7').setValue(keep.end);
  }
  st.getRange('B6:B7').setNumberFormat('yyyy-mm-dd hh:mm');
  st.getRange(9, 1, 3, 1).setValues([
    ['※ 정원은 D열 숫자를 바꾸면 바로 반영됩니다.'],
    ['※ 접수 기간 밖에는 신청이 막힙니다. 테스트할 때는 접수 시작을 지금보다 이전 시각으로 바꾸세요.'],
    ['※ 환불할 사람은 "수강료환불"을 체크하세요. 상태가 "취소"로 바뀌고 환불 안내 알림톡이 나가며, 대기 1번이 자동으로 확정되어 신청완료 알림톡을 받습니다.']
  ]);
  st.getRange(13, 1, 8, 2).setValues([
    ['알림톡 발송', keep && keep.on === '켜짐' ? '켜짐' : '꺼짐'],
    ['신청완료 템플릿 코드', 16105],
    ['대기접수 템플릿 코드', 16106],
    ['입금완료 템플릿 코드', 16107],
    ['수료안내 템플릿 코드', 16108],
    ['발신번호', '01067031285'],
    ['실패 시 문자 전환', 'LMS'],
    ['※ 카카오 심사가 끝나 4개 템플릿이 모두 "승인"되면 B13을 "켜짐"으로 바꾸세요.', '']
  ]);
  st.getRange('A13:A19').setFontWeight('bold');
  st.getRange('B13').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['켜짐', '꺼짐']).build());
  st.getRange('B18').setNumberFormat('@').setValue('01067031285');
  if (keep && keep.alim && String(keep.alim[0][0])) {
    st.getRange(14, 2, 6, 1).setValues(keep.alim);
    st.getRange('B18').setNumberFormat('@').setValue(String(keep.alim[4][0]).replace(/\D/g, '').replace(/^1/, '01') || '01067031285');
  }
  st.getRange(22, 1, 6, 2).setValues([
    ['메일 발신 주소', (keep && keep.mailFrom) || 'webmaster@basw.or.kr'],
    ['수료증 템플릿', ''],
    ['수료증 폴더', ''],
    ['영수증 템플릿', ''],
    ['영수증 폴더', ''],
    ['입금확인 시 영수증 자동 메일', keep && keep.rcptAuto === '꺼짐' ? '꺼짐' : '켜짐']
  ]);
  st.getRange('A22:A27').setFontWeight('bold');
  st.getRange('B27').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['켜짐', '꺼짐']).build());
  st.getRange('A28').setValue('※ B27이 "켜짐"이면 입금확인을 체크할 때 영수증 PDF를 만들어 신청서 이메일로 바로 보냅니다.');
  st.getRange(29, 1, 2, 2).setValues([
    ['만족도조사 템플릿 코드', (keep && keep.surveyCode) || ''],
    ['만족도 설문 주소', SURVEY_URL]
  ]);
  st.getRange('A29:A30').setFontWeight('bold');
  st.getRange('A31').setValue('※ 각 교육일 17:00에 그 과정 확정자에게 만족도조사 알림톡이 자동 발송됩니다. "당일불참" 체크자는 제외. (메뉴 [만족도] > 예약 발송 설정)');
  st.getRange(32, 1, 1, 2).setValues([['환불안내 템플릿 코드', (keep && keep.refundCode) || '']]);
  st.getRange('A32').setFontWeight('bold');
  setupSurveySheets_(ss);
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('CERT_TEMPLATE_ID')) st.getRange('B23').setValue('https://docs.google.com/presentation/d/' + p.getProperty('CERT_TEMPLATE_ID') + '/edit');
  if (p.getProperty('CERT_ROOT_ID')) st.getRange('B24').setValue('https://drive.google.com/drive/folders/' + p.getProperty('CERT_ROOT_ID'));
  if (p.getProperty('RCPT_TEMPLATE_ID')) st.getRange('B25').setValue('https://docs.google.com/presentation/d/' + p.getProperty('RCPT_TEMPLATE_ID') + '/edit');
  if (p.getProperty('RCPT_ROOT_ID')) st.getRange('B26').setValue('https://drive.google.com/drive/folders/' + p.getProperty('RCPT_ROOT_ID'));
  st.setColumnWidth(1, 170);
  st.setColumnWidth(2, 200);
  st.setColumnWidth(3, 220);
  var first = ss.getSheets()[0];
  if (first.getName() === 'Sheet1' || first.getName() === '시트1') {
    if (first.getLastRow() === 0) ss.deleteSheet(first);
  }
}

function readSettings_(ss) {
  var st = ss.getSheetByName(SETTINGS);
  var caps = {};
  COURSES.forEach(function (c) { caps[c.code] = c.cap; });
  var start = null, end = null;
  if (st) {
    var v = st.getRange(2, 1, 3, 4).getValues();
    v.forEach(function (r) { if (r[0] && Number(r[3]) > 0) caps[r[0]] = Number(r[3]); });
    start = st.getRange('B6').getValue();
    end = st.getRange('B7').getValue();
  }
  return { caps: caps, start: start instanceof Date ? start : null, end: end instanceof Date ? end : null };
}

function readAlimCfg_() {
  var st = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS);
  var v = st.getRange(13, 2, 7, 1).getValues().map(function (r) { return String(r[0]).trim(); });
  return {
    on: v[0] === '켜짐',
    codes: { apply: v[1], wait: v[2], paid: v[3], done: v[4], survey: String(st.getRange('B29').getValue()).trim(), refund: String(st.getRange('B32').getValue()).trim() },
    callback: v[5].replace(/\D/g, ''),
    failTo: v[6]
  };
}

function isOpen_(s) {
  var now = new Date();
  if (s.start && now < s.start) return 'before';
  if (s.end && now > s.end) return 'after';
  return 'open';
}

/** 체크박스 때문에 getLastRow가 시트 끝을 가리키므로, 접수번호(A열) 기준 마지막 행을 구함 */
function lastDataRow_(sh) {
  var n = sh.getMaxRows();
  var a = sh.getRange(1, 1, n, 1).getValues();
  for (var i = n - 1; i >= 0; i--) if (String(a[i][0]).trim() !== '') return i + 1;
  return 1;
}

function counts_(sh) {
  var last = lastDataRow_(sh);
  var out = { confirmed: 0, waiting: 0, rows: [] };
  if (last < 2) return out;
  var v = sh.getRange(2, 1, last - 1, 7).getValues();
  v.forEach(function (r) {
    if (r[2] === '확정') out.confirmed++;
    else if (r[2] === '대기') out.waiting++;
    out.rows.push({ status: r[2], name: String(r[4]).trim(), phone: String(r[6]).replace(/\D/g, '') });
  });
  return out;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ───────────── 웹 신청서 ───────────── */
/** 과정별 잔여석 조회 */
function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var s = readSettings_(ss);
  var courses = {};
  COURSES.forEach(function (c) {
    var sh = ss.getSheetByName(c.sheet);
    var n = sh ? counts_(sh) : { confirmed: 0, waiting: 0 };
    courses[c.code] = { cap: s.caps[c.code], confirmed: n.confirmed, waiting: n.waiting };
  });
  return json_({
    ok: true, state: isOpen_(s), courses: courses,
    start: s.start ? s.start.toISOString() : null, end: s.end ? s.end.toISOString() : null
  });
}

/** 신청 접수 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
  } catch (err) {
    return json_({ ok: false, error: '신청이 몰리고 있습니다. 잠시 후 다시 시도해 주세요.' });
  }
  var toNotify = [];
  var results = [];
  var early = null;
  try {
    var d = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (d.action === 'survey') { early = saveSurvey_(ss, d); return json_(early); }
    var s = readSettings_(ss);
    var state = isOpen_(s);
    if (state !== 'open') {
      early = { ok: false, error: state === 'before' ? '아직 신청 기간이 아닙니다.' : '신청이 마감되었습니다.' };
      return json_(early);
    }
    var err = validate_(d);
    if (err) { early = { ok: false, error: err }; return json_(early); }

    var member = d.member === '납부';
    var fee = member ? FEE_MEMBER : FEE_NONMEMBER;
    var phone = String(d.phone).replace(/\D/g, '');
    var phoneFmt = phone.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');
    var now = new Date();

    COURSES.forEach(function (c) {
      if (d.courses.indexOf(c.code) < 0) return;
      var sh = ss.getSheetByName(c.sheet);
      var n = counts_(sh);
      var dup = n.rows.some(function (r) {
        return r.status !== '취소' && r.phone === phone && r.name === String(d.name).trim();
      });
      if (dup) {
        results.push({ code: c.code, label: c.label, status: '중복' });
        return;
      }
      var status, wait = '';
      if (n.confirmed < s.caps[c.code] && n.waiting === 0) {
        status = '확정';
      } else {
        status = '대기';
        wait = n.waiting + 1;
      }
      var seq = n.rows.length + 1;
      var receipt = c.code + '-' + ('000' + seq).slice(-3);
      var row = [receipt, now, status, wait, String(d.name).trim(), String(d.birth), phoneFmt,
        String(d.email).trim(), String(d.org).trim(), String(d.position).trim(), member ? '납부' : '미납', fee];
      if (c.code === 'D2') row = row.concat(['예', '예', '예']);
      if (c.code === 'D3') row = row.concat(['예']);
      // 꼬리 열은 TAIL_HEADERS 개수에 맞춰 채움 (개인정보 동의, 입금확인, 수료, 나머지는 빈칸)
      TAIL_HEADERS.forEach(function (hname) {
        row.push(hname === '개인정보 동의' ? '동의' : (hname === '입금확인' || hname === '수료' || hname === '수강료환불' || hname === '당일불참' || hname === '영수증 기관명 발급 희망 시 체크') ? false : '');
      });
      var sv = (d.survey && d.survey[c.code]) || {};
      for (var qi = 1; qi <= SURVEY_HEADERS[c.code].length; qi++) row.push(String(sv['q' + qi] || '').slice(0, 300));
      var newRow = lastDataRow_(sh) + 1;
      if (newRow > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
      sh.getRange(newRow, 1, 1, row.length).setValues([row]);
      toNotify.push({ sheet: sh, row: newRow, code: c.code, status: status });
      results.push({ code: c.code, label: c.label, status: status, wait: wait, receipt: receipt, fee: fee });
    });
  } catch (ex) {
    return json_({ ok: false, error: '접수 중 오류가 발생했습니다. 협회로 문의해 주세요. (' + ex.message + ')' });
  } finally {
    lock.releaseLock();
  }
  // 알림톡은 접수가 끝난 뒤 보냄 (실패해도 접수에는 영향 없음)
  try {
    notifyRows_('apply', toNotify.filter(function (t) { return t.status === '확정'; }));
    notifyRows_('wait', toNotify.filter(function (t) { return t.status === '대기'; }));
  } catch (ex2) { console.error(ex2); }
  return json_({ ok: true, results: results });
}

function validate_(d) {
  if (!d || !Array.isArray(d.courses) || d.courses.length === 0) return '신청할 과정을 하나 이상 선택해 주세요.';
  var codes = COURSES.map(function (c) { return c.code; });
  if (d.courses.some(function (x) { return codes.indexOf(x) < 0; })) return '과정 선택이 올바르지 않습니다.';
  var need = { name: '성명', birth: '생년월일', phone: '휴대폰', email: '이메일', org: '소속기관', position: '직위' };
  for (var k in need) { if (!d[k] || !String(d[k]).trim()) return need[k] + '을(를) 입력해 주세요.'; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.birth))) return '생년월일을 다시 확인해 주세요.';
  if (!/^01\d{8,9}$/.test(String(d.phone).replace(/\D/g, ''))) return '휴대폰 번호를 다시 확인해 주세요.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.email).trim())) return '이메일을 다시 확인해 주세요.';
  if (d.member !== '납부' && d.member !== '미납') return '연회비 납부 여부를 선택해 주세요.';
  if (d.courses.indexOf('D2') >= 0) {
    if (d.gptPaid !== '예') return '2/25 김종원 강사 과정은 ChatGPT 유료 버전 사용자만 신청할 수 있습니다.';
    if (!d.d2Google || !d.d2Laptop) return '2/25 과정의 준비사항(구글 계정, 노트북·충전기)을 확인해 주세요.';
  }
  if (d.courses.indexOf('D3') >= 0 && !d.d3Laptop) return '2/26 과정의 노트북·충전기 지참을 확인해 주세요.';
  if (!d.consent) return '개인정보 수집·이용에 동의해 주세요.';
  return '';
}

/* ───────────── 체크박스 → 알림톡 ───────────── */
/** 설치형 onEdit 트리거 (메뉴 [자동 발송 켜기]로 설치) */
function onSheetEdit(e) {
  var sh = e.range.getSheet();
  var c = courseBySheet_(sh.getName());
  if (!c) return;
  var colPaid = colOf_(c.code, '입금확인');
  var colDone = colOf_(c.code, '수료');
  var r0 = e.range.getRow(), c0 = e.range.getColumn();
  var nr = e.range.getNumRows(), nc = e.range.getNumColumns();
  // 상태(C열)를 '확정'으로 바꾸면 신청완료(입금 안내) 알림톡 발송 — 이미 받은 사람은 건너뜀
  if (c0 <= 3 && c0 + nc - 1 >= 3) {
    var promoted = [];
    for (var rr = Math.max(r0, 2); rr < r0 + nr; rr++) {
      if (String(sh.getRange(rr, 3).getValue()).trim() === '확정') promoted.push({ sheet: sh, row: rr, code: c.code });
    }
    notifyRows_('apply', promoted);
    var cancelled = false;
    for (var rc = Math.max(r0, 2); rc < r0 + nr; rc++) if (String(sh.getRange(rc, 3).getValue()).trim() === '취소') cancelled = true;
    if (cancelled) promoteWaitlist_(sh, c);
  }
  // 수강료환불 체크: 상태 '취소' → 환불 안내 알림톡 → 대기 1번 자동 확정 + 신청완료 알림톡
  var colRefund = colOf_(c.code, '수강료환불');
  if (colRefund >= c0 && colRefund <= c0 + nc - 1) {
    var refunds = [];
    for (var rf = Math.max(r0, 2); rf < r0 + nr; rf++) {
      if (sh.getRange(rf, colRefund).getValue() !== true) continue;
      sh.getRange(rf, 3).setValue('취소');
      sh.getRange(rf, 4).clearContent();
      refunds.push({ sheet: sh, row: rf, code: c.code });
    }
    if (refunds.length) {
      notifyRows_('refund', refunds);
      promoteWaitlist_(sh, c);
    }
  }
  // 입금자 기관명 체크/해제: 이미 영수증을 만든 행이면 지우고 다시 만들어 다시 보냄
  var colOrg = colOf_(c.code, '영수증 기관명 발급 희망 시 체크');
  if (colOrg >= c0 && colOrg <= c0 + nc - 1) {
    var redo = [];
    var colR = colOf_(c.code, '영수증'), colRM = colOf_(c.code, '영수증 메일');
    for (var ro = Math.max(r0, 2); ro < r0 + nr; ro++) {
      if (sh.getRange(ro, colPaid).getValue() !== true) continue;
      var old = String(sh.getRange(ro, colR).getValue());
      if (old) {
        try { DriveApp.getFileById((old.match(/[-\w]{25,}/) || [])[0]).setTrashed(true); } catch (err) {}
        sh.getRange(ro, colR, 1, 1).clearContent();
        sh.getRange(ro, colRM, 1, 1).clearContent();
      }
      redo.push({ sheet: sh, row: ro, code: c.code });
    }
    if (redo.length) makeReceipts_(redo, rcptAutoOn_());
  }
  [['paid', colPaid], ['done', colDone]].forEach(function (pair) {
    var col = pair[1];
    if (col < c0 || col > c0 + nc - 1) return;
    var targets = [];
    for (var r = Math.max(r0, 2); r < r0 + nr; r++) {
      if (sh.getRange(r, col).getValue() === true) targets.push({ sheet: sh, row: r, code: c.code });
    }
    notifyRows_(pair[0], targets);
    if (pair[0] === 'done' && targets.length) makeCerts_(targets);
    if (pair[0] === 'paid' && targets.length && rcptAutoOn_()) makeReceipts_(targets, true);
  });
}

/** 신청완료 알림톡이 아직 안 나간 행에 보내기 (알림톡을 켠 뒤 밀린 신청자용) */
function resendApply() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var targets = [];
  COURSES.forEach(function (c) {
    var sh = ss.getSheetByName(c.sheet);
    var last = lastDataRow_(sh);
    if (last < 2) return;
    var st = sh.getRange(2, 3, last - 1, 1).getValues();
    st.forEach(function (s, i) {
      if (s[0] === '확정') targets.push({ sheet: sh, row: i + 2, code: c.code, status: '확정' });
      else if (s[0] === '대기') targets.push({ sheet: sh, row: i + 2, code: c.code, status: '대기' });
    });
  });
  var n = notifyRows_('apply', targets.filter(function (t) { return t.status === '확정'; }));
  var w = notifyRows_('wait', targets.filter(function (t) { return t.status === '대기'; }));
  SpreadsheetApp.getUi().alert('신청완료 ' + n + '건, 대기접수 ' + w + '건 발송 요청했습니다. 결과는 각 시트의 알림톡 열을 확인하세요.');
}

/**
 * targets: [{sheet,row,code}] → 이미 '발송'된 행은 건너뛰고 한 번의 API 호출로 묶어서 보냄
 * @return 발송 요청한 건수
 */
function notifyRows_(kind, targets) {
  if (!targets || !targets.length) return 0;
  var k = KINDS[kind];
  var cfg = readAlimCfg_();
  var dest = [], marks = [];
  targets.forEach(function (t) {
    var logCol = colOf_(t.code, k.logCol);
    var cell = t.sheet.getRange(t.row, logCol);
    if (/^발송/.test(String(cell.getValue()))) return;
    var h = headersFor(t.code);
    var v = t.sheet.getRange(t.row, 1, 1, h.length).getValues()[0];
    var get = function (name) { return v[h.indexOf(name)]; };
    var c = courseByCode_(t.code);
    var phone = String(get('휴대폰')).replace(/\D/g, '');
    if (!phone) return;
    var status = get('상태') === '대기' ? '대기 ' + get('대기순번') + '번' : '접수 확정';
    var vars = {
      '#{이름}': String(get('성명')),
      '#{과정명}': c.title,
      '#{교육일시}': c.when,
      '#{장소}': c.place,
      '#{접수번호}': String(get('접수번호')),
      '#{접수상태}': status,
      '#{대기순번}': String(get('대기순번')),
      '#{수강료}': Number(get('수강료')).toLocaleString('ko-KR') + '원',
      '#{준비물}': c.prep,
      '#{이메일}': String(get('이메일')),
      '#{설문주소}': SURVEY_URL + '?c=' + t.code,
      '#{과정코드}': t.code
    };
    var rep = Object.keys(vars).map(function (key) { return { Key: key, Value: vars[key] }; });
    dest.push({ Name: String(get('성명')), Phone: phone, Replace_Datas: rep, Replace_Fail_Datas: rep });
    marks.push(cell);
  });
  if (!dest.length) return 0;
  var stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM-dd HH:mm');
  if (!cfg.on) {
    marks.forEach(function (cell) { cell.setValue('미발송(알림톡 꺼짐) ' + stamp); });
    return 0;
  }
  var payload = {
    Service: 'ATALK', Type: 'Send',
    Template_Seq: cfg.codes[kind],
    Callback: cfg.callback,
    Subject: k.subject,
    Main_Text: k.subject,
    Fail_To: cfg.failTo === '없음' ? '' : cfg.failTo,
    Fail_To_Template: '1',
    Destination: JSON.stringify(dest)
  };
  var res = callApi_(payload);
  var msg = res.Result === 'OK'
    ? '발송 ' + stamp + ' (발송번호 ' + res.Job_No + ')'
    : '실패 ' + stamp + ': ' + (res.Message || res.Code || JSON.stringify(res));
  marks.forEach(function (cell) { cell.setValue(msg); });
  return dest.length;
}

function callApi_(params) {
  var p = PropertiesService.getScriptProperties();
  var id = p.getProperty('BALSONG_ID'), pw = p.getProperty('BALSONG_PW');
  if (!id || !pw) return { Result: 'ERROR', Message: '발송닷컴 계정이 설정되지 않았습니다(메뉴 알림톡 > 발송닷컴 계정 설정).' };
  params.UserID = id;
  params.UserPW = pw;
  try {
    var r = UrlFetchApp.fetch(API_URL, { method: 'post', payload: params, muteHttpExceptions: true });
    var text = r.getContentText();
    try { return JSON.parse(text); } catch (e) { return { Result: 'ERROR', Message: 'HTTP ' + r.getResponseCode() + ' ' + text.slice(0, 200) }; }
  } catch (ex) {
    return { Result: 'ERROR', Message: ex.message };
  }
}

/** 점검용: 계정 저장 여부·템플릿 상태·트리거를 실행 로그에 출력 (비밀번호 값은 출력하지 않음) */
function diag() {
  var p = PropertiesService.getScriptProperties();
  console.log('발송닷컴 아이디 저장: ' + (p.getProperty('BALSONG_ID') ? '예' : '아니오') + ' / 비밀번호 저장: ' + (p.getProperty('BALSONG_PW') ? '예' : '아니오'));
  var cfg = readAlimCfg_();
  console.log('알림톡 발송 스위치: ' + (cfg.on ? '켜짐' : '꺼짐') + ' / 발신번호: ' + cfg.callback + ' / 템플릿: ' + JSON.stringify(cfg.codes));
  var res = callApi_({ Service: 'ATALK', Type: 'Template_List', Status: '' });
  console.log('발송닷컴 연결: ' + res.Result + (res.Message ? ' (' + res.Message + ')' : '') + ' / 잔액: ' + res.Cash);
  var want = [cfg.codes.apply, cfg.codes.wait, cfg.codes.paid, cfg.codes.done];
  (res.List || []).forEach(function (t) {
    if (want.indexOf(String(t.Template_Seq)) >= 0) console.log('템플릿 ' + t.Template_Seq + ' ' + t.Template_NM + ': ' + t.Status + ' / 채널 ' + t.Channel_ID);
  });
  console.log('트리거: ' + ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction() + '(' + t.getEventType() + ')'; }).join(', '));
}


/* ───────────── 수료증 ───────────── */
var CERT_IMG_BASE = 'https://raw.githubusercontent.com/webmaster689/2027-leader-special-edu/main/cert/';
/** 저장소의 cert/ 파일을 캐시 없이 최신본으로 가져옴 */
function certAsset_(name) {
  var r = UrlFetchApp.fetch('https://api.github.com/repos/webmaster689/2027-leader-special-edu/contents/cert/' + name + '?ref=main',
    { headers: { Accept: 'application/vnd.github.raw' }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) r = UrlFetchApp.fetch(CERT_IMG_BASE + name); // API 한도 초과 시 일반 주소로
  return r.getBlob().setName(name);
}

/** 테스트 후 수료증 발급번호를 2027-001부터 다시 시작 (실제 발급 시작 전에만 사용) */
function resetCertSeq() {
  PropertiesService.getScriptProperties().deleteProperty('CERT_SEQ');
  try { SpreadsheetApp.getUi().alert('발급번호를 초기화했습니다. 다음 수료증은 2027-001호부터 발급됩니다.'); } catch (e) {}
}
var SEAL_B64 = ''; // 직인 이미지는 보안상 공개 저장소에 올리지 않고 Apps Script 안에만 넣어 둠

function certFolders_() {
  var p = PropertiesService.getScriptProperties();
  var root = DriveApp.getFolderById(p.getProperty('CERT_ROOT_ID'));
  var out = {};
  COURSES.forEach(function (c) {
    var it = root.getFoldersByName(c.sheet);
    out[c.code] = it.hasNext() ? it.next() : root.createFolder(c.sheet);
  });
  return out;
}

/** A4 세로(210×297mm) 빈 PPTX를 Google 프레젠테이션으로 변환해 폴더에 만듦 */
function createA4Deck_(name, folderId, blankName) {
  var pptx = certAsset_(blankName || 'blank_a4.pptx').getBytes();
  var bd = 'cert' + Date.now();
  var meta = { name: name, mimeType: 'application/vnd.google-apps.presentation', parents: [folderId] };
  var head = Utilities.newBlob('--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) +
    '\r\n--' + bd + '\r\nContent-Type: application/vnd.openxmlformats-officedocument.presentationml.presentation\r\n\r\n').getBytes();
  var tail = Utilities.newBlob('\r\n--' + bd + '--').getBytes();
  var res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true', {
    method: 'post', contentType: 'multipart/related; boundary=' + bd,
    payload: head.concat(pptx).concat(tail),
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
  });
  if (res.getResponseCode() >= 300) throw new Error('템플릿 생성 실패: ' + res.getContentText());
  return JSON.parse(res.getContentText()).id;
}

/** 수료증 템플릿(Google 프레젠테이션, A4 세로)과 과정별 폴더를 만듦 */
function buildCertTemplate() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var p = PropertiesService.getScriptProperties();
  var parent = DriveApp.getFileById(ss.getId()).getParents().next();
  var rootIt = parent.getFoldersByName('수료증');
  var root = rootIt.hasNext() ? rootIt.next() : parent.createFolder('수료증');
  p.setProperty('CERT_ROOT_ID', root.getId());
  certFolders_();

  // 이전 템플릿은 휴지통으로
  var oldId = p.getProperty('CERT_TEMPLATE_ID');
  if (oldId) { try { DriveApp.getFileById(oldId).setTrashed(true); } catch (e) {} }
  // Slides API로 새로 만들면 크기 지정이 무시되므로, A4 세로 빈 파일을 변환해서 만듦
  var presId = createA4Deck_('2027 역량강화교육 수료증 템플릿', root.getId());
  var pres = { presentationId: presId };
  var deck = SlidesApp.openById(presId);
  var slide = deck.getSlides()[0];
  slide.getPageElements().forEach(function (e) { e.remove(); });
  var W = 595.28, H = 841.89, FONT = 'Nanum Myeongjo', NAVY = '#1F3A5F';
  var img = function (name) { return certAsset_(name); };

  // 테두리
  var b1 = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 22, 22, W - 44, H - 44);
  b1.getFill().setTransparent(); b1.getBorder().setWeight(2).getLineFill().setSolidFill(NAVY);
  var b2 = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 29, 29, W - 58, H - 58);
  b2.getFill().setTransparent(); b2.getBorder().setWeight(0.6).getLineFill().setSolidFill(NAVY);
  // 워터마크 (글자 뒤)
  slide.insertImage(img('cert_watermark.png'), (W - 330) / 2, 330, 330, 330 * 243 / 388);
  // 로고
  slide.insertImage(img('cert_power_logo.png'), W - 70 - 150, 62, 150, 150 * 151 / 430);

  var box = function (text, x, y, w, h, size, bold, align, spacing) {
    var t = slide.insertTextBox(text, x, y, w, h);
    var r = t.getText();
    r.getTextStyle().setFontFamily(FONT).setFontSize(size).setBold(!!bold).setForegroundColor('#111111');
    r.getParagraphStyle().setParagraphAlignment(align || SlidesApp.ParagraphAlignment.START);
    if (spacing) r.getParagraphStyle().setLineSpacing(spacing);
    return t;
  };
  box('제 {{발급번호}} 호', 62, 120, 250, 24, 12, true);
  box('수  료  증', 0, 165, W, 60, 38, true, SlidesApp.ParagraphAlignment.CENTER);
  box('교 육 명 : 2027 부산 사회복지사 역량강화교육\n주    제 : {{주제}}\n일    자 : {{일자}}\n소    속 : {{소속}}\n성    명 : {{성명}}',
    78, 270, W - 156, 170, 14, true, null, 190);
  box('귀하는 본 협회가 주최한 역량강화 및 전문성 증진을 위한 「{{주제}}」 과정을 수료하였으므로 이 증서를 수여합니다.',
    78, 470, W - 156, 90, 16, false, SlidesApp.ParagraphAlignment.JUSTIFIED, 180);
  box('{{발급일}}', 0, 610, W, 30, 16, true, SlidesApp.ParagraphAlignment.CENTER);
  slide.insertImage(img('cert_logo.png'), 92, 702, 50, 50 * 47 / 78);
  box('부산광역시사회복지사협회장  윤 해 복', 146, 696, 380, 40, 18, true);
  if (SEAL_B64) {
    var seal = Utilities.newBlob(Utilities.base64Decode(SEAL_B64), 'image/png', 'seal.png');
    slide.insertImage(seal, 476, 682, 64, 64 * 100 / 97); // '복' 글자가 보이도록 이름 오른쪽 끝에 살짝 걸치게
  }
  deck.saveAndClose();
  p.setProperty('CERT_TEMPLATE_ID', pres.presentationId);
  var st = ss.getSheetByName(SETTINGS);
  st.getRange('A22:B24').setValues([
    ['메일 발신 주소', st.getRange('B22').getValue() || 'webmaster@basw.or.kr'],
    ['수료증 템플릿', 'https://docs.google.com/presentation/d/' + pres.presentationId + '/edit'],
    ['수료증 폴더', root.getUrl()]
  ]);
  try { SpreadsheetApp.getUi().alert('수료증 템플릿과 과정별 폴더를 만들었습니다. 설정 탭 B23 링크에서 디자인을 손볼 수 있어요.'); } catch (e) {}
}

/** 수료 체크된 행의 수료증 PDF를 과정별 폴더에 만듦 (이미 만든 행은 건너뜀) */
function makeCerts_(targets) {
  var p = PropertiesService.getScriptProperties();
  var tid = p.getProperty('CERT_TEMPLATE_ID');
  if (!tid || !targets.length) return 0;
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var made = 0;
  try {
    var folders = certFolders_();
    var tmpl = DriveApp.getFileById(tid);
    targets.forEach(function (t) {
      var h = headersFor(t.code);
      var v = t.sheet.getRange(t.row, 1, 1, h.length).getValues()[0];
      var get = function (n) { return v[h.indexOf(n)]; };
      var col = function (n) { return h.indexOf(n) + 1; };
      if (get('수료증')) return;
      if (get('상태') === '취소') return;
      var no = String(get('발급번호') || '');
      if (!no) {
        var seq = Number(p.getProperty('CERT_SEQ') || 0) + 1;
        p.setProperty('CERT_SEQ', String(seq));
        no = '2027-' + ('00' + seq).slice(-3);
        t.sheet.getRange(t.row, col('발급번호')).setValue(no);
      }
      var c = courseByCode_(t.code);
      var name = String(get('성명')).trim(), org = String(get('소속기관')).trim();
      var copy = tmpl.makeCopy('tmp_' + no, DriveApp.getRootFolder());
      var deck = SlidesApp.openById(copy.getId());
      var rep = { '{{발급번호}}': no, '{{주제}}': c.subject, '{{일자}}': c.certDate, '{{소속}}': org, '{{성명}}': name, '{{발급일}}': c.issueDate };
      Object.keys(rep).forEach(function (k) { deck.replaceAllText(k, rep[k]); });
      deck.saveAndClose();
      var pdf = copy.getAs('application/pdf').setName(no + '_' + name + '_' + org + '.pdf');
      var f = folders[t.code].createFile(pdf);
      copy.setTrashed(true);
      t.sheet.getRange(t.row, col('수료증')).setValue(f.getUrl());
      made++;
    });
  } finally {
    lock.releaseLock();
  }
  return made;
}

function makeMissingCerts() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var targets = [];
  COURSES.forEach(function (c) {
    var sh = ss.getSheetByName(c.sheet), last = lastDataRow_(sh);
    if (last < 2) return;
    var done = sh.getRange(2, colOf_(c.code, '수료'), last - 1, 1).getValues();
    done.forEach(function (r, i) { if (r[0] === true) targets.push({ sheet: sh, row: i + 2, code: c.code }); });
  });
  var n = makeCerts_(targets);
  SpreadsheetApp.getUi().alert('수료증 ' + n + '건을 새로 만들었습니다.');
}

/** 수료증 PDF가 있고 아직 메일을 안 보낸 사람에게 신청서 이메일로 일괄 발송 */
function sendCertMails() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ui = SpreadsheetApp.getUi();
  var from = String(ss.getSheetByName(SETTINGS).getRange('B22').getValue()).trim();
  var me = Session.getActiveUser().getEmail();
  var aliases = GmailApp.getAliases();
  var list = [];
  COURSES.forEach(function (c) {
    var sh = ss.getSheetByName(c.sheet), last = lastDataRow_(sh);
    if (last < 2) return;
    var h = headersFor(c.code);
    sh.getRange(2, 1, last - 1, h.length).getValues().forEach(function (v, i) {
      var url = String(v[h.indexOf('수료증')]), mail = String(v[h.indexOf('이메일')]).trim();
      if (url && mail && !v[h.indexOf('수료증 메일')]) list.push({ sh: sh, row: i + 2, c: c, v: v, h: h, url: url, mail: mail });
    });
  });
  if (!list.length) { ui.alert('보낼 수료증이 없습니다. (수료증이 만들어졌고 아직 메일을 안 보낸 사람만 보냅니다)'); return; }
  var useFrom = from && from !== me && aliases.indexOf(from) >= 0;
  var senderText = useFrom ? from : me;
  if (ui.alert('수료증 메일 발송', list.length + '명에게 수료증을 메일로 보냅니다.\n보내는 주소: ' + senderText + '\n계속할까요?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  var sent = 0;
  list.forEach(function (x) {
    var name = String(x.v[x.h.indexOf('성명')]);
    var id = (x.url.match(/[-\w]{25,}/) || [])[0];
    var stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM-dd HH:mm');
    try {
      var blob = DriveApp.getFileById(id).getBlob();
      var subject = '[부산광역시사회복지사협회] 2027 부산 사회복지사 역량강화교육 수료증 발송';
      var html = name + ' 선생님, 안녕하세요.<br>부산광역시사회복지사협회입니다.<br><br>' +
        '2027 부산 사회복지사 역량강화교육 「' + x.c.subject + '」(' + x.c.certDate + ') 과정에 함께해 주셔서 감사합니다.<br>' +
        '수료증을 첨부해 드리니 확인해 주세요.<br><br>문의 051-507-1285<br>부산광역시사회복지사협회 교육팀 드림';
      sendMail_(x.mail, subject, html, [blob]);
      x.sh.getRange(x.row, x.h.indexOf('수료증 메일') + 1).setValue('발송 ' + stamp);
      sent++;
    } catch (e) {
      x.sh.getRange(x.row, x.h.indexOf('수료증 메일') + 1).setValue('실패 ' + stamp + ': ' + e.message);
    }
  });
  ui.alert(sent + '명에게 발송했습니다. 결과는 각 시트의 "수료증 메일" 열을 확인하세요.');
}


/* ───────────── 영수증 (무통장입금) ───────────── */
var RCPT_SEAL_NAME = '협회직인.png'; // 협회 직인 이미지는 공개 저장소에 두지 않고 드라이브 '영수증' 폴더에 이 이름으로 넣어 둠

/** 설정 B22 주소가 내 계정의 '다른 주소로 보내기'에 등록돼 있으면 그 주소로, 아니면 내 계정으로 보냄 */
function sendMail_(to, subject, html, attachments) {
  var from = String(SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS).getRange('B22').getValue()).trim();
  var me = Session.getEffectiveUser().getEmail();
  var opt = { htmlBody: html, attachments: attachments || [], name: '부산광역시사회복지사협회' };
  if (from && from !== me && GmailApp.getAliases().indexOf(from) >= 0) opt.from = from;
  GmailApp.sendEmail(to, subject, html.replace(/<br>/g, '\n'), opt);
}

function rcptAutoOn_() {
  var st = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS);
  return String(st.getRange('B27').getValue()).trim() !== '꺼짐';
}

/** 50000 → 오만, 100000 → 십만 */
function korAmount_(n) {
  var d = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'], u = ['', '십', '백', '천'], big = ['', '만', '억'];
  var out = '', g = 0;
  n = Math.floor(Number(n) || 0);
  if (!n) return '영';
  while (n > 0) {
    var part = n % 10000, s = '';
    for (var i = 3; i >= 0; i--) {
      var digit = Math.floor(part / Math.pow(10, i)) % 10;
      if (digit) s += (digit === 1 && i > 0 ? '' : d[digit]) + u[i];
    }
    if (s) out = s + big[g] + out;
    n = Math.floor(n / 10000); g++;
  }
  return out;
}

function rcptFolders_() {
  var root = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('RCPT_ROOT_ID'));
  var out = {};
  COURSES.forEach(function (c) {
    var it = root.getFoldersByName(c.sheet);
    out[c.code] = it.hasNext() ? it.next() : root.createFolder(c.sheet);
  });
  return out;
}

/** 영수증 템플릿(Google 프레젠테이션, A5 가로)과 '영수증' 폴더·과정별 폴더를 만듦 */
function buildReceiptTemplate() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var p = PropertiesService.getScriptProperties();
  var parent = DriveApp.getFileById(ss.getId()).getParents().next();
  var it = parent.getFoldersByName('영수증');
  var root = it.hasNext() ? it.next() : parent.createFolder('영수증');
  p.setProperty('RCPT_ROOT_ID', root.getId());
  rcptFolders_();

  var oldId = p.getProperty('RCPT_TEMPLATE_ID');
  if (oldId) { try { DriveApp.getFileById(oldId).setTrashed(true); } catch (e) {} }
  var id = createA4Deck_('2027 역량강화교육 영수증 템플릿', root.getId(), 'blank_a5l.pptx');
  var deck = SlidesApp.openById(id);
  var slide = deck.getSlides()[0];
  slide.getPageElements().forEach(function (e) { e.remove(); });
  var W = 595.28, H = 419.53, TEAL = '#00776D', FONT = 'Nanum Gothic';

  var frame = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 16, 16, W - 32, H - 32);
  frame.getFill().setSolidFill(TEAL); frame.getBorder().setTransparent();
  var inner = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 30, 30, W - 60, H - 60);
  inner.getFill().setSolidFill('#FFFFFF'); inner.getBorder().setTransparent();

  var box = function (text, x, y, w, h, size, bold, align, color) {
    var t = slide.insertTextBox(text, x, y, w, h);
    var r = t.getText();
    r.getTextStyle().setFontFamily(FONT).setFontSize(size).setBold(!!bold).setForegroundColor(color || '#111111');
    r.getParagraphStyle().setParagraphAlignment(align || SlidesApp.ParagraphAlignment.START);
    t.setContentAlignment(SlidesApp.ContentAlignment.MIDDLE);
    return t;
  };
  box('영  수  증', 0, 50, W, 56, 34, true, SlidesApp.ParagraphAlignment.CENTER);

  var X1 = 112, X2 = W - 112, rowH = 24, y0 = 128;
  [['입 금 자', '{{입금자}}'], ['금      액', '{{금액}}'], ['내      역', '{{내역}}']].forEach(function (r, i) {
    var y = y0 + i * (rowH + 4);
    box(r[0], X1, y, 70, rowH, 12, true, null, '#0B2A4A');
    box(r[1], X1 + 70, y, X2 - X1 - 70, rowH, 12, false);
    var ln = slide.insertLine(SlidesApp.LineCategory.STRAIGHT, X1, y + rowH + 1, X2, y + rowH + 1);
    ln.setWeight(0.75).getLineFill().setSolidFill('#333333');
    if (i < 2) ln.setDashStyle(SlidesApp.DashStyle.DOT);
  });

  box('상기 금액을 정히 영수함.', 0, 222, W, 26, 15, true, SlidesApp.ParagraphAlignment.CENTER);
  box('{{영수일}}', 0, 248, W, 26, 15, false, SlidesApp.ParagraphAlignment.CENTER);

  var lw = 250, lh = lw * 120 / 1012, lx = (W - lw) / 2 - 12, ly = 318;
  slide.insertImage(certAsset_('rcpt_logo.png'), lx, ly, lw, lh);
  var sealIt = root.getFilesByName(RCPT_SEAL_NAME);
  if (sealIt.hasNext()) slide.insertImage(sealIt.next().getBlob(), lx + lw - 26, ly - 14, 56, 56 * 79 / 82);
  deck.saveAndClose();
  p.setProperty('RCPT_TEMPLATE_ID', id);
  var st = ss.getSheetByName(SETTINGS);
  st.getRange('A25:B26').setValues([
    ['영수증 템플릿', 'https://docs.google.com/presentation/d/' + id + '/edit'],
    ['영수증 폴더', root.getUrl()]
  ]);
  if (!st.getRange('B27').getValue()) {
    st.getRange('A27:B27').setValues([['입금확인 시 영수증 자동 메일', '켜짐']]);
    st.getRange('B27').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['켜짐', '꺼짐']).build());
  }
  try { SpreadsheetApp.getUi().alert('영수증 템플릿과 영수증 폴더를 만들었습니다. 설정 탭 B25 링크에서 디자인을 손볼 수 있어요.' + (root.getFilesByName(RCPT_SEAL_NAME).hasNext() ? '' : '\n\n※ 영수증 폴더에 직인 이미지(' + RCPT_SEAL_NAME + ')가 없어 직인 없이 만들었습니다. 넣은 뒤 다시 실행하세요.')+''); } catch (e) {}
}

/**
 * 입금확인된 행의 영수증 PDF를 만들고(이미 있으면 그대로), mail이 true면 아직 안 보낸 사람에게 메일 발송
 * @return {made, sent}
 */
function makeReceipts_(targets, mail) {
  var p = PropertiesService.getScriptProperties();
  var tid = p.getProperty('RCPT_TEMPLATE_ID');
  var res = { made: 0, sent: 0 };
  if (!tid || !targets.length) return res;
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var folders = rcptFolders_();
    var tmpl = DriveApp.getFileById(tid);
    targets.forEach(function (t) {
      var h = headersFor(t.code);
      var v = t.sheet.getRange(t.row, 1, 1, h.length).getValues()[0];
      var get = function (n) { return v[h.indexOf(n)]; };
      var col = function (n) { return h.indexOf(n) + 1; };
      if (get('상태') === '취소' || get('입금확인') !== true) return;
      var c = courseByCode_(t.code);
      var name = String(get('성명')).trim(), org = String(get('소속기관')).trim();
      var fee = Number(String(get('수강료')).replace(/\D/g, '')) || 0;
      var stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM-dd HH:mm');
      var url = String(get('영수증') || '');
      var file = null;
      if (url) {
        try { file = DriveApp.getFileById((url.match(/[-\w]{25,}/) || [])[0]); } catch (e) { file = null; }
      }
      if (!file) {
        var copy = tmpl.makeCopy('tmp_rcpt_' + name, DriveApp.getRootFolder());
        var deck = SlidesApp.openById(copy.getId());
        var rep = {
          '{{입금자}}': get('영수증 기관명 발급 희망 시 체크') === true && org ? org : name,
          '{{금액}}': '₩' + String(fee).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원(금' + korAmount_(fee) + '원정)',
          '{{내역}}': c.rcptItem,
          '{{영수일}}': Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy. M. d.')
        };
        Object.keys(rep).forEach(function (k) { deck.replaceAllText(k, rep[k]); });
        deck.saveAndClose();
        var pdf = copy.getAs('application/pdf').setName('영수증_' + name + '_' + org + '.pdf');
        file = folders[t.code].createFile(pdf);
        copy.setTrashed(true);
        t.sheet.getRange(t.row, col('영수증')).setValue(file.getUrl());
        res.made++;
      }
      var to = String(get('이메일')).trim();
      if (mail && to && !String(get('영수증 메일')).match(/^발송/)) {
        try {
          var html = name + ' 선생님, 안녕하세요.<br>부산광역시사회복지사협회입니다.<br><br>' +
            '2027 부산 사회복지사 역량강화교육 「' + c.subject + '」(' + c.when + ') 수강료 입금이 확인되어 영수증을 첨부해 드립니다.<br><br>' +
            '· 장소: ' + c.place + '<br>· 준비물: ' + c.prep + '<br><br>교육 당일 뵙겠습니다. 감사합니다.<br><br>문의 051-507-1285<br>부산광역시사회복지사협회 교육팀 드림';
          sendMail_(to, '[부산광역시사회복지사협회] 2027 역량강화교육 수강료 영수증', html, [file.getBlob()]);
          t.sheet.getRange(t.row, col('영수증 메일')).setValue('발송 ' + stamp);
          res.sent++;
        } catch (e) {
          t.sheet.getRange(t.row, col('영수증 메일')).setValue('실패 ' + stamp + ': ' + e.message);
        }
      }
    });
  } finally {
    lock.releaseLock();
  }
  return res;
}

/** 입금확인 체크된 사람 중 영수증이 없거나 메일이 안 나간 사람에게 만들어서 보냄 */
function sendMissingReceipts() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ui = SpreadsheetApp.getUi();
  var targets = [];
  COURSES.forEach(function (c) {
    var sh = ss.getSheetByName(c.sheet), last = lastDataRow_(sh);
    if (last < 2) return;
    var h = headersFor(c.code);
    sh.getRange(2, 1, last - 1, h.length).getValues().forEach(function (v, i) {
      if (v[h.indexOf('입금확인')] === true && v[h.indexOf('상태')] !== '취소' &&
        !String(v[h.indexOf('영수증 메일')]).match(/^발송/)) targets.push({ sheet: sh, row: i + 2, code: c.code });
    });
  });
  if (!targets.length) { ui.alert('보낼 영수증이 없습니다. (입금확인 체크됐고 아직 영수증 메일이 안 나간 사람만 보냅니다)'); return; }
  if (ui.alert('영수증 발송', targets.length + '명에게 영수증을 만들어 신청서 이메일로 보냅니다. 계속할까요?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  var r = makeReceipts_(targets, true);
  ui.alert('영수증 ' + r.made + '건을 새로 만들고, ' + r.sent + '명에게 메일을 보냈습니다. 결과는 각 시트의 "영수증 메일" 열을 확인하세요.');
}


/* ───────────── 만족도 설문 ───────────── */
var SURVEY_URL = 'https://webmaster689.github.io/2027-leader-special-edu/survey.html';
var SV_SHEET = '만족도_응답';
var SV_DEMO = ['성별', '연령', '근무분야', '경력기간', '직급', '기관종류', '교육 전 AI 활용 수준'];
var SV_OPS = ['운영_신청 및 사전 안내', '운영_장소 및 환경', '운영_시간 및 일정', '운영_내용 및 주제', '운영_운영 및 진행', '운영_전반적 만족도'];
var SV_ITEMS = ['전반 만족', '지식·기술 습득', '난이도 적절', '교육자료 도움', '교육목적 달성', '실무 도움', '전달능력', '전문성', '의사소통'];
var SV_OPEN = ['가장 유익했던 내용', '아쉬웠던 점·개선사항', '현장에 적용하고 싶은 것', '희망 교육 주제'];
/** 모든 과정 응답을 한 시트에: 과정 열로 구분, 강사별 문항은 그 과정 강사 열에만 값이 들어감 */
function svHeaders_() {
  var h = ['제출일시', '응답ID', '과정'].concat(SV_DEMO, SV_OPS);
  COURSES.forEach(function (c) { c.tutors.forEach(function (t) { SV_ITEMS.forEach(function (it) { h.push(t + '_' + it); }); }); });
  return h.concat(SV_OPEN);
}
function setupSurveySheets_(ss) {
  var h = svHeaders_();
  var sh = ss.getSheetByName(SV_SHEET) || ss.insertSheet(SV_SHEET);
  if (sh.getMaxColumns() < h.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length - sh.getMaxColumns());
  sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#16395f').setFontColor('#FFFFFF').setWrap(true);
  sh.setFrozenRows(1);
  sh.setFrozenColumns(3);
  sh.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm');
  sh.getRange(1, 1).setNote('척도 문항은 숫자로 저장됩니다: 1=매우 불만족(전혀 그렇지 않다) … 5=매우 만족(매우 그렇다)');
}
/** 웹 설문 제출 → 만족도_응답 시트에 수강 과정마다 1행 (같은 사람의 응답은 응답ID가 같음) */
function saveSurvey_(ss, d) {
  var codes = d.courses || (d.course ? [d.course] : []);
  var list = COURSES.filter(function (c) { return codes.indexOf(c.code) >= 0; });
  if (!list.length) return { ok: false, error: '수강하신 과정을 선택해 주세요.' };
  var demo = d.demo || [], ops = d.ops || [], open = d.open || [];
  var rts = d.ratings || {};
  if (Array.isArray(rts)) { var tmp = {}; tmp[list[0].code] = rts; rts = tmp; }   // 이전 형식 호환
  if (demo.length !== SV_DEMO.length || demo.some(function (v) { return !v; })) return { ok: false, error: '응답자 정보를 모두 선택해 주세요.' };
  if (ops.length !== SV_OPS.length || ops.some(function (v) { return !(v >= 1 && v <= 5); })) return { ok: false, error: '교육 운영 만족도를 모두 선택해 주세요.' };
  var bad = list.some(function (c) {
    var rt = rts[c.code] || [];
    return c.tutors.some(function (t, ti) {
      var a = rt[ti] || [];
      return a.length !== SV_ITEMS.length || a.some(function (v) { return !(v >= 1 && v <= 5); });
    });
  });
  if (bad) return { ok: false, error: '강사·강의 만족도를 모두 선택해 주세요.' };
  if (!ss.getSheetByName(SV_SHEET)) setupSurveySheets_(ss);
  var now = new Date();
  var id = Utilities.formatDate(now, 'Asia/Seoul', 'MMdd-HHmmss') + '-' + Math.floor(Math.random() * 900 + 100);
  var openV = SV_OPEN.map(function (x, i) { return String(open[i] || '').slice(0, 1000); });
  var rows = list.map(function (c) {
    var row = [now, id, c.label].concat(demo.map(String), ops.map(Number));
    COURSES.forEach(function (cc) {
      cc.tutors.forEach(function (t, ti) {
        SV_ITEMS.forEach(function (it, ii) { row.push(cc.code === c.code ? Number(rts[c.code][ti][ii]) : ''); });
      });
    });
    return row.concat(openV);
  });
  var sh = ss.getSheetByName(SV_SHEET), r = lastDataRow_(sh) + 1;
  if (r + rows.length - 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
  sh.getRange(r, 1, rows.length, rows[0].length).setValues(rows);
  return { ok: true, id: id, rows: rows.length };
}

/** 교육일 17:00 예약(시간 트리거) 설치 — 이미 지난 날짜는 건너뜀 */
function installSurveySchedule() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (/^sendSurvey(Auto)?D\d$/.test(t.getHandlerFunction())) ScriptApp.deleteTrigger(t);
  });
  var made = [];
  COURSES.forEach(function (c) {
    var a = c.surveyAt, when = new Date(a[0], a[1], a[2], a[3], a[4], 0);
    if (when.getTime() <= Date.now()) return;
    ScriptApp.newTrigger('sendSurveyAuto' + c.code).timeBased().at(when).create();
    made.push(Utilities.formatDate(when, 'Asia/Seoul', 'M/d HH:mm') + ' ' + c.label);
  });
  var msg = made.length ? '만족도조사 알림톡 예약:\n' + made.join('\n') : '예약할 교육일이 없습니다.';
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { console.log(msg); }
}
function showSurveySchedule() {
  var list = ScriptApp.getProjectTriggers().filter(function (t) { return /^sendSurveyAutoD\d$/.test(t.getHandlerFunction()); })
    .map(function (t) { return t.getHandlerFunction().slice(-2); });
  var cfg = readAlimCfg_();
  var msg = '예약된 과정: ' + (list.join(', ') || '없음') + '\n만족도조사 템플릿 코드(B29): ' + (cfg.codes.survey || '비어 있음') +
    '\n알림톡 발송: ' + (cfg.on ? '켜짐' : '꺼짐');
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { console.log(msg); }
}
/** 과정 확정자(취소 제외) 중 아직 안 받은 사람에게 만족도조사 알림톡 */
function sendSurvey_(code, silent) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var c = courseByCode_(code), sh = ss.getSheetByName(c.sheet), last = lastDataRow_(sh), targets = [];
  if (!readAlimCfg_().codes.survey) {
    if (!silent) SpreadsheetApp.getUi().alert('설정 B29에 만족도조사 템플릿 코드가 없습니다.');
    return 0;
  }
  var colAbs = colOf_(code, '당일불참');
  if (last >= 2) {
    var st = sh.getRange(2, 3, last - 1, 1).getValues(), ab = sh.getRange(2, colAbs, last - 1, 1).getValues();
    st.forEach(function (r, i) {
      if (String(r[0]).trim() === '확정' && ab[i][0] !== true) targets.push({ sheet: sh, row: i + 2, code: code });
    });
  }
  var n = notifyRows_('survey', targets);
  if (!silent) SpreadsheetApp.getUi().alert(c.label + ' 확정자 ' + n + '명에게 만족도조사 알림톡을 보냈습니다. (이미 받은 사람·당일불참 체크자 제외)');
  return n;
}
function sendSurveyD1() { sendSurvey_('D1'); }
function sendSurveyD2() { sendSurvey_('D2'); }
function sendSurveyD3() { sendSurvey_('D3'); }
function sendSurveyAutoD1() { sendSurvey_('D1', true); }
function sendSurveyAutoD2() { sendSurvey_('D2', true); }
function sendSurveyAutoD3() { sendSurvey_('D3', true); }


/* ───────────── 취소·환불 시 대기자 자동 확정 ───────────── */
/** 정원에 빈자리가 있으면 대기순번이 빠른 사람부터 '확정'으로 올리고 신청완료 알림톡 발송, 남은 대기순번 재정렬 */
function promoteWaitlist_(sh, c) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return; }
  var promoted = [];
  try {
    var cap = readSettings_(SpreadsheetApp.getActiveSpreadsheet()).caps[c.code];
    var last = lastDataRow_(sh);
    if (last < 2) return;
    var v = sh.getRange(2, 1, last - 1, 4).getValues();
    var confirmed = v.filter(function (r) { return r[2] === '확정'; }).length;
    var waits = [];
    v.forEach(function (r, i) { if (r[2] === '대기') waits.push({ row: i + 2, no: Number(r[3]) || 9999, i: i }); });
    waits.sort(function (a, b) { return a.no - b.no || a.i - b.i; });
    while (confirmed < cap && waits.length) {
      var w = waits.shift();
      sh.getRange(w.row, 3, 1, 2).setValues([['확정', '']]);
      promoted.push({ sheet: sh, row: w.row, code: c.code });
      confirmed++;
    }
    waits.forEach(function (w, k) { sh.getRange(w.row, 4).setValue(k + 1); });
  } finally {
    lock.releaseLock();
  }
  if (promoted.length) notifyRows_('apply', promoted);
}
