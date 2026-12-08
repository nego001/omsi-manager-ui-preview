import {readFileSync} from 'node:fs';
import {reconcileNativeRefusalSnapshot} from './native-refusal-reconciliation.mjs';
const data=JSON.parse(readFileSync(new URL('../docs/evidence/F407A3-native-refusal-snapshot.json',import.meta.url),'utf8'));
console.log('NEGRESCO_NATIVE_REFUSAL_RECONCILIATION '+JSON.stringify(reconcileNativeRefusalSnapshot(data)));
