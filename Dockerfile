# CLI image for CI / environments without a local Node install.
# Mount the project repo (needs .git for git archive) and pass network to the DepServe API.
FROM node:20.18.0-alpine AS build
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY bin ./bin
COPY src ./src
RUN npm install -g .

FROM node:20.18.0-alpine
RUN apk add --no-cache git \
 && adduser -D -u 10001 depserve
COPY --from=build /usr/local/lib/node_modules /usr/local/lib/node_modules
COPY --from=build /usr/local/bin/depserve /usr/local/bin/depserve
USER depserve
WORKDIR /work
ENTRYPOINT ["depserve"]
CMD ["--help"]
