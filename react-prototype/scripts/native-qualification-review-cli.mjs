import {readFileSync} from 'node:fs';
import {reconcileF408NativeReview} from './native-qualification-review.mjs';
const path=new URL('../docs/evidence/F408A10-native-review-snapshot.json',import.meta.url);
const bytes=readFileSync(path);if(bytes.length>65536)throw Error('NATIVE_REVIEW_SNAPSHOT_TOO_LARGE');
console.log('NEGRESCO_F408_NATIVE_REVIEW '+JSON.stringify(reconcileF408NativeReview(JSON.parse(bytes.toString('utf8')))));
