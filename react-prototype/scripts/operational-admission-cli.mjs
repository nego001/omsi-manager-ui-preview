import {createOperationalAdmissionController,OPERATIONAL_ADMISSION_SCHEMA as schema} from './operational-admission.mjs';
const c=createOperationalAdmissionController();
const decisions=['linux','win32'].flatMap(platform=>['connect-ipc','select-root','read-metadata','read-bytes','analyze-real-mod','compare-real-revisions'].map(operation=>c.request(JSON.stringify({schema,scope:'operational-request',platform,operation}))));
if(decisions.some(d=>d.decision!=='deny'||d.authorityIssued!==false||d.operationsEnabled!==false))throw Error('OPERATIONAL_ADMISSION_UNEXPECTED');
c.close();
console.log('NEGRESCO_OPERATIONAL_ADMISSION_CONTRACT '+JSON.stringify({decisions:decisions.length,denied:decisions.filter(d=>d.decision==='deny').length,status:c.status(),decisionDigests:decisions.map(d=>d.decisionDigest)}));
