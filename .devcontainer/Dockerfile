FROM quay.io/ukhomeofficedigital/hof-nodejs:24.24.0_1-alpine@sha256:408b05a412406058ef0a93c57064243a9a8f80a6a728736ecc06fdf6091ba7f1 AS builder

USER root

# Setup nodejs group & nodejs user
RUN addgroup --system nodejs --gid 998 && \
    adduser --system nodejs --uid 999 --home /app/ && \
    chown -R 999:998 /app/

USER 999

WORKDIR /app
