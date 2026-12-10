-- CreateTable
CREATE TABLE "RecuperacionContrasena" (
    "id" SERIAL NOT NULL,
    "correo" VARCHAR(150) NOT NULL,
    "hashToken" VARCHAR(64) NOT NULL,
    "usado" BOOLEAN NOT NULL DEFAULT false,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiraEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecuperacionContrasena_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RecuperacionContrasena_hashToken_key" ON "RecuperacionContrasena"("hashToken");

-- CreateIndex
CREATE INDEX "RecuperacionContrasena_correo_idx" ON "RecuperacionContrasena"("correo");
