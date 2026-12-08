# F4.09A.2 read-only WFP Security event correlation; original gate unchanged.
$ErrorActionPreference='Stop'
$stage='admission'
$root=$null
try{
 if($args.Count -ne 0 -or [Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT){throw 'refused'}
 $root=[IO.Path]::Combine([IO.Path]::GetTempPath(),'NegrescoWfpNet-'+[Guid]::NewGuid().ToString('N'))
 [IO.Directory]::CreateDirectory($root)|Out-Null
 $helper=[IO.Path]::Combine($root,'NegrescoWfpNetWorker.exe')
 $stage='helper-compile'
 Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class NegrescoNetWorker {
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool WriteFile(IntPtr h,byte[] b,uint n,out uint written,IntPtr overlapped);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
 [DllImport("ws2_32.dll",ExactSpelling=true)] static extern int WSAStartup(ushort version,IntPtr data);
 [DllImport("ws2_32.dll",ExactSpelling=true)] static extern int WSACleanup();
 [DllImport("ws2_32.dll",ExactSpelling=true)] static extern int WSAGetLastError();
 [DllImport("ws2_32.dll",ExactSpelling=true)] static extern IntPtr socket(int af,int type,int protocol);
 [DllImport("ws2_32.dll",ExactSpelling=true)] static extern int connect(IntPtr s,byte[] name,int namelen);
 [DllImport("ws2_32.dll",ExactSpelling=true)] static extern int send(IntPtr s,byte[] buf,int len,int flags);
 [DllImport("ws2_32.dll",ExactSpelling=true)] static extern int closesocket(IntPtr s);
 [DllImport("ws2_32.dll",ExactSpelling=true)] static extern int setsockopt(IntPtr s,int level,int option,ref int value,int len);
 static bool Mark(IntPtr h,byte marker){
  uint written;return WriteFile(h,new byte[]{marker},1,out written,IntPtr.Zero)&&written==1;
 }
 public static int Main(string[] args){
  int port;
  if(args.Length!=2||!int.TryParse(args[0],out port)||port<1||port>65535||!Environment.Is64BitProcess)return 79;
  long handle;if(!long.TryParse(args[1],out handle)||handle<=0)return 87;
  IntPtr f=new IntPtr(handle),data=IntPtr.Zero,s=new IntPtr(-1);
  bool started=false;
  try{
   if(!Mark(f,83))return 87;
   // WSADATA fits within this bounded allocation for Windows x64.
   data=Marshal.AllocHGlobal(512);
   int result=WSAStartup(0x0202,data);
   if(result!=0)return 88; // initialization failure, not connect denial
   started=true;
   if(Marshal.ReadInt16(data)!=0x0202)return 88;
   s=socket(2,1,6);
   if(s==new IntPtr(-1)){
    int error=WSAGetLastError();
    if(error!=10013)return 84;
    return Mark(f,88)?86:87;
   }
   if(!Mark(f,75))return 87;
   // sockaddr_in: AF_INET little-endian, network-order port, 127.0.0.1 only.
   byte[] address=new byte[16];
   address[0]=2;address[2]=(byte)(port>>8);address[3]=(byte)(port&255);
   address[4]=127;address[7]=1;
   if(!Mark(f,67))return 87;
   int connected=connect(s,address,address.Length);
   if(connected==-1){
    int error=WSAGetLastError();
    if(error==10013)return Mark(f,68)?81:87;
    if(error==10060)return Mark(f,84)?83:87;
    return 82;
   }
   if(connected!=0)return 82;
   if(!Mark(f,82))return 87;
   int timeout=2000;
   if(setsockopt(s,0xffff,0x1005,ref timeout,4)!=0)return 79;
   byte[] payload=new byte[]{70,73,88};
   if(send(s,payload,payload.Length,0)!=payload.Length)return 79;
   return Mark(f,70)?77:87;
  }finally{
   if(s!=new IntPtr(-1))closesocket(s);
   if(started)WSACleanup();
   if(data!=IntPtr.Zero)Marshal.FreeHGlobal(data);
   CloseHandle(f);
  }
 }
}
'@ -OutputAssembly $helper -OutputType WindowsApplication -ErrorAction Stop
 $stage='broker-compile'
 Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Net;
using System.Net.Sockets;
using System.IO;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Runtime.InteropServices;
public static class NegrescoAppContainerFixture{
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct Startup{
  public uint cb;public string reserved,desktop,title;
  public uint x,y,xSize,ySize,xCount,yCount,fill,flags;
  public ushort showWindow,reserved2Length;
  public IntPtr reserved2,stdIn,stdOut,stdErr;
 }
 [StructLayout(LayoutKind.Sequential)] struct StartupEx{public Startup startup;public IntPtr attributes;}
 [StructLayout(LayoutKind.Sequential)] struct Proc{public IntPtr process,thread;public uint pid,tid;}
 [StructLayout(LayoutKind.Sequential)] struct Caps{public IntPtr sid,capabilities;public uint count,reserved;}
 [StructLayout(LayoutKind.Sequential)] struct SecurityAttributes{public uint length;public IntPtr descriptor;[MarshalAs(UnmanagedType.Bool)]public bool inherit;}
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool CreatePipe(out IntPtr read,out IntPtr write,ref SecurityAttributes sa,uint size);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool SetHandleInformation(IntPtr h,uint mask,uint flags);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool PeekNamedPipe(IntPtr h,IntPtr buffer,uint size,IntPtr read,out uint available,IntPtr left);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool ReadFile(IntPtr h,byte[] b,uint n,out uint read,IntPtr overlapped);
 [DllImport("userenv.dll",CharSet=CharSet.Unicode)] static extern int CreateAppContainerProfile(string name,string display,string description,IntPtr caps,uint count,out IntPtr sid);
 [DllImport("userenv.dll",CharSet=CharSet.Unicode)] static extern int DeleteAppContainerProfile(string name);
 [DllImport("advapi32.dll")] static extern IntPtr FreeSid(IntPtr sid);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool InitializeProcThreadAttributeList(IntPtr list,int count,uint flags,ref IntPtr size);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool UpdateProcThreadAttribute(IntPtr list,uint flags,IntPtr attribute,IntPtr value,IntPtr size,IntPtr previous,IntPtr returned);
 [DllImport("kernel32.dll")] static extern void DeleteProcThreadAttributeList(IntPtr list);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true,EntryPoint="CreateProcessW")] static extern bool CreateProcess(string app,StringBuilder command,IntPtr pa,IntPtr ta,bool inherit,uint flags,IntPtr env,string cwd,ref StartupEx startup,out Proc proc);
 [DllImport("kernel32.dll",SetLastError=true)] static extern uint ResumeThread(IntPtr thread);
 [DllImport("kernel32.dll",SetLastError=true)] static extern uint WaitForSingleObject(IntPtr handle,uint ms);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool GetExitCodeProcess(IntPtr handle,out uint code);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool TerminateProcess(IntPtr handle,uint code);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
 [DllImport("kernel32.dll")] static extern uint SetErrorMode(uint mode);
 [DllImport("advapi32.dll",SetLastError=true)] static extern bool OpenProcessToken(IntPtr process,uint access,out IntPtr token);
 [DllImport("advapi32.dll",SetLastError=true)] static extern bool GetTokenInformation(IntPtr token,int kind,IntPtr buffer,uint size,out uint used);
 [DllImport("advapi32.dll")] static extern bool EqualSid(IntPtr a,IntPtr b);
 [StructLayout(LayoutKind.Sequential)] struct AuditInfo{public Guid Subcategory;public uint Flags;public Guid Category;}
 [DllImport("advapi32.dll",SetLastError=true)]
 [return:MarshalAs(UnmanagedType.U1)]
 static extern bool AuditComputeEffectivePolicyByToken(IntPtr token,[In] Guid[] subcategories,uint count,out IntPtr policy);
 [DllImport("advapi32.dll")] static extern void AuditFree(IntPtr p);
 // No privilege adjustment, no per-user SID enumeration, no raw token or flags exported.
 static string EffectivePolicy(IntPtr token){
  IntPtr data=IntPtr.Zero;
  try{
   Guid sub=new Guid("0CCE9226-69AE-11D9-BED3-505054503030");
   if(!AuditComputeEffectivePolicyByToken(token,new Guid[]{sub},1,out data)){
    int error=Marshal.GetLastWin32Error();
    return error==2?"no-per-user-policy":error==5||error==1314?"access-denied":"unavailable";
   }
   if(data==IntPtr.Zero)return "unavailable";
   AuditInfo info=(AuditInfo)Marshal.PtrToStructure(data,typeof(AuditInfo));
   if(info.Subcategory!=sub)return "unavailable";
   // These labels describe the returned mask only, not effective event delivery.
   switch(info.Flags){
    case 0:return "zero-mask";
    case 1:return "success-mask";
    case 2:return "failure-mask";
    case 3:return "success-and-failure-mask";
    case 4:return "none-mask";
    default:return "unknown-mask";
   }
  }catch{return "unavailable";}
  finally{if(data!=IntPtr.Zero)AuditFree(data);}
 }
 // Read-only, x64 ABI. Restrict enumeration to the disposable worker AppId
 // and each verified trial interval. Do not dereference or export event records.
 [StructLayout(LayoutKind.Sequential)] struct ConditionValue{public uint Type;public IntPtr Blob;}
 [StructLayout(LayoutKind.Sequential)] struct EventCondition{public Guid Field;public uint Match;public ConditionValue Value;}
 [StructLayout(LayoutKind.Sequential)] struct EventTemplate{public uint StartLow,StartHigh,EndLow,EndHigh,Count;public IntPtr Conditions;}
 [DllImport("fwpuclnt.dll",ExactSpelling=true,CharSet=CharSet.Unicode)]
 static extern uint FwpmEngineOpen0(string server,uint authn,IntPtr identity,IntPtr session,out IntPtr engine);
 [DllImport("fwpuclnt.dll",ExactSpelling=true,CharSet=CharSet.Unicode)]
 static extern uint FwpmGetAppIdFromFileName0(string file,out IntPtr blob);
 [DllImport("fwpuclnt.dll",ExactSpelling=true)]
 static extern uint FwpmNetEventCreateEnumHandle0(IntPtr engine,ref EventTemplate template,out IntPtr enumeration);
 [DllImport("fwpuclnt.dll",ExactSpelling=true)]
 static extern uint FwpmNetEventEnum0(IntPtr engine,IntPtr enumeration,uint requested,out IntPtr entries,out uint count);
 [DllImport("fwpuclnt.dll",ExactSpelling=true)]
 static extern uint FwpmNetEventDestroyEnumHandle0(IntPtr engine,IntPtr enumeration);
 [DllImport("fwpuclnt.dll",ExactSpelling=true)]
 static extern uint FwpmEngineClose0(IntPtr engine);
 [DllImport("fwpuclnt.dll",ExactSpelling=true)]
 static extern void FwpmFreeMemory0(ref IntPtr pointer);
 public sealed class EngineSample{public string State;public int? Count;}
 static EngineSample Sample(string state,int? count){return new EngineSample{State=state,Count=count};}
 static EngineSample QueryError(uint status){
  return Sample(status==5?"access-denied":status==0x80320013u?"collection-disabled":"unavailable",null);
 }
 public static EngineSample ObserveEngine(string exe,TrialIdentity trial){
  if(!Environment.Is64BitProcess||Marshal.SizeOf(typeof(EventTemplate))!=32||Marshal.SizeOf(typeof(EventCondition))!=40||
    Marshal.OffsetOf(typeof(EventTemplate),"Conditions").ToInt32()!=24||Marshal.OffsetOf(typeof(EventCondition),"Value").ToInt32()!=24||
    Marshal.OffsetOf(typeof(ConditionValue),"Blob").ToInt32()!=8)return Sample("unavailable",null);
  if(trial==null||trial.Pid==0||trial.EndUtc<trial.StartUtc||(trial.EndUtc-trial.StartUtc).TotalSeconds>30||
    !File.Exists(exe)||Path.GetFileName(exe)!="NegrescoWfpNetWorker.exe")throw new InvalidOperationException("invalid fixture interval");
  IntPtr engine=IntPtr.Zero,blob=IntPtr.Zero,condition=IntPtr.Zero,enumeration=IntPtr.Zero,entries=IntPtr.Zero;
  try{
   uint status=FwpmEngineOpen0(null,10,IntPtr.Zero,IntPtr.Zero,out engine);
   if(status!=0)return QueryError(status);
   if(engine==IntPtr.Zero)return Sample("unavailable",null);
   status=FwpmGetAppIdFromFileName0(exe,out blob);
   if(status!=0)return QueryError(status);
   if(blob==IntPtr.Zero)return Sample("unavailable",null);
   EventCondition c=new EventCondition{Field=new Guid("d78e1e87-8644-4ea5-9437-d809ecefc971"),Match=0,
    Value=new ConditionValue{Type=12,Blob=blob}};
   condition=Marshal.AllocHGlobal(Marshal.SizeOf(typeof(EventCondition)));Marshal.StructureToPtr(c,condition,false);
   ulong start=(ulong)trial.StartUtc.ToFileTimeUtc(),end=(ulong)trial.EndUtc.ToFileTimeUtc();
   EventTemplate template=new EventTemplate{StartLow=(uint)start,StartHigh=(uint)(start>>32),EndLow=(uint)end,EndHigh=(uint)(end>>32),Count=1,Conditions=condition};
   status=FwpmNetEventCreateEnumHandle0(engine,ref template,out enumeration);
   if(status!=0)return QueryError(status);
   if(enumeration==IntPtr.Zero)return Sample("unavailable",null);
   uint count;
   status=FwpmNetEventEnum0(engine,enumeration,33,out entries,out count);
   if(status!=0)return QueryError(status);
   if(count>33||(count>0&&entries==IntPtr.Zero))return Sample("unavailable",null);
   return count==33?Sample("query-limit",null):Sample(count==0?"no-events":"events-present",(int)count);
  }catch{return Sample("unavailable",null);}
  finally{
   bool clean=true;
   try{if(entries!=IntPtr.Zero)FwpmFreeMemory0(ref entries);}
   finally{
    try{if(enumeration!=IntPtr.Zero&&FwpmNetEventDestroyEnumHandle0(engine,enumeration)!=0)clean=false;}
    finally{
     try{if(condition!=IntPtr.Zero)Marshal.FreeHGlobal(condition);if(blob!=IntPtr.Zero)FwpmFreeMemory0(ref blob);}
     finally{if(engine!=IntPtr.Zero&&FwpmEngineClose0(engine)!=0)clean=false;}
    }
   }
   if(!clean)throw new InvalidOperationException("engine cleanup refused");
  }
 }
 public static string Stage="setup";public static int Code=0;
 public static uint RestrictedPid=0;public static int RestrictedPort=0;
 public sealed class TrialIdentity{
  public uint Pid;public int Port;public DateTime StartUtc,EndUtc;public string EffectiveAuditMask;
 }
 public static TrialIdentity BeforeIdentity,RestrictedIdentity,AfterIdentity;
 public static uint RestrictedOutcome=0;public static string RestrictedProgress="";
 public static bool BeforeControlPassed=false,AfterControlPassed=false,RestrictedListenerUnreached=false;
 public static DateTime RestrictedStartUtc=DateTime.MinValue;
 public static DateTime RestrictedEndUtc=DateTime.MinValue;
 static void Need(bool b,string stage){if(!b){Stage=stage;Code=Marshal.GetLastWin32Error();throw new Exception("fixture refused");}}
 static string Token(IntPtr process,IntPtr sid){
  IntPtr token;Need(OpenProcessToken(process,8,out token),"open-token");
  IntPtr data=Marshal.AllocHGlobal(4096);
  try{
   uint used;Need(GetTokenInformation(token,29,data,4096,out used),"appcontainer-token");
   Need(Marshal.ReadInt32(data)==(sid==IntPtr.Zero?0:1),"token-kind");
   if(sid!=IntPtr.Zero){
    Need(GetTokenInformation(token,30,data,4096,out used),"token-capabilities");
    Need(Marshal.ReadInt32(data)==0,"nonempty-capabilities");
    Need(GetTokenInformation(token,31,data,4096,out used),"token-sid");
    Need(EqualSid(Marshal.ReadIntPtr(data),sid),"token-sid-mismatch");
   }
   return EffectivePolicy(token);
  }finally{Marshal.FreeHGlobal(data);CloseHandle(token);}
 }
 static uint Trial(string exe,IntPtr sid,TcpListener listener,string phase){
  IntPtr list=IntPtr.Zero,cap=IntPtr.Zero,reader=IntPtr.Zero,writer=IntPtr.Zero,handleList=IntPtr.Zero;bool initialized=false;
  Proc p=new Proc();
  try{
   StartupEx start=new StartupEx();start.startup.cb=(uint)Marshal.SizeOf(typeof(StartupEx));
   uint flags=4|0x00080000;
   SecurityAttributes sa=new SecurityAttributes();sa.length=(uint)Marshal.SizeOf(typeof(SecurityAttributes));sa.inherit=true;
   Need(CreatePipe(out reader,out writer,ref sa,4096),"pipe-create");
   Need(SetHandleInformation(reader,1,0),"pipe-reader-not-inheritable");
   int attributes=sid==IntPtr.Zero?1:2;
   {
    IntPtr size=IntPtr.Zero;InitializeProcThreadAttributeList(IntPtr.Zero,attributes,0,ref size);
    Need(size.ToInt64()>0&&size.ToInt64()<65536,"attribute-size");
    list=Marshal.AllocHGlobal(size);Need(InitializeProcThreadAttributeList(list,attributes,0,ref size),"attribute-init");initialized=true;
    handleList=Marshal.AllocHGlobal(IntPtr.Size);Marshal.WriteIntPtr(handleList,writer);
    Need(UpdateProcThreadAttribute(list,0,new IntPtr(0x00020002),handleList,new IntPtr(IntPtr.Size),IntPtr.Zero,IntPtr.Zero),"pipe-handle-list");
    if(sid!=IntPtr.Zero){
    Caps c=new Caps();c.sid=sid;int capBytes=Marshal.SizeOf(typeof(Caps));cap=Marshal.AllocHGlobal(capBytes);
    Marshal.StructureToPtr(c,cap,false);
    Need(UpdateProcThreadAttribute(list,0,new IntPtr(0x00020009),cap,new IntPtr(capBytes),IntPtr.Zero,IntPtr.Zero),"security-capabilities");
    }
    start.attributes=list;
   }
   int port=((IPEndPoint)listener.LocalEndpoint).Port;
   uint previousMode=SetErrorMode(0x8003);
   try{Need(CreateProcess(exe,new StringBuilder("\""+exe+"\" "+port+" "+writer.ToInt64()),IntPtr.Zero,IntPtr.Zero,true,flags,IntPtr.Zero,Environment.SystemDirectory,ref start,out p),phase+"-create");}
   finally{SetErrorMode(previousMode);}
   Need(CloseHandle(writer),"pipe-parent-writer-close");writer=IntPtr.Zero;
   string effectiveAuditMask=Token(p.process,sid);
   TrialIdentity trial=new TrialIdentity();trial.EffectiveAuditMask=effectiveAuditMask;
   trial.Pid=p.pid;trial.Port=port;trial.StartUtc=DateTime.UtcNow;
   if(phase=="before")BeforeIdentity=trial;
   else if(phase=="restricted")RestrictedIdentity=trial;
   else if(phase=="after")AfterIdentity=trial;
   else Need(false,"phase");
   if(sid!=IntPtr.Zero){RestrictedPid=p.pid;RestrictedPort=port;RestrictedStartUtc=trial.StartUtc;}
   Need(ResumeThread(p.thread)==1,"resume");
   uint wait=WaitForSingleObject(p.process,18000);
   trial.EndUtc=DateTime.UtcNow;
   if(sid!=IntPtr.Zero)RestrictedEndUtc=trial.EndUtc;
   uint code;
   if(wait==258&&sid!=IntPtr.Zero){
    Need(TerminateProcess(p.process,85),"restricted-watchdog-terminate");
    Need(WaitForSingleObject(p.process,5000)==0,"restricted-watchdog-exit");
    Need(GetExitCodeProcess(p.process,out code)&&code==85,"restricted-watchdog-code");
   }else{Need(wait==0,phase+"-wait-"+wait);Need(GetExitCodeProcess(p.process,out code),"exit");}
   uint available;
   bool peek=PeekNamedPipe(reader,IntPtr.Zero,0,IntPtr.Zero,out available,IntPtr.Zero);
   if(!peek){Need(Marshal.GetLastWin32Error()==109,"pipe-peek");available=0;}
   Need(available<=5,"marker-size");
   byte[] bytes=new byte[(int)available];
   if(available>0){uint read;Need(ReadFile(reader,bytes,available,out read,IntPtr.Zero)&&read==available,"marker-read");}
   uint remaining;
   bool end=PeekNamedPipe(reader,IntPtr.Zero,0,IntPtr.Zero,out remaining,IntPtr.Zero);
   Need(!end&&Marshal.GetLastWin32Error()==109,"pipe-not-closed");
   string progress=Encoding.ASCII.GetString(bytes);
   if(sid!=IntPtr.Zero){
    // Restricted success is always a failure, even if a marker is inconsistent.
    Need(code==81||code==83||code==85||code==86||code==87,phase+"-exit-"+code);
    bool prefix=progress==""||progress=="S"||progress=="SK"||progress=="SKC"||progress=="SX"||progress=="SKCD"||progress=="SKCT";
    Need(prefix,"restricted-marker");
    Need(code==81?progress=="SKCD":code==83?progress=="SKCT":code==86?progress=="SX":true,"marker-exit-mismatch");
    RestrictedProgress=progress;
    Need(!listener.Server.Poll(250000,SelectMode.SelectRead),"unexpected-connection");
    RestrictedListenerUnreached=true;
   }else{
    Need(code==77,phase+"-exit-"+code);Need(progress=="SKCRF","control-progress");
    Need(listener.Server.Poll(2000000,SelectMode.SelectRead),"control-connection");
    using(var client=listener.AcceptTcpClient()){
     client.ReceiveTimeout=2000;
     var stream=client.GetStream();
     Need(stream.ReadByte()==70&&stream.ReadByte()==73&&stream.ReadByte()==88&&stream.ReadByte()==-1,"control-marker");
    }
   }
   return code;
  }finally{
   if(p.process!=IntPtr.Zero){
    if(WaitForSingleObject(p.process,0)==258){TerminateProcess(p.process,3);WaitForSingleObject(p.process,5000);}
    CloseHandle(p.process);
   }
   if(p.thread!=IntPtr.Zero)CloseHandle(p.thread);
   if(initialized)DeleteProcThreadAttributeList(list);
   if(list!=IntPtr.Zero)Marshal.FreeHGlobal(list);
   if(cap!=IntPtr.Zero)Marshal.FreeHGlobal(cap);
   if(handleList!=IntPtr.Zero)Marshal.FreeHGlobal(handleList);
   if(reader!=IntPtr.Zero)CloseHandle(reader);
   if(writer!=IntPtr.Zero)CloseHandle(writer);
  }
 }
 public static void Run(string exe){
  Need(Environment.Is64BitProcess,"architecture");
  string name="NegrescoNet"+Guid.NewGuid().ToString("N");
  IntPtr sid=IntPtr.Zero;bool created=false;
  TcpListener listener=new TcpListener(IPAddress.Loopback,0);
  try{
   int hr=CreateAppContainerProfile(name,name,"Disposable Negresco network fixture",IntPtr.Zero,0,out sid);
   Need(hr==0&&sid!=IntPtr.Zero,"profile-create-"+unchecked((uint)hr));created=true;
   var identity=new SecurityIdentifier(sid);
   // Grant only this disposable directory and executable to the new profile.
   string dir=Path.GetDirectoryName(exe);
   var ds=Directory.GetAccessControl(dir);ds.AddAccessRule(new FileSystemAccessRule(identity,FileSystemRights.ReadAndExecute,AccessControlType.Allow));Directory.SetAccessControl(dir,ds);
   var fs=File.GetAccessControl(exe);fs.AddAccessRule(new FileSystemAccessRule(identity,FileSystemRights.ReadAndExecute,AccessControlType.Allow));File.SetAccessControl(exe,fs);
   listener.Start(2);
   Trial(exe,IntPtr.Zero,listener,"before");BeforeControlPassed=true;
   uint restricted=Trial(exe,sid,listener,"restricted");
   Trial(exe,IntPtr.Zero,listener,"after");AfterControlPassed=true;
   // Diagnostic only; explicit refusal is distinguished from both timeout outcomes.
   RestrictedOutcome=restricted;
  }finally{
   listener.Stop();
   if(sid!=IntPtr.Zero)FreeSid(sid);
   if(created){int hr=DeleteAppContainerProfile(name);Need(hr==0,"profile-delete-"+unchecked((uint)hr));}
  }
 }
}
'@ -ErrorAction Stop
 $stage='native'
 [NegrescoAppContainerFixture]::Run($helper)
 $stage='audit-query'
 # Read existing Security audit records only. No enabling audit, tracing or firewall edits.
 function ObserveWfp($trial,[string]$suffix){
  $state='unavailable';$allowed=0;$blocked=0
  if($null -eq $trial -or $trial.Pid -le 0 -or $trial.Port -lt 1 -or $trial.Port -gt 65535 -or
     $trial.EndUtc -lt $trial.StartUtc -or ($trial.EndUtc-$trial.StartUtc).TotalSeconds -gt 30){throw 'invalid trial'}
  try{
   $from=$trial.StartUtc.ToString('yyyy-MM-ddTHH:mm:ss.fffZ',[Globalization.CultureInfo]::InvariantCulture)
   $to=$trial.EndUtc.ToString('yyyy-MM-ddTHH:mm:ss.fffZ',[Globalization.CultureInfo]::InvariantCulture)
   $pidText=$trial.Pid.ToString([Globalization.CultureInfo]::InvariantCulture)
   $portText=$trial.Port.ToString([Globalization.CultureInfo]::InvariantCulture)
   # Filter by destination, protocol and lifetime in the event service; correlate
   # decimal/hex ProcessID and randomized fixture path suffix in memory.
   $xpath="*[System[Provider[@Name='Microsoft-Windows-Security-Auditing'] and (EventID=5156 or EventID=5157) and TimeCreated[@SystemTime >= '$from' and @SystemTime <= '$to']]] and *[EventData[Data[@Name='DestPort']='$portText' and Data[@Name='DestAddress']='127.0.0.1' and Data[@Name='Protocol']='6']]"
   $events=@(Get-WinEvent -LogName Security -FilterXPath $xpath -MaxEvents 33 -ErrorAction Stop)
   try{
    if($events.Count -gt 32){$state='query-limit'}
    else{
     $state='no-matching-fixture'
     foreach($event in $events){
      $xml=[xml]$event.ToXml()
      $data=@{};$duplicate=$false
      foreach($node in $xml.Event.EventData.Data){
       $key=[string]$node.Name
       if($data.ContainsKey($key)){$duplicate=$true;break}
       $data[$key]=[string]$node.'#text'
      }
      if($duplicate){continue}
      $eventPid=[uint64]0
      $pidField=[string]$data['ProcessID']
      if($pidField -cmatch '\A0[xX][0-9a-fA-F]{1,8}\z'){
       $eventPid=[Convert]::ToUInt64($pidField.Substring(2),16)
      }elseif($pidField -cmatch '\A[0-9]{1,10}\z'){
       $eventPid=[Convert]::ToUInt64($pidField,10)
      }else{continue}
      if($eventPid -ne $trial.Pid -or $data['DestPort'] -cne $portText -or $data['DestAddress'] -cne '127.0.0.1' -or
         $data['Protocol'] -cne '6' -or $data['Direction'] -cne '%%14593' -or
         -not $data['Application'] -or -not $data['Application'].EndsWith($suffix,[StringComparison]::OrdinalIgnoreCase)){continue}
      $when=$event.TimeCreated.ToUniversalTime()
      if($when -lt $trial.StartUtc -or $when -gt $trial.EndUtc){continue}
      if($event.Id -eq 5156){$allowed++}
      elseif($event.Id -eq 5157){$blocked++}
     }
     if($allowed+$blocked -gt 0){$state='matched'}
    }
   }finally{foreach($event in $events){if($event){$event.Dispose()}}}
  }catch{
   $allowed=0;$blocked=0
   if($_.FullyQualifiedErrorId -like 'NoMatchingEventsFound*'){$state='no-events'}
   else{$state='unavailable'}
  }
  return [ordered]@{state=$state;allowed=$allowed;blocked=$blocked}
 }
 # Unique per-run suffix is intentionally not a full device-path attestation.
 $suffix='\'+[IO.Path]::GetFileName($root)+'\NegrescoWfpNetWorker.exe'
 Start-Sleep -Milliseconds 500
 $auditBefore=ObserveWfp ([NegrescoAppContainerFixture]::BeforeIdentity) $suffix
 $auditRestricted=ObserveWfp ([NegrescoAppContainerFixture]::RestrictedIdentity) $suffix
 $auditAfter=ObserveWfp ([NegrescoAppContainerFixture]::AfterIdentity) $suffix
 $stage='engine-enumeration'
 function ObserveEngineCount($trial){
  $sample=[NegrescoAppContainerFixture]::ObserveEngine($helper,$trial)
  return [ordered]@{state=$sample.State;count=$sample.Count}
 }
 $engineBefore=ObserveEngineCount ([NegrescoAppContainerFixture]::BeforeIdentity)
 $engineRestricted=ObserveEngineCount ([NegrescoAppContainerFixture]::RestrictedIdentity)
 $engineAfter=ObserveEngineCount ([NegrescoAppContainerFixture]::AfterIdentity)
 $stage='cleanup'
 [IO.Directory]::Delete($root,$true)
 $root=$null
 $outcome=switch ([NegrescoAppContainerFixture]::RestrictedOutcome){
  81 {'explicit-connect-wsaeacces'}
  83 {'socket-timeout'}
  85 {'watchdog-timeout'}
  86 {'explicit-socket-wsaeacces'}
  87 {'pipe-write-incomplete'}
  default {throw 'refused'}
 }
 $progress=switch -CaseSensitive ([NegrescoAppContainerFixture]::RestrictedProgress){
  '' {'none'}
  'S' {'startup'}
  'SK' {'socket-created'}
  'SKC' {'before-connect'}
  'SX' {'socket-denial-returned'}
  'SKCD' {'connect-denial-returned'}
  'SKCT' {'connect-timeout-returned'}
  default {throw 'refused'}
 }
 $report=[ordered]@{
  schema='NEGRESCO_WINDOWS_WFP_OBSERVATION_V3'
  engineEventEnumeration=[ordered]@{before=$engineBefore;restricted=$engineRestricted;after=$engineAfter;queryOnly=$true;appIdFilterRequested=$true;trialTimeBoundsRequested=$true;rawEventsExposed=$false;engineOptionsChanged=$false}
  effectiveTokenAudit=[ordered]@{before=[NegrescoAppContainerFixture]::BeforeIdentity.EffectiveAuditMask;restricted=[NegrescoAppContainerFixture]::RestrictedIdentity.EffectiveAuditMask;after=[NegrescoAppContainerFixture]::AfterIdentity.EffectiveAuditMask;queryOnly=$true;sampledVerifiedTrialTokens=$true;rawTokenDataExposed=$false;privilegesChanged=$false}
  scope='disposable-windows-appcontainer-network'
  outcome=$outcome;progress=$progress;directWinsockWorker=$true
  auditBefore=$auditBefore;auditRestricted=$auditRestricted;auditAfter=$auditAfter
  existingSecurityLogOnly=$true;eventIdentityMatchIncludesPathSuffix=$true;rawEventDataExposed=$false
  positiveBefore=$true;positiveAfter=$true;appContainerTokenVerified=$true;zeroCapabilitiesVerified=$true;profileSidVerified=$true
  restrictedListenerUnreached=$true;profileDeleteSucceeded=$true;temporaryFilesRemoved=$true
  explicitWriteHandleListConfigured=$true;readHandleNotInheritable=$true;pipeWriterClosedBeforeResume=$true
  firewallChanged=$false;auditPolicyChanged=$false;originalGateWaived=$false
  allNetworkDeniedVerified=$false;operationsEnabled=$false;realReadsPerformed=$false
 }
 [Console]::Out.WriteLine(($report|ConvertTo-Json -Compress))
 exit 0
}catch{
 $detail=$stage
 if($stage -eq 'native'){$detail=$stage+':'+[NegrescoAppContainerFixture]::Stage+':'+[NegrescoAppContainerFixture]::Code}
 if($stage -like '*compile'){
  $ids=@([regex]::Matches(($_|Out-String),'CS[0-9]{4}')|ForEach-Object {$_.Value}|Select-Object -Unique -First 4)
  if($ids.Count -gt 0){$detail=$stage+':'+($ids -join ':')}
 }
 if($detail -cnotmatch '\A[a-zA-Z0-9:-]{1,120}\z'){$detail='unknown'}
 [Console]::Error.WriteLine('NEGRESCO_WINDOWS_WFP_OBSERVATION_REFUSED:'+$detail)
 exit 3
}finally{
 if($root -and [IO.Directory]::Exists($root)){
  try{[IO.Directory]::Delete($root,$true)}catch{[Console]::Error.WriteLine('NEGRESCO_WINDOWS_WFP_OBSERVATION_CLEANUP_REFUSED')}
 }
}
