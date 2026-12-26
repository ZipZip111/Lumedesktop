#include "platform/windows/dynamic_island/browser_media_session.h"
#include <chrono>
#include <iostream>
#include <thread>
using namespace lume;
int main(){
 platform::windows::BrowserMediaSession session;
 std::cout<<"TEST_READY"<<std::endl;
 const auto until=std::chrono::steady_clock::now()+std::chrono::seconds(15);
 while(std::chrono::steady_clock::now()<until){
  const auto m=session.Snapshot();
  if(m&&m->title==L"Lume Test Track"&&m->artist==L"Test Artist"&&m->playing&&m->duration==120&&m->position==30&&!m->artwork.empty()){
   session.Control(*m,dynamic_island::Action::Toggle,false);
   session.Control(*m,dynamic_island::Action::Next,false);
   const auto gone=std::chrono::steady_clock::now()+std::chrono::seconds(10);
   while(std::chrono::steady_clock::now()<gone){
    if(!session.Snapshot()){std::cout<<"MEDIA_BRIDGE_PASS"<<std::endl;return 0;}
    std::this_thread::sleep_for(std::chrono::milliseconds(100));
   }
   std::cerr<<"disconnect did not clear player"<<std::endl;return 2;
  }
  std::this_thread::sleep_for(std::chrono::milliseconds(100));
 }
 std::cerr<<"metadata did not reach browser media adapter"<<std::endl;return 1;
}
