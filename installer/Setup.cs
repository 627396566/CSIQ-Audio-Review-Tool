using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyCompany("CSIQ Audio")]
[assembly: AssemblyProduct("CSIQ Audio Review Tool")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyDescription("CSIQ Audio Review Tool · Per-user installer")]

internal static class Package {
    internal static readonly string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", VersionData.Name);
    internal static readonly string Menu = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
    internal static readonly string Desk = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
    internal const string Receipt = ".csiq-owner";
    internal const string App = "CSIQ Audio Review Tool.exe";
    internal static string LinkName { get { return VersionData.Name + ".lnk"; } }
    internal static bool English = true;
    internal static string T(string en, string zh) { return English ? en : zh; }

    static string Hash(Stream stream) {
        using (var h = SHA256.Create()) return BitConverter.ToString(h.ComputeHash(stream)).Replace("-", "").ToLowerInvariant();
    }

    internal static bool Owned(string folder) {
        var file = Path.Combine(folder, Receipt);
        return File.Exists(file) && File.ReadAllText(file, Encoding.UTF8) == VersionData.Release;
    }

    static string Resolve(string root, string relative) {
        var prefix = Path.GetFullPath(root).TrimEnd('\\') + "\\";
        if (String.IsNullOrEmpty(relative) || Path.IsPathRooted(relative) || relative.Contains(":") || relative.Contains("..\\") ||
            relative.Contains("../") || relative.EndsWith(".") || relative.EndsWith(" "))
            throw new IOException("Invalid package path");
        var path = Path.GetFullPath(Path.Combine(root, relative));
        if (!path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) throw new IOException("Path outside install folder");
        return path;
    }

    static void RejectLink(string path) {
        if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
            throw new IOException(T("Links in the install folder are not supported.", "安装目录不允许包含重解析链接。"));
    }

    static Dictionary<string,string> Entries() {
        var result = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        using(var f = Assembly.GetExecutingAssembly().GetManifestResourceStream("inventory"))
        using(var reader = new StreamReader(f, Encoding.UTF8)) {
            string row;
            while ((row=reader.ReadLine()) != null) {
                result.Add(row.Substring(65).Replace('/','\\'), row.Substring(0,64));
            }
        }
        return result;
    }

    static Stream Read(string key) {
        var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(key);
        if (stream == null) throw new IOException("Package missing");
        return stream;
    }

    static void MakeLink(string folder, string shortcuts, bool remove) {
        string link = Path.Combine(shortcuts, LinkName);
        if (remove && !File.Exists(link)) return;
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        dynamic item = shell.CreateShortcut(link);
        string target=Path.Combine(folder, App);
        if(File.Exists(link) && !String.Equals((string)item.TargetPath, target, StringComparison.OrdinalIgnoreCase)) return;
        if(remove) { File.Delete(link); return; }
        item.TargetPath = target;
        item.Arguments = "--en";
        item.WorkingDirectory = folder;
        item.Description = VersionData.Name;
        item.IconLocation = target + ",0";
        item.Save();
    }

    static void EmptyStage(string root, string here) {
        RejectLink(here);
        foreach(string file in Directory.EnumerateFiles(here)) {
            RejectLink(file);
            if (!file.StartsWith(root+"\\",StringComparison.OrdinalIgnoreCase)) throw new IOException("Invalid staging root");
            File.Delete(file);
        }
        foreach(string dir in Directory.EnumerateDirectories(here)) EmptyStage(root,dir);
        Directory.Delete(here, false);
    }

