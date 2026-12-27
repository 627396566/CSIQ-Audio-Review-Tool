// Draw the original CSIQ waveform at standard Windows icon sizes.
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Collections.Generic;

static class Brand {
    static void Main(string[] args) {
        int[] sizes={16,20,24,32,40,48,64,128,256};
        using(var w=new BinaryWriter(File.Create(args[0]))) {
            w.Write((ushort)0); w.Write((ushort)1); w.Write((ushort)sizes.Length);
            int offset=6+16*sizes.Length;
            var images=new List<byte[]>();
            foreach(int n in sizes) using(var bmp=new Bitmap(n,n,PixelFormat.Format32bppArgb))
            using(var ctx=Graphics.FromImage(bmp)) using(var path=new GraphicsPath())
            using(var teal=new SolidBrush(Color.FromArgb(4,108,87)))
            using(var white=new Pen(Color.White,2.7f)) using(var buf=new MemoryStream()) {
                ctx.SmoothingMode=SmoothingMode.AntiAlias;
                ctx.ScaleTransform(n/40f,n/40f);
                path.AddArc(0,0,24,24,180,90); path.AddArc(16,0,24,24,270,90);
                path.AddArc(16,16,24,24,0,90); path.AddArc(0,16,24,24,90,90); path.CloseFigure();
                ctx.FillPath(teal,path);
                white.StartCap=white.EndCap=LineCap.Round;
                int i=0;
                foreach(int h in new []{2,8,13,6,2}) {ctx.DrawLine(white,8+i*6,20-h,8+i*6,20+h);i++;}
                bmp.Save(buf,ImageFormat.Png);
                byte[] img=buf.ToArray();
                images.Add(img);
                w.Write((byte)n); w.Write((byte)n); w.Write((ushort)0); w.Write((ushort)1);w.Write((ushort)32);
                w.Write(img.Length); w.Write(offset); offset+=img.Length;
            }
            foreach(byte[] img in images)w.Write(img);
        }
    }
}
