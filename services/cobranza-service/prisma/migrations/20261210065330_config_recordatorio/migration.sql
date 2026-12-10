-- CreateTable
CREATE TABLE "ConfigRecordatorio" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "diasVencimientoAnticipado" INTEGER NOT NULL DEFAULT 3,
    "diasMinimosParaRecordatorio" INTEGER NOT NULL DEFAULT 7,
    "habilitado" BOOLEAN NOT NULL DEFAULT true,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfigRecordatorio_pkey" PRIMARY KEY ("id")
);
