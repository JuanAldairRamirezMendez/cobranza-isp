/* Copyright NetAndes Telecom 2026 — Integración de demostración con AWS Emulator */

import { Injectable, Logger } from '@nestjs/common';
import { createConnection } from 'node:net';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import type { PagoRegistradoDatos, CorreoRecuperarContrasenaDatos } from '@cobranza/eventos';

export type ConfiguracionAwsDemo = {
  bucket: string;
  remitente: string;
  destinatario: string;
};

export type RecordatorioAEnviar = {
  id: number;
  cobroId: number;
  tipo: string;
  // El modelo Recordatorio no guarda la fecha de vencimiento del cobro.
  fechaVencimiento?: Date | string | null;
};

export type EnvioRecordatorio = {
  messageId: string;
  bucket: string;
  clave: string;
};

export type EnvioRecuperacion = {
  simulado: boolean;
  messageId: string | null;
  bucket: string | null;
  clave: string | null;
};

/**
 * Integración mínima con AWS Emulator para la demo local.
 *
 * Se activa solo con `DEMO_AWS=true`. Con el flag apagado (valor por defecto)
 * el servicio conserva el comportamiento simulado y no crea clientes AWS.
 *
 * Servicios emulados:
 * - SESv2: envío real de recordatorios por correo.
 * - S3: copia de los correos y comprobantes de pago.
 * - Secrets Manager: configuración de la demo (bucket, remitente, destinatario).
 *
 * No se usan credenciales reales: el SDK toma las que genera el emulador.
 */
@Injectable()
export class AwsDemoService {
  private readonly registro = new Logger(AwsDemoService.name);
  private readonly activo = process.env.DEMO_AWS === 'true';

  private configuracion?: Promise<ConfiguracionAwsDemo>;
  private clienteS3?: S3Client;
  private clienteSes?: SESv2Client;
  private clienteSecretos?: SecretsManagerClient;

  get habilitado(): boolean {
    return this.activo;
  }

  async enviarRecordatorio(recordatorio: RecordatorioAEnviar): Promise<EnvioRecordatorio> {
    const configuracion = await this.obtenerConfiguracion();
    const fechaVencimiento = this.formatearFecha(recordatorio.fechaVencimiento);
    const referencia =
      fechaVencimiento === 'sin fecha'
        ? 'tiene un pago pendiente'
        : `tiene vencimiento ${fechaVencimiento}`;
    const asunto = `[NetAndes] Recordatorio de pago del cobro ${recordatorio.cobroId}`;
    const texto = [
      'Estimado cliente:',
      '',
      `Le recordamos que el cobro ${recordatorio.cobroId} ${referencia}.`,
      `Tipo de aviso: ${recordatorio.tipo}.`,
      '',
      'Mensaje generado por el servicio de notificaciones (demo con AWS Emulator).',
    ].join('\n');

    const respuesta = await this.ses().send(
      new SendEmailCommand({
        FromEmailAddress: configuracion.remitente,
        Destination: { ToAddresses: [configuracion.destinatario] },
        Content: {
          Simple: {
            Subject: { Data: asunto, Charset: 'UTF-8' },
            Body: { Text: { Data: texto, Charset: 'UTF-8' } },
          },
        },
      }),
    );

    const messageId = respuesta.MessageId ?? 'sin-message-id';
    const clave = `correos/recordatorio-${recordatorio.id}.json`;

    await this.subirJson(clave, {
      tipo: 'RecordatorioEnviado',
      recordatorioId: recordatorio.id,
      cobroId: recordatorio.cobroId,
      claseRecordatorio: recordatorio.tipo,
      fechaVencimiento,
      destinatario: configuracion.destinatario,
      asunto,
      texto,
      messageId,
      enviadoEn: new Date().toISOString(),
      origen: 'notificaciones-service',
    });

    this.registro.log(
      `Recordatorio ${recordatorio.id} enviado por SES (${messageId}); copia en s3://${configuracion.bucket}/${clave}`,
    );

    await this.enviarPorSmtpLocal(configuracion.remitente, configuracion.destinatario, asunto, texto);

    return { messageId, bucket: configuracion.bucket, clave };
  }

