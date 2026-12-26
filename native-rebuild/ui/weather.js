import {escapeHTML as h} from './dom.js';
import {settingsFrame,settingsGroup,settingsSelect,syncSettingsSelect,settingsReset,syncSettingsControlBusy} from './settings-frame.js';
import {settingsWidgetSize,syncWidgetSize} from './settings-range.js';
import {glassSettingsSection} from './glass-settings.js';
import {t} from './localization.js';
import {findWeatherLocations,isGeoWeatherCity,loadWeatherLocations,weatherLocationCatalog} from './weather-location.js';

export const weatherStyles=()=>[['1',t('样式一',"Стиль 1")],['2',t('样式二',"Стиль 2")],['3',t('样式三',"Стиль 3")],['4',t('样式四',"Стиль 4")]];
const materials=()=>[['liquid-glass',t('液态玻璃',"Жидкое стекло")],['frosted-glass',t('磨砂玻璃',"Матовое стекло")],['acrylic',t('亚克力材质',"Акрил")],['none',t('无材质',"Без материала")]];
const cityOptions=[['auto',"Автоматически найти","Автоматическое местоположение"],['beijing',"Пекин",'Пекин'],['shanghai',"Шанхай",'Шанхай'],
  ['guangzhou',"Гуанчжоу",'Гуанчжоу'],['shenzhen',"Шэньчжэнь.",'Шэньчжэнь'],['hangzhou',"Ханчжоу",'Ханчжоу'],
  ['chengdu',"Чэнду!",'Чэнду'],['wuhan',"Ухань!",'Ухань'],['nanjing',"Нанкин.",'Нанкин'],['zhengzhou',"Чжэнчжоу",'Чжэнчжоу']];
export const weatherCities=cityOptions.map(([id,zh])=>[id,zh]);
const cityLabels = new Map();
const locationLabel = ([, name, region]) => region ? name + ' · ' + region : name;
const localizedCities = city => {
  const choices = cityOptions.map(([id,zh,en])=>[id,t(zh,en)]);
  if (isGeoWeatherCity(city)) choices.push([city,cityLabels.get(city) || t('已选城市',"Выбранный город")]);
  return choices;
};
const locationOptions = new WeakMap();
const locationDrafts = new WeakMap();
const citySearch = disabled => '<div class="setting-row weather-city-search" data-weather-city-panel>'+
  '<label for="weather-city-search">'+t('搜索城市',"Поиск городов")+'</label>'+
  '<div class="weather-city-search__controls">'+
    '<input type="search" class="setting-select-trigger" id="weather-city-search" data-weather-city-search maxlength="80" autocomplete="off" '+
      'aria-controls="weather-city-results" placeholder="'+h(t('城市或区县',"Город или район"))+'" '+(disabled?'disabled':'')+'>'+
    '<p class="weather-city-search__hint" data-weather-city-feedback role="status" hidden></p>'+
    '<ul id="weather-city-results" class="weather-city-search__results" data-weather-city-results hidden></ul>'+
  '</div></div>';

function locationGroup(city,disabled) {
  return `<section class="settings-group" data-weather-location-group><div class="settings-group__body">
    <div class="setting-row"><label for="weather-location-mode">${t('定位方式',"Режим определения местоположения")}</label>
      <select id="weather-location-mode" class="setting-select-trigger" data-weather-location="mode" ${disabled?'disabled':''}>
        <option value="auto" ${city==='auto'?'selected':''}>${t("Автоматически найти","Автоматическое местоположение")}</option>
        <option value="manual" ${city!=='auto'?'selected':''}>${t('手动选择',"Выберите вручную")}</option>
      </select>
    </div>
    <div data-weather-location-manual ${city==='auto'?'hidden':''}>
    <div class="setting-row"><label for="weather-province">${t('省份/地区',"Регион")}</label>
        <select id="weather-province" class="setting-select-trigger" data-weather-location="province" disabled></select></div>
      <div class="setting-row"><label for="weather-prefecture">${t('城市',"Город")}</label>
        <select id="weather-prefecture" class="setting-select-trigger" data-weather-location="city" disabled></select></div>
      <div class="setting-row"><label for="weather-district">${t('区县',"Район или округ")}</label>
        <select id="weather-district" class="setting-select-trigger" data-weather-location="district" disabled></select></div>
      <p class="weather-city-search__hint" data-weather-location-feedback role="status" hidden></p>
      ${citySearch(disabled)}
    </div>
  </div></section>`;
}

