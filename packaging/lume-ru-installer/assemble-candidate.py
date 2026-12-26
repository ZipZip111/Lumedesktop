"""Assemble the R7 developer-only release input from a clean source build.

This archive is a local installer build input, not a distribution artifact.
Obtain official 1.1.7 assets from their original installer, rather than bundling
them in a public release. The public installer builder consumes this input and
omits the original assets from its embedded payload.
"""
import argparse, pathlib, hashlib, zipfile

def sha(b):return hashlib.sha256(b).hexdigest()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--source",required=True,type=pathlib.Path)
    parser.add_argument("--build",required=True,type=pathlib.Path)
    parser.add_argument("--official-dir",required=True,type=pathlib.Path)
    parser.add_argument("--output",required=True,type=pathlib.Path)
    a=parser.parse_args(); n=a.source/"native-rebuild"; build=a.build
    files={}
    def add(name,path):
        assert path.is_file(),path
        files[name]=path.read_bytes()
    products=["LumeBrowserMedia.NOTICE.md","LumeShell.exe","LumeLauncher.exe","LumeIconHost.exe","LumeGlass.dll","LumeGlass.NOTICE","WebView2Loader.dll","WebView2-LICENSE.txt","WebView2-NOTICE.txt","LumeMinimizeHost32.exe","LumeMinimizeHost64.exe","LumeMinimizeHook32.dll","LumeMinimizeHook64.dll","LumeMinimize.NOTICE.md","LumeMinimize.SOURCES.md"]
    for f in products:add(f,build/f)
    for f in ["mpv.exe","d3dcompiler_43.dll","VALIDATION-ONLY.txt"]:
        add("wallpaper-runtime/"+f,a.official_dir/"wallpaper-runtime"/f)
    add("wallpaper-runtime/lume-mpv-stream.dll",build/"lume-mpv-stream.dll")
    for f in (build/"taskbar-runtime").rglob("*"):
        if f.is_file():add("taskbar-runtime/"+f.relative_to(build/"taskbar-runtime").as_posix(),f)
    manifest=(build/"ui/payload-manifest.txt").read_text(encoding="utf-8-sig").splitlines()
    assert len(manifest)==716==len(set(manifest)),len(manifest)
    for rel in manifest:
        assert rel and ":" not in rel and "\\" not in rel and not rel.startswith("/") and ".." not in pathlib.PurePosixPath(rel).parts
        f=build/"ui"/rel
        assert f.read_bytes()==(n/"ui"/rel).read_bytes(),"Stale UI: "+rel
        for folder in ("ui","ui-recovery"):add(folder+"/"+rel,f)
    files["ui-integrity.stamp"]=b"Lume UI integrity boundary\r\n"
    add("LICENSE.txt",a.source/"LICENSE")
    for f in ["THIRD-PARTY.md","SOURCE-REVISION.txt","CHANGELOG-RU.md","HISTORY-RU.md","BROWSER-MEDIA-RU.md"]:add(f,a.source/f)
    add("WidgetUI-LICENSE.txt",n/"platform/windows/widget_ui/LICENSE")
    add("WidgetUI-SOURCES.md",n/"platform/windows/widget_ui/SOURCES.md")
    for f in (n/"licenses").rglob("*"):
        if f.is_file():add("licenses/"+f.relative_to(n/"licenses").as_posix(),f)
    notices={"ONLINE_PROVENANCE.md":"platform/windows/music_providers/ONLINE_PROVENANCE.md","Folia-AGPL-3.0.txt":"ui/music-visualizers/vendor/licenses/Folia-AGPL-3.0.txt","Folia-NOTICE.md":"ui/music-visualizers/vendor/licenses/Folia-NOTICE.md","FOLIA-PLAYBACK-SOURCES.md":"platform/windows/music_providers/FOLIA-PLAYBACK-SOURCES.md","NETEASE-API-LICENSE.txt":"platform/windows/music_providers/NETEASE-API-LICENSE.txt","miniz-LICENSE.txt":"vendor/miniz/LICENSE","miniz-SOURCES.md":"vendor/miniz/SOURCES.md"}
    for name,rel in notices.items():
        if (n/rel).is_file():add("licenses/music-online/"+name,n/rel)
    files["START_RU.cmd"]=b'@echo off\ncd /d "%~dp0"\ntasklist /FI "IMAGENAME eq LumeShell.exe" | find /I "LumeShell.exe" >nul\nif not errorlevel 1 (\n  echo Lume is already running. Exit it from the tray first.\n  pause\n  exit /b 1\n)\nstart "" "%~dp0LumeShell.exe"\n'
    # Windows text-mode output as used for the original private R7 developer input.
    files["START_RU.cmd"]=files["START_RU.cmd"].replace(b"\n",b"\r\n")
    files["README-RU.txt"]=b"Local build input only; not for redistribution.\n"
    files["SHA256SUMS.txt"]=("\n".join(sha(b)+"  "+name for name,b in sorted(files.items()))+"\n").encode()
    assert len(files)==1518,len(files)
    a.output.parent.mkdir(exist_ok=True,parents=True)
    with zipfile.ZipFile(a.output,"w",zipfile.ZIP_DEFLATED,compresslevel=3) as z:
        for name,data in sorted(files.items()):z.writestr(name,data)
    print("Candidate files",len(files),"LumeShell SHA256",sha(files["LumeShell.exe"]))

if __name__=="__main__":main()

