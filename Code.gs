/**
 * 2027 사회복지사 역량강화교육 「AI 시대, 복지기관은 어떻게 일할까?」 신청 접수
 * - 웹 신청서(GitHub Pages)에서 보낸 신청을 과정별 시트 3개에 나눠 저장
 * - 정원이 차면 대기자로 접수하고 대기 순번을 돌려줌
 * - '설정' 시트에서 정원·접수기간을 바꿀 수 있음
 */

var COURSES = [
  { code: 'D1', sheet: '1일차_0218_기관장과정', label: '1일차 2/18(목) 정수홍·양원석', cap: 80 },
  { code: 'D2', sheet: '2일차_0225_김종원', label: '2일차 2/25(목) 김종원', cap: 40 },
  { code: 'D3', sheet: '3일차_0226_김근태', label: '3일차 2/26(금) 김근태', cap: 40 }
];
var FEE_MEMBER = 50000;
var FEE_NONMEMBER = 70000;
var SETTINGS = '설정';

var BASE_HEADERS = ['접수번호', '접수일시', '상태', '대기순번', '성명', '생년월일', '휴대폰', '이메일',
  '소속기관', '직위', '연회비 납부', '수강료'];
var EXTRA_HEADERS = {
  D1: [],
  D2: ['ChatGPT 유료 구독', '구글 계정 보유', '노트북 지참 확인'],
  D3: ['노트북 지참 확인']
};
var TAIL_HEADERS = ['개인정보 동의', '입금확인', '비고'];

function headersFor(code) {
  return BASE_HEADERS.concat(EXTRA_HEADERS[code], TAIL_HEADERS);
}

/** 처음 한 번 실행: 과정별 시트 3개와 설정 시트를 만듦 */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  COURSES.forEach(function (c) {
    var sh = ss.getSheetByName(c.sheet) || ss.insertSheet(c.sheet);
    var h = headersFor(c.code);
    sh.getRange(1, 1, 1, h.length).setValues([h])
      .setFontWeight('bold').setBackground('#0E2A47').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm:ss');
    sh.getRange('F:G').setNumberFormat('@');
    sh.setColumnWidth(2, 150);
    sh.setColumnWidth(9, 180);
  });
  var st = ss.getSheetByName(SETTINGS) || ss.insertSheet(SETTINGS);
  st.clear();
  st.getRange(1, 1, 1, 4).setValues([['과정코드', '시트 이름', '과정', '정원']]).setFontWeight('bold');
  COURSES.forEach(function (c, i) {
    st.getRange(i + 2, 1, 1, 4).setValues([[c.code, c.sheet, c.label, c.cap]]);
  });
  st.getRange(6, 1, 2, 2).setValues([
    ['접수 시작', new Date(2027, 0, 25, 9, 0, 0)],
    ['접수 마감', new Date(2027, 1, 5, 18, 0, 0)]
  ]);
  st.getRange('B6:B7').setNumberFormat('yyyy-mm-dd hh:mm');
  st.getRange(9, 1, 3, 1).setValues([
    ['※ 정원은 D열 숫자를 바꾸면 바로 반영됩니다.'],
    ['※ 접수 기간 밖에는 신청이 막힙니다. 테스트할 때는 접수 시작을 지금보다 이전 시각으로 바꾸세요.'],
    ['※ 확정자가 취소하면 상태를 "취소"로 바꾸고, 대기 1번에게 연락한 뒤 상태를 "확정"으로 바꿔 주세요.']
  ]);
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
  try {
    var d = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var s = readSettings_(ss);
    var state = isOpen_(s);
    if (state !== 'open') {
      return json_({ ok: false, error: state === 'before' ? '아직 신청 기간이 아닙니다.' : '신청이 마감되었습니다.' });
    }
    var err = validate_(d);
    if (err) return json_({ ok: false, error: err });

    var member = d.member === '납부';
    var fee = member ? FEE_MEMBER : FEE_NONMEMBER;
    var phone = String(d.phone).replace(/\D/g, '');
    var phoneFmt = phone.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');
    var now = new Date();
    var results = [];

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
      row = row.concat(['동의', '', '']);
      sh.appendRow(row);
      results.push({ code: c.code, label: c.label, status: status, wait: wait, receipt: receipt, fee: fee });
    });
    return json_({ ok: true, results: results });
  } catch (ex) {
    return json_({ ok: false, error: '접수 중 오류가 발생했습니다. 협회로 문의해 주세요. (' + ex.message + ')' });
  } finally {
    lock.releaseLock();
  }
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
    if (!d.d2Google || !d.d2Laptop) return '2/25 과정의 준비사항(구글 계정, 노트북)을 확인해 주세요.';
  }
  if (d.courses.indexOf('D3') >= 0 && !d.d3Laptop) return '2/26 과정의 노트북 지참을 확인해 주세요.';
  if (!d.consent) return '개인정보 수집·이용에 동의해 주세요.';
  return '';
}
