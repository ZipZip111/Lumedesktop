#include "platform/windows/weather/weather_view.h"
#include "core/weather/weather_places.h"
#include <windows.h>
#include <algorithm>
#include <cmath>
#include <vector>
#include <utility>
namespace lume::platform::windows {
unsigned WeatherIconResource(int code,bool day){
    if(code<0)return 0;
    if(code==0)return day?6201:6202;
    if(code<=2)return day?6203:kWeatherIconCloudyNight;
    if(code==3)return 6204;
    if(code<=48)return 6205;
    if(code<=67||(code>=80&&code<=82))return 6206;
    if(code<=77||(code>=85&&code<=86))return 6207;
    if(code>=95&&code<=99)return 6208;
    return 0;
}
std::wstring WeatherText(std::string_view source){
    if(source.empty()||source.size()>4096)return {};
    const auto simplified=weather::SimplifyWeatherPlaceName(source);
    static constexpr std::pair<std::string_view, const wchar_t*> RussianWeatherLabels[] = {
        {u8"晴", L"Ясно"},
        {u8"晴间多云", L"Переменная облачность"},
        {u8"多云", L"Облачно"},
        {u8"阴", L"Пасмурно"},
        {u8"雾", L"Туман"},
        {u8"雾凇", L"Изморозь"},
        {u8"小毛毛雨", L"Слабая морось"},
        {u8"毛毛雨", L"Морось"},
        {u8"强毛毛雨", L"Сильная морось"},
        {u8"轻冻毛毛雨", L"Слабая ледяная морось"},
        {u8"冻毛毛雨", L"Ледяная морось"},
        {u8"小雨", L"Небольшой дождь"},
        {u8"中雨", L"Дождь"},
        {u8"大雨", L"Сильный дождь"},
        {u8"轻冻雨", L"Слабый ледяной дождь"},
        {u8"冻雨", L"Ледяной дождь"},
        {u8"小雪", L"Небольшой снег"},
        {u8"中雪", L"Снег"},
        {u8"大雪", L"Сильный снег"},
        {u8"米雪", L"Снежные зёрна"},
        {u8"小阵雨", L"Небольшой ливень"},
        {u8"阵雨", L"Ливень"},
        {u8"强阵雨", L"Сильный ливень"},
        {u8"小阵雪", L"Небольшой снегопад"},
        {u8"强阵雪", L"Сильный снегопад"},
        {u8"雷雨", L"Гроза"},
        {u8"雷雨伴冰雹", L"Гроза с градом"},
        {u8"强雷雨伴冰雹", L"Сильная гроза с градом"},
        {u8"雷阵雨", L"Гроза с дождём"},
        {u8"雨夹雪", L"Мокрый снег"},
        {u8"未知天气", L"Неизвестная погода"},
        {u8"当前位置", L"Текущее местоположение"},
    };
    for (const auto& entry : RussianWeatherLabels) if (simplified == entry.first) return entry.second;
    const int size=MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,simplified.data(),static_cast<int>(simplified.size()),nullptr,0);
    if(size<=0)return {};
    std::wstring text(static_cast<std::size_t>(size),L'\0');
    MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,simplified.data(),static_cast<int>(simplified.size()),text.data(),size);
    return text;
}
std::wstring WeatherTemperature(double value){
    if(!std::isfinite(value)||value< -273||value>1000)return L"--";
    return std::to_wstring(static_cast<int>(std::floor(value+.5)));
}
std::wstring WeatherHourLabel(std::string_view value){
    if(value.size()!=16||value[10]!='T'||value[13]!=':')return L"--";
    if(value.substr(14)=="00"){
        const auto hour=value.substr(11,2);
        return WeatherText(hour[0]=='0'?hour.substr(1):hour);
    }
    return WeatherText(value.substr(11));
}
std::wstring WeatherStatus(const WeatherReading& reading){
    if(reading.error==weather::ProviderError::InvalidLocation)
        return reading.snapshot?L"Не удалось определить местоположение по IP · показана последняя погода":L"Не удалось определить местоположение по IP: повторите попытку или выберите город";
    if(reading.error!=weather::ProviderError::None)
        return reading.snapshot?L"Не удалось обновить · показана последняя погода":L"Местоположение или погода недоступны. Выберите город в настройках";
    if(reading.loading&&reading.snapshot)return L"Обновление · показана последняя погода";
    if(reading.cacheWriteFailed)return L"Погода обновлена, но не удалось сохранить локальный кеш";
    if(reading.snapshot&&reading.snapshot->approximateLocation)return L"Примерно по IP · город можно выбрать в настройках";
    return {};
}
std::wstring FitWeatherLabel(WidgetCanvas& canvas,const std::wstring& text,float width){
    if(text.empty()||!std::isfinite(width)||width<=0)return {};
    if(canvas.MeasureText(text,10)<=width)return text;
    const std::wstring ellipsis=L"\u2026";
    // Keep complete UTF-16 characters and a small glyph-bearing margin. The
    // original weather-location spans use one line with text-overflow:ellipsis.
    const float available=std::max(0.f,width-1);
    if(canvas.MeasureText(ellipsis,10)>available)return {};
    const auto prefix=[&](std::size_t count){
        if(count&&count<text.size()&&text[count-1]>=0xd800&&text[count-1]<=0xdbff&&
            text[count]>=0xdc00&&text[count]<=0xdfff)--count;
        return text.substr(0,count)+ellipsis;
    };
    std::size_t first=0,last=text.size();
    while(first<last){
        const auto middle=first+(last-first+1)/2;
        if(canvas.MeasureText(prefix(middle),10)<=available)first=middle;else last=middle-1;
    }
    return prefix(first);
}
namespace {
// The icons are flat shapes drawn in a square of side u, so they stay sharp at
// every widget size and share one weight and palette.
constexpr float kPi=3.14159265f;
constexpr std::uint32_t kSun=0xffc83c,kMoon=0xffe7a3,kCloud=0xffffff,kGreyCloud=0xc9d2dd,kStorm=0xd3dae3,
    kRain=0x6ccbff,kSnow=0xe3f3ff,kMist=0xe4e9ee;
struct IconBox {
    WidgetCanvas& canvas;float x,y,u;
    float X(float v)const{return x+v*u;}
    float Y(float v)const{return y+v*u;}
};
void Disc(const IconBox& b,float cx,float cy,float r,std::uint32_t rgb){
    b.canvas.Ellipse({b.X(cx-r),b.Y(cy-r),2*r*b.u,2*r*b.u},rgb,1);
}
// A line with round ends; the canvas itself draws flat caps.
void Capsule(const IconBox& b,float x0,float y0,float x1,float y1,float thickness,std::uint32_t rgb){
    b.canvas.Line(b.X(x0),b.Y(y0),b.X(x1),b.Y(y1),rgb,1,thickness*b.u);
    Disc(b,x0,y0,thickness/2,rgb);Disc(b,x1,y1,thickness/2,rgb);
}
void Sun(const IconBox& b,float cx,float cy,float r){
    Disc(b,cx,cy,r,kSun);
    for(int i=0;i<8;++i){
        const float a=kPi/4*static_cast<float>(i),dx=std::cos(a),dy=std::sin(a);
        Capsule(b,cx+dx*r*1.5f,cy+dy*r*1.5f,cx+dx*r*1.92f,cy+dy*r*1.92f,r*.32f,kSun);
    }
}
// A crescent: the disc of radius R minus a smaller disc set up and to the right.
void Moon(const IconBox& b,float cx,float cy,float R){
    const float ox=.42f*R,oy=-.32f*R,r=.84f*R,d=std::hypot(ox,oy),base=std::atan2(oy,ox);
    const float outer=std::acos((d*d+R*R-r*r)/(2*d*R)),inner=std::acos((d*d+r*r-R*R)/(2*d*r));
    std::vector<float> points;
    for(int i=0;i<=28;++i){
        const float a=base+outer+(2*kPi-2*outer)*static_cast<float>(i)/28;
        points.push_back(b.X(cx+R*std::cos(a)));points.push_back(b.Y(cy+R*std::sin(a)));
    }
    for(int i=1;i<14;++i){
        const float a=base+kPi+inner-2*inner*static_cast<float>(i)/14;
        points.push_back(b.X(cx+ox+r*std::cos(a)));points.push_back(b.Y(cy+oy+r*std::sin(a)));
    }
    b.canvas.Polygon(points,kMoon,1);
}
// A cloud c wide and .64c tall whose top-left corner is (x,y).
void Cloud(const IconBox& b,float x,float y,float c,std::uint32_t rgb){
    b.canvas.Rounded({b.X(x),b.Y(y+.34f*c),c*b.u,.30f*c*b.u},.15f*c*b.u,rgb,1);
    Disc(b,x+.30f*c,y+.37f*c,.19f*c,rgb);
    Disc(b,x+.57f*c,y+.27f*c,.27f*c,rgb);
}
}
void DrawWeatherIcon(WidgetCanvas& canvas,unsigned resource,WidgetRect area){
    const float u=std::min(area.width,area.height);
    const IconBox b{canvas,area.x+(area.width-u)/2,area.y+(area.height-u)/2,u};
    switch(resource){
    case 6201:Sun(b,.5f,.5f,.2f);return;
    case 6202:Moon(b,.55f,.46f,.37f);return;
    case 6203:Sun(b,.37f,.36f,.15f);Cloud(b,.22f,.40f,.74f,kCloud);return;
    case kWeatherIconCloudyNight:Moon(b,.43f,.33f,.25f);Cloud(b,.22f,.40f,.74f,kCloud);return;
    case 6204:Cloud(b,.36f,.15f,.60f,kGreyCloud);Cloud(b,.05f,.33f,.80f,kCloud);return;
    case 6205:
        Cloud(b,.12f,.07f,.76f,kCloud);
        canvas.Rounded({b.X(.12f),b.Y(.66f),.76f*u,.075f*u},.0375f*u,kMist,.95f);
        canvas.Rounded({b.X(.24f),b.Y(.81f),.52f*u,.075f*u},.0375f*u,kMist,.8f);
        return;
    case 6206:
        Cloud(b,.10f,.06f,.80f,kCloud);
        for(const float x:{.37f,.56f,.75f})Capsule(b,x,.68f,x-.07f,.87f,.075f,kRain);
        return;
    case 6207:
        Cloud(b,.10f,.06f,.80f,kCloud);
        for(const float x:{.32f,.50f,.68f})Disc(b,x,.70f,.048f,kSnow);
        for(const float x:{.41f,.59f})Disc(b,x,.86f,.048f,kSnow);
        return;
    case 6208:
        Cloud(b,.10f,.05f,.80f,kStorm);
        canvas.Polygon({b.X(.56f),b.Y(.47f),b.X(.37f),b.Y(.74f),b.X(.50f),b.Y(.74f),b.X(.44f),b.Y(.97f),
            b.X(.67f),b.Y(.67f),b.X(.54f),b.Y(.67f),b.X(.63f),b.Y(.47f)},kSun,1,.02f*u);
        return;
    default:break;
    }
    // Unknown conditions retain their source label, never an invented forecast.
    canvas.Rounded({b.X(.14f),b.Y(.14f),.72f*u,.72f*u},.2f*u,0xffffff,.14f);
    canvas.Text(L"?",{b.X(0),b.Y(.16f),u,.7f*u},.5f*u,0xffffff,.9f,WidgetTextWeight::Medium,WidgetTextAlign::Center);
}
void DrawWeather(WidgetCanvas& canvas,float w,float h,const WeatherReading& reading,std::string_view city,int style){
    DrawWeatherStyle(canvas,w,h,reading,city,WeatherStyleValid(style)?style:1);
}
}