    internal static void Install(string target, bool desktop, bool test, Action<int,string> status) {
        string parent = Path.GetDirectoryName(target);
        Directory.CreateDirectory(parent);
        RejectLink(parent);
        if(Directory.Exists(target)||File.Exists(target)) throw new IOException(T("The folder already exists. Use the installer that created it, or keep your files and rename that folder.", "目标目录已存在。可用原来的安装程序卸载对应版本，也可保留文件并重命名该目录。"));
        var drive = new DriveInfo(Path.GetPathRoot(parent));
        if (drive.AvailableFreeSpace < VersionData.Bytes + 8L*1024*1024)
            throw new IOException(T("Free up disk space and try again.", "可用空间不足，请清理磁盘后重试。"));
        string stage = Path.Combine(parent, "CSIQ-" + Guid.NewGuid().ToString("N").Substring(0,12));
        if (Directory.Exists(stage)) throw new IOException("Temporary path in use");
        var expected = Entries();
        int count=0;
        long done=0;
        var watch=Stopwatch.StartNew();
        Directory.CreateDirectory(stage);
        try {
            foreach(var item in VersionData.Packs) {
                status((int)(95*done/VersionData.Bytes), T("Checking package integrity…", "正在核对安装包…"));
                using(Stream src = Read(item[0])) {
                    if(Hash(src)!=item[1]) throw new InvalidDataException(T("Checksum mismatch. Nothing installed.", "校验和不匹配，未安装。"));
                    src.Position = 0;
                    using(var zip=new ZipArchive(src,ZipArchiveMode.Read,false,Encoding.UTF8)) {
                        foreach (var entry in zip.Entries) {
                            var name = entry.FullName.Replace('/','\\');
                            string file=Resolve(stage,name), sha;
                            if (!expected.TryGetValue(name,out sha)) throw new InvalidDataException("Unexpected member");
                            expected.Remove(name);
                            Directory.CreateDirectory(Path.GetDirectoryName(file));
                            using(var part=entry.Open())
                            using(var dst=new FileStream(file,FileMode.CreateNew,FileAccess.Write,FileShare.None,131072)) {
                                part.CopyTo(dst,131072);
                                if(dst.Length!=entry.Length)throw new IOException("Incomplete package");
                            }
                            using(var read=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read,131072))
                                if(Hash(read)!=sha)throw new InvalidDataException("File integrity check failed");
                            done+=entry.Length;
                            count++;
                            if(watch.ElapsedMilliseconds>110) {
                                status((int)(95*done/VersionData.Bytes),T("Installing and checking files…   ","正在安装并核验文件…   ") + count);
                                watch.Restart();
                            }
                        }
                    }
                }
            }
            if (done!=VersionData.Bytes||expected.Count!=0||!File.Exists(Path.Combine(stage,App))) throw new InvalidDataException("Incomplete package");
            File.WriteAllText(Path.Combine(stage,Receipt),VersionData.Release);
            // Windows scanners may keep the last closed library open very briefly.
            for(int attempt=0;;attempt++) {
                try { Directory.Move(stage,target); break; }
                catch (IOException) {
                    if(attempt>=21 || Directory.Exists(target) || File.Exists(target)) throw;
                    status(97,T("Waiting for Windows to finish checking files…","等待 Windows 完成文件检查…"));
                    Thread.Sleep(Math.Min(1000,150+attempt*100));
                }
                catch (UnauthorizedAccessException) {
                    if(attempt>=21 || Directory.Exists(target) || File.Exists(target)) throw;
                    Thread.Sleep(Math.Min(1000,150+attempt*100));
                }
            }
        } catch {
            if(Directory.Exists(stage)) {
                try { EmptyStage(stage,stage); } catch { }
            }
            throw;
        }
        if(!test) {
            MakeLink(target,Menu,false);
            if(desktop) MakeLink(target,Desk,false);
        }
        status(100,T("Installed for your Windows account.","已为当前 Windows 用户安装。"));
    }

    static void Walk(string root, string here, List<string> files, List<string> dirs) {
        RejectLink(here);
        foreach(var path in Directory.GetFiles(here)) {
            RejectLink(path);
            if(!path.StartsWith(root+"\\",StringComparison.OrdinalIgnoreCase))throw new IOException("Unsafe uninstallation");
            files.Add(path.Substring(root.Length+1));
        }
        foreach(var sub in Directory.GetDirectories(here)) Walk(root,sub,files,dirs);
        dirs.Add(here);
    }

    internal static void Remove(string target, bool test, Action<int,string> status) {
        if(!Owned(target))throw new IOException(T("Unrecognized installation. No files removed.", "无法确认安装版本，未移除文件。"));
        var files=new List<string>();var dirs=new List<string>();var keep=new List<string>();
        var entries=Entries();
        Walk(target,target,files,dirs);
        var known=new List<string>();
        status(2,T("Checking installed files…","正在核对已安装的文件…"));
        foreach(var name in files) {
            if(name==Receipt)continue;
            string file=Resolve(target,name), expected;
            if(!entries.TryGetValue(name,out expected)) {keep.Add(file); continue;}
            using(var f=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.None,131072)) {
                if(Hash(f)==expected)known.Add(file);else keep.Add(file);
            }
        }
        status(60,T("Removing installed files…","正在移除安装文件…"));
        foreach(var file in known) File.Delete(file);
        if(!test) {MakeLink(target,Menu,true);MakeLink(target,Desk,true);}
        File.Delete(Path.Combine(target,Receipt));
        foreach(var d in dirs) if (Directory.GetFileSystemEntries(d).Length==0) Directory.Delete(d,false);
        status(100,keep.Count==0 ? T("Review tool removed.","复盘工具已卸载。") :
            T("Removed. Extra or changed files remain in the folder.","已卸载。额外或改动过的文件已保留。"));
    }
}

