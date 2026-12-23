import { recoverAddress, solidityPackedKeccak256, ZeroAddress } from 'ethers';

export const SIGNER = '0x5Ed3176045F68617B0958a61ac1868875C98C14d';
export const SOURCE_ROOT = 'https://www.find-tender.service.gov.uk/api/1.0/ocdsReleasePackages/';
export const CASE_URL = 'https://www.find-tender.service.gov.uk/api/1.0/ocdsRecordPackages/ocds-h6vhtk-06469e';
export const RELEASES = Object.freeze({ baseline: '009845-2026', amendment: '014535-2026' });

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
function descriptors(role) {
  const paths = {
    ocid: 'ocid',
    releaseId: 'id',
    published: 'date',
    tag: 'tag[0]',
    buyer: 'buyer.id',
    tenderId: 'tender.id',
    noticeId: 'tender.documents[2].id',
    noticeType: 'tender.documents[2].noticeType',
    deadline: 'tender.tenderPeriod.endDate',
    amount: 'tender.value.amount',
    currency: 'tender.value.currency',
    status: 'tender.status',
    electronicSubmission: 'tender.submissionTerms.electronicSubmissionPolicy',
    ...(role === 'amendment' ? { amendmentId: 'tender.amendments[0].id' } : {})
  };
  return Object.entries(paths).map(([keyName, suffix]) => ({ keyName, parseType: '', parsePath: '$.releases[0].' + suffix }));
}

export function verifyProof(proof, role) {
  requireThat(Object.hasOwn(RELEASES, role), 'Unknown source role.');
  const id = RELEASES[role];
  const source = SOURCE_ROOT + id;
  const expected = descriptors(role);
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
  requireThat(fields.releaseId === id && fields.noticeId === id && fields.noticeType === 'UK4' &&
    fields.ocid === 'ocds-h6vhtk-06469e' && fields.tenderId === 'P-0921' &&
    fields.tag === (role === 'amendment' ? 'tenderUpdate' : 'tender') &&
    (role === 'baseline' || fields.amendmentId === id), 'The signed procurement or release identity does not match the case.');
  const published = normalizeInstant(fields.published);
  const deadline = normalizeInstant(fields.deadline);
  requireThat(Date.parse(published) <= proof.timestamp, 'The capture predates the signed publication time.');
  return { role, id, source, digest, fields, deadline, published, captured: new Date(proof.timestamp).toISOString(), proof };
}
