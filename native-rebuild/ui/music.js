import {MUSIC_ICONS} from './music-icons.js';
import {musicCollectionKey} from './music-collections.js';
import {musicPlayerPanel} from './music-player-panel.js';
import {musicProviderButtons,MUSIC_PROVIDERS} from './music-provider-account.js';
import {musicOnlineError,musicTrackLiked,canLikeMusicTrack} from './music-online.js';
import {musicDesktopPage} from './music-desktop.js';
export {musicDesktopMaterials,musicDesktopPage} from './music-desktop.js';

const icon = name => MUSIC_ICONS[name] || MUSIC_ICONS.queue;
const text = value => typeof value === 'string' ? value : '';
const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const onlineTrack = track => MUSIC_PROVIDERS.some(provider=>track?.id?.startsWith(`${provider}:`));
const localTrack = track => track?.id?.startsWith('local-');
const membershipBadges = new Set(['qq-green-vip','qq-super-vip','netease-vip','netease-svip','kugou-vip','qishui-vip']);
const qualityOptions = {
  netease:[
    ['hires','Hi-Res',"Звук Hi-Res",'netease-vip'],
    ['lossless',"Без повреждений","Без потери звука",'netease-vip'],
    ['high',"Очень высоко.","HQ Highest 320 Кбит/с"],['standard',"Стандарт",'128kbps'],
  ],
  qq:[
    ['hires',"произношение","Все в порядке.",'qq-super-vip'],
    ['lossless',"SQ без потери качества","Без потери звука",'qq-green-vip'],
    ['high',"Высокое качество HQ","Максимально 320 кбит/с",'qq-green-vip'],
    ['standard',"Стандартное качество","Стандартный звук"],
  ],
  kugou:[
    ['standard','128K',"Стандартный звук"],['high','320K',"Высокое качество",'kugou-vip'],
    ['lossless',"Без повреждений","Без потери звука",'kugou-vip'],['hires','Hi-Res',"Звук Hi-Res",'kugou-vip'],
  ],
  qishui:[['standard',"Стандарт","Источники звука, предоставляемые Платформой"]],
};
// Higher membership tiers include the lower ones.
const membershipNames = {'qq-green-vip':"Музыкальный зелёный бриллиант QQ",'qq-super-vip':"QQQ Музыка Супермен",
  'netease-vip':"Черная лента с поддержкой Web VIP",'netease-svip':"Веб-безоблачный клей SVIP",'kugou-vip':"Крутая собака, VIP.",
  'qishui-vip':"Член музыкальной соды."};
const membershipCovers = {'qq-green-vip':['qq-green-vip','qq-super-vip'],'qq-super-vip':['qq-super-vip'],
  'netease-vip':['netease-vip','netease-svip'],'netease-svip':['netease-svip'],'kugou-vip':['kugou-vip'],
  'qishui-vip':['qishui-vip']};
// '' when the signed-in account of that platform holds the tier, otherwise
// the notice to show. Unknown kinds never block.
export function musicMembershipBlocked(library, kind) {
  if (!membershipBadges.has(kind)) return '';
  const provider=kind.split('-')[0];
  const account = library?.accounts?.find(item=>item.provider===provider);
  const held = (account?.memberships||[]).some(item=>item.active===true&&membershipCovers[kind].includes(item.kind));
  return held ? '' : `Да.${membershipNames[kind]}`;
}
const audioQualities = new Set(Object.values(qualityOptions).flat().map(option=>option[0]));
const escapeHtml = value => text(value).replace(/[&<>"']/g, character => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
}[character]));

function safeImage(value) {
  if (typeof value !== 'string' || value.length > 262144) return '';
  if (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) return value;
  try {
    if(value.startsWith('//'))value=`https:${value}`;
    const url = new URL(value);
    if(/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/[a-f0-9]{64}\/media\.png$/.test(value)&&Number(url.port)<=65535)return url.href;
    if (!['https:','http:'].includes(url.protocol) || url.username || url.password || url.port) return '';
    const providerHost = ['music.126.net','qq.com','gtimg.cn','kugou.com','kgimg.com','douyinpic.com','byteimg.com']
      .some(domain=>url.hostname===domain||url.hostname.endsWith(`.${domain}`));
    if (!['static.lumedesktop.com', 'lume-wallpaper.local', 'lume-12345-1444884137.cos.ap-nanjing.myqcloud.com']
      .includes(url.hostname) && !providerHost) return '';
    url.protocol='https:';
    return url.href;
  } catch { return ''; }
}

