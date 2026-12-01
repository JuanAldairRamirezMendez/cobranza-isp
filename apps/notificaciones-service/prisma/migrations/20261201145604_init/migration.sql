-- CreateEnum
CREATE TYPE "TipoRecordatorio" AS ENUM ('PREVIO_3_DIAS', 'DIA_VENCIMIENTO');

-- CreateEnum
CREATE TYPE "CanalRecordatorio" AS ENUM ('CORREO');

-- CreateEnum
CREATE TYPE "ResultadoRecordatorio" AS ENUM ('ENVIADO', 'SIMULADO', 'FALLIDO');

-- CreateTable
CREATE TABLE "Recordatorio" (
    "id" SERIAL NOT NULL,
    "cobroId" INTEGER NOT NULL,
    "tipo" "TipoRecordatorio" NOT NULL,
    "canal" "CanalRecordatorio" NOT NULL DEFAULT 'CORREO',
    "fechaEnvio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resultado" "ResultadoRecordatorio" NOT NULL,
    "detalle" VARCHAR(300),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Recordatorio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoProcesado" (
    "id" UUID NOT NULL,
    "tipo" VARCHAR(80) NOT NULL,
    "procesadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoProcesado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Recordatorio_resultado_idx" ON "Recordatorio"("resultado");

-- CreateIndex
CREATE INDEX "Recordatorio_fechaEnvio_idx" ON "Recordatorio"("fechaEnvio");

-- CreateIndex
CREATE UNIQUE INDEX "Recordatorio_cobroId_tipo_key" ON "Recordatorio"("cobroId", "tipo");

-- CreateIndex
CREATE INDEX "EventoProcesado_procesadoEn_idx" ON "EventoProcesado"("procesadoEn");
