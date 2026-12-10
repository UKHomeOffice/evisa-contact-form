FROM quay.io/ukhomeofficedigital/hof-nodejs:24.23.0_2-alpine@sha256:5f64eae9c77a3b2ec4ba92efc7706de9ef0da090bdccb138b347a3a0c78641f4 AS builder

USER root

# Setup nodejs group & nodejs user
RUN addgroup --system nodejs --gid 998 && \
    adduser --system nodejs --uid 999 --home /app/ && \
    chown -R 999:998 /app/

USER 999

WORKDIR /app
