#pragma once
#include "core/dynamic_island/island_model.h"
#include <memory>
#include <functional>
#include <optional>
namespace lume::platform::windows {
class BrowserMediaSession final {
public:
 explicit BrowserMediaSession(std::function<void()> wake={});
 ~BrowserMediaSession();
 std::optional<dynamic_island::Media> Snapshot();
 void Control(const dynamic_island::Media&, dynamic_island::Action action, bool playing);
private:
 struct Impl;
 std::unique_ptr<Impl> impl_;
};
}
