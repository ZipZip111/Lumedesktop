# Local WebNowPlaying revision-3 receiver, using the embedded MIT CivetWeb server.
add_library(lume-browser-websocket STATIC vendor/civetweb/civetweb.c)
target_include_directories(lume-browser-websocket PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/vendor/civetweb)
target_compile_definitions(lume-browser-websocket PRIVATE USE_WEBSOCKET NO_SSL NO_CGI NO_FILES _CRT_SECURE_NO_WARNINGS WIN32_LEAN_AND_MEAN NOMINMAX)
target_link_libraries(lume-browser-websocket PRIVATE ws2_32)
add_library(lume-dynamic-island STATIC
  core/dynamic_island/island_model.cpp
  apps/shell/dynamic_island_session.cpp
  apps/shell/island_notification_preferences.cpp
  apps/shell/island_tools_preferences.cpp
  apps/shell/island_reminder_scheduler.cpp
  platform/windows/dynamic_island/notification_receiver.cpp
  platform/windows/dynamic_island/remote_message_receiver.cpp
  platform/windows/dynamic_island/notification_icon.cpp
  platform/windows/dynamic_island/notification_audio.cpp
  platform/windows/dynamic_island/island_window.cpp
  platform/windows/dynamic_island/island_tools_data.cpp
  platform/windows/dynamic_island/compact_widgets.cpp
  platform/windows/dynamic_island/island_preview.cpp
  platform/windows/dynamic_island/system_media_session.cpp
  platform/windows/dynamic_island/browser_media_session.cpp
  platform/windows/dynamic_island/player_position.cpp)
target_sources(lume-dynamic-island INTERFACE "${CMAKE_CURRENT_SOURCE_DIR}/platform/windows/dynamic_island/island_assets.rc")
target_include_directories(lume-dynamic-island PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_include_directories(lume-dynamic-island PRIVATE ${CMAKE_BINARY_DIR})
add_dependencies(lume-dynamic-island lume-material-dll)
target_compile_definitions(lume-dynamic-island PRIVATE UNICODE _UNICODE WIN32_LEAN_AND_MEAN NOMINMAX _WIN32_WINNT=0x0A00 WINVER=0x0A00)
target_link_libraries(lume-dynamic-island PUBLIC lume-core lume-platform-windows lume-widget-ui lume-widget-material lume-native-calendar lume-performance-runtime lume-performance-view lume-organizer-view PRIVATE user32 gdi32 gdiplus windowscodecs crypt32 runtimeobject shell32 dwmapi ole32 oleaut32 uiautomationcore d3d11 winmm winhttp)
lume_enable_native_warnings(lume-dynamic-island)

target_link_libraries(lume-dynamic-island PRIVATE lume-browser-websocket)

if(BUILD_TESTING)
 add_executable(lume-browser-media-test tests/unit/browser_media_session_test.cpp platform/windows/dynamic_island/browser_media_session.cpp)
 target_include_directories(lume-browser-media-test PRIVATE ${CMAKE_CURRENT_SOURCE_DIR})
 target_link_libraries(lume-browser-media-test PRIVATE lume-browser-websocket crypt32)
 target_compile_definitions(lume-browser-media-test PRIVATE UNICODE _UNICODE WIN32_LEAN_AND_MEAN NOMINMAX)
 lume_enable_native_warnings(lume-browser-media-test)
endif()

configure_file(vendor/civetweb/NOTICE.md ${CMAKE_BINARY_DIR}/LumeBrowserMedia.NOTICE.md COPYONLY)
