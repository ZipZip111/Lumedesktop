import {toggle} from './dom.js';
import {settingsFrame,settingsSelect,syncSettingsSelect,syncSettingsControlBusy,settingsReset} from './settings-frame.js';
import {t} from './localization.js';

const engines=()=>[['modern',t('现代样式',"современность")],['classic',t('经典样式',"Классика")]];
const errors=()=>({
  save:t('动画设置保存失败，已保留此前设置',"Не удалось сохранить настройки анимации.Предыдущие настройки сохранены."),
  rollback:t('动画设置恢复失败，请关闭功能后重新启用',"Не удалось восстановить настройки анимации. Отключить и повторно включить функцию."),
  'invalid-settings':t('动画设置无效，尚未应用',"Недействительные настройки анимации. Настройки не применялись."),
  'missing-host':t('动画组件不完整，请检查 32 位和 64 位动画宿主及钩子文件',"Компоненты анимации неполные. Проверьте 32-разрядные и 64-разрядные хосты анимации и крючковые файлы."),
  'already-running':t('动画服务已被其他实例占用，请关闭冲突实例后重试',"Анимационный сервис используется в другом случае. Закройте его и попробуйте еще раз."),
  ipc:t('动画服务通信失败，请重新启用功能',"Не смог связаться с анимационным сервисом. Включите функцию снова."),
  'host-start':t('动画宿主启动失败，请检查安装文件',"Не удалось запустить хост анимации. Проверить файлы установки."),
  'hook-install':t('窗口动画钩子安装失败，动画未能启动',"Не удалось установить оконные анимационные крючки. Анимация не начиналась."),
  'stop-timeout':t('动画服务停止超时，请再次关闭功能重试',"Время остановило анимационный сервис, попробуйте отключить его снова."),
  'host-exited':t('动画宿主意外退出，动画已停止',"Ведущий анимации неожиданно ушел. Анимация остановилась."),
  'unsupported-architecture':t('当前处理器架构不支持此动画服务',"Сервис анимации не поддерживает эту архитектуру процессора."),
  runtime:t('动画服务启动失败，请重新启用功能',"Не удалось запустить анимационный сервис. Включить функцию снова."),
});
export function minimizeStatus(state) {
  if(state.minimizeStatus==='loading')return t('正在读取动画设置...',"Загрузка анимационных настроек...");
  if(state.minimizeStatus==='unavailable')return t('桌面宿主未连接，动画设置未保存',"Настольный хост отключен, настройки анимации не сохранены.");
  if(state.minimizeStatus==='saving')return '';
  if(state.minimizeError) {
    const message=errors()[state.minimizeError] || t('动画服务出现错误，尚未确认应用结果',"Служба анимации столкнулась с ошибкой. Приложение не подтверждено.");
    return state.minimize.systemError ? `${message}${t(`（系统错误：${state.minimize.systemError}）`,` (системная ошибка): ${state.minimize.systemError})`)}` : message;
  }
  if(state.minimizeLoadStatus==='failed')return t('动画配置读取失败，当前使用默认设置；尚未保存',"Не удалось загрузить настройки анимации. Использование по умолчанию; еще не сохранено.");
  if(state.minimizeLoadStatus==='recovered')return t('已从备份恢复动画设置，尚未保存到主配置',"Настройки анимации восстановлены из резервной копии; еще не сохранены в основной конфигурации.");
  if(state.minimize.enabled && !state.minimize.running)return t('动画服务未运行，请重新启用功能',"Служба анимации не работает. Включите функцию снова.");
  if(!state.minimize.enabled && state.minimize.running)return t('动画服务尚未停止，请再次关闭功能重试',"Анимационный сервис не остановился. Попробуйте отключить его снова.");
  if(state.minimizeStatus==='saved')return state.minimize.enabled?t('动画设置已应用并保存',"Применяемые и сохраняемые настройки анимации"):t('动画设置已保存，功能已关闭',"Анимационные настройки сохранены, функция отключена.");
  return '';
}
export function minimizeNotice(state,{previousStatus,hasInlineStatus=false}={}) {
  if(hasInlineStatus)return null;
  if(['error','unavailable','recovered'].includes(state.minimizeStatus))return minimizeStatus(state);
  if(state.minimizeStatus==='saved' && previousStatus==='saving')return minimizeStatus(state);
  return null;
}
export function minimizePage(state,tab='settings') {
  const p=state.minimize,busy=['saving','loading'].includes(state.minimizeStatus);
  const row=(label,control)=>`<div class="setting-row"><label>${label}</label>${control}</div>`;
  const toggleRow=(label,_help,key)=>row(label,toggle(p[key],label,`minimize-${key}`,busy));
  const numberRow=(label,_help,key,min,max)=>`<div class="setting-row"><label for="minimize-${key}">${label}</label><input class="setting-number" id="minimize-${key}" type="number" min="${min}" max="${max}" step="1" value="${p[key]}" ${busy?'disabled':''}></div>`;
  const body=tab==='settings'?
    numberRow(t('动画时长（毫秒）',"Длительность анимации (мс)"),t('神奇效果动画的持续时间，范围为 50 至 2000 毫秒',"Длительность эффекта Джина от 50 до 2000 мс"),'durationMs',50,2000)+
    toggleRow(t('还原窗口时播放动画',"Восстановление анимированных окон"),t('从任务栏还原窗口时，反向播放神奇效果动画',"Обратный эффект Джина при восстановлении окон с панели задач"),'restore')+
    toggleRow(t('展开动画',"Открытая анимация"),t('软件窗口打开时从 Dock 图标（或任务栏）展开；个别软件的启动画面、对话框也可能播放',"Новые окна открываются из значка Dock (или панели задач); некоторые брызговые экраны и диалоги также могут анимировать."),'launch')+
    toggleRow(t('多显示器支持（实验性）',"Множественные дисплеи (экспериментальные)"),t('在窗口所在显示器上播放动画，并以该显示器的任务栏边缘为目标',"Анимация на дисплее окна, к его краю панели задач"),'multiMonitor')+
    toggleRow(t('显示自动隐藏的任务栏',"Показать авто-скрытый панель задач"),t('最小化时短暂显示自动隐藏的任务栏，动画结束后再允许任务栏收回',"Кратко раскройте панель задач при минимизации; позвольте ей скрыться после анимации"),'unhideTaskbar')+
    numberRow(t('任务栏显示时长（毫秒）',"Время появления панели задач (мс)"),t('自动隐藏模式下延迟最小化前的任务栏显示时间，范围为 0 至 5000 毫秒',"Показать автоматически скрытую панель задач перед минимизацией, от 0 до 5000 мс"),'unhideDurationMs',0,5000)+
    row(t('动画样式',"Стиль анимации"),settingsSelect('minimize-engine',t('动画样式',"Стиль анимации"),p.engine,engines(),busy))+
    settingsReset('minimize-reset',busy,{currentStyle:true}):
    `<p>${t('为顶层窗口提供 macOS 神奇效果的最小化、还原与打开动画；子窗口、尺寸过小的窗口和隐藏窗口会被跳过。',"Эффект Genie в стиле macOS для сворачивания, восстановления и открытия окон. Дочерние, очень маленькие и скрытые окна пропускаются.")}</p><p>${t('展开动画默认开启，可能短暂闪烁，也可能无法捕获无边框应用；多显示器支持为实验性选项，默认关闭。',"Открытая анимация включена по умолчанию; она может кратковременно мерцать или не захватывать безрамочные приложения. Поддержка нескольких дисплеев является экспериментальной и отключена по умолчанию.")}</p><p>${t('动画期间临时关闭目标窗口的系统过渡效果，结束后恢复。使用亚克力或半透明效果的窗口，在动画快照中可能显示为不透明。',"Системные переходы для целевого окна временно отключаются во время анимации и восстанавливаются после этого. Акриловые или полупрозрачные окна могут казаться непрозрачными в анимационных снимках.")}</p><p>${t('恢复默认会恢复原版动画参数，并保留当前功能启用状态。关闭功能或退出 Lume 会停止动画服务。',"Восстановление по умолчанию сбрасывает параметры анимации при сохранении текущего состояния функции.Отключение функции или выход Lume останавливает анимационный сервис.")}</p>`;
  return settingsFrame({title:t('macOS 最小化动画',"Анимация сворачивания macOS"),description:t('为窗口提供流畅的 macOS 神奇效果最小化、还原与打开动画。',"Плавные эффекты macOS Genie для минимизации, восстановления и открытия окон."),
    tab,body,scope:'minimize',status:minimizeStatus(state),error:state.minimizeStatus==='error',backLabel:t('返回桌面美化',"Назад к оформлению рабочего стола")});
}
export function syncMinimizeControls(root,state) {
  const busy=['saving','loading'].includes(state.minimizeStatus),p=state.minimize;
  for(const key of ['enabled','restore','launch','multiMonitor','unhideTaskbar']) {
    root.querySelectorAll(`[data-action="minimize-${key==='enabled'?'toggle':key}"]`).forEach(button=>{
      button.classList.toggle('checked',p[key]);button.setAttribute('aria-checked',String(p[key]));
      syncSettingsControlBusy(button,busy);
    });
  }
  for(const key of ['durationMs','unhideDurationMs']) {
    const input=root.querySelector(`#minimize-${key}`);if(!input)continue;
    if(input.ownerDocument.activeElement!==input || ['saved','error','unavailable'].includes(state.minimizeStatus))input.value=String(p[key]);
    syncSettingsControlBusy(input,busy);
  }
  syncSettingsSelect(root,'minimize-engine',p.engine,engines(),busy,true);
  const reset=root.querySelector('[data-action="minimize-reset"]');if(reset)syncSettingsControlBusy(reset,busy);
  const status=root.querySelector('[data-settings-scope="minimize"] .status');
  if(status) {
    status.textContent=minimizeStatus(state);status.hidden=!status.textContent;
    status.setAttribute('role',state.minimizeStatus==='error'?'alert':'status');
    status.classList.toggle('error',state.minimizeStatus==='error');
  }
}