export function musicFormatTime(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function initialMusicState() {
  return {
    pageOpen:false, pageVisible:false, account:{signedIn:false}, session:0, revision:0,
    status:'empty', playing:false, currentIndex:0, current:null, queue:[],
    timeline:{position:0, duration:0}, repeat:'none', shuffle:false,volume:1,muted:false,
    analysis:{energy:0,bins:Array(32).fill(0)},
    capabilities:{canPrevious:false, canNext:false, canToggle:false, canSeek:false},
    error:'', query:'', nav:'recommendations', lyrics:[], score:null,
  };
}

function normalizeTrack(track) {
  if (!track || typeof track !== 'object' || !text(track.id)) return null;
  return {id:text(track.id), title:text(track.title) || "Неизвестная песня", artist:text(track.artist),
    album:text(track.album), source:text(track.source), artwork:safeImage(track.artwork),
    duration:Math.max(0, number(track.duration)), vipRequired:track.vipRequired===true,
    ...(membershipBadges.has(track.membershipBadge) ? {membershipBadge:track.membershipBadge} : {})};
}

// Payload validation belongs to bridge.js; this projection rejects stale replies.
export function applyMusicLyrics(state, message) {
  if(message.session!==state.session || message.trackId!==state.current?.id) return state;
  return {...state,lyrics:message.lines};
}

export function normalizeMusicState(message, previous = initialMusicState()) {
  if (!message || typeof message !== 'object') return previous;
  const queue = Array.isArray(message.queue) ? message.queue.slice(0,512).map(normalizeTrack).filter(Boolean) : previous.queue;
  // A null current track is an authoritative native end-of-queue snapshot.
  const current = Object.hasOwn(message, 'current') ? normalizeTrack(message.current) : previous.current;
  const duration = Math.max(0, number(message.timeline?.duration, current?.duration || 0));
  const changed = current?.id !== previous.current?.id || current?.source !== previous.current?.source ||
    (message.session !== undefined && message.session !== previous.session);
  return {...previous, ...message, account:{signedIn:message.account?.signedIn === true}, queue, current,
    timeline:{position:Math.max(0,Math.min(duration,number(message.timeline?.position))),duration},
    capabilities:{...previous.capabilities,...message.capabilities},
    lyrics:Array.isArray(message.lyrics) ? message.lyrics : changed ? [] : previous.lyrics,
    score:Object.hasOwn(message,'score') ? message.score ?? null : changed ? null : previous.score ?? null};
}

export function musicCommand(action, fields = {}, state = initialMusicState()) {
  if (fields.session !== undefined && fields.session !== state.session) return null;
  const wireAction = {'play-now':'playNow','load-home':'loadHome','load-lyrics':'loadLyrics'}[action] || action;
  const allowed = new Set(['open','close','visibility','snapshot','login','logout','loadHome','loadLyrics','loadScore',
    'play','pause','toggle','previous','next','seek','playNow','enqueue','insertNext','removeFromQueue','clearQueue','setRepeat','setShuffle','setVolume','setMuted','setQuality']);
  if (!allowed.has(wireAction)) return null;
  const command = {version:1,scope:'music',action:wireAction};
  if (Number.isSafeInteger(state.session) && state.session > 0) command.session = state.session;
  if (wireAction === 'visibility' && typeof fields.visible === 'boolean') command.visible = fields.visible;
  else if (wireAction === 'seek' && Number.isFinite(Number(fields.position)) && Number(fields.position) >= 0) command.position = Number(fields.position);
  else if (wireAction === 'playNow' && Number.isSafeInteger(fields.index) && fields.index >= 0) {
    const id=fields.id ?? state.queue[fields.index]?.id;
    if(!text(id) || id.length>128)return null;
    command.index=fields.index;command.id=id;
  }
  else if (['loadLyrics','loadScore','enqueue','insertNext','removeFromQueue'].includes(wireAction) && text(fields.id)) command.id = text(fields.id);
  else if (wireAction === 'setRepeat' && ['none','one','all'].includes(fields.value)) command.value = fields.value;
  else if (['setShuffle','setMuted'].includes(wireAction) && typeof fields.value === 'boolean') command.value = fields.value;
  else if (wireAction === 'setVolume' && Number.isFinite(fields.value) && fields.value>=0 && fields.value<=1) command.value=fields.value;
  else if (wireAction === 'setQuality' && audioQualities.has(fields.value)) command.value=fields.value;
  else if (!['open','close','snapshot','login','logout','loadHome','play','pause','toggle','previous','next','clearQueue'].includes(wireAction)) return null;
  return command;
}

// Playback errors name the cause the user can act on; anything else keeps the
// original generic status.
export function musicPlaybackError(error) {
  if (!error) return '';
  const refused = /^music-source-netease-code-(-?\d{1,9})$/.exec(error);
  if (refused) return `Интернет-облако отклонило этот запрос.${refused[1]}Пожалуйста, попробуйте еще раз позже.`;
  return {
    'music-source-expired':"Логин музыкальной платформы истек, пожалуйста, перекодируйте логин",
    'music-source-network':"Подключение к сети не удалось. Проверьте сеть и попробуйте еще раз.",
    'music-source-unavailable':"Музыкальная платформа еще не предоставила воспроизводимый источник звука. Пожалуйста, попробуйте еще раз позже.",
    'music-source-not-playable':"Музыкальная платформа не возвращается к воспроизводимым источникам звука и может пробовать другие песни или источники музыки.",
    'music-source-protected-audio':"Музыкальная платформа предоставляет только защищенные источники звука, и Lume не может воспроизводить эту песню.",
    'music-source-unsupported':"Музыкальная платформа не поддерживает текущую игру, но может попробовать другие песни или музыкальные источники.",
    'music-source-timeout':"Получите звук сверхурочно, проверьте сеть и попробуйте еще раз.",
    'music-source-service':"Музыкальная платформа реагирует ненормально.Пожалуйста, попробуйте позже.",
    'music-source-rate-limited':"Музыкальная платформа просит слишком часто. Пожалуйста, попробуйте еще раз позже.",
    'music-source-preview-only':"Музыкальная платформа предоставляет только тестовые клипы, а текущий аккаунт не может воспроизводить полную версию.",
    'music-source-entitlement':"Текущий аккаунт музыкальной платформы не имеет права воспроизводить эту песню.",
    'music-quality-buffering-timeout':"Новый звуковой буфер медленный и оригинальный звук зарезервирован.",
    'load-failed':"Аудио формат этой песни не воспроизводится.",
  }[error] || "Музыкальная операция провалилась";
}

function artwork(track, className, fallback='disc') {
  const source = safeImage(track?.artwork);
  return `<span class="${className}">${icon(fallback)}${source ? `<img data-music-image src="${escapeHtml(source)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" draggable="false">` : ''}</span>`;
}

function control(action, label, name, {disabled=false, active=false, extra=''} = {}) {
  return `<button class="MusicIconButton${active ? ' is-active' : ''}" type="button" data-music-action="${action}" aria-label="${label}" title="${label}" ${disabled ? 'disabled' : ''} ${extra}>${icon(name)}</button>`;
}

function membershipBadge(track) {
  const badge = track?.membershipBadge;
  if (badge === 'qq-green-vip' || badge === 'qq-super-vip') {
    const superVip = badge === 'qq-super-vip';
    return `<span class="MusicSongMembership MusicSongMembership--qq-${superVip ? 'super' : 'green'}" data-song-membership-badge="${badge}" data-song-membership-icon="${badge}" title="${superVip ? "QQQ Супермен" : "QQ, \"Зеленые бриллианты\"."}" aria-label="${superVip ? "QQQ Супермен" : "QQ, \"Зеленые бриллианты\"."}"><img data-music-image src="https://y.qq.com/mediastyle/lv-icon/v14/2x/${superVip?'svip5':'vip5'}.png" alt="" loading="lazy" decoding="async" draggable="false"></span>`;
  }
  if (badge === 'netease-vip' || badge === 'netease-svip') {
    const label = badge === 'netease-svip' ? "Веб-безоблачный клей SVIP" : "Черная лента с поддержкой Web VIP";
    return `<span class="MusicSongMembership MusicSongMembership--netease${badge === 'netease-svip' ? ' is-super' : ''}" data-song-membership-badge="${badge}" data-song-membership-provider="netease" title="${label}" aria-label="${label}">${icon('disc')}</span>`;
  }
  if (badge === 'kugou-vip') {
    return `<span class="MusicSongMembership MusicSongMembership--kugou" data-song-membership-badge="${badge}" data-song-membership-provider="kugou" title="酷狗VIP会员" aria-label="酷狗VIP会员">VIP</span>`;
  }
  return track?.vipRequired ? "<span class=\"MusicTrackVip\" title=\"Требуемые членские или платные проценты\" aria-label=\"Требуемые членские или платные проценты\">VIP</span>" : '';
}

function audioQualityControl(state, library) {
  const provider=state.current?.id?.split(':')[0], options=qualityOptions[provider]||[];
  const memberships=library.accounts?.find(account=>account.provider===provider)?.memberships||[];
  const quality=state.audio?.quality;
  const switching=state.audio?.switching===true;
  const requested=options.find(option=>option[0]===state.audio?.requestedQuality)?.[1]||"Звук звука";
  const fallback=!switching&&quality&&quality!==state.audio?.requestedQuality;
  const label=!state.current?"Звук звука":!onlineTrack(state.current)?"Оригинал":
    options.find(option=>option[0]===quality)?.[1]||"Звук звука";
  const title=(state.audio?.bitrate?`Звук:${label} · ${Math.round(state.audio.bitrate/1000)}kbps`:`Звук:${label}`)+
    (switching?` • Переключение на${requested}Продолжай играть.${label}`:fallback?` · ${requested}Пока не доступно, используется${label}`:'');
  const selectable=options.length>0&&state.session>0;
  return `<div class="MusicAudioQualityPicker" data-music-quality-picker>
    <button type="button" class="MusicAudioQuality" data-music-quality data-music-quality-trigger title="${title}" aria-label="${title}" aria-busy="${switching}" aria-haspopup="menu" aria-expanded="false" ${selectable?'':'disabled'}>${switching?"Переключение...":label}</button>\n    <div class=\"MusicAudioQualityMenu\" data-music-quality-menu role=\"menu\" aria-label=\"Звук звука\" hidden>${options.map(([value,name,detail,badge])=>{
      if(provider==='qq'&&value==='standard'&&state.current.vipRequired)badge='qq-green-vip';
      const membership=memberships.find(item=>item.kind===badge);
      const blocked=musicMembershipBlocked(library,badge);
      const image=safeImage(membership?.iconUrl);
      const marker=image?`<span class="MusicQualityMembership${membership.active===false?' is-inactive':''}"><img data-music-image src="${escapeHtml(image)}" alt="" decoding="async"></span>`:
        badge?.startsWith('netease')?'':badge?membershipBadge({membershipBadge:badge}):'';
      const status=switching&&value===state.audio?.requestedQuality?"Переключение...":
        fallback&&value===state.audio?.requestedQuality?`Недоступно сейчас, текущая игра${label}`:detail;
      return `<button type="button" role="menuitemradio" aria-checked="${value===(quality||state.audio?.requestedQuality)}" data-music-quality-option="${value}"${blocked?` disabled aria-disabled="true" title="${blocked}"`:''}><span><span class="MusicQualityName">${name}${marker}</span><small>${blocked||status}</small></span><span class="MusicQualityCheck" aria-hidden="true">${icon('check')}</span></button>`;
    }).join('')}</div></div>`;
}

function navButton(id, label, name, active) {
  return `<button class="MusicNavItem${active === id ? ' is-active' : ''}" type="button" data-music-nav="${id}" aria-current="${active === id ? 'page' : 'false'}">${icon(name)}<span>${label}</span></button>`;
}

function sidebar(state, view, library) {
  const playlists = (library.playlists || []).filter(item => (item.owned ? 'owned' : 'subscribed') === (view.playlistGroup || 'owned'));
  const empty = view.playlistGroup === 'subscribed' ? "Коллекции пока нет." : "Мы еще не создали свой собственный список.";
  return `<aside class=\"MusicSidebar\" data-music-home-sidebar aria-label=\"Музыкальный навигатор\">\n    <div class=\"MusicBrand\">Музыка</div>\n    <div class=\"MusicNavLabel\">Онлайн музыка</div><nav class=\"MusicNav\" aria-label=\"Онлайн музыка\">\n      ${navButton('recommendations',"Домашняя страница",'home',view.nav)}${navButton('albums',"Исследовать",'discover',view.nav)}</nav>\n    <div class=\"MusicNavLabel MusicNavLabel--library\">Моя музыка.</div><nav class=\"MusicNav\" aria-label=\"Моя музыка.\">\n      ${navButton('favorites',"Нравится",'heart',view.nav)}${navButton('recent',"Недавняя игра",'recent',view.nav)}</nav>
    <section class="MusicPlaylistLibrary"><div class="MusicPlaylistTabs">
      <button type="button" data-music-playlist-group="owned" aria-pressed="${view.playlistGroup !== 'subscribed'}\"и составьте список песен\".</button><span>|</span>\n      <button type=\"button\" data-music-playlist-group=\"subscribed\" aria-pressed=\"${view.playlistGroup === 'subscribed'}\"Список коллекций.</button>\n      ${control('create-playlist',"Новый Singlist",'plus',{disabled:!library.signedIn||library.loading})}</div>
      <div class="MusicPlaylistItems">${playlists.length ? playlists.map(item => `<button type="button" class="MusicPlaylistItem" data-music-playlist="${escapeHtml(musicCollectionKey(item))}" aria-current="${musicCollectionKey(item)===view.playlistId?'page':'false'}">${artwork(item,'MusicPlaylistArtwork')}<span>${escapeHtml(item.title)}</span></button>`).join('') : `<p class="MusicPlaylistEmpty">${empty}</p>`}</div></section>
    <div class="MusicLocalLibrary">${navButton('local',"Локальная музыка",'queue',view.nav)}
      <button class="MusicImportButton" type="button" data-music-action="import-local">${icon('upload')}<span>Импорт местной музыки</span></button></div>\n  </aside>`;
}

function guestState(library) {
  return `<section class="MusicGuest" aria-labelledby="music-guest-title">
    <div class="MusicGuestIcon">${icon('user')}</div><div class=\"MusicGuestCopy\"><h1 id=\"music-guest-title\">Логин, включи музыку.</h1>\n    <p>Подключитесь к учетной записи музыкальной платформы и продолжайте слушать свою музыку.</p></div>\n    <div class=\"MusicProviderButtons\">${musicProviderButtons(library.accounts)}</div>
    <button class="MusicTextButton" type="button" data-music-action="import-local">${icon('upload')}Импорт местной музыки</button>\n  </section>`;
}

function recommendations(items, library) {
  if (!items.length) return '';
  const name = library.accounts?.find(account=>account.provider===library.providerId)?.displayName?.trim();
  const card = item => `<button class="MusicRecommendationCard" type="button" data-music-playlist="${escapeHtml(musicCollectionKey(item))}">
    <span class="MusicRecommendationArtwork">${artwork(item,'MusicRecommendationImage','queue')}</span>
    <strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.description || "Список рекомендуемых песен")}</span></button>`;
  return `<section class="MusicRecommendations" data-music-home-recommendation-playlists>
    <h2>${name ? `Hi ${escapeHtml(name)}，` : ''}Это для тебя.</h2><div class=\"MusicRecommendationGrid MusicRecommendationGrid--supply\">${items.map(card).join('')}</div></section>`;
}

function trackTable(state, tracks, query='', {queue=false,rail=false,library={}}={}) {
  const term = query.trim().toLocaleLowerCase();
  const visible = tracks.filter(track => !term || [track.title,track.artist,track.album].some(value=>text(value).toLocaleLowerCase().includes(term)));
  const queueIndices=new Map();
  state.queue.forEach((track,index)=>{if(!queueIndices.has(track.id))queueIndices.set(track.id,index);});
  return `<div class=\"MusicTrackList\" data-music-home-track-list role=\"table\" aria-label=\"Список песен\">\n    <div class=\"MusicTableHead\" role=\"row\"><span role=\"columnheader\">Имя песни/певец</span><span role=\"columnheader\" aria-label=\"Песня Операции\"></span><span role=\"columnheader\">Альбом</span><span role=\"columnheader\">Длина</span></div>\n    ${visible.length ? visible.map((track,i) => {const index=queueIndices.get(track.id)??-1; const online=onlineTrack(track);
      const local=!queue&&localTrack(track);
      const liked=musicTrackLiked(library,track.id);
      const locked=online?musicMembershipBlocked(library,track.membershipBadge):'';
      return `<div class="MusicTrackRow${state.current?.id === track.id ? ' is-current' : ''}${locked?' is-locked':''}" role="row" data-music-track-id="${escapeHtml(track.id)}">
      <div class="MusicTrackName" role="cell"><button type="button" class="MusicTrackPlay" data-music-action="${local?'local-play':online&&!queue?'online-play':'play-now'}" data-music-index="${index}" data-music-session="${state.session}\" aria-label=\"Воспроизвести ${escapeHtml(track.title)}"${locked?` data-music-locked="${locked}" title="${locked}"`:''} ${index < 0&&!online&&!local||online&&!queue&&library.busy||local&&(library.localLoading||track.available===false) ? 'disabled' : ''}>
      <span class="MusicTrackNumber">${i+1}</span>${artwork(track,'MusicTrackArtwork')}<span class="MusicTrackMeta"><span class="MusicTrackTitle"><strong>${escapeHtml(track.title)}</strong>${membershipBadge(track)}</span><span>${escapeHtml(track.artist || "Локальная музыка")}</span></span></button></div>
      <div class="MusicTrackActions" role="cell">${rail?
        online?control('like',liked?"Снимите это.":"Нравится",'heart',{disabled:!canLikeMusicTrack(library,track.id),active:liked,extra:`aria-pressed="${liked}"`}):'':
        queue?
        control('insert-next',"Следующая игра",'next')+control('remove-track',"Перемещаем очередь",'remove'):
        local?control('local-enqueue',"Присоединяйтесь к Playlist",'plus',{disabled:library.localLoading||track.available===false})+
          control('local-remove',"Удалить из местной библиотеки",'remove',{disabled:library.localLoading}):
        control('like',liked?"Снимите это.":"Нравится",'heart',{disabled:!canLikeMusicTrack(library,track.id),active:liked,extra:`aria-pressed="${liked}"`})+
        control('add-to-playlist',"Добавить в список песен",'plus',{disabled:!online||!library.signedIn||library.busy})}
        ${!queue&&!rail?control(local?'local-next':'insert-next',"Следующая игра",'next',{disabled:local?library.localLoading||track.available===false:index<0&&!online||online&&library.busy}):''}</div>
      <span class="MusicTrackAlbum" role="cell">${escapeHtml(track.album || "Локальный файл")}</span><span class="MusicTrackTime" role="cell">${track.duration ? musicFormatTime(track.duration) : '--:--'}</span></div>`;}).join('') :
      `<div class="MusicEmptyQueue">${term ? "Нет совпадений." : "Никаких песен."}</div>`}</div>`;
}

function homeContent(state, view, library) {
  const isLocal = !view.search && view.nav === 'local';
  if (!isLocal && !library.signedIn && !view.search) return guestState(library);
  const collection = (library.playlists || []).concat(library.recommendations || []).find(item=>musicCollectionKey(item)===view.playlistId);
  const tracks = isLocal ? library.localTracks||state.queue.filter(track=>!onlineTrack(track)) :
    view.search ? library.signedIn?library.searchTracks||[]:state.queue : view.nav === 'favorites' ? library.favorites || [] :
    view.nav === 'recent' ? library.recent || [] : collection?.tracks || library.tracks || [];
  const recommended = !view.search && ['recommendations','albums'].includes(view.nav) && !view.playlistId && library.signedIn ? library.recommendations || [] : [];
  const title = view.search ? "Результаты поиска" : isLocal ? "Локальная музыка" : collection?.title || ({favorites:"Нравится",recent:"Недавняя игра",albums:"Исследовать",playlists:"Список песен."})[view.nav] || "Это для тебя.";
  const terms=[library.signedIn?'':view.search,view.listQuery].filter(Boolean).map(value=>value.trim().toLocaleLowerCase());
  const visible=tracks.filter(track=>terms.every(term=>[track.title,track.artist,track.album]
    .some(value=>text(value).toLocaleLowerCase().includes(term))));
  const first = visible.find(track=>track.available!==false&&!(onlineTrack(track)&&musicMembershipBlocked(library,track.membershipBadge)));
  const favoriteCover = (view.nav==='favorites'||collection?.isLiked===true) &&
    (tracks[0] || collection);
  const firstIndex = state.queue.findIndex(track=>track.id===first?.id);
  const local=isLocal&&Array.isArray(library.localTracks);
  const loading=isLocal?library.localLoading:library.loading;
  const error=isLocal?library.localError:library.error;
  const offset=(isLocal?library.localOffset:library.offset)||0;
  const limit=isLocal?library.localLimit||50:50;
  const headerArtwork = favoriteCover ? artwork(favoriteCover,'MusicPlaylistArtwork','heart') : '';
  return `${recommended.length ? recommendations(recommended,library) : `<header class="MusicSectionHeader"><h1${headerArtwork?' style="display:flex;align-items:center;gap:10px"':''}>${headerArtwork}${escapeHtml(title)}</h1><div class=\"MusicSongTab\">Песни<span>${visible.length}</span></div></header>`}
    <div class="MusicToolbar" data-music-home-toolbar><button class="MusicPrimaryButton" type="button" data-music-action="${localTrack(first)?'local-play':onlineTrack(first)?'online-play':'play-now'}" data-music-track="${escapeHtml(first?.id)}" data-music-index="${firstIndex}" ${!first || loading || error || !isLocal&&library.busy || firstIndex<0&&!localTrack(first)&&!onlineTrack(first) ? 'disabled' : ''}>${icon('play')}Воспроизвести</button>\n      <div class=\"MusicListSearch\">${view.listSearchOpen ? `<label>${icon('search')}<input data-music-list-search maxlength="512" aria-label="Поиск в текущем списке" placeholder="Поиск в текущем списке" value="${escapeHtml(view.listQuery || '')}">${control('close-list-search',"Закрытый список Поиск",'close')}</label>` : `<button type="button" class="MusicTextButton" data-music-action="list-search" aria-expanded="false">${icon('search')}Поиск</button>`}</div></div>
    ${loading&&!library.appending?"<p class=\"MusicEmptyQueue\" role=\"status\">Загрузка...</p>":
      error&&!library.appending?`<div class="MusicEmptyQueue" role="status">${escapeHtml(isLocal?"Местная музыкальная библиотека читать не удалось, пожалуйста, попробуйте еще раз":musicOnlineError(error))}${control(isLocal?'local-retry':'online-retry',"Попробуйте еще раз.",'reset')}</div>`:
      trackTable(state,visible,visible.length?'':terms.join(' '),{library})}
    ${!isLocal&&library.appending?`<div class="MusicLoadMore" role="status">${error?
      `${escapeHtml(musicOnlineError(error))}${control('online-retry',"Попробуйте еще раз.",'reset')}`:loading?"Загрузка...":''}</div>`:''}
    ${local?`<nav class=\"MusicPagination\" aria-label=\"Песня Page Break\">${control('local-previous',"Предыдущая страница",'back',{disabled:!offset||loading})}<span>Я так не думаю. ${Math.floor(offset/limit)+1} Страницы / Всего ${library.localTotal||0} Первый</span>${control('local-more',"Следующая страница",'forward',{disabled:!library.localMore||loading})}</nav>`:''}`;
}

function playerBar(state, library, options) {
  const canPlay = !!state.current && state.capabilities.canToggle;
  const liked=musicTrackLiked(library,state.current?.id);
  return `<footer class="MusicPlayerBar" data-music-session="${state.session}">
    <div class="MusicProgressLine"><input type="range" data-music-progress min="0" max="${state.timeline.duration || 1}" step="1" value="${state.timeline.position}\" aria-label=\"Играйте в прогресс\" ${state.capabilities.canSeek && state.timeline.duration > 0 ? '' : 'disabled'}></div>
    <div class="MusicPlayerLayout"><div class="MusicNowPlaying">${artwork(state.current,'MusicPlayerArtwork')}<div class="MusicNowPlayingMeta"><strong>${escapeHtml(state.current?.title || "Не играть")}</strong><span>${escapeHtml(state.current?.artist || '')}</span></div></div>
    <div class="MusicPlayerControls">${control('like',liked?"Снимите это.":"Нравится",'heart',{disabled:!canLikeMusicTrack(library,state.current?.id),active:liked,extra:`aria-pressed="${liked}"`})}${control('play-mode',state.shuffle ? "Случайная игра (текущий список)" : state.repeat==='one' ? "Моно Луп" : state.repeat==='all' ? "Личная петля" : "Порядок игры",state.shuffle ? 'shuffle' : state.repeat==='one' ? 'repeatOne' : state.repeat==='all' ? 'repeat' : 'ordered',{disabled:!state.current})}
      ${control('previous',"Предыдущий трек",'previous',{disabled:!state.capabilities.canPrevious})}<button class="MusicPlayButton" type="button" data-music-action="toggle" aria-label="${state.playing ? "Пауза" : "Воспроизвести"}" title="${state.playing ? "Пауза" : "Воспроизвести"}" ${canPlay ? '' : 'disabled'}>${icon(state.playing ? 'pause' : 'play')}</button>${control('next',"Следующий трек",'next',{disabled:!state.capabilities.canNext})}</div>
    <div class="MusicPlayerActions">${control('queue',"Играть в очереди",'queue')}
      ${audioQualityControl(state,library)}
      ${control('immersive',options.view.immersive?"Режим погружения в выход":"Режим осеменения",'focus',{active:options.view.immersive,extra:`aria-pressed="${!!options.view.immersive}"`})}
      <div class="MusicVolumeControl" data-music-volume-picker>${control('volume',"Объем",state.muted||state.volume===0?'muted':'volume',{extra:'data-music-volume-trigger aria-haspopup="dialog" aria-expanded="false" aria-controls="music-volume-popover"'})}<div id=\"music-volume-popover\" class=\"MusicVolumePopover\" data-music-volume-menu role=\"dialog\" aria-label=\"Объем\" hidden><input type=\"range\" data-music-volume aria-label=\"Громкость\" min=\"0\" max=\"1\" step=\".01\" value=\"${state.muted?0:state.volume??1}"><span data-music-volume-value>${Math.round((state.muted?0:state.volume??1)*100)}%</span></div></div><span class="MusicTimeReadout"><span data-music-elapsed>${musicFormatTime(state.timeline.position)}</span> / <span data-music-duration>${musicFormatTime(state.timeline.duration)}</span></span></div></div></footer>`;
}

function playlistRail(state,view,library) {
  const playlists=view.railTab==='playlists';
  const pending=library.loading&&!library.appending&&(view.railSearch||playlists&&view.railPlaylist);
  const error=library.error&&!library.appending&&(view.railSearch||playlists&&view.railPlaylist);
  const songs=tracks=>trackTable(state,tracks,view.railSearch?'':view.railQuery||'',{queue:!view.railSearch&&!playlists,rail:true,library});
  const body=pending?"<p role=\"status\">Загружающие песни</p>":error?`<p role="status">${escapeHtml(musicOnlineError(error))}${control('online-retry',"Попробуйте еще раз.",'reset')}</p>`:
    view.railSearch?songs(library.searchTracks||[]):!playlists?songs(state.queue):
    (library.playlists||[]).map(item=>`<section class="MusicRailCollection"><button type="button" data-music-rail-playlist="${escapeHtml(musicCollectionKey(item))}" aria-expanded="${view.railPlaylist===musicCollectionKey(item)}">${artwork(item,'MusicRailCover')}<strong>${escapeHtml(item.title)}</strong>${icon('down')}</button>${view.railPlaylist===musicCollectionKey(item)?songs(library.tracks||[]):''}</section>`).join('')||"<p>Пока нет списка.</p>";
  return `<div class=\"MusicPlaylistRail\" data-music-panel=\"queue\" data-music-rail><aside class=\"MusicPanel MusicQueuePanel\" aria-label=\"Песня / Queue\">\n    <header><div><h2>Песня / Queue</h2><p>ПЛЕЙЛИСТЫ · ОЧЕРЕДЬ</p></div>${control('rail-pin',"Single Panel для фиксированной песни",'pin',{active:view.railPinned,extra:`aria-pressed="${!!view.railPinned}"`})}${control('close-panel',"Закройте список.",'close')}</header>
    <form class="MusicRailSearch" data-music-rail-search-form>${icon('search')}<input data-music-rail-search aria-label="Поиск по всем трекам" placeholder="Поиск по всем трекам" maxlength="512" value="${escapeHtml(view.railQuery||'')}">${control('rail-clear-search',"Пустой поиск",'close',{extra:view.railQuery?'':'hidden'})}</form>\n    <div class=\"MusicRailTabs\" role=\"tablist\" aria-label=\"Песня / Queue\">${[['queue',"Текущая очередь"],['playlists',"Мой список песен."]].map(([tab,label])=>`<button type="button" role="tab" data-music-rail-tab="${tab}" aria-selected="${(view.railTab||'queue')===tab}">${label}</button>`).join('')}</div>
    ${playlists?`<div class=\"MusicRailLibrary\"><span>Онлайн музыкальный список</span>${control('rail-refresh',"Обновить Singlist",'reset',{disabled:!library.signedIn||library.loading||library.busy})}</div>`:''}
    <div class="MusicPanelBody">${body}${library.appending&&library.loading?"<div class=\"MusicLoadMore\" role=\"status\">Загрузка...</div>":''}${library.appending&&library.error?`<div class="MusicLoadMore" role="status">${escapeHtml(musicOnlineError(library.error))}${control('online-retry',"Попробуйте еще раз.",'reset')}</div>`:''}</div></aside></div>`;
}

function panel(state, view, preferences, background, library) {
  if (!view.panel) return '';
  const dismiss="<button class=\"MusicPanelDismiss\" type=\"button\" tabindex=\"-1\" data-music-action=\"close-panel\" aria-label=\"Закрытая группа\"></button>";
  if(view.panel==='lyrics')return dismiss+musicPlayerPanel(state,view,preferences,background);
  if(view.screen==='player')return (view.railPinned?'':dismiss)+playlistRail(state,view,library);
  return `${dismiss}<aside class=\"MusicPanel MusicQueuePanel\" data-music-panel=\"queue\" aria-label=\"Играть в очереди\">\n    <header><h2>Играть в очереди</h2>${control('clear-queue',"Пустой плейлист",'remove',{disabled:!state.queue.length})}${control('close-panel',"Закрытая группа",'close')}</header><div class="MusicPanelBody">${trackTable(state,state.queue,'',{queue:true})}</div></aside>`;
}

export function musicPage(input = initialMusicState(), options = {}) {
  const state = normalizeMusicState(input);
  const view = {nav:'recommendations',screen:'home',panel:'',query:'',...options.view};
  const library = options.library || {};
  if(options.fragment==='home-content')return homeContent(state,view,library);
  if(view.screen==='desktop')return musicDesktopPage(options.desktopControls,view.desktopTab);
  const player = view.screen === 'player';
  return `<div class="MusicRoot" data-music-root data-music-home-content data-screen="${player ? 'player' : 'home'}" data-music-session="${state.session}">
    <canvas class="MusicBackground" data-music-background aria-hidden="true"></canvas>
    <input class="MusicFileInput" type="file" data-music-file-input accept="audio/*,.flac,.m4a,.ogg,.wma" multiple>
    ${player ? `<section class=\"MusicPlayback\" data-music-drop-zone=\"local\"><div class=\"MusicStage\" data-music-stage aria-label=\"Текст песни\"></div>${control('back-home',"Вернуться к музыке",'back',{extra:'data-music-return'})}<div class="MusicImmersiveHoverZone" data-music-immersive-zone aria-hidden="true"></div>${playerBar(state,library,{...options,view})}</section><div class="MusicRailHotspot" data-music-rail-hotspot aria-hidden="true"></div>` :
      `${sidebar(state,view,library)}<main class=\"MusicMain\"><header class=\"MusicTopbar\"><form class=\"MusicSearchShell\" data-music-search-form role=\"search\"><button type=\"submit\" aria-label=\"Поиск\">${icon('search')}</button><input data-music-search type="search" maxlength="512" value="${escapeHtml(view.query)}\" placeholder=\"Поиск песен, певцов или песенных листов\" aria-label=\"Поиск песен, певцов или песенных листов\">${control('clear-search',"Пустой поиск",'close',{extra:view.query?'':'hidden'})}</form></header><div class="MusicContent" data-music-drop-zone="local">${homeContent(state,view,library)}</div></main>${state.current ? control('open-player',"Возвратный игрок",'forward',{extra:'data-music-open-player'}) : ''}`}
    ${control('lyrics',"Музыкальные настройки",'settings',{active:view.panel==='lyrics',extra:'data-music-settings-toggle'})}
    ${panel(state,view,options.preferences,options.background,library)}<span class="MusicPlayerStatus" role="status">${escapeHtml(musicPlaybackError(state.error))}</span></div>`;
}

export function updateMusicPlayback(root, state, {seeking=false} = {}) {
  const volume=root.querySelector('[data-music-volume]');
  if(volume&&root.ownerDocument.activeElement!==volume)volume.value=String(state.muted?0:state.volume??1);
  const volumeValue=root.querySelector('[data-music-volume-value]');
  const volumeLabel=`${Math.round(Number(volume?.value??state.volume??1)*100)}%`;
  if(volumeValue&&volumeValue.textContent!==volumeLabel)volumeValue.textContent=volumeLabel;
  const mute=root.querySelector('[data-music-volume-trigger]');
  if(mute) {
    const glyph=state.muted||state.volume===0?'muted':'volume';
    if(mute.dataset.volumeGlyph!==glyph){mute.innerHTML=icon(glyph);mute.dataset.volumeGlyph=glyph;}
  }
  const progress = root.querySelector('[data-music-progress]');
  if (progress && !seeking) {
    const duration = state.timeline.duration;
    progress.max = String(duration || 1);
    progress.value = String(state.timeline.position);
    progress.disabled = !state.capabilities.canSeek || duration <= 0;
  }
  const position = seeking && progress ? number(progress.value) : state.timeline.position;
  if(progress) progress.style.setProperty('--progress', `${state.timeline.duration ? position/state.timeline.duration*100 : 0}%`);
  const elapsed = root.querySelector('[data-music-elapsed]');
  if (elapsed && elapsed.textContent!==musicFormatTime(position)) elapsed.textContent = musicFormatTime(position);
  const duration = root.querySelector('[data-music-duration]');
  if (duration && duration.textContent!==musicFormatTime(state.timeline.duration)) duration.textContent = musicFormatTime(state.timeline.duration);
  const toggle = root.querySelector('[data-music-action="toggle"]');
  if (toggle) {
    const label = state.playing ? "Пауза" : "Воспроизвести";
    if (toggle.getAttribute('aria-label') !== label) {
      toggle.innerHTML = icon(state.playing ? 'pause' : 'play');
      toggle.setAttribute('aria-label',label);
      toggle.title = label;
    }
    toggle.disabled = !state.current || !state.capabilities.canToggle;
  }
  for (const row of root.querySelectorAll('[data-music-track-id]')) row.classList.toggle('is-current',row.dataset.musicTrackId === state.current?.id);
}
