import { recoverAddress, solidityPackedKeccak256, ZeroAddress } from 'ethers';

export const SIGNER = '0x5Ed3176045F68617B0958a61ac1868875C98C14d';
export const SOURCE_ROOT = 'https://www.find-tender.service.gov.uk/api/1.0/ocdsReleasePackages/';
export const CASE_URL = 'https://www.find-tender.service.gov.uk/api/1.0/ocdsRecordPackages/ocds-h6vhtk-06469e';
export const RELEASES = Object.freeze({ baseline: '009845-2026', amendment: '014535-2026' });
const ARCHIVES = new Map([
  ['0x2c48863e3d7647c66b5a49ca08e78f53316549f0dac0b048de155daa68b383fb', 'ClauseLatch'],
  ['0xd0b238bd33f9a4e4f552dcc25fdd87ad310040f57c609b55e5414cf88cecbb66', 'ClauseLatch'],
  ['0x1ebb279ee756809fe1d3882255700ef9f565981714c84c44aff19d620a4744f5', 'RouteWitness']
]);

export function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}

export function exactKeys(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

export function normalizeInstant(value) {
  requireThat(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value),
    'A signed date lacks a valid time or UTC offset.');
  const calendarDay = Date.parse(value.slice(0, 10) + 'T00:00:00Z');
  const timestamp = Date.parse(value);
  requireThat(Number.isFinite(timestamp) && Number.isFinite(calendarDay) &&
    new Date(calendarDay).toISOString().slice(0, 10) === value.slice(0, 10), 'A signed calendar date is invalid.');
  return new Date(timestamp).toISOString();
}

// Manchester selector policy and Enterprise encoding adapted from ClauseLatch's
// verified adapter. Policies and report calculations are separate.
function descriptors(role, index) {
  const paths = {
    ocid: 'ocid',
    releaseId: 'id',
    published: 'date',
    tag: 'tag[0]',
    buyer: 'buyer.id',
    tenderId: 'tender.id',
    noticeId: 'tender.documents[' + index + '].id',
    noticeType: 'tender.documents[' + index + '].noticeType',
    deadline: 'tender.tenderPeriod.endDate',
    amount: 'tender.value.amount',
    currency: 'tender.value.currency',
    status: 'tender.status',
    electronicSubmission: 'tender.submissionTerms.electronicSubmissionPolicy',
    ...(role === 'amendment' ? { amendmentId: 'tender.amendments[0].id' } : {})
  };
  return Object.entries(paths).map(([keyName, suffix]) => ({ keyName, parseType: '', parsePath: '$.releases[0].' + suffix }));
}

function authenticate(proof, source, expected) {
  requireThat(exactKeys(proof, ['recipient', 'request', 'reponseResolve', 'data', 'attConditions', 'timestamp', 'additionParams', 'attestors', 'signatures']),
    'The Primus envelope does not have the expected fields.');
  const request = proof.request;
  requireThat(exactKeys(request, ['url', 'header', 'method', 'body']) && request.url === source &&
    request.header === '' && request.method === 'GET' && request.body === '', 'The signed request does not match this official release.');
  requireThat(proof.recipient === ZeroAddress && proof.additionParams === '{"algorithmType":"mpctls"}',
    'The signed recipient or attestation mode does not match the historical case.');
  requireThat(Number.isSafeInteger(proof.timestamp) && proof.timestamp > 1e12 && proof.timestamp <= Date.now() + 5000,
    'The signed capture timestamp is invalid.');
  requireThat(Array.isArray(proof.reponseResolve) && proof.reponseResolve.length === expected.length &&
    canonical(proof.reponseResolve) === canonical(expected), 'The signed selectors do not match the release profile.');
  requireThat(typeof proof.attConditions === 'string' && proof.attConditions.length <= 12000 &&
    typeof proof.data === 'string' && proof.data.length <= 8000, 'Signed fields exceed the accepted bounds.');
  const conditions = expected.map(item => ({ op: 'REVEAL_STRING', field: item.parsePath, reveal_id: item.keyName }));
  requireThat(canonical(JSON.parse(proof.attConditions)) === canonical(conditions), 'The signed disclosure rules do not match the profile.');
  requireThat(Array.isArray(proof.attestors) && proof.attestors.length === 1 &&
    exactKeys(proof.attestors[0], ['attestorAddr', 'url']) &&
    typeof proof.attestors[0].attestorAddr === 'string' && proof.attestors[0].attestorAddr.toLowerCase() === SIGNER.toLowerCase() && proof.attestors[0].url === 'https://primuslabs.xyz', 'Unexpected Primus attestor metadata.');
  requireThat(Array.isArray(proof.signatures) && proof.signatures.length === 1 &&
    typeof proof.signatures[0] === 'string' && /^0x[\da-f]{130}$/i.test(proof.signatures[0]), 'Invalid Primus signature encoding.');
  const requestHash = solidityPackedKeccak256(['string', 'string', 'string', 'string'],
    [request.url, request.header, request.method, request.body]);
  const selectors = expected.flatMap(item => [item.keyName, item.parseType, item.parsePath]);
  const selectorHash = solidityPackedKeccak256(selectors.map(() => 'string'), selectors);
  const digest = solidityPackedKeccak256(['address', 'bytes32', 'bytes32', 'string', 'string', 'uint64', 'string'],
    [proof.recipient, requestHash, selectorHash, proof.data, proof.attConditions, proof.timestamp, proof.additionParams]);
  requireThat(recoverAddress(digest, proof.signatures[0]) === SIGNER, 'The signature does not recover the pinned Primus signer.');
  const fields = JSON.parse(proof.data);
  requireThat(exactKeys(fields, expected.map(item => item.keyName)) &&
    Object.values(fields).every(value => typeof value === 'string' && value.length > 0 && value.length <= 1024),
    'Unexpected signed field values.');
  return { source, digest, fields, captured: new Date(proof.timestamp).toISOString(), archive: ARCHIVES.get(digest), proof };
}

