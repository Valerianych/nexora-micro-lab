import {firmwareSource} from './lessons.js';

const starters = new Map(STARTER_FIRMWARE);
const cache = new Map(starters);
export const cached = source => cache.has(source);

export function compile(code, signal) {
  if (cache.has(code)) return Promise.resolve(cache.get(code));
  return new Promise((resolve,reject) => {
    const worker = new Worker(new URL('../avr/worker.js',document.baseURI), {type:'module'});
    const cancel = () => fail('Сборка остановлена.');
    const timeout = setTimeout(()=>fail('Компилятор не ответил. Проверь подключение и повтори запуск.'),180000);
    function close() {
      signal.removeEventListener('abort',cancel);
      clearTimeout(timeout);
      worker.terminate();
    }
    function fail(message) { close(); reject(new Error(message)); }
    signal.addEventListener('abort',cancel,{once:true});
    worker.onmessage = ({data}) => {
      if (!data.ok) return fail(data.error?.message || 'Компиляция прервана.');
      const {hex,flashBytes,fitsTarget} = data.result;
      if (!fitsTarget) return fail('Программа не помещается в память Uno.');
      close();
      if (cache.size >= 16) cache.delete([...cache.keys()][starters.size]);
      cache.set(code,{hex,flashBytes});
      resolve({hex,flashBytes});
    };
    worker.onerror = event => fail(event.message || 'Не удалось загрузить компилятор.');
    worker.postMessage({source:firmwareSource(code),sensors:[],assetsBase:new URL('../avr/',document.baseURI).href});
  });
}
