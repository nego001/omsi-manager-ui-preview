import {runControlledAdversarialSuite} from './controlled-adversarial.mjs';
const r=runControlledAdversarialSuite(process.platform);
console.log('NEGRESCO_CONTROLLED_ADVERSARIAL_CONTRACT '+JSON.stringify(r));
