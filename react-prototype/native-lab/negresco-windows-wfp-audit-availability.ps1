# F4.09A.3: query only. Never enable privileges or modify policy.
$ErrorActionPreference='Stop'
try{
 if($args.Count -ne 0 -or [Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT){throw 'refused'}
 Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class NegrescoAuditAvailability {
 [StructLayout(LayoutKind.Sequential)] struct AuditInfo {
  public Guid Subcategory;public uint Flags;public Guid Category;
 }
 [DllImport("advapi32.dll",SetLastError=true)]
 [return:MarshalAs(UnmanagedType.U1)]
 static extern bool AuditQuerySystemPolicy([In] Guid[] subcategories,uint count,out IntPtr policy);
 [DllImport("advapi32.dll")] static extern void AuditFree(IntPtr p);
 // Windows SDK: local engine, RPC_C_AUTHN_WINNT, FWPM_ENGINE_COLLECT_NET_EVENTS.
 [DllImport("fwpuclnt.dll",ExactSpelling=true,CharSet=CharSet.Unicode)]
 static extern uint FwpmEngineOpen0(string server,uint authn,IntPtr identity,IntPtr session,out IntPtr engine);
 [DllImport("fwpuclnt.dll",ExactSpelling=true)]
 static extern uint FwpmEngineGetOption0(IntPtr engine,uint option,out IntPtr value);
 [DllImport("fwpuclnt.dll",ExactSpelling=true)]
 static extern void FwpmFreeMemory0(ref IntPtr value);
 [DllImport("fwpuclnt.dll",ExactSpelling=true)]
 static extern uint FwpmEngineClose0(IntPtr engine);
 // x64 FWP_VALUE0: 32-bit type, padding, pointer-aligned union.
 static string CollectionValue(uint type,uint value){
  if(type!=3)return "unexpected-type"; // FWP_UINT32
  return value==0?"disabled":value==1?"enabled":"unexpected-value";
 }
 public static bool CollectionSelfTest(){
  return CollectionValue(3,0)=="disabled"&&CollectionValue(3,1)=="enabled"&&
    CollectionValue(3,2)=="unexpected-value"&&CollectionValue(3,uint.MaxValue)=="unexpected-value"&&
    CollectionValue(2,1)=="unexpected-type";
 }
 public static string QueryCollection(){
  if(!Environment.Is64BitProcess)return "unavailable";
  IntPtr engine=IntPtr.Zero,value=IntPtr.Zero;
  try{
   uint status=FwpmEngineOpen0(null,10,IntPtr.Zero,IntPtr.Zero,out engine);
   if(status!=0)return status==5?"access-denied":"unavailable";
   if(engine==IntPtr.Zero)return "unavailable";
   status=FwpmEngineGetOption0(engine,0,out value);
   if(status!=0)return status==5?"access-denied":"unavailable";
   if(value==IntPtr.Zero)return "unavailable";
   uint type=unchecked((uint)Marshal.ReadInt32(value,0));
   if(type!=3)return "unexpected-type";
   return CollectionValue(type,unchecked((uint)Marshal.ReadInt32(value,8)));
  }catch{return "unavailable";}
  finally{
   try{if(value!=IntPtr.Zero)FwpmFreeMemory0(ref value);}
   finally{if(engine!=IntPtr.Zero&&FwpmEngineClose0(engine)!=0)throw new InvalidOperationException("engine close refused");}
  }
 }
 // AUDIT_POLICY_INFORMATION uses a ULONG mask; zero is documented as
 // POLICY_AUDIT_EVENT_UNCHANGED, not explicit POLICY_AUDIT_EVENT_NONE.
 static string Classify(uint flags){
  switch(flags){
   case 0:return "unchanged";
   case 1:return "success-only";
   case 2:return "failure-only";
   case 3:return "success-and-failure";
   case 4:return "disabled";
   default:return "unknown-flags";
  }
 }
 public static bool ClassificationSelfTest(){
  string[] expected={"unchanged","success-only","failure-only","success-and-failure","disabled"};
  for(uint i=0;i<5;i++)if(Classify(i)!=expected[i])return false;
  foreach(uint value in new uint[]{5,6,7,8,16,0x80000000u,uint.MaxValue})
   if(Classify(value)!="unknown-flags")return false;
  return true;
 }
 public static string Query(){
  Guid sub=new Guid("0CCE9226-69AE-11D9-BED3-505054503030");
  IntPtr data=IntPtr.Zero;
  try{
   if(!AuditQuerySystemPolicy(new Guid[]{sub},1,out data)){
    int error=Marshal.GetLastWin32Error();
    return error==5||error==1314?"access-denied":"unavailable";
   }
   if(data==IntPtr.Zero)return "unavailable";
   AuditInfo info=(AuditInfo)Marshal.PtrToStructure(data,typeof(AuditInfo));
   if(info.Subcategory!=sub)return "unavailable";
   return Classify(info.Flags);
  }catch{return "unavailable";}
  finally{if(data!=IntPtr.Zero)AuditFree(data);}
 }
}
'@ -ErrorAction Stop
 if(-not [NegrescoAuditAvailability]::ClassificationSelfTest()){throw 'classifier-self-test-refused'}
 if(-not [NegrescoAuditAvailability]::CollectionSelfTest()){throw 'collection-self-test-refused'}
 $policy=[NegrescoAuditAvailability]::Query()
 $collection=[NegrescoAuditAvailability]::QueryCollection()
 $channel='unavailable'
 try{
  $log=Get-WinEvent -ListLog Security -ErrorAction Stop
  try{
   if($log.LogName -ceq 'Security'){$channel=if($log.IsEnabled){'enabled'}else{'disabled'}}
  }finally{if($log){$log.Dispose()}}
 }catch{}
 $report=[ordered]@{schema='NEGRESCO_WFP_AUDIT_AVAILABILITY_SAMPLE_V2';systemConnectionAudit=$policy;engineNetEventCollection=$collection;engineQueryOnly=$true;engineOptionsChanged=$false;rawNetEventsExposed=$false;securityChannel=$channel;queryOnly=$true;privilegesChanged=$false;auditPolicyChanged=$false;firewallChanged=$false;rawPolicyDataExposed=$false}
 [Console]::Out.WriteLine(($report|ConvertTo-Json -Compress))
 exit 0
}catch{
 [Console]::Error.WriteLine('NEGRESCO_WFP_AUDIT_AVAILABILITY_REFUSED')
 exit 3
}
