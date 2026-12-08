// Copyright NetAndes Telecom 2026 — Aprovisiona recursos en AWS Emulator.
// Crea (de forma idempotente) el bucket S3, la identidad SES y el secreto
// que usa notificaciones-service durante la demo.
//
// Requiere las variables que exporta levantar.sh (endpoint, credenciales y CA).

import {
  CreateBucketCommand,
  HeadBucketCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  CreateEmailIdentityCommand,
  ListEmailIdentitiesCommand,
  SESv2Client,
} from '@aws-sdk/client-sesv2';
import {
  CreateSecretCommand,
  PutSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';

const region = process.env.AWS_REGION ?? 'us-east-1';
const bucket = process.env.DEMO_S3_BUCKET ?? 'netandes-comprobantes';
const remitente = process.env.DEMO_SES_FROM ?? 'notificaciones@netandes.pe';
const destinatario = process.env.DEMO_EMAIL_TO ?? 'profesor@netandes.pe';
const secretId = process.env.DEMO_SECRET_ID ?? 'cobranza/demo/aws';

const s3 = new S3Client({ region, forcePathStyle: true });
const ses = new SESv2Client({ region });
const secretos = new SecretsManagerClient({ region });

function yaExiste(error) {
  const texto = `${error?.name ?? ''} ${error?.message ?? ''}`;
  return /already|exists|existente/i.test(texto);
}

async function asegurarBucket() {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
    console.log(`[S3] Bucket existente: ${bucket}`);
    return;
  } catch {
    // HeadBucket falla si no existe; se crea a continuación.
  }

  try {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
    console.log(`[S3] Bucket creado: ${bucket}`);
  } catch (error) {
    if (!yaExiste(error)) throw error;
    console.log(`[S3] Bucket existente: ${bucket}`);
  }
}

async function asegurarIdentidadSes(correo) {
  try {
    await ses.send(new CreateEmailIdentityCommand({ EmailIdentity: correo }));
    console.log(`[SES] Identidad creada: ${correo}`);
  } catch (error) {
    if (!yaExiste(error)) throw error;
    console.log(`[SES] Identidad existente: ${correo}`);
  }
}

async function verificarIdentidadesSes() {
  // El emulador exige que remitente y destinatario estén verificados.
  const identidades = new Set([remitente, destinatario]);
  for (const correo of identidades) {
    await asegurarIdentidadSes(correo);
  }

  // La verificación es asíncrona: se espera a que el emulador la propague.
  const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  for (let intento = 1; intento <= 30; intento++) {
    const { EmailIdentities = [] } = await ses.send(new ListEmailIdentitiesCommand({}));
    const pendientes = [...identidades].filter((correo) => {
      const identidad = EmailIdentities.find((i) => i.IdentityName === correo);
      return identidad?.VerificationStatus !== 'SUCCESS';
    });

    if (pendientes.length === 0) {
      for (const correo of identidades) {
        console.log(`[SES] ${correo}: verificada`);
      }
      return;
    }

    if (intento === 30) {
      throw new Error(`SES no verificó estas identidades: ${pendientes.join(', ')}`);
    }
    await esperar(1000);
  }
}

async function asegurarSecreto() {
  const SecretString = JSON.stringify({ bucket, remitente, destinatario });

  try {
    await secretos.send(new CreateSecretCommand({ Name: secretId, SecretString }));
    console.log(`[Secrets Manager] Secreto creado: ${secretId}`);
  } catch (error) {
    if (!yaExiste(error)) throw error;
    await secretos.send(new PutSecretValueCommand({ SecretId: secretId, SecretString }));
    console.log(`[Secrets Manager] Secreto actualizado: ${secretId}`);
  }
}

console.log(`Aprovisionando recursos en ${process.env.AWS_ENDPOINT_URL ?? '(endpoint por defecto)'}`);
await asegurarBucket();
await verificarIdentidadesSes();
await asegurarSecreto();
console.log('Aprovisionamiento completado.');
