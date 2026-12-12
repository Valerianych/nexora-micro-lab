import {lessons, sequence} from './lessons.js';
import {byId as $} from './view.js';
import {saveBook,download,recordText,report} from './notebook.js';

const modal = $('modal');
const content = $('content');
export function openDialog(title,html) {
  $('modal-title').textContent = title;
  content.innerHTML = html;
  modal.showModal();
  modal.scrollTop = 0;
}
export function hardware(pin,name,code) {
  const prompt = pin===13
    ? 'Сначала проверь, что на модели мигает индикатор L. На настоящей Uno R3 он тоже связан с D13.'
    : 'В модели внешний светодиод на D'+pin+'. Чтобы повторить опыт со встроенным L без внешних деталей, выбери D13 и направь на него сигнал в программе. Проверь результат в модели.';
  openDialog('Повтори на своей Uno R3',`
    <p>${prompt}</p>
    <ol>
      <li>Скачай свой скетч и открой его в Arduino IDE. Если программа предложит создать папку с именем скетча, согласись.</li>
      <li>Подключи Uno R3 к компьютеру USB-кабелем с передачей данных. Выбери плату Arduino Uno и её порт.</li>
      <li>Нажми «Загрузить» в Arduino IDE. Сравни ритм индикатора L на плате и в модели.</li>
    </ol>
    <p>Файл содержит текущий текст редактора. Загрузка через IDE заменит программу на плате.</p>
    <p><a href="https://support.arduino.cc/hc/en-us/articles/4733418441116-Upload-a-sketch-in-Arduino-IDE" target="_blank" rel="noopener">Инструкция Arduino с иллюстрациями</a></p>
    <button class="main-action">Скачать ${name}</button>`);
  content.querySelector('button').onclick=()=>download(name,code+'\n');
}
export function journal(book) {
  openDialog('Журнал опытов','<p>Запиши, что проверял и как изменился результат. Замеры и программа попадут в отчёт вместе с твоим объяснением.</p>');
  sequence.forEach(i=>{
    const lesson=lessons[i];
    const el = document.createElement('section');
    el.innerHTML = '<h3></h3><p></p><label><span></span><textarea rows="2" placeholder="Мой вывод"></textarea></label>';
    el.querySelector('h3').textContent = lesson.title;
    el.querySelector('p').textContent = recordText(book[i].last);
    el.querySelector('span').textContent = lesson.question;
    const input = el.querySelector('textarea');
    input.value = book[i].note;
    input.oninput = () => {book[i].note=input.value;saveBook(book);};
    content.append(el);
  });
  const button = document.createElement('button');
  button.className = 'main-action';
  button.textContent = 'Скачать отчёт';
  button.onclick = () => download('Nexora-Arduino.txt',report(book));
  content.append(button);
}

$('about').onclick = () => openDialog('От команды до светодиода',`
  <p>В центре платы находится микроконтроллер <strong>ATmega328P</strong>. При запуске он исполняет программу из флеш-памяти. Функция setup выполняется один раз, loop вызывается снова и снова.</p>
  <p><code>pinMode(led, OUTPUT)</code> устанавливает бит направления в DDRB для одного из выходов на этом стенде. У D13 это бит 5, у D12 — 4, у D8 — 0. Биты считаются справа с нуля.</p>
  <p><code>digitalWrite(led, HIGH)</code> задаёт высокий уровень выхода через PORTB. LOW возвращает низкий уровень. У входа тот же бит управляет внутренней подтяжкой.</p>
  <p>Индикатор L связан с D13. Внешний светодиод подключён через резистор 220 Ом, ограничивающий ток. Второй вывод светодиода идёт к общей точке GND. Выбор провода меняет только схему.</p>
  <p>На вкладке «Порт B» оранжевая рамка отмечает бит провода. Нажми «Пауза» во время вспышки и сравни две строки.</p>
  <p><strong>Есть настоящая Uno R3?</strong> Скачай скетч кнопкой над редактором. Для опыта со встроенным L используй выход 13. Открой файл в Arduino IDE и сравни ритм L с моделью.</p>
  <p><a href="https://docs.arduino.cc/resources/pinouts/A000066-full-pinout.pdf" target="_blank" rel="noopener">Выводы Arduino Uno R3</a> · <a href="https://onlinedocs.microchip.com/oxy/GUID-F1D3F9D0-0855-4720-A619-7553CF68EBAA-en-US-2/GUID-B150FC2D-8F2B-4E3A-98C3-0A0222869B1A.html" target="_blank" rel="noopener">Регистры портов AVR</a> · <a href="../licenses.html" target="_blank" rel="noopener">Компоненты и лицензии</a></p>`);

