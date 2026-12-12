export const lessons = [
  {
    key:'loop', title:'Три вспышки подряд', subject:'ОАиП · Цикл со счётчиком', pin:13,
    task:'Запусти скетч и сосчитай вспышки между длинными паузами. Измени цикл, чтобы маяк выдавал три короткие вспышки вместо двух.',
    start:'Сначала запусти исходную программу. Сосчитай вспышки на зелёном светодиоде.',
    hint:'В начале цикла i равно 0. После каждой вспышки i увеличивается на 1. При i < 2 цикл выполняется для 0 и 1. При каком условии он захватит ещё и 2?',
    question:'Для каких значений i выполнится тело твоего цикла? Почему последняя пауза длиннее остальных?',
    code:`const byte led = 13;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  for (int i = 0; i < 2; i++) {
    digitalWrite(led, HIGH);
    delay(200);
    digitalWrite(led, LOW);
    delay(200);
  }
  delay(1000);
}`,
  },
  {
    key:'port', title:'Куда ушёл сигнал?', subject:'ААС · Порт ввода-вывода',
    task:'Запусти скетч. Почему мигает только L? Сравни биты 5 и 4. Перенеси сигнал на внешний светодиод D12, сохранив по 500 мс света и паузы.',
    start:'Предскажи, какой бит DDRB станет единицей. Запусти программу и сравни D13 с D12.',
    pin:12,
    hint:'У Uno контакт D13 связан с битом 5 порта B, D12 с битом 4, D8 с битом 0. pinMode настраивает направление, digitalWrite задаёт уровень. Замени номер выхода в первой строке и сравни регистры.',
    question:'Как изменились биты DDRB и PORTB при переносе сигнала? Почему L перестал мигать?',
    code:`const byte led = 13;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  digitalWrite(led, HIGH);
  delay(500);
  digitalWrite(led, LOW);
  delay(500);
}`,
  },
  {
    key:'pair', title:'Световой пароль', subject:'Работа в паре · Функции и параметры', pin:13,
    task:'Придумай от 3 до 6 вспышек. Вызов flash(200) даёт короткую, flash(600) — длинную. Измени последовательность и предложи соседу её повторить.',
    start:'Пример передаёт короткую, длинную и короткую вспышки. Измени ритм, запусти скетч и передай экран соседу.',
    hint:'Поменяй местами вызовы flash в loop или добавь свои. Функция flash держит свет включённым столько миллисекунд, сколько ты ей передаёшь. Сохрани паузу в конце серии.',
    question:'Как получился твой пароль? Что изменится, если поменять время в теле функции flash?',
    code:`const byte led = 13;
void setup() { pinMode(led, OUTPUT); }

void flash(int ms) {
  digitalWrite(led, HIGH);
  delay(ms);
  digitalWrite(led, LOW);
  delay(200);
}

void loop() {
  flash(200);
  flash(600);
  flash(200);
  delay(1000);
}`,
  },
  {
    key:'mask', title:'Один бит для D8', subject:'ААС · Двоичная маска', pin:8,
    task:'Светодиод перенесли на D8. Запусти скетч и найди активный бит. Измени маску так, чтобы только PB0 был выходом и свет менялся каждые 500 мс.',
    start:'В маске одна единица. Найди её в строке DDRB после запуска. Номера битов отсчитываются справа с нуля.',
    hint:'D8 соответствует PB0. Префикс 0b означает двоичную запись. Единица отмечает разряд, который меняет программа. Операция |= устанавливает бит, а &= ~mask сбрасывает отмеченный бит, сохраняя остальные.',
    question:'Какую маску ты задал для D8? Объясни, почему DDRB остаётся постоянным, а PORTB меняется.',
    code:`const byte mask = 0b00010000;

void setup() {
  DDRB |= mask;
}

void loop() {
  PORTB |= mask;
  delay(500);
  PORTB &= ~mask;
  delay(500);
}`,
  },
];

export const isPort = i => lessons[i].key==='port' || lessons[i].key==='mask';
export const sequence = [0,1,3,2];

export const firmwareSource = code => '#include <Arduino.h>\n#line 1 "sketch.ino"\n' + code;

// The virtual LED is wired independently of the sketch. Its output must come
// from the actual simulated circuit, including when a student changes the pin.
export function connections(pin) {
  return [
    {a:'uno:' + pin, b:'r:1'}, {a:'r:2', b:'led:A'}, {a:'led:C', b:'uno:GND.2'}
  ];
}
