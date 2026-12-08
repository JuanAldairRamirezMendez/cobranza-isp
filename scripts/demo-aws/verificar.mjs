// Copyright NetAndes Telecom 2026 — Verifica los recursos creados en AWS Emulator.
// Lista el bucket S3, muestra una copia de los comprobantes/correos y consulta
// la identidad SES y el secreto de la demo.

import { GetObjectCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { ListEmailIdentitiesCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';

const region = process.env.AWS_REGION ?? 'us-east-1';
const bucket = process.env.DEMO_S3_BUCKET ?? 'netandes-comprobantes';
const secretId = process.env.DEMO_SECRET_ID ?? 'cobranza/demo/aws';

const s3 = new S3Client({ region, forcePathStyle: true });
const ses = new SESv2Client({ region });
const secretos = new SecretsManagerClient({ region });

async function leerJson(clave) {
  const objeto = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: clave }));
  const texto = await objeto.Body.transformToString();
  return JSON.parse(texto);
}

console.log(`Bucket: s3://${bucket}`);
const { Contents = [] } = await s3.send(new ListObjectsV2Command({ Bucket: bucket }));
if (Contents.length === 0) {
  console.log('  (vacío)');
} else {
  for (const objeto of Contents) {
    console.log(`  - ${objeto.Key} (${objeto.Size} bytes)`);
  }
}

const comprobante = Contents.find((objeto) => objeto.Key?.startsWith('comprobantes/'));
if (comprobante?.Key) {
  console.log(`\nContenido de ${comprobante.Key}:`);
  console.log(JSON.stringify(await leerJson(comprobante.Key), null, 2));
}

const correo = Contents.find((objeto) => objeto.Key?.startsWith('correos/'));
if (correo?.Key) {
  console.log(`\nContenido de ${correo.Key}:`);
  console.log(JSON.stringify(await leerJson(correo.Key), null, 2));
}

const { EmailIdentities = [] } = await ses.send(new ListEmailIdentitiesCommand({}));
console.log('\nIdentidades SES:');
for (const identidad of EmailIdentities) {
  console.log(
    `  - ${identidad.IdentityName} (verificada: ${identidad.VerificationStatus === 'SUCCESS' ? 'sí' : 'no'})`,
  );
}

const secreto = await secretos.send(new GetSecretValueCommand({ SecretId: secretId }));
const valores = JSON.parse(secreto.SecretString ?? '{}');
console.log(`\nSecreto ${secretId}:`);
console.log(`  - bucket: ${valores.bucket}`);
console.log(`  - remitente: ${valores.remitente}`);
console.log(`  - destinatario: ${valores.destinatario}`);
