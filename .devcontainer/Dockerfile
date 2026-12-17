FROM quay.io/ukhomeofficedigital/hof-nodejs:24.24.0_3-alpine@sha256:9a68f19936fc398bae83fa722a2d5305584d08b1f42de1a6899e7e2cea5aa1da AS builder

USER root

# Setup nodejs group & nodejs user
RUN addgroup --system nodejs --gid 998 && \
    adduser --system nodejs --uid 999 --home /app/ && \
    chown -R 999:998 /app/

USER 999

WORKDIR /app
