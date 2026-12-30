# Sends real Windows input (SendInput). Reads events "ms kind a b" from a file, prints when each was sent.
param([string]$File)
Add-Type -TypeDefinition @'
using System; using System.Diagnostics; using System.IO; using System.Runtime.InteropServices; using System.Threading;
public static class In {
  [StructLayout(LayoutKind.Sequential)] struct MI { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct KI { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct U { [FieldOffset(0)] public MI m; [FieldOffset(0)] public KI k; }
  [StructLayout(LayoutKind.Sequential)] struct I { public uint type; public U u; }
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, I[] a, int size);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  static void Key(int scan, bool up) { var i = new I { type = 1 }; i.u.k.scan = (ushort)scan; i.u.k.flags = 8u | (up ? 2u : 0u); Send(i); }
  static void Mouse(uint f, int dx, int dy) { var i = new I { type = 0 }; i.u.m.flags = f; i.u.m.dx = dx; i.u.m.dy = dy; Send(i); }
  static void Send(I i) { if (SendInput(1, new[] { i }, Marshal.SizeOf(typeof(I))) != 1) throw new Exception("SendInput " + Marshal.GetLastWin32Error()); }
  public static void Run(string file) {
    var lines = File.ReadAllLines(file); var w = Stopwatch.StartNew();
    foreach (var l in lines) { var p = l.Split(' '); double t = double.Parse(p[0]); int a = int.Parse(p[2]), b = int.Parse(p[3]);
      while (w.Elapsed.TotalMilliseconds < t) { if (t - w.Elapsed.TotalMilliseconds > 20) Thread.Sleep(5); }
      Console.WriteLine(p[1] + " " + a + " " + w.Elapsed.TotalMilliseconds.ToString("F2"));
      switch (p[1]) { case "down": Key(a, false); break; case "up": Key(a, true); break; case "move": Mouse(1, a, b); break;
        case "press": Mouse(2, 0, 0); break; case "release": Mouse(4, 0, 0); break; case "at": SetCursorPos(a, b); break; } }
  }
}
'@
[In]::Run($File)
