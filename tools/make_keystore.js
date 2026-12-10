// Crea la chiave di firma dell'APK (PKCS12) una sola volta. Uso: node tools/make_keystore.js <cartella-uscita>
// Scrive keystore.p12 e password.txt nella cartella indicata (da NON mettere nel repository).
// La build su GitHub la riceve dai segreti KEYSTORE_B64 e KEYSTORE_PASSWORD.
const forge = require('node-forge'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const out = process.argv[2]; if (!out) { console.error('manca la cartella di uscita'); process.exit(1) }
const keys = forge.pki.rsa.generateKeyPair(2048), cert = forge.pki.createCertificate();
cert.publicKey = keys.publicKey; cert.serialNumber = '01' + crypto.randomBytes(8).toString('hex');
cert.validity.notBefore = new Date(); cert.validity.notAfter = new Date(); cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 30);
const attrs = [{ name: 'commonName', value: 'Chiavo Verona Fanta' }, { name: 'countryName', value: 'IT' }];
cert.setSubject(attrs); cert.setIssuer(attrs); cert.sign(keys.privateKey, forge.md.sha256.create());
const pw = crypto.randomBytes(18).toString('base64url');
const p12 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, [cert], pw, { algorithm: '3des', friendlyName: 'chiavo', generateLocalKeyId: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'keystore.p12'), Buffer.from(forge.asn1.toDer(p12).getBytes(), 'binary'));
fs.writeFileSync(path.join(out, 'password.txt'), pw);
console.log('chiave creata in ' + out);
