FROM quay.io/ukhomeofficedigital/hof-nodejs:24.22.3_2-alpine

USER root

RUN apk update && apk upgrade --no-cache libcrypto3 libssl3 openssl

# Setup nodejs group & nodejs user
RUN addgroup --system nodejs --gid 998 && \
    adduser --system nodejs --uid 999 --home /app/ && \
    chown -R 999:998 /app/

USER 999

WORKDIR /app
