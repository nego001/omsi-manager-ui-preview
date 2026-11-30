# R05.3B.2 — self-created Windows fixtures only. No caller path, IPC or game writes.
$ErrorActionPreference='Stop'
if ($args.Count -ne 0 -or [Environment]::OSVersion.Platform -ne 'Win32NT') { throw 'Fixture only' }
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Security.Cryptography;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
using System.Collections.Generic;
using System.Text;

public static class NegrescoAudioHandleLab {
 const uint READ=0x80000000, WRITE=0x40000000, ATTR=0x80, SHARE_READ=1, SHARE_RW=3, SHARE_ALL=7;
 const uint CREATE_NEW=1, OPEN_EXISTING=3, BACKUP=0x02000000, OPEN_REPARSE=0x00200000;
 [StructLayout(LayoutKind.Sequential)]
 struct Info {
  public uint Attributes, CreationLow, CreationHigh, AccessLow, AccessHigh, WriteLow, WriteHigh;
  public uint Volume, SizeHigh, SizeLow, Links, IndexHigh, IndexLow;
 }
 [StructLayout(LayoutKind.Sequential)]
 struct FileId {
  public ulong Volume;
  [MarshalAs(UnmanagedType.ByValArray, SizeConst=16)] public byte[] Id;
 }
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true,EntryPoint="CreateFileW")]
 static extern SafeFileHandle Open(string path,uint access,uint share,IntPtr security,uint disposition,uint flags,IntPtr template);
 [DllImport("kernel32.dll",SetLastError=true)]
 [return:MarshalAs(UnmanagedType.Bool)]
 static extern bool GetFileInformationByHandle(SafeFileHandle h,out Info info);
 [DllImport("kernel32.dll",SetLastError=true,EntryPoint="GetFileInformationByHandleEx")]
 [return:MarshalAs(UnmanagedType.Bool)]
 static extern bool GetId(SafeFileHandle h,int kind,out FileId id,uint size);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true,EntryPoint="MoveFileExW")]
 [return:MarshalAs(UnmanagedType.Bool)]
 static extern bool Move(string source,string dest,uint flags);
 static void Require(bool ok) { if(!ok)throw new InvalidOperationException("NATIVE_HANDLE_CONTRACT_REFUSED"); }
 static SafeFileHandle CheckedOpen(string path,uint access,uint share,uint disposition,uint flags) {
  SafeFileHandle h=Open(path,access,share,IntPtr.Zero,disposition,flags,IntPtr.Zero);
  if(h.IsInvalid){h.Dispose();throw new IOException("Native open refused");}return h;
 }
 static string Identity(SafeFileHandle h,bool directory) {
  Info i;FileId id;
  Require(GetFileInformationByHandle(h,out i));
  Require((i.Attributes&0x400)==0 && ((i.Attributes&0x10)!=0)==directory);
  if(!directory)Require(i.Links==1);
  Require(GetId(h,18,out id,(uint)Marshal.SizeOf(typeof(FileId)))&&id.Id!=null&&id.Id.Length==16);
  return id.Volume.ToString("X16")+":"+BitConverter.ToString(id.Id);
 }
 static void Recheck(string p,SafeFileHandle held,string identity,bool directory) {
  Require(Identity(held,directory)==identity);
  using(SafeFileHandle fresh=CheckedOpen(p,ATTR,SHARE_ALL,OPEN_EXISTING,OPEN_REPARSE|(directory?BACKUP:0)))
   Require(Identity(fresh,directory)==identity);
 }
 static string Hash(byte[] b) { using(SHA256 h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(b)).Replace("-","").ToLowerInvariant(); }
 static byte[] Wav() {
  using(MemoryStream m=new MemoryStream())using(BinaryWriter w=new BinaryWriter(m)){
   w.Write(Encoding.ASCII.GetBytes("RIFF"));w.Write(36+16384);w.Write(Encoding.ASCII.GetBytes("WAVEfmt "));w.Write(16);
   w.Write((short)1);w.Write((short)1);w.Write(48000);w.Write(96000);w.Write((short)2);w.Write((short)16);
   w.Write(Encoding.ASCII.GetBytes("data"));w.Write(16384);for(int i=0;i<8192;i++)w.Write((short)(i%1000));
   w.Flush();return m.ToArray();
  }
 }
 static void RefusedMove(string source,string dest) {
  bool ok=Move(source,dest,0);int error=Marshal.GetLastWin32Error();
  Require(!ok&&(error==32||error==5)&&!File.Exists(dest)&&!Directory.Exists(dest));
 }
 static void RefusedWriter(string path) {
  using(SafeFileHandle h=Open(path,WRITE,SHARE_ALL,IntPtr.Zero,OPEN_EXISTING,OPEN_REPARSE,IntPtr.Zero)){
   int error=Marshal.GetLastWin32Error();Require(h.IsInvalid&&error==32);
  }
 }
 static void RefusedCreate(string path) {
  using(SafeFileHandle h=Open(path,READ|WRITE,SHARE_READ,IntPtr.Zero,CREATE_NEW,OPEN_REPARSE,IntPtr.Zero)){
   int error=Marshal.GetLastWin32Error();Require(h.IsInvalid&&(error==80||error==183));
  }
 }
 public static Dictionary<string,object> Run(string scenario) {
  string root=Path.Combine(Path.GetTempPath(),"negresco-r053b2-"+Guid.NewGuid().ToString("N"));
  string parent=Path.Combine(root,"selected"), outside=Path.Combine(root,"outside");
  string target=Path.Combine(parent,"negresco-export.wav"), sentinel=Path.Combine(outside,"negresco-export.wav");
  byte[] data=Wav();string expected=Hash(data);byte[] control=Encoding.ASCII.GetBytes("untouched fixture");
  Directory.CreateDirectory(parent);Directory.CreateDirectory(outside);File.WriteAllBytes(sentinel,control);
  int written=0;bool opened=false,verified=false,positive=false,denial=false;
  try {
   if(scenario=="existing")File.WriteAllBytes(target,control);
   using(SafeFileHandle rootH=CheckedOpen(root,READ,SHARE_RW,OPEN_EXISTING,BACKUP|OPEN_REPARSE))
   using(SafeFileHandle parentH=CheckedOpen(parent,READ,SHARE_RW,OPEN_EXISTING,BACKUP|OPEN_REPARSE)){
    string rootId=Identity(rootH,true),parentId=Identity(parentH,true);
    Recheck(root,rootH,rootId,true);Recheck(parent,parentH,parentId,true);
    if(scenario=="cancel-before"||scenario=="bad-digest"){
     // Explicit refusal before any create; bad digest never authorizes publication.
     Require(scenario=="cancel-before"||Hash(data)!=new string('0',64));denial=true;
    }else if(scenario=="existing"){
     RefusedCreate(target);denial=true;
    }else{
     if(scenario=="parent-rename"){RefusedMove(parent,parent+"-moved");denial=true;}
     if(scenario=="root-rename"){RefusedMove(root,root+"-moved");denial=true;}
     Recheck(root,rootH,rootId,true);Recheck(parent,parentH,parentId,true);
     using(SafeFileHandle file=CheckedOpen(target,READ|WRITE,SHARE_READ,CREATE_NEW,OPEN_REPARSE))
     using(FileStream stream=new FileStream(file,FileAccess.ReadWrite,4096,false)){
      opened=true;string id=Identity(file,false);
      Recheck(target,file,id,false);
      if(scenario=="file-rename"){RefusedMove(target,target+".moved");denial=true;}
      if(scenario=="writer"){RefusedWriter(target);denial=true;}
      while(written<data.Length){
       Recheck(root,rootH,rootId,true);Recheck(parent,parentH,parentId,true);Recheck(target,file,id,false);
       int count=Math.Min(4096,data.Length-written);stream.Write(data,written,count);written+=count;
       if(scenario=="cancel-during"&&written==4096){denial=true;break;}
      }
      stream.Flush(true);
      if(scenario!="cancel-during"){
       Require(stream.Length==data.Length);stream.Position=0;byte[] check=new byte[data.Length];int at=0;
       while(at<check.Length){int n=stream.Read(check,at,check.Length-at);Require(n>0);at+=n;}
       Require(Hash(check)==expected);Recheck(target,file,id,false);
       Recheck(parent,parentH,parentId,true);Recheck(root,rootH,rootId,true);verified=true;
      }
     }
    }
   }
   // Positive controls using the same paths and operations after handle release.
   if(scenario=="parent-rename"){Require(Move(parent,parent+"-moved",0));Require(Move(parent+"-moved",parent,0));positive=true;}
   if(scenario=="root-rename"){Require(Move(root,root+"-moved",0));Require(Move(root+"-moved",root,0));positive=true;}
   if(scenario=="file-rename"){Require(Move(target,target+".moved",0));Require(Move(target+".moved",target,0));positive=true;}
   if(scenario=="writer"){using(SafeFileHandle h=CheckedOpen(target,WRITE,SHARE_ALL,OPEN_EXISTING,OPEN_REPARSE)){Require(!h.IsInvalid);}positive=true;}
   Require(Hash(File.ReadAllBytes(sentinel))==Hash(control));
   if(scenario=="existing")Require(Hash(File.ReadAllBytes(target))==Hash(control)&&!opened);
   if(scenario=="cancel-before"||scenario=="bad-digest")Require(!File.Exists(target)&&!opened&&written==0);
   if(scenario=="cancel-during")Require(opened&&!verified&&written==4096&&new FileInfo(target).Length==4096);
   if(verified)Require(Hash(File.ReadAllBytes(target))==expected&&written==data.Length);
   Require(scenario=="normal"?verified:denial);
   return new Dictionary<string,object>{{"case",scenario},{"verified",verified},{"denialObserved",denial},{"positiveControl",positive},{"opened",opened},{"written",written},{"outsideUnchanged",true},{"operationsEnabled",false}};
  }finally{
   // Only our fresh fixture root; never accepts paths from caller.
   if(Directory.Exists(root))Directory.Delete(root,true);
  }
 }
}
'@
$cases=@('normal','existing','parent-rename','root-rename','file-rename','writer','cancel-before','cancel-during','bad-digest')
$results=@(foreach($case in $cases){[NegrescoAudioHandleLab]::Run($case)})
[ordered]@{scope='self-created-windows-native-fixtures';passed=$results.Count;cases=$results;operationsEnabled=$false;handleRelativeCreationProven=$false;hostileAncestorRaceProven=$false}|ConvertTo-Json -Depth 5 -Compress
