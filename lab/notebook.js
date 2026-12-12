import {lessons,sequence} from './lessons.js';
const key = 'nexora-uno-lab-v1';

export function loadBook() {
  let stored;
  try { stored = JSON.parse(localStorage.getItem(key)); } catch {}
  return lessons.map(({code,pin}, i) => {
    const row = stored?.[i];
    return {
      code:typeof row?.code==='string' ? row.code : code,
      pin:[13,12,8].includes(row?.pin) ? row.pin : pin,
      note:typeof row?.note==='string' ? row.note : '',
      first:row?.first || null, last:row?.last || null,
    };
  });
}
export function saveBook(book) {
  try { localStorage.setItem(key,JSON.stringify(book)); return true; }
  catch { return false; }
}
export function download(name,text) {
  const url = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}
export function recordText(record) {
  if (!record) return 'Нет измерений';
  const result = record.ok ? 'Сигнал соответствует заданию.' : record.text;
  const details = record.details && !result.includes(record.details) ? ' ' + record.details : '';
  return 'D' + record.pin + ' · ' + result + details + (record.bits ? ' ' + record.bits : '');
}
export function report(book) {
  const rows = ['Нексора. Световой пароль на Arduino Uno', 'Эмуляция ATmega328P. Наблюдения из браузера студента.'];
  sequence.forEach(i => {
    const entry=book[i];
    const lesson = lessons[i];
    rows.push('',lesson.subject,lesson.title,lesson.task);
    if (!entry.last) rows.push('Замеров пока нет.');
    else {
      rows.push('Первый опыт',recordText(entry.first),'Последний опыт',recordText(entry.last),
        'Программа последнего измерения',entry.last.code);
      if (entry.code!==entry.last.code || entry.pin!==entry.last.pin) rows.push('После измерения изменена программа или схема.');
    }
    rows.push(lesson.question,entry.note.trim() || 'Объяснение не записано.');
  });
  return '\uFEFF'+rows.join('\r\n')+'\r\n';
}
