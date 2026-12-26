#include "platform/windows/dynamic_island/browser_media_session.h"
#include "civetweb.h"
#include <windows.h>
#include <wincrypt.h>
#include <algorithm>
#include <charconv>
#include <chrono>
#include <cstring>
#include <map>
#include <mutex>
#include <string_view>
#include <vector>
namespace lume::platform::windows {
namespace {
constexpr unsigned kPort=19173;
constexpr size_t kMaxArt=2*1024*1024;
constexpr size_t kMaxText=16384;
constexpr size_t kMaxPlayers=32;
constexpr char kOrigin[]="chrome-extension://jfakgfcdgpghbbefmdfjkbdlibjgnbli";
std::wstring Wide(std::string_view s){
 if(s.empty()||s.size()>4096)return {};
 const int size=MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,s.data(),static_cast<int>(s.size()),nullptr,0);
 if(size<=0)return {};
 std::wstring result(size,L'\0');
 MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,s.data(),static_cast<int>(s.size()),result.data(),size);
 return result;
}
bool Number(std::string_view s,uint64_t& v){
 if(s.empty())return false;
 const auto r=std::from_chars(s.data(),s.data()+s.size(),v);
 return r.ec==std::errc{}&&r.ptr==s.data()+s.size();
}
std::vector<std::string> Fields(std::string_view s){
 std::vector<std::string> out;std::string value;
 for(size_t i=0;i<s.size();++i){
  if(s[i]=='\\'&&i+1<s.size()&&s[i+1]=='|'){value+='|';++i;}
  else if(s[i]=='|'){out.push_back(std::move(value));value.clear();if(out.size()>=26)break;}
  else if(value.size()<4096)value+=s[i];
 }
 if(out.size()<26)out.push_back(std::move(value));
 return out;
}
std::string Artwork(const char* data,size_t n){
 if(n<8||n>kMaxArt)return {};
 const auto* b=reinterpret_cast<const unsigned char*>(data);
 const bool png=b[0]==0x89&&b[1]=='P'&&b[2]=='N'&&b[3]=='G';
 const bool jpg=b[0]==0xff&&b[1]==0xd8&&b[2]==0xff;
 if(!png&&!jpg)return {};
 DWORD size=0;
 if(!CryptBinaryToStringA(b,static_cast<DWORD>(n),CRYPT_STRING_BASE64|CRYPT_STRING_NOCRLF,nullptr,&size))return {};
 std::string result(size,'\0');
 if(!CryptBinaryToStringA(b,static_cast<DWORD>(n),CRYPT_STRING_BASE64|CRYPT_STRING_NOCRLF,result.data(),&size))return {};
 result.resize(size);
 return std::string(png?"data:image/png;base64,":"data:image/jpeg;base64,")+result;
}
}
struct BrowserMediaSession::Impl {
 struct Player {
  mg_connection* conn=nullptr;
  uint64_t id=0, generation=0, stamp=0, state=2,duration=0,position=0;
  bool canState=false,canPrev=false,canNext=false;
  std::string name,title,artist,cover;
 };
 // The generation counter keeps stale clicks from being delivered to another tab.
 std::mutex mutex;
 std::map<std::pair<mg_connection*,uint64_t>,Player> players;
 std::map<std::pair<mg_connection*,uint64_t>,std::string> pendingCovers;
 uint64_t generation=0,sequence=0;
 unsigned eventId=0;
 mg_context* ctx=nullptr;
 std::function<void()> wake;
 static int Connect(const mg_connection* conn,void*){
  const char* origin=mg_get_header(conn,"Origin");
  const auto* request=mg_get_request_info(conn);
  return origin&&std::strcmp(origin,kOrigin)==0&&request&&std::strcmp(request->remote_addr,"127.0.0.1")==0?0:1;
 }
 static void Ready(mg_connection* conn,void*){
  constexpr char hello[]="ADAPTER_VERSION 3.0.0;WNPLIB_REVISION 3";
  mg_websocket_write(conn,MG_WEBSOCKET_OPCODE_TEXT,hello,sizeof(hello)-1);
 }
 static int RejectHttp(mg_connection* conn,void*){
  mg_printf(conn,"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
  return 403;
 }
 static void Close(const mg_connection* conn,void* self){
  auto& impl=*static_cast<Impl*>(self);
  std::lock_guard lock(impl.mutex);
  for(auto it=impl.players.begin();it!=impl.players.end();)
   if(it->first.first==conn)it=impl.players.erase(it);else ++it;
  for(auto it=impl.pendingCovers.begin();it!=impl.pendingCovers.end();)
   if(it->first.first==conn)it=impl.pendingCovers.erase(it);else ++it;
  if(impl.wake)impl.wake();
 }
 static int Data(mg_connection* conn,int bits,char* bytes,size_t length,void* self){
  auto& impl=*static_cast<Impl*>(self);
  try{
   const int opcode=bits&15;
   if((bits&128)==0)return 0; // the extension sends complete, unfragmented frames
   if(opcode==MG_WEBSOCKET_OPCODE_BINARY){
    if(length<4||length>kMaxArt+4)return 0;
    uint32_t id=0;std::memcpy(&id,bytes,4);
    auto cover=Artwork(bytes+4,length-4);
    if(cover.empty())return 1;
    std::lock_guard lock(impl.mutex);
    auto key=std::make_pair(conn,uint64_t(id));
    auto it=impl.players.find(key);
    if(it!=impl.players.end()){it->second.cover=std::move(cover);if(impl.wake)impl.wake();}
    else if(impl.pendingCovers.size()<4)impl.pendingCovers[key]=std::move(cover);
    return 1;
   }
   if(opcode!=MG_WEBSOCKET_OPCODE_TEXT||length>kMaxText)return 1;
   std::string_view msg(bytes,length);
   if(msg.find('\0')!=std::string_view::npos)return 0;
   auto sep=msg.find(' ');if(sep==std::string_view::npos)return 1;
   uint64_t kind=0;if(!Number(msg.substr(0,sep),kind))return 1;
   msg.remove_prefix(sep+1);sep=msg.find(' ');
   uint64_t id=0;if(!Number(msg.substr(0,sep),id)||id>0xffffffff)return 1;
   if(kind==3||kind==4)return 1;
   auto key=std::make_pair(conn,id);
   std::lock_guard lock(impl.mutex);
   if(kind==2){impl.players.erase(key);impl.pendingCovers.erase(key);if(impl.wake)impl.wake();return 1;}
   if((kind!=0&&kind!=1)||sep==std::string_view::npos)return 1;
   auto fields=Fields(msg.substr(sep+1));
   auto it=impl.players.find(key);
   if(kind==0){
    if(it==impl.players.end()&&impl.players.size()>=kMaxPlayers)return 1;
    Player p;p.conn=conn;p.id=id;p.generation=++impl.generation;
    auto art=impl.pendingCovers.find(key);
    if(art!=impl.pendingCovers.end()){p.cover=std::move(art->second);impl.pendingCovers.erase(art);}
    it=impl.players.insert_or_assign(key,std::move(p)).first;
   } else if(it==impl.players.end())return 1;
   Player& p=it->second;
   auto text=[&](size_t i,std::string& dest){if(i<fields.size()&&!fields[i].empty())dest=fields[i]=="\1"?"":fields[i].substr(0,512);};
   auto num=[&](size_t i,uint64_t& dest,uint64_t max){uint64_t v=0;if(i<fields.size()&&Number(fields[i],v)&&v<=max)dest=v;};
   auto flag=[&](size_t i,bool& dest){uint64_t v=0;if(i<fields.size()&&Number(fields[i],v)&&v<=1)dest=v!=0;};
   auto oldTitle=p.title,oldArtist=p.artist;auto oldState=p.state;
   text(1,p.name);text(2,p.title);text(3,p.artist);
   num(6,p.state,2);num(7,p.position,604800);num(8,p.duration,604800);
   flag(15,p.canState);flag(16,p.canPrev);flag(17,p.canNext);
   if(kind==0||oldTitle!=p.title||oldArtist!=p.artist||oldState!=p.state)p.stamp=++impl.sequence;
   if(impl.wake)impl.wake();
  }catch(...){return 0;}
  return 1;
 }
 explicit Impl(std::function<void()> callback):wake(std::move(callback)){
  // Only loopback, no CGI/files/TLS, no other HTTP endpoints; extension origin is mandatory.
  const char* options[]={"listening_ports","127.0.0.1:19173","num_threads","4","request_timeout_ms","3000","websocket_timeout_ms","300000","enable_keep_alive","no",nullptr};
  ctx=mg_start(nullptr,nullptr,options);
  if(ctx){mg_set_request_handler(ctx,"/",RejectHttp,this);mg_set_websocket_handler(ctx,"/",Connect,Ready,Data,Close,this);}
 }
 ~Impl(){if(ctx)mg_stop(ctx);}
 static dynamic_island::Media Project(const Player& p){
  dynamic_island::Media m;m.title=Wide(p.title);m.artist=Wide(p.artist);
  m.available=!m.title.empty()&&p.state!=2;
  m.session=0x8000000000000000ULL|p.generation;
  m.id="wnp:"+std::to_string(p.generation)+":"+std::to_string(std::hash<std::string>{}(p.title+"\n"+p.artist));
  m.app="wnp:"+p.name;m.playing=p.state==0;
  m.positionKnown=p.duration>0;m.duration=static_cast<double>(p.duration);
  m.position=static_cast<double>(p.duration?std::min(p.duration,p.position):p.position);m.artwork=p.cover;
  return m;
 }
};
BrowserMediaSession::BrowserMediaSession(std::function<void()> wake):impl_(std::make_unique<Impl>(std::move(wake))){}
BrowserMediaSession::~BrowserMediaSession()=default;
std::optional<dynamic_island::Media> BrowserMediaSession::Snapshot(){
 std::lock_guard lock(impl_->mutex);
 const Impl::Player* best=nullptr;
 for(const auto& item:impl_->players){
  const auto& p=item.second;if(p.state==2||p.title.empty())continue;
  if(!best||(p.state==0&&best->state!=0)||(p.state==best->state&&p.stamp>best->stamp))best=&p;
 }
 if(!best)return {};
 auto m=Impl::Project(*best);return m.available?std::optional<dynamic_island::Media>(std::move(m)):std::nullopt;
}
void BrowserMediaSession::Control(const dynamic_island::Media& shown,dynamic_island::Action action,bool playing){
 std::lock_guard lock(impl_->mutex);
 for(auto& item:impl_->players){
  auto& p=item.second;auto m=Impl::Project(p);
  if(m.session!=shown.session||m.id!=shown.id||!m.available)continue;
  using dynamic_island::Action;
  unsigned event=0,value=0;
  if(action==Action::Toggle&&p.canState){value=playing?0:1;}
  else if(action==Action::Previous&&p.canPrev)event=1;
  else if(action==Action::Next&&p.canNext)event=2;
  else return;
  impl_->eventId=(impl_->eventId+1)%512;
  const auto command=std::to_string(p.id)+" "+std::to_string(impl_->eventId)+" "+std::to_string(event)+" "+std::to_string(value);
  mg_websocket_write(p.conn,MG_WEBSOCKET_OPCODE_TEXT,command.data(),command.size());
  return;
 }
}
}
