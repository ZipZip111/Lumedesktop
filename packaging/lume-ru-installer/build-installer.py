"""Build the Lume RU R7 dependency-aware Windows installer.

The candidate is a ZIP of the locally built release payload; the next two
arguments refer to unpacked *official* 1.1.7 installer files and the original
source ZIP. Nothing from a user's application profile is included.
"""
import argparse, hashlib, pathlib, os, subprocess, zipfile, json
from collections import Counter

def sha(b): return hashlib.sha256(b).hexdigest()
def norm(b): return b.decode("utf-8-sig").replace("\r\n","\n")
def relative_safe(n):
    parts=n.split("/")
    return n and not n.startswith("/") and "\\" not in n and ":" not in n and all(p not in ("",".","..") for p in parts)
def flags_for(original,target):
    try:
        if norm(original)!=norm(target):return None
        for flags in ("lf","lf-bom","crlf","crlf-bom"):
            s=norm(original)
            if "crlf" in flags:s=s.replace("\n","\r\n")
            if "bom" in flags:s="\ufeff"+s
            if s.encode("utf-8")==target:return flags
    except UnicodeError:pass
    return None

def main():
    parser=argparse.ArgumentParser()
    for arg in ("candidate","official-dir","official-source-zip","output"):parser.add_argument("--"+arg,required=True,type=pathlib.Path)
    parser.add_argument("--expected-shell-sha256",default="7a1eb29ca2fafd699d998bcb6898c910f831bbb4ebb51c29689861cfde446d6d")
    parser.add_argument("--csc",type=pathlib.Path,default=pathlib.Path(os.environ["WINDIR"])/"Microsoft.NET/Framework64/v4.0.30319/csc.exe")
    a=parser.parse_args();a.output.mkdir(exist_ok=True,parents=True)
    source_dir=pathlib.Path(__file__).resolve().parent
    records=[];embedded={};counts=Counter()
    def add(mode,name,before,after,flag):
        assert relative_safe(name),name
        records.append((mode,name,before,after,flag));counts[mode]+=1
    upstream_prefix="/native-rebuild/vendor/taskbar-runtime/2026.1/"
    with zipfile.ZipFile(a.candidate) as candidate, zipfile.ZipFile(a.official_source_zip) as source:
        assert len(candidate.namelist())==len(set(candidate.namelist())), "Duplicate paths"
        assert sha(candidate.read("LumeShell.exe"))==a.expected_shell_sha256.lower(), "Unexpected R7 build"
        for name in sorted(candidate.namelist()):
            assert relative_safe(name),name
            assert name.split("/")[0] not in ("Data","Wallpapers"),name
            if name in ("README-RU.txt","SHA256SUMS.txt"):continue
            data=candidate.read(name); original=a.official_dir/name; after=sha(data)
            if original.is_file():
                old=original.read_bytes(); before=sha(old)
                if old==data:add("base",name,before,after,"");continue
                flag=flags_for(old,data)
                if flag:add("normalize",name,before,after,flag);continue
            if name.startswith("taskbar-runtime/"):
                suffix=name.split("/",1)[1]
                matches=[n for n in source.namelist() if n.endswith(upstream_prefix+suffix)]
                if len(matches)!=1 or source.read(matches[0])!=data:raise RuntimeError("Cannot obtain original taskbar file: "+name)
                add("upstream",name,"",after,"");continue
            # Non-source assets stay with the original official installation.
            if name.startswith(("ui/","ui-recovery/")):
                assert pathlib.Path(name).suffix.lower() in (".js",".css",".html",".json",".md",".txt"),"Non-text asset needs review: "+name
            if name.startswith("wallpaper-runtime/"):
                assert name=="wallpaper-runtime/lume-mpv-stream.dll","Non-source runtime dependency: "+name
            assert not (name.lower().endswith((".woff",".woff2",".ttf",".otf",".jpg",".png",".mp3",".wav",".mp4",".webm","mpv.exe",".appx",".msix"))),"External resource: "+name
            embedded[name]=data;add("embedded",name,"",after,"")
    readme=("Lume RU 1.1.7 R7 — неофициальная русская сборка оригинала HloongDev.\r\n"
            "Оригинал: https://github.com/HloongDev/Lumedesktop\r\n"
            "Исходный код и изменения: https://github.com/ZipZip111/Lumedesktop/tree/lume-ru\r\n"
            "Применяется AGPL-3.0; сторонние компоненты см. THIRD-PARTY.md и licenses/.\r\n"
            "Закройте другие версии Lume; запустите LumeShell.exe. Требуется WebView2 Runtime.\r\n"
            "Сборка не подписана. Настройки оригинала и личные данные не копируются.\r\n"
            "WebNowPlaying — экспериментальная интеграция; требуется расширение браузера и настройка порта.\r\n"
            "История: CHANGELOG-RU.md, HISTORY-RU.md; настройка музыки: BROWSER-MEDIA-RU.md.\r\n")
    embedded["README-RU.txt"]=readme.encode("utf-8-sig");add("embedded","README-RU.txt","",sha(embedded["README-RU.txt"]),"")
    checks=("\n".join(r[3]+"  "+r[1] for r in sorted(records,key=lambda r:r[1]))+"\n").encode()
    embedded["SHA256SUMS.txt"]=checks;add("embedded","SHA256SUMS.txt","",sha(checks),"")
    assert len(records)==1518,len(records)
    assert counts["upstream"]==11,counts
    assert counts["base"]==1146,counts
    manifest=("\n".join("\t".join(r) for r in records)+"\n").encode()
    (a.output/"installer-manifest.tsv").write_bytes(manifest)
    payload=a.output/"payload.zip"
    with zipfile.ZipFile(payload,"w",zipfile.ZIP_DEFLATED,compresslevel=5) as z:
        z.writestr("manifest.tsv",manifest)
        for n,b in sorted(embedded.items()):z.writestr("files/"+n,b)
    with zipfile.ZipFile(payload) as z:assert z.testzip() is None
    target=a.output/"Lume-RU-1.1.7-R7-Setup.exe"
    subprocess.run([str(a.csc),"/nologo","/optimize+","/target:winexe","/platform:x64","/out:"+str(target.resolve()),"/resource:"+str(payload.resolve())+",Payload","/reference:System.Windows.Forms.dll","/reference:System.IO.Compression.dll",str(source_dir/"Installer.cs")],check=True)
    result={"files":len(records),"modes":dict(counts),"installer":target.name,"bytes":target.stat().st_size,"sha256":sha(target.read_bytes()),"upstream_commit":"7efc2ef521225414885fe653cd355e028eb0078c","source_commit":"62a239e564a9bf2254b235850f5a28dc4b88cb8f"}
    (a.output/"installer-build.json").write_text(json.dumps(result,indent=2),encoding="utf-8")
    print(json.dumps(result,indent=2),flush=True)

if __name__=="__main__":main()

