-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN "mfaHabilitado" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "mfaSecreto" VARCHAR(64);
