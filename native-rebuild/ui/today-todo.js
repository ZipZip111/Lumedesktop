import {escapeHTML as h} from './dom.js';
import {settingsFrame,settingsGroup,settingsSelect,syncSettingsSelect,settingsReset,settingsColor,syncSettingsColor} from './settings-frame.js';
import {settingsWidgetSize,syncWidgetSize} from './settings-range.js';
import {glassSettingsSection} from './glass-settings.js';
import {t} from './localization.js';
import {todoBoardMarkup} from './todo-board.js';

const materials=()=>[['solid',t('普通',"Стандартный")],['liquid-glass',t('液态玻璃',"Жидкое стекло")],['frosted-glass',t('磨砂玻璃',"Матовое стекло")],['acrylic',t('亚克力材质',"Акрил")],['none',t('无材质',"Без материала")]];
export function todayTodoStatus(state) {
  if(state.todayTodoStatus==='saving')return '';
  if(state.todayTodoStatus==='loading')return t('正在读取设置...',"Загрузка настроек…");
  if(state.todayTodoStatus==='unavailable')return t('桌面宿主未连接，待办清单设置未保存',"Настольный хост отключен. Настройки списка дел не сохранены.");
  if(state.todayTodoStatus==='error')return {
    runtime:t('待办清单组件启动失败，请检查安装文件',"Не удалось запустить виджет списка дел. Проверить файлы установки."),
    layer:t('无法把待办清单放到桌面层，可能有更高权限的覆盖窗口；请关闭后重试',"Не удалось разместить список дел на настольном слое. Наложение с более высокой привилегией может заблокировать его; закрыть и попробовать еще раз."),
    save:t('待办清单设置保存失败，已恢复此前设置，请重试',"Не удалось сохранить настройки списка дел. Предыдущие настройки восстановлены. Пожалуйста, попробуйте еще раз."),
    rollback:t('待办清单组件恢复失败，请重新启用组件',"Не удалось восстановить виджет списка дел, включить его снова."),
  }[state.todayTodoError] || t('待办清单配置读取失败，当前使用默认设置；尚未保存',"Не удалось загрузить настройки списка дел. Используя по умолчанию; еще не сохранено.");
  if(state.todayTodoLoadStatus==='recovered')return t('已从备份恢复待办清单配置，尚未保存到主配置',"Настройки списка дел, восстановленные из резервной копии; еще не сохраненные в основной конфигурации.");
  if(state.todayTodoMaterialStatus==='transparent-fallback')return t('当前使用兼容材质',"Используется совместимый материал.");
  return '';
}
export function todayTodoNotice(state,{previousStatus,hasInlineStatus=false}={}) {
  if(hasInlineStatus)return null;
  if(['error','unavailable','recovered'].includes(state.todayTodoStatus))return todayTodoStatus(state);
  if(state.todayTodoStatus==='saved'&&previousStatus==='saving')return t('待办清单设置已应用并保存',"Настройки списка дел, примененные и сохраненные");
  return null;
}
export function todayTodoPage(state,tab='settings') {
  const description=t('在桌面管理今日待办，支持勾选、编辑和删除。',"Управляйте сегодняшними задачами на рабочем столе: завершайте, редактируйте или удаляйте их.");
  const disabled=state.todayTodoStatus==='saving',p=state.todayTodo;
  const body=tab==='todo'?todoBoardMarkup('widget'):tab==='settings'?
    settingsGroup(
      `<div class="setting-row">${settingsWidgetSize('todayTodo-size',p.width??400,400,disabled,'todayTodo')}</div>`+
      `<div class="setting-row"><label for="todayTodo-material">${t('材质设置',"Материал")}</label>${settingsSelect('todayTodo-material',t('材质设置',"Материал"),p.material,materials(),disabled)}</div>`+
      settingsColor('todayTodo-color',t('组件颜色',"Компонентный цвет"),p.color??'#2c2c2e',disabled),t('外观',"Внешний вид"))+
    glassSettingsSection('todayTodo')+
    `${settingsReset('todayTodo-reset',disabled)}`:
    `<div class="settings-details"><h3>${t('功能说明',"О виджете")}</h3><p>${h(description)}</p><p>${t('清单仅显示今天的待办，修改与日历同步。点击圆圈勾选完成，右键某条待办可编辑或删除。右键菜单中“新建待办”添加今天的事项，“新建清单”添加另一份独立桌面组件。各清单分别保存位置、大小和材质，关闭一份不影响其他清单。更多内容可用鼠标滚轮直接上下滑动，不显示翻页箭头和滚动条；也可拖拽边框放大，支持锁定位置。重复日程的预览项沿用日历的系列操作。',"Показаны только сегодняшние задачи и изменяется синхронизация с календарем. Проверяйте круг, чтобы выполнить или щелкнуть правой кнопкой мыши задачу, чтобы отредактировать или удалить. Новая задача добавляет элемент на сегодня. Новый контрольный список добавляет независимый виджет рабочего стола. Каждый контрольный список сохраняет свое собственное положение, размер и материал; закрытие одного оставляет открытыми другие. Используйте колесо мыши для прокрутки непосредственно без стрелок подкачки или полоски прокрутки. Перетащите границы для увеличения или блокировки позиции. Прогнозируемые повторяющиеся задачи используют действия календарной серии.")}</p></div>`;
  return settingsFrame({title:t('待办清单',"Задачи"),description,tab,body,status:todayTodoStatus(state),error:state.todayTodoStatus==='error',scope:'todayTodo',
    extraPages:[['todo',t('待办',"Задачи")]]});
}
export function syncTodayTodoControls(root,state) {
  const disabled=state.todayTodoStatus==='saving';
  root.querySelectorAll('[data-action="todayTodo-toggle"]').forEach(button=>{
    button.classList.toggle('checked',state.todayTodo.enabled);
    button.setAttribute('aria-checked',String(state.todayTodo.enabled));button.disabled=disabled;
  });
  syncSettingsSelect(root,'todayTodo-material',state.todayTodo.material,materials(),disabled);
  syncWidgetSize(root,'todayTodo-size',state.todayTodo.width??400,400,disabled);
  syncSettingsColor(root,'todayTodo-color',state.todayTodo.color??'#2c2c2e',disabled);
  const reset=root.querySelector('[data-action="todayTodo-reset"]');if(reset)reset.disabled=disabled;
  const status=root.querySelector('[data-settings-scope="todayTodo"] .status');
  if(status) {
    status.textContent=todayTodoStatus(state);status.hidden=!status.textContent;
    status.setAttribute('role',state.todayTodoStatus==='error'?'alert':'status');
    status.classList.toggle('error',state.todayTodoStatus==='error');
  }
}
