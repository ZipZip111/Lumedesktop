import {escapeHTML as h} from './dom.js';
import {t} from './localization.js';
import {syncSettingsControlBusy,syncSettingsPending} from './settings-frame.js';
import {defaultIslandNotificationPreferences,validIslandNotificationValue} from './island-notifications-protocol.js';

const careEnabled=p=>p.waterEnabled||p.standEnabled||p.sleepEnabled||p.offWorkEnabled;
const weatherEnabled=p=>p.weatherSevere||p.weatherRain||p.weatherTemperatureDrop;
const limits={waterIntervalMinutes:[15,240],waterGoal:[1,20],standIntervalMinutes:[15,240],sleepLeadMinutes:[0,120],temperatureDropDegrees:[1,15]};
const preferenceOf=state=>({...defaultIslandNotificationPreferences(),...state.islandNotifications?.preferences});
const busy=state=>['loading','saving','unavailable'].includes(state.islandNotificationsStatus);
const svg=body=>'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">'+body+'</svg>';
const icons={
  lock:svg('<rect x="6" y="10" width="12" height="10" rx="2.5"/><path d="M8.5 10V7a3.5 3.5 0 0 1 7 0v3m-3.5 4v2"/>'),
  bell:svg('<path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5l-2 3Zm5 3h4"/>'),
  update:svg('<path d="M19 8a8 8 0 0 0-13-2L3 9m0-5v5h5m-3 7a8 8 0 0 0 13 2l3-3m0 5v-5h-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
};
const chevron='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>';
const icon=name=>'<span class="in-icon in-icon--'+name+'" aria-hidden="true">'+(name==='update'?icons.update:'<img src="assets/notifications/'+name+'.png" alt="" width="40" height="40">')+'</span>';
const disabledAttr=value=>value?' disabled':'';
function switchControl(key,label,p,disabled=false,small=false){
  return '<button type="button" class="switch in-switch'+(small?' in-switch--small switch--compact':'')+(p[key]?' checked':'')+'" role="switch" aria-label="'+h(label)+'" aria-checked="'+!!p[key]+'" data-island-notification-key="'+key+'"'+disabledAttr(disabled)+'><span></span></button>';
}
function moduleHead(title,subtitle){
  return '<header class="in-module__head"><div><h2>'+title+'</h2><p>'+subtitle+'</p></div></header>';
}
function numberField(key,label,unit,p){
  const [min,max]=limits[key];
  return '<label class="in-field"><span>'+label+'</span><span class="in-field__input"><input type="number" min="'+min+'" max="'+max+'" step="1" value="'+h(p[key])+'" inputmode="numeric" data-island-notification-key="'+key+'" aria-label="'+h(label)+'"><span>'+unit+'</span></span></label>';
}
function timeField(key,label,p){
  return '<label class="in-field"><span>'+h(label)+'</span><input class="in-time" type="time" value="'+h(p[key])+'" data-island-notification-key="'+key+'" aria-label="'+h(label)+'"></label>';
}
function offWorkStyleField(p){
  const label=t('提醒样式',"Напоминающий стиль");
  return '<label class="in-field"><span>'+label+'</span><select class="in-time" data-island-notification-key="offWorkStyle" aria-label="'+label+'">'+
    [['default',t('默认样式',"Стиль по умолчанию")],['squidward',t('章鱼哥',"Кальмар")]].map(([value,name])=>'<option value="'+value+'"'+(p.offWorkStyle===value?' selected':'')+'>'+name+'</option>').join('')+'</select></label>';
}
const editPanel=(id,body)=>'<div class="in-editor" id="island-notification-editor-'+id+'" data-island-notification-panel="'+id+'" hidden>'+body+'</div>';
function summary(p,id){
  if(id==='water')return p.waterIntervalMinutes+' '+t('分钟',"мин")+' · '+p.waterGoal+' '+t('杯 / 天',"Чашки/день");
  if(id==='stand')return p.standIntervalMinutes+' '+t('分钟',"мин");
  if(id==='sleep')return p.sleepTime+' · '+t('提前 ','')+p.sleepLeadMinutes+' '+t('分钟',"за минуту до");
  if(id==='off-work')return p.offWorkTime;
  return p.temperatureDropDegrees+'°C';
}
function inactiveKey(key,p){
  if(['waterIntervalMinutes','waterGoal'].includes(key))return !p.waterEnabled;
  if(key==='standIntervalMinutes')return !p.standEnabled;
  if(['sleepTime','sleepLeadMinutes'].includes(key))return !p.sleepEnabled;
  if(key==='offWorkTime'||key==='offWorkStyle')return !p.offWorkEnabled;
  if(key==='temperatureDropDegrees')return !p.weatherTemperatureDrop;
  return false;
}
function row({id,key,label,hint,p,disabled,editor=''}){
  const inactive=disabled;
  const value=editor?'<button type="button" class="in-value" data-island-notification-editor="'+id+'" aria-label="'+h(t('设置',"конфигурировать")+' '+label)+'" aria-expanded="false" aria-controls="island-notification-editor-'+id+'"'+disabledAttr(inactive||!p[key])+'><span data-island-notification-summary="'+id+'">'+h(summary(p,id))+'</span>'+chevron+'</button>':
    id==='update'?'<span class="in-value">'+t('每 6 小时',"каждые 6 часов")+'</span>':'';
  return '<div class="in-row-shell" data-island-notification-row="'+key+'"><div class="in-row">'+icon(id)+'<div class="in-row__text"><span class="in-row__label">'+label+'</span></div><div class="in-row__controls">'+value+switchControl(key,label,p,inactive,true)+'</div></div>'+editor+'</div>';
}
function noticeStatus(state){
  const status=state.islandNotificationsStatus;
  if(status==='loading')return t('正在读取通知设置…',"Загрузка настроек уведомлений...");
  if(status==='saving')return '';
  if(status==='unavailable')return t('桌面宿主未连接，设置暂不可保存',"Настольный хост отключен. Настройки не могут быть сохранены.");
  if(state.islandNotifications?.error==='load'||state.islandNotifications?.loaded==='failed')return t('通知设置读取失败，请重试；不会自动开启提醒',"Настройки уведомлений не могут быть загружены. Напоминания не будут включены автоматически.");
  if(status==='error'||state.islandNotifications?.error)return t('设置未保存，请重试；原有配置已保留',"Настройки не могли быть сохранены. Ваши предыдущие предпочтения были сохранены.");
  return '';
}
function connection(state){
  const p=preferenceOf(state),r=state.islandNotifications?.runtime;
  if(!r)return {tag:t('待接入',"Не подключено"),text:t('等待桌面宿主提供通知状态。',"Ожидание статуса уведомления от настольного хоста.")};
  if(!r.islandEnabled)return {tag:t('已暂停',"Задержанный"),text:t('开启灵动岛后，再接收已选择的消息提醒。',"Включите остров, чтобы получать оповещения от выбранных приложений.")};
  if(!p.messagesQQ&&!p.messagesWeChat)return {tag:t('选择应用',"Выберите приложение"),text:t('选择 QQ 或微信后开始接入。',"Выберите QQ или WeChat для подключения предупреждений.")};
  if(p.messagesQQ&&r.qq==='attention'&&p.messagesWeChat&&r.wechat==='error')return {tag:t('部分已开启',"Частично связанный"),text:t('QQ 注意提醒已开启；微信暂时连接失败，稍后会自动重试。',"Предупреждения о внимании QQ включены. WeChat не может подключиться и будет автоматически перезаписываться.")};
  if(!p.messagesQQ&&r.wechat==='starting')return {tag:t('正在连接',"Подключение"),text:t('正在连接微信任务栏注意提示。',"Подключение к панели задач WeChat оповещения.")};
  if(p.messagesQQ){
    if(r.qq==='package-required')return {tag:t('QQ 通知暂不可用',"QQ недоступен"),text:t('Windows 通知与应用提醒暂不可用，请稍后重试。',"Уведомления Windows и оповещения о внимании приложений недоступны. Пожалуйста, попробуйте еще раз позже.")};
    if(r.qq==='access-required'||r.qq==='requesting')return {tag:t('正在连接',"Подключение"),text:t('正在连接 QQ 应用提醒。',"Подключение к оповещениям приложения QQ.")};
    if(r.qq==='denied')return {tag:t('QQ 暂不可用',"QQ недоступен"),text:t('QQ 消息提醒暂不可用。',"Оповещения QQ-сообщений недоступны.")};
    if(r.qq==='error')return {tag:t('QQ 暂不可用',"QQ недоступен"),text:t('Windows 通知连接失败，稍后会自动重试。',"Не удалось подключиться к уведомлениям Windows.")};
    if(r.qq==='attention')return {tag:t('仅应用提醒',"Только оповещения"),text:p.messagesWeChat&&r.wechat==='listening'?t('QQ 或微信有新提醒时显示在灵动岛上，不显示消息摘要。',"Предупреждения QQ и WeChat появляются на острове без предварительного просмотра сообщений."):t('QQ 有新提醒时显示在灵动岛上，不显示消息摘要。',"Предупреждения QQ появляются на острове без предварительного просмотра сообщений.")};
  }
  if(p.messagesWeChat&&r.wechat==='error')return {tag:t('微信暂不可用',"WeChat недоступен"),text:t('暂时无法订阅微信的任务栏注意提示。',"Оповещения о внимании на панели задач WeChat не могут быть подписаны.")};
  return {tag:t('接收已开启',"слушать"),text:p.messagesQQ&&p.messagesWeChat?t('QQ 接收系统通知；微信仅提示应用有新提醒。',"QQ использует уведомления Windows; WeChat сигнализирует о том, что приложение требует внимания."):p.messagesQQ?t('接收 QQ 发送到 Windows 的通知。',"Получение уведомлений, которые QQ отправляет в Windows."):t('接收微信任务栏注意提示，不读取聊天正文。',"Прослушивание уведомлений о внимании на панели задач WeChat без чтения контента чата.")};
}
function syncConnection(page,state){
  const info=connection(state),r=state.islandNotifications?.runtime,p=preferenceOf(state);
  page.querySelector('[data-island-notification-connection-tag]').textContent=info.tag;
  page.querySelector('[data-island-notification-connection-text]').textContent=info.text;
  const subtitles=page.querySelectorAll('.in-module__head p');
  if(r){
    subtitles[0].textContent=careEnabled(p)&&r.care==='island-off'?t('开启灵动岛后开始提醒',"Включите остров, чтобы начать напоминать"):t('让专注的日常，也有适时的休息',"Маленькие паузы для более комфортного дня");
    subtitles[1].textContent=weatherEnabled(p)?(r.weather==='island-off'?t('开启灵动岛后开始提醒',"Включите остров, чтобы начать напоминать"):r.weather==='waiting'?t('等待所选城市的最新天气',"В ожидании свежей погоды в выбранном городе"):t('根据所选城市的天气变化提醒',"Оповещения об изменениях погоды в выбранном городе")):t('天气有变化，出门更从容',"Оставайтесь на шаг впереди меняющейся погоды");
  }
}
export function islandNotificationsPage(state){
  const p=preferenceOf(state),disabled=busy(state);
  const waterEditor=editPanel('water',numberField('waterIntervalMinutes',t('提醒间隔',"Интервал памяти"),t('分钟',"мин"),p)+numberField('waterGoal',t('每日目标',"Ежедневная цель"),t('杯',"чашки"),p));
  const standEditor=editPanel('stand',numberField('standIntervalMinutes',t('提醒间隔',"Интервал памяти"),t('分钟',"мин"),p));
  const sleepEditor=editPanel('sleep',timeField('sleepTime',t('就寝时间',"Время для сна"),p)+numberField('sleepLeadMinutes',t('提前提醒',"Напоминать раньше"),t('分钟',"мин"),p));
  const offWorkEditor=editPanel('off-work',timeField('offWorkTime',t('下班时间',"Время окончания работы"),p)+offWorkStyleField(p));
  const temperatureEditor=editPanel('temperature',numberField('temperatureDropDegrees',t('降温幅度',"Падение температуры"),t('°C','°C'),p));
  const status=noticeStatus(state);
  return [
    '<div class="island-notifications" data-island-notifications>',
    '<header class="in-page-head"><div><h1 class="settings-component-title">'+t('实时通知',"Уведомления")+'</h1></div></header>',
    '<div class="in-layout"><div class="in-column">',
    '<section class="in-module" data-island-notification-group="care" aria-label="'+t('日常关怀',"Ежедневный уход")+'">',
    moduleHead(t('日常关怀',"Ежедневный уход"),''),
    '<div class="in-card">',
    row({id:'water',key:'waterEnabled',label:t('喝水',"Пейте воду"),hint:t('忙碌时，也记得补充水分',"Найдите время, чтобы остаться увлажненным"),group:'care',p,disabled,editor:waterEditor}),
    row({id:'stand',key:'standEnabled',label:t('久坐',"Сделай перерыв."),hint:t('起身走走，舒展一下',"Встаньте и растяните на мгновение"),group:'care',p,disabled,editor:standEditor}),
    row({id:'sleep',key:'sleepEnabled',label:t('睡眠',"Время для сна"),hint:t('留一点时间，慢慢结束一天',"Нежное напоминание о сворачивании"),group:'care',p,disabled,editor:sleepEditor}),
    row({id:'off-work',key:'offWorkEnabled',label:t('下班',"Конец работы"),hint:t('到点收尾，安心下班',"Завернись и наслаждайся вечером"),group:'care',p,disabled,editor:offWorkEditor}),
    '</div></section>',
    '<section class="in-module" data-island-notification-group="weather" aria-label="'+t('天气',"Погода")+'">',
    moduleHead(t('天气',"Погода"),''),
    '<div class="in-card">',
    row({id:'severe',key:'weatherSevere',label:t('恶劣天气',"Сильная погода"),hint:t('留意较强降水、降雪和雷雨',"Следите за сильным дождем, снегом и грозами"),group:'weather',p,disabled}),
    row({id:'rain',key:'weatherRain',label:t('降雨',"Дождь"),hint:t('下雨前，提醒带伞',"Запомните зонтик перед дождем"),group:'weather',p,disabled}),
    row({id:'temperature',key:'weatherTemperatureDrop',label:t('降温',"Падение температуры"),hint:t('气温下降，记得添衣',"Небольшое замечание, когда погода остывает"),group:'weather',p,disabled,editor:temperatureEditor}),
    '</div></section></div>',
    '<section class="in-module in-module--messages" data-island-notification-group="messages" aria-label="'+t('消息通知',"Сообщения")+'">',
    moduleHead(t('消息通知',"Сообщения"),''),
    '<div class="in-card">',
    row({id:'update',key:'updateEnabled',label:t('Lume 更新提醒',"Напоминания об обновлении Lume"),p,disabled}),
    row({id:'qq',key:'messagesQQ',label:t('QQ 通知',"Уведомления QQ"),hint:t('接收 QQ 的系统通知或注意提示',"Системные уведомления QQ или оповещения о внимании"),group:'messages',p,disabled}),
    row({id:'wechat',key:'messagesWeChat',label:t('微信提醒',"WeChat предупреждает"),hint:t('仅提示应用有新提醒，不读取聊天正文',"Оповещения о внимании без чтения контента чата"),group:'messages',p,disabled}),
    row({id:'preview',key:'messagePreview',label:t('显示消息摘要',"Предварительное сообщение Show Message Preview"),hint:t('仅对支持内容预览的通知生效，默认关闭',"Для уведомлений, поддерживающих предварительные просмотры; выключено по умолчанию"),group:'messages',p,disabled}),
    '<div class="in-connection"><span class="in-connection__symbol">'+icons.bell+'</span><div><div class="in-connection__heading"><span>'+t('消息状态',"Статус сообщения")+'</span><span class="in-state-tag" data-island-notification-connection-tag>'+h(connection(state).tag)+'</span></div><p data-island-notification-connection-text>'+h(connection(state).text)+'</p></div></div></div>',
    '<div class="in-preview" aria-label="'+t('通知样式示例',"Пример появления уведомлений")+'"><div class="in-preview__label"><span>'+t('在灵动岛上',"На вашем острове")+'</span><span>'+t('样式预览',"Внешний вид Preview")+'</span></div><div class="in-preview__stage"><div class="in-preview__pill"><span class="in-preview__app">'+icons.bell+'</span><div><strong>'+t('有一条新消息',"У вас новое сообщение")+'</strong><span>'+t('轻点打开对应应用',"Откройте приложение одним кликом")+'</span></div><span class="in-preview__dot"></span></div></div></div></section>',
    '</div>',
    '<p class="in-status'+(state.islandNotificationsStatus==='error'?' is-error':'')+'" data-island-notification-status role="status" aria-live="polite"'+(status?'':' hidden')+'>'+h(status)+'</p></div>',
  ].join('');
}
export function syncIslandNotifications(root,state){
  const page=root.querySelector('[data-island-notifications]');if(!page)return;
  syncSettingsPending(page,state.islandNotificationsStatus==='saving');
  const p=preferenceOf(state),saving=busy(state);
  page.querySelectorAll('[data-island-notification-key]').forEach(control=>{
    const key=control.dataset.islandNotificationKey,inactive=saving||inactiveKey(key,p);
    if(control.getAttribute('role')==='switch'){control.setAttribute('aria-checked',String(!!p[key]));control.classList.toggle('checked',!!p[key]);}
    else {
      const pending=control.hasAttribute('data-notification-submitted');
      const editing=control.ownerDocument.activeElement===control&&control.hasAttribute('data-notification-editing');
      if(pending&&state.islandNotificationsStatus!=='saving'){
        control.removeAttribute('data-notification-submitted');control.removeAttribute('data-notification-editing');control.value=String(p[key]);
      } else if(!editing&&!pending)control.value=String(p[key]);
    }
    syncSettingsControlBusy(control,inactive);
  });
  page.querySelectorAll('[data-island-notification-summary]').forEach(label=>{label.textContent=summary(p,label.dataset.islandNotificationSummary);});
  page.querySelectorAll('[data-island-notification-editor]').forEach(button=>{
    const key={water:'waterIntervalMinutes',stand:'standIntervalMinutes',sleep:'sleepTime','off-work':'offWorkTime',temperature:'temperatureDropDegrees'}[button.dataset.islandNotificationEditor];
    syncSettingsControlBusy(button,saving||inactiveKey(key,p));
    if(inactiveKey(key,p)){button.setAttribute('aria-expanded','false');const panel=page.querySelector('[data-island-notification-panel="'+button.dataset.islandNotificationEditor+'"]');if(panel)panel.hidden=true;}
  });
  const status=page.querySelector('[data-island-notification-status]'),text=noticeStatus(state);
  status.textContent=text;status.hidden=!text;status.classList.toggle('is-error',state.islandNotificationsStatus==='error');
  syncConnection(page,state);
}
export function mountIslandNotifications(root,{getState,send}){
  const enabledControl=control=>control&&!control.disabled&&control.getAttribute('aria-disabled')!=='true'&&!busy(getState());
  const submit=(key,value)=>{
    const state=getState(),p=preferenceOf(state);
    if(busy(state)||!validIslandNotificationValue(key,value)||inactiveKey(key,p)||p[key]===value)return false;
    send({version:1,scope:'island-notifications',action:'set',key,value});
    return true;
  };
  const click=event=>{
    const editor=event.target.closest('[data-island-notification-editor]');
    if(editor&&root.contains(editor)&&enabledControl(editor)){
      const panel=root.querySelector('[data-island-notification-panel="'+editor.dataset.islandNotificationEditor+'"]');
      const opening=panel.hidden;panel.hidden=!opening;editor.setAttribute('aria-expanded',String(opening));if(opening)(panel.querySelector('[data-settings-choice-trigger]')||panel.querySelector('input'))?.focus();return;
    }
    const control=event.target.closest('[data-island-notification-key][role="switch"]');
    if(control&&root.contains(control)&&enabledControl(control)){const p=preferenceOf(getState());submit(control.dataset.islandNotificationKey,!p[control.dataset.islandNotificationKey]);}
  };
  const change=event=>{
    const control=event.target.closest('input[data-island-notification-key],select[data-island-notification-key]');
    if(!control||!root.contains(control)||!enabledControl(control))return;
    const key=control.dataset.islandNotificationKey,value=limits[key]?Number(control.value):control.value;
    control.removeAttribute('data-notification-editing');
    if(!control.value.trim()||!validIslandNotificationValue(key,value)){control.value=String(preferenceOf(getState())[key]);return;}
    control.setAttribute('data-notification-submitted','');
    if(!submit(key,value))control.removeAttribute('data-notification-submitted');
  };
  const input=event=>{
    const control=event.target.closest('input[data-island-notification-key]');
    if(control&&root.contains(control)&&enabledControl(control))control.setAttribute('data-notification-editing','');
  };
  const keydown=event=>{
    if(event.key!=='Escape')return;
    const panel=event.target.closest('[data-island-notification-panel]');if(!panel||!root.contains(panel))return;
    panel.hidden=true;const button=root.querySelector('[data-island-notification-editor="'+panel.dataset.islandNotificationPanel+'"]');button?.setAttribute('aria-expanded','false');button?.focus();event.preventDefault();
  };
  root.addEventListener('click',click);root.addEventListener('input',input);root.addEventListener('change',change);root.addEventListener('keydown',keydown);
  syncIslandNotifications(root,getState());
  return ()=>{root.removeEventListener('click',click);root.removeEventListener('input',input);root.removeEventListener('change',change);root.removeEventListener('keydown',keydown);};
}
