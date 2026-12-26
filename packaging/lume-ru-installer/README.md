# Lume RU 1.1.7 R7: установщик / Installer

Неофициальная русская сборка [Lume Desktop](https://github.com/HloongDev/Lumedesktop), оригинал HloongDev. Исходники изменений: [ветка lume-ru](https://github.com/ZipZip111/Lumedesktop/tree/lume-ru), исходный R7 commit 62a239e564a9bf2254b235850f5a28dc4b88cb8f. Lume лицензирован AGPL-3.0; установщик и эти скрипты также AGPL-3.0. Сторонние лицензии указаны в THIRD-PARTY.md и соответствующих каталогах.

## Установка

1. Установите оригинальную [Lume 1.1.7](https://github.com/HloongDev/Lumedesktop/releases/tag/v1.1.7). Нужна именно эта версия, с её полным комплектом файлов. Windows x64, Microsoft Edge WebView2 Runtime.
2. Запустите Lume-RU-1.1.7-R7-Setup.exe из Releases этого форка и выберите оригинальную папку (например D:\lume, содержащую LumeShell.exe).
3. Установщик сверит SHA-256 исходных файлов, установит русскую сборку в отдельную папку %LOCALAPPDATA%\Programs\Lume-RU-1.1.7-R7, создаст ярлык при возможности. Сборка не подписана. Для получения 11 неизменённых файлов оригинальной панели задач требуется соединение с GitHub.
4. Закройте оригинальную Lume перед запуском русской сборки. Запускайте Lume RU R7 или LumeShell.exe в новой папке. Оригинальная программа, личные данные, обои и настройки не изменяются и не копируются; существующая папка назначения защищена от перезаписи.
5. Интеграция браузерных плееров экспериментальна (см. BROWSER-MEDIA-RU.md). Требуется WebNowPlaying.

Исходный mpv, сторонние шрифты, скины и прочие неизменённые ресурсы в установщик **не включены**. Установщик получает их из установленной оригинальной версии; 11 файлов панели задач берутся непосредственно из публичного исходного дерева оригинала, commit 7efc2ef521225414885fe653cd355e028eb0078c, и сверяются по SHA-256. Установка прерывается, если ресурс отсутствует или не совпадает. Нет доступа к профилям и аккаунтам.

## Сборка / Build

Requirements: Windows x64, Python 3.11+, .NET Framework 4.5+ C# compiler, Visual Studio C++/Windows SDK, Ninja, CMake, original setup and source archive. See BUILDING.md. Obtain the original installer and source ZIP from HloongDev releases, extract the official installer into a disposable local directory with an Inno Setup unpacker (the unpacked 'app' folder contains LumeShell.exe). Do not publish that directory, the candidate ZIP, or the user's local installation.

From the fork's repository root, in an x64 Visual Studio Native Tools prompt:

    cd native-rebuild
    cmake --preset windows-release -DLUME_NOTIFICATION_IDENTITY=OFF
    cmake --build --preset windows-release --target LumeShell LumeLauncher LumeIconHost lume-ui-integrity-test lume-webview-page-window-test lume-organizer-model-test lume-browser-media-test --parallel 6
    cd ..

In a developer shell, point these arguments at your own source root, release build folder, unpacked official 'app' directory and original source ZIP. Run the scripts located alongside this README. No private paths are required.

    python assemble-candidate.py --source <fork-root> --build <fork-root>/build-artifacts/native-rebuild/release --official-dir <unpacked-original-app> --output <work>/local-candidate.zip
    python build-installer.py --candidate <work>/local-candidate.zip --official-dir <unpacked-original-app> --official-source-zip <original-source.zip> --output <work>/dist

The release builder locks to the verified R7 LumeShell binary SHA-256 (7a1eb29ca2fafd699d998bcb6898c910f831bbb4ebb51c29689861cfde446d6d); rebuilding with another toolchain may produce a different binary hash. For another locally verified build, specify --expected-shell-sha256 with that build's SHA-256. The UI manifest, file count and upstream checks remain enforced. The release executable embeds only source-backed changes and notices; generated payload.zip, installer-manifest.tsv and installer-build.json are build outputs, not checked-in dependencies. The release is not bit-reproducible across compiler versions/timestamps.

## Validation / Проверка

The installer has a side-effect-free staging entry point for testing into a NEW directory; it doesn't create shortcuts, launch apps or modify existing installations:

    Lume-RU-1.1.7-R7-Setup.exe --stage-test <unpacked-original-app> <new-test-dir> [<original-source.zip>]

Without the optional original ZIP the exact 11 taskbar files are retrieved from the original HTTPS source URL. The test checks all 1518 installed payload hashes, writes install-validation.log, and returns exit code 0 on success; errors return exit 1 and a diagnostic beside the new test folder. With the optional ZIP, the taskbar files can be tested offline. Both staging paths were tested; all program files matched verified local R7 byte-for-byte, all 11 live upstream files matched their expected SHA-256. THIRD-PARTY.md updated to correspond to R7 source; README and SHA256SUMS are freshly generated. No claims are made about tested installation on a second, independent PC.