function syncLocationSelect(control, options, value, disabled) {
  const signature = JSON.stringify(options);
  if (control.dataset.options !== signature) {
    const fragment = control.ownerDocument.createDocumentFragment();
    for (const [key, label] of options) {
      const option = control.ownerDocument.createElement('option');
      option.value = key;
      option.textContent = label;
      fragment.append(option);
    }
    control.replaceChildren(fragment);
    control.dataset.options = signature;
  }
  control.value = value;
  syncSettingsControlBusy(control,disabled);
}

function updateLocationGroup(group,draft) {
  const {catalog,mode,province,city,district,busy} = draft;
  const picker = key => group.querySelector('[data-weather-location="'+key+'"]');
  picker('mode').value = mode;
  syncSettingsControlBusy(picker('mode'),busy);
  picker('mode').disabled=busy;
  group.querySelector('[data-weather-location-manual]').hidden = mode==='auto';
  if (mode==='auto') return;
  const groupProvince = catalog?.provinces.get(province);
  const groupCity = groupProvince?.cities.get(city);
  const provinceOptions = [...(catalog?.provinces.keys()||[])].map(name=>[name,name]);
  const cityOptions = [...(groupProvince?.cities.keys()||[])].map(name=>[name,name]);
  const districtOptions = (groupCity?.districts||[]).map(row=>[row[0],row[1]]);
  if (groupCity?.row) districtOptions.unshift([groupCity.row[0],t('全市',"Весь город")]);
  else if (!city && groupProvince?.row) districtOptions.unshift([groupProvince.row[0],t('全省',"Весь регион")]);
  syncLocationSelect(picker('province'),[['',t('选择省份',"Выберите регион")],...provinceOptions],
    province,busy||!provinceOptions.length);
  syncLocationSelect(picker('city'),[['',t('选择城市',"Выберите город")],...cityOptions],
    city,busy||!cityOptions.length);
  syncLocationSelect(picker('district'),[['',t('选择区县或全市',"Выберите район или весь город")],...districtOptions],
    district,busy||!districtOptions.length);
}

function restoreLocationDraft(draft) {
  const row = draft.catalog?.locate(draft.confirmed);
  draft.province = row?.[4] || '';
  draft.city = row?.[5] || '';
  draft.district = row?.[0] || '';
}

function loadLocationGroup(group,draft) {
  if (draft.catalog || draft.loading) return;
  const feedback = group.querySelector('[data-weather-location-feedback]');
  feedback.textContent = t('正在读取城市目录…',"Загрузка городского каталога...");
  feedback.hidden = false;
  draft.loading = true;
  loadWeatherLocations().then(rows=>{
    draft.catalog = weatherLocationCatalog(rows);
    restoreLocationDraft(draft);
    if (group.isConnected) {
      feedback.hidden = true;
      updateLocationGroup(group,draft);
    }
  }).catch(()=>{
    if (group.isConnected) feedback.textContent = t('暂时无法读取城市目录，请重新选择手动定位',"Не смог загрузить каталог города. Выберите ручное местоположение снова, чтобы повторить попытку.");
  }).finally(()=>{draft.loading=false;});
}

