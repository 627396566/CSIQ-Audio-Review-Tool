using System;
using System.IO;
using System.Diagnostics;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyCompany("CSIQ Audio")]
[assembly: AssemblyProduct("CSIQ Audio Review Tool")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyDescription("CSIQ Audio Review Tool · Demo review")]

internal static class Launcher {
    internal static string StartPage(string root, bool english) {
        string directory=Path.Combine(root,"web");
        string page=Path.Combine(directory,english ? "index.html" : "zh.html");
        if (!File.Exists(page)) throw new FileNotFoundException(page);
        return page;
    }

    [STAThread]
    static int Main(string[] args) {
        bool english=args.Length!=1 || args[0]!="--zh";
        try {
            string page=StartPage(AppDomain.CurrentDomain.BaseDirectory,english);
            Process.Start(new ProcessStartInfo {FileName=page,WorkingDirectory=Path.GetDirectoryName(page),UseShellExecute=true});
            return 0;
        } catch (Exception e) {
            string note=english ? "Open web\\index.html in a desktop browser or reinstall CSIQ Audio Review Tool." :
                "请用桌面浏览器打开 web\\zh.html，或重新安装 CSIQ Audio 复盘工具。";
            MessageBox.Show(note+"\n\n"+e.Message,english ? "CSIQ Audio Review Tool" : "CSIQ Audio 复盘工具",MessageBoxButtons.OK,MessageBoxIcon.Error);
            return 1;
        }
    }
}
