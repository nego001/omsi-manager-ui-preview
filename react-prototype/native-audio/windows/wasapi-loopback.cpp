// Explicit WASAPI render-endpoint loopback. No microphone, default endpoint or device fallback.
#define NOMINMAX
#include <windows.h>
#include <mmdeviceapi.h>
#include <audioclient.h>
#include <functiondiscoverykeys_devpkey.h>
#include <propsys.h>
#include <propvarutil.h>
#include <wrl/client.h>
#include <io.h>
#include <fcntl.h>
#include <cstdio>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>
#include <algorithm>
#include <stdexcept>
#include <cwchar>
using Microsoft::WRL::ComPtr;
static void check(HRESULT h){if(FAILED(h))throw h;}
struct ComScope { ComScope(){check(CoInitializeEx(nullptr,COINIT_MULTITHREADED));} ~ComScope(){CoUninitialize();} };
struct Id { LPWSTR p=nullptr; ~Id(){CoTaskMemFree(p);} };
struct Stop { IAudioClient* p; ~Stop(){if(p)p->Stop();} };
static std::wstring token(const wchar_t* p){
 if(!p)throw std::runtime_error("id");
 std::wstring out;const wchar_t* digits=L"0123456789abcdef";
 for(size_t i=0;p[i];++i){if(i>=512)throw std::runtime_error("id");unsigned v=static_cast<unsigned>(p[i]);for(int n=12;n>=0;n-=4)out+=digits[(v>>n)&15];}
 if(out.empty())throw std::runtime_error("id");return out;
}
struct PropertyValue { PROPVARIANT v; PropertyValue(){PropVariantInit(&v);} ~PropertyValue(){PropVariantClear(&v);} };
static std::wstring friendlyToken(IMMDevice* device){
 ComPtr<IPropertyStore> props;
 if(FAILED(device->OpenPropertyStore(STGM_READ,props.GetAddressOf())))return L"-";
 PropertyValue value;
 if(FAILED(props->GetValue(PKEY_Device_FriendlyName,&value.v))||value.v.vt!=VT_LPWSTR||!value.v.pwszVal||!value.v.pwszVal[0])return L"-";
 try{return token(value.v.pwszVal);}catch(...){return L"-";}
}
static bool valid(const std::wstring& s){return !s.empty()&&s.size()<=2048&&s.size()%4==0&&s.find_first_not_of(L"0123456789abcdef")==std::wstring::npos;}
static unsigned seconds(const wchar_t* s){if(!s||wcslen(s)<1||wcslen(s)>2||s[0]<L'1'||s[0]>L'9')throw std::runtime_error("seconds");unsigned n=0;for(;*s;++s){if(*s<L'0'||*s>L'9')throw std::runtime_error("seconds");n=n*10+(*s-L'0');}if(n<1||n>60)throw std::runtime_error("seconds");return n;}
static ComPtr<IMMDevice> selected(IMMDeviceCollection* devices,const std::wstring& wanted){
 UINT count=0;check(devices->GetCount(&count));if(count>1024)throw std::runtime_error("limit");
 ComPtr<IMMDevice> result;
 for(UINT i=0;i<count;++i){ComPtr<IMMDevice> d;check(devices->Item(i,&d));Id id;check(d->GetId(&id.p));if(token(id.p)==wanted){if(result)throw std::runtime_error("ambiguous");result=d;}}
 if(!result)throw std::runtime_error("not found");return result;
}
static void capture(IMMDevice* d,unsigned duration,bool streamed){
 ComPtr<IAudioClient> client;check(d->Activate(__uuidof(IAudioClient),CLSCTX_ALL,nullptr,reinterpret_cast<void**>(client.GetAddressOf())));
 WAVEFORMATEX f{};f.wFormatTag=WAVE_FORMAT_PCM;f.nChannels=2;f.nSamplesPerSec=48000;f.wBitsPerSample=16;f.nBlockAlign=4;f.nAvgBytesPerSec=192000;
 // Explicit shared-mode conversion request; unsupported formats fail without changing endpoint settings.
 check(client->Initialize(AUDCLNT_SHAREMODE_SHARED,AUDCLNT_STREAMFLAGS_LOOPBACK|AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM|AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY,1000000,0,&f,nullptr));
 ComPtr<IAudioCaptureClient> stream;check(client->GetService(__uuidof(IAudioCaptureClient),reinterpret_cast<void**>(stream.GetAddressOf())));
 const size_t target=static_cast<size_t>(duration)*192000;std::vector<unsigned char> pcm(target);size_t offset=0;bool first=true;
 if(streamed&&_setmode(_fileno(stdout),_O_BINARY)==-1)throw std::runtime_error("stdout");
 check(client->Start());Stop stop{client.Get()};
 if(streamed){const char header[]="NEGRESCO-WASAPI-PCM-1\n";if(std::fwrite(header,1,sizeof(header)-1,stdout)!=sizeof(header)-1||std::fflush(stdout)!=0)throw std::runtime_error("stdout");}
 const ULONGLONG start=GetTickCount64(),limit=static_cast<ULONGLONG>(duration)*1000+8000;
 while(offset<target){
  if(GetTickCount64()-start>limit)throw std::runtime_error("timeout");
  UINT32 available=0;check(stream->GetNextPacketSize(&available));
  if(!available){Sleep(5);continue;}
  BYTE* data=nullptr;UINT32 frames=0;DWORD flags=0;
  HRESULT hr=stream->GetBuffer(&data,&frames,&flags,nullptr,nullptr);
  if(hr==AUDCLNT_S_BUFFER_EMPTY){Sleep(1);continue;}check(hr);
  const bool silent=(flags&AUDCLNT_BUFFERFLAGS_SILENT)!=0;
  // The initial discontinuity flag can describe startup; subsequent discontinuities fail the whole capture.
  const bool bad=(flags&AUDCLNT_BUFFERFLAGS_TIMESTAMP_ERROR)!=0||(!first&&(flags&AUDCLNT_BUFFERFLAGS_DATA_DISCONTINUITY)!=0)||frames==0||(!silent&&!data);
  const size_t take=std::min(target-offset,static_cast<size_t>(frames)*4);
  if(!bad){if(silent)std::memset(pcm.data()+offset,0,take);else std::memcpy(pcm.data()+offset,data,take);}
  check(stream->ReleaseBuffer(frames));
  if(bad)throw std::runtime_error("discontinuity");
  if(streamed&&(std::fwrite(pcm.data()+offset,1,take,stdout)!=take||std::fflush(stdout)!=0))throw std::runtime_error("stdout");
  first=false;offset+=take;
 }
 check(client->Stop());stop.p=nullptr;
 if(!streamed){if(_setmode(_fileno(stdout),_O_BINARY)==-1)throw std::runtime_error("stdout");
 if(std::fwrite(pcm.data(),1,pcm.size(),stdout)!=pcm.size()||std::fflush(stdout)!=0)throw std::runtime_error("stdout");}
}
int wmain(int argc,wchar_t** argv){
 try{
  const bool details=argc==2&&std::wstring(argv[1])==L"--list-details";
  const bool listing=details||(argc==2&&std::wstring(argv[1])==L"--list");
  if(argc==2&&std::wstring(argv[1])==L"--self-test-contract"){
   if(token(L"A\u00e7\u00e3o")!=L"004100e700e3006f"||!valid(L"007b")||valid(L"default"))return 3;
   return 0;
  }
  const bool streamed=argc==4&&std::wstring(argv[1])==L"--capture-stream-v1"&&valid(argv[2]);
  const bool recording=streamed||(argc==4&&std::wstring(argv[1])==L"--capture"&&valid(argv[2]));
  if(!listing&&!recording)return 2;
  const unsigned duration=recording?seconds(argv[3]):0;
  ComScope com;ComPtr<IMMDeviceEnumerator> e;
  check(CoCreateInstance(__uuidof(MMDeviceEnumerator),nullptr,CLSCTX_ALL,IID_PPV_ARGS(e.GetAddressOf())));
  ComPtr<IMMDeviceCollection> devices;check(e->EnumAudioEndpoints(eRender,DEVICE_STATE_ACTIVE,&devices));
  if(listing){if(details&&std::wprintf(L"NEGRESCO-WASAPI-LIST-2\n")<0)throw std::runtime_error("stdout");UINT count=0;check(devices->GetCount(&count));if(count>1024)throw std::runtime_error("limit");for(UINT i=0;i<count;++i){ComPtr<IMMDevice> d;check(devices->Item(i,&d));Id id;check(d->GetId(&id.p));auto t=token(id.p);if(details){auto name=friendlyToken(d.Get());if(std::wprintf(L"%ls\t%ls\n",t.c_str(),name.c_str())<0)throw std::runtime_error("stdout");}else if(std::wprintf(L"%ls\n",t.c_str())<0)throw std::runtime_error("stdout");}if(std::fflush(stdout)!=0)throw std::runtime_error("stdout");}
  else{auto d=selected(devices.Get(),argv[2]);capture(d.Get(),duration,streamed);}
  return 0;
 }catch(HRESULT h){std::fprintf(stderr,"WASAPI HRESULT 0x%08lx\n",static_cast<unsigned long>(h));return 3;}
 catch(...){std::fputs("WASAPI capture refused or incomplete.\n",stderr);return 3;}
}