function syncLocationGroup(group,city,busy,status) {
  let draft = locationDrafts.get(group);
  if (!draft) {
    draft = {confirmed:city,mode:city==='auto'?'auto':'manual',province:'',city:'',district:'',busy};
    locationDrafts.set(group,draft);
  }
  if (draft.confirmed!==city || (draft.busy && !busy && ['error','unavailable'].includes(status))) {
    draft.confirmed = city;
    draft.mode = city==='auto'?'auto':'manual';
    restoreLocationDraft(draft);
  }
  draft.busy = busy;
  updateLocationGroup(group,draft);
  if (draft.mode==='manual') loadLocationGroup(group,draft);
}

export function selectWeatherLocation(target, state, request) {
  const key = target.dataset.weatherLocation;
  const group = target.closest('[data-weather-location-group]');
  if (!group) return;
  if (!locationDrafts.has(group)) syncLocationGroup(group,state.weather.city,false,state.weatherStatus);
  const draft = locationDrafts.get(group);
  if (target.disabled || draft.busy || state.weatherStatus==='saving') return;
  const value = target.value;
  if (key==='mode') {
    draft.mode = value;
    if (value==='auto') {
      if (draft.confirmed!=='auto') request('weather','city','auto');
    } else loadLocationGroup(group,draft);
  } else if (key==='province') {
    const province = draft.catalog?.provinces.get(value);
    draft.province = province ? value : '';
    draft.city = province?.cities.size===1 ? province.cities.keys().next().value : '';
    draft.district = '';
  } else if (key==='city') {
    draft.city = value;
    draft.district = '';
  } else if (key==='district') {
    draft.district = value;
    if (isGeoWeatherCity(value) && value!==draft.catalog?.locate(draft.confirmed)?.[0])
      request('weather','city',value);
  }
  updateLocationGroup(group,draft);
}

export async function searchWeatherCities(input) {
  const panel = input.closest('[data-weather-city-panel]');
  if (!panel) return;
  const feedback = panel.querySelector('[data-weather-city-feedback]');
  const results = panel.querySelector('[data-weather-city-results]');
  const setFeedback = text => {
    feedback.textContent = text;
    feedback.hidden = !text;
  };
  const query = input.value.trim();
  const request = {};
  locationOptions.set(input, request);
  results.replaceChildren();
  results.hidden = true;
  if (!query || input.disabled || input.readOnly) { setFeedback(''); return; }
  const current = () => input.isConnected && locationOptions.get(input) === request;
  setFeedback(t('正在读取城市目录…',"Загрузка городского каталога..."));
  try {
    const rows = await loadWeatherLocations();
    if (!current()) return;
    const matches = findWeatherLocations(rows, query);
    for (const row of matches) {
      const item = input.ownerDocument.createElement('li');
      const option = input.ownerDocument.createElement('button');
      option.type = 'button';
      option.dataset.action = 'weather-city-' + row[0];
      option.textContent = locationLabel(row);
      option.disabled = input.disabled || input.readOnly;
      item.append(option);
      results.append(item);
      cityLabels.set(row[0], locationLabel(row));
    }
    results.hidden = matches.length === 0;
    setFeedback(matches.length ? '' : t('没有找到匹配的城市',"Нет подходящих городов"));
  } catch {
    if (current()) setFeedback(t('暂时无法读取城市目录，请重新输入搜索',"Не смог загрузить городской справочник, отредактировать поиск, чтобы повторить."));
  }
}
const locationFailed=state=>state.weather.enabled&&state.weather.city==='auto'&&state.weatherData.error==='location';
const locationButton=(action,label,hidden=false,disabled=false)=>
  `<button type="button" class="settings-reset-button clock-position-button" data-action="${action}" ${hidden?'hidden':''} ${disabled?'disabled':''}>${h(label)}</button>`;
