// Both boards share one set of controls per workbench. Keep the original IDs
// so the learning record, keyboard commands and test runners use the same actions.
export function mountControls(root,esp=false){
  const prefix=esp?'esp-':'';
  const bar=document.createElement('section');
  bar.className='bench-bar';
  bar.setAttribute('aria-label','Управление и результат проверки');
  bar.innerHTML=`
    <div class="bench-actions">
      <button type="button" class="accent" id="${prefix}run">▶ Запустить</button>
      <button type="button" id="${prefix}stop" disabled>■ Стоп</button>
      <button type="button" id="${prefix}check">Проверить</button>
    </div>
    <div class="bench-runtime">
      <span id="${esp?'esp-status':'runtime-status'}">Остановлено</span>
      <span id="${esp?'esp-time':'sim-time'}">0.00 с</span>
    </div>
    <div class="bench-result">
      ${esp?'<div id="esp-messages" class="esp-message" role="status"></div>':`
        <div id="feedback" class="feedback" role="status" aria-live="polite"></div>
        <details id="signal-hint" class="learning-hint" hidden>
          <summary>Показать подсказку</summary>
          <p></p>
        </details>`}
    </div>
    ${esp?'':`<div id="signal-monitor">
      <div class="signal-caption"><b id="signal-label">Внешний LED</b><span id="signal-state">Нет данных</span></div>
      <div class="signal-row" id="signal-target">
        <span>Ожидалось</span>
        <svg viewBox="0 0 300 30" preserveAspectRatio="none" role="img" aria-label="Свет и паузы по заданию">
          <path class="trace-grid" d="M0 0V30 M50 0V30 M100 0V30 M150 0V30 M200 0V30 M250 0V30 M300 0V30 M0 26H300"/>
          <path id="signal-expected"/>
        </svg>
      </div>
      <div class="signal-row">
        <span>Получилось</span>
        <svg viewBox="0 0 300 30" preserveAspectRatio="none" role="img" aria-label="Сигнал внешнего светодиода за последние три секунды">
          <path class="trace-grid" d="M0 0V30 M50 0V30 M100 0V30 M150 0V30 M200 0V30 M250 0V30 M300 0V30 M0 26H300"/>
          <path id="signal-line"/>
        </svg>
      </div>
      <div class="signal-scale" aria-hidden="true"><span>0 с</span><span>1 с</span><span>2 с</span><span>3 с</span></div>
    </div>`}
    <nav class="bench-jump" aria-label="Перейти к разделу верстака">
      <button type="button" data-section="task">Задание</button>
      <button type="button" data-section="board">Схема</button>
      <button type="button" data-section="code">Код</button>
    </nav>`;
  root.querySelector(esp?'.esp-backbar':'.sim-backbar').after(bar);
  const sections=esp?{task:'.esp-task',board:'.esp-circuit',code:'.esp-code-panel'}:
    {task:'.lesson',board:'.workspace',code:'.code-panel'};
  for(const button of bar.querySelectorAll('[data-section]')){
    const panel=root.querySelector(sections[button.dataset.section]);
    panel.tabIndex=-1;
    button.onclick=()=>{
      panel.focus({preventScroll:true});
      panel.scrollIntoView({block:'start'});
    };
  }
  // Changing the message changes the sticky bar height, including at high zoom.
  const measure=()=>root.style.setProperty('--bench-offset',bar.offsetHeight+8+'px');
  const observer=new ResizeObserver(measure);
  observer.observe(bar);
  return ()=>observer.disconnect();
}
