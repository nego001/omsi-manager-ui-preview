export const MAX_VEHICLE_MAP_ENTRIES:number;export const MAX_VEHICLE_MAP_READ_BYTES:number;export const MAX_VEHICLE_MAP_ROWS:number;
export type VehicleMapFile={path:string;size:number;read:()=>Promise<ArrayBuffer>};
export type BusReference=Readonly<{kind:string;line:number;path:string;valid:boolean}>;
export type BusIssue=Readonly<{line:number;code:string}>;
export type VehicleMapRow=Readonly<{parent:string;line:number;kind:string;path:string;status:string;candidate:string|null}>;
export type VehicleAudioMap=Readonly<{root:string;busPath:string;entryCount:number;readBytes:number;listedVariables:number;rows:readonly VehicleMapRow[];issues:readonly BusIssue[];sourceModified:false;scriptsExecuted:false;wavContentVerified:false;simulatorCompatibilityVerified:false}>;
export function inspectVehicleBus(bytes:ArrayBuffer,encoding?:'windows-1252'|'utf-8'):Readonly<{refs:readonly BusReference[];issues:readonly BusIssue[];sourceModified:false;scriptsExecuted:false}>;
export function mapLocalVehicleAudio(busPath:string,encoding:'windows-1252'|'utf-8',files:VehicleMapFile[],isCurrent?:()=>boolean):Promise<VehicleAudioMap>;
