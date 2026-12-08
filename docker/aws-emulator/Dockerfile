# Imagen local del AWS Emulator para la demo (no se publica).
# Documentación: https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-docker.html
#
# En equipos ARM (Apple Silicon, etc.) cambia x86_64 por aarch64.
FROM public.ecr.aws/amazonlinux/amazonlinux:2023-minimal

ADD https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator-x86_64.rpm /tmp/aws-emulator.rpm
RUN rpm -i /tmp/aws-emulator.rpm && rm /tmp/aws-emulator.rpm \
    && mkdir -p /home/emulator && chmod 0777 /home/emulator

USER 1000
ENV HOME=/home/emulator EMULATOR_BIND_ADDRESS=0.0.0.0

ENTRYPOINT ["aws-emulator"]
