using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Collections.Generic;
using System.Reflection;
using System.Security.Cryptography;
using System.Net;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Diagnostics;
[assembly: AssemblyTitle("Lume RU R7 Installer")]
[assembly: AssemblyDescription("Unofficial localization installer; original HloongDev/Lumedesktop")]
[assembly: AssemblyCompany("Lume RU community")]
[assembly: AssemblyProduct("Lume RU")]
[assembly: AssemblyVersion("1.1.7.7")]
[assembly: AssemblyFileVersion("1.1.7.7")]
internal static class Installer {
    const string RawBase = "https://raw.githubusercontent.com/HloongDev/Lumedesktop/7efc2ef521225414885fe653cd355e028eb0078c/native-rebuild/vendor/taskbar-runtime/2026.1/";
    const string SourcePrefix = "/native-rebuild/vendor/taskbar-runtime/2026.1/";
    static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);
    static string Hash(byte[] bytes) {
        using (var h = SHA256.Create()) return BitConverter.ToString(h.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant();
    }
    static void Check(byte[] bytes, string hash, string name) {
        if (!String.Equals(Hash(bytes), hash, StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("Контрольная сумма не совпала: " + name + ". Нужна оригинальная версия 1.1.7. Установка отменена.");
    }
    static string SafePath(string root, string rel) {
        if (String.IsNullOrEmpty(rel) || rel.Contains(":") || rel.Contains("\\") || rel.StartsWith("/") || rel.Split('/').Length == 0)
            throw new InvalidDataException("Invalid relative path: " + rel);
        foreach (var s in rel.Split('/')) {
            if (s.Length == 0 || s == "." || s == "..") throw new InvalidDataException("Invalid path component: " + rel);
        }
        var result = Path.GetFullPath(Path.Combine(root, rel.Replace('/', Path.DirectorySeparatorChar)));
        var prefix = Path.GetFullPath(root).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
        if (!result.StartsWith(prefix,StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Path outside staging");
        return result;
    }
    static byte[] ReadZip(ZipArchive z, string name) {
        var e = z.GetEntry(name); if (e == null) throw new InvalidDataException("Missing archive entry: " + name);
        if(e.Length > 300L*1024*1024) throw new InvalidDataException("Unexpected file size");
        using (var s=e.Open()) using (var ms=new MemoryStream()) {s.CopyTo(ms);return ms.ToArray();}
    }
    static byte[] Normalize(byte[] b, string flags) {
        string s=Utf8.GetString(b); if(s.Length>0 && s[0]=='\uFEFF')s=s.Substring(1);
        s=s.Replace("\r\n","\n");
        if(flags.Contains("crlf")) s=s.Replace("\n","\r\n");
        if(flags.Contains("bom")) s="\uFEFF"+s;
        return Utf8.GetBytes(s);
    }
    static byte[] Download(string suffix) {
        var sb=new StringBuilder(); foreach(var part in suffix.Split('/')) {if(sb.Length>0)sb.Append('/');sb.Append(Uri.EscapeDataString(part));}
        var req=(HttpWebRequest)WebRequest.Create(RawBase+sb.ToString());
        req.AllowAutoRedirect=false; req.Timeout=30000; req.ReadWriteTimeout=30000;
        req.UserAgent="LumeRU-R7-Installer";
        using(var response=(HttpWebResponse)req.GetResponse()) using(var stream=response.GetResponseStream()) using(var ms=new MemoryStream()) {
            if(response.StatusCode!=HttpStatusCode.OK)throw new IOException("Download failed: "+response.StatusCode);
            byte[] buf=new byte[32768]; int n; while((n=stream.Read(buf,0,buf.Length))>0){ms.Write(buf,0,n);if(ms.Length>20*1024*1024)throw new IOException("File too large");} return ms.ToArray();
        }
    }
    static byte[] FromSource(ZipArchive source, string suffix) {
        string found=null;
        foreach(var e in source.Entries) if(e.FullName.EndsWith(SourcePrefix+suffix,StringComparison.Ordinal)) {
            if(found!=null)throw new InvalidDataException("Duplicate source entry");
            found=e.FullName;
        }
        if(found==null)throw new InvalidDataException("Missing original source entry: "+suffix);
        return ReadZip(source,found);
    }
    static void Install(string baseDir, string dest, string sourceZip, bool test) {
        baseDir=Path.GetFullPath(baseDir);dest=Path.GetFullPath(dest);
        if(String.Equals(baseDir,dest,StringComparison.OrdinalIgnoreCase) || dest.StartsWith(baseDir.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))
            throw new IOException("Выберите отдельную папку, не внутри оригинала.");
        if(!File.Exists(Path.Combine(baseDir,"LumeShell.exe")))throw new FileNotFoundException("Не найдена папка установленной Lume 1.1.7.");
        if(Directory.Exists(dest)||File.Exists(dest)) throw new IOException("Папка назначения уже существует. Она не будет перезаписана: "+dest);
        Directory.CreateDirectory(Path.GetDirectoryName(dest));
        string stage=dest+".staging-"+Guid.NewGuid().ToString("N");Directory.CreateDirectory(stage);
        int files=0,baseFiles=0,edits=0,sourceFiles=0;
        try {
            ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
            using(var payloadStream=Assembly.GetExecutingAssembly().GetManifestResourceStream("Payload"))
            using(var payload=new ZipArchive(payloadStream,ZipArchiveMode.Read,false))
            using(var srcStream=String.IsNullOrEmpty(sourceZip)?null:File.OpenRead(sourceZip))
            using(var source=srcStream==null?null:new ZipArchive(srcStream,ZipArchiveMode.Read,false)) {
                string manifest=Utf8.GetString(ReadZip(payload,"manifest.tsv"));
                var names=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach(var line in manifest.Split(new[]{'\n'},StringSplitOptions.RemoveEmptyEntries)) {
                    var p=line.TrimEnd('\r').Split('\t'); if(p.Length!=5 || !names.Add(p[1]))throw new InvalidDataException("Invalid manifest entry");
                    string mode=p[0],name=p[1],before=p[2],after=p[3],flag=p[4];
                    byte[] data;
                    if(mode=="base" || mode=="normalize") {
                        string origin=SafePath(baseDir,name);data=File.ReadAllBytes(origin);Check(data,before,name);
                        if(mode=="normalize")data=Normalize(data,flag);
                        baseFiles++;
                    } else if(mode=="embedded") {data=ReadZip(payload,"files/"+name);edits++;}
                    else if(mode=="upstream") {
                        if(!name.StartsWith("taskbar-runtime/",StringComparison.Ordinal))throw new InvalidDataException("Invalid upstream path");
                        string suffix=name.Substring("taskbar-runtime/".Length);
                        data=source==null?Download(suffix):FromSource(source,suffix);sourceFiles++;
                    } else throw new InvalidDataException("Unknown manifest mode");
                    Check(data,after,name);
                    string target=SafePath(stage,name);Directory.CreateDirectory(Path.GetDirectoryName(target));File.WriteAllBytes(target,data);files++;
                }
            }
            if(files<1500||!File.Exists(Path.Combine(stage,"LumeShell.exe")))throw new InvalidDataException("Incomplete staging");
            string report="Complete files="+files+" original="+baseFiles+" changed="+edits+" upstream="+sourceFiles+"\r\nVersion Lume RU 1.1.7 R7\r\n";
            File.WriteAllText(Path.Combine(stage,"install-validation.log"),report,Utf8);
            Directory.Move(stage,dest);
            if(!test) CreateShortcut(dest);
        } catch {try{if(Directory.Exists(stage))Directory.Delete(stage,true);}catch{} throw;}
    }
    static void CreateShortcut(string dest) {
        try {
            string shortcut=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"Lume RU R7.lnk");
            if(File.Exists(shortcut))return;
            var t=Type.GetTypeFromProgID("WScript.Shell");var obj=Activator.CreateInstance(t);
            object link=t.InvokeMember("CreateShortcut",BindingFlags.InvokeMethod,null,obj,new object[]{shortcut});
            Type lt=link.GetType();
            lt.InvokeMember("TargetPath",BindingFlags.SetProperty,null,link,new object[]{Path.Combine(dest,"LumeShell.exe")});
            lt.InvokeMember("WorkingDirectory",BindingFlags.SetProperty,null,link,new object[]{dest});
            lt.InvokeMember("Description",BindingFlags.SetProperty,null,link,new object[]{"Lume RU 1.1.7 R7"});
            lt.InvokeMember("Save",BindingFlags.InvokeMethod,null,link,new object[]{});
            Marshal.FinalReleaseComObject(link);Marshal.FinalReleaseComObject(obj);
        } catch { /* installation remains valid; launch LumeShell.exe manually */ }
    }
    [STAThread] static int Main(string[] args) {
        if((args.Length==3 || args.Length==4) && args[0]=="--stage-test") {
            try {Install(args[1],args[2],args.Length==4?args[3]:null,true);return 0;}
            catch(Exception e){File.WriteAllText(args[2]+".error.txt",e.ToString(),Utf8);return 1;}
        }
        Application.EnableVisualStyles();
        if(!Environment.Is64BitOperatingSystem){MessageBox.Show("Требуется Windows x64.");return 1;}
        string intro="Lume RU 1.1.7 R7 — неофициальная русская сборка оригинала HloongDev.\n\n"
          +"Нужна установленная оригинальная Lume 1.1.7: https://github.com/HloongDev/Lumedesktop/releases/tag/v1.1.7\n"
          +"Установщик проверит её файлы, скопирует только нужные ресурсы в отдельную папку и загрузит 11 файлов панели задач из исходного проекта GitHub (с проверкой SHA-256).\n"
          +"Настройки, аккаунт, личные обои и оригинальная программа не изменяются. Сборка не имеет цифровой подписи.\n"
          +"Исходный код: https://github.com/ZipZip111/Lumedesktop\n\nПродолжить?";
        if(MessageBox.Show(intro,"Lume RU R7",MessageBoxButtons.OKCancel,MessageBoxIcon.Information)!=DialogResult.OK)return 2;
        using(var picker=new FolderBrowserDialog()) {
            picker.Description="Выберите папку установленной оригинальной Lume 1.1.7 (с LumeShell.exe)";
            if(Directory.Exists(@"D:\lume"))picker.SelectedPath=@"D:\lume";
            picker.ShowNewFolderButton=false;
            if(picker.ShowDialog()!=DialogResult.OK)return 2;
            string dest=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Lume-RU-1.1.7-R7");
            try {
                Cursor.Current=Cursors.WaitCursor;
                Install(picker.SelectedPath,dest,null,false);
                MessageBox.Show("Готово: "+dest+"\nЗакройте другие версии Lume, затем откройте Lume RU R7 с рабочего стола или LumeShell.exe в этой папке.","Lume RU R7");
                return 0;
            } catch(Exception e){MessageBox.Show(e.Message,"Установка отменена",MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}
            finally {Cursor.Current=Cursors.Default;}
        }
    }
}