  /**
   * Sube un comprobante de pago a S3. Es best-effort: un fallo del emulador no
   * debe tumbar el consumidor de `PagoRegistrado` ni provocar reintentos.
   */
  async subirComprobantePago(datos: PagoRegistradoDatos): Promise<string | null> {
    if (!this.activo) {
      return null;
    }

    try {
      const configuracion = await this.obtenerConfiguracion();
      const clave = `comprobantes/pago-${datos.pagoId}.json`;
      await this.subirJson(clave, {
        tipo: 'ComprobantePago',
        pagoId: datos.pagoId,
        cobroId: datos.cobroId,
        monto: datos.monto,
        medioPago: datos.medioPago,
        fechaPago: datos.fecha,
        generadoEn: new Date().toISOString(),
        origen: 'notificaciones-service',
      });
      this.registro.log(`Comprobante del pago ${datos.pagoId} guardado en s3://${configuracion.bucket}/${clave}`);
      return clave;
    } catch (error) {
      this.registro.warn(
        `No se pudo guardar el comprobante del pago ${datos.pagoId} en S3: ${this.mensajeError(error)}`,
      );
      return null;
    }
  }

  /**
   * Envía el enlace de recuperación de contraseña al correo del usuario.
   * Best-effort: con DEMO_AWS=false simula; con true usa SES + S3.
   */
  async enviarCorreoRecuperacion(datos: CorreoRecuperarContrasenaDatos): Promise<EnvioRecuperacion> {
    if (!this.activo) {
      this.registro.log(`[SIMULADO] Correo de recuperación para ${datos.correo} (enlace: ${datos.enlace})`);
      return { simulado: true, messageId: null, bucket: null, clave: null };
    }

    const configuracion = await this.obtenerConfiguracion();
    const asunto = '[NetAndes] Recuperación de contraseña';
    const texto = [
      'Hola,',
      '',
      'Recibimos la solicitud para recuperar la contraseña de tu cuenta NetAndes.',
      '',
      `Haz clic en el siguiente enlace para redefinirla (válido hasta ${datos.expiraEn}):`,
      datos.enlace,
      '',
      'Si no solicitaste esta recuperación, ignora este correo.',
      '',
      'Mensaje generado por el servicio de notificaciones (demo con AWS Emulator).',
    ].join('\n');

    const respuesta = await this.ses().send(
      new SendEmailCommand({
        FromEmailAddress: configuracion.remitente,
        Destination: { ToAddresses: [datos.correo] },
        Content: {
          Simple: {
            Subject: { Data: asunto, Charset: 'UTF-8' },
            Body: { Text: { Data: texto, Charset: 'UTF-8' } },
          },
        },
      }),
    );

    const messageId = respuesta.MessageId ?? 'sin-message-id';
    const clave = `correos/recuperacion-${Date.now()}.json`;
    await this.subirJson(clave, {
      tipo: 'CorreoRecuperacion',
      destinatario: datos.correo,
      asunto,
      texto,
      enlace: datos.enlace,
      expiraEn: datos.expiraEn,
      messageId,
      enviadoEn: new Date().toISOString(),
      origen: 'notificaciones-service',
    });

    this.registro.log(
      `Correo de recuperación enviado por SES (${messageId}) a ${datos.correo}; copia en s3://${configuracion.bucket}/${clave}`,
    );
    await this.enviarPorSmtpLocal(configuracion.remitente, datos.correo, asunto, texto);
    return { simulado: false, messageId, bucket: configuracion.bucket, clave };
  }

