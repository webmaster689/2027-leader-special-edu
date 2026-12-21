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
    prep: '없음' },
  { code: 'D2', sheet: '2일차_0225_김종원', label: '2일차 2/25(목) 김종원', cap: 40,
    title: '[2/25] 나만의 업무 도구로 줄이는 반복 업무 (김종원)',
    when: '2027. 2. 25.(목) 09:00~18:00', place: '부산사회복지종합센터 310호(전산교육실)',
    prep: '개인 노트북, 노트북 충전기, 구글 계정, ChatGPT 유료 계정' },
  { code: 'D3', sheet: '3일차_0226_김근태', label: '3일차 2/26(금) 김근태', cap: 40,
    title: '[2/26] AI, 오늘 내 업무에 써봅니다 (김근태)',
    when: '2027. 2. 26.(금) 09:00~18:00', place: '부산사회복지종합센터 310호(전산교육실)',
    prep: '개인 노트북, 노트북 충전기 (ChatGPT 유료 계정 권장)' }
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
var TAIL_HEADERS = ['개인정보 동의', '입금확인', '수료', '비고', '알림톡_신청', '알림톡_입금', '알림톡_수료', '알림톡_대기'];

var KINDS = {
  apply: { label: '신청완료', logCol: '알림톡_신청', subject: '역량강화교육 신청 완료 안내' },
  wait: { label: '대기접수', logCol: '알림톡_대기', subject: '역량강화교육 대기 접수 안내' },
  paid: { label: '입금완료', logCol: '알림톡_입금', subject: '수강료 입금 완료 안내' },
  done: { label: '수료안내', logCol: '알림톡_수료', subject: '수료증 발송 안내' }
};

function headersFor(code) {
  return BASE_HEADERS.concat(EXTRA_HEADERS[code], TAIL_HEADERS);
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
    sh.getRange(1, 1, 1, sh.getMaxColumns()).clearContent();
    sh.getRange(1, 1, 1, h.length).setValues([h])
      .setFontWeight('bold').setBackground('#0E2A47').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm:ss');
    sh.getRange('F:G').setNumberFormat('@');
    sh.setColumnWidth(2, 150);
    sh.setColumnWidth(9, 180);
    var rule = SpreadsheetApp.newDataValidation().requireCheckbox().build();
    [colOf_(c.code, '입금확인'), colOf_(c.code, '수료')].forEach(function (col) {
      sh.getRange(2, col, sh.getMaxRows() - 1, 1).setDataValidation(rule);
      sh.getRange(1, col).setBackground('#16B97A');
    });
  });
  var st = ss.getSheetByName(SETTINGS) || ss.insertSheet(SETTINGS);
  // 기존 설정값(정원·접수기간·발송 스위치)은 유지
  var keep = st.getLastRow() >= 7 ? {
    caps: st.getRange(2, 4, 3, 1).getValues(),
    start: st.getRange('B6').getValue(), end: st.getRange('B7').getValue(),
    on: st.getRange('B13').getValue()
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
    ['※ 확정자가 취소하면 상태를 "취소"로 바꾸고, 대기 1번에게 연락한 뒤 상태를 "확정"으로 바꿔 주세요.']
  ]);
  st.getRange(13, 1, 8, 2).setValues([
    ['알림톡 발송', keep && keep.on === '켜짐' ? '켜짐' : '꺼짐'],
    ['신청완료 템플릿 코드', 16102],
    ['대기접수 템플릿 코드', 16103],
    ['입금완료 템플릿 코드', 16100],
    ['수료안내 템플릿 코드', 16101],
    ['발신번호', '01067031285'],
    ['실패 시 문자 전환', 'LMS'],
    ['※ 카카오 심사가 끝나 4개 템플릿이 모두 "승인"되면 B13을 "켜짐"으로 바꾸세요.', '']
  ]);
  st.getRange('A13:A19').setFontWeight('bold');
  st.getRange('B13').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['켜짐', '꺼짐']).build());
  st.getRange('B18').setNumberFormat('@').setValue('01067031285');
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
    codes: { apply: v[1], wait: v[2], paid: v[3], done: v[4] },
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

function counts_(sh) {
  var last = sh.getLastRow();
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
      row = row.concat(['동의', false, false, '', '', '', '', '']);
      sh.appendRow(row);
      toNotify.push({ sheet: sh, row: sh.getLastRow(), code: c.code, status: status });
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
  }
  [['paid', colPaid], ['done', colDone]].forEach(function (pair) {
    var col = pair[1];
    if (col < c0 || col > c0 + nc - 1) return;
    var targets = [];
    for (var r = Math.max(r0, 2); r < r0 + nr; r++) {
      if (sh.getRange(r, col).getValue() === true) targets.push({ sheet: sh, row: r, code: c.code });
    }
    notifyRows_(pair[0], targets);
  });
}

/** 신청완료 알림톡이 아직 안 나간 행에 보내기 (알림톡을 켠 뒤 밀린 신청자용) */
function resendApply() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var targets = [];
  COURSES.forEach(function (c) {
    var sh = ss.getSheetByName(c.sheet);
    var last = sh.getLastRow();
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
      '#{이메일}': String(get('이메일'))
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