internal class Setup : Form {
    readonly Color ink=Color.FromArgb(15,45,42), teal=Color.FromArgb(0,108,85), muted=Color.FromArgb(66,90,85);
    Button change,primary,secondary;
    Label brand,title,note,where,status,small;
    CheckBox onDesk,launch;
    ProgressBar progress;
    bool busy=false;
    bool installed=false;
    bool finished=false;

    string T(string en,string zh) { return Package.T(en,zh); }
    Label LabelAt(int top,int height,float size,bool bold) {
        var l=new Label { Location=new Point(32,top), Size=new Size(512,height),ForeColor=bold?ink:muted,
            Font=new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular),AutoEllipsis=true };
        Controls.Add(l);
        return l;
    }
    Button ButtonAt(int x,int y,int width,bool solid) {
        var b=new Button {Location=new Point(x,y),Size=new Size(width,40),FlatStyle=FlatStyle.Flat,
            BackColor=solid?teal:Color.FromArgb(224,241,234),ForeColor=solid?Color.White:teal,
            Font=new Font("Segoe UI",10,FontStyle.Bold),Cursor=Cursors.Hand,UseVisualStyleBackColor=false};
        b.FlatAppearance.BorderSize=0;
        Controls.Add(b);
        return b;
    }
    CheckBox OptionAt(int x,int width,bool check) {
        var c=new CheckBox {Location=new Point(x,272),Size=new Size(width,34),Checked=check,
            Font=new Font("Segoe UI",10),ForeColor=ink};
        Controls.Add(c); return c;
    }
    Setup() {
        Text=VersionData.Name;
        FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;MinimizeBox=true;
        StartPosition=FormStartPosition.CenterScreen;BackColor=Color.FromArgb(248,250,247);
        ClientSize=new Size(576,454);
        AutoScaleDimensions=new SizeF(96,96);AutoScaleMode=AutoScaleMode.Dpi;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        brand=LabelAt(28,28,13,true);brand.Width=374;brand.ForeColor=teal;
        change=ButtonAt(440,19,100,false);
        change.Click+=(s,e)=>{ Package.English=!Package.English; Localize(); };
        title=LabelAt(78,42,19,true);
        note=LabelAt(130,72,10.5f,false);
        where=LabelAt(211,48,9.5f,false);
        onDesk=OptionAt(32,244,false); launch=OptionAt(284,260,true);
        progress=new ProgressBar{Location=new Point(32,317), Size=new Size(512,8)};
        Controls.Add(progress);
        status=LabelAt(336,33,9.6f,false);
        secondary=ButtonAt(32,385,144,false);
        primary=ButtonAt(356,385,188,true);
        small=LabelAt(396,32,9.4f,false);small.Left=187;small.Width=161;small.Text="Windows   /   x64";
        primary.Click+=(s,e)=>{
            if(finished){ Close();return;}
            if(installed){ Open();Close();return;}
            Run(false);
        };
        secondary.Click+=(s,e)=>{
            if(!installed||finished){Close();return;}
            if(MessageBox.Show(this,T("Remove installed files? Your own reports and settings stay on this device.",
                                       "移除已安装文件？个人报告与设置将继续保留。"),
                 Text,MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)==DialogResult.Yes)Run(true);
        };
        AcceptButton=primary;CancelButton=secondary;
        FormClosing+=(s,e)=>{if(busy)e.Cancel=true;};
        installed=Package.Owned(Package.Folder);
        Localize();
    }
    void Localize() {
        Text=brand.Text=T(VersionData.Name,"CSIQ Audio 复盘工具");
        change.Text=T("中文","English");
        title.Text=installed?T("Ready to open","已安装，可以打开"):T("Install CSIQ Audio Review Tool","安装 CSIQ Audio 复盘工具");
        note.Text=T("Review Counter-Strike demo recordings in your default browser. Open a stereo WAV to compare sounds. Add a matching report to see sound types and estimated locations.",
                    "在默认浏览器中复盘 Counter-Strike Demo 录音。打开双声道 WAV 即可比较声音。添加配套报告后，可以查看声音类型与估计位置。");
        where.Text=T("Only for this Windows account","仅安装到当前 Windows 用户目录")+"    ·    "+(VersionData.Bytes/1024.0).ToString("0")+" KiB\n"+Package.Folder;
        onDesk.Visible=launch.Visible=!installed;
        onDesk.Text=T("Add desktop shortcut","创建桌面快捷方式");
        launch.Text=T("Open after installation","安装后启动");
        status.Text=T("Local installation. No sign-in or background service.","本机安装，无需登录，不安装后台服务。");
        secondary.Text=installed?T("Remove…","卸载…"):T("Cancel","取消");
        primary.Text=installed?T("Open","打开"):T("Install","安装");
    }
    void Open() {
        try {
            Process.Start(new ProcessStartInfo {FileName=Path.Combine(Package.Folder,Package.App),
                WorkingDirectory=Package.Folder, Arguments=Package.English?"--en":"--zh", UseShellExecute=false});
        } catch (Exception e) {
            MessageBox.Show(this, T("Open web\\index.html in your browser. ", "请用浏览器打开 web\\zh.html。") + e.Message,
                            Text,MessageBoxButtons.OK,MessageBoxIcon.Error);
        }
    }
    void UpdateBar(int value,string line) {
        BeginInvoke(new Action(()=>{progress.Value=value;status.Text=line;}));
    }
    void Run(bool remove) {
        busy=true;
        bool desktop=onDesk.Checked, after=launch.Checked;
        onDesk.Enabled=launch.Enabled=secondary.Enabled=primary.Enabled=change.Enabled=false;
        var thread=new Thread(delegate() {
            string error=null;
            try{
                if(remove)Package.Remove(Package.Folder,false,UpdateBar);
                else Package.Install(Package.Folder,desktop,false,UpdateBar);
            } catch(Exception e){error=e.Message;}
            BeginInvoke(new Action(()=>{
                busy=false;
                if(error!=null){
                    installed=Package.Owned(Package.Folder);
                    onDesk.Enabled=launch.Enabled=secondary.Enabled=primary.Enabled=change.Enabled=true;
                    Localize();
                    MessageBox.Show(this,error,Text,MessageBoxButtons.OK,MessageBoxIcon.Error);
                    return;
                }
                finished=true;
                title.Text=remove?T("Uninstalled","卸载完成"):T("Ready to open","安装完成");
                primary.Enabled=true;secondary.Visible=onDesk.Visible=launch.Visible=false;
                primary.Text=T("Finish","完成");
                if(!remove && after){Open();Close();}
            }));
        });
        thread.Start();
    }
    [STAThread]
    static int Main(string[] args) {
        bool test=args.Length==2&&(args[0]=="--qa-install"||args[0]=="--qa-remove");
        bool created;
        using(var token=new Mutex(true,@"Local\CSIQAudioSetUp_"+VersionData.Edition,out created)) {
            if(!created)return 6;
            try {
                if(test) {
                    string dir=Path.GetFullPath(args[1]).TrimEnd('\\');
                    if(!Path.GetFileName(dir).StartsWith("qa-",StringComparison.OrdinalIgnoreCase))return 3;
                    Action<int,string> quiet=(n,line)=>{};
                    if(args[0]=="--qa-install")Package.Install(dir,false,true,quiet);
                    else Package.Remove(dir,true,quiet);
                    return 0;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new Setup());
                return 0;
            } catch(Exception e) {
                if(test) { Console.Error.WriteLine(e.ToString());return 5; }
                MessageBox.Show(e.Message,VersionData.Name,MessageBoxButtons.OK,MessageBoxIcon.Error);
                return 1;
            }
        }
    }
}
