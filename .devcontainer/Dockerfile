FROM FROM quay.io/ukhomeofficedigital/hof-nodejs:24.22.3_2-alpine@sha256:d933dd599bdc0e4c9622ebe3f91da4d186b8789ada9840195497ea84b7ca67bf AS builder

USER root

# Setup nodejs group & nodejs user
RUN addgroup --system nodejs --gid 998 && \
    adduser --system nodejs --uid 999 --home /app/ && \
    chown -R 999:998 /app/

USER 999

WORKDIR /app
