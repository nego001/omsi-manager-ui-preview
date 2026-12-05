import {readFileSync} from 'node:fs';
import {runControlledSecurityAudit,verifyControlledSecurityAuditWire} from './controlled-security-audit.mjs';
const historicalSnapshot=JSON.parse(readFileSync(new URL('../docs/evidence/F407A3-native-refusal-snapshot.json',import.meta.url),'utf8'));
const input={scope:'synthetic-fixture',platform:process.platform,historicalSnapshot};
const audit=runControlledSecurityAudit(input),verified=verifyControlledSecurityAuditWire(input,JSON.stringify(audit));
console.log('NEGRESCO_CONTROLLED_SECURITY_AUDIT '+JSON.stringify({revision:process.env.GITHUB_SHA??null,audit,verified}));