  private async enviarPorSmtpLocal(
    remitente: string,
    destinatario: string,
    asunto: string,
    texto: string,
  ): Promise<void> {
    const host = process.env.SMTP_HOST;
    const puerto = Number(process.env.SMTP_PORT ?? 1025);
    if (!host) return;

    try {
      await new Promise<void>((resolve, reject) => {
        const socket = createConnection({ host, port: puerto });
        socket.setTimeout(3000);
        const comandos = [
          'EHLO cobranza-isp.local',
          `MAIL FROM:<${remitente}>`,
          `RCPT TO:<${destinatario}>`,
          'DATA',
          `From: <${remitente}>\r\nTo: <${destinatario}>\r\nSubject: ${asunto}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${texto}\r\n.`,
          'QUIT',
        ];
        let paso = 0;
        let buffer = '';
        socket.on('data', (chunk) => {
          buffer += chunk.toString('utf8');
          if (!/\r\n$/.test(buffer)) return;
          const lineas = buffer.trim().split('\r\n');
          const ultima = lineas[lineas.length - 1] ?? '';
          if (/^\d{3}-/.test(ultima)) return;
          buffer = '';
          const codigo = Number(ultima.slice(0, 3));
          if (codigo >= 400) {
            socket.destroy();
            reject(new Error(`SMTP ${ultima}`));
            return;
          }
          if (paso < comandos.length) {
            socket.write(`${comandos[paso++]}\r\n`);
          } else {
            socket.end();
            resolve();
          }
        });
        socket.on('timeout', () => {
          socket.destroy();
          reject(new Error('SMTP timeout'));
        });
        socket.on('error', reject);
      });
    } catch (error) {
      this.registro.warn(`No se pudo entregar copia a SMTP local (${host}:${puerto}): ${this.mensajeError(error)}`);
    }
  }

  private async subirJson(clave: string, contenido: unknown): Promise<void> {
    const configuracion = await this.obtenerConfiguracion();
    await this.s3().send(
      new PutObjectCommand({
        Bucket: configuracion.bucket,
        Key: clave,
        Body: JSON.stringify(contenido, null, 2),
        ContentType: 'application/json',
      }),
    );
  }

  /**
   * La configuración se lee una sola vez. Si el secreto no existe o el
   * emulador aún no está listo, se usan las variables de entorno sin romper
   * el arranque del servicio.
   */
  private obtenerConfiguracion(): Promise<ConfiguracionAwsDemo> {
    this.configuracion ??= this.cargarConfiguracion();
    return this.configuracion;
  }

  private async cargarConfiguracion(): Promise<ConfiguracionAwsDemo> {
    const desdeEntorno: ConfiguracionAwsDemo = {
      bucket: process.env.DEMO_S3_BUCKET ?? 'netandes-comprobantes',
      remitente: process.env.DEMO_SES_FROM ?? 'notificaciones@netandes.pe',
      destinatario: process.env.DEMO_EMAIL_TO ?? 'profesor@netandes.pe',
    };

    const secretId = process.env.DEMO_SECRET_ID;
    if (!secretId) {
      return desdeEntorno;
    }

    try {
      const respuesta = await this.secretos().send(new GetSecretValueCommand({ SecretId: secretId }));
      const secreto = respuesta.SecretString ? JSON.parse(respuesta.SecretString) : {};
      return {
        bucket: this.texto(secreto.bucket) ?? desdeEntorno.bucket,
        remitente: this.texto(secreto.remitente) ?? desdeEntorno.remitente,
        destinatario: this.texto(secreto.destinatario) ?? desdeEntorno.destinatario,
      };
    } catch (error) {
      this.registro.warn(
        `No se pudo leer el secreto ${secretId}; se usan variables de entorno: ${this.mensajeError(error)}`,
      );
      return desdeEntorno;
    }
  }

  private s3(): S3Client {
    // forcePathStyle evita que el SDK resuelva <bucket>.aws-emulator como host.
    this.clienteS3 ??= new S3Client({
      region: process.env.AWS_REGION ?? 'us-east-1',
      forcePathStyle: true,
    });
    return this.clienteS3;
  }

  private ses(): SESv2Client {
    this.clienteSes ??= new SESv2Client({ region: process.env.AWS_REGION ?? 'us-east-1' });
    return this.clienteSes;
  }

  private secretos(): SecretsManagerClient {
    this.clienteSecretos ??= new SecretsManagerClient({
      region: process.env.AWS_REGION ?? 'us-east-1',
    });
    return this.clienteSecretos;
  }

  private formatearFecha(fecha: Date | string | null | undefined): string {
    if (!fecha) {
      return 'sin fecha';
    }
    const valor = fecha instanceof Date ? fecha : new Date(fecha);
    return Number.isNaN(valor.getTime()) ? 'sin fecha' : valor.toISOString().slice(0, 10);
  }

  private texto(valor: unknown): string | undefined {
    return typeof valor === 'string' && valor.length > 0 ? valor : undefined;
  }

  private mensajeError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