function procurement(proof) {
  const source = proof?.request?.url;
  const id = typeof source === 'string' && source.startsWith(SOURCE_ROOT) ? source.slice(SOURCE_ROOT.length) : '';
  requireThat(/^\d{6}-\d{4}$/.test(id), 'Unsupported signed procurement source URL.');
  requireThat(typeof proof.data === 'string' && proof.data.length <= 8000, 'Invalid signed procurement fields.');
  const tag = JSON.parse(proof.data)?.tag;
  requireThat(['tender', 'tenderUpdate'].includes(tag), 'This profile supports UK4 tender and tender-update notices.');
  const role = tag === 'tender' ? 'baseline' : 'amendment';
  const notice = Array.isArray(proof.reponseResolve) && proof.reponseResolve.find(item => item?.keyName === 'noticeId');
  const index = /^\$\.releases\[0\]\.tender\.documents\[([0-9])\]\.id$/.exec(notice?.parsePath)?.[1];
  requireThat(index !== undefined, 'The signed notice selector is outside the supported UK4 profile.');
  const evidence = authenticate(proof, SOURCE_ROOT + id, descriptors(role, index));
  const { fields } = evidence;
  requireThat(fields.releaseId === id && fields.noticeId === id && fields.noticeType === 'UK4' &&
    /^ocds-[a-z0-9-]+$/i.test(fields.ocid) && fields.buyer && fields.tenderId &&
    (role === 'baseline' || fields.amendmentId === id), 'The signed procurement or release identity is inconsistent.');
  const published = normalizeInstant(fields.published);
  const deadline = normalizeInstant(fields.deadline);
  requireThat(Date.parse(published) <= proof.timestamp, 'The capture predates the signed publication time.');
  requireThat(/^[A-Z]{3}$/.test(fields.currency), 'The signed currency is invalid.');
  return { ...evidence, domain: 'procurement', role, id, published, deadline,
    context: canonical([fields.ocid, fields.buyer, fields.tenderId]),
    issuer: 'UK Find a Tender', attribution: 'Signed public procurement release' };
}

export function verifyProof(proof, role) {
  requireThat(Object.hasOwn(RELEASES, role), 'Unknown source role.');
  const evidence = procurement(proof);
  requireThat(evidence.id === RELEASES[role] && evidence.role === role &&
    evidence.fields.ocid === 'ocds-h6vhtk-06469e' && evidence.fields.tenderId === 'P-0921',
  'The signed procurement or release identity does not match the historical case.');
  return evidence;
}

const KRAKEN = 'https://api.kraken.com/0/public/Depth?pair=XBTUSDT&count=20';
function market(proof) {
  const depth = proof.reponseResolve?.length / 6;
  requireThat(Array.isArray(proof.reponseResolve) && [2, 3, 5, 20].includes(depth), 'Unsupported Kraken signed depth.');
  const expected = ['bids', 'asks'].flatMap(side => Array.from({ length: depth }, (_, level) =>
    ['price', 'quantity', 'levelTime'].map((field, column) => ({
      keyName: `${side}_${level}_${field}`, parseType: '',
      parsePath: `$.result.XBTUSDT.${side}[${level}][${column}]`
    }))).flat());
  const evidence = authenticate(proof, KRAKEN, expected);
  const { fields } = evidence;
  requireThat(Object.entries(fields).every(([key, value]) => key.endsWith('_levelTime') ?
    /^\d{10}$/.test(value) && Number(value) * 1000 <= proof.timestamp :
    /^(?:0|[1-9]\d{0,17})(?:\.\d{1,12})?$/.test(value) && /[1-9]/.test(value)), 'Invalid signed prices, quantities or level timestamps.');
  return { ...evidence, domain: 'market', id: 'Kraken XBT/USDT', context: evidence.digest,
    issuer: 'Kraken', attribution: 'Signed public order-book snapshot' };
}

export function verifyEvidence(proof) {
  const url = proof?.request?.url;
  if (typeof url === 'string' && url.startsWith(SOURCE_ROOT)) return procurement(proof);
  if (url === KRAKEN) return market(proof);
  throw new Error('No trusted field profile for this signed source. Unknown sources and proof scopes are unsupported.');
}
