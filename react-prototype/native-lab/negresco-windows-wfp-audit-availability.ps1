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
 $policy=[NegrescoAuditAvailability]::Query()
 $channel='unavailable'
 try{
  $log=Get-WinEvent -ListLog Security -ErrorAction Stop
  try{
   if($log.LogName -ceq 'Security'){$channel=if($log.IsEnabled){'enabled'}else{'disabled'}}
  }finally{if($log){$log.Dispose()}}
 }catch{}
 $report=[ordered]@{schema='NEGRESCO_WFP_AUDIT_AVAILABILITY_SAMPLE_V1';systemConnectionAudit=$policy;securityChannel=$channel;queryOnly=$true;privilegesChanged=$false;auditPolicyChanged=$false;firewallChanged=$false;rawPolicyDataExposed=$false}
 [Console]::Out.WriteLine(($report|ConvertTo-Json -Compress))
 exit 0
}catch{
 [Console]::Error.WriteLine('NEGRESCO_WFP_AUDIT_AVAILABILITY_REFUSED')
 exit 3
}