export function weatherStatus(state) {
  if(state.weatherStatus==='saving')return '';
  if(state.weatherStatus==='loading')return t('正在读取设置...',"Загрузка настроек…");
  if(state.weatherStatus==='unavailable')return t('桌面宿主未连接，天气设置未保存',"Настольный хост отключен, настройки погоды не сохранены.");
  if(state.weatherStatus==='error')return {
    runtime:t('天气组件启动失败，请检查安装文件',"Не удалось запустить виджет погоды. Проверить файлы установки."),
    layer:t('无法把天气组件放到桌面层，可能有更高权限的覆盖窗口；请关闭后重试',"Не удалось разместить виджет погоды на настольном слое. Наложение с более высокой привилегией может заблокировать его; закрыть и попробовать еще раз."),
    save:t('天气设置保存失败，已恢复此前设置，请重试',"Не удалось сохранить настройки погоды. Предыдущие настройки восстановлены. Пожалуйста, попробуйте еще раз."),
    rollback:t('天气组件恢复失败，请重新启用组件',"Не удалось восстановить виджет погоды, включить его снова."),
  }[state.weatherError] || t('天气配置读取失败，当前使用默认设置；尚未保存',"Не удалось загрузить настройки погоды. Используя по умолчанию; еще не сохранено.");
  if(state.weatherLoadStatus==='recovered')return t('已从备份恢复天气配置，尚未保存到主配置',"Настройки погоды восстановлены из резервной копии; еще не сохранены в основной конфигурации.");
  if(!state.weather.enabled)return '';
  if(state.weatherData.loading)return t('正在获取天气...',"Подбор погоды...");
  if(locationFailed(state))return state.weatherData.hasWeather?
    t('IP 定位失败，正在显示上次天气。可重试或手动选择城市。',"IP-адрес не работает. Показывая последнюю погоду. Повтори или выбери город."):
    t('IP 定位失败。可重试或手动选择城市。',"IP-адрес не удалось. Повторить или выбрать город.");
  if(state.weatherData.error)return state.weatherData.hasWeather?t('天气更新失败，显示上次天气',"Обновление погоды провалилось, показывая последнюю доступную погоду."):t('天气暂不可用，请稍后刷新',"Погода временно недоступна.Обновить позже.");
  if(state.weatherData.cacheWriteFailed)return t('天气已更新，本地缓存保存失败',"Погода обновилась, но местный кэш спасти не удалось.");
  if(state.weatherData.approximateLocation)return t('当前城市按 IP 估算。位置不准时可手动选择城市。',"Текущий город оценивается по вашему IP. Выберите город, если он неверен.");
  if(state.weatherMaterialStatus==='transparent-fallback')return t('当前使用兼容材质',"Используется совместимый материал.");
  return '';
}
export function weatherNotice(state,{previousStatus,hasInlineStatus=false}={}) {
  if(hasInlineStatus)return null;
  if(['error','unavailable','recovered'].includes(state.weatherStatus))return weatherStatus(state);
  if(state.weatherStatus==='saved'&&previousStatus==='saving')return t('天气设置已应用并保存',"Применяемые и сохраняемые погодные условия");
  return null;
}
export function weatherPage(state,tab='settings') {
  const description=t('在桌面显示当前天气。',"Отображайте текущую погоду на рабочем столе.");
  const disabled=state.weatherStatus==='saving',p=state.weather;
  const failed=locationFailed(state);
  const body=tab==='settings'?
    `<div class="setting-row weather-location-current"><span class="setting-row__label">${t('当前位置',"Текущее местоположение")}</span><span id="weather-city"><span>${h(localizedCities(p.city).find(([id])=>id===p.city)?.[1]||'')}</span></span></div>`+
    locationGroup(p.city,disabled)+
    `<div class="setting-row" data-weather-location-recovery ${failed?'':'hidden'}><label>${t('IP 定位',"Определение по IP")}</label><div class="clock-position">${locationButton('weather-location-retry',t('重试定位',"Местоположение ретрита"),false,disabled||state.weatherData.loading)}</div></div>`+
    settingsGroup(
      `<div class="setting-row"><label for="weather-style">${t('样式',"Стиль")}</label>${settingsSelect('weather-style',t('样式',"Стиль"),p.style||'1',weatherStyles(),disabled)}</div>`+
      `<div class="setting-row">${settingsWidgetSize('weather-size',p.width??400,400,disabled,'weather')}</div>`+
      `<div class="setting-row"><label for="weather-material">${t('材质设置',"Материал")}</label>${settingsSelect('weather-material',t('材质设置',"Материал"),p.material,materials(),disabled)}</div>`,t('外观',"Внешний вид"))+
    glassSettingsSection('weather')+
    `${settingsReset('weather-reset',disabled)}`:
    `<div class="settings-details"><h3>${t('功能说明',"О виджете")}</h3><p>${h(description)}</p><p>${t('组件可拖动、调整大小或锁定，位置随拖动保存。右键菜单可依次选择省份、城市和区县定位；按 F5 可刷新天气。退出 Lume 时组件一同关闭。',"Перетащите, измените размер или заблокируйте виджет. Его положение сохраняется при перетаскивании. Используйте контекстное меню, чтобы последовательно выбрать регион, город и район, или нажмите F5, чтобы освежить погоду. Виджет закрывается, когда вы выходите из Люма.")}</p>`+
    `</div>`;
  return settingsFrame({title:t('天气',"Погода"),description,tab,body,status:weatherStatus(state),error:state.weatherStatus==='error',scope:'weather'});
}
export function syncWeatherControls(root,state) {
  const disabled=state.weatherStatus==='saving';
  root.querySelectorAll('[data-action="weather-toggle"]').forEach(button=>{
    button.classList.toggle('checked',state.weather.enabled);
    button.setAttribute('aria-checked',String(state.weather.enabled));button.disabled=disabled;
  });
  syncSettingsSelect(root,'weather-style',state.weather.style||'1',weatherStyles(),disabled);
  syncWidgetSize(root,'weather-size',state.weather.width??400,400,disabled);
  const city = state.weather.city;
  const cityTrigger = root.querySelector('#weather-city');
  if (cityTrigger) cityTrigger.querySelector('span').textContent=localizedCities(city).find(([id])=>id===city)?.[1]||'';
  if (cityTrigger && isGeoWeatherCity(city) && !cityLabels.has(city)) {
    loadWeatherLocations().then(rows => {
      const row = rows.find(entry => entry[0] === city);
      if (!row || !cityTrigger.isConnected || cityTrigger.dataset.city !== city) return;
      const label = locationLabel(row);
      cityLabels.set(city, label);
      cityTrigger.querySelector('span').textContent = label;
    }).catch(() => {});
  }
  if (cityTrigger) cityTrigger.dataset.city = city;
  const location = root.querySelector('[data-weather-location-group]');
  if (location) syncLocationGroup(location,city,disabled,state.weatherStatus);
  const search = root.querySelector('[data-weather-city-search]');
  if (search) syncSettingsControlBusy(search,disabled);
  root.querySelectorAll('[data-weather-city-results] button').forEach(button => { button.disabled = disabled; });
  syncSettingsSelect(root,'weather-material',state.weather.material,materials(),disabled);
  const recovery=root.querySelector('[data-weather-location-recovery]');
  if(recovery) {
    recovery.hidden=!locationFailed(state);
    const retry=recovery.querySelector('[data-action="weather-location-retry"]');
    if(retry)retry.disabled=disabled||state.weatherData.loading;
  }
  const reset=root.querySelector('[data-action="weather-reset"]');if(reset)reset.disabled=disabled;
  const status=root.querySelector('[data-settings-scope="weather"] .status');
  if(status) {
    status.textContent=weatherStatus(state);status.hidden=!status.textContent;
    status.setAttribute('role',state.weatherStatus==='error'?'alert':'status');
    status.classList.toggle('error',state.weatherStatus==='error');
  }
}