$('teach').onclick = () => openDialog('Практическая работа в парах',`
  <p>Каждый опыт открывается отдельно. Для первого занятия достаточно браузера на ПК. При первом запуске изменённого кода загрузится компилятор. Заранее проверьте сеть на учебных компьютерах.</p>
  <p>Примеры на экране ПК · <a href="loop.png" target="_blank" rel="noopener">Цикл и сигнал</a> · <a href="port.png" target="_blank" rel="noopener">Порт B</a></p>
  <h3>ОАиП · основы алгоритмизации и программирования</h3>
  <p>Попросите предсказать число вспышек, затем запустить пример. Добейтесь трёх повторений. Предложите получить тот же результат с другим начальным значением счётчика. Попросите показать, почему к последней паузе прибавляется ещё одна секунда.</p>
  <h3>ААС · архитектура аппаратных средств</h3>
  <p>До запуска попросите указать на плате D12, D13 и микроконтроллер. Сравните DDRB и PORTB в момент вспышки. Пусть студент согласует код с проводом на D12, затем самостоятельно повторит опыт с проводом на D8. Как изменится маска направления?</p>
  <h3>Общий проект</h3>
  <p>Один участник пишет свой пароль, второй декодирует световые импульсы, не видя кода. Затем поменяйтесь ролями. Если есть Uno R3, повторите передачу со встроенным L на D13.</p>
  <p><strong>Что собрать для оценки.</strong> Скачайте из журнала отчёт с замерами и объяснением. Автоматическая проверка оценивает сигнал. Разбор алгоритма и объяснение работы порта оценивает преподаватель.</p>
  <p>Черновики хранятся в этом браузере отдельно от квеста. Для общей машины используйте отдельное приватное окно на пару и скачивайте отчёт до его закрытия.</p>`);

export function passScreen(pulses) {
  openDialog('Расшифруй пароль',`<p>Смотри на лампочку. После передачи повтори последовательность коротких и длинных вспышек.</p>
    <div id="lamp"></div><button class="main-action" id="play">Показать сигнал</button>
    <div id="keys" hidden><div id="answer"></div><div class="row"><button id="dot">• Короткая</button><button id="dash">━ Длинная</button><button id="back">Стереть</button></div>
    <button class="main-action" id="check">Проверить пароль</button></div><p id="reply" role="status"></p>`);
  const answer = pulses.map(p=>p.on<400?'•':'━').join('');
  let typed = '',timer;
  const lamp = $('lamp');
  modal.addEventListener('close',()=>clearTimeout(timer),{once:true});
  $('play').onclick = () => {
    $('keys').hidden = true;
    $('play').disabled = true;
    $('reply').textContent = '';
    let n=0;
    function pulse() {
      lamp.classList.add('on');
      const p = pulses[n++];
      timer = setTimeout(()=>{
        lamp.classList.remove('on');
        if (n<pulses.length) timer=setTimeout(pulse,p.off);
        else {
          $('keys').hidden=false;
          $('play').disabled=false;
          $('play').textContent='Повторить сигнал';
        }
      },p.on);
    }
    timer=setTimeout(pulse,400);
  };
  function type(value) {
    typed=value.slice(0,6);
    $('answer').textContent=typed;
    $('reply').textContent='';
  }
  $('dot').onclick=()=>type(typed+'•');
  $('dash').onclick=()=>type(typed+'━');
  $('back').onclick=()=>type(typed.slice(0,-1));
  $('check').onclick=()=>{
    $('reply').textContent=typed===answer ? 'Пароль принят! Теперь поменяйтесь ролями и придумайте другой ритм.' : 'Пока не совпадает. Можно снова посмотреть сигнал и поправить ответ.';
  };
}
