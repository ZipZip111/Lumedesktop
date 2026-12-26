import {t} from './localization.js';
import {compactWidgetThumbnail,compactTimeReadings} from './compact-widget-thumbnails.js';
import {syncSettingsControlBusy} from './settings-frame.js';

// Numeric IDs match core/dynamic_island/compact_widgets.h and the native wire.
export const compactWidgets=[
  ['none',"Нет",'None','time','CircleOff'],
  ['lunar',"Лунный календарь",'Lunar date','time','Moon'],
  ['calendar',"Календарь",'Calendar','time','CalendarDays'],
  ['date',"Дата",'Date','time','CalendarRange'],
  ['weekday',"День недели",'Weekday','time','CalendarCheck'],
  ['clock',"Часы",'Clock','time','Clock3'],
  ['dayProgress',"Ежедневный прогресс",'Day progress','time','Gauge'],
  ['weekProgress',"Недельный прогресс",'Week progress','time','ChartNoAxesCombined'],
  ['monthProgress',"Ежемесячный прогресс",'Month progress','time','ChartNoAxesCombined'],
  ['quarterProgress',"Сезонный прогресс",'Quarter progress','time','ChartNoAxesCombined'],
  ['yearProgress',"Ежегодный прогресс",'Year progress','time','ChartNoAxesCombined'],
  ['network',"Чистая скорость",'Network speed','system','Network'],
  ['power',"Власть",'Power','system','Power'],
  ['battery',"Электричество",'Battery','system','Battery'],
  ['cpu',"обработчик",'Processor','system','Cpu'],
  ['memory',"Память",'Memory','system','MemoryStick'],
  ['disk',"Диск",'Disk','system','HardDrive'],
  ['cpuMemory',"Процессор и память",'CPU and memory','system','Activity'],
  null, // Retired file tray: reserve wire ID 18 so later choices keep their IDs.
  ['weather',"Погодные условия",'Conditions','weather','CloudSun'],
  ['temperatureRange',"Диапазон температур",'Temperature range','weather','Thermometer'],
  ['humidity',"влажность",'Humidity','weather','Droplets'],
  ['windSpeed',"Скорость ветра",'Wind speed','weather','Wind'],
  ['windDirection',"Направление ветра",'Wind direction','weather','Compass'],
  ['uv',"УФ",'UV index','weather','Sun'],
  ['sunriseSunset',"Восход солнца и закат",'Sunrise and sunset','weather','Sunrise'],
  ['pressure',"Давление воздуха",'Pressure','weather','Gauge'],
  ['temperature',"Температура в реальном времени",'Temperature','weather','Thermometer'],
  ['visibility',"видимость",'Visibility','weather','Eye'],
  ['feelsLike',"температура",'Feels like','weather','Thermometer'],
  ['precipitation',"Вероятность осадков",'Precipitation','weather','CloudRain'],
];
const selectedWidget=(state,side)=>{
  const id=state.dynamicIsland[side+'Widget']??0;
  return compactWidgets[id]?id:0;
};
export function compactSelectionLabel(state){
  const side=state.islandCompactSide==='right'?'right':'left';
  const item=compactWidgets[selectedWidget(state,side)];
  return `${side==='left'?t('左侧',"Слева"):t('右侧',"Справа")} · ${t(item[1],item[2])}`;
}
function selectionHint(side){return side==='left'?t('点上方预览的右半边可切到右侧',"Нажмите правую половину предварительного просмотра, чтобы выбрать правую сторону."):
  t('点上方预览的左半边可切到左侧',"Нажмите на левую половину предварительного просмотра, чтобы выбрать левую сторону.");}
const snapshotReadings=state=>new Map([
  ...compactTimeReadings(state.islandCompactCapturedAt||Date.now()),...(state.islandCompactReadings||[]),
].map(row=>[row.id,row]));
export function compactWidgetPicker(state){
  const side=state.islandCompactSide==='right'?'right':'left';
  const selected=selectedWidget(state,side);
  const item=compactWidgets[selected]||compactWidgets[0];
  const readings=snapshotReadings(state);
  const groups=[['time',t('时间日期',"Время и дата")],['system',t('系统',"Система")],['weather',t('天气',"Погода")]];
  return `<section class="island-compact-picker" aria-label="${t('收缩小组件',"Компактные виджеты")}">
    <div class="island-compact-selection">
      <span data-island-selection-side>${side==='left'?t('左侧图标',"Левый виджет"):t('右侧图标',"Правый виджет")}</span>
      <div class="island-compact-selection__value">
        <span class="island-compact-selection__sample" data-island-selection-sample data-widget="${selected}" aria-hidden="true">${compactWidgetThumbnail(selected,readings.get(selected))}</span>
        <strong data-island-selection-name>${t(item[1],item[2])}</strong>
      </div>
      <span class="island-compact-selection__hint" data-island-selection-hint>${selectionHint(side)}</span>
    </div>
    ${groups.map(([group,label])=>`<div class="island-compact-picker__group"><h3>${label}</h3><div class="island-compact-picker__grid">${compactWidgets.map((item,id)=>{
      if(!item||item[3]!==group)return '';
      return `<button type="button" data-island-compact-widget="${id}" aria-pressed="${selected===id}" aria-label="${t(item[1],item[2])}">
        <span class="island-compact-picker__chip"><span class="island-compact-picker__sample" data-island-compact-sample="${id}">${compactWidgetThumbnail(id,readings.get(id))}</span><span class="island-widget-enable" data-island-compact-enable aria-hidden="true"><span></span></span></span>
        <span class="island-compact-picker__name">${t(item[1],item[2])}</span></button>`;
    }).join('')}</div></div>`).join('')}
  </section>`;
}
export function syncCompactWidgetPicker(root,state){
  const picker=root.querySelector('.island-compact-picker');if(!picker)return;
  const side=state.islandCompactSide==='right'?'right':'left',selected=selectedWidget(state,side);
  const readings=snapshotReadings(state);
  const updateSample=(sample,id)=>{
    const row=readings.get(id),key=JSON.stringify([id,row]);
    if(sample.dataset.reading===key)return;
    sample.innerHTML=compactWidgetThumbnail(id,row);sample.dataset.reading=key;
  };
  root.querySelectorAll('[data-island-compact-side]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.islandCompactSide===side)));
  picker.querySelectorAll('[data-island-compact-widget]').forEach(button=>{
    const id=Number(button.dataset.islandCompactWidget);
    button.setAttribute('aria-pressed',String(selected===id));
    syncSettingsControlBusy(button,['loading','saving','unavailable'].includes(state.dynamicIslandStatus));
    button.toggleAttribute('data-island-pending',state.dynamicIslandStatus==='saving');
    updateSample(button.querySelector('[data-island-compact-sample]'),id);
  });
  const id=selected,item=compactWidgets[id];
  picker.querySelector('[data-island-selection-side]').textContent=side==='left'?t('左侧图标',"Левый виджет"):t('右侧图标',"Правый виджет");
  picker.querySelector('[data-island-selection-name]').textContent=t(item[1],item[2]);
  picker.querySelector('[data-island-selection-hint]').textContent=selectionHint(side);
  const sample=picker.querySelector('[data-island-selection-sample]');
  updateSample(sample,id);sample.dataset.widget=String(id);
}
