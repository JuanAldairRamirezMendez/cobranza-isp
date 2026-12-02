-- Bases lógicas de los servicios extraídos (una por servicio).
-- Solo se ejecuta cuando el volumen de PostgreSQL está vacío.
-- Si ya tienes un volumen creado, créalas a mano:
--   docker compose exec db psql -U app -d postgres -c "CREATE DATABASE auth"
--   docker compose exec db psql -U app -d postgres -c "CREATE DATABASE notificaciones"
--   docker compose exec db psql -U app -d postgres -c "CREATE DATABASE clientes"
--   docker compose exec db psql -U app -d postgres -c "CREATE DATABASE cobranza_svc"
--   docker compose exec db psql -U app -d postgres -c "CREATE DATABASE gateway"
CREATE DATABASE auth;
CREATE DATABASE notificaciones;
CREATE DATABASE clientes;
CREATE DATABASE cobranza_svc;
CREATE DATABASE gateway;
