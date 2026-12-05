// Explicit read-only WAV + coordinated session + CFG comparison. Imported metrics are not trusted.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {readEvidenceFile} from './openomsi-audio-evidence.mjs';
import {loadLiveAudioCfg,parseLiveDashboardArgs} from './openomsi-live-audio-cfg.mjs';
import {measureAudioEvidence} from '../src/local-audio-evidence.mjs';
import {compareCapturedAudio} from '../src/local-audio-comparison.mjs';
import {diagnoseAudioComparison} from '../src/local-audio-diagnostics.mjs';
import {MAX_LOCAL_WAV_BYTES} from '../src/local-pcm-wav.mjs';
const fail=()=>{throw Error('AUDIO_COMPARISON_REFUSED');};
export function parseComparisonArgs(args){
 if(args.length!==8&&args.length!==10)fail();
 const map={'--wav':'wav','--session':'session','--cfg':'cfg','--bus':'bus','--encoding':'encoding'},o=Object.create(null);
 for(let i=0;i<args.length;i+=2){if(!Object.hasOwn(map,args[i])||Object.hasOwn(o,map[args[i]])||!args[i+1])fail();o[map[args[i]]]=args[i+1];}
 if(!o.wav||!o.session||!o.cfg||!o.bus)fail();
 const checked=parseLiveDashboardArgs(['--cfg',o.cfg,'--bus',o.bus,'--encoding',o.encoding??'windows-1252']);
 return {...o,encoding:checked.encoding};
}
export async function importComparison(args){
 const o=parseComparisonArgs(args);
 const wav=await readEvidenceFile(resolve(o.wav),'.wav',MAX_LOCAL_WAV_BYTES);
 const json=await readEvidenceFile(resolve(o.session),'.json',8*1024*1024);
 const session=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(json));
 const sha256=createHash('sha256').update(wav).digest('hex');
 if(session?.capture?.sha256!==sha256||session.capture.bytes!==wav.length)fail();
 const evidence=measureAudioEvidence(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength));
 const model=await loadLiveAudioCfg(resolve(o.cfg),o.encoding);
 const comparison=compareCapturedAudio(model,session,evidence,o.bus);
 return {...comparison,diagnostics:diagnoseAudioComparison(comparison),wavSha256:sha256,wavMatchesDeclaredHash:true,sessionAuthenticityVerified:false,importedMeasurementsReused:false};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{process.stdout.write(JSON.stringify(await importComparison(process.argv.slice(2)))+'\n');}
 catch{process.stderr.write('Comparison refused. Usage: node scripts/openomsi-audio-comparison.mjs --wav recording.wav --session session.json --cfg sound.cfg --bus Vehicles/Bus/main.bus [--encoding utf-8]\n');process.exitCode=2;}
}
